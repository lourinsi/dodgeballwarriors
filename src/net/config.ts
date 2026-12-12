/**
 * Online play configuration, read once at startup.
 *
 * - `VITE_SUPABASE_URL` + `VITE_SUPABASE_ANON_KEY` (or `VITE_SUPABASE_PUBLISHABLE_KEY`)
 *   enable Supabase Realtime (Broadcast + Presence): real internet matches, no game server.
 * - Without them, online play falls back to a same-browser transport (BroadcastChannel)
 *   so two tabs of this browser can still play each other while developing.
 * - `?net=local` forces that same-browser transport even when Supabase is configured.
 * - `?netlag=<ms>` adds that much one-way delay to the same-browser transport to try
 *   the netcode under latency (e.g. `?netlag=60` is a ~120ms ping).
 */
export interface NetConfig {
  readonly supabaseUrl: string | null;
  readonly supabaseAnonKey: string | null;
  /** Supabase credentials are present */
  readonly configured: boolean;
  readonly forceLocal: boolean;
  readonly localLagMs: number;
}

function readEnv(value: unknown): string | null {
  return typeof value === 'string' && value.trim() !== '' ? value.trim() : null;
}

function readParam(name: string): string | null {
  try {
    return new URLSearchParams(window.location.search).get(name);
  } catch {
    return null;
  }
}

function loadNetConfig(): NetConfig {
  const supabaseUrl = readEnv(import.meta.env.VITE_SUPABASE_URL);
  const supabaseAnonKey =
    readEnv(import.meta.env.VITE_SUPABASE_ANON_KEY) ??
    readEnv(import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY);
  const lag = Number(readParam('netlag'));
  return {
    supabaseUrl,
    supabaseAnonKey,
    configured: supabaseUrl !== null && supabaseAnonKey !== null,
    forceLocal: readParam('net') === 'local',
    localLagMs: Number.isFinite(lag) && lag > 0 ? Math.min(lag, 2000) : 0,
  };
}

export const NET_CONFIG: NetConfig = loadNetConfig();
