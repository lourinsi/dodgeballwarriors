import type { NetMessage, PresenceMeta } from './protocol';
import type { NetChannel, NetChannelHandlers, NetTransport } from './transport';

/**
 * Same-browser transport over BroadcastChannel: every tab of this origin is a
 * peer. Used for local testing when Supabase isn't configured (or `?net=local`).
 * Presence is emulated with heartbeats; `lagMs` delays delivery to fake latency.
 */

type Envelope =
  | { k: 'msg'; msg: NetMessage }
  /** meta null = that peer left */
  | { k: 'presence'; key: string; meta: PresenceMeta | null }
  /** A new subscriber asks everyone to announce themselves */
  | { k: 'query' };

const PRESENCE_HEARTBEAT_MS = 1000;
const PRESENCE_EXPIRE_MS = 3500;

function samePresence(a: PresenceMeta, b: PresenceMeta): boolean {
  return a.status === b.status && a.joinedAt === b.joinedAt && a.partner === b.partner && a.v === b.v;
}

class LocalChannel implements NetChannel {
  private readonly bc: BroadcastChannel;
  private readonly others = new Map<string, { meta: PresenceMeta; seen: number }>();
  private self: PresenceMeta | null = null;
  private readonly heartbeatTimer: number;
  /** Delayed deliveries still to come: dropped when the channel closes */
  private readonly timers = new Set<number>();
  private closed = false;
  private readonly peerId: string;
  private readonly handlers: NetChannelHandlers;
  private readonly lagMs: number;

  constructor(topic: string, peerId: string, handlers: NetChannelHandlers, lagMs: number) {
    this.peerId = peerId;
    this.handlers = handlers;
    this.lagMs = lagMs;
    this.bc = new BroadcastChannel(`dbw-local:${topic}`);
    this.bc.onmessage = (event: MessageEvent<Envelope>) => {
      const envelope = event.data;
      if (this.lagMs > 0) this.later(() => this.receive(envelope), this.lagMs);
      else this.receive(envelope);
    };
    this.heartbeatTimer = window.setInterval(this.heartbeat, PRESENCE_HEARTBEAT_MS);
    this.post({ k: 'query' });
    // Like a real presence channel: an initial sync once the others have answered
    this.later(() => this.emitPresence(), 80 + this.lagMs * 2);
  }

  private later(run: () => void, ms: number): void {
    const timer = window.setTimeout(() => {
      this.timers.delete(timer);
      run();
    }, ms);
    this.timers.add(timer);
  }

  public send(message: NetMessage): void {
    this.post({ k: 'msg', msg: message });
  }

  public track(meta: PresenceMeta): void {
    if (this.closed) return;
    this.self = { ...meta };
    this.post({ k: 'presence', key: this.peerId, meta: this.self });
    this.emitPresence();
  }

  public peers(): PresenceMeta[] {
    const list: PresenceMeta[] = [];
    if (this.self) list.push(this.self);
    for (const { meta } of this.others.values()) list.push(meta);
    return list;
  }

  public close(): void {
    if (this.closed) return;
    if (this.self) this.post({ k: 'presence', key: this.peerId, meta: null });
    this.closed = true;
    window.clearInterval(this.heartbeatTimer);
    for (const timer of this.timers) window.clearTimeout(timer);
    this.timers.clear();
    this.bc.close();
  }

  private post(envelope: Envelope): void {
    if (this.closed) return;
    try {
      this.bc.postMessage(envelope);
    } catch {
      // Channel already closed
    }
  }

  private receive(envelope: Envelope): void {
    if (this.closed) return;
    switch (envelope.k) {
      case 'msg':
        this.handlers.onMessage(envelope.msg);
        break;
      case 'query':
        if (this.self) this.post({ k: 'presence', key: this.peerId, meta: this.self });
        break;
      case 'presence': {
        if (envelope.key === this.peerId) return;
        if (envelope.meta) {
          const prev = this.others.get(envelope.key);
          this.others.set(envelope.key, { meta: envelope.meta, seen: performance.now() });
          if (!prev || !samePresence(prev.meta, envelope.meta)) this.emitPresence();
        } else if (this.others.delete(envelope.key)) {
          this.emitPresence();
        }
        break;
      }
    }
  }

  private readonly heartbeat = (): void => {
    if (this.closed) return;
    if (this.self) this.post({ k: 'presence', key: this.peerId, meta: this.self });
    const now = performance.now();
    let expired = false;
    for (const [key, entry] of this.others) {
      if (now - entry.seen > PRESENCE_EXPIRE_MS) {
        this.others.delete(key);
        expired = true;
      }
    }
    if (expired) this.emitPresence();
  };

  private emitPresence(): void {
    if (!this.closed) this.handlers.onPresence?.(this.peers());
  }
}

export function createLocalTransport(lagMs: number): NetTransport {
  if (typeof BroadcastChannel === 'undefined') {
    throw new Error('Online play is not available in this browser');
  }
  return {
    kind: 'local',
    join(topic, peerId, handlers) {
      return Promise.resolve(new LocalChannel(topic, peerId, handlers, lagMs));
    },
  };
}
