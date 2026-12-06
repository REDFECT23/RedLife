/**
 * RedLife LAN relay.
 *
 *   npm run build && npm run lan
 *
 * Serves the built game and keeps the Wi-Fi raid roster. Every player on the
 * same local network opens http://<host-ip>:4173, makes a room (or joins with
 * its 4-letter code) and the wolves appear in each other's runs as neon ghosts.
 */
import express from 'express';
import os from 'node:os';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');
const PORT = Number(process.env.LAN_PORT || process.env.PORT || 4173);
const app = express();

app.use(express.json({ limit: '256kb' }));
app.use((req, res, next) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Headers', 'content-type');
  res.setHeader('Access-Control-Allow-Methods', 'GET,POST,OPTIONS');
  if (req.method === 'OPTIONS') {
    res.sendStatus(204);
    return;
  }
  next();
});

/** code -> room */
const rooms = new Map();
const COLORS = ['#22D3EE', '#F472B6', '#FACC15', '#34D399', '#A78BFA', '#FB923C', '#60A5FA', '#F87171'];
const ROOM_TTL = 20 * 60 * 1000;
const PLAYER_TTL = 25 * 1000;

const localAddresses = () => {
  const out = [];
  for (const [name, list] of Object.entries(os.networkInterfaces())) {
    for (const entry of list || []) {
      if (entry.family === 'IPv4' && !entry.internal) out.push({ name, address: entry.address });
    }
  }
  return out;
};

const makeCode = () => {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  for (let attempt = 0; attempt < 200; attempt++) {
    let code = '';
    for (let i = 0; i < 4; i++) code += alphabet[Math.floor(Math.random() * alphabet.length)];
    if (!rooms.has(code)) return code;
  }
  return Math.random().toString(36).slice(2, 6).toUpperCase();
};

const makeId = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);

const roomView = (room) => ({
  code: room.code,
  hostId: room.hostId,
  floor: room.floor ?? 1,
  started: room.started,
  endless: room.endless,
  players: Array.from(room.players.values()).map((p) => ({
    id: p.id,
    name: p.name,
    color: p.color,
    x: p.state.x,
    y: p.state.y,
    aimAngle: p.state.aimAngle,
    hp: p.state.hp,
    maxHp: p.state.maxHp,
    floor: p.state.floor,
    kills: p.state.kills,
  })),
});

const prune = () => {
  const now = Date.now();
  for (const [code, room] of rooms) {
    for (const [id, player] of room.players) {
      if (now - player.lastSeen > PLAYER_TTL) room.players.delete(id);
    }
    if (room.players.size === 0 && now - room.createdAt > 60_000) {
      rooms.delete(code);
      continue;
    }
    if (now - room.updatedAt > ROOM_TTL) rooms.delete(code);
    if (room.players.size > 0 && !room.players.has(room.hostId)) {
      room.hostId = room.players.values().next().value.id;
    }
  }
};
setInterval(prune, 5000).unref?.();

app.get('/api/lan/info', (_req, res) => {
  res.json({
    device: os.hostname(),
    port: PORT,
    addresses: localAddresses().map((entry) => `http://${entry.address}:${PORT}`),
    rooms: rooms.size,
  });
});

app.post('/api/lan/room', (req, res) => {
  prune();
  const name = String(req.body?.name || 'Волк').slice(0, 18);
  const color = String(req.body?.color || COLORS[0]);
  const code = makeCode();
  const id = makeId();
  const room = {
    code,
    hostId: id,
    floor: 1,
    started: false,
    endless: req.body?.endless !== false,
    createdAt: Date.now(),
    updatedAt: Date.now(),
    players: new Map(),
  };
  room.players.set(id, {
    id,
    name,
    color,
    lastSeen: Date.now(),
    state: { x: 480, y: 280, aimAngle: 0, hp: 8, maxHp: 8, floor: room.floor, kills: 0 },
  });
  rooms.set(code, room);
  res.json({ room: roomView(room), selfId: id });
});

app.get('/api/lan/room/:code', (req, res) => {
  prune();
  const room = rooms.get(String(req.params.code || '').trim().toUpperCase());
  if (!room) {
    res.status(404).json({ error: 'Рейд закрыт.' });
    return;
  }
  res.json({ room: roomView(room) });
});

app.post('/api/lan/join', (req, res) => {
  prune();
  const code = String(req.body?.code || '').trim().toUpperCase();
  const room = rooms.get(code);
  if (!room) {
    res.status(404).json({ error: 'Рейд с таким кодом не найден. Проверьте код.' });
    return;
  }
  if (room.players.size >= 8) {
    res.status(409).json({ error: 'В рейде уже 8 волков — больше сеть не тянет.' });
    return;
  }
  if (room.started) {
    res.status(409).json({ error: 'Рейд уже начался. Попросите хоста создать новый.' });
    return;
  }
  const name = String(req.body?.name || 'Волк').slice(0, 18);
  const id = makeId();
  const used = new Set(Array.from(room.players.values()).map((p) => p.color));
  const color =
    String(req.body?.color && !used.has(req.body.color) ? req.body.color : '') ||
    COLORS.find((c) => !used.has(c)) ||
    COLORS[room.players.size % COLORS.length];
  room.players.set(id, {
    id,
    name,
    color,
    lastSeen: Date.now(),
    state: { x: 480, y: 280, aimAngle: 0, hp: 8, maxHp: 8, floor: room.floor, kills: 0 },
  });
  room.updatedAt = Date.now();
  res.json({ room: roomView(room), selfId: id });
});

app.post('/api/lan/start', (req, res) => {
  const room = rooms.get(String(req.body?.code || '').trim().toUpperCase());
  if (!room) {
    res.status(404).json({ error: 'Рейд не найден.' });
    return;
  }
  if (room.hostId !== req.body?.id) {
    res.status(403).json({ error: 'Начать рейд может только хост.' });
    return;
  }
  room.started = true;
  room.updatedAt = Date.now();
  res.json({ room: roomView(room) });
});

app.post('/api/lan/sync', (req, res) => {
  const room = rooms.get(String(req.body?.code || '').trim().toUpperCase());
  if (!room) {
    res.status(404).json({ error: 'Рейд закрыт.' });
    return;
  }
  const player = room.players.get(req.body?.id);
  if (player) {
    const s = req.body?.state || {};
    const num = (v, fallback) => (Number.isFinite(Number(v)) ? Number(v) : fallback);
    player.state = {
      x: num(s.x, player.state.x),
      y: num(s.y, player.state.y),
      aimAngle: num(s.aimAngle, player.state.aimAngle),
      hp: num(s.hp, player.state.hp),
      maxHp: num(s.maxHp, player.state.maxHp),
      floor: num(s.floor, player.state.floor),
      kills: num(s.kills, player.state.kills),
    };
    player.lastSeen = Date.now();
    room.updatedAt = Date.now();
    // Shared progress: only the host moves the raid to a new floor; every other
    // wolf is pulled onto it by the client.
    if (req.body?.id === room.hostId) {
      room.floor = Math.max(1, Math.min(999, Math.floor(player.state.floor)));
      player.state.floor = room.floor;
    } else {
      player.state.floor = room.floor;
    }
  }
  res.json({ room: roomView(room) });
});

app.post('/api/lan/leave', (req, res) => {
  const room = rooms.get(String(req.body?.code || '').trim().toUpperCase());
  if (room) room.players.delete(req.body?.id);
  res.json({ ok: true });
});

// Built game (optional: the relay also works while Vite serves the app).
const dist = path.join(root, 'dist');
if (fs.existsSync(dist)) {
  app.use(express.static(dist));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api/')) return next();
    res.sendFile(path.join(dist, 'index.html'));
  });
}

app.listen(PORT, '0.0.0.0', () => {
  const addrs = localAddresses();
  console.log(`\n  REDLIFE // Wi-Fi raid is on`);
  console.log(`  this machine:  http://localhost:${PORT}`);
  for (const a of addrs) console.log(`  friends open:  http://${a.address}:${PORT}`);
  console.log('\n  1. Open one of these links in the browser.');
  console.log('  2. Press "Открыть комнату" and send the invite link to your pack.');
  console.log('  3. Everyone presses "Начать рейд".\n');
});
