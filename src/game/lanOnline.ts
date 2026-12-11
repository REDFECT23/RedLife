/**
 * Cloud raid client: one WebSocket to a PartyServer room (Durable Object on
 * Cloudflare). Nobody has to start a server, and PartySocket reconnects on its
 * own when the Wi-Fi blinks.
 */

import { PartySocket } from 'partysocket';
import { loadCharacterLook } from './customization';
import type { LanInfo, LanPlayer, LanRoom } from './lanTypes';

const PARTY = 'redlife-room';
const CLIENT_KEY = 'redlife_lan_client_id';
/** The host's room code, kept so a reload or a second press does not mint a new room. */
const HOST_ROOM_KEY = 'redlife_lan_host_room';
const CONNECT_TIMEOUT_MS = 12000;

interface OnlineSession {
  code: string;
  name: string;
  color: string;
  endless: boolean;
  key: string;
}

let socket: PartySocket | null = null;
let session: OnlineSession | null = null;
let room: LanRoom | null = null;
let selfId = '';
let lastSend = 0;
let openError: string | null = null;
let ready: Array<{ resolve: () => void; reject: (err: Error) => void; timer: number }> = [];

/** Stable per tab id: a reconnect keeps the same wolf, host rights and colour. */
function clientKey(): string {
  try {
    const stored = window.sessionStorage.getItem(CLIENT_KEY);
    if (stored) return stored;
    const created = Math.random().toString(36).slice(2, 12);
    window.sessionStorage.setItem(CLIENT_KEY, created);
    return created;
  } catch {
    return Math.random().toString(36).slice(2, 12);
  }
}

const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export function onlineRoomCode(): string {
  let code = '';
  for (let i = 0; i < 4; i += 1) {
    code += CODE_ALPHABET[Math.floor(Math.random() * CODE_ALPHABET.length)];
  }
  return code;
}

/** The code this host already handed out, if any. */
function storedHostCode(): string {
  try {
    const stored = window.sessionStorage.getItem(HOST_ROOM_KEY);
    if (stored && /^[A-Z0-9]{4}$/.test(stored)) return stored;
  } catch {
    /* storage may be blocked */
  }
  return '';
}

function rememberHostCode(code: string): void {
  try {
    window.sessionStorage.setItem(HOST_ROOM_KEY, code);
  } catch {
    /* storage may be blocked */
  }
}

const socketHost = (): string =>
  typeof window === 'undefined' ? '127.0.0.1:8787' : window.location.host;

const socketProtocol = (): 'ws' | 'wss' =>
  typeof window !== 'undefined' && window.location.protocol === 'https:' ? 'wss' : 'ws';

function settleReady(error?: Error): void {
  const waiting = ready;
  ready = [];
  for (const waiter of waiting) {
    window.clearTimeout(waiter.timer);
    if (error) waiter.reject(error);
    else waiter.resolve();
  }
}

function placeholder(code = session?.code ?? ''): LanRoom {
  return {
    code,
    hostId: '',
    floor: 1,
    started: false,
    endless: true,
    players: [],
  };
}

function handleMessage(raw: string): void {
  let data: { t?: string; id?: string; room?: LanRoom; players?: LanPlayer[]; message?: string };
  try {
    data = JSON.parse(raw);
  } catch {
    return;
  }
  if (data.t === 'welcome' && data.room) {
    selfId = data.id ?? '';
    room = data.room;
    openError = null;
    settleReady();
    return;
  }
  if (data.t === 'room' && data.room) {
    room = data.room;
    return;
  }
  if (data.t === 'players' && data.players && room) {
    room = { ...room, players: data.players };
    return;
  }
  if (data.t === 'error') {
    openError = data.message ?? 'Сервер отклонил вход в комнату.';
    settleReady(new Error(openError));
  }
}

function teardown(): void {
  settleReady(new Error('Соединение с комнатой закрыто.'));
  const old = socket;
  socket = null;
  if (old) {
    try {
      old.close();
    } catch {
      /* ignore */
    }
  }
}

function connect(code: string, name: string, color: string, endless: boolean): Promise<void> {
  teardown();
  selfId = '';
  room = null;
  openError = null;
  const key = clientKey();
  session = { code, name, color, endless, key };

  socket = new PartySocket({
    host: socketHost(),
    party: PARTY,
    room: code,
    protocol: socketProtocol(),
    maxRetries: 20,
  });

  const hello = () => {
    socket?.send(
      JSON.stringify({ t: 'hello', key, name, color, endless, look: loadCharacterLook() })
    );
  };
  socket.addEventListener('open', hello);
  socket.addEventListener('message', (event) => {
    if (typeof event.data === 'string') handleMessage(event.data);
  });
  socket.addEventListener('close', () => {
    // PartySocket reconnects by itself; the next open re-sends hello.
    selfId = '';
  });

  return new Promise<void>((resolve, reject) => {
    const timer = window.setTimeout(() => {
      settleReady(new Error('Комната не отвечает. Проверьте интернет и попробуйте снова.'));
    }, CONNECT_TIMEOUT_MS);
    ready.push({ resolve, reject, timer });
  });
}

async function enter(
  code: LanRoom['code'],
  name: string,
  color: string,
  endless: boolean
): Promise<{ room: LanRoom; selfId: string }> {
  await connect(code, name, color, endless);
  return { room: room ?? placeholder(code), selfId };
}

export async function onlineCreateRoom(
  name: string,
  color: string,
  endless: boolean
): Promise<{ room: LanRoom; selfId: string }> {
  // Already in a room: stay in it. Pressing "Открыть комнату" twice must not
  // create a second room that leaves the friend behind.
  if (session && room && socket) {
    socket.send(
      JSON.stringify({ t: 'hello', key: session.key, name, color, endless, look: loadCharacterLook() })
    );
    return { room, selfId };
  }
  const code = storedHostCode() || onlineRoomCode();
  rememberHostCode(code);
  return enter(code, name, color, endless);
}

export async function onlineJoinRoom(
  code: string,
  name: string,
  color: string
): Promise<{ room: LanRoom; selfId: string }> {
  const target = code.trim().toUpperCase();
  // Re-entering the room we already sit in keeps the same socket and host id.
  if (session && room && socket && session.code === target) {
    return { room, selfId };
  }
  return enter(target, name, color, false);
}

export function onlineRoom(): { room: LanRoom } {
  return { room: room ?? placeholder() };
}

export async function onlineStartRaid(): Promise<{ room: LanRoom }> {
  socket?.send(JSON.stringify({ t: 'start' }));
  await new Promise((resolve) => window.setTimeout(resolve, 250));
  return onlineRoom();
}

export function onlineSync(state: Omit<LanPlayer, 'id' | 'name' | 'color'>): { room: LanRoom } {
  if (socket && selfId) {
    const now = Date.now();
    // ~12 Hz is plenty for two wolves and does not flood the Durable Object.
    if (now - lastSend >= 80) {
      lastSend = now;
      socket.send(JSON.stringify({ t: 'state', ...state }));
    }
  }
  return onlineRoom();
}

export function onlineLeave(): void {
  try {
    socket?.send(JSON.stringify({ t: 'leave' }));
  } catch {
    /* leaving is best-effort */
  }
  session = null;
  selfId = '';
  room = null;
  teardown();
}

export async function onlineInfo(): Promise<LanInfo> {
  let res: Response;
  try {
    res = await fetch('/api/lan/info', {
      cache: 'no-store',
      signal: AbortSignal.timeout(6000),
    });
  } catch {
    throw new Error('Облачный сервер рейда не отвечает. Проверьте интернет.');
  }
  if (!res.ok) throw new Error(`Облачный сервер ответил ${res.status}.`);
  const data = (await res.json()) as { device?: string; port?: number; addresses?: string[] };
  return {
    device: data.device ?? 'redlife-cloud',
    port: data.port ?? 0,
    addresses: data.addresses?.length ? data.addresses : [window.location.origin],
  };
}
