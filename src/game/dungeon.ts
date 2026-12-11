import {
  DIFFICULTIES,
  getSectorKeyColor,
  IMPLANT_POOL,
  pickWeightedImplant,
  pickWeightedWeapon,
  pickRandomAugment,
  QUICKHACK_POOL,
  ROOM_H,
  ROOM_W,
  getFloorName,
  LAB_FLOOR_FROM,
  WALL_THICKNESS,
  WARM_FLOOR_FROM,
} from './data';
import { distanceToSegment } from './hazards';
import {
  DifficultyId,
  Direction,
  EnemyImplantId,
  EnemySpecies,
  EnemyState,
  EnemyType,
  FloorData,
  FloorHatch,
  FloorTrap,
  FloorTrapKind,
  ImplantId,
  LaserHazard,
  MineHazard,
  NetBridge,
  NetHazard,
  NetNode,
  NetNodeKind,
  NetRole,
  NetRoomData,
  Obstacle,
  ObstacleType,
  Pickup,
  QuickhackId,
  RoomData,
  RoomType,
  SafeEntity,
  WeaponId,
} from './types';

let nextEntityId = 1;
export function allocId(): number {
  return nextEntityId++;
}

export function syncMaxEntityId(minNext: number): void {
  if (minNext >= nextEntityId) {
    nextEntityId = minNext + 1;
  }
}

function keyOf(gx: number, gy: number): string {
  return `${gx},${gy}`;
}

/** Hot service floors: corporate machine halls between the entrance and the lab. */
export function isServiceSector(sector: number): boolean {
  return sector >= WARM_FLOOR_FROM && sector < LAB_FLOOR_FROM;
}

const DIRS: { dir: Direction; opp: Direction; dx: number; dy: number }[] = [
  { dir: 'N', opp: 'S', dx: 0, dy: -1 },
  { dir: 'S', opp: 'N', dx: 0, dy: 1 },
  { dir: 'E', opp: 'W', dx: 1, dy: 0 },
  { dir: 'W', opp: 'E', dx: -1, dy: 0 },
];

function createObstacle(type: ObstacleType, x: number, y: number): Obstacle {
  const sizes: Record<
    ObstacleType,
    { w: number; h: number; hp: number; destructible: boolean; explosive: boolean }
  > = {
    PILLAR: { w: 54, h: 54, hp: 9999, destructible: false, explosive: false },
    WALL: { w: 96, h: 16, hp: 9999, destructible: false, explosive: false },
    DESK: { w: 86, h: 40, hp: 65, destructible: true, explosive: false },
    CRATE: { w: 46, h: 46, hp: 36, destructible: true, explosive: false },
    BARREL: { w: 36, h: 36, hp: 22, destructible: true, explosive: true },
    SERVER: { w: 48, h: 66, hp: 50, destructible: true, explosive: false },
  };
  const cfg = sizes[type];
  return {
    id: allocId(),
    type,
    x,
    y,
    w: cfg.w,
    h: cfg.h,
    hp: cfg.hp,
    maxHp: cfg.hp,
    destructible: cfg.destructible,
    explosive: cfg.explosive,
    flashTimer: 0,
  };
}

const NON_CHRONO_IMPLANT_POOL: EnemyImplantId[] = [
  'enemy_ricochet',
  'enemy_blink',
  'enemy_nanoregen',
  'enemy_energy_barrier',
  'enemy_cryo_rounds',
  'enemy_berserk',
  'enemy_explosive',
  'enemy_dash_surge',
  'enemy_twin_barrels',
  'enemy_shock_pulse',
  'enemy_reactive_cloak',
  'enemy_smart_aim',
  'enemy_ram_jammer',
];

function pickUnique<T>(pool: T[], exclude: T[]): T | null {
  const avail = pool.filter((item) => !exclude.includes(item));
  if (avail.length === 0) return null;
  return avail[Math.floor(Math.random() * avail.length)];
}

function rollEnemyImplants(
  type: EnemyType,
  sector: number,
  difficultyId: DifficultyId,
  isElite: boolean
): EnemyImplantId[] {
  if (type === 'BOSS_MECH') {
    return sector >= 5
      ? ['enemy_chrono_45', 'enemy_explosive', 'enemy_energy_barrier', 'enemy_shock_pulse']
      : ['enemy_chrono_25', 'enemy_explosive', 'enemy_twin_barrels'];
  }
  if (type === 'BOSS_COMMISSAR') {
    return ['enemy_chrono_45', 'enemy_blink', 'enemy_dash_surge', 'enemy_twin_barrels'];
  }
  if (type === 'BOSS_WARDEN') {
    return sector >= 5
      ? ['enemy_chrono_65', 'enemy_energy_barrier', 'enemy_nanoregen', 'enemy_shock_pulse']
      : ['enemy_chrono_65', 'enemy_energy_barrier', 'enemy_smart_aim'];
  }
  if (type === 'BOSS_NETRUNNER') {
    return ['enemy_chrono_45', 'enemy_blink', 'enemy_ricochet', 'enemy_reactive_cloak', 'enemy_ram_jammer'];
  }
  if (type === 'BOSS_OVERLORD') {
    return [
      'enemy_chrono_65',
      'enemy_energy_barrier',
      'enemy_berserk',
      'enemy_dash_surge',
      'enemy_twin_barrels',
      'enemy_shock_pulse',
    ];
  }

  const diff = DIFFICULTIES[difficultyId];
  const implants: EnemyImplantId[] = [];

  const chronoChoices: EnemyImplantId[] =
    sector <= 1
      ? ['enemy_chrono_25', 'enemy_chrono_25', 'enemy_chrono_45']
      : sector <= 3
      ? ['enemy_chrono_25', 'enemy_chrono_45', 'enemy_chrono_65']
      : ['enemy_chrono_45', 'enemy_chrono_65'];

  // Elite multi-implant champions get 3-6 stacked implants and almost always a Chrono-Spiral
  if (isElite) {
    implants.push(chronoChoices[Math.floor(Math.random() * chronoChoices.length)]);
    const targetCount = Math.min(
      6,
      3 + (sector >= 3 ? 1 : 0) + (difficultyId === 'NIGHTMARE' || sector >= 5 ? 1 : 0) + (Math.random() < 0.45 ? 1 : 0)
    );
    while (implants.length < targetCount) {
      const next = pickUnique(NON_CHRONO_IMPLANT_POOL, implants);
      if (!next) break;
      implants.push(next);
    }
    return implants;
  }

  // Chrono Agents & Wolf Hunters/Samurai inherently lean heavily on Chrono-Spiral
  if (type === 'CHRONO_AGENT' || type === 'WOLF_HUNTER' || type === 'WOLF_SAMURAI') {
    if (type === 'CHRONO_AGENT' || Math.random() < 0.72 + diff.enemyImplantBonusChance) {
      implants.push(chronoChoices[Math.floor(Math.random() * chronoChoices.length)]);
    }
    const extraCount = 1 + (Math.random() < 0.55 ? 1 : 0) + (sector >= 4 && Math.random() < 0.5 ? 1 : 0);
    for (let i = 0; i < extraCount; i++) {
      const next = pickUnique(NON_CHRONO_IMPLANT_POOL, implants);
      if (next) implants.push(next);
    }
    return implants;
  }

  // Regular cops: higher implant & Chrono-Spiral prevalence across all sectors
  // Corporate service guards run better chrome: more implants, more smart aim.
  const serviceBoost = isServiceSector(sector) ? 0.12 : 0;
  const baseImplantChance = Math.min(0.96, 0.58 + sector * 0.08 + diff.enemyImplantBonusChance + serviceBoost);
  if (Math.random() > baseImplantChance) return implants;

  const chronoChance = Math.min(
    0.75,
    0.42 + sector * 0.05 + Math.max(0, diff.enemyImplantBonusChance) + (isServiceSector(sector) ? 0.06 : 0)
  );
  if (Math.random() < chronoChance) {
    implants.push(chronoChoices[Math.floor(Math.random() * chronoChoices.length)]);
  } else {
    const first = pickUnique(NON_CHRONO_IMPLANT_POOL, implants);
    if (first) implants.push(first);
  }

  // Chance for 2nd & 3rd implant
  const secondChance = Math.min(0.85, 0.3 + sector * 0.07 + Math.max(0, diff.enemyImplantBonusChance));
  if (Math.random() < secondChance) {
    const sec = pickUnique(NON_CHRONO_IMPLANT_POOL, implants);
    if (sec) implants.push(sec);
  }
  if (sector >= 3 && Math.random() < Math.min(0.55, 0.15 + sector * 0.06 + Math.max(0, diff.enemyImplantBonusChance))) {
    const third = pickUnique(NON_CHRONO_IMPLANT_POOL, implants);
    if (third) implants.push(third);
  }
  // Service-zone corporates almost never miss a dodge line.
  if (
    isServiceSector(sector) &&
    !implants.includes('enemy_smart_aim') &&
    Math.random() < 0.45
  ) {
    implants.push('enemy_smart_aim');
  }

  return implants;
}

function resolveEnemySpecies(type: EnemyType): EnemySpecies {
  if (
    type === 'DRONE' ||
    type === 'CYBER_HOUND' ||
    type === 'SWARM_DRONE' ||
    type === 'GUARD_SWARM' ||
    type === 'SWARM_MITE' ||
    type === 'SPARK_SWARM' ||
    type === 'FORGE_SENTRY' ||
    type === 'BOSS_MECH'
  ) {
    return 'MECH';
  }
  if (type === 'WOLF_HUNTER' || type === 'WOLF_SAMURAI') return 'WOLF';
  if (
    type === 'PATROL' ||
    type === 'BREACHER' ||
    type === 'SNIPER' ||
    type === 'PHANTOM_SNIPER' ||
    type === 'TECH' ||
    type === 'CHRONO_AGENT' ||
    type === 'HEAVY_GUNNER' ||
    type === 'BOSS_COMMISSAR' ||
    type === 'BOSS_NETRUNNER'
  ) {
    return Math.random() < 0.36 ? 'WOLF' : 'HUMAN';
  }
  return 'HUMAN';
}

export function createEnemy(
  type: EnemyType,
  x: number,
  y: number,
  sector: number,
  difficultyId: DifficultyId = 'STALKER',
  forceElite = false
): EnemyState {
  const diff = DIFFICULTIES[difficultyId];
  // Floors 1-2 are the onboarding ramp: deliberately soft. The curve starts
  // biting on floor 3 and then climbs linearly.
  const scale = sector <= 1 ? 0.74 : sector === 2 ? 0.88 : 1 + (sector - 2) * 0.28;
  const defs: Record<
    EnemyType,
    { name: string; wolfName?: string; hp: number; radius: number; isBoss: boolean }
  > = {
    PATROL: { name: 'Патрульный', wolfName: 'Волк-патрульный', hp: 50, radius: 17, isBoss: false },
    SHIELD: { name: 'Щитовик ОМОН', hp: 82, radius: 19, isBoss: false },
    BREACHER: { name: 'Штурмовик', wolfName: 'Волк-штурмовик', hp: 68, radius: 18, isBoss: false },
    SNIPER: { name: 'Снайпер', wolfName: 'Волк-снайпер', hp: 46, radius: 16, isBoss: false },
    DRONE: { name: 'Дрон-перехватчик', hp: 40, radius: 15, isBoss: false },
    TECH: { name: 'Кибер-офицер', wolfName: 'Волк-хакер СБ', hp: 60, radius: 17, isBoss: false },
    CYBER_HOUND: { name: 'Кибер-гончая К-9', hp: 46, radius: 15, isBoss: false },
    FLAMER: { name: 'Огнемётчик', hp: 76, radius: 19, isBoss: false },
    CHRONO_AGENT: { name: 'Хроно-оперативник', wolfName: 'Хроно-волк', hp: 66, radius: 17, isBoss: false },
    EXO_ENFORCER: { name: 'Экзо-каратель', hp: 106, radius: 22, isBoss: false },
    WOLF_HUNTER: { name: 'Волк-охотник СБ', hp: 72, radius: 17, isBoss: false },
    WOLF_SAMURAI: { name: 'Кибер-волк Ронин', hp: 78, radius: 18, isBoss: false },
    RIOT_MEDIC: { name: 'Полевой медик СБ', hp: 58, radius: 17, isBoss: false },
    AEGIS_MEDIC: { name: 'Медик-щитовик «Эгида»', hp: 66, radius: 18, isBoss: false },
    SWARM_DRONE: { name: 'Роевой дрон «Овод»', hp: 34, radius: 14, isBoss: false },
    GUARD_SWARM: { name: 'Охранный рой «Улей»', hp: 118, radius: 22, isBoss: false },
    SWARM_MITE: { name: 'Мошка роя', hp: 9, radius: 7, isBoss: false },
    PHANTOM_SNIPER: { name: 'Снайпер-фантом', wolfName: 'Волк-фантом', hp: 54, radius: 16, isBoss: false },
    HEAVY_GUNNER: { name: 'Пулемётчик СБ', wolfName: 'Волк-пулемётчик', hp: 96, radius: 20, isBoss: false },
    // Service-zone crew: plant workers and machines, tougher than street patrols.
    FURNACE_CREW: { name: 'Печной расчёт', hp: 118, radius: 20, isBoss: false },
    BOILER_BRUTE: { name: 'Котельный бугай', hp: 235, radius: 26, isBoss: false },
    PIPE_STALKER: { name: 'Трубный сталкер', hp: 92, radius: 18, isBoss: false },
    SPARK_SWARM: { name: 'Искровой рой', hp: 42, radius: 12, isBoss: false },
    FORGE_SENTRY: { name: 'Кузнечный сенсор', hp: 175, radius: 24, isBoss: false },
    BOSS_MECH: {
      name: sector >= 5 ? 'Титан «Каратель-IV»' : 'Капитан «Железный Клык»',
      hp: sector >= 5 ? 1120 : 620,
      radius: 34,
      isBoss: true,
    },
    BOSS_COMMISSAR: {
      name: 'Комиссар Вектор',
      wolfName: 'Волк-комиссар Вектор',
      hp: 800,
      radius: 26,
      isBoss: true,
    },
    BOSS_WARDEN: {
      name: sector >= 5 ? 'Хранитель Бездны СБ' : 'Директор Кербер «Омега»',
      hp: sector >= 5 ? 1260 : 980,
      radius: 32,
      isBoss: true,
    },
    BOSS_NETRUNNER: {
      name: 'Архитектор «Оракул»',
      wolfName: 'Сетевой Волк «Оракул»',
      hp: 1080,
      radius: 27,
      isBoss: true,
    },
    BOSS_OVERLORD: {
      name: 'Верховный Канцлер «Альфа-Ядро»',
      hp: 1620,
      radius: 35,
      isBoss: true,
    },
  };

  const d = defs[type];
  const species = resolveEnemySpecies(type);
  // Corporate guards carry incendiary weapons on the hot service floors.
  const heat = isServiceSector(sector) && species === 'HUMAN';
  const elitePenalty = sector <= 2 ? 0.12 : 0;
  const eliteChance = Math.max(
    0,
    Math.min(0.6, 0.08 + sector * 0.045 + diff.eliteExtraCount * 0.06 - elitePenalty + (isServiceSector(sector) ? 0.1 : 0))
  );
  const isElite = !d.isBoss && (forceElite || Math.random() < eliteChance);

  const implants = rollEnemyImplants(type, sector, difficultyId, isElite);
  const eliteHpMult = isElite ? 1.42 : 1.0;
  const finalHp = Math.max(
    18,
    Math.round(
      d.hp * (d.isBoss ? 1 + (sector - 1) * 0.05 : scale) * diff.enemyHpMult * eliteHpMult
    )
  );
  const barrierMax = implants.includes('enemy_energy_barrier')
    ? d.isBoss
      ? 150
      : isElite
      ? 55
      : 38
    : 0;

  const baseName = species === 'WOLF' && d.wolfName ? d.wolfName : d.name;
  const displayName = isElite ? `Элита · ${baseName}` : baseName;

  return {
    id: allocId(),
    type,
    species,
    heat,
    isElite,
    name: displayName,
    x,
    y,
    vx: 0,
    vy: 0,
    radius: isElite ? d.radius + 2 : d.radius,
    hp: finalHp,
    maxHp: finalHp,
    aimAngle: Math.PI,
    stateTimer: 0.4 + Math.random() * 0.8,
    attackCooldown: 0.65 + Math.random() * 0.75,
    telegraphTimer: 0,
    telegraphDuration: 0,
    telegraphAngle: 0,
    shieldAngle: Math.PI,
    walkCycle: Math.random() * 6,
    flashTimer: 0,
    phase: 1,
    blindTimer: 0,
    frozenTimer: 0,
    shockedTimer: 0,
    hackedAllyTimer: 0,
    markedTimer: 0,
    poisonTimer: 0,
    poisonTickTimer: 0,
    burstRemaining: 0,
    burstTimer: 0,
    isBoss: d.isBoss,
    implants,
    energyShield: barrierMax,
    maxEnergyShield: barrierMax,
    shieldRegenDelay: 0,
    chronoActiveTimer: implants.some((id) => id.startsWith('enemy_chrono')) ? 1.6 + Math.random() * 1.4 : 0,
    chronoCooldownTimer: isElite ? 2.4 : 3.2 + Math.random() * 1.4,
    blinkCooldownTimer: isElite ? 1.8 : 2.6,
    dashTimer: 0,
    dashCooldownTimer: 1.4 + Math.random() * 1.6,
    dashDirX: 0,
    dashDirY: 0,
    shockCooldownTimer: 2.2 + Math.random() * 1.8,
    shockChargeTimer: 0,
    cloakTimer: 0,
    cloakCooldownTimer: 2.0 + Math.random() * 2.0,
    healCooldownTimer: 2.0 + Math.random() * 1.4,
    afterimages: [],
    hackUploadTimer: 0,
    hackUploadDuration: 1.45,
    hackCooldownTimer: 2.2 + Math.random() * 2.4,
    hackType: null,
  };
}

/**
 * Service zone furniture: furnace walls, pipes and fuel drums. No office desks
 * and no lab server racks — this floor belongs to the plant, not the lab.
 */
function buildServiceObstacles(type: RoomType, variant: number): Obstacle[] {
  if (type === 'VAULT' || type === 'IMPLANT_LAB') {
    return [
      createObstacle('PILLAR', 210, 150),
      createObstacle('PILLAR', ROOM_W - 264, 150),
      createObstacle('CRATE', 210, ROOM_H - 190),
      createObstacle('CRATE', ROOM_W - 256, ROOM_H - 190),
      createObstacle('BARREL', ROOM_W / 2 - 18, ROOM_H / 2 - 18),
    ];
  }
  if (type === 'BOSS') {
    return [
      createObstacle('WALL', 300, 165),
      createObstacle('WALL', ROOM_W - 396, 165),
      createObstacle('WALL', 300, ROOM_H - 181),
      createObstacle('WALL', ROOM_W - 396, ROOM_H - 181),
      createObstacle('BARREL', ROOM_W / 2 - 18, 130),
      createObstacle('BARREL', ROOM_W / 2 - 18, ROOM_H - 166),
      createObstacle('BARREL', 190, ROOM_H / 2 - 18),
      createObstacle('BARREL', ROOM_W - 226, ROOM_H / 2 - 18),
    ];
  }

  const list: Obstacle[] = [];
  const pat = variant % 4;
  if (pat === 0) {
    list.push(
      createObstacle('WALL', 200, 170),
      createObstacle('WALL', ROOM_W - 296, 170),
      createObstacle('WALL', 200, ROOM_H - 186),
      createObstacle('WALL', ROOM_W - 296, ROOM_H - 186),
      createObstacle('BARREL', ROOM_W / 2 - 18, ROOM_H / 2 - 30),
      createObstacle('BARREL', ROOM_W / 2 - 18, ROOM_H / 2 + 20)
    );
  } else if (pat === 1) {
    list.push(
      createObstacle('PILLAR', 300, ROOM_H / 2 - 27),
      createObstacle('PILLAR', ROOM_W - 354, ROOM_H / 2 - 27),
      createObstacle('CRATE', 200, 140),
      createObstacle('CRATE', 252, 140),
      createObstacle('BARREL', ROOM_W - 250, ROOM_H - 180),
      createObstacle('BARREL', ROOM_W - 286, ROOM_H - 175)
    );
  } else if (pat === 2) {
    list.push(
      createObstacle('WALL', ROOM_W / 2 - 48, 160),
      createObstacle('WALL', ROOM_W / 2 - 48, ROOM_H - 176),
      createObstacle('CRATE', 210, ROOM_H / 2 - 23),
      createObstacle('CRATE', 258, ROOM_H / 2 - 23),
      createObstacle('BARREL', ROOM_W - 240, ROOM_H / 2 - 18)
    );
  } else {
    list.push(
      createObstacle('PILLAR', 240, 160),
      createObstacle('PILLAR', ROOM_W - 294, 160),
      createObstacle('PILLAR', 240, ROOM_H - 214),
      createObstacle('PILLAR', ROOM_W - 294, ROOM_H - 214),
      createObstacle('BARREL', ROOM_W / 2 - 18, 145),
      createObstacle('BARREL', ROOM_W / 2 - 18, ROOM_H - 181)
    );
  }
  return list;
}

function buildObstaclesForRoom(type: RoomType, variant: number, sector = 1): Obstacle[] {
  if (type === 'START' || type === 'SHOP' || type === 'TRAP') {
    return [];
  }
  if (isServiceSector(sector)) {
    return buildServiceObstacles(type, variant);
  }
  if (type === 'VAULT') {
    return [
      createObstacle('PILLAR', 200, 145),
      createObstacle('PILLAR', ROOM_W - 254, 145),
      createObstacle('SERVER', 200, ROOM_H - 210),
      createObstacle('SERVER', ROOM_W - 248, ROOM_H - 210),
    ];
  }
  if (type === 'IMPLANT_LAB') {
    return [
      createObstacle('SERVER', 200, 140),
      createObstacle('SERVER', ROOM_W - 248, 140),
      createObstacle('SERVER', 200, ROOM_H - 206),
      createObstacle('SERVER', ROOM_W - 248, ROOM_H - 206),
    ];
  }
  if (type === 'BOSS') {
    return [
      createObstacle('PILLAR', 220, 160),
      createObstacle('PILLAR', ROOM_W - 274, 160),
      createObstacle('PILLAR', 220, ROOM_H - 214),
      createObstacle('PILLAR', ROOM_W - 274, ROOM_H - 214),
      createObstacle('BARREL', ROOM_W / 2 - 18, 130),
      createObstacle('BARREL', ROOM_W / 2 - 18, ROOM_H - 166),
    ];
  }

  const list: Obstacle[] = [];
  const pat = variant % 5;
  if (pat === 0) {
    list.push(
      createObstacle('DESK', 250, 165),
      createObstacle('DESK', ROOM_W - 336, 165),
      createObstacle('DESK', 250, ROOM_H - 205),
      createObstacle('DESK', ROOM_W - 336, ROOM_H - 205),
      createObstacle('BARREL', ROOM_W / 2 - 18, ROOM_H / 2 - 18)
    );
  } else if (pat === 1) {
    list.push(
      createObstacle('PILLAR', 260, ROOM_H / 2 - 27),
      createObstacle('PILLAR', ROOM_W - 314, ROOM_H / 2 - 27),
      createObstacle('CRATE', 210, 135),
      createObstacle('CRATE', ROOM_W - 256, ROOM_H - 181),
      createObstacle('BARREL', 266, 135),
      createObstacle('BARREL', ROOM_W - 300, ROOM_H - 171)
    );
  } else if (pat === 2) {
    list.push(
      createObstacle('SERVER', 310, 160),
      createObstacle('SERVER', ROOM_W - 358, 160),
      createObstacle('SERVER', 310, ROOM_H - 226),
      createObstacle('SERVER', ROOM_W - 358, ROOM_H - 226),
      createObstacle('BARREL', 190, ROOM_H / 2 - 18),
      createObstacle('BARREL', ROOM_W - 226, ROOM_H / 2 - 18)
    );
  } else if (pat === 3) {
    list.push(
      createObstacle('CRATE', 220, 150),
      createObstacle('CRATE', 272, 150),
      createObstacle('DESK', ROOM_W - 320, 180),
      createObstacle('CRATE', ROOM_W - 266, ROOM_H - 196),
      createObstacle('BARREL', 240, ROOM_H - 190),
      createObstacle('PILLAR', ROOM_W / 2 - 27, ROOM_H / 2 - 27)
    );
  } else {
    list.push(
      createObstacle('PILLAR', 220, 150),
      createObstacle('PILLAR', ROOM_W - 274, ROOM_H - 204),
      createObstacle('DESK', ROOM_W / 2 - 43, 145),
      createObstacle('DESK', ROOM_W / 2 - 43, ROOM_H - 185),
      createObstacle('BARREL', 225, ROOM_H - 185),
      createObstacle('BARREL', ROOM_W - 261, 155)
    );
  }
  return list;
}

function pointBlockedByObstacles(x: number, y: number, r: number, obstacles: Obstacle[]): boolean {
  for (const o of obstacles) {
    const cx = Math.max(o.x, Math.min(x, o.x + o.w));
    const cy = Math.max(o.y, Math.min(y, o.y + o.h));
    const dx = x - cx;
    const dy = y - cy;
    if (dx * dx + dy * dy < (r + 10) * (r + 10)) return true;
  }
  return false;
}

/**
 * The service zone keeps its own crew. No street patrol, no OМОН shield, no lab
 * tech: only the plant's furnace teams, boiler machinery and pipe ambushers.
 */
export const SERVICE_ENEMY_POOL: EnemyType[] = [
  'FURNACE_CREW',
  'FURNACE_CREW',
  'FURNACE_CREW',
  'BOILER_BRUTE',
  'BOILER_BRUTE',
  'PIPE_STALKER',
  'PIPE_STALKER',
  'SPARK_SWARM',
  'SPARK_SWARM',
  'FORGE_SENTRY',
];

function spawnCombatWave(
  sector: number,
  obstacles: Obstacle[],
  distFromStart: number,
  difficultyId: DifficultyId
): EnemyState[] {
  const diff = DIFFICULTIES[difficultyId];
  const service = isServiceSector(sector);
  // Floors 1-2 get a short squad so a new Wolf can learn the controls.
  const floorSquad = service
    ? 3 + Math.floor(sector * 0.6)
    : sector <= 2
    ? 2 + sector
    : 3 + sector;
  const baseCount = floorSquad + Math.floor(distFromStart / 2) + (difficultyId === 'NIGHTMARE' ? 2 : 0);
  const count = Math.min(14, baseCount);

  const pool: EnemyType[] = service
    ? SERVICE_ENEMY_POOL
    : sector === 1
      ? [
          'PATROL',
          'PATROL',
          'SHIELD',
          'BREACHER',
          'DRONE',
          'SWARM_DRONE',
          'CYBER_HOUND',
          'SNIPER',
          'CHRONO_AGENT',
          'WOLF_HUNTER',
          'RIOT_MEDIC',
        ]
      : sector === 2
      ? [
          'PATROL',
          'SHIELD',
          'BREACHER',
          'SNIPER',
          'DRONE',
          'TECH',
          'CYBER_HOUND',
          'FLAMER',
          'CHRONO_AGENT',
          'WOLF_HUNTER',
          'WOLF_SAMURAI',
          'RIOT_MEDIC',
          'AEGIS_MEDIC',
          'SWARM_DRONE',
        ]
      : sector <= 4
      ? [
          'SHIELD',
          'BREACHER',
          'SNIPER',
          'DRONE',
          'TECH',
          'CYBER_HOUND',
          'FLAMER',
          'CHRONO_AGENT',
          'EXO_ENFORCER',
          'WOLF_HUNTER',
          'WOLF_SAMURAI',
          'RIOT_MEDIC',
          'AEGIS_MEDIC',
          'SWARM_DRONE',
          'PHANTOM_SNIPER',
          'HEAVY_GUNNER',
        ]
      : [
          'SHIELD',
          'BREACHER',
          'SNIPER',
          'TECH',
          'TECH',
          'CYBER_HOUND',
          'FLAMER',
          'CHRONO_AGENT',
          'CHRONO_AGENT',
          'EXO_ENFORCER',
          'WOLF_HUNTER',
          'WOLF_SAMURAI',
          'RIOT_MEDIC',
          'AEGIS_MEDIC',
          'SWARM_DRONE',
          'PHANTOM_SNIPER',
          'GUARD_SWARM',
          'GUARD_SWARM',
          'HEAVY_GUNNER',
        ];

  const enemies: EnemyState[] = [];
  const margin = WALL_THICKNESS + 72;

  for (let i = 0; i < count; i++) {
    const type = pool[Math.floor(Math.random() * pool.length)];
    let sx = ROOM_W / 2;
    let sy = ROOM_H / 2;

    for (let attempt = 0; attempt < 25; attempt++) {
      const tx = margin + Math.random() * (ROOM_W - margin * 2);
      const ty = margin + Math.random() * (ROOM_H - margin * 2);
      const nearNorth = Math.abs(tx - ROOM_W / 2) < 110 && ty < margin + 55;
      const nearSouth = Math.abs(tx - ROOM_W / 2) < 110 && ty > ROOM_H - margin - 55;
      const nearWest = Math.abs(ty - ROOM_H / 2) < 110 && tx < margin + 55;
      const nearEast = Math.abs(ty - ROOM_H / 2) < 110 && tx > ROOM_W - margin - 55;
      if (nearNorth || nearSouth || nearWest || nearEast) continue;
      if (!pointBlockedByObstacles(tx, ty, 22, obstacles)) {
        sx = tx;
        sy = ty;
        break;
      }
    }

    const forceElite =
      sector >= 2 && i === 0 && (distFromStart >= 2 || diff.eliteExtraCount >= 2);
    const serviceElite = service && (i === 1 || i === 2) && distFromStart >= 1;
    enemies.push(createEnemy(type, sx, sy, sector, difficultyId, forceElite || serviceElite));
  }

  return enemies;
}

const DIR_DELTAS: Record<Direction, [number, number]> = {
  N: [0, -1],
  S: [0, 1],
  E: [1, 0],
  W: [-1, 0],
};

const NET_NODE_KINDS: NetNodeKind[] = ['PURGE', 'BREACH', 'CACHE', 'GLITCH', 'SENTRY'];

/**
 * AR overlay geometry for a room: a grid of data bridges over the void, server
 * nodes to hack, and one hidden passage through a wall that has no real door.
 */
export function buildNetRoomData(
  room: RoomData,
  rooms: Record<string, RoomData>,
  sector: number
): NetRoomData {
  const midX = ROOM_W / 2;
  const midY = ROOM_H / 2;

  // The Net has its own geometry: doors need not match Reality at all, and some
  // ports are simply laid out wrong and open onto the void.
  const blockedReal = room.doorBlocked ?? {};
  const doors: Record<Direction, boolean> = { N: false, S: false, E: false, W: false };
  const falseDoors: Direction[] = [];
  for (const d of DIRS) {
    const adj = rooms[keyOf(room.gx + d.dx, room.gy + d.dy)];
    if (room.doors[d.dir]) {
      // A welded door in Reality always has a working Net port.
      doors[d.dir] = blockedReal[d.dir] ? true : Math.random() > 0.16;
    } else if (adj) {
      // Random extra passages the material wall never had.
      if (Math.random() < 0.3) doors[d.dir] = true;
    } else if (Math.random() < 0.1) {
      doors[d.dir] = true;
      falseDoors.push(d.dir);
    }
  }

  // A random central hub with random arms to whichever ports exist. Everything
  // is connected, but no two rooms produce the same walkable shape.
  const hubW = 170 + Math.random() * 130;
  const hubH = 150 + Math.random() * 110;
  const hubX = midX - hubW / 2;
  const hubY = midY - hubH / 2;
  const bridges: NetBridge[] = [{ x: hubX, y: hubY, w: hubW, h: hubH }];
  const armW = 62 + Math.random() * 38;

  if (doors.N) {
    bridges.push({
      x: midX - armW / 2,
      y: WALL_THICKNESS,
      w: armW,
      h: Math.max(30, hubY - WALL_THICKNESS),
    });
  }
  if (doors.S) {
    bridges.push({
      x: midX - armW / 2,
      y: hubY + hubH,
      w: armW,
      h: Math.max(30, ROOM_H - WALL_THICKNESS - (hubY + hubH)),
    });
  }
  if (doors.W) {
    bridges.push({
      x: WALL_THICKNESS,
      y: midY - armW / 2,
      w: Math.max(30, hubX - WALL_THICKNESS),
      h: armW,
    });
  }
  if (doors.E) {
    bridges.push({
      x: hubX + hubW,
      y: midY - armW / 2,
      w: Math.max(30, ROOM_W - WALL_THICKNESS - (hubX + hubW)),
      h: armW,
    });
  }

  // Random dead-end branches welded to existing bridges: the maze look, still
  // guaranteed to be walkable from the hub.
  const branchCount = 2 + Math.floor(Math.random() * 4);
  for (let i = 0; i < branchCount; i++) {
    const base = bridges[Math.floor(Math.random() * bridges.length)];
    const horizontal = base.w >= base.h;
    const width = 56 + Math.random() * 110;
    const length = 46 + Math.random() * 120;
    if (horizontal) {
      const bx = base.x + Math.random() * Math.max(1, base.w - width);
      const up = Math.random() < 0.5;
      const by = up ? base.y - length : base.y + base.h;
      if (by >= WALL_THICKNESS && by + length <= ROOM_H - WALL_THICKNESS) {
        bridges.push({ x: bx, y: by, w: width, h: length });
      }
    } else {
      const by = base.y + Math.random() * Math.max(1, base.h - width);
      const left = Math.random() < 0.5;
      const bx = left ? base.x - length : base.x + base.w;
      if (bx >= WALL_THICKNESS && bx + length <= ROOM_W - WALL_THICKNESS) {
        bridges.push({ x: bx, y: by, w: length, h: width });
      }
    }
  }

  const snapToBridge = (x: number, y: number): { x: number; y: number } => {
    let best = { x: midX, y: midY };
    let bestDist = Number.POSITIVE_INFINITY;
    for (const b of bridges) {
      const nx = Math.max(b.x + 22, Math.min(b.x + b.w - 22, x));
      const ny = Math.max(b.y + 22, Math.min(b.y + b.h - 22, y));
      const dist = Math.hypot(nx - x, ny - y);
      if (dist < bestDist) {
        bestDist = dist;
        best = { x: nx, y: ny };
      }
    }
    return best;
  };

  let hiddenDoor: Direction | null = null;
  for (const dir of ['N', 'S', 'E', 'W'] as Direction[]) {
    const adj = rooms[keyOf(room.gx + (DIR_DELTAS[dir][0]), room.gy + DIR_DELTAS[dir][1])];
    if (doors[dir] && !room.doors[dir] && adj) {
      hiddenDoor = dir;
      break;
    }
  }

  // Unstable data clusters: Net-only hazards that should be walked around.
  const hazards: NetHazard[] = [];
  const hazardCount = Math.random() < 0.72 ? 1 + Math.floor(Math.random() * 2) + (sector >= 4 ? 1 : 0) : 0;
  for (let i = 0; i < hazardCount; i++) {
    const base = bridges[Math.floor(Math.random() * bridges.length)];
    const hx = base.x + 24 + Math.random() * Math.max(1, base.w - 48);
    const hy = base.y + 24 + Math.random() * Math.max(1, base.h - 48);
    if (Math.hypot(hx - midX, hy - midY) < 150) continue;
    // Never seal a narrow arm right at a port: unstable objects are avoidable.
    const nearPort = DIRS.some((d) => {
      if (!doors[d.dir]) return false;
      const px = d.dir === 'W' ? WALL_THICKNESS : d.dir === 'E' ? ROOM_W - WALL_THICKNESS : midX;
      const py = d.dir === 'N' ? WALL_THICKNESS : d.dir === 'S' ? ROOM_H - WALL_THICKNESS : midY;
      return Math.hypot(hx - px, hy - py) < 115;
    });
    if (nearPort) continue;
    hazards.push({
      id: allocId(),
      x: hx,
      y: hy,
      radius: 19 + Math.random() * 9,
      kind: 'UNSTABLE',
      phase: Math.random() * Math.PI * 2,
      cooldown: 0,
    });
  }

  const kindOffset = Math.abs(room.gx * 3 + room.gy * 5 + sector);
  const nodeCount = room.type === 'START' ? 0 : room.type === 'BOSS' ? 3 : room.type === 'COMBAT' ? 2 : 1;
  const spots = [
    snapToBridge(WALL_THICKNESS + 100, WALL_THICKNESS + 36),
    snapToBridge(ROOM_W - WALL_THICKNESS - 100, ROOM_H - WALL_THICKNESS - 36),
    snapToBridge(midX, midY),
  ];
  const nodes: NetNode[] = spots.slice(0, nodeCount).map((spot, i) => {
    const hp = 55 + sector * 9;
    const kind = NET_NODE_KINDS[(i + kindOffset) % NET_NODE_KINDS.length];
    // Some rooms also drift an extra unstable node into the grid.
    return {
      id: allocId(),
      x: spot.x,
      y: spot.y,
      hp,
      maxHp: hp,
      kind,
      hacked: false,
      pulse: Math.random() * Math.PI * 2,
      anchorX: spot.x,
      anchorY: spot.y,
      glitchTimer: 0,
      glitchCooldown: 1.2 + Math.random() * 2.2,
      teleportTimer: 0,
      fireTimer: 0.8,
    };
  });

  // Unstable nodes are the room's hazard: extra ones only exist in the Net.
  if (nodeCount > 0 && Math.abs(room.gx + room.gy + sector) % 2 === 0) {
    const hp = 40 + sector * 7;
    const spot = snapToBridge(midX - 130, midY - 110);
    nodes.push({
      id: allocId(),
      x: spot.x,
      y: spot.y,
      hp,
      maxHp: hp,
      kind: 'GLITCH',
      hacked: false,
      pulse: Math.random() * Math.PI * 2,
      anchorX: spot.x,
      anchorY: spot.y,
      glitchTimer: 0,
      glitchCooldown: 0.6 + Math.random() * 1.2,
      teleportTimer: 0,
      fireTimer: 0.8,
    });
  }

  return { bridges, nodes, hiddenDoor, doors, falseDoors, hazards };
}

/** Base chassis for a Net program: the role rewrites its stats and behaviour. */
export function createNetProgram(
  role: NetRole,
  x: number,
  y: number,
  sector: number,
  difficultyId: DifficultyId
): EnemyState {
  const chassis: Record<NetRole, EnemyType> = {
    PHANTOM: 'CHRONO_AGENT',
    MIMIC: 'SNIPER',
    PACKET: 'DRONE',
    LEECH: 'TECH',
    TRACE: 'CYBER_HOUND',
  };
  const enemy = createEnemy(chassis[role], x, y, sector, difficultyId);
  enemy.layer = 'NET';
  enemy.implants = [];
  enemy.energyShield = 0;
  enemy.maxEnergyShield = 0;
  enemy.netRole = role;
  enemy.netTimer = 0;
  enemy.netPhase = 0;

  const hpScale = 0.6 + Math.min(0.7, sector * 0.1);
  if (role === 'PHANTOM') {
    enemy.name = 'Фантом-реплика';
    enemy.hp = Math.round(46 * hpScale);
    enemy.radius = 15;
  } else if (role === 'MIMIC') {
    enemy.name = 'Мимик-узел';
    enemy.hp = Math.round(58 * hpScale);
    enemy.radius = 17;
  } else if (role === 'PACKET') {
    enemy.name = 'Роевой пакет';
    enemy.hp = Math.round(26 * hpScale);
    enemy.radius = 12;
  } else if (role === 'LEECH') {
    enemy.name = 'Демон-пиявка';
    enemy.hp = Math.round(52 * hpScale);
    enemy.radius = 16;
  } else {
    enemy.name = 'Трассировщик';
    enemy.hp = Math.round(34 * hpScale);
    enemy.radius = 14;
  }
  enemy.maxHp = enemy.hp;
  enemy.attackCooldown = 0.4 + Math.random() * 0.8;
  return enemy;
}

export function createTrojan(x: number, y: number, sector: number, difficultyId: DifficultyId): EnemyState {
  const enemy = createEnemy('DRONE', x, y, sector, difficultyId);
  enemy.name = 'Троян «Красный Червь»';
  enemy.layer = 'NET';
  enemy.hp = Math.max(30, Math.round(enemy.maxHp * 0.8));
  enemy.maxHp = enemy.hp;
  enemy.radius = 17;
  enemy.implants = [];
  enemy.energyShield = 0;
  enemy.maxEnergyShield = 0;
  return enemy;
}

export function getBossForSector(sector: number): EnemyType {
  const bossPool: EnemyType[] = [
    'BOSS_MECH',
    'BOSS_COMMISSAR',
    'BOSS_WARDEN',
    'BOSS_NETRUNNER',
    'BOSS_OVERLORD',
  ];
  return bossPool[(sector - 1) % bossPool.length];
}

function canReachWithoutNode(
  cells: Map<string, { gx: number; gy: number }>,
  startKey: string,
  targetKey: string,
  blockedKey: string
): boolean {
  if (blockedKey === startKey || blockedKey === targetKey) return false;
  const visited = new Set<string>([startKey]);
  const queue: string[] = [startKey];
  while (queue.length > 0) {
    const k = queue.shift()!;
    if (k === targetKey) return true;
    const pos = cells.get(k);
    if (!pos) continue;
    for (const d of DIRS) {
      const nk = keyOf(pos.gx + d.dx, pos.gy + d.dy);
      if (nk === blockedKey || !cells.has(nk) || visited.has(nk)) continue;
      visited.add(nk);
      queue.push(nk);
    }
  }
  return false;
}

/* ------------------------------------------------------------------------- *
 * TRAP rooms: empty halls of security lasers, proximity mines and wall safes.
 * Nothing is ever placed near a doorway, so stepping in is always survivable.
 * ------------------------------------------------------------------------- */

/** Distance a hazard must keep from the middle of any doorway. */
const DOOR_CLEARANCE = 175;

function doorPoints(doors: Record<Direction, boolean>): { x: number; y: number }[] {
  const pts: { x: number; y: number }[] = [];
  if (doors.N) pts.push({ x: ROOM_W / 2, y: WALL_THICKNESS + 12 });
  if (doors.S) pts.push({ x: ROOM_W / 2, y: ROOM_H - WALL_THICKNESS - 12 });
  if (doors.W) pts.push({ x: WALL_THICKNESS + 12, y: ROOM_H / 2 });
  if (doors.E) pts.push({ x: ROOM_W - WALL_THICKNESS - 12, y: ROOM_H / 2 });
  return pts;
}

function clearOfDoors(
  doors: Record<Direction, boolean>,
  x: number,
  y: number,
  margin = DOOR_CLEARANCE
): boolean {
  return doorPoints(doors).every((p) => Math.hypot(p.x - x, p.y - y) >= margin);
}

function segmentClearOfDoors(
  doors: Record<Direction, boolean>,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  margin = DOOR_CLEARANCE
): boolean {
  return doorPoints(doors).every((p) => distanceToSegment(p.x, p.y, x1, y1, x2, y2) >= margin);
}

function buildTrapRoom(
  doors: Record<Direction, boolean>,
  sector: number,
  makeLoot: () => Pickup[]
): { lasers: LaserHazard[]; mines: MineHazard[]; safes: SafeEntity[] } {
  const pad = WALL_THICKNESS + 42;
  const lasers: LaserHazard[] = [];
  const mines: MineHazard[] = [];
  const safes: SafeEntity[] = [];

  const laserCount = 3 + Math.floor(Math.random() * 3);
  for (let i = 0; i < laserCount; i++) {
    for (let attempt = 0; attempt < 50; attempt++) {
      const horizontal = Math.random() < 0.5;
      const len = 170 + Math.random() * 240;
      const cx = pad + Math.random() * (ROOM_W - pad * 2);
      const cy = pad + Math.random() * (ROOM_H - pad * 2);
      const half = len / 2;
      const x1 = horizontal ? cx - half : cx;
      const y1 = horizontal ? cy : cy - half;
      const x2 = horizontal ? cx + half : cx;
      const y2 = horizontal ? cy : cy + half;
      if (x1 < pad || x2 > ROOM_W - pad || y1 < pad || y2 > ROOM_H - pad) continue;
      if (!segmentClearOfDoors(doors, x1, y1, x2, y2)) continue;
      if (
        lasers.some(
          (l) => distanceToSegment(cx, cy, l.x1, l.y1, l.x2, l.y2) < 64
        )
      ) {
        continue;
      }
      lasers.push({
        id: allocId(),
        x1,
        y1,
        x2,
        y2,
        period: 2.6 + Math.random() * 1.8,
        live: 1.0 + Math.random() * 0.5,
        offset: Math.random() * 4,
        damage: 1,
      });
      break;
    }
  }

  const mineCount = 5 + Math.floor(Math.random() * 5) + (sector >= 4 ? 2 : 0);
  for (let i = 0; i < mineCount; i++) {
    for (let attempt = 0; attempt < 40; attempt++) {
      const x = pad + Math.random() * (ROOM_W - pad * 2);
      const y = pad + Math.random() * (ROOM_H - pad * 2);
      if (!clearOfDoors(doors, x, y)) continue;
      if (mines.some((m) => Math.hypot(m.x - x, m.y - y) < 62)) continue;
      if (lasers.some((l) => distanceToSegment(x, y, l.x1, l.y1, l.x2, l.y2) < 34)) continue;
      mines.push({
        id: allocId(),
        x,
        y,
        triggerRadius: 40,
        blastRadius: 68,
        fuse: -1,
        damage: 1,
        spent: false,
      });
      break;
    }
  }

  // Safes hug the walls, away from every doorway so nothing blocks a retreat.
  const safeCount = 2 + (Math.random() < 0.45 ? 1 : 0);
  const safeW = 44;
  const safeH = 38;
  for (let i = 0; i < safeCount; i++) {
    for (let attempt = 0; attempt < 60; attempt++) {
      const side = Math.floor(Math.random() * 4);
      const inset = 6;
      let x = 0;
      let y = 0;
      if (side === 0) {
        x = pad + Math.random() * (ROOM_W - pad * 2);
        y = WALL_THICKNESS + inset;
      } else if (side === 1) {
        x = pad + Math.random() * (ROOM_W - pad * 2);
        y = ROOM_H - WALL_THICKNESS - safeH - inset;
      } else if (side === 2) {
        x = WALL_THICKNESS + inset;
        y = pad + Math.random() * (ROOM_H - pad * 2);
      } else {
        x = ROOM_W - WALL_THICKNESS - safeW - inset;
        y = pad + Math.random() * (ROOM_H - pad * 2);
      }
      const cx = x + safeW / 2;
      const cy = y + safeH / 2;
      if (!clearOfDoors(doors, cx, cy, DOOR_CLEARANCE + 30)) continue;
      if (safes.some((s) => Math.hypot(s.x + safeW / 2 - cx, s.y + safeH / 2 - cy) < 150)) continue;
      if (lasers.some((l) => distanceToSegment(cx, cy, l.x1, l.y1, l.x2, l.y2) < 58)) continue;
      if (mines.some((m) => Math.hypot(m.x - cx, m.y - cy) < 72)) continue;
      safes.push({
        id: allocId(),
        x,
        y,
        w: safeW,
        h: safeH,
        progress: 0,
        opened: false,
        loot: makeLoot(),
      });
      break;
    }
  }

  return { lasers, mines, safes };
}

/**
 * High-security floors (8+) cut combat rooms with sweeping security beams:
 * a live lane the guards walk around and Wolf has to time.
 */
function buildSecurityLasers(
  doors: Record<Direction, boolean>,
  count: number
): LaserHazard[] {
  const pad = WALL_THICKNESS + 46;
  const lasers: LaserHazard[] = [];
  for (let i = 0; i < count; i++) {
    for (let attempt = 0; attempt < 40; attempt++) {
      const horizontal = i % 2 === 0;
      const len = 260 + Math.random() * 300;
      const cx = pad + Math.random() * (ROOM_W - pad * 2);
      const cy = pad + Math.random() * (ROOM_H - pad * 2);
      const half = len / 2;
      const x1 = horizontal ? cx - half : cx;
      const y1 = horizontal ? cy : cy - half;
      const x2 = horizontal ? cx + half : cx;
      const y2 = horizontal ? cy : cy + half;
      if (x1 < pad || x2 > ROOM_W - pad || y1 < pad || y2 > ROOM_H - pad) continue;
      if (!segmentClearOfDoors(doors, x1, y1, x2, y2, DOOR_CLEARANCE + 20)) continue;
      if (lasers.some((l) => distanceToSegment(cx, cy, l.x1, l.y1, l.x2, l.y2) < 110)) continue;
      lasers.push({
        id: allocId(),
        x1,
        y1,
        x2,
        y2,
        period: 3.6 + Math.random() * 2.2,
        live: 0.85 + Math.random() * 0.35,
        offset: Math.random() * 4,
        damage: 1,
      });
      break;
    }
  }
  return lasers;
}

/**
 * Heated service floors and the labs add timed floor traps. Each one telegraphs
 * its cycle, then burns for a moment: flames, tesla rings, acid pools, cryo
 * vents and hydraulic crushers. Everything keeps the doorway clearance rule.
 */
function buildFloorTraps(
  doors: Record<Direction, boolean>,
  sector: number,
  type: RoomType,
  obstacles: Obstacle[],
  lasers: LaserHazard[],
  mines: MineHazard[]
): FloorTrap[] {
  if (sector < WARM_FLOOR_FROM) return [];
  if (type !== 'TRAP' && type !== 'COMBAT' && type !== 'BOSS') return [];

  const lab = sector >= LAB_FLOOR_FROM;
  const service = isServiceSector(sector);
  // Service halls burn: most vents are flame jets, with a few crushers and arcs.
  const kinds: FloorTrapKind[] = lab
    ? ['CRYO', 'ACID', 'TESLA', 'FLAME']
    : service
    ? ['FLAME', 'FLAME', 'FLAME', 'CRUSHER', 'TESLA']
    : ['FLAME', 'TESLA', 'CRUSHER', 'ACID'];
  const base = service
    ? 3 + Math.floor((sector - WARM_FLOOR_FROM) / 4)
    : 2 + Math.floor((sector - WARM_FLOOR_FROM) / 5);
  const cap = service ? 8 : 6;
  const count = Math.min(cap, base + (type === 'TRAP' ? 2 : 0) + (Math.random() < 0.4 ? 1 : 0));
  const pad = WALL_THICKNESS + 70;
  const traps: FloorTrap[] = [];

  for (let i = 0; i < count; i++) {
    for (let attempt = 0; attempt < 70; attempt++) {
      const radius = (service ? 62 : 54) + Math.random() * 24;
      const x = pad + Math.random() * (ROOM_W - pad * 2);
      const y = pad + Math.random() * (ROOM_H - pad * 2);
      if (!clearOfDoors(doors, x, y, DOOR_CLEARANCE + 20)) continue;
      if (pointBlockedByObstacles(x, y, radius + 14, obstacles)) continue;
      if (traps.some((t) => Math.hypot(t.x - x, t.y - y) < t.radius + radius + 46)) continue;
      if (lasers.some((l) => distanceToSegment(x, y, l.x1, l.y1, l.x2, l.y2) < 52)) continue;
      if (mines.some((m) => Math.hypot(m.x - x, m.y - y) < 70)) continue;
      const period = (service ? 3.0 : 3.4) + Math.random() * 1.8;
      traps.push({
        id: allocId(),
        kind: kinds[(i + Math.floor(Math.random() * kinds.length)) % kinds.length],
        x,
        y,
        radius,
        period,
        live: (service ? 1.35 : 1.0) + Math.random() * 0.8,
        offset: Math.random() * period,
        damage: 1,
      });
      break;
    }
  }
  return traps;
}

/**
 * Hidden floor hatches. A second after Wolf steps on one, a random pack of
 * tiny glowing drones crawls out. They appear in trap halls and combat rooms,
 * always away from doors, lasers and mines so the spawn itself is fair.
 */
function buildFloorHatches(
  doors: Record<Direction, boolean>,
  type: RoomType,
  sector: number,
  obstacles: Obstacle[],
  lasers: LaserHazard[],
  mines: MineHazard[]
): FloorHatch[] {
  if (type !== 'TRAP' && type !== 'COMBAT') return [];
  const roll = Math.random();
  const trap = type === 'TRAP';
  const count = trap ? 2 + (roll < 0.55 ? 1 : 0) : roll < 0.46 ? (sector >= 5 ? 2 : 1) : 0;
  if (count <= 0) return [];

  const pad = WALL_THICKNESS + 66;
  const hatches: FloorHatch[] = [];
  for (let i = 0; i < count; i++) {
    for (let attempt = 0; attempt < 70; attempt++) {
      const x = pad + Math.random() * (ROOM_W - pad * 2);
      const y = pad + Math.random() * (ROOM_H - pad * 2);
      if (!clearOfDoors(doors, x, y, DOOR_CLEARANCE + 20)) continue;
      if (hatches.some((h) => Math.hypot(h.x - x, h.y - y) < 160)) continue;
      if (pointBlockedByObstacles(x, y, 28, obstacles)) continue;
      if (lasers.some((l) => distanceToSegment(x, y, l.x1, l.y1, l.x2, l.y2) < 42)) continue;
      if (mines.some((m) => Math.hypot(m.x - x, m.y - y) < 74)) continue;
      hatches.push({ id: allocId(), x, y, radius: 26, timer: -1, spent: false });
      break;
    }
  }
  return hatches;
}

export function generateFloor(
  sector: number,
  ownedImplants: ImplantId[],
  ownedQuickhacks: QuickhackId[],
  unlockedWeapons: WeaponId[],
  difficultyId: DifficultyId = 'STALKER'
): FloorData {
  const service = isServiceSector(sector);
  const targetRooms = service
    ? Math.min(16, 10 + Math.floor((sector - WARM_FLOOR_FROM) / 2))
    : Math.min(17, 7 + sector * 2);
  const cells = new Map<string, { gx: number; gy: number }>();
  cells.set('0,0', { gx: 0, gy: 0 });

  if (service) {
    // A service floor is a loop of machine corridors with side rooms, not the
    // street maze of the entrance floors.
    const span = Math.max(5, Math.min(9, targetRooms - 5));
    for (let x = 1; x <= span; x++) {
      cells.set(keyOf(x, 0), { gx: x, gy: 0 });
      cells.set(keyOf(x, 2), { gx: x, gy: 2 });
    }
    cells.set(keyOf(0, 1), { gx: 0, gy: 1 });
    cells.set(keyOf(span, 1), { gx: span, gy: 1 });

    let guard = 0;
    while (cells.size < targetRooms && guard++ < 120) {
      const anchors = Array.from(cells.values());
      const anchor = anchors[Math.floor(Math.random() * anchors.length)];
      const dir = DIRS[Math.floor(Math.random() * DIRS.length)];
      const nx = anchor.gx + dir.dx;
      const ny = anchor.gy + dir.dy;
      if (cells.has(keyOf(nx, ny))) continue;
      // Do not fill the strip between the two corridors: the loop stays open.
      if (ny === 1 && nx !== 0 && nx !== span) continue;
      cells.set(keyOf(nx, ny), { gx: nx, gy: ny });
    }
  } else {
  const frontier: { gx: number; gy: number }[] = [{ gx: 0, gy: 0 }];

  while (cells.size < targetRooms && frontier.length > 0) {
    const idx = Math.floor(Math.random() * frontier.length);
    const cur = frontier[idx];
    const shuffled = [...DIRS].sort(() => Math.random() - 0.5);
    let added = false;
    for (const d of shuffled) {
      const nx = cur.gx + d.dx;
      const ny = cur.gy + d.dy;
      const nk = keyOf(nx, ny);
      if (cells.has(nk)) continue;
      let neighborCount = 0;
      for (const check of DIRS) {
        if (cells.has(keyOf(nx + check.dx, ny + check.dy))) neighborCount++;
      }
      if (neighborCount <= 1 || Math.random() < 0.15) {
        cells.set(nk, { gx: nx, gy: ny });
        frontier.push({ gx: nx, gy: ny });
        added = true;
        break;
      }
    }
    if (!added) {
      frontier.splice(idx, 1);
    }
  }

  while (cells.size < targetRooms) {
    const existing = Array.from(cells.values());
    let expanded = false;
    for (const cur of existing.sort(() => Math.random() - 0.5)) {
      for (const d of [...DIRS].sort(() => Math.random() - 0.5)) {
        const nx = cur.gx + d.dx;
        const ny = cur.gy + d.dy;
        const nk = keyOf(nx, ny);
        if (!cells.has(nk)) {
          cells.set(nk, { gx: nx, gy: ny });
          expanded = true;
          break;
        }
      }
      if (expanded) break;
    }
    if (!expanded) break;
  }
  }

  const computeMeta = () =>
    Array.from(cells.entries()).map(([k, pos]) => {
      let deg = 0;
      for (const d of DIRS) {
        if (cells.has(keyOf(pos.gx + d.dx, pos.gy + d.dy))) deg++;
      }
      return { key: k, ...pos, dist: Math.abs(pos.gx) + Math.abs(pos.gy), deg };
    });

  let allCoords = computeMeta();
  const nonStart = allCoords.filter((c) => c.key !== '0,0');
  nonStart.sort((a, b) => b.dist + (b.deg === 1 ? 1.5 : 0) - (a.dist + (a.deg === 1 ? 1.5 : 0)));

  const bossKey = nonStart[0]?.key ?? '0,0';
  const remaining = nonStart.filter((c) => c.key !== bossKey);
  remaining.sort((a, b) => (a.deg === 1 ? -1 : 1) - (b.deg === 1 ? -1 : 1) || Math.random() - 0.5);

  const implantKey = remaining[0]?.key;
  const shopKey = remaining[1]?.key;

  // Choose a guaranteed safe VAULT key-locked room that never blocks Boss reachability
  let vaultKey = remaining.find(
    (c) =>
      c.key !== implantKey &&
      c.key !== shopKey &&
      canReachWithoutNode(cells, '0,0', bossKey, c.key)
  )?.key;

  if (!vaultKey) {
    // Attach an extra dead-end leaf cell off start or any non-boss room for the locked VAULT
    for (const anchor of allCoords) {
      if (anchor.key === bossKey) continue;
      for (const d of DIRS) {
        const nx = anchor.gx + d.dx;
        const ny = anchor.gy + d.dy;
        const nk = keyOf(nx, ny);
        if (!cells.has(nk)) {
          cells.set(nk, { gx: nx, gy: ny });
          vaultKey = nk;
          break;
        }
      }
      if (vaultKey) break;
    }
    allCoords = computeMeta();
  }

  const secondLabKey =
    sector >= 4
      ? remaining.find((c) => c.key !== implantKey && c.key !== shopKey && c.key !== vaultKey)?.key
      : undefined;

  // Empty trap halls: dead ends off the critical path, never on the way to the boss.
  const trapCandidates = allCoords
    .filter(
      (c) =>
        c.key !== '0,0' &&
        c.key !== bossKey &&
        c.key !== vaultKey &&
        c.key !== implantKey &&
        c.key !== shopKey &&
        c.key !== secondLabKey
    )
    .sort(() => Math.random() - 0.5)
    .sort((a, b) => (a.deg === 1 ? -1 : 1) - (b.deg === 1 ? -1 : 1));
  const trapCount = Math.min(
    trapCandidates.length,
    1 + (sector >= 2 ? 1 : 0) + (sector >= 4 ? 1 : 0)
  );
  const trapKeys = new Set(trapCandidates.slice(0, trapCount).map((c) => c.key));

  const availableImplants = IMPLANT_POOL.filter((id) => !ownedImplants.includes(id));
  const pickRandomImplant = (): ImplantId => {
    if (availableImplants.length > 0) {
      const picked = pickWeightedImplant(availableImplants) ?? availableImplants[0];
      const idx = availableImplants.indexOf(picked);
      if (idx >= 0) availableImplants.splice(idx, 1);
      return picked;
    }
    return pickWeightedImplant(IMPLANT_POOL) ?? IMPLANT_POOL[0];
  };

  const availableQuickhacks = QUICKHACK_POOL.filter((id) => !ownedQuickhacks.includes(id));
  const pickRandomQuickhack = (): QuickhackId => {
    if (availableQuickhacks.length > 0) {
      const idx = Math.floor(Math.random() * availableQuickhacks.length);
      return availableQuickhacks.splice(idx, 1)[0];
    }
    return QUICKHACK_POOL[Math.floor(Math.random() * QUICKHACK_POOL.length)];
  };

  const ALL_WEAPONS: WeaponId[] = [
    'REVOLVER',
    'SMG',
    'SHOTGUN',
    'PLASMA_RIFLE',
    'RAILGUN',
    'BURST_RIFLE',
    'NEON_KATANA',
    'GRAVITY_MAUL',
    'PLASMA_SCYTHE',
    'ARC_WHIP',
    'PRISM_LANCE',
    'TESLA_COIL',
    'HELLFIRE_CANNON',
    'SPORE_SPITTER',
    'SEEKER_HORNETS',
    'NEON_GLAIVE',
    'VOIDFANG_GAUNTLET',
    'RING_BLASTER',
    'SPIRAL_REPEATER',
    'BURST_CARBINE',
    'NAIL_STORM',
    'HEAVY_BOLTER',
    'ION_TORPEDO',
    'FAN_ARRAY',
    'MIRROR_TWIN',
    'TRI_VOLLEY',
    'SEEKER_FAN',
    'GRAVITY_RING',
  ];
  const lockedWeapons: WeaponId[] = ALL_WEAPONS.filter(
    (w) => !unlockedWeapons.includes(w)
  );

  const rooms: Record<string, RoomData> = {};
  const sectorKeyColor = getSectorKeyColor(sector);

  // A safe is a small vault inside a trap hall: credits plus one good roll.
  const makeSafeLoot = (): Pickup[] => {
    const loot: Pickup[] = [];
    const creds = 2 + Math.floor(Math.random() * 3);
    for (let i = 0; i < creds; i++) {
      loot.push({
        id: allocId(),
        type: 'CRED',
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
        bobPhase: Math.random() * 4,
      });
    }
    if (Math.random() < 0.28) {
      loot.push({
        id: allocId(),
        type: 'IMPLANT',
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
        bobPhase: Math.random() * 4,
        implantId: pickRandomImplant(),
      });
    }
    if (availableQuickhacks.length > 0 && Math.random() < 0.45) {
      loot.push({
        id: allocId(),
        type: 'QUICKHACK',
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
        bobPhase: Math.random() * 4,
        quickhackId: pickRandomQuickhack(),
      });
    } else if (Math.random() < 0.5) {
      loot.push({
        id: allocId(),
        type: 'AUGMENT',
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
        bobPhase: Math.random() * 4,
        augmentId: pickRandomAugment({}),
      });
    }
    if (Math.random() < 0.4) {
      loot.push({
        id: allocId(),
        type: 'KEY',
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
        bobPhase: Math.random() * 4,
        keyColor: sectorKeyColor,
      });
    }
    if (Math.random() < 0.35) {
      loot.push({
        id: allocId(),
        type: 'HEART',
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
        bobPhase: Math.random() * 4,
      });
    }
    return loot;
  };

  for (const cell of allCoords) {
    let type: RoomType = 'COMBAT';
    if (cell.key === '0,0') type = 'START';
    else if (cell.key === bossKey) type = 'BOSS';
    else if (cell.key === vaultKey) type = 'VAULT';
    else if (cell.key === implantKey || (sector >= 3 && cell.key === secondLabKey))
      type = 'IMPLANT_LAB';
    else if (cell.key === shopKey) type = 'SHOP';
    else if (trapKeys.has(cell.key)) type = 'TRAP';

    const doors: Record<Direction, boolean> = { N: false, S: false, E: false, W: false };
    for (const d of DIRS) {
      if (cells.has(keyOf(cell.gx + d.dx, cell.gy + d.dy))) {
        doors[d.dir] = true;
      }
    }

    // Reality wiring can be welded shut. The Net always keeps a way through.
    // A door that only a key card opens is never welded: welding it would make
    // the key useless and seal the room for good.
    const doorBlocked: Record<Direction, boolean> = { N: false, S: false, E: false, W: false };
    for (const d of DIRS) {
      if (!doors[d.dir]) continue;
      if (type === 'VAULT') continue;
      if (Math.random() < 0.18) doorBlocked[d.dir] = true;
    }
    const openRealDoors = DIRS.filter((d) => doors[d.dir] && !doorBlocked[d.dir]).length;
    if (openRealDoors === 0) {
      const firstReal = DIRS.find((d) => doors[d.dir]);
      if (firstReal) doorBlocked[firstReal.dir] = false;
    }

    const obstacles = buildObstaclesForRoom(type, Math.floor(Math.random() * 100), sector);
    const trap = type === 'TRAP' ? buildTrapRoom(doors, sector, makeSafeLoot) : null;
    const enemies: EnemyState[] = [];
    const pickups: Pickup[] = [];
    let cleared = false;
    const locked = type === 'VAULT';

    if (type === 'START' || type === 'TRAP') {
      cleared = true;
    } else if (type === 'VAULT') {
      cleared = true;
      pickups.push({
        id: allocId(),
        type: 'IMPLANT',
        x: ROOM_W / 2 - 80,
        y: ROOM_H / 2,
        vx: 0,
        vy: 0,
        bobPhase: 0,
        implantId: pickRandomImplant(),
      });
      pickups.push({
        id: allocId(),
        type: 'SHIELD',
        x: ROOM_W / 2,
        y: ROOM_H / 2 - 42,
        vx: 0,
        vy: 0,
        bobPhase: 0.9,
      });
      if (availableQuickhacks.length > 0) {
        pickups.push({
          id: allocId(),
          type: 'QUICKHACK',
          x: ROOM_W / 2 + 80,
          y: ROOM_H / 2,
          vx: 0,
          vy: 0,
          bobPhase: 1.8,
          quickhackId: pickRandomQuickhack(),
        });
      } else {
        pickups.push({
          id: allocId(),
          type: 'IMPLANT',
          x: ROOM_W / 2 + 80,
          y: ROOM_H / 2,
          vx: 0,
          vy: 0,
          bobPhase: 1.8,
          implantId: pickRandomImplant(),
        });
      }
      for (let c = 0; c < 3; c++) {
        pickups.push({
          id: allocId(),
          type: 'CRED',
          x: ROOM_W / 2 + (c - 1) * 34,
          y: ROOM_H / 2 + 52,
          vx: 0,
          vy: 0,
          bobPhase: c * 0.7,
        });
      }
    } else if (type === 'IMPLANT_LAB') {
      cleared = true;
      // The clinic also stocks one slotted augmentation on a separate pedestal.
      pickups.push({
        id: allocId(),
        type: 'AUGMENT',
        x: ROOM_W / 2 - 55,
        y: ROOM_H / 2 - 62,
        vx: 0,
        vy: 0,
        bobPhase: 0.6,
        augmentId: pickRandomAugment({}),
      });
      const imp = pickRandomImplant();
      pickups.push({
        id: allocId(),
        type: 'IMPLANT',
        x: ROOM_W / 2 - 55,
        y: ROOM_H / 2,
        vx: 0,
        vy: 0,
        bobPhase: 0,
        implantId: imp,
      });
      if (lockedWeapons.length > 0 && Math.random() < 0.8) {
        const w = pickWeightedWeapon(lockedWeapons) ?? lockedWeapons[0];
        lockedWeapons.splice(lockedWeapons.indexOf(w), 1);
        pickups.push({
          id: allocId(),
          type: 'WEAPON',
          x: ROOM_W / 2 + 75,
          y: ROOM_H / 2,
          vx: 0,
          vy: 0,
          bobPhase: 1.5,
          weaponId: w,
        });
      } else {
        pickups.push({
          id: allocId(),
          type: 'BATTERY',
          x: ROOM_W / 2 + 75,
          y: ROOM_H / 2,
          vx: 0,
          vy: 0,
          bobPhase: 1.5,
        });
      }
    } else if (type === 'SHOP') {
      cleared = true;
      pickups.push({
        id: allocId(),
        type: 'KEY',
        x: ROOM_W / 2 - 210,
        y: ROOM_H / 2 + 10,
        vx: 0,
        vy: 0,
        bobPhase: 0.4,
        price: 3,
        keyColor: sectorKeyColor,
      });
      pickups.push({
        id: allocId(),
        type: 'HEART',
        x: ROOM_W / 2 - 120,
        y: ROOM_H / 2 + 10,
        vx: 0,
        vy: 0,
        bobPhase: 0,
        price: 5,
      });
      pickups.push({
        id: allocId(),
        type: 'SHIELD',
        x: ROOM_W / 2 - 30,
        y: ROOM_H / 2 + 10,
        vx: 0,
        vy: 0,
        bobPhase: 1,
        price: 6,
      });
      pickups.push({
        id: allocId(),
        type: 'IMPLANT',
        x: ROOM_W / 2 + 75,
        y: ROOM_H / 2 + 10,
        vx: 0,
        vy: 0,
        bobPhase: 2,
        implantId: pickRandomImplant(),
        price: 12,
      });
      if (availableQuickhacks.length > 0) {
        pickups.push({
          id: allocId(),
          type: 'QUICKHACK',
          x: ROOM_W / 2 + 180,
          y: ROOM_H / 2 + 10,
          vx: 0,
          vy: 0,
          bobPhase: 3,
          quickhackId: pickRandomQuickhack(),
          price: 9,
        });
      }

      // Key exchange terminals: old-color keys stay useful on later floors.
      const tradeX = [ROOM_W / 2 - 210, ROOM_W / 2 - 70, ROOM_W / 2 + 70, ROOM_W / 2 + 210];
      pickups.push({
        id: allocId(),
        type: 'KEY_TRADE',
        x: tradeX[0],
        y: ROOM_H / 2 + 118,
        vx: 0,
        vy: 0,
        bobPhase: 0.6,
        keyCost: 1,
        keyColor: sectorKeyColor,
        trade: 'CREDS',
        label: 'Ключ → 6 ₽',
      });
      pickups.push({
        id: allocId(),
        type: 'KEY_TRADE',
        x: tradeX[1],
        y: ROOM_H / 2 + 118,
        vx: 0,
        vy: 0,
        bobPhase: 1.2,
        keyCost: 1,
        keyColor: sectorKeyColor,
        trade: 'BATTERY',
        label: 'Ключ → Хроно',
      });
      pickups.push({
        id: allocId(),
        type: 'KEY_TRADE',
        x: tradeX[2],
        y: ROOM_H / 2 + 118,
        vx: 0,
        vy: 0,
        bobPhase: 1.8,
        keyCost: 1,
        keyColor: sectorKeyColor,
        trade: 'COLOR_KEY',
        label: 'Ключ → Ключ этажа',
      });
      pickups.push({
        id: allocId(),
        type: 'KEY_TRADE',
        x: tradeX[3],
        y: ROOM_H / 2 + 118,
        vx: 0,
        vy: 0,
        bobPhase: 2.4,
        keyCost: 2,
        keyColor: sectorKeyColor,
        trade: 'IMPLANT',
        implantId: pickRandomImplant(),
        label: '2 ключа → Имплант',
      });
    } else if (type === 'BOSS') {
      const bossType = getBossForSector(sector);
      enemies.push(createEnemy(bossType, ROOM_W / 2, ROOM_H / 2 - 40, sector, difficultyId, false));
    } else {
      enemies.push(...spawnCombatWave(sector, obstacles, cell.dist, difficultyId));
    }

    rooms[cell.key] = {
      key: cell.key,
      gx: cell.gx,
      gy: cell.gy,
      type,
      doors,
      locked,
      keyColor: type === 'VAULT' ? sectorKeyColor : undefined,
      doorBlocked,
      respawnTimer: type === 'COMBAT' ? 0 : undefined,
      initialEnemies: enemies.length,
      reinforcementSquads:
        type === 'COMBAT'
          ? 1 + (sector >= 3 ? 1 : 0) + (difficultyId === 'NIGHTMARE' ? 1 : 0)
          : 0,
      visited: cell.key === '0,0',
      cleared,
      enemies,
      obstacles,
      pickups,
      decals: [],
      grenades: [],
      lasers: [
        ...(trap?.lasers ?? []),
        ...(sector >= 8 && (type === 'COMBAT' || type === 'BOSS')
          ? buildSecurityLasers(doors, 1 + (sector >= 10 ? 1 : 0) + (sector >= 14 ? 1 : 0))
          : []),
      ],
      mines: trap?.mines,
      safes: trap?.safes,
      hatches: buildFloorHatches(doors, type, sector, obstacles, trap?.lasers ?? [], trap?.mines ?? []),
      floorTraps: buildFloorTraps(doors, sector, type, obstacles, trap?.lasers ?? [], trap?.mines ?? []),
      floorPattern: Math.floor(Math.random() * 4),
    };
  }

  // AR overlay: bridges, hacking nodes and the red trojan programs.
  for (const room of Object.values(rooms)) {
    room.net = buildNetRoomData(room, rooms, sector);

    for (const e of room.enemies) {
      e.layer = e.isBoss ? 'BOTH' : 'REAL';
    }

    if (room.type === 'COMBAT') {
      const netShare = sector >= 4 ? 0.34 : 0.24;
      for (const e of room.enemies) {
        if (!e.isBoss && Math.random() < netShare) e.layer = 'NET';
      }
      const trojanSpots = [
        { x: ROOM_W / 2, y: WALL_THICKNESS + 150 },
        { x: ROOM_W / 2, y: ROOM_H - WALL_THICKNESS - 150 },
        { x: WALL_THICKNESS + 170, y: ROOM_H / 2 },
        { x: ROOM_W - WALL_THICKNESS - 170, y: ROOM_H / 2 },
      ];
      const trojanCount = 2 + (sector >= 4 ? 1 : 0);
      for (let i = 0; i < trojanCount; i++) {
        const spot = trojanSpots[i % trojanSpots.length];
        room.enemies.push(createTrojan(spot.x, spot.y, sector, difficultyId));
      }

      // Net-native programs: a richer, weirder ecology than the streets.
      const programs: NetRole[] = ['PHANTOM', 'MIMIC', 'PACKET', 'LEECH', 'TRACE'];
      const programSpots = [
        { x: ROOM_W / 2 + 90, y: ROOM_H / 2 },
        { x: ROOM_W / 2 - 90, y: ROOM_H / 2 },
        { x: WALL_THICKNESS + 220, y: WALL_THICKNESS + 110 },
        { x: ROOM_W - WALL_THICKNESS - 220, y: ROOM_H - WALL_THICKNESS - 110 },
      ];
      const programCount = 2 + (sector >= 3 ? 1 : 0) + (sector >= 5 ? 1 : 0);
      const startIndex = Math.abs(room.gx * 5 + room.gy * 3) % programs.length;
      for (let i = 0; i < programCount; i++) {
        const role = programs[(startIndex + i) % programs.length];
        const spot = programSpots[(startIndex + i) % programSpots.length];
        room.enemies.push(createNetProgram(role, spot.x, spot.y, sector, difficultyId));
      }
    }

    room.initialEnemies = room.enemies.length;
  }

  return {
    sector,
    sectorName: getFloorName(sector),
    rooms,
    currentRoomKey: '0,0',
    musicSeed: Math.floor(Math.random() * 100000),
  };
}
