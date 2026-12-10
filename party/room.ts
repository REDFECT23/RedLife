import { Server, type Connection } from 'partyserver';

export interface Env {
  ASSETS: Fetcher;
}

/** One wolf in the room. `key` is the player's stable id across reconnects. */
interface Wolf {
  key: string;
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

interface RoomPayload {
  code: string;
  hostId: string;
  floor: number;
  started: boolean;
  endless: boolean;
  players: Array<Omit<Wolf, 'key'> & { id: string }>;
}

const MAX_WOLVES = 8;

const clamp = (value: number, min: number, max: number, fallback = min) =>
  Number.isFinite(value) ? Math.min(max, Math.max(min, value)) : fallback;

/**
 * A raid room. The first wolf to join is the host and owns floor progress;
 * everyone else is pulled onto the host's floor by the client, as before.
 * State lives in memory, so hibernation is off while a room is open.
 */
export class RedlifeRoom extends Server<Env> {
  static options = { hibernate: false };

  /** Live wolves by stable key. */
  private wolves = new Map<string, Wolf>();
  /** WebSocket id -> stable key, so a reconnect does not drop the fresh player. */
  private links = new Map<string, string>();
  private hostKey: string | null = null;
  private started = false;
  private endless = true;
  private floor = 1;

  private get code(): string {
    return this.name.toUpperCase();
  }

  private snapshot(): RoomPayload {
    return {
      code: this.code,
      hostId: this.hostKey ?? '',
      floor: this.floor,
      started: this.started,
      endless: this.endless,
      players: [...this.wolves.values()].map(({ key, ...rest }) => ({ ...rest, id: key })),
    };
  }

  private pushRoom(): void {
    this.broadcast(JSON.stringify({ t: 'room', room: this.snapshot() }));
  }

  private pushWolves(): void {
    this.broadcast(JSON.stringify({ t: 'players', players: this.snapshot().players }));
  }

  onMessage(connection: Connection, message: string | ArrayBuffer | ArrayBufferView): void {
    if (typeof message !== 'string') return;
    let data: Record<string, unknown>;
    try {
      data = JSON.parse(message) as Record<string, unknown>;
    } catch {
      return;
    }

    if (data.t === 'hello') {
      const key = String(data.key ?? '').slice(0, 40) || connection.id;
      const known = this.wolves.get(key);
      if (!known && this.wolves.size >= MAX_WOLVES) {
        connection.send(JSON.stringify({ t: 'error', message: 'Комната заполнена: в рейде уже восемь волков.' }));
        connection.close(4004, 'room full');
        return;
      }
      const name = String(data.name ?? 'Волк').slice(0, 18) || 'Волк';
      const color = String(data.color ?? '#22D3EE').slice(0, 16);
      const endless = data.endless === undefined ? this.endless : Boolean(data.endless);
      const wolf: Wolf = known ?? {
        key,
        name,
        color,
        x: 0,
        y: 0,
        aimAngle: 0,
        hp: 100,
        maxHp: 100,
        floor: 1,
        kills: 0,
      };
      wolf.name = name;
      wolf.color = color;
      this.wolves.set(key, wolf);
      this.links.set(connection.id, key);
      if (!known && this.wolves.size === 1) this.endless = endless;
      if (!this.hostKey) this.hostKey = key;
      connection.send(JSON.stringify({ t: 'welcome', id: key, room: this.snapshot() }));
      this.pushRoom();
      return;
    }

    const key = this.links.get(connection.id);
    if (!key) return;

    if (data.t === 'state') {
      const wolf = this.wolves.get(key);
      if (!wolf) return;
      wolf.x = clamp(Number(data.x), -1e5, 1e5, wolf.x);
      wolf.y = clamp(Number(data.y), -1e5, 1e5, wolf.y);
      wolf.aimAngle = clamp(Number(data.aimAngle), -1e4, 1e4, wolf.aimAngle);
      wolf.hp = clamp(Number(data.hp), 0, 1e5, wolf.hp);
      wolf.maxHp = clamp(Number(data.maxHp), 1, 1e5, wolf.maxHp);
      wolf.floor = Math.round(clamp(Number(data.floor), 1, 999, wolf.floor));
      wolf.kills = Math.round(clamp(Number(data.kills), 0, 1e7, wolf.kills));
      // The host owns floor progress: no guest can drag the pack down.
      if (key === this.hostKey && wolf.floor !== this.floor) {
        this.floor = wolf.floor;
        this.pushRoom();
      }
      this.pushWolves();
      return;
    }

    if (data.t === 'start') {
      if (key !== this.hostKey) return;
      this.started = true;
      this.pushRoom();
      return;
    }

    if (data.t === 'leave') {
      this.dropConnection(key);
    }
  }

  onClose(connection: Connection): void {
    const key = this.links.get(connection.id);
    if (key) this.dropConnection(key, connection.id);
  }

  private dropConnection(key: string, wsId?: string): void {
    if (wsId) this.links.delete(wsId);
    const stillHere = [...this.links.values()].includes(key);
    if (stillHere) return;
    this.wolves.delete(key);
    if (this.hostKey === key) {
      this.hostKey = this.wolves.keys().next().value ?? null;
      // The new host inherits the shared floor so nobody teleports.
    }
    this.pushRoom();
  }
}
