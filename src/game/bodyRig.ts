import type { BodyRegion, ImplantId, RigSlotId } from './types';

/**
 * Wolf's body map. Every implant bolts onto a particular part of the body, so
 * each socket only accepts the regions it physically covers. The hologram is a
 * front view: x/y are percentages of the portrait frame.
 */
export interface RigSlotDef {
  id: RigSlotId;
  label: string;
  region: BodyRegion;
  /** Regions this socket can host (tail tip doubles as a weapon mount). */
  accepts: BodyRegion[];
  x: number;
  y: number;
}

export const RIG_SLOT_LIST: RigSlotDef[] = [
  { id: 'HEAD_L', label: 'Левый висок', region: 'NEURAL', accepts: ['NEURAL'], x: 43.5, y: 11.5 },
  { id: 'HEAD_R', label: 'Правый висок', region: 'NEURAL', accepts: ['NEURAL'], x: 56.5, y: 11.5 },
  { id: 'EYE_L', label: 'Левый глаз', region: 'EYES', accepts: ['EYES'], x: 45.5, y: 17.5 },
  { id: 'EYE_R', label: 'Правый глаз', region: 'EYES', accepts: ['EYES'], x: 54.5, y: 17.5 },
  { id: 'JAW', label: 'Челюсть', region: 'JAW', accepts: ['JAW'], x: 50, y: 23 },
  { id: 'SPINE_U', label: 'Верхний позвонок', region: 'SPINE', accepts: ['SPINE'], x: 50, y: 31 },
  { id: 'CHEST_L', label: 'Левая грудь', region: 'CHEST', accepts: ['CHEST'], x: 43.5, y: 38.5 },
  { id: 'CHEST_R', label: 'Правая грудь', region: 'CHEST', accepts: ['CHEST'], x: 56.5, y: 38.5 },
  { id: 'CORE', label: 'Солнечное сплетение', region: 'CHEST', accepts: ['CHEST'], x: 50, y: 45 },
  { id: 'SPINE_L', label: 'Поясничный позвонок', region: 'SPINE', accepts: ['SPINE'], x: 50, y: 51.5 },
  { id: 'ARM_L', label: 'Левая рука', region: 'ARMS', accepts: ['ARMS'], x: 28.5, y: 45 },
  { id: 'ARM_R', label: 'Правая рука', region: 'ARMS', accepts: ['ARMS'], x: 71.5, y: 45 },
  { id: 'PAW_L', label: 'Левая лапа', region: 'PAWS', accepts: ['PAWS'], x: 21, y: 60 },
  { id: 'PAW_R', label: 'Правая лапа', region: 'PAWS', accepts: ['PAWS'], x: 79, y: 60 },
  { id: 'HIP', label: 'Тазобедренный узел', region: 'HIPS', accepts: ['HIPS'], x: 50, y: 60.5 },
  { id: 'TAIL_ROOT', label: 'Основание хвоста', region: 'TAIL', accepts: ['TAIL'], x: 61.5, y: 66 },
  { id: 'TAIL_TIP', label: 'Кончик хвоста', region: 'TAIL', accepts: ['TAIL', 'ARMS'], x: 73, y: 75.5 },
];

export const RIG_SLOT_BY_ID: Record<RigSlotId, RigSlotDef> = RIG_SLOT_LIST.reduce(
  (acc, slot) => {
    acc[slot.id] = slot;
    return acc;
  },
  {} as Record<RigSlotId, RigSlotDef>
);

export const BODY_REGION_LABELS: Record<BodyRegion, string> = {
  EYES: 'Глаза',
  NEURAL: 'Нейро-порты',
  JAW: 'Челюсть',
  CHEST: 'Грудная клетка',
  SPINE: 'Позвоночник',
  ARMS: 'Руки',
  PAWS: 'Лапы',
  HIPS: 'Таз',
  TAIL: 'Хвост',
};

/** Which body part each implant physically plugs into. */
export const IMPLANT_REGION: Record<ImplantId, BodyRegion> = {
  falcon_optics: 'EYES',
  bounty_scanner: 'EYES',
  ricochet_chip: 'NEURAL',
  overclock_deck: 'NEURAL',
  neural_feedback: 'NEURAL',
  emp_shielding: 'NEURAL',
  toxic_fangs: 'JAW',
  berserk_heart: 'CHEST',
  vampiric_nanites: 'CHEST',
  titanium_ribs: 'CHEST',
  reactive_armor: 'CHEST',
  bio_capacitor: 'CHEST',
  chrono_heatsink: 'SPINE',
  chrono_capacitor: 'SPINE',
  chrono_overdrive: 'SPINE',
  sandevistan_mk2: 'SPINE',
  cryo_core: 'ARMS',
  rail_accelerator: 'ARMS',
  twin_trigger: 'ARMS',
  explosive_casings: 'ARMS',
  split_chamber: 'ARMS',
  auto_loader: 'ARMS',
  shock_claws: 'PAWS',
  plasma_bayonet: 'PAWS',
  mag_collector: 'HIPS',
  puppy_drone: 'TAIL',
};

/** All 17 sockets exist, but the body tolerates only this many active implants. */
export const IMPLANT_CAPACITY = 12;

export type ImplantRig = Partial<Record<RigSlotId, ImplantId>>;

export function slotAcceptsImplant(slotId: RigSlotId, id: ImplantId): boolean {
  const slot = RIG_SLOT_BY_ID[slotId];
  const region = IMPLANT_REGION[id];
  if (!slot || !region) return false;
  return slot.accepts.includes(region);
}

export function rigCount(rig: ImplantRig | undefined): number {
  return rig ? Object.values(rig).filter(Boolean).length : 0;
}

export function rigOverload(rig: ImplantRig | undefined): number {
  return Math.max(0, rigCount(rig) - IMPLANT_CAPACITY);
}

export function rigHasImplant(rig: ImplantRig | undefined, id: ImplantId): boolean {
  return rig ? Object.values(rig).includes(id) : false;
}

/** First empty socket that accepts this implant, in body order. */
export function firstFreeSlot(rig: ImplantRig, id: ImplantId): RigSlotId | null {
  for (const slot of RIG_SLOT_LIST) {
    if (rig[slot.id]) continue;
    if (slotAcceptsImplant(slot.id, id)) return slot.id;
  }
  return null;
}

/**
 * Keep a stored body map honest: known sockets only, known implants only, owned
 * implants only, no implant twice, and every owned implant that still has a
 * socket keeps working. Old saves without a map get one built here.
 */
export function sanitizeRig(raw: unknown, owned: ImplantId[]): ImplantRig {
  const rig: ImplantRig = {};
  const seen = new Set<ImplantId>();
  if (raw && typeof raw === 'object') {
    for (const slot of RIG_SLOT_LIST) {
      const id = (raw as Record<string, unknown>)[slot.id];
      if (typeof id !== 'string') continue;
      if (!owned.includes(id as ImplantId)) continue;
      if (seen.has(id as ImplantId)) continue;
      if (!slotAcceptsImplant(slot.id, id as ImplantId)) continue;
      rig[slot.id] = id as ImplantId;
      seen.add(id as ImplantId);
    }
  }
  return rig;
}

/** Fill empty sockets with owned implants, used when a run/save has no map yet. */
export function autoInstallRig(owned: ImplantId[]): ImplantRig {
  const rig: ImplantRig = {};
  for (const id of owned) {
    const slot = firstFreeSlot(rig, id);
    if (slot) rig[slot] = id;
  }
  return rig;
}
