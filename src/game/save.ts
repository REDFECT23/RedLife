import { DEFAULT_BINDINGS, sanitizeBindings } from './controls';
import { BestStats, GameSettings, ImplantId, SerializedRunSave } from './types';

const STATS_KEY = 'wolf_pack_stats_v2';
const LEGACY_STATS_KEY = 'wolf_pack_stats_v1';
const RUN_SAVE_KEY = 'wolf_pack_run_save_v1';
const SETTINGS_KEY = 'wolf_pack_settings_v1';

function prefersTouchLayout(): boolean {
  if (typeof window === 'undefined') return false;
  const coarse =
    typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches;
  return Boolean(coarse || ((navigator.maxTouchPoints ?? 0) > 0 && window.innerWidth <= 820));
}

export const DEFAULT_SETTINGS: GameSettings = {
  // Phones start edge-to-edge: the room preset would letterbox the arena.
  cameraMode: prefersTouchLayout() ? 'FULLSCREEN' : 'ROOM',
  cameraSmoothing: 'SMOOTH',
  shakeIntensity: 1.0,
  sfxVolume: 0.85,
  musicVolume: 0.7,
  muted: false,
  musicMuted: false,
  showDamageNumbers: true,
  simpleLighting: false,
  // Phones get a middle preset: full lighting on a real device is a battery tax.
  graphicsQuality: prefersTouchLayout() ? 'MEDIUM' : 'HIGH',
  antialiasing: true,
  showEffects: true,
  ultraLowSpec: false,
  menuScrollStick: 'RIGHT',
  promptScriptPickup: true,
  bindings: DEFAULT_BINDINGS,
};

export function loadSettings(): GameSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return { ...DEFAULT_SETTINGS };
    const parsed = JSON.parse(raw) as Partial<GameSettings> | null;
    if (!parsed || typeof parsed !== 'object') return { ...DEFAULT_SETTINGS };
    return {
      cameraMode:
        parsed.cameraMode === 'ROOM' ||
        parsed.cameraMode === 'DYNAMIC' ||
        parsed.cameraMode === 'FULLSCREEN'
          ? parsed.cameraMode
          : DEFAULT_SETTINGS.cameraMode,
      cameraSmoothing:
        parsed.cameraSmoothing === 'SNAPPY' ||
        parsed.cameraSmoothing === 'SMOOTH' ||
        parsed.cameraSmoothing === 'CINEMATIC'
          ? parsed.cameraSmoothing
          : DEFAULT_SETTINGS.cameraSmoothing,
      shakeIntensity:
        typeof parsed.shakeIntensity === 'number'
          ? Math.max(0, Math.min(1.5, parsed.shakeIntensity))
          : DEFAULT_SETTINGS.shakeIntensity,
      sfxVolume:
        typeof parsed.sfxVolume === 'number'
          ? Math.max(0, Math.min(1, parsed.sfxVolume))
          : DEFAULT_SETTINGS.sfxVolume,
      musicVolume:
        typeof parsed.musicVolume === 'number'
          ? Math.max(0, Math.min(1, parsed.musicVolume))
          : DEFAULT_SETTINGS.musicVolume,
      muted: typeof parsed.muted === 'boolean' ? parsed.muted : DEFAULT_SETTINGS.muted,
      musicMuted:
        typeof parsed.musicMuted === 'boolean' ? parsed.musicMuted : DEFAULT_SETTINGS.musicMuted,
      showDamageNumbers:
        typeof parsed.showDamageNumbers === 'boolean'
          ? parsed.showDamageNumbers
          : DEFAULT_SETTINGS.showDamageNumbers,
      simpleLighting:
        typeof parsed.simpleLighting === 'boolean'
          ? parsed.simpleLighting
          : DEFAULT_SETTINGS.simpleLighting,
      graphicsQuality:
        parsed.graphicsQuality === 'LOW' ||
        parsed.graphicsQuality === 'MEDIUM' ||
        parsed.graphicsQuality === 'HIGH'
          ? parsed.graphicsQuality
          : DEFAULT_SETTINGS.graphicsQuality,
      antialiasing:
        typeof parsed.antialiasing === 'boolean'
          ? parsed.antialiasing
          : DEFAULT_SETTINGS.antialiasing,
      showEffects:
        typeof parsed.showEffects === 'boolean'
          ? parsed.showEffects
          : DEFAULT_SETTINGS.showEffects,
      ultraLowSpec:
        typeof parsed.ultraLowSpec === 'boolean'
          ? parsed.ultraLowSpec
          : DEFAULT_SETTINGS.ultraLowSpec,
      menuScrollStick:
        parsed.menuScrollStick === 'LEFT' ||
        parsed.menuScrollStick === 'RIGHT' ||
        parsed.menuScrollStick === 'OFF'
          ? parsed.menuScrollStick
          : DEFAULT_SETTINGS.menuScrollStick,
      promptScriptPickup:
        typeof parsed.promptScriptPickup === 'boolean'
          ? parsed.promptScriptPickup
          : DEFAULT_SETTINGS.promptScriptPickup,
      bindings: sanitizeBindings((parsed as Partial<GameSettings>).bindings),
    };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function saveSettings(settings: GameSettings): void {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // ignore storage errors
  }
}

export function loadBestStats(): BestStats {
  const fallback: BestStats = {
    bestSector: 0,
    bestKills: 0,
    victories: 0,
    totalRuns: 0,
    discoveredImplants: [],
  };
  try {
    const raw = localStorage.getItem(STATS_KEY) || localStorage.getItem(LEGACY_STATS_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<BestStats> | null;
    if (!parsed || typeof parsed !== 'object') return fallback;
    return {
      bestSector: Number(parsed.bestSector) || 0,
      bestKills: Number(parsed.bestKills) || 0,
      victories: Number(parsed.victories) || 0,
      totalRuns: Number(parsed.totalRuns) || 0,
      discoveredImplants: Array.isArray(parsed.discoveredImplants)
        ? (parsed.discoveredImplants as ImplantId[])
        : [],
    };
  } catch {
    return fallback;
  }
}

export function saveBestStats(stats: BestStats): void {
  try {
    localStorage.setItem(STATS_KEY, JSON.stringify(stats));
  } catch {
    // ignore storage errors
  }
}

// v1-v3 payloads are accepted: v2 added difficulty/endless, v3 adds colored keys
// and cyberdeck timers. Older saves are backfilled by the engine on load.
export function loadSavedRun(): SerializedRunSave | null {
  try {
    const raw = localStorage.getItem(RUN_SAVE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as SerializedRunSave | null;
    if (
      !parsed ||
      typeof parsed !== 'object' ||
      (parsed.version !== 1 && parsed.version !== 2 && parsed.version !== 3) ||
      !parsed.player ||
      !parsed.floor ||
      !parsed.floor.rooms ||
      !parsed.floor.rooms[parsed.floor.currentRoomKey]
    ) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function saveActiveRun(saveData: SerializedRunSave): boolean {
  try {
    localStorage.setItem(RUN_SAVE_KEY, JSON.stringify(saveData));
    return true;
  } catch {
    return false;
  }
}

export function clearSavedRun(): void {
  try {
    localStorage.removeItem(RUN_SAVE_KEY);
  } catch {
    // ignore storage errors
  }
}
