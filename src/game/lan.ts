/**
 * LAN co-op client. The relay is a tiny Express server (`npm run lan`) that
 * every machine on the same Wi-Fi can reach; it keeps the raid roster and
 * forwards each wolf's position. Polling keeps the protocol dependency-free.
 */

export interface LanPlayer {
  id: string;
  name: string;
  color: string;
  x: number;
  y: number;
  aimAngle: number;
  hp: number;
  maxHp: number;
  floor: number;
  kills: number;
}

export interface LanRoom {
  code: string;
  hostId: string;
  /** Shared raid floor: the host owns it, everyone else syncs to it. */
  floor: number;
  started: boolean;
  endless: boolean;
  players: LanPlayer[];
}

export interface LanSession {
  code: string;
  selfId: string;
  hostId: string;
  name: string;
  color: string;
}

export interface LanInfo {
  device: string;
  port: number;
  addresses: string[];
}

export const LAN_COLORS = [
  '#22D3EE',
  '#F472B6',
  '#FACC15',
  '#34D399',
  '#A78BFA',
  '#FB923C',
  '#60A5FA',
  '#F87171',
];

const LAN_URL_KEY = 'redlife_lan_url';

/** Relay origin: same origin when served by the LAN server, else port 4173. */
export function lanBaseUrl(): string {
  try {
    const stored = window.localStorage.getItem(LAN_URL_KEY);
    if (stored) return stored.replace(/\/+$/, '');
  } catch {
    /* storage may be unavailable */
  }
  if (typeof window === 'undefined') return 'http://localhost:4173';
  const { protocol, hostname, port } = window.location;
  if (port === '4173' || port === '4174') return `${protocol}//${window.location.host}`;
  return `${protocol}//${hostname}:4173`;
}

/**
 * Accept a plain code, a code with spaces/dashes, or a whole invite link
 * (`http://192.168.1.5:4173/?raid=ABCD`). Returns the 4-letter room code.
 */
export function normalizeRoomCode(input: string): string {
  const raw = (input || '').trim();
  if (!raw) return '';
  const fromQuery = raw.match(/[?&#](?:raid|room|code)=([A-Za-z0-9]{4})/i);
  if (fromQuery) return fromQuery[1].toUpperCase();
  const compact = raw.replace(/[^A-Za-z0-9]/g, '').toUpperCase();
  if (compact.length === 4) return compact;
  const trailing = compact.slice(-4);
  return raw.length <= 12 && compact.length <= 6 ? trailing : '';
}

/** The link a friend opens to land straight in the lobby with the code filled in. */
export function lanInviteUrl(code: string, base?: string | null): string {
  const root = (base || lanBaseUrl()).replace(/\/+$/, '');
  return `${root}/?raid=${encodeURIComponent(code.trim().toUpperCase())}`;
}

/** A relay that stopped answering should fail fast instead of hanging the lobby. */
const RELAY_TIMEOUT_MS = 6000;

/** Last origin that actually answered, so later calls skip the dead candidate. */
let preferredBase: string | null = null;

/** The configured relay plus the page's own origin: the relay may serve a custom port. */
function candidateBases(): string[] {
  const bases = [lanBaseUrl()];
  if (typeof window !== 'undefined' && window.location.origin) {
    const origin = window.location.origin;
    if (!bases.includes(origin)) bases.push(origin);
  }
  return bases;
}

function timeoutSignal(): AbortSignal | undefined {
  try {
    return AbortSignal.timeout(RELAY_TIMEOUT_MS);
  } catch {
    return undefined;
  }
}

function relayDownError(bases: string[]): Error {
  return new Error(
    `Ретранслятор не отвечает (${bases.join(', ')}). Запустите его на машине-хосте командой «npm run lan» и откройте игру по адресу из консоли.`
  );
}

async function request<T>(path: string, body?: unknown): Promise<T> {
  const configured = candidateBases();
  const bases = preferredBase
    ? [preferredBase, ...configured.filter((base) => base !== preferredBase)]
    : configured;

  for (const base of bases) {
    let res: Response;
    try {
      res = await fetch(`${base}${path}`, {
        method: body === undefined ? 'GET' : 'POST',
        headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
        body: body === undefined ? undefined : JSON.stringify(body),
        signal: timeoutSignal(),
      });
    } catch {
      // Network-level failure (relay off, wrong port, no Wi-Fi): try the next origin.
      preferredBase = null;
      continue;
    }
    preferredBase = base;
    const text = await res.text();
    let data: unknown = null;
    try {
      data = text ? JSON.parse(text) : null;
    } catch {
      data = null;
    }
    if (!res.ok) {
      const message =
        data && typeof data === 'object' && 'error' in data
          ? String((data as { error: unknown }).error)
          : `Ретранслятор ответил ${res.status}`;
      throw new Error(message);
    }
    return data as T;
  }
  throw relayDownError(bases);
}

export async function lanInfo(): Promise<LanInfo> {
  return request<LanInfo>('/api/lan/info');
}

export async function lanCreateRoom(
  name: string,
  color: string,
  endless: boolean
): Promise<{ room: LanRoom; selfId: string }> {
  return request('/api/lan/room', { name, color, endless });
}

export async function lanJoinRoom(
  code: string,
  name: string,
  color: string
): Promise<{ room: LanRoom; selfId: string }> {
  return request('/api/lan/join', { code: code.trim().toUpperCase(), name, color });
}

export async function lanRoom(code: string): Promise<{ room: LanRoom }> {
  return request(`/api/lan/room/${encodeURIComponent(code)}`);
}

export async function lanStartRaid(code: string, id: string): Promise<{ room: LanRoom }> {
  return request('/api/lan/start', { code, id });
}

export async function lanSync(
  code: string,
  id: string,
  state: Omit<LanPlayer, 'id' | 'name' | 'color'>
): Promise<{ room: LanRoom }> {
  return request('/api/lan/sync', { code, id, state });
}

export async function lanLeave(code: string, id: string): Promise<void> {
  try {
    await request('/api/lan/leave', { code, id });
  } catch {
    /* leaving is best-effort */
  }
}
