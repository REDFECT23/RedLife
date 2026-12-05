import {
  WeaponId,
  WeaponPartDef,
  WeaponPartId,
  WeaponPartMods,
  WeaponPartSlot,
  WeaponPartVisual,
} from './types';

export const WEAPON_PART_SLOTS: WeaponPartSlot[] = ['BARREL', 'MAG', 'OPTIC', 'GRIP', 'CORE'];

export const WEAPON_PART_SLOT_LABEL: Record<WeaponPartSlot, string> = {
  BARREL: 'Ствол',
  MAG: 'Магазин',
  OPTIC: 'Оптика',
  GRIP: 'Рукоять',
  CORE: 'Ядро',
};

/**
 * Parts are universal: any gun takes any part in its socket. The stat package
 * is small on purpose so a full kit is a real upgrade, not a second run.
 */
export const WEAPON_PARTS: Record<WeaponPartId, WeaponPartDef> = {
  barrel_long: {
    id: 'barrel_long',
    name: 'Удлинённый ствол «Протяжение»',
    slot: 'BARREL',
    description: '+18% урона, +10% скорости снаряда. Чуть длиннее ствол.',
    color: '#94A3B8',
    rarity: 'Стандарт',
    mods: { damageMult: 1.18, speedMult: 1.1 },
    visual: { barrelExt: 12, barrelColor: '#CBD5E1' },
  },
  barrel_suppressor: {
    id: 'barrel_suppressor',
    name: 'Глушитель «Шёпот»',
    slot: 'BARREL',
    description: '−30% разброса, +8% скорострельности. Матовый набалдашник.',
    color: '#64748B',
    rarity: 'Стандарт',
    mods: { spreadMult: 0.7, fireRateMult: 1.08 },
    visual: { barrelExt: 8, barrelColor: '#334155' },
  },
  barrel_vented: {
    id: 'barrel_vented',
    name: 'Вентилируемый ствол',
    slot: 'BARREL',
    description: '+15% скорострельности, −8% урона. Раскалённые рёбра охлаждения.',
    color: '#F97316',
    rarity: 'Прототип',
    mods: { fireRateMult: 1.15, damageMult: 0.92 },
    visual: { barrelExt: 6, barrelColor: '#FB923C' },
  },
  barrel_hologram: {
    id: 'barrel_hologram',
    name: 'Голографический набалдашник',
    slot: 'BARREL',
    description: '+12% урона, +8% скорости снаряда. Ствол светится голограммой.',
    color: '#22D3EE',
    rarity: 'Прототип',
    mods: { damageMult: 1.12, speedMult: 1.08 },
    visual: { barrelExt: 14, barrelColor: '#22D3EE' },
  },
  mag_drum: {
    id: 'mag_drum',
    name: 'Барабан «Сорок»',
    slot: 'MAG',
    description: '+1 снаряд за выстрел, −12% скорострельности.',
    color: '#A16207',
    rarity: 'Стандарт',
    mods: { pelletsBonus: 1, fireRateMult: 0.88 },
    visual: { magazine: 'DRUM' },
  },
  mag_quick: {
    id: 'mag_quick',
    name: 'Быстросменный магазин',
    slot: 'MAG',
    description: '+20% скорострельности, −10% урона.',
    color: '#38BDF8',
    rarity: 'Стандарт',
    mods: { fireRateMult: 1.2, damageMult: 0.9 },
    visual: { magazine: 'QUICK' },
  },
  mag_plasma: {
    id: 'mag_plasma',
    name: 'Плазменная кассета',
    slot: 'MAG',
    description: '+15% урона, +10% скорости снаряда.',
    color: '#22D3EE',
    rarity: 'Прототип',
    mods: { damageMult: 1.15, speedMult: 1.1 },
    visual: { magazine: 'CELL' },
  },
  mag_leech: {
    id: 'mag_leech',
    name: 'Насос «Пиявка»',
    slot: 'MAG',
    description: '+2 ОЗУ за убийство и +8% урона.',
    color: '#F87171',
    rarity: 'Легенда',
    mods: { damageMult: 1.08 },
    visual: { magazine: 'LEECH' },
  },
  optic_scope: {
    id: 'optic_scope',
    name: 'Оптический прицел «Дальний»',
    slot: 'OPTIC',
    description: '+20% дальности, −18% разброса.',
    color: '#A5F3FC',
    rarity: 'Стандарт',
    mods: { spreadMult: 0.82, speedMult: 1.01 },
    visual: { optic: 'SCOPE' },
  },
  optic_holo: {
    id: 'optic_holo',
    name: 'Голоприцел «Сетка»',
    slot: 'OPTIC',
    description: '+12% скорости снаряда, −12% разброса.',
    color: '#67E8F9',
    rarity: 'Прототип',
    mods: { spreadMult: 0.88, speedMult: 1.12 },
    visual: { optic: 'HOLO' },
  },
  optic_target: {
    id: 'optic_target',
    name: 'Смарт-линза «Метка»',
    slot: 'OPTIC',
    description: '+10% урона. Подсвечивает цель красным ромбом.',
    color: '#F43F5E',
    rarity: 'Редкий',
    mods: { damageMult: 1.1 },
    visual: { optic: 'TARGET' },
  },
  optic_wraith: {
    id: 'optic_wraith',
    name: 'Призрачный визор «Морок»',
    slot: 'OPTIC',
    description: '+15% урона, −10% разброса. Парящий призматический визор.',
    color: '#C084FC',
    rarity: 'Легенда',
    mods: { damageMult: 1.15, spreadMult: 0.9 },
    visual: { optic: 'WRAITH' },
  },
  grip_angled: {
    id: 'grip_angled',
    name: 'Тактическая рукоять',
    slot: 'GRIP',
    description: '−25% разброса, +8% скорострельности.',
    color: '#78716C',
    rarity: 'Стандарт',
    mods: { spreadMult: 0.75, fireRateMult: 1.08 },
    visual: { grip: 'ANGLED' },
  },
  grip_gyro: {
    id: 'grip_gyro',
    name: 'Гиро-стабилизатор',
    slot: 'GRIP',
    description: '−15% разброса, +12% скорости снаряда.',
    color: '#94A3B8',
    rarity: 'Прототип',
    mods: { spreadMult: 0.85, speedMult: 1.12 },
    visual: { grip: 'GYRO' },
  },
  grip_shock: {
    id: 'grip_shock',
    name: 'Шоковая рукоять',
    slot: 'GRIP',
    description: '+12% урона, +1 отскок снаряда.',
    color: '#FACC15',
    rarity: 'Прототип',
    mods: { damageMult: 1.12, bouncesBonus: 1 },
    visual: { grip: 'SHOCK' },
  },
  grip_chrome: {
    id: 'grip_chrome',
    name: 'Хромированная рукоять',
    slot: 'GRIP',
    description: '+8% урона, +8% скорострельности. Зеркальный блеск.',
    color: '#E2E8F0',
    rarity: 'Редкий',
    mods: { damageMult: 1.08, fireRateMult: 1.08 },
    visual: { grip: 'CHROME' },
  },
  core_neon: {
    id: 'core_neon',
    name: 'Неоновое ядро',
    slot: 'CORE',
    description: '+15% скорострельности. Корпус заливает неон.',
    color: '#F0ABFC',
    rarity: 'Стандарт',
    mods: { fireRateMult: 1.15 },
    visual: { coreColor: '#F0ABFC' },
  },
  core_cryo: {
    id: 'core_cryo',
    name: 'Крио-ядро',
    slot: 'CORE',
    description: '+12% урона, +8% скорости снаряда. Иней на корпусе.',
    color: '#67E8F9',
    rarity: 'Прототип',
    mods: { damageMult: 1.12, speedMult: 1.08 },
    visual: { coreColor: '#67E8F9' },
  },
  core_toxic: {
    id: 'core_toxic',
    name: 'Токсичное ядро',
    slot: 'CORE',
    description: '+18% урона, −8% скорострельности. Кислотная подсветка.',
    color: '#84CC16',
    rarity: 'Редкий',
    mods: { damageMult: 1.18, fireRateMult: 0.92 },
    visual: { coreColor: '#84CC16' },
  },
  core_void: {
    id: 'core_void',
    name: 'Ядро Пустоты',
    slot: 'CORE',
    description: '+15% ко всему урону и +2 отскока. Фиолетовая сингулярность.',
    color: '#8B5CF6',
    rarity: 'Легенда',
    mods: { damageMult: 1.15, bouncesBonus: 2 },
    visual: { coreColor: '#8B5CF6' },
  },
};

export const WEAPON_PART_POOL = Object.keys(WEAPON_PARTS) as WeaponPartId[];

/** Weight per part rarity: legends are rare, standards are the baseline. */
const PART_RARITY_WEIGHT: Record<WeaponPartDef['rarity'], number> = {
  Стандарт: 10,
  Прототип: 4,
  Редкий: 2.4,
  Легенда: 1,
};

export function partsForSlot(slot: WeaponPartSlot): WeaponPartDef[] {
  return WEAPON_PART_POOL.map((id) => WEAPON_PARTS[id]).filter((p) => p.slot === slot);
}

export function pickWeightedWeaponPart(pool: WeaponPartId[]): WeaponPartId | null {
  const candidates = pool.filter((id) => Boolean(WEAPON_PARTS[id]));
  if (candidates.length === 0) return null;
  const weights = candidates.map((id) => PART_RARITY_WEIGHT[WEAPON_PARTS[id].rarity] ?? 1);
  const total = weights.reduce((sum, w) => sum + w, 0);
  let roll = Math.random() * total;
  for (let i = 0; i < candidates.length; i++) {
    roll -= weights[i];
    if (roll <= 0) return candidates[i];
  }
  return candidates[candidates.length - 1];
}

export const EMPTY_PART_MODS: Required<WeaponPartMods> = {
  damageMult: 1,
  fireRateMult: 1,
  spreadMult: 1,
  speedMult: 1,
  pelletsBonus: 0,
  bouncesBonus: 0,
};

/** Fold every equipped part of one gun into a single stat package. */
export function weaponPartMods(
  parts: Partial<Record<WeaponPartSlot, WeaponPartId>> | undefined
): Required<WeaponPartMods> {
  const out: Required<WeaponPartMods> = { ...EMPTY_PART_MODS };
  if (!parts) return out;
  for (const slot of WEAPON_PART_SLOTS) {
    const id = parts[slot];
    if (!id) continue;
    const def = WEAPON_PARTS[id];
    if (!def) continue;
    const m = def.mods;
    out.damageMult *= m.damageMult ?? 1;
    out.fireRateMult *= m.fireRateMult ?? 1;
    out.spreadMult *= m.spreadMult ?? 1;
    out.speedMult *= m.speedMult ?? 1;
    out.pelletsBonus += m.pelletsBonus ?? 0;
    out.bouncesBonus += m.bouncesBonus ?? 0;
  }
  return out;
}

export function equippedPartVisuals(
  parts: Partial<Record<WeaponPartSlot, WeaponPartId>> | undefined
): WeaponPartVisual {
  const visual: WeaponPartVisual = {};
  if (!parts) return visual;
  for (const slot of WEAPON_PART_SLOTS) {
    const id = parts[slot];
    const pv = id ? WEAPON_PARTS[id]?.visual : undefined;
    if (pv) Object.assign(visual, pv);
  }
  return visual;
}

/* ------------------------------------------------------------------ */
/* 2D weapon art: silhouettes with the equipped parts bolted on.        */
/* ------------------------------------------------------------------ */

type Silhouette =
  | 'PISTOL'
  | 'SMG'
  | 'SHOTGUN'
  | 'RIFLE'
  | 'HEAVY'
  | 'LAUNCHER'
  | 'BLADE'
  | 'HAMMER'
  | 'WHIP'
  | 'GAUNTLET';

const SILHOUETTES: Record<string, Silhouette> = {
  REVOLVER: 'PISTOL',
  SCRAP_PISTOL: 'PISTOL',
  PRISM_LANCE: 'RIFLE',
  PHASE_NEEDLE: 'PISTOL',
  SMG: 'SMG',
  SEEKER_HORNETS: 'SMG',
  NANO_SWARM: 'SMG',
  TESLA_COIL: 'SMG',
  CHAIN_LIGHTNING: 'RIFLE',
  SHOTGUN: 'SHOTGUN',
  JUNK_SHOTGUN: 'SHOTGUN',
  SPORE_SPITTER: 'SHOTGUN',
  SPLIT_FANG: 'SHOTGUN',
  GLASS_CANNON: 'SHOTGUN',
  BURST_RIFLE: 'RIFLE',
  PLASMA_RIFLE: 'RIFLE',
  FROST_LANCE: 'RIFLE',
  GRAV_HARPOON: 'RIFLE',
  VOID_RICOCHET: 'RIFLE',
  BOOMERANG_CUTTER: 'RIFLE',
  RAILGUN: 'HEAVY',
  HELLFIRE_CANNON: 'HEAVY',
  SEISMO_CANNON: 'HEAVY',
  CLUSTER_MORTAR: 'LAUNCHER',
  GRAV_LAUNCHER: 'LAUNCHER',
  NEON_KATANA: 'BLADE',
  PLASMA_SCYTHE: 'BLADE',
  NEON_GLAIVE: 'BLADE',
  LEECH_BLADE: 'BLADE',
  GRAVITY_MAUL: 'HAMMER',
  VOIDFANG_GAUNTLET: 'GAUNTLET',
  SPARK_KNUCKLES: 'GAUNTLET',
  ARC_WHIP: 'WHIP',
  SNAKE_DRIVER: 'SMG',
  HYPER_RAM: 'RIFLE',
  ORBITAL_TESLA: 'HEAVY',
  GRAV_SLINGSHOT: 'LAUNCHER',
  HEX_REPEATER: 'SMG',
  PHASE_BOOMERANG: 'RIFLE',
};

export function weaponSilhouette(weaponId: WeaponId): Silhouette {
  return SILHOUETTES[weaponId] ?? 'PISTOL';
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const rr = Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.lineTo(x + w - rr, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rr);
  ctx.lineTo(x + w, y + h - rr);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rr, y + h);
  ctx.lineTo(x + rr, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rr);
  ctx.lineTo(x, y + rr);
  ctx.quadraticCurveTo(x, y, x + rr, y);
  ctx.closePath();
}

/**
 * Draw a gun in 2D, pointing right, centred on (0,0) in a roughly 150x90 box.
 * `time` animates the holo scanlines; `ghost` renders the debug/hologram look.
 */
export function drawWeaponPreview(
  ctx: CanvasRenderingContext2D,
  weaponId: WeaponId,
  parts: Partial<Record<WeaponPartSlot, WeaponPartId>> | undefined,
  opts: { scale?: number; angle?: number; time?: number; hologram?: boolean; accent?: string } = {}
) {
  const scale = opts.scale ?? 1;
  const time = opts.time ?? 0;
  const hol = Boolean(opts.hologram);
  const sil = weaponSilhouette(weaponId);
  const vis = equippedPartVisuals(parts);
  const accent = opts.accent ?? '#22D3EE';

  ctx.save();
  ctx.rotate(opts.angle ?? 0);
  ctx.scale(scale, scale);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  if (hol) {
    ctx.globalAlpha = 0.92;
    ctx.shadowColor = accent;
    ctx.shadowBlur = 10;
  }

  const ink = hol ? accent : '#0B0D12';
  const steel = hol ? 'rgba(34,211,238,0.18)' : '#2A303C';
  const steelLight = hol ? 'rgba(103,232,249,0.35)' : '#475264';
  const core = vis.coreColor ?? (hol ? accent : '#F59E0B');

  const body = (x: number, y: number, w: number, h: number, r = 3) => {
    ctx.fillStyle = steel;
    roundRect(ctx, x, y, w, h, r);
    ctx.fill();
    ctx.strokeStyle = ink;
    ctx.lineWidth = 1.6;
    ctx.stroke();
  };

  switch (sil) {
    case 'BLADE': {
      body(-30, -3, 20, 6, 2);
      ctx.fillStyle = steelLight;
      ctx.fillRect(-32, -5, 4, 10);
      const blade = ctx.createLinearGradient(0, 0, 62, 0);
      blade.addColorStop(0, '#ECFEFF');
      blade.addColorStop(1, accent);
      ctx.fillStyle = blade;
      ctx.shadowColor = accent;
      ctx.shadowBlur = 14;
      ctx.beginPath();
      ctx.moveTo(-6, -3.4);
      ctx.lineTo(58, -1.2);
      ctx.lineTo(62, 1.4);
      ctx.lineTo(-6, 3.4);
      ctx.closePath();
      ctx.fill();
      ctx.shadowBlur = hol ? 10 : 0;
      break;
    }
    case 'HAMMER': {
      body(-20, -4, 32, 8, 2);
      ctx.fillStyle = steelLight;
      roundRect(ctx, 16, -16, 22, 32, 4);
      ctx.fill();
      ctx.strokeStyle = ink;
      ctx.stroke();
      ctx.fillStyle = core;
      ctx.beginPath();
      ctx.arc(27, 0, 6, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'WHIP': {
      body(-26, -4, 18, 8, 2);
      ctx.strokeStyle = accent;
      ctx.lineWidth = 3;
      ctx.shadowColor = accent;
      ctx.shadowBlur = 10;
      ctx.beginPath();
      for (let i = 0; i <= 24; i++) {
        const t = i / 24;
        const x = -6 + t * 52;
        const y = Math.sin(t * Math.PI * 3 + time * 3) * 9 * (1 - t * 0.4);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
      ctx.shadowBlur = hol ? 10 : 0;
      break;
    }
    case 'GAUNTLET': {
      body(-6, -16, 30, 32, 7);
      ctx.fillStyle = steelLight;
      for (let i = -1; i <= 1; i++) {
        ctx.beginPath();
        ctx.moveTo(20, i * 9 - 3);
        ctx.lineTo(36, i * 8 + 3);
        ctx.lineTo(22, i * 9 + 4);
        ctx.closePath();
        ctx.fill();
      }
      ctx.fillStyle = core;
      ctx.beginPath();
      ctx.arc(4, 0, 5, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    default: {
      const heavy = sil === 'HEAVY' || sil === 'LAUNCHER';
      const bodyX = heavy ? -42 : -32;
      const bodyW = heavy ? 58 : 44;
      const bodyH = heavy ? 18 : 13;
      body(bodyX, -bodyH / 2, bodyW, bodyH, heavy ? 5 : 3);
      // Stock.
      ctx.fillStyle = steelLight;
      roundRect(ctx, bodyX - 14, -bodyH / 2 + 2, 16, bodyH - 4, 2);
      ctx.fill();
      ctx.strokeStyle = ink;
      ctx.stroke();
      // Grip.
      ctx.save();
      ctx.translate(bodyX + 14, bodyH / 2 - 1);
      ctx.rotate(0.32);
      ctx.fillStyle = steel;
      roundRect(ctx, 0, 0, 9, 22, 2);
      ctx.fill();
      ctx.strokeStyle = ink;
      ctx.stroke();
      if (vis.grip === 'ANGLED') {
        ctx.strokeStyle = accent;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(1, 22);
        ctx.lineTo(8, 4);
        ctx.stroke();
      } else if (vis.grip === 'GYRO') {
        ctx.strokeStyle = accent;
        ctx.beginPath();
        ctx.arc(4.5, 12, 6, 0, Math.PI * 2);
        ctx.stroke();
      } else if (vis.grip === 'SHOCK') {
        ctx.strokeStyle = '#FACC15';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(1, 4);
        ctx.lineTo(6, 9);
        ctx.lineTo(2, 13);
        ctx.lineTo(7, 20);
        ctx.stroke();
      } else if (vis.grip === 'CHROME') {
        const sheen = ctx.createLinearGradient(0, 0, 9, 0);
        sheen.addColorStop(0, '#FFFFFF');
        sheen.addColorStop(1, '#64748B');
        ctx.fillStyle = sheen;
        ctx.fillRect(2, 4, 5, 16);
      }
      ctx.restore();
      // Trigger guard.
      ctx.strokeStyle = ink;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(bodyX + 22, bodyH / 2 + 3, 6, Math.PI * 0.1, Math.PI * 0.9);
      ctx.stroke();

      // Magazine / cell under the receiver.
      const magX = bodyX + 20;
      if (vis.magazine === 'DRUM') {
        ctx.fillStyle = steelLight;
        ctx.beginPath();
        ctx.arc(magX, bodyH / 2 + 8, 11, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = ink;
        ctx.stroke();
        ctx.strokeStyle = accent;
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(magX, bodyH / 2 + 8, 5, 0, Math.PI * 2);
        ctx.stroke();
      } else if (vis.magazine === 'QUICK') {
        ctx.fillStyle = steelLight;
        ctx.fillRect(magX - 3, bodyH / 2 - 2, 7, 13);
        ctx.strokeStyle = accent;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(magX - 3, bodyH / 2 + 11);
        ctx.lineTo(magX + 4, bodyH / 2 + 11);
        ctx.stroke();
      } else if (vis.magazine === 'CELL') {
        ctx.fillStyle = core;
        roundRect(ctx, magX - 4, bodyH / 2 - 4, 8, 16, 2);
        ctx.fill();
        ctx.strokeStyle = ink;
        ctx.stroke();
      } else if (vis.magazine === 'LEECH') {
        ctx.strokeStyle = '#F87171';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(magX - 3, bodyH / 2 - 3);
        ctx.bezierCurveTo(magX + 9, bodyH / 2 + 4, magX - 8, bodyH / 2 + 10, magX + 3, bodyH / 2 + 16);
        ctx.stroke();
      }

      // Barrel.
      const barrelStart = bodyX + bodyW;
      const barrelLen = (heavy ? 16 : 20) + (vis.barrelExt ?? 0);
      ctx.fillStyle = vis.barrelColor ?? steelLight;
      roundRect(ctx, barrelStart, -bodyH / 2 + 3.5, barrelLen, 5, 2);
      ctx.fill();
      ctx.strokeStyle = ink;
      ctx.lineWidth = 1.4;
      ctx.stroke();
      if (sil === 'SHOTGUN') {
        ctx.fillStyle = vis.barrelColor ?? steelLight;
        ctx.fillRect(barrelStart + 2, bodyH / 2 - 4, barrelLen - 4, 4.5);
        ctx.strokeRect(barrelStart + 2, bodyH / 2 - 4, barrelLen - 4, 4.5);
      }
      if (vis.barrelColor) {
        ctx.fillStyle = vis.barrelColor;
        ctx.fillRect(barrelStart + barrelLen - 5, -bodyH / 2 + 2, 4, 8);
      }

      // Optics on top.
      if (vis.optic) {
        ctx.fillStyle = hol ? 'rgba(34,211,238,0.25)' : '#11151C';
        ctx.strokeStyle = hol ? accent : '#94A3B8';
        ctx.lineWidth = 1.4;
        if (vis.optic === 'SCOPE') {
          roundRect(ctx, bodyX + 8, -bodyH / 2 - 9, 18, 6, 2);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = accent;
          ctx.fillRect(bodyX + 26, -bodyH / 2 - 7, 7, 2);
        } else if (vis.optic === 'HOLO') {
          ctx.beginPath();
          ctx.arc(bodyX + 20, -bodyH / 2 - 10, 7, 0, Math.PI * 2);
          ctx.stroke();
          ctx.fillStyle = accent;
          ctx.fillRect(bodyX + 19, -bodyH / 2 - 1, 2, 3);
        } else if (vis.optic === 'TARGET') {
          ctx.beginPath();
          ctx.arc(bodyX + 20, -bodyH / 2 - 6, 4, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.strokeStyle = '#F43F5E';
          ctx.beginPath();
          ctx.moveTo(bodyX + 26, -bodyH / 2 - 10);
          ctx.lineTo(bodyX + 32, -bodyH / 2 - 4);
          ctx.stroke();
        } else {
          ctx.strokeStyle = accent;
          ctx.beginPath();
          ctx.moveTo(bodyX + 20, -bodyH / 2 - 6);
          ctx.lineTo(bodyX + 26, -bodyH / 2 - 15);
          ctx.lineTo(bodyX + 32, -bodyH / 2 - 6);
          ctx.closePath();
          ctx.stroke();
        }
      }

      // Glowing core in the receiver.
      ctx.fillStyle = core;
      ctx.shadowColor = core;
      ctx.shadowBlur = hol ? 14 : 8;
      ctx.beginPath();
      ctx.arc(bodyX + 10, 0, heavy ? 4.5 : 3.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
      break;
    }
  }

  if (hol) {
    ctx.globalAlpha = 1;
    ctx.strokeStyle = 'rgba(34,211,238,0.35)';
    ctx.lineWidth = 0.8;
    for (let i = 0; i < 5; i++) {
      const y = -24 + ((time * 20 + i * 12) % 48);
      ctx.beginPath();
      ctx.moveTo(-48, y);
      ctx.lineTo(68, y);
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(34,211,238,0.28)';
    ctx.beginPath();
    ctx.ellipse(8, 30, 46, 9, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}
