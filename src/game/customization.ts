export interface CharacterLook {
  /** Fur / body colour. */
  furColor: string;
  /** Coat, jacket and vest plates. */
  coatColor: string;
  eyeColor: string;
  /** Tactical visor band over the muzzle. */
  visor: boolean;
  visorColor: string;
  /** Old claw marks across the shoulder. */
  scars: boolean;
  /** Tail length multiplier. */
  tailLength: number;
  /** Ear length multiplier. */
  earSize: number;
  aura: AuraId;
  emblem: EmblemId;
  emblemColor: string;
}

export type AuraId = 'NONE' | 'CYAN' | 'ROSE' | 'AMBER' | 'VIOLET';
export type EmblemId = 'NONE' | 'FANG' | 'SKULL' | 'CIRCUIT';

export const AURA_COLORS: Record<AuraId, string> = {
  NONE: '#000000',
  CYAN: '#22D3EE',
  ROSE: '#FB7185',
  AMBER: '#F59E0B',
  VIOLET: '#A855F7',
};

export const AURA_LABELS: Record<AuraId, string> = {
  NONE: 'Без ауры',
  CYAN: 'Неон-циан',
  ROSE: 'Кровавая',
  AMBER: 'Клык',
  VIOLET: 'Кибер-пурпур',
};

export const EMBLEM_LABELS: Record<EmblemId, string> = {
  NONE: 'Без нашивки',
  FANG: 'Клык',
  SKULL: 'Череп',
  CIRCUIT: 'Схема',
};

export const FUR_SWATCHES = [
  '#71717A',
  '#3F3F46',
  '#A8A29E',
  '#E7E5E4',
  '#D6D3D1',
  '#B45309',
  '#7C2D12',
  '#4C1D95',
];

export const COAT_SWATCHES = [
  '#2E323C',
  '#1E293B',
  '#0F172A',
  '#3F3F46',
  '#4C1D95',
  '#7F1D1D',
  '#14532D',
  '#78350F',
];

export const EYE_SWATCHES = ['#F59E0B', '#22D3EE', '#F43F5E', '#A3E635', '#E879F9', '#F8FAFC'];

export const DEFAULT_LOOK: CharacterLook = {
  furColor: '#71717A',
  coatColor: '#2E323C',
  eyeColor: '#F59E0B',
  visor: false,
  visorColor: '#22D3EE',
  scars: true,
  tailLength: 1,
  earSize: 1,
  aura: 'NONE',
  emblem: 'FANG',
  emblemColor: '#F59E0B',
};

export interface LookPreset {
  id: string;
  name: string;
  hint: string;
  look: CharacterLook;
}

export const LOOK_PRESETS: LookPreset[] = [
  {
    id: 'NOIR',
    name: 'Нуар',
    hint: 'Классический серый волк в стальном пальто.',
    look: { ...DEFAULT_LOOK },
  },
  {
    id: 'ASH',
    name: 'Пепельный',
    hint: 'Выцветшая шерсть, белая нашивка, холодный визор.',
    look: {
      ...DEFAULT_LOOK,
      furColor: '#A8A29E',
      coatColor: '#1E293B',
      eyeColor: '#22D3EE',
      visor: true,
      visorColor: '#22D3EE',
      emblemColor: '#F8FAFC',
      aura: 'CYAN',
    },
  },
  {
    id: 'RED_FANG',
    name: 'Красный Клык',
    hint: 'Багровое пальто, янтарные глаза, кровавая аура.',
    look: {
      ...DEFAULT_LOOK,
      furColor: '#3F3F46',
      coatColor: '#7F1D1D',
      eyeColor: '#F59E0B',
      aura: 'ROSE',
      emblem: 'SKULL',
      emblemColor: '#FCA5A5',
      scars: true,
    },
  },
  {
    id: 'RONIN',
    name: 'Ронин',
    hint: 'Тёмная шерсть, фиолетовый костюм, схема на груди.',
    look: {
      ...DEFAULT_LOOK,
      furColor: '#4C1D95',
      coatColor: '#0F172A',
      eyeColor: '#E879F9',
      visor: true,
      visorColor: '#A855F7',
      emblem: 'CIRCUIT',
      emblemColor: '#A855F7',
      aura: 'VIOLET',
      tailLength: 1.3,
    },
  },
  {
    id: 'CRYO',
    name: 'Криоволк',
    hint: 'Белая шерсть, ледяные глаза, длинный хвост.',
    look: {
      ...DEFAULT_LOOK,
      furColor: '#E7E5E4',
      coatColor: '#14532D',
      eyeColor: '#22D3EE',
      visor: true,
      visorColor: '#67E8F9',
      aura: 'CYAN',
      tailLength: 1.45,
      earSize: 1.2,
    },
  },
  {
    id: 'JACKAL',
    name: 'Пустынный шакал',
    hint: 'Ржавая шерсть, песочный костюм, большие уши.',
    look: {
      ...DEFAULT_LOOK,
      furColor: '#B45309',
      coatColor: '#78350F',
      eyeColor: '#A3E635',
      earSize: 1.4,
      tailLength: 1.2,
      emblem: 'FANG',
      emblemColor: '#FDE68A',
      scars: true,
    },
  },
];

const LOOK_KEY = 'wolf_pack_character_v1';

function clampNumber(value: unknown, min: number, max: number, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value)
    ? Math.max(min, Math.min(max, value))
    : fallback;
}

function readColor(value: unknown, fallback: string): string {
  return typeof value === 'string' && /^#[0-9a-fA-F]{6}$/.test(value) ? value : fallback;
}

export function sanitizeLook(raw: Partial<CharacterLook> | null | undefined): CharacterLook {
  const src = raw ?? {};
  const aura =
    src.aura && src.aura in AURA_COLORS ? (src.aura as AuraId) : DEFAULT_LOOK.aura;
  const emblem =
    src.emblem && src.emblem in EMBLEM_LABELS ? (src.emblem as EmblemId) : DEFAULT_LOOK.emblem;
  return {
    furColor: readColor(src.furColor, DEFAULT_LOOK.furColor),
    coatColor: readColor(src.coatColor, DEFAULT_LOOK.coatColor),
    eyeColor: readColor(src.eyeColor, DEFAULT_LOOK.eyeColor),
    visor: typeof src.visor === 'boolean' ? src.visor : DEFAULT_LOOK.visor,
    visorColor: readColor(src.visorColor, DEFAULT_LOOK.visorColor),
    scars: typeof src.scars === 'boolean' ? src.scars : DEFAULT_LOOK.scars,
    tailLength: clampNumber(src.tailLength, 0.5, 1.8, DEFAULT_LOOK.tailLength),
    earSize: clampNumber(src.earSize, 0.7, 1.6, DEFAULT_LOOK.earSize),
    aura,
    emblem,
    emblemColor: readColor(src.emblemColor, DEFAULT_LOOK.emblemColor),
  };
}

export function loadCharacterLook(): CharacterLook {
  try {
    const raw = localStorage.getItem(LOOK_KEY);
    if (!raw) return { ...DEFAULT_LOOK };
    return sanitizeLook(JSON.parse(raw) as Partial<CharacterLook>);
  } catch {
    return { ...DEFAULT_LOOK };
  }
}

export function saveCharacterLook(look: CharacterLook): void {
  try {
    localStorage.setItem(LOOK_KEY, JSON.stringify(sanitizeLook(look)));
  } catch {
    // ignore storage errors
  }
}
