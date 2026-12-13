import { NET_CONFIG } from './config';
import type { NetMessage, PresenceMeta } from './protocol';

/**
 * Minimal Broadcast + Presence channel the online session needs. Implemented by
 * Supabase Realtime (internet play) and by BroadcastChannel (same-browser tabs).
 */
export interface NetChannelHandlers {
  onMessage(message: NetMessage): void;
  /** Full presence list (own entry included once tracked) whenever it changes */
  onPresence?(peers: PresenceMeta[]): void;
}

export interface NetChannel {
  /** Fire-and-forget broadcast to every other subscriber (never echoed back) */
  send(message: NetMessage): void;
  /** Publishes (or replaces) this client's presence entry */
  track(meta: PresenceMeta): void;
  peers(): PresenceMeta[];
  /** Leaves the channel (untracks presence) */
  close(): void;
}

export type TransportKind = 'supabase' | 'local';

export interface NetTransport {
  readonly kind: TransportKind;
  /** Resolves once subscribed; rejects if the channel cannot be joined */
  join(topic: string, peerId: string, handlers: NetChannelHandlers): Promise<NetChannel>;
}

/** Which transport online play will use with the current configuration */
export function preferredTransportKind(): TransportKind {
  return NET_CONFIG.configured && !NET_CONFIG.forceLocal ? 'supabase' : 'local';
}

let transportPromise: Promise<NetTransport> | null = null;

async function createTransport(): Promise<NetTransport> {
  if (preferredTransportKind() === 'supabase' && NET_CONFIG.supabaseUrl && NET_CONFIG.supabaseAnonKey) {
    // Loaded on first use: the Supabase client stays out of the startup bundle
    const { createSupabaseTransport } = await import('./supabaseTransport');
    return createSupabaseTransport(NET_CONFIG.supabaseUrl, NET_CONFIG.supabaseAnonKey);
  }
  const { createLocalTransport } = await import('./localTransport');
  return createLocalTransport(NET_CONFIG.localLagMs);
}

/** The shared transport (created once; a failed attempt is retried next call) */
export function getTransport(): Promise<NetTransport> {
  if (!transportPromise) {
    transportPromise = createTransport().catch((err: unknown) => {
      transportPromise = null;
      throw err;
    });
  }
  return transportPromise;
}

/** Normalizes a raw presence list entry (ignores anything malformed) */
export function readPresenceMeta(raw: unknown): PresenceMeta | null {
  if (raw === null || typeof raw !== 'object') return null;
  const m = raw as Partial<PresenceMeta>;
  if (typeof m.peerId !== 'string' || typeof m.joinedAt !== 'number' || typeof m.status !== 'string') return null;
  return {
    peerId: m.peerId,
    joinedAt: m.joinedAt,
    status: m.status,
    partner: typeof m.partner === 'string' ? m.partner : undefined,
    v: typeof m.v === 'number' ? m.v : 0,
  };
}
