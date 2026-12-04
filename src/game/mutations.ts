import { SectorMutationDef, SectorMutationId } from './types';

/**
 * Sector mutations: one random cyberpunk rule per endless sector. They stack
 * with the difficulty curve, so every endless run gets its own tempo.
 * Some are a straight debuff, some pay for themselves with loot, and a couple
 * are full events that hand Wolf a gift in exchange for a much meaner floor.
 */
export const SECTOR_MUTATIONS: Record<SectorMutationId, SectorMutationDef> = {
  CORE_OVERCLOCK: {
    id: 'CORE_OVERCLOCK',
    name: 'ПЕРЕГРУЗКА ЯДРА',
    subtitle: 'Охрана стреляет быстрее, но платит за это кредитами.',
    color: '#F59E0B',
    chips: ['ТЕМП ОГНЯ +35%', 'КРЕДЫ +50%'],
    enemyFireRateMult: 1.35,
    lootMult: 1.5,
  },
  BLACK_ICE: {
    id: 'BLACK_ICE',
    name: 'ЧЁРНЫЙ ЛЁД',
    subtitle: 'Каждый охранник носит ледяной барьер, который сам восстанавливается.',
    color: '#38BDF8',
    chips: ['ЭНЕРГОЩИТ 35%', 'КРЕДЫ +30%'],
    enemyHpMult: 1.08,
    enemyShieldFraction: 0.35,
    lootMult: 1.3,
  },
  NEON_FRENZY: {
    id: 'NEON_FRENZY',
    name: 'НЕОНОВЫЙ ПРИПАДОК',
    subtitle: 'Улица уходит в неон: охрана носится и палит без передышки.',
    color: '#F0ABFC',
    chips: ['СКОРОСТЬ +40%', 'ОГОНЬ +15%', 'КРЕДЫ +25%'],
    enemySpeedMult: 1.4,
    enemyFireRateMult: 1.15,
    lootMult: 1.25,
  },
  GHOST_PROTOCOL: {
    id: 'GHOST_PROTOCOL',
    name: 'ПРОТОКОЛ ПРИЗРАКА',
    subtitle: 'Слабые тела, но быстрые тени: целься прежде, чем они растворятся.',
    color: '#A78BFA',
    chips: ['ХП −20%', 'СКОРОСТЬ +30%', 'КРЕДЫ +35%'],
    enemyHpMult: 0.8,
    enemySpeedMult: 1.3,
    enemyShieldFraction: 0.2,
    lootMult: 1.35,
  },
  SCRAP_STORM: {
    id: 'SCRAP_STORM',
    name: 'МЕТАЛЛОЛОМ',
    subtitle: 'Пол заминирован обломками: смотри под лапы, но добыча щедрая.',
    color: '#D97706',
    chips: ['МИНЫ В КОМНАТАХ', 'КРЕДЫ +60%'],
    enemyHpMult: 1.15,
    hazard: 'MINES',
    lootMult: 1.6,
  },
  LASER_GRID: {
    id: 'LASER_GRID',
    name: 'ЛАЗЕРНАЯ СЕТКА',
    subtitle: 'Сектор прошит охранными лучами. Танцуй между импульсами.',
    color: '#22D3EE',
    chips: ['ЛАЗЕРЫ В КОМНАТАХ', 'ОГОНЬ +20%', 'КРЕДЫ +40%'],
    hazard: 'LASERS',
    enemyFireRateMult: 1.2,
    lootMult: 1.4,
  },
  SINGULARITY: {
    id: 'SINGULARITY',
    name: 'СИНГУЛЯРНОСТЬ',
    subtitle: 'Локальное искажение реальности: броня толще, но кредиты льются рекой.',
    color: '#8B5CF6',
    chips: ['ХП +70%', 'ОГОНЬ +25%', 'КРЕДЫ +120%'],
    enemyHpMult: 1.7,
    enemyFireRateMult: 1.25,
    enemySpeedMult: 1.1,
    lootMult: 2.2,
  },
  BLOOD_PROTOCOL: {
    id: 'BLOOD_PROTOCOL',
    name: 'КРОВАВЫЙ ПРОТОКОЛ',
    subtitle: 'Сектор требует крови, но за вход платит сердцем и хроно.',
    color: '#F43F5E',
    chips: ['+1 СЕРДЦЕ ЗА СЕКТОР', '+ХРОНО', 'КРЕДЫ +70%'],
    enemyHpMult: 1.25,
    enemyFireRateMult: 1.2,
    lootMult: 1.7,
    playerHeal: 2,
    playerChrono: 35,
  },
  CYBER_PSYCHOSIS: {
    id: 'CYBER_PSYCHOSIS',
    name: 'КИБЕРПСИХОЗ',
    subtitle: 'Город сходит с ума: всё быстрее, всё злее, всё дороже.',
    color: '#EF4444',
    chips: ['ХП +30%', 'СКОРОСТЬ +35%', 'ОГОНЬ +30%', 'КРЕДЫ +80%'],
    enemyHpMult: 1.3,
    enemySpeedMult: 1.35,
    enemyFireRateMult: 1.3,
    lootMult: 1.8,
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
