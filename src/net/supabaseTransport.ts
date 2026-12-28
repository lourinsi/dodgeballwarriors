import { createClient, type RealtimeChannel } from '@supabase/supabase-js';
import type { NetMessage, PresenceMeta } from './protocol';
import {
  readPresenceMeta,
  type NetChannel,
  type NetChannelHandlers,
  type NetTransport,
} from './transport';

/** Every game message rides one broadcast event name; the payload carries its type */
const BROADCAST_EVENT = 'dbw';
const SUBSCRIBE_TIMEOUT_MS = 10_000;

/**
 * Supabase Realtime transport: public Broadcast + Presence channels over one
 * WebSocket. No database tables, auth or game server needed: only the project URL
 * and its anon / publishable key.
 */
export function createSupabaseTransport(url: string, anonKey: string): NetTransport {
  const client = createClient(url, anonKey, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    realtime: { params: { eventsPerSecond: 100 } },
  });

  /**
   * Per topic, settles once its last channel is gone. realtime-js hands out the old channel for a topic
   * until its leave went through, and that one never subscribes again: a rejoin (cancel a search, start
   * another) waits for it.
   */
  const gone = new Map<string, Promise<void>>();

  return {
    kind: 'supabase',
    async join(topic: string, peerId: string, handlers: NetChannelHandlers): Promise<NetChannel> {
      const before = gone.get(topic);
      let markGone = () => {};
      const mine = new Promise<void>((done) => {
        markGone = done;
      });
      gone.set(topic, mine);
      await before;
      const remove = (channel: RealtimeChannel) => {
        void client.removeChannel(channel).finally(() => {
          markGone();
          if (gone.get(topic) === mine) gone.delete(topic);
        });
      };
      return new Promise((resolve, reject) => {
        const channel: RealtimeChannel = client.channel(topic, {
          config: {
            broadcast: { self: false, ack: false },
            presence: { key: peerId, enabled: true },
          },
        });
        let settled = false;
        let closed = false;

        const readPeers = (): PresenceMeta[] => {
          const state = channel.presenceState();
          const peers: PresenceMeta[] = [];
          for (const entries of Object.values(state)) {
            const meta = readPresenceMeta(entries[0]);
            if (meta) peers.push(meta);
          }
          return peers;
        };

        channel.on('broadcast', { event: BROADCAST_EVENT }, ({ payload }) => {
          if (!closed && payload && typeof payload === 'object') handlers.onMessage(payload as NetMessage);
        });
        channel.on('presence', { event: 'sync' }, () => {
          if (!closed) handlers.onPresence?.(readPeers());
        });

        const api: NetChannel = {
          send(message) {
            if (closed) return;
            void channel.send({ type: 'broadcast', event: BROADCAST_EVENT, payload: message });
          },
          track(meta) {
            if (closed) return;
            void channel.track({ ...meta });
          },
          peers: readPeers,
          close() {
            if (closed) return;
            closed = true;
            remove(channel);
          },
        };

        channel.subscribe((status, err) => {
          if (status === 'SUBSCRIBED') {
            if (!settled) {
              settled = true;
              resolve(api);
            }
          } else if (!settled) {
            // CHANNEL_ERROR, TIMED_OUT or CLOSED before the join went through. Later errors are transient: realtime-js rejoins on its own, and the
            // session's heartbeat decides whether the rival is really gone
            settled = true;
            closed = true;
            remove(channel);
            reject(err ?? new Error(`Realtime channel ${status.toLowerCase()}`));
          }
        }, SUBSCRIBE_TIMEOUT_MS);
      });
    },
  };
}
