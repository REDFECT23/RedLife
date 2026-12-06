import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Box,
  Circle,
  Crosshair,
  Download,
  Eye,
  Grid3x3,
  Magnet,
  MousePointer2,
  Plus,
  Save,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { ENEMY_AI_PROFILES } from '../game/ai';
import { drawEnemy } from '../game/renderer';
import { drawWeaponPreview } from '../game/weaponParts';
import type { EnemyState, PlayerState } from '../game/types';
import {
  IMPLANTS,
  IMPLANT_POOL,
  QUICKHACKS,
  QUICKHACK_POOL,
  ROOM_H,
  ROOM_W,
  WEAPONS,
  WEAPON_POOL,
} from '../game/data';

// ---- Types ----

type Category = 'enemies' | 'obstacles' | 'triggers' | 'decor' | 'inventory';

type EntityKind = 'enemy' | 'obstacle' | 'trigger' | 'decor' | 'pickup' | 'light' | 'spawner' | 'room';

interface EdEntity {
  id: string;
  kind: EntityKind;
  subtype: string;
  x: number;
  y: number;
  w: number;
  h: number;
  rotation: number;
  params: Record<string, any>;
  color: string;
  label: string;
  layer?: number;
}

export interface LevelData {
  version: 1;
  name: string;
  width: number;
  height: number;
  gridSize: number;
  entities: EdEntity[];
  rooms?: { x: number; y: number }[];
  playerSpawn: { x: number; y: number };
  createdAt: string;
  updatedAt: string;
}

interface PaletteItem {
  key: string;
  category: Category;
  subcategory?: string;
  label: string;
  color: string;
  kind: EntityKind;
  subtype: string;
  w: number;
  h: number;
}

const STORAGE_KEY = 'redlife_level_editor_v1';

const OBSTACLE_TYPES = [
  { key: 'WALL', label: 'Стена', color: '#64748B', w: 96, h: 16 },
  { key: 'CRATE', label: 'Ящик', color: '#A16207', w: 48, h: 48 },
  { key: 'BARREL', label: 'Бочка', color: '#B91C1C', w: 32, h: 32 },
  { key: 'SERVER', label: 'Сервер', color: '#1E40AF', w: 64, h: 80 },
  { key: 'DESK', label: 'Стол', color: '#78716C', w: 96, h: 48 },
  { key: 'PILLAR', label: 'Колонна', color: '#475569', w: 32, h: 32 },
  { key: 'CABINET', label: 'Шкаф', color: '#334155', w: 48, h: 96 },
  { key: 'SHELF', label: 'Стеллаж', color: '#4B5563', w: 128, h: 32 },
  { key: 'DOOR', label: 'Дверь', color: '#92400E', w: 16, h: 64 },
  { key: 'WINDOW', label: 'Окно', color: '#0EA5E9', w: 64, h: 16 },
  { key: 'BARRIER', label: 'Барьер', color: '#F59E0B', w: 80, h: 8 },
];

const TRIGGER_TYPES = [
  { key: 'ENEMY_SPAWNER', label: 'Спавнер врагов', color: '#EF4444', w: 40, h: 40 },
  { key: 'ALARM', label: 'Тревога', color: '#F97316', w: 32, h: 32 },
  { key: 'DOOR_LOCK', label: 'Замок двери', color: '#A855F7', w: 32, h: 32 },
  { key: 'TELEPORT', label: 'Телепорт', color: '#22D3EE', w: 48, h: 48 },
  { key: 'DAMAGE_ZONE', label: 'Зона урона', color: '#DC2626', w: 96, h: 96 },
  { key: 'HEAL_ZONE', label: 'Зона лечения', color: '#22C55E', w: 96, h: 96 },
  { key: 'LOOT_DROP', label: 'Дроп лута', color: '#FACC15', w: 32, h: 32 },
  { key: 'FLOOR_HATCH', label: 'Люк (мошки)', color: '#1F2937', w: 40, h: 40 },
  { key: 'PRESSURE_PLATE', label: 'Нажимная плита', color: '#6366F1', w: 48, h: 48 },
  { key: 'TIMER', label: 'Таймер-триггер', color: '#EC4899', w: 32, h: 32 },
  { key: 'POISON_ZONE', label: 'Ядовитая зона', color: '#84CC16', w: 96, h: 96 },
  { key: 'SPEED_ZONE', label: 'Зона ускорения', color: '#06B6D4', w: 96, h: 96 },
  { key: 'SLOW_ZONE', label: 'Зона замедления', color: '#6366F1', w: 96, h: 96 },
  { key: 'SHIELD_ZONE', label: 'Щит-зона', color: '#38BDF8', w: 96, h: 96 },
  { key: 'EXPLOSION', label: 'Взрыв', color: '#F97316', w: 48, h: 48 },
  { key: 'TRAP', label: 'Ловушка', color: '#EF4444', w: 40, h: 40 },
  { key: 'CHECKPOINT', label: 'Чекпоинт', color: '#22C55E', w: 40, h: 40 },
  { key: 'TURRET', label: 'Турель', color: '#64748B', w: 48, h: 48 },
  { key: 'KILL_ZONE', label: 'Смертельная зона', color: '#7F1D1D', w: 96, h: 96 },
  { key: 'FIRE', label: 'Огонь', color: '#F97316', w: 64, h: 64 },
  { key: 'ELECTRIC', label: 'Электричество', color: '#FACC15', w: 64, h: 64 },
  { key: 'RADIATION', label: 'Радиация', color: '#84CC16', w: 96, h: 96 },
  { key: 'WIND', label: 'Ветер', color: '#38BDF8', w: 96, h: 96 },
  { key: 'GRAVITY_ZONE', label: 'Зона гравитации', color: '#A855F7', w: 96, h: 96 },
  { key: 'LOW_GRAVITY', label: 'Низкая гравитация', color: '#C084FC', w: 96, h: 96 },
  { key: 'HIGH_GRAVITY', label: 'Высокая гравитация', color: '#7C3AED', w: 96, h: 96 },
  { key: 'ICE', label: 'Лёд', color: '#7DD3FC', w: 96, h: 96 },
  { key: 'INVINCIBILITY', label: 'Неуязвимость', color: '#FDE047', w: 64, h: 64 },
  { key: 'CUSTOM_SHADER', label: 'Кастомный шейдер', color: '#8B5CF6', w: 64, h: 64 },
  { key: 'SPAWN_ON_ENTER', label: 'Спавн при входе', color: '#EC4899', w: 48, h: 48 },
  { key: 'TELEPORT_TO_TARGET', label: 'Телепорт к цели', color: '#06B6D4', w: 48, h: 48 },
  { key: 'SENSOR', label: 'Сенсор', color: '#22D3EE', w: 32, h: 32 },
  { key: 'SWITCH', label: 'Переключатель', color: '#F59E0B', w: 32, h: 32 },
  { key: 'BUTTON', label: 'Кнопка', color: '#F59E0B', w: 32, h: 32 },
  { key: 'DOOR', label: 'Дверь-триггер', color: '#92400E', w: 16, h: 64 },
  // Shaders
  { key: 'GLITCH', label: 'Шейдер: Глитч', color: '#FF0078', w: 96, h: 96 },
  { key: 'CHROMATIC', label: 'Шейдер: Хроматика', color: '#00FFFF', w: 96, h: 96 },
  { key: 'VIGNETTE', label: 'Шейдер: Виньетка', color: '#1F2937', w: 96, h: 96 },
  { key: 'BLUR', label: 'Шейдер: Размытие', color: '#94A3B8', w: 96, h: 96 },
  { key: 'COLOR_TINT', label: 'Шейдер: Оттенок', color: '#A855F7', w: 96, h: 96 },
  { key: 'INVERT', label: 'Шейдер: Инверсия', color: '#FFFFFF', w: 96, h: 96 },
  { key: 'PIXELATE', label: 'Шейдер: Пиксели', color: '#38BDF8', w: 96, h: 96 },
  { key: 'SCANLINES', label: 'Шейдер: Сканлайны', color: '#22C55E', w: 96, h: 96 },
  { key: 'FOG', label: 'Шейдер: Туман', color: '#CBD5E1', w: 96, h: 96 },
  { key: 'DARKNESS', label: 'Шейдер: Тьма', color: '#0F172A', w: 96, h: 96 },
  { key: 'BLOOM', label: 'Шейдер: Свечение', color: '#FDE68A', w: 96, h: 96 },
  { key: 'HEAT_VISION', label: 'Шейдер: Тепловизор', color: '#F97316', w: 96, h: 96 },
  { key: 'NIGHT_VISION', label: 'Шейдер: Ночное зрение', color: '#22C55E', w: 96, h: 96 },
  { key: 'SEPIA', label: 'Шейдер: Сепия', color: '#A16207', w: 96, h: 96 },
  { key: 'GRAYSCALE', label: 'Шейдер: Ч/Б', color: '#6B7280', w: 96, h: 96 },
  { key: 'POSTERIZE', label: 'Шейдер: Постеризация', color: '#EC4899', w: 96, h: 96 },
  { key: 'WAVE', label: 'Шейдер: Волна', color: '#06B6D4', w: 96, h: 96 },
  { key: 'RIPPLE', label: 'Шейдер: Рябь', color: '#38BDF8', w: 96, h: 96 },
  { key: 'UNDERWATER', label: 'Шейдер: Под водой', color: '#0E7490', w: 96, h: 96 },
  { key: 'DREAM', label: 'Шейдер: Сон', color: '#EC4899', w: 96, h: 96 },
  { key: 'NIGHTMARE', label: 'Шейдер: Кошмар', color: '#7F1D1D', w: 96, h: 96 },
  { key: 'PSYCHEDELIC', label: 'Шейдер: Психоделика', color: '#A855F7', w: 96, h: 96 },
  { key: 'CRT', label: 'Шейдер: CRT', color: '#22C55E', w: 96, h: 96 },
  { key: 'RETRO', label: 'Шейдер: Ретро', color: '#F59E0B', w: 96, h: 96 },
  { key: 'HOLOGRAM', label: 'Шейдер: Голограмма', color: '#38BDF8', w: 96, h: 96 },
  { key: 'NEON', label: 'Шейдер: Неон', color: '#22D3EE', w: 96, h: 96 },
  { key: 'EDGE_DETECT', label: 'Шейдер: Контуры', color: '#FFFFFF', w: 96, h: 96 },
  { key: 'ZOOM_BLUR', label: 'Шейдер: Зум-блюр', color: '#6366F1', w: 96, h: 96 },
  { key: 'MOTION_BLUR', label: 'Шейдер: Моушн-блюр', color: '#64748B', w: 96, h: 96 },
];

const DECOR_TYPES = [
  { key: 'LIGHT', label: 'Свет (точка)', color: '#FDE68A', w: 24, h: 24 },
  { key: 'NEON_SIGN', label: 'Неон-вывеска', color: '#22D3EE', w: 96, h: 32 },
  { key: 'PLANT', label: 'Растение', color: '#22C55E', w: 32, h: 48 },
  { key: 'POSTER', label: 'Постер', color: '#F472B6', w: 48, h: 64 },
  { key: 'CRACK', label: 'Трещина', color: '#475569', w: 64, h: 16 },
  { key: 'GRAFFITI', label: 'Граффити', color: '#A855F7', w: 96, h: 48 },
  { key: 'PIPE', label: 'Труба', color: '#64748B', w: 128, h: 12 },
  { key: 'VENT', label: 'Вентиляция', color: '#94A3B8', w: 48, h: 48 },
  { key: 'BLOOD', label: 'Кровь', color: '#7F1D1D', w: 48, h: 48 },
  { key: 'HOLOGRAM', label: 'Голограмма', color: '#38BDF8', w: 48, h: 80 },
];

const PICKUP_TYPES = [
  { key: 'HEART', label: 'Сердце', color: '#EF4444', w: 24, h: 24 },
  { key: 'HALF_HEART', label: 'Пол-сердца', color: '#F87171', w: 24, h: 24 },
  { key: 'SHIELD', label: 'Щит', color: '#38BDF8', w: 24, h: 24 },
  { key: 'CRED', label: 'Кредиты', color: '#F59E0B', w: 24, h: 24 },
  { key: 'KEY', label: 'Ключ', color: '#A855F7', w: 24, h: 24 },
  { key: 'BATTERY', label: 'Батарея', color: '#22D3EE', w: 24, h: 24 },
  { key: 'BIO_DATA', label: 'Био-данные', color: '#22C55E', w: 24, h: 24 },
  { key: 'IMPLANT', label: 'Имплант (случ.)', color: '#F472B6', w: 28, h: 28 },
  { key: 'AUGMENT', label: 'Аугмент', color: '#C084FC', w: 28, h: 28 },
  { key: 'QUICKHACK', label: 'Взлом (случ.)', color: '#34D399', w: 28, h: 28 },
];

function uid(): string {
  return 'e' + Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
}

function snap(v: number, g: number): number {
  return Math.round(v / g) * g;
}

function enemyColor(type: string): string {
  const mech = ['DRONE', 'SWARM_DRONE', 'SWARM_MITE', 'GUARD_SWARM', 'BOSS_MECH'];
  if (mech.includes(type)) return '#38BDF8';
  if (type.startsWith('BOSS')) return '#EF4444';
  if (type === 'PHANTOM_SNIPER' || type === 'SNIPER') return '#A855F7';
  return '#F59E0B';
}

const ENEMY_LIST = Object.keys(ENEMY_AI_PROFILES) as string[];

const SPECIAL_TRIGGER_KEYS = new Set([
  'TIMER', 'DOOR', 'SENSOR', 'SWITCH', 'BUTTON', 'SPAWN_ON_ENTER', 'TELEPORT_TO_TARGET', 'CUSTOM_SHADER', 'CHECKPOINT', 'TELEPORT', 'ALARM', 'DOOR_LOCK', 'ENEMY_SPAWNER',
]);
const ZONE_TRIGGER_KEYS = new Set([
  'DAMAGE_ZONE', 'HEAL_ZONE', 'POISON_ZONE', 'SPEED_ZONE', 'SLOW_ZONE', 'SHIELD_ZONE', 'KILL_ZONE', 'RADIATION', 'WIND', 'ICE', 'INVINCIBILITY', 'EXPLOSION', 'TRAP', 'TURRET', 'LOOT_DROP', 'PRESSURE_PLATE', 'FLOOR_HATCH', 'FIRE', 'ELECTRIC', 'GRAVITY_ZONE', 'LOW_GRAVITY', 'HIGH_GRAVITY',
]);

function deriveSubcategory(p: PaletteItem): string {
  if (p.category === 'enemies') {
    if (p.subtype.startsWith('BOSS')) return 'Боссы';
    if (p.subtype.includes('SWARM') || p.subtype === 'SWARM_MITE') return 'Рои';
    if (p.subtype === 'DRONE') return 'Дроны';
    if (p.subtype === 'PHANTOM_SNIPER' || p.subtype === 'SNIPER') return 'Снайперы';
    return 'Обычные';
  }
  if (p.category === 'triggers') {
    if (p.label.startsWith('Шейдер:')) return 'Шейдеры';
    if (p.subtype === 'ENEMY_SPAWNER') return 'Спавнеры';
    if (SPECIAL_TRIGGER_KEYS.has(p.subtype)) return 'Спецтриггеры';
    if (ZONE_TRIGGER_KEYS.has(p.subtype) || p.subtype.includes('ZONE')) return 'Зоны и эффекты';
    return 'Прочие триггеры';
  }
  if (p.category === 'inventory') {
    if (p.key.startsWith('weapon:')) return 'Оружие';
    if (p.key.startsWith('implant:')) return 'Импланты';
    if (p.key.startsWith('quickhack:')) return 'Взломы';
    return 'Предметы';
  }
  if (p.category === 'decor') {
    if (p.kind === 'light') return 'Свет';
    return 'Декор';
  }
  if (p.category === 'obstacles') {
    return 'Все препятствия';
  }
  return 'Прочее';
}

function buildPalette(): PaletteItem[] {
  const items: PaletteItem[] = [];
  for (const t of ENEMY_LIST) {
    items.push({
      key: 'enemy:' + t,
      category: 'enemies',
      label: t,
      color: enemyColor(t),
      kind: 'enemy',
      subtype: t,
      w: 28,
      h: 28,
    });
  }
  for (const o of OBSTACLE_TYPES) {
    items.push({
      key: 'obstacle:' + o.key,
      category: 'obstacles',
      label: o.label,
      color: o.color,
      kind: 'obstacle',
      subtype: o.key,
      w: o.w,
      h: o.h,
    });
  }
  for (const t of TRIGGER_TYPES) {
    items.push({
      key: 'trigger:' + t.key,
      category: 'triggers',
      label: t.label,
      color: t.color,
      kind: t.key === 'ENEMY_SPAWNER' ? 'spawner' : t.key === 'FLOOR_HATCH' ? 'trigger' : 'trigger',
      subtype: t.key,
      w: t.w,
      h: t.h,
    });
  }
  for (const d of DECOR_TYPES) {
    items.push({
      key: 'decor:' + d.key,
      category: 'decor',
      label: d.label,
      color: d.color,
      kind: d.key === 'LIGHT' ? 'light' : 'decor',
      subtype: d.key,
      w: d.w,
      h: d.h,
    });
  }
  for (const p of PICKUP_TYPES) {
    items.push({
      key: 'pickup:' + p.key,
      category: 'inventory',
      label: p.label,
      color: p.color,
      kind: 'pickup',
      subtype: p.key,
      w: p.w,
      h: p.h,
    });
  }
  // weapons
  for (const w of WEAPON_POOL) {
    const def = WEAPONS[w];
    items.push({
      key: 'weapon:' + w,
      category: 'inventory',
      label: def.name,
      color: def.color,
      kind: 'pickup',
      subtype: 'WEAPON',
      w: 32,
      h: 20,
    });
  }
  // implants
  for (const id of IMPLANT_POOL) {
    const def = IMPLANTS[id];
    items.push({
      key: 'implant:' + id,
      category: 'inventory',
      label: def.name,
      color: def.color,
      kind: 'pickup',
      subtype: 'IMPLANT',
      w: 24,
      h: 24,
    });
  }
  // quickhacks
  for (const q of QUICKHACK_POOL) {
    const def = QUICKHACKS[q];
    items.push({
      key: 'quickhack:' + q,
      category: 'inventory',
      label: def.name,
      color: def.color,
      kind: 'pickup',
      subtype: 'QUICKHACK',
      w: 24,
      h: 24,
    });
  }
  for (const it of items) it.subcategory = deriveSubcategory(it);
  return items;
}

function snapDoorToWall(x: number, y: number, width: number, height: number, gridSize: number, snap: boolean) {
  const wL = width;
  const hL = height;
  const dl = x;
  const dr = wL - x;
  const dt = y;
  const db = hL - y;
  const min = Math.min(dl, dr, dt, db);
  const round = (v: number) => (snap ? Math.round(v / gridSize) * gridSize : v);
  if (min === dl) {
    return { x: 8, y: Math.max(48, Math.min(hL - 48, round(y))), w: 16, h: 64 };
  }
  if (min === dr) {
    return { x: wL - 8, y: Math.max(48, Math.min(hL - 48, round(y))), w: 16, h: 64 };
  }
  if (min === dt) {
    return { x: Math.max(48, Math.min(wL - 48, round(x))), y: 8, w: 64, h: 16 };
  }
  return { x: Math.max(48, Math.min(wL - 48, round(x))), y: hL - 8, w: 64, h: 16 };
}

function snapDoorToRooms(
  x: number,
  y: number,
  width: number,
  height: number,
  rooms: { x: number; y: number }[],
  gridSize: number,
  snapOn: boolean
): { x: number; y: number; w: number; h: number } {
  if (!rooms || rooms.length === 0) return snapDoorToWall(x, y, width, height, gridSize, snapOn);
  const round = (v: number) => (snapOn ? Math.round(v / gridSize) * gridSize : v);
  let bestSide: 'N' | 'S' | 'E' | 'W' = 'N';
  let bestRoom = rooms[0];
  let bestDist = Infinity;
  for (const r of rooms) {
    const candidates: { side: 'N' | 'S' | 'E' | 'W'; d: number }[] = [
      { side: 'W', d: Math.abs(x - r.x) },
      { side: 'E', d: Math.abs(x - (r.x + ROOM_W)) },
      { side: 'N', d: Math.abs(y - r.y) },
      { side: 'S', d: Math.abs(y - (r.y + ROOM_H)) },
    ];
    for (const c of candidates) {
      if (c.d < bestDist) {
        bestDist = c.d;
        bestSide = c.side;
        bestRoom = r;
      }
    }
  }
  const clampX = (v: number) => Math.max(bestRoom.x + 48, Math.min(bestRoom.x + ROOM_W - 48, round(v)));
  const clampY = (v: number) => Math.max(bestRoom.y + 48, Math.min(bestRoom.y + ROOM_H - 48, round(v)));
  if (bestSide === 'W') return { x: bestRoom.x, y: clampY(y), w: 16, h: 64 };
  if (bestSide === 'E') return { x: bestRoom.x + ROOM_W, y: clampY(y), w: 16, h: 64 };
  if (bestSide === 'N') return { x: clampX(x), y: bestRoom.y, w: 64, h: 16 };
  return { x: clampX(x), y: bestRoom.y + ROOM_H, w: 64, h: 16 };
}

function defaultLevel(): LevelData {
  return {
    version: 1,
    name: 'Новый уровень',
    width: ROOM_W,
    height: ROOM_H,
    gridSize: 32,
    entities: [],
    rooms: [{ x: 0, y: 0 }],
    playerSpawn: { x: ROOM_W / 2, y: ROOM_H / 2 },
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
}

function normalizeLevel(raw: any): LevelData {
  const d = raw && typeof raw === 'object' ? raw : {};
  const entities: EdEntity[] = (Array.isArray(d.entities) ? d.entities : []).map((e: any) => ({
    id: String(e?.id ?? uid()),
    kind: (e?.kind ?? 'obstacle') as EntityKind,
    subtype: String(e?.subtype ?? 'CRATE'),
    x: Number.isFinite(Number(e?.x)) ? Number(e.x) : 0,
    y: Number.isFinite(Number(e?.y)) ? Number(e.y) : 0,
    w: Math.max(1, Number.isFinite(Number(e?.w)) ? Number(e.w) : 32),
    h: Math.max(1, Number.isFinite(Number(e?.h)) ? Number(e.h) : 32),
    rotation: Number.isFinite(Number(e?.rotation)) ? Number(e.rotation) : 0,
    params: e?.params && typeof e.params === 'object' ? e.params : {},
    color: String(e?.color ?? '#64748B'),
    label: String(e?.label ?? e?.subtype ?? 'Объект'),
    layer: Number.isFinite(Number(e?.layer)) ? Number(e.layer) : 0,
  }));
  let rooms = Array.isArray(d.rooms)
    ? d.rooms
        .filter((r: any) => Number.isFinite(Number(r?.x)) && Number.isFinite(Number(r?.y)))
        .map((r: any) => ({ x: Number(r.x), y: Number(r.y) }))
    : [];
  if (rooms.length === 0) {
    const roomEntities = entities.filter((e) => e.kind === 'room');
    rooms = roomEntities.length
      ? roomEntities.map((e) => ({ x: e.x, y: e.y }))
      : [{ x: 0, y: 0 }];
  }
  return {
    version: 1,
    name: String(d.name ?? 'Новый уровень'),
    width: Math.max(ROOM_W, Number(d.width) || ROOM_W),
    height: Math.max(ROOM_H, Number(d.height) || ROOM_H),
    gridSize: Math.max(4, Number(d.gridSize) || 32),
    entities,
    rooms,
    playerSpawn: {
      x: Number.isFinite(Number(d?.playerSpawn?.x)) ? Number(d.playerSpawn.x) : ROOM_W / 2,
      y: Number.isFinite(Number(d?.playerSpawn?.y)) ? Number(d.playerSpawn.y) : ROOM_H / 2,
    },
    createdAt: String(d.createdAt ?? new Date().toISOString()),
    updatedAt: String(d.updatedAt ?? new Date().toISOString()),
  };
}

function entityCategory(e: EdEntity): string {
  if (e.kind === 'enemy') return 'Враги';
  if (e.kind === 'spawner') return 'Спавнеры';
  if (e.kind === 'trigger') return 'Триггеры';
  if (e.kind === 'obstacle') return 'Препятствия';
  if (e.kind === 'light') return 'Свет';
  if (e.kind === 'decor') return 'Декор';
  if (e.kind === 'pickup') return 'Предметы';
  return 'Прочее';
}

const PALETTE = buildPalette();

const EDITOR_SHADER_FILTERS: Record<string, string> = {
  BLUR: 'blur(6px)',
  ZOOM_BLUR: 'blur(4px) brightness(1.1)',
  MOTION_BLUR: 'blur(3px)',
  INVERT: 'invert(1)',
  GRAYSCALE: 'grayscale(1)',
  SEPIA: 'sepia(1)',
  BLOOM: 'brightness(1.4) saturate(1.6) contrast(1.1)',
  CHROMATIC: 'saturate(2) contrast(1.2)',
  VIGNETTE: 'brightness(0.7) contrast(1.2)',
  DARKNESS: 'brightness(0.4) contrast(1.3)',
  FOG: 'brightness(0.9) blur(2px)',
  UNDERWATER: 'hue-rotate(160deg) saturate(1.3) brightness(0.9)',
  DREAM: 'saturate(1.5) brightness(1.1) blur(1px)',
  NIGHTMARE: 'hue-rotate(320deg) saturate(1.4) brightness(0.6) contrast(1.4)',
  PSYCHEDELIC: 'hue-rotate(90deg) saturate(2) contrast(1.2)',
  HEAT_VISION: 'hue-rotate(30deg) saturate(2) brightness(1.1)',
  NIGHT_VISION: 'hue-rotate(90deg) saturate(1.6) brightness(1.05)',
  RETRO: 'sepia(0.6) contrast(1.3) saturate(1.2)',
  CRT: 'contrast(1.2) saturate(1.3)',
  PIXELATE: 'contrast(1.1)',
  NEON: 'saturate(2) brightness(1.2) contrast(1.2)',
  HOLOGRAM: 'hue-rotate(180deg) saturate(1.5) brightness(1.1)',
  GLITCH: 'contrast(1.4) saturate(1.6)',
  SCANLINES: 'contrast(1.1) brightness(0.95)',
  COLOR_TINT: 'hue-rotate(0deg) saturate(1.4)',
  POSTERIZE: 'contrast(1.4) saturate(0.6)',
  EDGE_DETECT: 'contrast(2) brightness(1.2)',
  WAVE: 'blur(1px)',
  RIPPLE: 'blur(1px)',
};

const CATEGORY_LABELS: Record<Category, string> = {
  enemies: 'Враги',
  obstacles: 'Препятствия',
  triggers: 'Триггеры',
  decor: 'Декор',
  inventory: 'Инвентарь',
};

function PaletteIcon({ item }: { item: PaletteItem }) {
  const c = item.color;
  const kind = item.kind;
  if (kind === 'enemy') {
    return (
      <svg width="18" height="18" viewBox="0 0 18 18">
        <circle cx="9" cy="9" r="7" fill={c} />
        <text x="9" y="12" fontSize="7" textAnchor="middle" fill="#000" fontWeight="bold">{item.label.slice(0, 2).toUpperCase()}</text>
      </svg>
    );
  }
  if (kind === 'obstacle') {
    return <svg width="18" height="18" viewBox="0 0 18 18"><rect x="2" y="2" width="14" height="14" rx="2" fill={c} /></svg>;
  }
  if (kind === 'trigger' || kind === 'spawner') {
    return (
      <svg width="18" height="18" viewBox="0 0 18 18">
        <polygon points="9,1 17,9 9,17 1,9" fill={c} fillOpacity="0.55" stroke={c} strokeWidth="1.5" />
      </svg>
    );
  }
  if (kind === 'pickup') {
    return <svg width="18" height="18" viewBox="0 0 18 18"><polygon points="9,2 16,9 9,16 2,9" fill={c} /></svg>;
  }
  if (kind === 'light') {
    return (
      <svg width="18" height="18" viewBox="0 0 18 18">
        <circle cx="9" cy="9" r="8" fill="none" stroke={c} strokeOpacity="0.35" strokeWidth="2" />
        <circle cx="9" cy="9" r="4" fill={c} />
      </svg>
    );
  }
  if (kind === 'decor') {
    return <svg width="18" height="18" viewBox="0 0 18 18"><rect x="3" y="3" width="12" height="12" rx="1" fill={c} /></svg>;
  }
  return <span className="w-3 h-3 inline-block rounded" style={{ background: c }} />;
}

function makeEnemyPreview(e: EdEntity): EnemyState {
  const radius = Math.max(8, Math.min(e.w, e.h) / 2 || 16);
  const wolf = e.subtype === 'WOLF_HUNTER' || e.subtype === 'WOLF_SAMURAI';
  return {
    id: 0,
    type: e.subtype as any,
    species: wolf ? 'WOLF' : 'HUMAN',
    isElite: false,
    name: e.label,
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    radius,
    hp: 100,
    maxHp: 100,
    aimAngle: 0,
    stateTimer: 0,
    attackCooldown: 0,
    telegraphTimer: 0,
    telegraphDuration: 1,
    telegraphAngle: 0,
    shieldAngle: 0,
    walkCycle: 0,
    flashTimer: 0,
    phase: 0,
    blindTimer: 0,
    frozenTimer: 0,
    shockedTimer: 0,
    hackedAllyTimer: 0,
    markedTimer: 0,
    poisonTimer: 0,
    poisonTickTimer: 0,
    burstRemaining: 0,
    burstTimer: 0,
    isBoss: e.subtype.startsWith('BOSS'),
    implants: [],
    energyShield: 0,
    maxEnergyShield: 0,
    shieldRegenDelay: 0,
    chronoActiveTimer: 0,
    chronoCooldownTimer: 0,
    blinkCooldownTimer: 0,
    dashTimer: 0,
    dashCooldownTimer: 0,
    dashDirX: 0,
    dashDirY: 0,
    shockCooldownTimer: 0,
    shockChargeTimer: 0,
    cloakTimer: 0,
    cloakCooldownTimer: 0,
    healCooldownTimer: 0,
    afterimages: [],
    hackUploadTimer: 0,
    hackUploadDuration: 1,
    hackCooldownTimer: 0,
    hackType: null,
    layer: 'REAL',
  } as EnemyState;
}

function makePlayerPreview(): PlayerState {
  return {
    x: 10000,
    y: 0,
    radius: 16,
    aimAngle: 0,
    hp: 100,
    maxHp: 100,
    speed: 0,
    vx: 0,
    vy: 0,
    invulnTimer: 0,
    implants: [],
    weapon: 'REVOLVER',
    ammo: 0,
    maxAmmo: 0,
    reloadTimer: 0,
    reloadDuration: 0,
    fireCooldown: 0,
    credits: 0,
    shield: 0,
    maxShield: 0,
    shieldRegenDelay: 0,
    bioData: 0,
    quickhacks: [],
    quickhackCooldowns: {} as any,
    look: {} as any,
    afterimages: [],
  } as unknown as PlayerState;
}

interface Props {
  onClose: () => void;
  onPlaytest?: (level: LevelData) => void;
}

export const LevelEditor: React.FC<Props> = ({ onClose, onPlaytest }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);

  const [level, setLevel] = useState<LevelData>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) return normalizeLevel(JSON.parse(raw));
    } catch {}
    return defaultLevel();
  });

  const [category, setCategory] = useState<Category>('enemies');
  const [search, setSearch] = useState('');
  const [selectedPaletteKey, setSelectedPaletteKey] = useState<string | null>(null);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const selectedEntityId = selectedIds.length ? selectedIds[0] : null;
  const [contextMenu, setContextMenu] = useState<{ x: number; y: number; entityId: string } | null>(null);
  const [assigningTriggerId, setAssigningTriggerId] = useState<string | null>(null);
  const [tool, setTool] = useState<'select' | 'place' | 'delete' | 'pan'>('pan');
  const [placingRoom, setPlacingRoom] = useState(false);
  const [roomCursor, setRoomCursor] = useState<{ x: number; y: number } | null>(null);
  const [closeConfirmOpen, setCloseConfirmOpen] = useState(false);
  const [rooms, setRooms] = useState<{ x: number; y: number }[]>(() => {
    if (level.rooms && level.rooms.length) return level.rooms.map((r) => ({ x: r.x, y: r.y }));
    const r = level.entities.filter((e) => e.kind === 'room');
    if (r.length) return r.map((e) => ({ x: e.x, y: e.y }));
    return [{ x: 0, y: 0 }];
  });
  const baselineLevelRef = useRef<string>(JSON.stringify(level));

  const [transformMode, setTransformMode] = useState<'move' | 'rotate' | 'scale'>('move');
  const [currentLayer, setCurrentLayer] = useState<number>(0);
  useEffect(() => { setSelectedIds([]); }, [currentLayer]);
  const transformRef = useRef<any>(null);
  const [showGrid, setShowGrid] = useState(true);
  const [snapOn, setSnapOn] = useState(true);
  const [preview, setPreview] = useState(false);
  const [propsOpen, setPropsOpen] = useState(true);
  const [levelPropsOpen, setLevelPropsOpen] = useState(false);
  const [rightWidth, setRightWidth] = useState<number>(() => {
    const v = Number(localStorage.getItem('redlife_editor_rightw'));
    return Number.isFinite(v) && v > 0 ? v : 288;
  });
  const [bottomHeight, setBottomHeight] = useState<number>(() => {
    const v = Number(localStorage.getItem('redlife_editor_bottomh'));
    return Number.isFinite(v) && v > 0 ? v : 120;
  });
  const rightResizeRef = useRef<{ startX: number; startW: number } | null>(null);
  const bottomResizeRef = useRef<{ startY: number; startH: number } | null>(null);
  const paletteScrollRef = useRef<HTMLDivElement | null>(null);
  const isPlacingRef = useRef(false);
  const lastPlaceCellRef = useRef<{ x: number; y: number } | null>(null);

  // camera
  const camRef = useRef({ x: 0, y: 0, zoom: 1 });
  const [cam, setCam] = useState({ x: 0, y: 0, zoom: 1 });
  const panState = useRef<{ active: boolean; lastX: number; lastY: number }>({ active: false, lastX: 0, lastY: 0 });
  const dragEntity = useRef<{ ids: string[]; startMouse: { x: number; y: number }; startPos: Record<string, { x: number; y: number }> } | null>(null);

  const selectedEntity = level.entities.find((e) => e.id === selectedEntityId) || null;
  const selectedPalette = PALETTE.find((p) => p.key === selectedPaletteKey) || null;

  const filteredPalette = useMemo(() => {
    return PALETTE.filter((p) => {
      if (p.category !== category) return false;
      if (search && !p.label.toLowerCase().includes(search.toLowerCase())) return false;
      return true;
    });
  }, [category, search]);

  const paletteGroups = useMemo(() => {
    const groups = new Map<string, PaletteItem[]>();
    for (const p of filteredPalette) {
      const sc = p.subcategory ?? 'Прочее';
      if (!groups.has(sc)) groups.set(sc, []);
      groups.get(sc)!.push(p);
    }
    return Array.from(groups.entries());
  }, [filteredPalette]);

  // persist
  const persistLocal = useCallback((next: LevelData) => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {}
  }, []);

  const updateLevel = useCallback(
    (updater: (prev: LevelData) => LevelData) => {
      setLevel((prev) => {
        const next = updater(prev);
        next.updatedAt = new Date().toISOString();
        persistLocal(next);
        return next;
      });
    },
    [persistLocal]
  );

  const placeRoomAt = useCallback((cx: number, cy: number) => {
    const t = Math.max(8, Math.round(level.gridSize / 2));
    const roomW = Math.min(level.width, 480);
    const roomH = Math.min(level.height, 320);
    const x0 = Math.max(0, cx - roomW / 2);
    const y0 = Math.max(0, cy - roomH / 2);
    const doors = level.entities.filter((e) => e.subtype === 'DOOR');
    const sideOf = (d: EdEntity) => {
      const dl = d.x - x0;
      const dr = x0 + roomW - d.x;
      const dt = d.y - y0;
      const db = y0 + roomH - d.y;
      const m = Math.min(dl, dr, dt, db);
      if (m === dl) return 'W';
      if (m === dr) return 'E';
      if (m === dt) return 'N';
      return 'S';
    };
    const walls: EdEntity[] = [];
    const mk = (x: number, y: number, w: number, h: number) => {
      if (w < t || h < t) return;
      walls.push({ id: uid(), kind: 'obstacle', subtype: 'WALL', x, y, w, h, rotation: 0, params: {}, color: '#64748B', label: 'Стена', layer: 0 });
    };
    const splitH = (y: number, doorsOnSide: EdEntity[], xStart: number, xEnd: number) => {
      const intervals = doorsOnSide
        .map((d) => ({ a: d.x - d.w / 2 - 4, b: d.x + d.w / 2 + 4 }))
        .sort((u, v) => u.a - v.a);
      let cursor = xStart;
      for (const iv of intervals) {
        const a = Math.max(xStart, iv.a);
        const b = Math.min(xEnd, iv.b);
        if (a > cursor) mk(cursor, y, a - cursor, t);
        cursor = Math.max(cursor, b);
      }
      if (cursor < xEnd) mk(cursor, y, xEnd - cursor, t);
    };
    const splitV = (x: number, doorsOnSide: EdEntity[], yStart: number, yEnd: number) => {
      const intervals = doorsOnSide
        .map((d) => ({ a: d.y - d.h / 2 - 4, b: d.y + d.h / 2 + 4 }))
        .sort((u, v) => u.a - v.a);
      let cursor = yStart;
      for (const iv of intervals) {
        const a = Math.max(yStart, iv.a);
        const b = Math.min(yEnd, iv.b);
        if (a > cursor) mk(x, cursor, t, a - cursor);
        cursor = Math.max(cursor, b);
      }
      if (cursor < yEnd) mk(x, cursor, t, yEnd - cursor);
    };
    splitH(y0, doors.filter((d) => sideOf(d) === 'N'), x0, x0 + roomW);
    splitH(y0 + roomH - t, doors.filter((d) => sideOf(d) === 'S'), x0, x0 + roomW);
    splitV(x0, doors.filter((d) => sideOf(d) === 'W'), y0, y0 + roomH);
    splitV(x0 + roomW - t, doors.filter((d) => sideOf(d) === 'E'), y0, y0 + roomH);
    updateLevel((p) => ({
      ...p,
      width: Math.max(p.width, x0 + roomW),
      height: Math.max(p.height, y0 + roomH),
      entities: [...p.entities.filter((e) => !(e.kind === 'obstacle' && e.subtype === 'WALL' && e.x >= x0 && e.x <= x0 + roomW && e.y >= y0 && e.y <= y0 + roomH)), ...walls],
    }));
  }, [level, updateLevel]);

  const fitView = useCallback((nextRooms: { x: number; y: number }[]) => {
    if (!nextRooms.length) return;
    const rect = canvasRef.current?.getBoundingClientRect();
    const vw = rect?.width || ROOM_W;
    const vh = rect?.height || ROOM_H;
    const minX = Math.min(...nextRooms.map((r) => r.x));
    const minY = Math.min(...nextRooms.map((r) => r.y));
    const maxX = Math.max(...nextRooms.map((r) => r.x + ROOM_W));
    const maxY = Math.max(...nextRooms.map((r) => r.y + ROOM_H));
    const pad = 48;
    const zoom = Math.max(0.1, Math.min(1.25, Math.min(vw / (maxX - minX + pad * 2), vh / (maxY - minY + pad * 2))));
    const nextCam = {
      x: vw / 2 - (minX + maxX) / 2,
      y: vh / 2 - (minY + maxY) / 2,
      zoom,
    };
    setCam(nextCam);
    camRef.current = nextCam;
  }, []);

  const createRoomRegion = useCallback((rx: number, ry: number) => {
    if (rooms.some((r) => r.x === rx && r.y === ry)) return;
    const roomW = ROOM_W;
    const roomH = ROOM_H;
    let x0 = rx;
    let y0 = ry;
    let nextRooms = [...rooms, { x: x0, y: y0 }];
    // Keep all rooms in non-negative space: shift everything if needed.
    const allRooms = nextRooms;
    const minX = Math.min(...allRooms.map((r) => r.x));
    const minY = Math.min(...allRooms.map((r) => r.y));
    const shiftX = minX < 0 ? -minX : 0;
    const shiftY = minY < 0 ? -minY : 0;
    if (shiftX || shiftY) {
      nextRooms = nextRooms.map((r) => ({ x: r.x + shiftX, y: r.y + shiftY }));
      x0 += shiftX; y0 += shiftY;
      // shift existing entities too
      updateLevel((p) => ({
        ...p,
        entities: p.entities.map((e) => ({ ...e, x: e.x + shiftX, y: e.y + shiftY })),
        playerSpawn: { x: p.playerSpawn.x + shiftX, y: p.playerSpawn.y + shiftY },
        width: p.width + shiftX,
        height: p.height + shiftY,
      }));
    }
    const adj = rooms.map((r) => ({ x: r.x + shiftX, y: r.y + shiftY })).find((r) => Math.abs(r.x - x0) === roomW && r.y === y0 || r.x === x0 && Math.abs(r.y - y0) === roomH);
    const doorEnt = adj ? (() => {
      const vertical = adj.y === y0;
      const dx = vertical ? (adj.x < x0 ? adj.x + roomW : x0 + roomW) : (x0 + roomW / 2);
      const dy = vertical ? (y0 + roomH / 2) : (adj.y < y0 ? adj.y + roomH : y0 + roomH);
      return { id: uid(), kind: 'trigger' as any, subtype: 'DOOR', x: dx, y: dy, w: vertical ? 16 : 64, h: vertical ? 64 : 16, rotation: 0, params: { doorMode: 'cleared', activatorId: null }, color: '#92400E', label: 'Дверь', layer: 0 };
    })() : null;
    updateLevel((p) => ({
      ...p,
      width: Math.max(p.width, x0 + roomW),
      height: Math.max(p.height, y0 + roomH),
      rooms: nextRooms,
      entities: doorEnt ? [...p.entities, doorEnt] : p.entities,
    }));
    setRooms(nextRooms);
    fitView(nextRooms);
  }, [level, updateLevel, rooms, fitView]);

  const setLevelSize = useCallback((axis: 'width' | 'height', value: number) => {
    if (!Number.isFinite(value)) return;
    const minW = Math.max(ROOM_W, ...rooms.map((r) => r.x + ROOM_W));
    const minH = Math.max(ROOM_H, ...rooms.map((r) => r.y + ROOM_H));
    updateLevel((p) => ({ ...p, [axis]: Math.max(axis === 'width' ? minW : minH, Math.round(value)) }));
  }, [rooms, updateLevel]);

  const setGridSize = useCallback((value: number) => {
    if (!Number.isFinite(value)) return;
    updateLevel((p) => ({ ...p, gridSize: Math.max(4, Math.round(value)) }));
  }, [updateLevel]);

  const addRoom = useCallback(() => {
    for (const r of rooms) {
      const candidates = [
        { x: r.x + ROOM_W, y: r.y },
        { x: r.x, y: r.y + ROOM_H },
        { x: r.x - ROOM_W, y: r.y },
        { x: r.x, y: r.y - ROOM_H },
      ];
      const free = candidates.find((c) => !rooms.some((rr) => rr.x === c.x && rr.y === c.y));
      if (free) { createRoomRegion(free.x, free.y); return; }
    }
  }, [rooms, createRoomRegion]);

  useEffect(() => {
    if (!level.rooms || level.rooms.length === 0) {
      const r = [{ x: 0, y: 0 }];
      setRooms(r);
      updateLevel((p) => ({ ...p, rooms: r, width: Math.max(p.width, ROOM_W), height: Math.max(p.height, ROOM_H) }));
    } else {
      setRooms(level.rooms);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // fit all rooms into view whenever the room layout changes
  useEffect(() => {
    const id = window.setTimeout(() => fitView(rooms), 80);
    return () => window.clearTimeout(id);
  }, [rooms, fitView]);

  // canvas sizing
  useEffect(() => {
    const resize = () => {
      const c = canvasRef.current;
      if (!c) return;
      const dpr = window.devicePixelRatio || 1;
      const rect = c.getBoundingClientRect();
      c.width = Math.max(1, Math.floor(rect.width * dpr));
      c.height = Math.max(1, Math.floor(rect.height * dpr));
    };
    resize();
    window.addEventListener('resize', resize);
    const ro = new ResizeObserver(resize);
    if (containerRef.current) ro.observe(containerRef.current);
    return () => { window.removeEventListener('resize', resize); ro.disconnect(); };
  }, []);

  // render loop
  useEffect(() => {
    let raf = 0;
    const draw = () => {
      const c = canvasRef.current;
      if (!c) { raf = requestAnimationFrame(draw); return; }
      const ctx = c.getContext('2d');
      if (!ctx) { raf = requestAnimationFrame(draw); return; }
      const dpr = window.devicePixelRatio || 1;
      const W = c.width / dpr;
      const H = c.height / dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);

      const { x: cx, y: cy, zoom } = cam;
      const g = level.gridSize;

      // background
      ctx.fillStyle = '#0A0B10';
      ctx.fillRect(0, 0, W, H);

      ctx.save();
      ctx.translate(W / 2, H / 2);
      ctx.scale(zoom, zoom);
      ctx.translate(-W / 2 + cx, -H / 2 + cy);

      // level bounds
      ctx.fillStyle = 'rgba(20,22,28,0.9)';
      ctx.fillRect(0, 0, level.width, level.height);
      ctx.strokeStyle = 'rgba(245,158,11,0.6)';
      ctx.lineWidth = 2 / zoom;
      ctx.strokeRect(0, 0, level.width, level.height);

      // grid (skip absurdly dense grids to avoid freezing the editor)
      if (showGrid && level.width / g + level.height / g <= 4000) {
        ctx.strokeStyle = 'rgba(100,116,139,0.18)';
        ctx.lineWidth = 1 / zoom;
        for (let x = 0; x <= level.width; x += g) {
          ctx.beginPath();
          ctx.moveTo(x, 0);
          ctx.lineTo(x, level.height);
          ctx.stroke();
        }
        for (let y = 0; y <= level.height; y += g) {
          ctx.beginPath();
          ctx.moveTo(0, y);
          ctx.lineTo(level.width, y);
          ctx.stroke();
        }
      }

      // room regions (solid lines, no dashes)
      ctx.strokeStyle = 'rgba(56,189,248,0.55)';
      ctx.lineWidth = 2 / zoom;
      for (const r of rooms) {
        ctx.strokeRect(r.x, r.y, ROOM_W, ROOM_H);
      }

      // entities (sorted by layer)
      const sortedEntities = [...level.entities].sort((a, b) => (a.layer ?? 0) - (b.layer ?? 0));
      for (const e of sortedEntities) {
        const isCurrentLayer = (e.layer ?? 0) === currentLayer;
        ctx.globalAlpha = isCurrentLayer ? 1 : 0.5;
        drawEntity(ctx, e, selectedIds.includes(e.id), preview, zoom);
        ctx.globalAlpha = 1;
      }

      // dashed binding lines for triggers bound to objects
      if (!preview) {
        for (const e of level.entities) {
          const tid = e.params?.targetId;
          if (!tid) continue;
          const target = level.entities.find((x) => x.id === tid);
          if (!target) continue;
          ctx.save();
          ctx.strokeStyle = e.color;
          ctx.lineWidth = 1.5 / zoom;
          ctx.setLineDash([6 / zoom, 4 / zoom]);
          ctx.globalAlpha = 0.85;
          ctx.beginPath();
          ctx.moveTo(e.x, e.y);
          ctx.lineTo(target.x, target.y);
          ctx.stroke();
          ctx.setLineDash([]);
          // arrow head at target
          const ang = Math.atan2(target.y - e.y, target.x - e.x);
          const ah = 8 / zoom;
          ctx.beginPath();
          ctx.moveTo(target.x, target.y);
          ctx.lineTo(target.x - ah * Math.cos(ang - 0.4), target.y - ah * Math.sin(ang - 0.4));
          ctx.moveTo(target.x, target.y);
          ctx.lineTo(target.x - ah * Math.cos(ang + 0.4), target.y - ah * Math.sin(ang + 0.4));
          ctx.stroke();
          ctx.restore();
        }
      }

      // visual transform handles
      if (!preview && selectedIds.length === 1 && (transformMode === 'rotate' || transformMode === 'scale')) {
        const ent = level.entities.find((e) => e.id === selectedIds[0]);
        if (ent) {
          const hs = getEntityHandles(ent);
          const hr = 6 / zoom;
          for (const h of hs) {
            if (transformMode === 'rotate' && h.name !== 'rot') continue;
            if (transformMode === 'scale' && h.name === 'rot') continue;
            ctx.save();
            if (h.name === 'rot') {
              // connector line
              const r0 = ((ent.rotation || 0) * Math.PI) / 180;
              const cos = Math.cos(r0), sin = Math.sin(r0);
              const hh = ent.h / 2;
              const top = { x: ent.x + 0 * cos - (-hh) * sin, y: ent.y + 0 * sin + (-hh) * cos };
              ctx.strokeStyle = '#F59E0B';
              ctx.lineWidth = 1.5 / zoom;
              ctx.beginPath();
              ctx.moveTo(top.x, top.y);
              ctx.lineTo(h.x, h.y);
              ctx.stroke();
              ctx.fillStyle = '#F59E0B';
              ctx.strokeStyle = '#000';
              ctx.lineWidth = 1 / zoom;
              ctx.beginPath();
              ctx.arc(h.x, h.y, hr, 0, Math.PI * 2);
              ctx.fill();
              ctx.stroke();
            } else {
              ctx.fillStyle = '#22D3EE';
              ctx.strokeStyle = '#000';
              ctx.lineWidth = 1 / zoom;
              ctx.fillRect(h.x - hr, h.y - hr, hr * 2, hr * 2);
              ctx.strokeRect(h.x - hr, h.y - hr, hr * 2, hr * 2);
            }
            ctx.restore();
          }
        }
      }

      // room placement preview
      if (placingRoom && roomCursor) {
        const t = Math.max(8, Math.round(level.gridSize / 2));
        const roomW = Math.min(level.width, 480);
        const roomH = Math.min(level.height, 320);
        const x0 = Math.max(0, Math.min(level.width - roomW, roomCursor.x - roomW / 2));
        const y0 = Math.max(0, Math.min(level.height - roomH, roomCursor.y - roomH / 2));
        ctx.save();
        ctx.strokeStyle = 'rgba(245,158,11,0.9)';
        ctx.lineWidth = 2 / zoom;
        ctx.strokeRect(x0, y0, roomW, roomH);
        ctx.fillStyle = 'rgba(245,158,11,0.08)';
        ctx.fillRect(x0, y0, roomW, roomH);
        // walls thickness preview
        ctx.strokeStyle = 'rgba(100,116,139,0.9)';
        ctx.lineWidth = t;
        ctx.strokeRect(x0 + t / 2, y0 + t / 2, roomW - t, roomH - t);
        // crosshair
        ctx.strokeStyle = 'rgba(239,68,68,0.9)';
        ctx.lineWidth = 2 / zoom;
        ctx.beginPath();
        ctx.moveTo(roomCursor.x - 12 / zoom, roomCursor.y);
        ctx.lineTo(roomCursor.x + 12 / zoom, roomCursor.y);
        ctx.moveTo(roomCursor.x, roomCursor.y - 12 / zoom);
        ctx.lineTo(roomCursor.x, roomCursor.y + 12 / zoom);
        ctx.stroke();
        ctx.restore();
      }

      // room plus icons (constant screen size, hidden in preview)
      if (!preview) {
        const offs = 24 / zoom;
        const rad = 12 / zoom;
        const arm = 6 / zoom;
        for (const r of rooms) {
          const cx = r.x + ROOM_W / 2;
          const cy = r.y + ROOM_H / 2;
          const icons = [
            { x: r.x + ROOM_W + offs, y: cy, nx: r.x + ROOM_W, ny: r.y },
            { x: r.x - offs, y: cy, nx: r.x - ROOM_W, ny: r.y },
            { x: cx, y: r.y + ROOM_H + offs, nx: r.x, ny: r.y + ROOM_H },
            { x: cx, y: r.y - offs, nx: r.x, ny: r.y - ROOM_H },
          ].filter((ic) => !rooms.some((rr) => rr.x === ic.nx && rr.y === ic.ny));
          for (const ic of icons) {
            ctx.save();
            ctx.fillStyle = 'rgba(34,197,94,0.95)';
            ctx.strokeStyle = '#000';
            ctx.lineWidth = 2 / zoom;
            ctx.beginPath();
            ctx.arc(ic.x, ic.y, rad, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
            ctx.strokeStyle = '#fff';
            ctx.beginPath();
            ctx.moveTo(ic.x - arm, ic.y);
            ctx.lineTo(ic.x + arm, ic.y);
            ctx.moveTo(ic.x, ic.y - arm);
            ctx.lineTo(ic.x, ic.y + arm);
            ctx.stroke();
            ctx.restore();
          }
        }
      }

      // player spawn
      ctx.fillStyle = '#34D399';
      ctx.beginPath();
      ctx.arc(level.playerSpawn.x, level.playerSpawn.y, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#000';
      ctx.lineWidth = 2 / zoom;
      ctx.stroke();
      ctx.fillStyle = '#fff';
      ctx.font = `${12 / zoom}px monospace`;
      ctx.textAlign = 'center';
      ctx.fillText('P', level.playerSpawn.x, level.playerSpawn.y + 4);

      // placement ghost
      if (tool === 'place' && selectedPalette && !preview) {
        // handled on pointer move? we draw at mouse world pos stored
      }

      ctx.restore();

      // HUD overlay text
      ctx.fillStyle = 'rgba(226,232,240,0.7)';
      ctx.font = '11px monospace';
      ctx.textAlign = 'left';
      ctx.fillText(`zoom ${zoom.toFixed(2)}  entities ${level.entities.length}  ${level.name}`, 8, H - 8);

      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  },     [cam, level, showGrid, selectedIds, preview, tool, selectedPalette, transformMode, currentLayer, placingRoom, roomCursor, rooms]);

  // world coordinate from client
  const clientToWorld = useCallback(
    (clientX: number, clientY: number) => {
      const c = canvasRef.current;
      if (!c) return { x: 0, y: 0 };
      const rect = c.getBoundingClientRect();
      const dpr = window.devicePixelRatio || 1;
      const W = c.width / dpr;
      const H = c.height / dpr;
      const sx = clientX - rect.left;
      const sy = clientY - rect.top;
      const { x: cx, y: cy, zoom } = cam;
      const wx = (sx - W / 2) / zoom + W / 2 - cx;
      const wy = (sy - H / 2) / zoom + H / 2 - cy;
      return { x: wx, y: wy };
    },
    [cam]
  );

  const findEntityAt = useCallback(
    (wx: number, wy: number): EdEntity | null => {
      // topmost = highest layer, then last in array
      const sorted = [...level.entities].sort((a, b) => (a.layer ?? 0) - (b.layer ?? 0));
      for (let i = sorted.length - 1; i >= 0; i--) {
        const e = sorted[i];
        if ((e.layer ?? 0) !== currentLayer) continue;
        const hw = e.w / 2;
        const hh = e.h / 2;
        if (wx >= e.x - hw && wx <= e.x + hw && wy >= e.y - hh && wy <= e.y + hh) {
          return e;
        }
      }
      return null;
    },
    [level.entities, currentLayer]
  );

  const getEntityHandles = useCallback((e: EdEntity) => {
    const r = ((e.rotation || 0) * Math.PI) / 180;
    const cos = Math.cos(r), sin = Math.sin(r);
    const toWorld = (lx: number, ly: number) => ({ x: e.x + lx * cos - ly * sin, y: e.y + lx * sin + ly * cos });
    const hw = e.w / 2, hh = e.h / 2;
    const handles: { name: string; x: number; y: number }[] = [];
    for (const [name, lx, ly] of [['nw', -hw, -hh], ['ne', hw, -hh], ['se', hw, hh], ['sw', -hw, hh]] as any) {
      const p = toWorld(lx, ly); handles.push({ name, x: p.x, y: p.y });
    }
    handles.push({ name: 'n', ...toWorld(0, -hh) });
    handles.push({ name: 's', ...toWorld(0, hh) });
    handles.push({ name: 'e', ...toWorld(hw, 0) });
    handles.push({ name: 'w', ...toWorld(-hw, 0) });
    const rot = toWorld(0, -hh - 30); handles.push({ name: 'rot', x: rot.x, y: rot.y });
    return handles;
  }, []);

  const findHandle = useCallback((e: EdEntity, wx: number, wy: number, mode: string) => {
    const hs = getEntityHandles(e);
    const thr = 12 / (camRef.current?.zoom || 1);
    const wanted = mode === 'rotate' ? ['rot'] : mode === 'scale' ? ['nw', 'ne', 'se', 'sw', 'n', 's', 'e', 'w'] : [];
    for (const h of hs) {
      if (!wanted.includes(h.name)) continue;
      if (Math.hypot(h.x - wx, h.y - wy) <= thr) return h.name;
    }
    return null;
  }, [getEntityHandles]);

  const placeAt = useCallback(
    (wx: number, wy: number) => {
      if (!selectedPalette) return;
      const g = level.gridSize;
      let px = snapOn ? snap(wx, g) : wx;
      let py = snapOn ? snap(wy, g) : wy;
      const last = lastPlaceCellRef.current;
      if (last && last.x === px && last.y === py) return;
      lastPlaceCellRef.current = { x: px, y: py };
      let subtype = selectedPalette.subtype;
      let params: Record<string, any> = {};
      let pw = selectedPalette.w;
      let ph = selectedPalette.h;
      if (selectedPalette.key.startsWith('weapon:')) {
        subtype = 'WEAPON';
        params = { weaponId: selectedPalette.key.slice(7) };
      } else if (selectedPalette.key.startsWith('implant:')) {
        subtype = 'IMPLANT';
        params = { implantId: selectedPalette.key.slice(8) };
      } else if (selectedPalette.key.startsWith('quickhack:')) {
        subtype = 'QUICKHACK';
        params = { quickhackId: selectedPalette.key.slice(10) };
      } else if (subtype === 'ENEMY_SPAWNER') {
        params = { enemyType: 'PATROL', count: 3, delay: 2, interval: 5, repeat: true };
      } else if (subtype === 'LIGHT') {
        params = { radius: 180, color: '#FDE68A', intensity: 0.6 };
      } else if (subtype === 'DOOR') {
        params = { doorMode: 'cleared', activatorId: null };
        const snapped = snapDoorToRooms(px, py, level.width, level.height, rooms, level.gridSize, snapOn);
        px = snapped.x; py = snapped.y; pw = snapped.w; ph = snapped.h;
      }
      const ent: EdEntity = {
        id: uid(),
        kind: selectedPalette.kind,
        subtype,
        x: px,
        y: py,
        w: pw,
        h: ph,
        rotation: 0,
        params,
        color: selectedPalette.color,
        label: selectedPalette.label,
        layer: currentLayer,
      };
      updateLevel((prev) => ({ ...prev, entities: [...prev.entities, ent] }));
      setSelectedIds([ent.id]);
    },
    [selectedPalette, level.gridSize, snapOn, updateLevel, currentLayer, level.width, level.height, rooms]
  );

  // pointer handlers
  const onPointerDown = useCallback(
    (e: React.PointerEvent<HTMLCanvasElement>) => {
      const c = canvasRef.current;
      if (!c) return;
      c.setPointerCapture(e.pointerId);
      const { x: wx, y: wy } = clientToWorld(e.clientX, e.clientY);

      if (placingRoom) {
        if (e.button === 1 || e.button === 2) {
          panState.current = { active: true, lastX: e.clientX, lastY: e.clientY };
          return;
        }
        if (e.button === 0) {
          placeRoomAt(wx, wy);
          return;
        }
        return;
      }

      // plus icon click to create adjacent room
      if (e.button === 0 && !preview) {
        const z = cam.zoom || 1;
        const offs = 24 / z;
        for (const r of rooms) {
          const cx = r.x + ROOM_W / 2;
          const cy = r.y + ROOM_H / 2;
          const icons = [
            { x: r.x + ROOM_W + offs, y: cy, nx: r.x + ROOM_W, ny: r.y },
            { x: r.x - offs, y: cy, nx: r.x - ROOM_W, ny: r.y },
            { x: cx, y: r.y + ROOM_H + offs, nx: r.x, ny: r.y + ROOM_H },
            { x: cx, y: r.y - offs, nx: r.x, ny: r.y - ROOM_H },
          ].filter((ic) => !rooms.some((rr) => rr.x === ic.nx && rr.y === ic.ny));
          for (const ic of icons) {
            if (Math.hypot(wx - ic.x, wy - ic.y) < 18 / z) {
              createRoomRegion(ic.nx, ic.ny);
              return;
            }
          }
        }
      }

      // right-click on an object is reserved for its context menu
      if (e.button === 2 && tool === 'select' && findEntityAt(wx, wy)) return;

      // pan with middle/right or pan tool
      if (e.button === 1 || e.button === 2 || tool === 'pan') {
        panState.current = { active: true, lastX: e.clientX, lastY: e.clientY };
        return;
      }

      if (tool === 'delete') {
        const ent = findEntityAt(wx, wy);
        if (ent) {
          updateLevel((prev) => ({ ...prev, entities: prev.entities.filter((x) => x.id !== ent.id) }));
          setSelectedIds((prev) => prev.filter((id) => id !== ent.id));
        }
        return;
      }

      if (tool === 'place' && selectedPalette) {
        isPlacingRef.current = true;
        lastPlaceCellRef.current = null;
        placeAt(wx, wy);
        return;
      }

      // select tool: visual transform handles
      if (tool === 'select' && selectedIds.length === 1) {
        const selEnt = level.entities.find((x) => x.id === selectedIds[0]);
        if (selEnt && selEnt.subtype !== 'DOOR') {
          const hn = findHandle(selEnt, wx, wy, transformMode);
          if (hn) {
            transformRef.current = { type: transformMode === 'rotate' ? 'rotate' : 'scale', id: selEnt.id, handle: hn, startMouse: { x: wx, y: wy }, entity: { ...selEnt } };
            return;
          }
        }
      }

      // select tool
      const ent = findEntityAt(wx, wy);
      if (ent) {
        if (e.ctrlKey || e.metaKey) {
          setSelectedIds((prev) =>
            prev.includes(ent.id) ? prev.filter((id) => id !== ent.id) : [...prev, ent.id]
          );
          return;
        }
        const ids = selectedIds.includes(ent.id) ? selectedIds : [ent.id];
        if (!selectedIds.includes(ent.id)) setSelectedIds([ent.id]);
        // prepare drag for selected group
        const startPos: Record<string, { x: number; y: number }> = {};
        for (const id of ids) {
          const e2 = level.entities.find((x) => x.id === id);
          if (e2) startPos[id] = { x: e2.x, y: e2.y };
        }
        dragEntity.current = { ids, startMouse: { x: wx, y: wy }, startPos };
      } else {
        // click on empty: set player spawn if holding shift
        if (e.shiftKey) {
          updateLevel((prev) => ({ ...prev, playerSpawn: { x: snapOn ? snap(wx, level.gridSize) : wx, y: snapOn ? snap(wy, level.gridSize) : wy } }));
        } else if (!(e.ctrlKey || e.metaKey)) {
          setSelectedIds([]);
        }
      }
    },
    [placingRoom, preview, cam.zoom, rooms, createRoomRegion, placeRoomAt, tool, findEntityAt, selectedPalette, placeAt, selectedIds, level.entities, level.gridSize, snapOn, updateLevel, clientToWorld, transformMode, findHandle]
  );

  const onPointerMove = useCallback(
    (e: React.PointerEvent<HTMLCanvasElement>) => {
      if (panState.current.active) {
        const dx = e.clientX - panState.current.lastX;
        const dy = e.clientY - panState.current.lastY;
        panState.current.lastX = e.clientX;
        panState.current.lastY = e.clientY;
        setCam((prev) => ({ ...prev, x: prev.x + dx / prev.zoom, y: prev.y + dy / prev.zoom }));
        camRef.current = { ...camRef.current, x: camRef.current.x + dx / camRef.current.zoom, y: camRef.current.y + dy / camRef.current.zoom };
        return;
      }
      if (placingRoom) {
        setRoomCursor(clientToWorld(e.clientX, e.clientY));
        return;
      }
      if (transformRef.current) {
        const { x: wx, y: wy } = clientToWorld(e.clientX, e.clientY);
        const tr = transformRef.current;
        const e0 = tr.entity;
        const r0 = ((e0.rotation || 0) * Math.PI) / 180;
        const cos0 = Math.cos(r0), sin0 = Math.sin(r0);
        if (tr.type === 'rotate') {
          const a0 = Math.atan2(tr.startMouse.y - e0.y, tr.startMouse.x - e0.x);
          const a1 = Math.atan2(wy - e0.y, wx - e0.x);
          const delta = (a1 - a0) * 180 / Math.PI;
          let newRot = e0.rotation + delta;
          if (snapOn) newRot = Math.round(newRot / 15) * 15;
          updateLevel((prev) => ({
            ...prev,
            entities: prev.entities.map((en) => (en.id === tr.id ? { ...en, rotation: newRot } : en)),
          }));
        } else {
          const dx = wx - e0.x, dy = wy - e0.y;
          const localX = dx * cos0 + dy * sin0;
          const localY = -dx * sin0 + dy * cos0;
          const w0 = e0.w, h0 = e0.h;
          let newW = w0, newH = h0;
          const handle = tr.handle as string;
          if (handle.includes('e')) newW = Math.max(2, 2 * localX);
          if (handle.includes('w')) newW = Math.max(2, -2 * localX);
          if (handle.includes('s')) newH = Math.max(2, 2 * localY);
          if (handle.includes('n')) newH = Math.max(2, -2 * localY);
          let shiftX = 0, shiftY = 0;
          if (handle.includes('e') || handle.includes('w')) {
            const deltaW = newW - w0;
            const sign = handle.includes('e') ? 1 : -1;
            shiftX = sign * deltaW / 2;
          }
          if (handle.includes('n') || handle.includes('s')) {
            const deltaH = newH - h0;
            const sign = handle.includes('s') ? 1 : -1;
            shiftY = sign * deltaH / 2;
          }
          const worldShiftX = shiftX * cos0 - shiftY * sin0;
          const worldShiftY = shiftX * sin0 + shiftY * cos0;
          let cx = e0.x + worldShiftX;
          let cy = e0.y + worldShiftY;
          if (snapOn) {
            const g = level.gridSize;
            newW = Math.max(2, snap(newW, g));
            newH = Math.max(2, snap(newH, g));
            cx = snap(cx, g);
            cy = snap(cy, g);
          }
          updateLevel((prev) => ({
            ...prev,
            entities: prev.entities.map((en) => (en.id === tr.id ? { ...en, x: cx, y: cy, w: newW, h: newH } : en)),
          }));
        }
        return;
      }

      if (isPlacingRef.current && tool === 'place' && selectedPalette) {
        const { x: wx, y: wy } = clientToWorld(e.clientX, e.clientY);
        placeAt(wx, wy);
        return;
      }
      if (dragEntity.current) {
        const { x: wx, y: wy } = clientToWorld(e.clientX, e.clientY);
        const de = dragEntity.current;
        const g = level.gridSize;
        const dx = wx - de.startMouse.x;
        const dy = wy - de.startMouse.y;
        const set = new Set(de.ids);
        updateLevel((prev) => ({
          ...prev,
          entities: prev.entities.map((ent) => {
            if (!set.has(ent.id)) return ent;
            const sp = de.startPos[ent.id];
            if (!sp) return ent;
            const nx = snapOn ? snap(sp.x + dx, g) : sp.x + dx;
            const ny = snapOn ? snap(sp.y + dy, g) : sp.y + dy;
            if (ent.subtype === 'DOOR') {
              const snapped = snapDoorToRooms(nx, ny, level.width, level.height, rooms, g, snapOn);
              return { ...ent, x: snapped.x, y: snapped.y, w: snapped.w, h: snapped.h };
            }
            return { ...ent, x: nx, y: ny };
          }),
        }));
      }
    },
    [clientToWorld, level.gridSize, snapOn, updateLevel, level.width, level.height, rooms]
  );

  const onPointerUp = useCallback((e: React.PointerEvent<HTMLCanvasElement>) => {
    panState.current.active = false;
    transformRef.current = null;
    dragEntity.current = null;
    isPlacingRef.current = false;
    lastPlaceCellRef.current = null;
    try { canvasRef.current?.releasePointerCapture(e.pointerId); } catch {}
  }, []);

  const onDoubleClickCanvas = useCallback((e: React.MouseEvent<HTMLCanvasElement>) => {
    const { x: wx, y: wy } = clientToWorld(e.clientX, e.clientY);
    const ent = findEntityAt(wx, wy);
    if (ent) {
      setSelectedIds([ent.id]);
      setPropsOpen(true);
    }
  }, [clientToWorld, findEntityAt]);

  const onWheel = useCallback((e: React.WheelEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    const factor = e.deltaY < 0 ? 1.12 : 0.89;
    setCam((prev) => {
      const next = { ...prev, zoom: Math.min(4, Math.max(0.25, prev.zoom * factor)) };
      camRef.current = next;
      return next;
    });
  }, []);

  // keep camRef in sync
  useEffect(() => { camRef.current = cam; }, [cam]);

  // Shader preview on canvas (selected shader trigger).
  useEffect(() => {
    const c = canvasRef.current;
    if (!c) return;
    let f = '';
    if (selectedEntity && selectedEntity.kind === 'trigger') {
      if (selectedEntity.subtype === 'CUSTOM_SHADER') {
        const sh = String(selectedEntity.params?.shader ?? '').trim();
        if (sh && !sh.includes('\n')) f = sh;
      } else {
        f = EDITOR_SHADER_FILTERS[selectedEntity.subtype] || '';
      }
    }
    c.style.filter = f;
    return () => { c.style.filter = ''; };
  }, [selectedEntity]);

  useEffect(() => { try { localStorage.setItem('redlife_editor_rightw', String(rightWidth)); } catch {} }, [rightWidth]);
  useEffect(() => { try { localStorage.setItem('redlife_editor_bottomh', String(bottomHeight)); } catch {} }, [bottomHeight]);
  // palette scroll: mouse wheel + gamepad
  useEffect(() => {
    if (preview) return;
    const el = paletteScrollRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      el.scrollTop += e.deltaY;
      e.preventDefault();
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    let raf = 0;
    const tick = () => {
      const pads = (navigator as any).getGamepads ? (navigator as any).getGamepads() : [];
      let dx = 0;
      for (const gp of pads) {
        if (!gp) continue;
        if (gp.axes && gp.axes.length) dx += gp.axes[0] || 0;
        if (gp.buttons) {
          if (gp.buttons[14]?.pressed) dx -= 0.6;
          if (gp.buttons[15]?.pressed) dx += 0.6;
        }
      }
      if (Math.abs(dx) > 0.15) el.scrollTop += dx * 14;
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => { el.removeEventListener('wheel', onWheel); cancelAnimationFrame(raf); };
  }, [preview]);

  // context menu prevent
  useEffect(() => {
    const c = canvasRef.current;
    if (!c) return;
    const handler = (e: Event) => e.preventDefault();
    c.addEventListener('contextmenu', handler);
    return () => c.removeEventListener('contextmenu', handler);
  }, []);

  useEffect(() => {
    if (!contextMenu) return;
    const close = () => setContextMenu(null);
    window.addEventListener('click', close);
    return () => window.removeEventListener('click', close);
  }, [contextMenu]);

  // keyboard
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const editable = !!target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT' || target.isContentEditable);

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        persistLocal(level);
        baselineLevelRef.current = JSON.stringify(level);
        return;
      }

      if (e.key === 'Escape') {
        if (editable) { target?.blur(); return; }
        if (closeConfirmOpen) { setCloseConfirmOpen(false); return; }
        if (assigningTriggerId) { setAssigningTriggerId(null); return; }
        if (levelPropsOpen) { setLevelPropsOpen(false); return; }
        if (contextMenu) { setContextMenu(null); return; }
        if (placingRoom) { setPlacingRoom(false); return; }
        if (selectedIds.length) { setSelectedIds([]); return; }
        if (tool !== 'pan') { setTool('pan'); return; }
        onClose();
        return;
      }

      if (editable) return;

      if (e.key === 'Delete' || e.key === 'Backspace') {
        if (selectedIds.length) {
          e.preventDefault();
          const set = new Set(selectedIds);
          updateLevel((prev) => ({ ...prev, entities: prev.entities.filter((x) => !set.has(x.id)) }));
          setSelectedIds([]);
        }
        return;
      }

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'd') {
        e.preventDefault();
        if (selectedIds.length) {
          const set = new Set(selectedIds);
          const copies: EdEntity[] = level.entities
            .filter((en) => set.has(en.id))
            .map((en) => {
              const copy: EdEntity = { ...en, id: uid(), x: en.x + 24, y: en.y + 24 };
              if (copy.subtype === 'DOOR') {
                const snapped = snapDoorToRooms(copy.x, copy.y, level.width, level.height, rooms, level.gridSize, false);
                copy.x = snapped.x; copy.y = snapped.y; copy.w = snapped.w; copy.h = snapped.h;
              }
              return copy;
            });
          if (copies.length) {
            updateLevel((prev) => ({ ...prev, entities: [...prev.entities, ...copies] }));
            setSelectedIds(copies.map((c) => c.id));
          }
        }
        return;
      }

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'a') {
        e.preventDefault();
        setSelectedIds(level.entities.filter((en) => (en.layer ?? 0) === currentLayer).map((en) => en.id));
        return;
      }

      if (e.key.toLowerCase() === 'g') setShowGrid((v) => !v);
      if (e.key.toLowerCase() === 'v') setPreview((v) => !v);
      if (e.key === '1') setTool('select');
      if (e.key === '2') setTool('place');
      if (e.key === '3') setTool('delete');
      if (e.key === '4') setTool('pan');
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [selectedIds, selectedEntity, updateLevel, persistLocal, level, onClose, placingRoom, contextMenu, assigningTriggerId, levelPropsOpen, closeConfirmOpen, currentLayer, rooms, tool]);

  const exportFile = useCallback(() => {
    const blob = new Blob([JSON.stringify(level, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = (level.name || 'level') + '.json';
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }, [level]);

  const importFile = useCallback((file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const data = normalizeLevel(JSON.parse(String(reader.result)));
        setLevel(data);
        persistLocal(data);
        setRooms(data.rooms ?? [{ x: 0, y: 0 }]);
        baselineLevelRef.current = JSON.stringify(data);
        setSelectedIds([]);
        setSelectedPaletteKey(null);
        fitView(data.rooms ?? [{ x: 0, y: 0 }]);
      } catch (err) {
        alert('Не удалось прочитать файл уровня');
      }
    };
    reader.readAsText(file);
  }, [persistLocal, fitView]);

  const newLevel = useCallback(() => {
    if (level.entities.length && !window.confirm('Создать новый уровень? Текущие объекты будут удалены.')) return;
    const fresh = defaultLevel();
    setLevel(fresh);
    persistLocal(fresh);
    setRooms(fresh.rooms ?? [{ x: 0, y: 0 }]);
    baselineLevelRef.current = JSON.stringify(fresh);
    setSelectedIds([]);
    setSelectedPaletteKey(null);
    setContextMenu(null);
    setCloseConfirmOpen(false);
    fitView(fresh.rooms ?? [{ x: 0, y: 0 }]);
  }, [persistLocal, level.entities.length, fitView]);

  const updateSelectedEntity = useCallback(
    (patch: Partial<EdEntity>) => {
      if (!selectedIds.length) return;
      const next = { ...patch };
      if (next.w !== undefined) next.w = Math.max(1, Number.isFinite(next.w as number) ? (next.w as number) : 1);
      if (next.h !== undefined) next.h = Math.max(1, Number.isFinite(next.h as number) ? (next.h as number) : 1);
      if (next.rotation !== undefined && !Number.isFinite(next.rotation as number)) next.rotation = 0;
      if (next.x !== undefined && !Number.isFinite(next.x as number)) next.x = 0;
      if (next.y !== undefined && !Number.isFinite(next.y as number)) next.y = 0;
      const set = new Set(selectedIds);
      updateLevel((prev) => ({
        ...prev,
        entities: prev.entities.map((e) => {
          if (!set.has(e.id)) return e;
          if (e.subtype === 'DOOR' && (next.x !== undefined || next.y !== undefined)) {
            const nx = next.x !== undefined ? Number(next.x) : e.x;
            const ny = next.y !== undefined ? Number(next.y) : e.y;
            const snapped = snapDoorToRooms(nx, ny, level.width, level.height, rooms, level.gridSize, false);
            return { ...e, ...next, x: snapped.x, y: snapped.y, w: snapped.w, h: snapped.h };
          }
          return { ...e, ...next };
        }),
      }));
    },
    [selectedIds, updateLevel, level.width, level.height, level.gridSize, rooms]
  );

  const updateSelectedParams = useCallback(
    (key: string, value: any) => {
      if (!selectedIds.length) return;
      if (typeof value === 'number' && !Number.isFinite(value)) return;
      const set = new Set(selectedIds);
      updateLevel((prev) => ({
        ...prev,
        entities: prev.entities.map((e) =>
          set.has(e.id) ? { ...e, params: { ...e.params, [key]: value } } : e
        ),
      }));
    },
    [selectedIds, updateLevel]
  );

  const duplicateSelected = useCallback(() => {
    if (!selectedIds.length) return;
    const set = new Set(selectedIds);
    const copies: EdEntity[] = level.entities
      .filter((e) => set.has(e.id))
      .map((e) => {
        const copy: EdEntity = { ...e, id: uid(), x: e.x + 24, y: e.y + 24 };
        if (copy.subtype === 'DOOR') {
          const snapped = snapDoorToRooms(copy.x, copy.y, level.width, level.height, rooms, level.gridSize, false);
          copy.x = snapped.x; copy.y = snapped.y; copy.w = snapped.w; copy.h = snapped.h;
        }
        return copy;
      });
    if (!copies.length) return;
    updateLevel((prev) => ({ ...prev, entities: [...prev.entities, ...copies] }));
    setSelectedIds(copies.map((c) => c.id));
  }, [selectedIds, level.entities, updateLevel, level.width, level.height, level.gridSize, rooms]);

  // render entity helper (canvas)
  function drawEntity(ctx: CanvasRenderingContext2D, e: EdEntity, sel: boolean, previewMode: boolean, zoom: number) {
    ctx.save();
    ctx.translate(e.x, e.y);
    const rot = Number.isFinite(e.rotation) ? e.rotation : 0;
    ctx.rotate((rot * Math.PI) / 180);
    const hw = e.w / 2;
    const hh = e.h / 2;

    if (e.kind === 'light') {
      // glow
      const r = (e.params.radius ?? 180) as number;
      const grad = ctx.createRadialGradient(0, 0, 0, 0, 0, r);
      grad.addColorStop(0, (e.params.color ?? '#FDE68A') + 'aa');
      grad.addColorStop(1, 'transparent');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = e.color;
      ctx.beginPath();
      ctx.arc(0, 0, 6, 0, Math.PI * 2);
      ctx.fill();
    } else if (e.kind === 'enemy') {
      try {
        drawEnemy(ctx, makeEnemyPreview(e), makePlayerPreview(), 0);
      } catch {
        ctx.fillStyle = e.color;
        ctx.beginPath();
        ctx.arc(0, 0, e.w / 2, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (e.kind === 'obstacle') {
      ctx.fillStyle = e.color;
      ctx.fillRect(-hw, -hh, e.w, e.h);
      ctx.strokeStyle = 'rgba(0,0,0,0.5)';
      ctx.lineWidth = 1 / zoom;
      ctx.strokeRect(-hw, -hh, e.w, e.h);
    } else if (e.kind === 'trigger' && e.subtype === 'DOOR') {
      ctx.fillStyle = e.color + '88';
      ctx.strokeStyle = e.color;
      ctx.lineWidth = 2 / zoom;
      ctx.fillRect(-hw, -hh, e.w, e.h);
      ctx.strokeRect(-hw, -hh, e.w, e.h);
      ctx.fillStyle = '#fff';
      ctx.font = `${10 / zoom}px sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillText('Дверь', 0, 4 / zoom);
    } else if (e.kind === 'trigger' || e.kind === 'spawner') {
      ctx.fillStyle = e.color + '55';
      ctx.strokeStyle = e.color;
      ctx.lineWidth = 2 / zoom;
      ctx.beginPath();
      ctx.moveTo(0, -hh);
      ctx.lineTo(hw, 0);
      ctx.lineTo(0, hh);
      ctx.lineTo(-hw, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (e.kind === 'pickup' && e.subtype === 'WEAPON') {
      const wid = (e.params?.weaponId ?? 'REVOLVER') as any;
      try {
        drawWeaponPreview(ctx, wid, e.params?.parts, { scale: Math.min(e.w, e.h) / 40, hologram: false, accent: e.color });
      } catch {
        ctx.fillStyle = e.color;
        ctx.beginPath();
        ctx.moveTo(0, -hh);
        ctx.lineTo(hw, 0);
        ctx.lineTo(0, hh);
        ctx.lineTo(-hw, 0);
        ctx.closePath();
        ctx.fill();
      }
    } else if (e.kind === 'pickup') {
      ctx.fillStyle = e.color;
      ctx.beginPath();
      ctx.moveTo(0, -hh);
      ctx.lineTo(hw, 0);
      ctx.lineTo(0, hh);
      ctx.lineTo(-hw, 0);
      ctx.closePath();
      ctx.fill();
    } else {
      ctx.fillStyle = e.color;
      ctx.fillRect(-hw, -hh, e.w, e.h);
    }

    if (sel && !previewMode) {
      ctx.strokeStyle = '#22D3EE';
      ctx.lineWidth = 2 / zoom;
      ctx.strokeRect(-hw - 2, -hh - 2, e.w + 4, e.h + 4);
    }

    // label
    if (!previewMode) {
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      ctx.font = `${10 / zoom * zoom}px sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillText(e.label.slice(0, 14), 0, hh + 12 / zoom);
    }

    ctx.restore();
  }

  // sync camRef already

  return (
    <div className="fixed inset-0 z-[100] bg-[#0A0B10] text-[#EDEAE2] flex flex-col">
      {/* Top bar */}
      <div className="flex items-center gap-2 px-3 py-2 border-b border-[#262A34] bg-[#121318] flex-wrap">
        <span className="font-display font-bold text-amber-400">Редактор уровней</span>
        <input
          value={level.name}
          onChange={(e) => updateLevel((p) => ({ ...p, name: e.target.value }))}
          className="bg-[#1A1D24] border border-[#262A34] px-2 py-1 text-sm w-48"
        />
        <button onClick={newLevel} className="px-2 py-1 bg-[#1A1D24] border border-[#262A34] text-xs hover:border-amber-400 flex items-center gap-1">
          <Plus className="w-3 h-3" /> Новый
        </button>
        <button onClick={addRoom} title="Добавить соседнюю комнату" className="px-2 py-1 bg-emerald-700/80 text-white text-xs flex items-center gap-1 hover:bg-emerald-600">
          <Plus className="w-3 h-3" /> Комната
        </button>
        <button onClick={() => { persistLocal(level); baselineLevelRef.current = JSON.stringify(level); }} className="px-2 py-1 bg-[#1A1D24] border border-[#262A34] text-xs hover:border-amber-400 flex items-center gap-1">
          <Save className="w-3 h-3" /> Сохранить
        </button>
        <button onClick={exportFile} className="px-2 py-1 bg-[#1A1D24] border border-[#262A34] text-xs hover:border-amber-400 flex items-center gap-1">
          <Download className="w-3 h-3" /> Файл
        </button>
        <label className="px-2 py-1 bg-[#1A1D24] border border-[#262A34] text-xs hover:border-amber-400 flex items-center gap-1 cursor-pointer">
          <Upload className="w-3 h-3" /> Импорт
          <input type="file" accept="application/json" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) importFile(f); e.target.value = ''; }} />
        </label>
        <button onClick={() => setPreview((v) => !v)} className={`px-2 py-1 border text-xs flex items-center gap-1 ${preview ? 'bg-amber-500 text-black border-amber-500' : 'bg-[#1A1D24] border-[#262A34] hover:border-amber-400'}`}>
          <Eye className="w-3 h-3" /> {preview ? 'Редактор' : 'Предпросмотр'}
        </button>
        <button onClick={() => setShowGrid((v) => !v)} className={`px-2 py-1 border text-xs flex items-center gap-1 ${showGrid ? 'bg-cyan-500/20 border-cyan-500' : 'bg-[#1A1D24] border-[#262A34]'}`}>
          <Grid3x3 className="w-3 h-3" /> Сетка
        </button>
        <button onClick={() => setSnapOn((v) => !v)} className={`px-2 py-1 border text-xs flex items-center gap-1 ${snapOn ? 'bg-cyan-500/20 border-cyan-500' : 'bg-[#1A1D24] border-[#262A34]'}`}>
          <Magnet className="w-3 h-3" /> Привязка
        </button>
        <div className="flex items-center gap-1 ml-2">
          {(['select', 'place', 'delete', 'pan'] as const).map((t) => (
            <button
              key={t}
              onClick={() => setTool(t)}
              className={`px-2 py-1 border text-xs ${tool === t ? 'bg-amber-500 text-black border-amber-500' : 'bg-[#1A1D24] border-[#262A34] hover:border-amber-400'}`}
            >
              {t === 'select' ? 'Выделить' : t === 'place' ? 'Поставить' : t === 'delete' ? 'Удалить' : 'Камера'}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-1 ml-2 text-xs">
          <span>Слой:</span>
          <button onClick={() => setCurrentLayer((l) => l - 1)} className="px-1.5 py-0.5 bg-[#1A1D24] border border-[#262A34] hover:border-amber-400">−</button>
          <input type="number" value={currentLayer} onChange={(e) => { const v = Number(e.target.value); if (Number.isFinite(v)) setCurrentLayer(v); }} className="bg-[#1A1D24] border border-[#262A34] px-1 py-0.5 w-10 text-center" />
          <button onClick={() => setCurrentLayer((l) => l + 1)} className="px-1.5 py-0.5 bg-[#1A1D24] border border-[#262A34] hover:border-amber-400">+</button>
        </div>
        {tool === 'select' && (
          <div className="flex items-center gap-1 ml-2">
            {(['move', 'rotate', 'scale'] as const).map((m) => (
              <button
                key={m}
                onClick={() => setTransformMode(m)}
                className={`px-2 py-1 border text-xs ${transformMode === m ? 'bg-cyan-500 text-black border-cyan-500' : 'bg-[#1A1D24] border-[#262A34] hover:border-cyan-400'}`}
              >
                {m === 'move' ? 'Двигать' : m === 'rotate' ? 'Вращать' : 'Масштаб'}
              </button>
            ))}
          </div>
        )}
        <div className="flex items-center gap-1 ml-2 text-xs">
          <span>Размер:</span>
          <input type="number" value={level.width} onChange={(e) => setLevelSize('width', Number(e.target.value))} className="bg-[#1A1D24] border border-[#262A34] px-1 py-0.5 w-14" />
          <span>x</span>
          <input type="number" value={level.height} onChange={(e) => setLevelSize('height', Number(e.target.value))} className="bg-[#1A1D24] border border-[#262A34] px-1 py-0.5 w-14" />
          <span>Сетка:</span>
          <input type="number" value={level.gridSize} onChange={(e) => setGridSize(Number(e.target.value))} className="bg-[#1A1D24] border border-[#262A34] px-1 py-0.5 w-12" />
        </div>
        <button onClick={() => fitView(rooms)} className="px-2 py-1 bg-[#1A1D24] border border-[#262A34] text-xs hover:border-amber-400">Вписать комнаты</button>
        <button onClick={() => setPropsOpen((v) => !v)} className="px-2 py-1 bg-[#1A1D24] border border-[#262A34] text-xs hover:border-amber-400">{propsOpen ? 'Скрыть свойства' : 'Свойства'}</button>
        <button onClick={() => setLevelPropsOpen(true)} className="px-2 py-1 bg-[#1A1D24] border border-[#262A34] text-xs hover:border-amber-400">Свойства уровня</button>
        
        {onPlaytest && (
          <button onClick={() => { onPlaytest(level); onClose(); }} className="px-2 py-1 bg-emerald-600 text-white text-xs flex items-center gap-1">
            Играть (тест)
          </button>
        )}
        <button onClick={() => {
          if (JSON.stringify(level) !== baselineLevelRef.current) setCloseConfirmOpen(true);
          else onClose();
        }} className="ml-auto px-2 py-1 bg-rose-600 text-white text-xs flex items-center gap-1">
          <X className="w-3 h-3" /> Закрыть
        </button>
      </div>

      <div className="flex flex-1 min-h-0 overflow-x-auto">
        {/* Canvas */}
        <div ref={containerRef} className="flex-1 relative min-w-[240px]">
          <canvas
            ref={canvasRef}
            className={`w-full h-full block touch-none ${tool === 'pan' ? 'cursor-grab' : tool === 'delete' ? 'cursor-not-allowed' : 'cursor-crosshair'}`}
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onDoubleClick={onDoubleClickCanvas}
            onWheel={onWheel}
            onContextMenu={(e) => {
              e.preventDefault();
              if (placingRoom) return;
              const { x: wx, y: wy } = clientToWorld(e.clientX, e.clientY);
              const ent = findEntityAt(wx, wy);
              if (ent) setContextMenu({ x: e.clientX, y: e.clientY, entityId: ent.id });
            }}
          />
          {selectedPalette && tool === 'place' && !preview && (
            <div className="absolute top-2 left-2 px-2 py-1 bg-black/70 text-xs text-amber-300 pointer-events-none">
              Ставим: {selectedPalette.label} — клик по полю. Shift+клик — точка спавна игрока.
            </div>
          )}
        </div>

        {/* Right properties */}
        {!preview && propsOpen && (
          <div style={{ width: rightWidth }} className="relative border-l border-[#262A34] bg-[#121318] flex flex-col overflow-auto p-3 space-y-3">
            <div
              className="absolute left-0 top-0 bottom-0 w-1.5 cursor-ew-resize hover:bg-amber-400/50 z-10"
              onPointerDown={(e) => { rightResizeRef.current = { startX: e.clientX, startW: rightWidth }; (e.currentTarget as any).setPointerCapture(e.pointerId); }}
              onPointerMove={(e) => { const r = rightResizeRef.current; if (!r) return; const dx = r.startX - e.clientX; setRightWidth(Math.max(200, Math.min(600, r.startW + dx))); }}
              onPointerUp={() => { rightResizeRef.current = null; }}
            />
            <h3 className="font-display font-bold text-amber-400 text-sm">Свойства</h3>
            {selectedIds.length > 1 && (
              <div className="text-xs space-y-1 border border-[#262A34] p-1 max-h-40 overflow-auto">
                <div className="text-stone-400">Выделено: {selectedIds.length}</div>
                {selectedIds.map((id) => {
                  const e = level.entities.find((x) => x.id === id);
                  if (!e) return null;
                  return (
                    <div key={id} className="flex items-center gap-1">
                      <span className="w-2 h-2 shrink-0" style={{ background: e.color }} />
                      <span className="flex-1 min-w-0 truncate text-stone-200">{e.label}</span>
                      <span className="text-[9px] text-stone-500 shrink-0">{entityCategory(e)}</span>
                    </div>
                  );
                })}
              </div>
            )}
            {selectedEntity ? (
              <>
                <div className="text-xs text-stone-300">
                  {selectedEntity.kind} · {selectedEntity.subtype}
                </div>
                <label className="text-xs">
                  Название
                  <input
                    value={selectedEntity.label}
                    onChange={(e) => updateSelectedEntity({ label: e.target.value })}
                    className="w-full bg-[#1A1D24] border border-[#262A34] px-2 py-1 mt-1"
                  />
                </label>
                <div className="grid grid-cols-2 gap-2 text-xs">
                  <label>
                    X
                    <input type="number" value={Math.round(selectedEntity.x)} onChange={(e) => { const __v = e.target.value; if (__v.trim()==='' || !Number.isFinite(Number(__v))) return; updateSelectedEntity({ x: Number(__v) }); }} className="w-full bg-[#1A1D24] border border-[#262A34] px-2 py-1 mt-1" />
                  </label>
                  <label>
                    Y
                    <input type="number" value={Math.round(selectedEntity.y)} onChange={(e) => { const __v = e.target.value; if (__v.trim()==='' || !Number.isFinite(Number(__v))) return; updateSelectedEntity({ y: Number(__v) }); }} className="w-full bg-[#1A1D24] border border-[#262A34] px-2 py-1 mt-1" />
                  </label>
                  <label>
                    W
                    <input type="number" value={selectedEntity.w} disabled={selectedEntity.subtype === 'DOOR'} onChange={(e) => { const __v = e.target.value; if (__v.trim()==='' || !Number.isFinite(Number(__v))) return; updateSelectedEntity({ w: Number(__v) }); }} className="w-full bg-[#1A1D24] border border-[#262A34] px-2 py-1 mt-1 disabled:opacity-50" />
                  </label>
                  <label>
                    H
                    <input type="number" value={selectedEntity.h} disabled={selectedEntity.subtype === 'DOOR'} onChange={(e) => { const __v = e.target.value; if (__v.trim()==='' || !Number.isFinite(Number(__v))) return; updateSelectedEntity({ h: Number(__v) }); }} className="w-full bg-[#1A1D24] border border-[#262A34] px-2 py-1 mt-1 disabled:opacity-50" />
                  </label>
                  {selectedEntity.subtype !== 'DOOR' && (
                  <label className="col-span-2">
                    Поворот
                    <div className="flex items-center gap-2 mt-1">
                      <input type="number" value={Number.isFinite(selectedEntity.rotation) ? selectedEntity.rotation : 0} onChange={(e) => updateSelectedEntity({ rotation: Number.isFinite(Number(e.target.value)) ? Number(e.target.value) : 0 })} className="w-16 bg-[#1A1D24] border border-[#262A34] px-2 py-1" />
                      <input type="range" min={-180} max={180} step={1} value={Number.isFinite(selectedEntity.rotation) ? selectedEntity.rotation : 0} onChange={(e) => { const __v = e.target.value; if (__v.trim()==='' || !Number.isFinite(Number(__v))) return; updateSelectedEntity({ rotation: Number(__v) }); }} className="flex-1" />
                      <span className="text-[10px] w-8 text-right">{Math.round(Number.isFinite(selectedEntity.rotation) ? selectedEntity.rotation : 0)}°</span>
                    </div>
                    <div className="flex gap-1 mt-1">
                      <button onClick={() => updateSelectedEntity({ rotation: (Number.isFinite(selectedEntity.rotation) ? selectedEntity.rotation : 0) - 15 })} className="px-2 py-0.5 bg-[#1A1D24] border border-[#262A34] text-[10px] hover:border-amber-400">-15</button>
                      <button onClick={() => updateSelectedEntity({ rotation: (Number.isFinite(selectedEntity.rotation) ? selectedEntity.rotation : 0) + 15 })} className="px-2 py-0.5 bg-[#1A1D24] border border-[#262A34] text-[10px] hover:border-amber-400">+15</button>
                      <button onClick={() => updateSelectedEntity({ rotation: (Number.isFinite(selectedEntity.rotation) ? selectedEntity.rotation : 0) - 90 })} className="px-2 py-0.5 bg-[#1A1D24] border border-[#262A34] text-[10px] hover:border-amber-400">-90</button>
                      <button onClick={() => updateSelectedEntity({ rotation: (Number.isFinite(selectedEntity.rotation) ? selectedEntity.rotation : 0) + 90 })} className="px-2 py-0.5 bg-[#1A1D24] border border-[#262A34] text-[10px] hover:border-amber-400">+90</button>
                      <button onClick={() => updateSelectedEntity({ rotation: 0 })} className="px-2 py-0.5 bg-[#1A1D24] border border-[#262A34] text-[10px] hover:border-amber-400">0</button>
                    </div>
                  </label>
                  )}
                </div>

                {/* layer system */}
                <div className="space-y-1 text-xs border-t border-[#262A34] pt-2">
                  <label>
                    Слой
                    <input type="number" value={selectedEntity.layer ?? 0} onChange={(e) => { const __v=e.target.value; if (__v.trim()===''||!Number.isFinite(Number(__v))) return; updateSelectedEntity({ layer: Number(__v) }); }} className="w-full bg-[#1A1D24] border border-[#262A34] px-2 py-1 mt-1" />
                  </label>
                  <div className="flex gap-1">
                    <button onClick={() => updateSelectedEntity({ layer: (selectedEntity.layer ?? 0) + 1 })} className="flex-1 px-2 py-0.5 bg-[#1A1D24] border border-[#262A34] text-[10px] hover:border-amber-400">Слой +</button>
                    <button onClick={() => updateSelectedEntity({ layer: (selectedEntity.layer ?? 0) - 1 })} className="flex-1 px-2 py-0.5 bg-[#1A1D24] border border-[#262A34] text-[10px] hover:border-amber-400">Слой -</button>
                    <button onClick={() => updateSelectedEntity({ layer: 0 })} className="flex-1 px-2 py-0.5 bg-[#1A1D24] border border-[#262A34] text-[10px] hover:border-amber-400">0</button>
                  </div>
                  <div className="text-[10px] text-stone-500">Больший слой рисуется поверх. Мультивыделение меняет слой у всех.</div>
                  <button
                    onClick={() => updateSelectedParams('disabledAtStart', !selectedEntity.params?.disabledAtStart)}
                    className={`w-full px-2 py-1 border text-xs flex items-center justify-center gap-1 ${selectedEntity.params?.disabledAtStart ? 'bg-amber-500/20 border-amber-500 text-amber-300' : 'bg-[#1A1D24] border-[#262A34] hover:border-amber-400'}`}
                  >
                    <Eye className="w-3 h-3" /> {selectedEntity.params?.disabledAtStart ? 'Выключен при старте (вкл. триггером)' : 'Включён при старте'}
                  </button>
                </div>

                {/* params by subtype */}
                {selectedEntity.kind === 'enemy' && (
                  <label className="text-xs">
                    Тип врага
                    <select value={selectedEntity.subtype} onChange={(e) => updateSelectedEntity({ subtype: e.target.value, label: e.target.value })} className="w-full bg-[#1A1D24] border border-[#262A34] px-2 py-1 mt-1">
                      {ENEMY_LIST.map((t) => <option key={t} value={t}>{t}</option>)}
                    </select>
                  </label>
                )}

                {selectedEntity.subtype === 'ENEMY_SPAWNER' && (
                  <div className="space-y-2 text-xs border-t border-[#262A34] pt-2">
                    <label>
                      Враг
                      <select value={selectedEntity.params.enemyType ?? 'PATROL'} onChange={(e) => updateSelectedParams('enemyType', e.target.value)} className="w-full bg-[#1A1D24] border border-[#262A34] px-2 py-1 mt-1">
                        {ENEMY_LIST.map((t) => <option key={t} value={t}>{t}</option>)}
                      </select>
                    </label>
                    <label>Кол-во <input type="number" value={selectedEntity.params.count ?? 3} onChange={(e) => { const __v = e.target.value; if (__v.trim()==='' || !Number.isFinite(Number(__v))) return; updateSelectedParams('count', Number(__v)); }} className="w-full bg-[#1A1D24] border border-[#262A34] px-2 py-1 mt-1" /></label>
                    <label>Задержка (с) <input type="number" step="0.5" value={selectedEntity.params.delay ?? 2} onChange={(e) => { const __v = e.target.value; if (__v.trim()==='' || !Number.isFinite(Number(__v))) return; updateSelectedParams('delay', Number(__v)); }} className="w-full bg-[#1A1D24] border border-[#262A34] px-2 py-1 mt-1" /></label>
                    <label>Интервал (с) <input type="number" step="0.5" value={selectedEntity.params.interval ?? 5} onChange={(e) => { const __v = e.target.value; if (__v.trim()==='' || !Number.isFinite(Number(__v))) return; updateSelectedParams('interval', Number(__v)); }} className="w-full bg-[#1A1D24] border border-[#262A34] px-2 py-1 mt-1" /></label>
                    <label className="flex items-center gap-2">
                      <input type="checkbox" checked={!!selectedEntity.params.repeat} onChange={(e) => updateSelectedParams('repeat', e.target.checked)} />
                      Повторять
                    </label>
                  </div>
                )}

                {selectedEntity.subtype === 'LIGHT' && (
                  <div className="space-y-2 text-xs border-t border-[#262A34] pt-2">
                    <label>Радиус <input type="number" value={selectedEntity.params.radius ?? 180} onChange={(e) => { const __v = e.target.value; if (__v.trim()==='' || !Number.isFinite(Number(__v))) return; updateSelectedParams('radius', Number(__v)); }} className="w-full bg-[#1A1D24] border border-[#262A34] px-2 py-1 mt-1" /></label>
                    <label>Цвет <input type="color" value={selectedEntity.params.color ?? '#FDE68A'} onChange={(e) => updateSelectedParams('color', e.target.value)} className="w-full bg-[#1A1D24] border border-[#262A34] px-2 py-1 mt-1 h-8" /></label>
                    <label>Интенсивность <input type="number" step="0.1" value={selectedEntity.params.intensity ?? 0.6} onChange={(e) => { const __v = e.target.value; if (__v.trim()==='' || !Number.isFinite(Number(__v))) return; updateSelectedParams('intensity', Number(__v)); }} className="w-full bg-[#1A1D24] border border-[#262A34] px-2 py-1 mt-1" /></label>
                  </div>
                )}

                {selectedEntity.kind === 'trigger' && (
                  <div className="space-y-2 text-xs border-t border-[#262A34] pt-2">
                    <label>
                      Привязать к объекту
                      <select
                        value={selectedEntity.params.targetId ?? ''}
                        onChange={(e) => updateSelectedParams('targetId', e.target.value || null)}
                        className="w-full bg-[#1A1D24] border border-[#262A34] px-2 py-1 mt-1"
                      >
                        <option value="">— нет —</option>
                        {level.entities
                          .filter((x) => x.id !== selectedEntity.id)
                          .map((x) => (
                            <option key={x.id} value={x.id}>
                              {x.label} ({x.kind})
                            </option>
                          ))}
                      </select>
                    </label>

                    {selectedEntity.subtype === 'CUSTOM_SHADER' && (
                      <div className="space-y-2">
                        <label>
                          Шейдер (CSS filter или код)
                          <textarea
                            value={selectedEntity.params.shader ?? ''}
                            onChange={(e) => updateSelectedParams('shader', e.target.value)}
                            rows={3}
                            className="w-full bg-[#1A1D24] border border-[#262A34] px-2 py-1 mt-1 font-mono text-[10px]"
                          />
                        </label>
                        <label>Цвет <input type="color" value={selectedEntity.params.color ?? '#8B5CF6'} onChange={(e) => updateSelectedParams('color', e.target.value)} className="w-full bg-[#1A1D24] border border-[#262A34] px-2 py-1 mt-1 h-8" /></label>
                        <label>Длительность (с) <input type="number" step="0.5" value={selectedEntity.params.duration ?? 0} onChange={(e) => { const __v = e.target.value; if (__v.trim()==='' || !Number.isFinite(Number(__v))) return; updateSelectedParams('duration', Number(__v)); }} className="w-full bg-[#1A1D24] border border-[#262A34] px-2 py-1 mt-1" /></label>
                      </div>
                    )}
                    {(selectedEntity.subtype === 'DAMAGE_ZONE' || selectedEntity.subtype === 'POISON_ZONE') && (
                      <label>Урон/с <input type="number" step="0.5" value={selectedEntity.params.damagePerSec ?? 8} onChange={(e) => { const __v = e.target.value; if (__v.trim()==='' || !Number.isFinite(Number(__v))) return; updateSelectedParams('damagePerSec', Number(__v)); }} className="w-full bg-[#1A1D24] border border-[#262A34] px-2 py-1 mt-1" /></label>
                    )}
                    {selectedEntity.subtype === 'HEAL_ZONE' && (
                      <label>Лечение/с <input type="number" step="0.5" value={selectedEntity.params.healPerSec ?? 6} onChange={(e) => { const __v = e.target.value; if (__v.trim()==='' || !Number.isFinite(Number(__v))) return; updateSelectedParams('healPerSec', Number(__v)); }} className="w-full bg-[#1A1D24] border border-[#262A34] px-2 py-1 mt-1" /></label>
                    )}
                    {(selectedEntity.subtype === 'SPEED_ZONE' || selectedEntity.subtype === 'SLOW_ZONE') && (
                      <label>Множитель <input type="number" step="0.1" value={selectedEntity.params.multiplier ?? (selectedEntity.subtype === 'SPEED_ZONE' ? 1.5 : 0.6)} onChange={(e) => { const __v = e.target.value; if (__v.trim()==='' || !Number.isFinite(Number(__v))) return; updateSelectedParams('multiplier', Number(__v)); }} className="w-full bg-[#1A1D24] border border-[#262A34] px-2 py-1 mt-1" /></label>
                    )}
                    {selectedEntity.subtype === 'SHIELD_ZONE' && (
                      <label>Щит/с <input type="number" step="0.5" value={selectedEntity.params.regenPerSec ?? 8} onChange={(e) => { const __v = e.target.value; if (__v.trim()==='' || !Number.isFinite(Number(__v))) return; updateSelectedParams('regenPerSec', Number(__v)); }} className="w-full bg-[#1A1D24] border border-[#262A34] px-2 py-1 mt-1" /></label>
                    )}
                    {(selectedEntity.subtype === 'EXPLOSION' || selectedEntity.subtype === 'TRAP') && (
                      <label>Урон <input type="number" step="0.5" value={selectedEntity.params.damage ?? 2} onChange={(e) => { const __v = e.target.value; if (__v.trim()==='' || !Number.isFinite(Number(__v))) return; updateSelectedParams('damage', Number(__v)); }} className="w-full bg-[#1A1D24] border border-[#262A34] px-2 py-1 mt-1" /></label>
                    )}
                    {selectedEntity.subtype === 'TIMER' && (
                      <>
                        <label>Задержка (с) <input type="number" step="0.5" value={selectedEntity.params.delay ?? 3} onChange={(e) => { const __v = e.target.value; if (__v.trim()==='' || !Number.isFinite(Number(__v))) return; updateSelectedParams('delay', Number(__v)); }} className="w-full bg-[#1A1D24] border border-[#262A34] px-2 py-1 mt-1" /></label>
                        <div className="text-[10px] text-stone-500">Таймер активирует привязанный объект (через «Привязать к объекту»).</div>
                      </>
                    )}
                    {selectedEntity.subtype === 'DOOR' && (
                      <>
                        <label>
                          Режим открытия
                          <select
                            value={selectedEntity.params.doorMode ?? 'cleared'}
                            onChange={(e) => updateSelectedParams('doorMode', e.target.value)}
                            className="w-full bg-[#1A1D24] border border-[#262A34] px-2 py-1 mt-1"
                          >
                            <option value="cleared">Если в комнате нет врагов</option>
                            <option value="trigger">По триггеру</option>
                          </select>
                        </label>
                        {selectedEntity.params.doorMode === 'trigger' && (
                          <label>
                            Активирующий триггер
                            <select
                              value={selectedEntity.params.activatorId ?? ''}
                              onChange={(e) => updateSelectedParams('activatorId', e.target.value || null)}
                              className="w-full bg-[#1A1D24] border border-[#262A34] px-2 py-1 mt-1"
                            >
                              <option value="">— выберите —</option>
                              {level.entities
                                .filter((x) => x.id !== selectedEntity.id && x.kind === 'trigger')
                                .map((x) => (
                                  <option key={x.id} value={x.id}>
                                    {x.label} ({x.id.slice(0, 6)})
                                  </option>
                                ))}
                            </select>
                          </label>
                        )}
                        <div className="text-[10px] text-stone-500">Дверь размещается только у стены комнаты; сторона определяется позицией.</div>
                      </>
                    )}
                    {selectedEntity.subtype === 'TURRET' && (
                      <>
                        <label>Интервал (с) <input type="number" step="0.5" value={selectedEntity.params.interval ?? 2} onChange={(e) => { const __v = e.target.value; if (__v.trim()==='' || !Number.isFinite(Number(__v))) return; updateSelectedParams('interval', Number(__v)); }} className="w-full bg-[#1A1D24] border border-[#262A34] px-2 py-1 mt-1" /></label>
                        <label>Враг <select value={selectedEntity.params.enemyType ?? 'PATROL'} onChange={(e) => updateSelectedParams('enemyType', e.target.value)} className="w-full bg-[#1A1D24] border border-[#262A34] px-2 py-1 mt-1">{ENEMY_LIST.map((t) => <option key={t} value={t}>{t}</option>)}</select></label>
                      </>
                    )}
                    {selectedEntity.subtype === 'TELEPORT' && (
                      <>
                        <label>Цель X <input type="number" value={selectedEntity.params.targetX ?? 0} onChange={(e) => { const __v = e.target.value; if (__v.trim()==='' || !Number.isFinite(Number(__v))) return; updateSelectedParams('targetX', Number(__v)); }} className="w-full bg-[#1A1D24] border border-[#262A34] px-2 py-1 mt-1" /></label>
                        <label>Цель Y <input type="number" value={selectedEntity.params.targetY ?? 0} onChange={(e) => { const __v = e.target.value; if (__v.trim()==='' || !Number.isFinite(Number(__v))) return; updateSelectedParams('targetY', Number(__v)); }} className="w-full bg-[#1A1D24] border border-[#262A34] px-2 py-1 mt-1" /></label>
                      </>
                    )}
                    {(selectedEntity.subtype === 'FIRE' || selectedEntity.subtype === 'RADIATION' || selectedEntity.subtype === 'DAMAGE_ZONE' || selectedEntity.subtype === 'POISON_ZONE') && (
                      <label>Урон/с <input type="number" step="0.5" value={selectedEntity.params.damagePerSec ?? 8} onChange={(e) => { const __v = e.target.value; if (__v.trim()==='' || !Number.isFinite(Number(__v))) return; updateSelectedParams('damagePerSec', Number(__v)); }} className="w-full bg-[#1A1D24] border border-[#262A34] px-2 py-1 mt-1" /></label>
                    )}
                    {selectedEntity.subtype === 'ELECTRIC' && (
                      <>
                        <label>Урон <input type="number" step="0.5" value={selectedEntity.params.damage ?? 1} onChange={(e) => { const __v = e.target.value; if (__v.trim()==='' || !Number.isFinite(Number(__v))) return; updateSelectedParams('damage', Number(__v)); }} className="w-full bg-[#1A1D24] border border-[#262A34] px-2 py-1 mt-1" /></label>
                        <label>Кулдаун (с) <input type="number" step="0.5" value={selectedEntity.params.cooldown ?? 1} onChange={(e) => { const __v = e.target.value; if (__v.trim()==='' || !Number.isFinite(Number(__v))) return; updateSelectedParams('cooldown', Number(__v)); }} className="w-full bg-[#1A1D24] border border-[#262A34] px-2 py-1 mt-1" /></label>
                      </>
                    )}
                    {selectedEntity.subtype === 'WIND' && (
                      <>
                        <label>Сила X <input type="number" step="10" value={selectedEntity.params.forceX ?? 200} onChange={(e) => { const __v = e.target.value; if (__v.trim()==='' || !Number.isFinite(Number(__v))) return; updateSelectedParams('forceX', Number(__v)); }} className="w-full bg-[#1A1D24] border border-[#262A34] px-2 py-1 mt-1" /></label>
                        <label>Сила Y <input type="number" step="10" value={selectedEntity.params.forceY ?? 0} onChange={(e) => { const __v = e.target.value; if (__v.trim()==='' || !Number.isFinite(Number(__v))) return; updateSelectedParams('forceY', Number(__v)); }} className="w-full bg-[#1A1D24] border border-[#262A34] px-2 py-1 mt-1" /></label>
                      </>
                    )}
                    {selectedEntity.subtype === 'GRAVITY_ZONE' && (
                      <label>Сила <input type="number" step="10" value={selectedEntity.params.force ?? 200} onChange={(e) => { const __v = e.target.value; if (__v.trim()==='' || !Number.isFinite(Number(__v))) return; updateSelectedParams('force', Number(__v)); }} className="w-full bg-[#1A1D24] border border-[#262A34] px-2 py-1 mt-1" /></label>
                    )}
                    {(selectedEntity.subtype === 'SPAWN_ON_ENTER' || selectedEntity.subtype === 'TIMER') && (
                      <>
                        <label>Кол-во <input type="number" value={selectedEntity.params.count ?? 3} onChange={(e) => { const __v = e.target.value; if (__v.trim()==='' || !Number.isFinite(Number(__v))) return; updateSelectedParams('count', Number(__v)); }} className="w-full bg-[#1A1D24] border border-[#262A34] px-2 py-1 mt-1" /></label>
                        <label>Враг <select value={selectedEntity.params.enemyType ?? 'PATROL'} onChange={(e) => updateSelectedParams('enemyType', e.target.value)} className="w-full bg-[#1A1D24] border border-[#262A34] px-2 py-1 mt-1">{ENEMY_LIST.map((t) => <option key={t} value={t}>{t}</option>)}</select></label>
                      </>
                    )}
                    {selectedEntity.subtype === 'TELEPORT_TO_TARGET' && (
                      <>
                        <label>Цель X <input type="number" value={selectedEntity.params.targetX ?? 0} onChange={(e) => { const __v = e.target.value; if (__v.trim()==='' || !Number.isFinite(Number(__v))) return; updateSelectedParams('targetX', Number(__v)); }} className="w-full bg-[#1A1D24] border border-[#262A34] px-2 py-1 mt-1" /></label>
                        <label>Цель Y <input type="number" value={selectedEntity.params.targetY ?? 0} onChange={(e) => { const __v = e.target.value; if (__v.trim()==='' || !Number.isFinite(Number(__v))) return; updateSelectedParams('targetY', Number(__v)); }} className="w-full bg-[#1A1D24] border border-[#262A34] px-2 py-1 mt-1" /></label>
                      </>
                    )}
                    {selectedEntity.subtype === 'SENSOR' && (
                      <label>Сообщение <input value={selectedEntity.params.message ?? 'СЕНСОР'} onChange={(e) => updateSelectedParams('message', e.target.value)} className="w-full bg-[#1A1D24] border border-[#262A34] px-2 py-1 mt-1" /></label>
                    )}
                    {selectedEntity.subtype === 'COLOR_TINT' && (
                      <label>Цвет <input type="color" value={selectedEntity.params.color ?? '#A855F7'} onChange={(e) => updateSelectedParams('color', e.target.value)} className="w-full bg-[#1A1D24] border border-[#262A34] px-2 py-1 mt-1 h-8" /></label>
                    )}
                  </div>
                )}

                {selectedEntity.kind === 'pickup' && (selectedEntity.subtype === 'WEAPON' || selectedEntity.subtype === 'IMPLANT' || selectedEntity.subtype === 'QUICKHACK') && (
                  <div className="text-xs border-t border-[#262A34] pt-2">
                    {selectedEntity.subtype === 'WEAPON' && (
                      <label>
                        Оружие
                        <select value={selectedEntity.params.weaponId ?? 'REVOLVER'} onChange={(e) => { updateSelectedParams('weaponId', e.target.value); updateSelectedEntity({ label: (WEAPONS as any)[e.target.value]?.name ?? e.target.value, color: (WEAPONS as any)[e.target.value]?.color ?? selectedEntity.color }); }} className="w-full bg-[#1A1D24] border border-[#262A34] px-2 py-1 mt-1">
                          {WEAPON_POOL.map((w) => <option key={w} value={w}>{WEAPONS[w].name}</option>)}
                        </select>
                      </label>
                    )}
                    {selectedEntity.subtype === 'IMPLANT' && (
                      <label>
                        Имплант
                        <select value={selectedEntity.params.implantId ?? IMPLANT_POOL[0]} onChange={(e) => { updateSelectedParams('implantId', e.target.value); updateSelectedEntity({ label: (IMPLANTS as any)[e.target.value]?.name ?? e.target.value, color: (IMPLANTS as any)[e.target.value]?.color ?? selectedEntity.color }); }} className="w-full bg-[#1A1D24] border border-[#262A34] px-2 py-1 mt-1">
                          {IMPLANT_POOL.map((id) => <option key={id} value={id}>{IMPLANTS[id].name}</option>)}
                        </select>
                      </label>
                    )}
                    {selectedEntity.subtype === 'QUICKHACK' && (
                      <label>
                        Взлом
                        <select value={selectedEntity.params.quickhackId ?? QUICKHACK_POOL[0]} onChange={(e) => { updateSelectedParams('quickhackId', e.target.value); updateSelectedEntity({ label: (QUICKHACKS as any)[e.target.value]?.name ?? e.target.value, color: (QUICKHACKS as any)[e.target.value]?.color ?? selectedEntity.color }); }} className="w-full bg-[#1A1D24] border border-[#262A34] px-2 py-1 mt-1">
                          {QUICKHACK_POOL.map((q) => <option key={q} value={q}>{QUICKHACKS[q].name}</option>)}
                        </select>
                      </label>
                    )}
                  </div>
                )}

                {selectedEntity.subtype === 'ENEMY_SPAWNER' && (
                  <div className="text-xs text-stone-400 border-t border-[#262A34] pt-2">
                    Параметры спавна задаются выше.
                  </div>
                )}

                <div className="flex gap-2 pt-2 border-t border-[#262A34]">
                  <button onClick={duplicateSelected} className="flex-1 px-2 py-1 bg-[#1A1D24] border border-[#262A34] text-xs hover:border-amber-400">Дублировать</button>
                  <button
                    onClick={() => {
                      const set = new Set(selectedIds);
                      updateLevel((prev) => ({ ...prev, entities: prev.entities.filter((x) => !set.has(x.id)) }));
                      setSelectedIds([]);
                    }}
                    className="flex-1 px-2 py-1 bg-rose-600 text-white text-xs"
                  >
                    <Trash2 className="w-3 h-3 inline mr-1" /> Удалить
                  </button>
                </div>
              </>
            ) : (
              <div className="text-xs text-stone-400 space-y-2">
                <div>Объекты уровня: {level.entities.length}. Выбери объект на поле или поставь новый из палитры.</div>
                <div className="max-h-[50vh] overflow-y-auto space-y-1 pr-1">
                  {(() => {
                    const order = ['Враги', 'Спавнеры', 'Триггеры', 'Препятствия', 'Свет', 'Декор', 'Предметы', 'Прочее'];
                    const groups = new Map<string, EdEntity[]>();
                    for (const e of level.entities) {
                      const c = entityCategory(e);
                      if (!groups.has(c)) groups.set(c, []);
                      groups.get(c)!.push(e);
                    }
                    return order
                      .filter((c) => groups.has(c))
                      .map((cat) => (
                        <div key={cat} className="space-y-1">
                          <div className="text-[10px] font-bold text-amber-400 border-b border-[#262A34] pt-1">
                            {cat} ({groups.get(cat)!.length})
                          </div>
                          {groups.get(cat)!.map((e) => (
                            <div key={e.id} className="flex items-center gap-1 border border-[#262A34] bg-[#1A1D24] px-1 py-1">
                              <span className="w-2.5 h-2.5 shrink-0" style={{ background: e.color }} />
                              <input
                                value={e.label}
                                onChange={(ev) =>
                                  updateLevel((prev) => ({
                                    ...prev,
                                    entities: prev.entities.map((x) =>
                                      x.id === e.id ? { ...x, label: ev.target.value } : x
                                    ),
                                  }))
                                }
                                className="flex-1 min-w-0 bg-transparent border-b border-transparent focus:border-amber-400 outline-none text-[10px] text-stone-200"
                              />
                              <span className="text-[9px] text-stone-500 shrink-0">{e.kind === 'trigger' || e.kind === 'spawner' ? e.subtype : e.kind}</span>
                              <span className="text-[9px] text-amber-400 shrink-0">L{e.layer ?? 0}</span>
                      <button
                        onClick={(ev) => {
                          if (ev.ctrlKey || ev.metaKey) {
                            setSelectedIds((prev) => (prev.includes(e.id) ? prev.filter((id) => id !== e.id) : [...prev, e.id]));
                          } else {
                            setSelectedIds([e.id]);
                          }
                        }}
                        className="px-1.5 py-0.5 bg-[#121318] border border-[#262A34] text-[9px] hover:border-amber-400 shrink-0"
                      >
                        Выделить
                      </button>
                      <button
                        onClick={() => {
                          updateLevel((prev) => ({ ...prev, entities: prev.entities.filter((x) => x.id !== e.id) }));
                          setSelectedIds((prev) => prev.filter((id) => id !== e.id));
                        }}
                        className="px-1.5 py-0.5 bg-rose-600 text-white text-[9px] shrink-0"
                      >
                        Удалить
                      </button>
                    </div>
                          ))}
                        </div>
                      ));
                  })()}
                </div>
                <div>Shift+клик — точка спавна игрока. G — сетка, V — предпросмотр, Del — удалить.</div>
              </div>
            )}

            <div className="pt-2 border-t border-[#262A34] text-xs text-stone-400 space-y-1">
              <div>Объектов: {level.entities.length}</div>
              <div>Спавн игрока: {Math.round(level.playerSpawn.x)}, {Math.round(level.playerSpawn.y)}</div>
            </div>
          </div>
        )}
      </div>

      {/* Bottom palette */}
      {!preview && (
        <div style={{ height: bottomHeight }} className="relative border-t border-[#262A34] bg-[#121318] flex flex-col pt-1.5">
          <div
            className="absolute top-0 left-0 right-0 h-1.5 cursor-ns-resize hover:bg-amber-400/50 z-10"
            onPointerDown={(e) => { bottomResizeRef.current = { startY: e.clientY, startH: bottomHeight }; (e.currentTarget as any).setPointerCapture(e.pointerId); }}
            onPointerMove={(e) => { const r = bottomResizeRef.current; if (!r) return; const dy = r.startY - e.clientY; setBottomHeight(Math.max(60, Math.min(320, r.startH + dy))); }}
            onPointerUp={() => { bottomResizeRef.current = null; }}
          />
          <div className="flex items-center gap-1 px-2 py-1 border-b border-[#262A34] flex-wrap">
            {(Object.keys(CATEGORY_LABELS) as Category[]).map((c) => (
              <button
                key={c}
                onClick={() => { setCategory(c); setSelectedPaletteKey(null); }}
                className={`px-2 py-1 text-[10px] font-bold border ${category === c ? 'bg-amber-500 text-black border-amber-500' : 'text-stone-300 border-[#262A34] hover:border-amber-400'}`}
              >
                {CATEGORY_LABELS[c]}
              </button>
            ))}
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Поиск..."
              className="ml-2 bg-[#1A1D24] border border-[#262A34] px-2 py-1 text-xs w-40"
            />
            <div className="ml-auto flex items-center gap-1 text-xs">
              {(['select', 'place', 'delete', 'pan'] as const).map((t) => (
                <button
                  key={t}
                  onClick={() => setTool(t)}
                  className={`px-2 py-1 border text-[10px] ${tool === t ? 'bg-amber-500 text-black border-amber-500' : 'bg-[#1A1D24] border-[#262A34] hover:border-amber-400'}`}
                >
                  {t === 'select' ? 'Выделить' : t === 'place' ? 'Поставить' : t === 'delete' ? 'Удалить' : 'Камера'}
                </button>
              ))}
            </div>
          </div>
          <div
            ref={paletteScrollRef}
            className="flex-1 min-h-0 overflow-y-auto px-2 py-2 space-y-2"
          >
            {paletteGroups.map(([sc, items]) => (
              <div key={sc} className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="h-0.5 flex-1" style={{ background: items[0]?.color ?? '#F59E0B' }} />
                  <span className="text-[10px] font-bold whitespace-nowrap" style={{ color: items[0]?.color ?? '#F59E0B' }}>{sc}</span>
                  <span className="h-0.5 flex-1" style={{ background: items[0]?.color ?? '#F59E0B' }} />
                </div>
                <div className="flex flex-wrap gap-1">
                  {items.map((p) => (
                    <button
                      key={p.key}
                      title={p.label}
                      onClick={() => {
                        setSelectedPaletteKey(p.key);
                        setTool('place');
                      }}
                      style={{ height: 30, fontSize: 11 }}
                      className={`shrink-0 px-2 border flex items-center gap-1 whitespace-nowrap ${selectedPaletteKey === p.key ? 'bg-amber-500/20 border-amber-500' : 'bg-[#1A1D24] border-[#262A34] hover:border-stone-500'}`}
                    >
                      <span className="w-2.5 h-2.5 shrink-0" style={{ background: p.color }} />
                      {p.label}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {contextMenu && (
        <div
          className="fixed z-[200] bg-[#121318] border border-[#262A34] shadow-xl py-1 min-w-[180px]"
          style={{ left: contextMenu.x, top: contextMenu.y }}
          onClick={(e) => e.stopPropagation()}
        >
          <button
            onClick={() => {
              setSelectedIds([contextMenu.entityId]);
              setContextMenu(null);
            }}
            className="w-full text-left px-3 py-1.5 text-xs hover:bg-[#1A1D24]"
          >
            Свойства
          </button>
          {level.entities.find((e) => e.id === contextMenu.entityId)?.kind === 'trigger' && (
            <button
              onClick={() => {
                setAssigningTriggerId(contextMenu.entityId);
                setSelectedIds([contextMenu.entityId]);
                setContextMenu(null);
              }}
              className="w-full text-left px-3 py-1.5 text-xs hover:bg-[#1A1D24]"
            >
              Привязать к объекту
            </button>
          )}
          <button
            onClick={() => {
              const id = contextMenu.entityId;
              updateLevel((prev) => ({ ...prev, entities: prev.entities.filter((x) => x.id !== id) }));
              setSelectedIds((prev) => prev.filter((x) => x !== id));
              setContextMenu(null);
            }}
            className="w-full text-left px-3 py-1.5 text-xs text-rose-400 hover:bg-[#1A1D24]"
          >
            Удалить
          </button>
        </div>
      )}

      {assigningTriggerId && (
        <div className="fixed inset-0 z-[210] bg-black/60 flex items-center justify-center" onClick={() => setAssigningTriggerId(null)}>
          <div className="bg-[#121318] border border-[#262A34] p-4 max-w-md w-full max-h-[70vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
            <h3 className="font-display font-bold text-amber-400 text-sm mb-3">Выберите объект-цель</h3>
            <div className="space-y-1">
              {level.entities
                .filter((e) => e.id !== assigningTriggerId)
                .map((e) => (
                  <button
                    key={e.id}
                    onClick={() => {
                      updateLevel((prev) => ({
                        ...prev,
                        entities: prev.entities.map((x) =>
                          x.id === assigningTriggerId
                            ? { ...x, params: { ...x.params, targetId: e.id, targetLabel: e.label } }
                            : x
                        ),
                      }));
                      setAssigningTriggerId(null);
                    }}
                    className="w-full text-left px-3 py-2 text-xs bg-[#1A1D24] border border-[#262A34] hover:border-amber-400 flex items-center gap-2"
                  >
                    <span className="w-2.5 h-2.5 shrink-0" style={{ background: e.color }} />
                    {e.label} ({e.kind})
                  </button>
                ))}
            </div>
            <button
              onClick={() => setAssigningTriggerId(null)}
              className="mt-3 px-3 py-1.5 text-xs bg-[#1A1D24] border border-[#262A34] hover:border-amber-400"
            >
              Отмена
            </button>
          </div>
        </div>
      )}

      {levelPropsOpen && (
        <div className="fixed inset-0 z-[210] bg-black/60 flex items-center justify-center" onClick={() => setLevelPropsOpen(false)}>
          <div className="bg-[#121318] border border-[#262A34] p-4 max-w-md w-full max-h-[80vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
            <h3 className="font-display font-bold text-amber-400 text-sm mb-3">Свойства уровня</h3>
            <div className="space-y-2 text-xs">
              <label>
                Название
                <input value={level.name} onChange={(e) => updateLevel((p) => ({ ...p, name: e.target.value }))} className="w-full bg-[#1A1D24] border border-[#262A34] px-2 py-1 mt-1" />
              </label>
              <div className="grid grid-cols-2 gap-2">
                <label>Ширина <input type="number" value={level.width} onChange={(e) => setLevelSize('width', Number(e.target.value))} className="w-full bg-[#1A1D24] border border-[#262A34] px-2 py-1 mt-1" /></label>
                <label>Высота <input type="number" value={level.height} onChange={(e) => setLevelSize('height', Number(e.target.value))} className="w-full bg-[#1A1D24] border border-[#262A34] px-2 py-1 mt-1" /></label>
                <label>Размер сетки <input type="number" value={level.gridSize} onChange={(e) => setGridSize(Number(e.target.value))} className="w-full bg-[#1A1D24] border border-[#262A34] px-2 py-1 mt-1" /></label>
                <label>Спавн X <input type="number" value={Math.round(level.playerSpawn.x)} onChange={(e) => { const __v=e.target.value; if (__v.trim()===''||!Number.isFinite(Number(__v))) return; updateLevel((p) => ({ ...p, playerSpawn: { ...p.playerSpawn, x: Number(__v) } })); }} className="w-full bg-[#1A1D24] border border-[#262A34] px-2 py-1 mt-1" /></label>
                <label>Спавн Y <input type="number" value={Math.round(level.playerSpawn.y)} onChange={(e) => { const __v=e.target.value; if (__v.trim()===''||!Number.isFinite(Number(__v))) return; updateLevel((p) => ({ ...p, playerSpawn: { ...p.playerSpawn, y: Number(__v) } })); }} className="w-full bg-[#1A1D24] border border-[#262A34] px-2 py-1 mt-1" /></label>
              </div>
            </div>

            <button onClick={() => setLevelPropsOpen(false)} className="mt-3 px-3 py-1.5 text-xs bg-[#1A1D24] border border-[#262A34] hover:border-amber-400">Закрыть</button>
          </div>
        </div>
      )}

      {closeConfirmOpen && (
        <div className="fixed inset-0 z-[220] bg-black/70 flex items-center justify-center" onClick={() => setCloseConfirmOpen(false)}>
          <div className="bg-[#121318] border border-[#262A34] p-4 max-w-sm w-full" onClick={(e) => e.stopPropagation()}>
            <h3 className="font-display font-bold text-amber-400 text-sm mb-2">Выйти из редактора?</h3>
            <p className="text-xs text-[#9AA0AC] mb-3">Сохранить изменения перед выходом?</p>
            <div className="flex gap-2 justify-end">
              <button onClick={() => { persistLocal(level); baselineLevelRef.current = JSON.stringify(level); setCloseConfirmOpen(false); onClose(); }} className="px-3 py-1.5 text-xs bg-emerald-600 text-white">Сохранить и выйти</button>
              <button onClick={() => { try { localStorage.setItem(STORAGE_KEY, baselineLevelRef.current); } catch {} setCloseConfirmOpen(false); onClose(); }} className="px-3 py-1.5 text-xs bg-rose-600 text-white">Выйти без сохранения</button>
              <button onClick={() => setCloseConfirmOpen(false)} className="px-3 py-1.5 text-xs bg-[#1A1D24] border border-[#262A34]">Отмена</button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
};

// fix unused import
export default LevelEditor;