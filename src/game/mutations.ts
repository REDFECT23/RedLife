import { SectorMutationDef, SectorMutationId } from './types';

/**
 * Sector mutations: one random cyberpunk rule per endless sector. They stack
 * with the difficulty curve, so every endless run gets its own tempo.
 *
 * Rule of the street: a mutation NEVER makes the floor easier. There is no
 * healing, no free chrono and no weakened guards here — only tougher enemies,
 * extra hazards and more bodies. The extra credits are the only consolation.
 */
export const SECTOR_MUTATIONS: Record<SectorMutationId, SectorMutationDef> = {
  CORE_OVERCLOCK: {
    id: 'CORE_OVERCLOCK',
    name: 'ПЕРЕГРУЗКА ЯДРА',
    subtitle: 'Ядра охраны выкручены в красную зону: огонь не прекращается.',
    color: '#F59E0B',
    chips: ['ОГОНЬ +45%', 'СКОРОСТЬ +15%', 'ХП +10%', 'ПОДКРЕПЛЕНИЯ +1'],
    enemyHpMult: 1.1,
    enemySpeedMult: 1.15,
    enemyFireRateMult: 1.45,
    reinforcementBonus: 1,
    lootMult: 1.15,
  },
  BLACK_ICE: {
    id: 'BLACK_ICE',
    name: 'ЧЁРНЫЙ ЛЁД',
    subtitle: 'Каждый охранник носит ледяной барьер, который сам восстанавливается.',
    color: '#38BDF8',
    chips: ['ЭНЕРГОЩИТ 45%', 'ХП +30%', 'ОГОНЬ +15%'],
    enemyHpMult: 1.3,
    enemyFireRateMult: 1.15,
    enemyShieldFraction: 0.45,
    lootMult: 1.1,
  },
  NEON_FRENZY: {
    id: 'NEON_FRENZY',
    name: 'НЕОНОВЫЙ ПРИПАДОК',
    subtitle: 'Улица уходит в неон: охрана носится и палит без передышки.',
    color: '#F0ABFC',
    chips: ['СКОРОСТЬ +45%', 'ОГОНЬ +30%', 'ХП +12%'],
    enemyHpMult: 1.12,
    enemySpeedMult: 1.45,
    enemyFireRateMult: 1.3,
    lootMult: 1.15,
  },
  GHOST_PROTOCOL: {
    id: 'GHOST_PROTOCOL',
    name: 'ПРОТОКОЛ ПРИЗРАКА',
    subtitle: 'Тени быстрее света: целься прежде, чем они растворятся в стене.',
    color: '#A78BFA',
    chips: ['СКОРОСТЬ +50%', 'ОГОНЬ +25%', 'ЩИТ 40%', 'ПОДКРЕПЛЕНИЯ +1'],
    enemyHpMult: 1.2,
    enemySpeedMult: 1.5,
    enemyFireRateMult: 1.25,
    enemyShieldFraction: 0.4,
    reinforcementBonus: 1,
    lootMult: 1.15,
  },
  SCRAP_STORM: {
    id: 'SCRAP_STORM',
    name: 'МЕТАЛЛОЛОМ',
    subtitle: 'Пол заминирован обломками: под лапы не смотри — их будет много.',
    color: '#D97706',
    chips: ['МИНЫ В КОМНАТАХ', 'ХП +40%', 'ОГОНЬ +15%', 'ПОДКРЕПЛЕНИЯ +1'],
    enemyHpMult: 1.4,
    enemyFireRateMult: 1.15,
    hazard: 'MINES',
    reinforcementBonus: 1,
    lootMult: 1.2,
  },
  LASER_GRID: {
    id: 'LASER_GRID',
    name: 'ЛАЗЕРНАЯ СЕТКА',
    subtitle: 'Сектор прошит охранными лучами. Танцуй между импульсами.',
    color: '#22D3EE',
    chips: ['ЛАЗЕРЫ В КОМНАТАХ', 'ОГОНЬ +30%', 'СКОРОСТЬ +20%', 'ХП +15%'],
    enemyHpMult: 1.15,
    enemySpeedMult: 1.2,
    enemyFireRateMult: 1.3,
    hazard: 'LASERS',
    lootMult: 1.2,
  },
  SINGULARITY: {
    id: 'SINGULARITY',
    name: 'СИНГУЛЯРНОСТЬ',
    subtitle: 'Локальное искажение реальности: броня толще, боссы зовут свиту.',
    color: '#8B5CF6',
    chips: ['ХП +100%', 'ОГОНЬ +40%', 'ЩИТ 25%', 'СВИТА БОССА +2'],
    enemyHpMult: 2.0,
    enemyFireRateMult: 1.4,
    enemySpeedMult: 1.25,
    enemyShieldFraction: 0.25,
    bossAddBonus: 2,
    lootMult: 1.3,
  },
  BLOOD_PROTOCOL: {
    id: 'BLOOD_PROTOCOL',
    name: 'КРОВАВЫЙ ПРОТОКОЛ',
    subtitle: 'Сектор требует крови: подмога идёт волна за волной, босс не один.',
    color: '#F43F5E',
    chips: ['ХП +50%', 'ОГОНЬ +35%', 'ПОДКРЕПЛЕНИЯ +2', 'СВИТА БОССА +1'],
    enemyHpMult: 1.5,
    enemyFireRateMult: 1.35,
    enemySpeedMult: 1.15,
    reinforcementBonus: 2,
    bossAddBonus: 1,
    lootMult: 1.25,
  },
  CYBER_PSYCHOSIS: {
    id: 'CYBER_PSYCHOSIS',
    name: 'КИБЕРПСИХОЗ',
    subtitle: 'Город сходит с ума: всё быстрее, всё злее, всё дороже.',
    color: '#EF4444',
    chips: ['ХП +60%', 'СКОРОСТЬ +50%', 'ОГОНЬ +45%', 'ЩИТ 30%', 'СВИТА БОССА +2'],
    enemyHpMult: 1.6,
    enemySpeedMult: 1.5,
    enemyFireRateMult: 1.45,
    enemyShieldFraction: 0.3,
    reinforcementBonus: 1,
    bossAddBonus: 2,
    lootMult: 1.3,
  },
};

export const SECTOR_MUTATION_LIST: SectorMutationDef[] = Object.values(SECTOR_MUTATIONS);

/** Roll a fresh mutation, never repeating the previous sector's rule. */
export function rollSectorMutation(previous: SectorMutationId | null): SectorMutationDef {
  const pool = SECTOR_MUTATION_LIST.filter((m) => m.id !== previous);
  const list = pool.length > 0 ? pool : SECTOR_MUTATION_LIST;
  return list[Math.floor(Math.random() * list.length)];
}

/** Multiply loot quantities, rounded to whole credits. */
export function mutationLoot(mult: number | undefined, amount: number): number {
  if (!mult || mult <= 1) return amount;
  return Math.max(1, Math.round(amount * mult));
}
