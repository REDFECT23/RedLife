import { MeleeKillStyle, MusicMode, WeaponId } from './types';

interface MusicTheme {
  id: string;
  bpm: number;
  /** Boss tempo: every track speeds up when the arena locks down. */
  bpmBoss?: number;
  bpmCombat?: number;
  /** 0..0.3 how late the off-beat 16ths land (human groove). */
  swing?: number;
  /** Counter-melody played over the hook in combat and boss rooms. */
  counter?: (number | null)[];
  roots: number[];
  chords: number[][];
  bassSteps: number[];
  kickSteps: number[];
  snareSteps: number[];
  hatSteps: number[];
  arpSteps: number[];
  lead: (number | null)[];
  bassWave: OscillatorType;
  arpWave: OscillatorType;
  leadWave: OscillatorType;
  padWave: OscillatorType;
  cutoff: number;
}

// Title screen: slow neon-noir, sparse and spacious.
const MENU_THEME: MusicTheme = {
  id: 'NOIR',
  bpm: 88,
  roots: [38, 34, 31, 33],
  chords: [
    [62, 65, 69, 74],
    [58, 62, 65, 70],
    [55, 58, 62, 67],
    [57, 61, 64, 69],
  ],
  bassSteps: [0, 8],
  kickSteps: [0, 8],
  snareSteps: [],
  hatSteps: [4, 12],
  arpSteps: [0, 6, 10],
  lead: [null, null, 7, null, null, 10, null, 12, null, null, 7, null, 3, null, null, null],
  bassWave: 'sine',
  arpWave: 'triangle',
  leadWave: 'triangle',
  padWave: 'sawtooth',
  cutoff: 1900,
};

// Sectors 1-3: rain-slick neon streets, bright synthwave.
const NEON_THEME: MusicTheme = {
  id: 'NEON',
  bpm: 106,
  roots: [36, 32, 29, 34],
  chords: [
    [60, 63, 67, 72],
    [56, 60, 63, 68],
    [53, 56, 60, 65],
    [58, 62, 65, 70],
  ],
  bassSteps: [0, 2, 4, 6, 8, 10, 12, 14],
  kickSteps: [0, 4, 8, 12],
  snareSteps: [4, 12],
  hatSteps: [2, 6, 10, 14],
  arpSteps: [0, 2, 4, 6, 8, 10, 12, 14],
  lead: [12, null, 7, null, 10, null, 15, 12, null, 7, null, 3, null, 7, null, 10],
  bassWave: 'sawtooth',
  arpWave: 'square',
  leadWave: 'sawtooth',
  padWave: 'sawtooth',
  cutoff: 2600,
};

// Sectors 4-7: sealed arcology levels, dark techno with metal clanks.
const ARC_THEME: MusicTheme = {
  id: 'ARC',
  bpm: 118,
  roots: [38, 34, 31, 33],
  chords: [
    [62, 65, 69, 74],
    [58, 62, 65, 70],
    [55, 58, 62, 67],
    [57, 61, 64, 69],
  ],
  bassSteps: [0, 2, 3, 6, 8, 10, 11, 14],
  kickSteps: [0, 4, 8, 12],
  snareSteps: [4, 12],
  hatSteps: [0, 2, 4, 6, 8, 10, 12, 14],
  arpSteps: [0, 3, 6, 8, 11, 14],
  lead: [0, null, 3, null, 7, 3, null, 0, null, -2, null, 3, null, 7, null, 10],
  bassWave: 'square',
  arpWave: 'triangle',
  leadWave: 'sawtooth',
  padWave: 'sawtooth',
  cutoff: 2200,
};

// Sectors 8+ and Endless: industrial core, relentless and heavy.
const CORE_THEME: MusicTheme = {
  id: 'CORE',
  bpm: 132,
  bpmBoss: 156,
  roots: [40, 36, 33, 35],
  chords: [
    [64, 67, 71, 76],
    [60, 64, 67, 72],
    [57, 60, 64, 69],
    [59, 63, 66, 71],
  ],
  bassSteps: [0, 2, 4, 6, 8, 10, 12, 14],
  kickSteps: [0, 2, 4, 6, 8, 10, 12, 14],
  snareSteps: [4, 12],
  hatSteps: [1, 3, 5, 7, 9, 11, 13, 15],
  arpSteps: [0, 1, 4, 6, 8, 9, 12, 14],
  lead: [0, 0, 12, 0, null, 10, 7, null, 5, null, 3, null, 0, -1, null, 7],
  bassWave: 'sawtooth',
  arpWave: 'sawtooth',
  leadWave: 'square',
  padWave: 'sawtooth',
  cutoff: 3000,
};

// Every floor draws one of these tracks at random, so two runs through the same
// sector never sound alike. Each theme has its own tempo, scale, waves and groove.
const GLITCH_THEME: MusicTheme = {
  id: 'GLITCH',
  bpm: 124,
  roots: [41, 37, 34, 36],
  chords: [
    [65, 68, 72, 75],
    [61, 65, 68, 72],
    [56, 60, 63, 68],
    [58, 61, 65, 70],
  ],
  bassSteps: [0, 3, 4, 7, 8, 11, 12, 15],
  kickSteps: [0, 6, 8, 14],
  snareSteps: [4, 12],
  hatSteps: [1, 2, 5, 6, 9, 10, 13, 14],
  arpSteps: [0, 2, 3, 5, 8, 10, 11, 13],
  lead: [7, null, 12, null, 10, 7, null, 3, null, 5, null, 7, 12, null, null, null],
  bassWave: 'square',
  arpWave: 'square',
  leadWave: 'square',
  padWave: 'triangle',
  cutoff: 3400,
};

const LAMENT_THEME: MusicTheme = {
  id: 'LAMENT',
  bpm: 76,
  roots: [33, 31, 29, 31],
  chords: [
    [57, 60, 64, 69],
    [55, 58, 62, 67],
    [53, 57, 60, 65],
    [55, 59, 62, 67],
  ],
  bassSteps: [0, 10],
  kickSteps: [0, 8],
  snareSteps: [12],
  hatSteps: [4, 12],
  arpSteps: [0, 4, 8, 12],
  lead: [null, null, 5, null, 7, null, null, 12, null, null, 7, null, 3, null, null, null],
  bassWave: 'sine',
  arpWave: 'triangle',
  leadWave: 'triangle',
  padWave: 'sawtooth',
  cutoff: 1500,
};

const RUST_THEME: MusicTheme = {
  id: 'RUST',
  bpm: 100,
  roots: [35, 31, 28, 30],
  chords: [
    [59, 62, 66, 71],
    [55, 59, 62, 67],
    [52, 55, 59, 64],
    [54, 58, 61, 66],
  ],
  bassSteps: [0, 3, 6, 8, 11, 14],
  kickSteps: [0, 7, 10],
  snareSteps: [8],
  hatSteps: [2, 5, 9, 12, 15],
  arpSteps: [0, 3, 6, 9, 12, 15],
  lead: [0, null, null, 3, null, 7, null, null, 10, null, 7, null, 3, null, 0, null],
  bassWave: 'sawtooth',
  arpWave: 'triangle',
  leadWave: 'sawtooth',
  padWave: 'square',
  cutoff: 1800,
};

const VANTA_THEME: MusicTheme = {
  id: 'VANTA',
  bpm: 142,
  bpmBoss: 168,
  roots: [32, 32, 35, 30],
  chords: [
    [56, 59, 63, 68],
    [54, 57, 61, 66],
    [51, 55, 58, 63],
    [53, 56, 60, 65],
  ],
  bassSteps: [0, 2, 5, 6, 8, 10, 13, 14],
  kickSteps: [0, 3, 8, 11],
  snareSteps: [4, 12],
  hatSteps: [1, 3, 5, 7, 9, 11, 13, 15],
  arpSteps: [0, 3, 6, 8, 11, 14],
  lead: [12, null, 10, null, 7, null, 5, 7, null, 12, null, 15, null, 12, null, null],
  bassWave: 'square',
  arpWave: 'sawtooth',
  leadWave: 'square',
  padWave: 'sawtooth',
  cutoff: 3200,
};

const ZENITH_THEME: MusicTheme = {
  id: 'ZENITH',
  bpm: 112,
  roots: [38, 43, 40, 36],
  chords: [
    [62, 66, 69, 74],
    [67, 71, 74, 79],
    [64, 67, 71, 76],
    [60, 64, 67, 72],
  ],
  bassSteps: [0, 2, 4, 6, 8, 10, 12, 14],
  kickSteps: [0, 4, 8, 12],
  snareSteps: [4, 12],
  hatSteps: [2, 6, 10, 14],
  arpSteps: [0, 2, 4, 6, 8, 10, 12, 14],
  lead: [12, null, 14, null, 16, null, 19, null, 16, null, 14, 12, null, 7, null, null],
  bassWave: 'sawtooth',
  arpWave: 'triangle',
  leadWave: 'sawtooth',
  padWave: 'sawtooth',
  cutoff: 4200,
};

const MIRAGE_THEME: MusicTheme = {
  id: 'MIRAGE',
  bpm: 96,
  roots: [36, 33, 31, 34],
  chords: [
    [60, 63, 67, 70],
    [57, 60, 64, 67],
    [55, 58, 62, 65],
    [58, 61, 65, 68],
  ],
  bassSteps: [0, 3, 6, 8, 11, 14],
  kickSteps: [0, 6, 10],
  snareSteps: [4, 12],
  hatSteps: [1, 4, 7, 10, 13],
  arpSteps: [0, 3, 6, 9, 12, 15],
  lead: [0, null, 1, null, 5, null, 3, null, 0, null, -2, null, 1, null, null, null],
  bassWave: 'triangle',
  arpWave: 'triangle',
  leadWave: 'sine',
  padWave: 'sawtooth',
  cutoff: 2400,
};

const STATIC_THEME: MusicTheme = {
  id: 'STATIC',
  bpm: 128,
  roots: [40, 39, 36, 38],
  chords: [
    [64, 67, 70, 75],
    [63, 66, 70, 75],
    [60, 63, 67, 72],
    [62, 65, 69, 74],
  ],
  bassSteps: [0, 1, 4, 6, 8, 9, 12, 14],
  kickSteps: [0, 4, 8, 12],
  snareSteps: [4, 12],
  hatSteps: [0, 2, 4, 6, 8, 10, 12, 14],
  arpSteps: [0, 1, 2, 4, 5, 8, 9, 12, 13],
  lead: [7, 7, null, 10, null, 7, 3, null, null, 12, null, 10, 7, null, null, null],
  bassWave: 'square',
  arpWave: 'square',
  leadWave: 'square',
  padWave: 'sawtooth',
  cutoff: 3600,
};

const ORACLE_THEME: MusicTheme = {
  id: 'ORACLE',
  bpm: 82,
  roots: [29, 29, 34, 31],
  chords: [
    [53, 57, 60, 65],
    [53, 56, 60, 65],
    [58, 62, 65, 70],
    [55, 58, 62, 67],
  ],
  bassSteps: [0, 8],
  kickSteps: [0],
  snareSteps: [],
  hatSteps: [6, 14],
  arpSteps: [0, 4, 8, 12],
  lead: [null, null, 7, null, null, 12, null, null, 7, null, 5, null, null, 3, null, null],
  bassWave: 'sine',
  arpWave: 'triangle',
  leadWave: 'triangle',
  padWave: 'sawtooth',
  cutoff: 1300,
};

const HOLLOW_THEME: MusicTheme = {
  id: 'HOLLOW',
  bpm: 150,
  bpmBoss: 176,
  roots: [31, 34, 31, 29],
  chords: [
    [55, 58, 62, 67],
    [58, 62, 65, 70],
    [55, 59, 62, 67],
    [53, 56, 60, 65],
  ],
  bassSteps: [0, 2, 3, 4, 6, 8, 10, 11, 12, 14],
  kickSteps: [0, 2, 4, 6, 8, 10, 12, 14],
  snareSteps: [4, 12],
  hatSteps: [1, 3, 5, 7, 9, 11, 13, 15],
  arpSteps: [0, 2, 4, 6, 8, 10, 12, 14],
  lead: [0, null, 3, 0, null, 5, null, 7, 3, null, 0, null, -2, null, 0, null],
  bassWave: 'sawtooth',
  arpWave: 'sawtooth',
  leadWave: 'sawtooth',
  padWave: 'square',
  cutoff: 3000,
};

const DRIFT_THEME: MusicTheme = {
  id: 'DRIFT',
  bpm: 90,
  roots: [36, 41, 38, 43],
  chords: [
    [60, 64, 67, 71],
    [65, 69, 72, 76],
    [62, 65, 69, 74],
    [67, 71, 74, 78],
  ],
  bassSteps: [0, 4, 8, 12],
  kickSteps: [0, 8],
  snareSteps: [4, 12],
  hatSteps: [2, 5, 6, 10, 13, 14],
  arpSteps: [0, 3, 6, 9, 12, 15],
  lead: [4, null, 7, null, 11, null, 7, null, 4, null, 2, null, 0, null, null, null],
  bassWave: 'triangle',
  arpWave: 'sine',
  leadWave: 'triangle',
  padWave: 'sawtooth',
  cutoff: 2600,
};

// --- Second wave: darker, louder, built for the epic cyberpunk drop. ---

/** Relentless industrial chase: distorted bass, marching kick, screaming hook. */
const OVERDRIVE_THEME: MusicTheme = {
  id: 'OVERDRIVE',
  bpm: 150,
  bpmBoss: 168,
  swing: 0.1,
  roots: [33, 33, 28, 31],
  chords: [
    [57, 60, 64, 69],
    [57, 61, 64, 69],
    [52, 55, 59, 64],
    [55, 59, 62, 67],
  ],
  bassSteps: [0, 1, 2, 3, 4, 6, 7, 8, 9, 10, 11, 12, 14, 15],
  kickSteps: [0, 2, 4, 6, 8, 10, 12, 14],
  snareSteps: [4, 12],
  hatSteps: [1, 3, 5, 7, 9, 11, 13, 15],
  arpSteps: [0, 2, 4, 6, 8, 10, 12, 14],
  lead: [0, null, 0, null, 3, null, 7, null, 8, null, 7, null, 3, null, 0, null],
  counter: [null, null, 12, null, 10, null, null, null, 7, null, null, null, 5, null, null, null],
  bassWave: 'sawtooth',
  arpWave: 'square',
  leadWave: 'sawtooth',
  padWave: 'sawtooth',
  cutoff: 3400,
};

/** Half-time trap epic: cavernous sub, huge brass, slow and menacing. */
const NIGHTSHADE_THEME: MusicTheme = {
  id: 'NIGHTSHADE',
  bpm: 88,
  bpmBoss: 100,
  bpmCombat: 92,
  swing: 0.18,
  roots: [29, 25, 27, 24],
  chords: [
    [53, 56, 60, 65],
    [49, 52, 56, 61],
    [51, 55, 58, 63],
    [48, 51, 55, 60],
  ],
  bassSteps: [0, 7, 10],
  kickSteps: [0, 10],
  snareSteps: [12],
  hatSteps: [2, 6, 10, 14],
  arpSteps: [0, 5, 8, 13],
  lead: [0, null, null, null, 5, null, null, null, 7, null, null, null, 3, null, null, null],
  counter: [null, 12, null, null, null, 10, null, null, null, 8, null, null, null, 5, null, null],
  bassWave: 'sawtooth',
  arpWave: 'triangle',
  leadWave: 'sawtooth',
  padWave: 'sine',
  cutoff: 1600,
};

/** Darksynth wall of sound: 16th-note bass, rolling hats, relentless arps. */
const BLACKWALL_THEME: MusicTheme = {
  id: 'BLACKWALL',
  bpm: 172,
  bpmBoss: 192,
  swing: 0.06,
  roots: [36, 35, 32, 34],
  chords: [
    [60, 63, 67, 72],
    [59, 63, 66, 71],
    [56, 59, 63, 68],
    [58, 61, 65, 70],
  ],
  bassSteps: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15],
  kickSteps: [0, 4, 8, 12],
  snareSteps: [4, 12],
  hatSteps: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15],
  arpSteps: [0, 1, 2, 4, 5, 6, 8, 9, 10, 12, 13, 14],
  lead: [12, null, 10, null, 8, null, 7, null, 12, null, 15, null, 12, null, 10, null],
  counter: [null, 7, null, null, 10, null, null, 12, null, null, 7, null, null, 5, null, null],
  bassWave: 'sawtooth',
  arpWave: 'sawtooth',
  leadWave: 'square',
  padWave: 'sawtooth',
  cutoff: 4200,
};

/** Pool a floor's track is drawn from at random. */
export const FLOOR_THEMES: MusicTheme[] = [
  NEON_THEME,
  ARC_THEME,
  CORE_THEME,
  GLITCH_THEME,
  LAMENT_THEME,
  RUST_THEME,
  VANTA_THEME,
  ZENITH_THEME,
  MIRAGE_THEME,
  STATIC_THEME,
  ORACLE_THEME,
  HOLLOW_THEME,
  DRIFT_THEME,
  OVERDRIVE_THEME,
  NIGHTSHADE_THEME,
  BLACKWALL_THEME,
];

class SoundEngine {
  private ctx: AudioContext | null = null;
  private muted = false;
  private musicMuted = false;
  private sfxVolume = 0.85;
  private musicVolume = 0.7;
  private noiseBuffer: AudioBuffer | null = null;

  // Audio buses
  private sfxMaster: GainNode | null = null;
  private musicMaster: GainNode | null = null;
  private musicFilter: BiquadFilterNode | null = null;
  private musicTimer: number | null = null;
  private musicMode: MusicMode = 'MENU';
  private chronoMuffled = false;
  private stepIndex = 0;
  private nextNoteTime = 0;
  private convolver: ConvolverNode | null = null;
  private wetGain: GainNode | null = null;
  private currentSector = 1;
  private isEndless = false;
  private floorTheme: MusicTheme | null = null;
  private floorThemeId = '';

  public setSector(sector: number, isEndless: boolean) {
    this.currentSector = sector;
    this.isEndless = isEndless;
  }

  /**
   * Picks this floor's track. The seed is rolled once when the floor is built and
   * saved with it, so a reload keeps playing the same track.
   */
  public setFloorMusic(seed: number) {
    const idx = Math.abs(Math.floor(seed)) % FLOOR_THEMES.length;
    const next = FLOOR_THEMES[idx];
    if (next.id === this.floorThemeId) return;
    this.floorThemeId = next.id;
    this.floorTheme = next;
    this.stepIndex = 0;
  }

  public getFloorThemeName(): string {
    return this.floorThemeId;
  }

  public setRoomAcoustics(sector: number, roomType: string, isEndless: boolean) {
    this.setSector(sector, isEndless);
    const ctx = this.ctx;
    if (!ctx || !this.wetGain) return;

    let wet = 0.2;
    if (sector <= 3) {
      wet = 0.07; // Outdoor street open air
    } else if (roomType === 'VAULT' || roomType === 'BOSS') {
      wet = 0.38; // Large secure chamber / boss arena
    } else if (roomType === 'IMPLANT_LAB' || roomType === 'SHOP') {
      wet = 0.24; // Clinical tiled room
    } else {
      wet = 0.19; // Standard dungeon room
    }
    this.wetGain.gain.setTargetAtTime(wet, ctx.currentTime, 0.1);
  }

  private ensureContext(): AudioContext | null {
    if (this.muted && this.musicMuted) return null;
    try {
      if (!this.ctx && typeof window !== 'undefined') {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (AudioCtx) {
          this.ctx = new AudioCtx();
        }
      }
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      if (this.ctx && !this.noiseBuffer) {
        const sr = this.ctx.sampleRate;
        const buf = this.ctx.createBuffer(1, Math.floor(sr * 0.5), sr);
        const data = buf.getChannelData(0);
        for (let i = 0; i < data.length; i++) {
          data[i] = Math.random() * 2 - 1;
        }
        this.noiseBuffer = buf;
      }
      if (this.ctx && !this.sfxMaster) {
        this.sfxMaster = this.ctx.createGain();
        this.sfxMaster.gain.value = this.muted ? 0 : this.sfxVolume;

        this.convolver = this.ctx.createConvolver();
        const sr = this.ctx.sampleRate;
        const revLen = Math.floor(sr * 1.3);
        const revBuf = this.ctx.createBuffer(2, revLen, sr);
        const left = revBuf.getChannelData(0);
        const right = revBuf.getChannelData(1);
        for (let i = 0; i < revLen; i++) {
          const decay = Math.exp(-i / (sr * 0.3));
          left[i] = (Math.random() * 2 - 1) * decay;
          right[i] = (Math.random() * 2 - 1) * decay;
        }
        this.convolver.buffer = revBuf;

        this.wetGain = this.ctx.createGain();
        this.wetGain.gain.value = 0.2;

        const dryGain = this.ctx.createGain();
        dryGain.gain.value = 0.88;

        this.sfxMaster.connect(dryGain);
        dryGain.connect(this.ctx.destination);

        this.sfxMaster.connect(this.convolver);
        this.convolver.connect(this.wetGain);
        this.wetGain.connect(this.ctx.destination);
      }
      if (this.ctx && (!this.musicMaster || !this.musicFilter)) {
        this.musicFilter = this.ctx.createBiquadFilter();
        this.musicFilter.type = 'lowpass';
        this.musicFilter.frequency.value = this.chronoMuffled ? 480 : 4800;
        this.musicFilter.Q.value = 1.4;

        this.musicMaster = this.ctx.createGain();
        const baseGain = this.musicMode === 'MENU' ? 0.16 : 0.25;
        this.musicMaster.gain.value =
          this.muted || this.musicMuted ? 0 : baseGain * this.musicVolume;

        this.musicFilter.connect(this.musicMaster);
        this.musicMaster.connect(this.ctx.destination);
      }
    } catch {
      return null;
    }
    return this.ctx;
  }

  private get sfxOut(): AudioNode | null {
    return this.sfxMaster ?? this.ctx?.destination ?? null;
  }

  private listenerX = 480;
  private listenerY = 280;

  public setListener(x: number, y: number) {
    this.listenerX = x;
    this.listenerY = y;
  }

  private createSpatialNode(sourceX?: number, sourceY?: number): { node: AudioNode; volMult: number } {
    const ctx = this.ctx;
    if (!ctx || !this.sfxOut) {
      return { node: (this.sfxOut ?? (ctx?.destination as any)), volMult: 1 };
    }
    if (sourceX === undefined) {
      return { node: this.sfxOut, volMult: 1 };
    }

    const dx = sourceX - this.listenerX;
    const dy = (sourceY !== undefined ? sourceY : this.listenerY) - this.listenerY;
    const dist = Math.hypot(dx, dy);

    // Pan: -1 (far left in headphones) to +1 (far right). Normal scale across ~520px
    const pan = Math.max(-0.95, Math.min(0.95, dx / 520));
    // Distance attenuation: stays audible, but clearly quieter far away.
    const volMult = Math.max(0.22, 1 - Math.min(1, dist / 1100) * 0.72);

    // Far sounds lose their top end, so a shot across the hall feels distant
    // instead of just quiet.
    const muffle = ctx.createBiquadFilter();
    muffle.type = 'lowpass';
    muffle.frequency.setValueAtTime(Math.max(900, 16000 - dist * 14), ctx.currentTime);
    muffle.Q.setValueAtTime(0.4, ctx.currentTime);

    if (typeof ctx.createStereoPanner === 'function') {
      const panner = ctx.createStereoPanner();
      panner.pan.setValueAtTime(pan, ctx.currentTime);
      muffle.connect(panner);
      panner.connect(this.sfxOut);
      return { node: muffle, volMult };
    }

    muffle.connect(this.sfxOut);
    return { node: muffle, volMult };
  }

  public unlockAndStartMusic(mode?: MusicMode) {
    if (mode) this.musicMode = mode;
    const ctx = this.ensureContext();
    if (!ctx) return;
    if (this.musicTimer === null && typeof window !== 'undefined') {
      this.nextNoteTime = ctx.currentTime + 0.05;
      this.musicTimer = window.setInterval(() => this.tickMusicScheduler(), 45);
    }
    this.syncMusicGainAndFilter();
  }

  public setMusicMode(mode: MusicMode) {
    if (this.musicMode === mode) return;
    this.musicMode = mode;
    this.syncMusicGainAndFilter();
  }

  public setChronoMuffle(active: boolean) {
    if (this.chronoMuffled === active) return;
    this.chronoMuffled = active;
    this.syncMusicGainAndFilter();
  }

  private syncMusicGainAndFilter() {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    if (this.sfxMaster) {
      this.sfxMaster.gain.cancelScheduledValues(now);
      this.sfxMaster.gain.setTargetAtTime(this.muted ? 0 : this.sfxVolume, now, 0.04);
    }
    if (!this.musicMaster || !this.musicFilter) return;
    const baseGain = this.musicMode === 'MENU' ? 0.16 : 0.25;
    const targetGain = this.muted || this.musicMuted ? 0 : baseGain * this.musicVolume;
    this.musicMaster.gain.cancelScheduledValues(now);
    this.musicMaster.gain.setTargetAtTime(targetGain, now, 0.06);

    const targetFreq = this.chronoMuffled
      ? 460
      : this.musicMode === 'BOSS'
      ? 5600
      : this.musicMode === 'COMBAT'
      ? 4200
      : 2200;
    this.musicFilter.frequency.cancelScheduledValues(now);
    this.musicFilter.frequency.setTargetAtTime(targetFreq, now, 0.08);
  }

  public setVolumes(sfxVol: number, musicVol: number) {
    this.sfxVolume = Math.max(0, Math.min(1, sfxVol));
    this.musicVolume = Math.max(0, Math.min(1, musicVol));
    this.syncMusicGainAndFilter();
  }

  public setMuted(m: boolean) {
    this.muted = m;
    this.syncMusicGainAndFilter();
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setMusicMuted(m: boolean) {
    this.musicMuted = m;
    if (!m) {
      this.unlockAndStartMusic();
    }
    this.syncMusicGainAndFilter();
  }

  public isMusicMuted(): boolean {
    return this.musicMuted;
  }

  private midiToFreq(midi: number): number {
    return 440 * Math.pow(2, (midi - 69) / 12);
  }

  private getMusicTheme(): MusicTheme {
    if (this.musicMode === 'MENU') return MENU_THEME;
    if (this.floorTheme) return this.floorTheme;
    if (this.currentSector <= 3) return NEON_THEME;
    if (this.currentSector >= 8 || this.isEndless) return CORE_THEME;
    return ARC_THEME;
  }

  private tone(
    type: OscillatorType,
    freq: number,
    time: number,
    dur: number,
    amp: number,
    cutoff?: number,
    detune = 0,
    attack = 0.008
  ) {
    const ctx = this.ctx;
    if (!ctx) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(20, freq), time);
    if (detune !== 0) osc.detune.setValueAtTime(detune, time);

    let tail: AudioNode = osc;
    if (cutoff !== undefined) {
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(cutoff, time);
      filter.Q.value = 1.1;
      osc.connect(filter);
      tail = filter;
    }

    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.linearRampToValueAtTime(Math.max(0.0002, amp), time + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + dur);
    tail.connect(gain);
    gain.connect(this.musicFilter ?? ctx.destination);
    osc.start(time);
    osc.stop(time + dur + 0.02);
  }

  private kick(time: number, amp: number, startFreq = 132) {
    const ctx = this.ctx;
    if (!ctx) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(startFreq, time);
    osc.frequency.exponentialRampToValueAtTime(36, time + 0.12);
    gain.gain.setValueAtTime(amp, time);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.15);
    osc.connect(gain);
    gain.connect(this.musicFilter ?? ctx.destination);
    osc.start(time);
    osc.stop(time + 0.16);
  }

  private noiseHit(
    time: number,
    dur: number,
    amp: number,
    filterType: BiquadFilterType,
    freq: number,
    q = 1
  ) {
    const ctx = this.ctx;
    if (!ctx || !this.noiseBuffer) return;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.setValueAtTime(freq, time);
    filter.Q.value = q;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(amp, time);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + dur);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.musicFilter ?? ctx.destination);
    src.start(time);
    src.stop(time + dur + 0.01);
  }

  private tickMusicScheduler() {
    if (!this.ctx || !this.musicFilter || this.ctx.state !== 'running') return;
    if (this.muted || this.musicMuted) {
      this.nextNoteTime = this.ctx.currentTime + 0.05;
      return;
    }

    const theme = this.getMusicTheme();
    const bpm =
      this.musicMode === 'BOSS'
        ? theme.bpmBoss ?? theme.bpm * 1.14
        : this.musicMode === 'COMBAT'
        ? theme.bpmCombat ?? theme.bpm * 1.06
        : theme.bpm;
    const effectiveBpm = this.chronoMuffled ? bpm * 0.78 : bpm;
    const stepDur = 60 / effectiveBpm / 4; // 16th note

    while (this.nextNoteTime < this.ctx.currentTime + 0.14) {
      this.scheduleMusicStep(this.stepIndex, this.nextNoteTime, stepDur);
      this.nextNoteTime += stepDur;
      this.stepIndex = (this.stepIndex + 1) % 128;
    }
  }

  private scheduleMusicStep(step: number, time: number, stepDur: number) {
    const ctx = this.ctx;
    if (!ctx || !this.musicFilter) return;
    const mode = this.musicMode;
    const theme = this.getMusicTheme();
    const boss = mode === 'BOSS';
    const combat = mode === 'COMBAT' || boss;
    const sparse = mode === 'MENU' || mode === 'EXPLORE';
    // 8 bars, 16 steps each: the arrangement breathes instead of looping 4 bars.
    const loopStep = step % 128;
    const bar = Math.floor(loopStep / 16) % 8;
    const pos = loopStep % 16;
    const section = bar % 4;
    const finalBar = bar === 7;
    // Boss rooms get a half-time break before the drop hits again.
    const breakdown = boss && bar === 4;
    const root = theme.roots[section % theme.roots.length];
    const chord = theme.chords[section % theme.chords.length];
    // Human groove: off-beat 16ths land slightly late, never on the grid.
    const swing = sparse ? 0.07 : theme.swing ?? 0.13;
    const t = time + (pos % 2 === 1 ? stepDur * swing : 0);

    // 0. Sub drone anchors every other bar: the whole room breathes with it.
    if (pos === 0 && (bar % 2 === 0 || boss) && mode !== 'MENU') {
      const droneDur = stepDur * (bar % 2 === 0 ? 31.5 : 15.5);
      this.tone('sine', this.midiToFreq(root - 12), t, droneDur, boss ? 0.2 : combat ? 0.15 : 0.08, 220, 0, 0.4);
      if (combat) {
        this.tone('triangle', this.midiToFreq(root - 24), t, droneDur, boss ? 0.18 : 0.11, 140, 0, 0.45);
      }
    }

    // 1. Driving synth bass with a sub layer, doubled for the wall of sound.
    const bassSteps = sparse ? theme.bassSteps.filter((s) => s % 4 === 0) : theme.bassSteps;
    if (bassSteps.includes(pos) && !(breakdown && pos % 4 !== 0)) {
      const octJump = theme.id === 'CORE' && pos % 4 === 2 ? 12 : 0;
      const note = root + octJump + (pos === 14 ? 12 : 0);
      const amp = boss ? 0.27 : combat ? 0.21 : sparse ? 0.13 : 0.17;
      const cutoff = boss ? 1250 : combat ? 900 : theme.cutoff * 0.35;
      this.tone(theme.bassWave, this.midiToFreq(note), t, stepDur * 1.55, amp, cutoff, 0, 0.01);
      if (combat) {
        this.tone('sine', this.midiToFreq(note - 12), t, stepDur * 1.7, amp * 0.5, 320, 0, 0.012);
        this.tone('sawtooth', this.midiToFreq(note), t, stepDur * 1.2, amp * 0.35, cutoff, 7, 0.006);
        // Offbeat ghost bass: the signature cyberpunk bounce.
        this.tone(theme.bassWave, this.midiToFreq(note + 12), t + stepDur * 2, stepDur * 0.8, amp * 0.35, cutoff * 1.4, 0, 0.004);
      }
    }

    // 2. Kick, snare, hats, claps and industrial clanks.
    if (theme.kickSteps.includes(pos) && mode !== 'MENU' && !(breakdown && pos % 8 !== 0)) {
      const amp = boss ? 0.36 : combat ? 0.27 : 0.14;
      this.kick(t, amp, boss ? 155 : 134);
      if (boss && (pos === 6 || pos === 14)) this.kick(t, amp * 0.5, 108);
    }
    // Double-kick pickup into the next phrase.
    if (combat && finalBar && (pos === 13 || pos === 15)) {
      this.kick(t, boss ? 0.2 : 0.14, 120);
    }

    if (theme.snareSteps.includes(pos) && combat) {
      this.noiseHit(t, 0.13, boss ? 0.16 : 0.11, 'bandpass', 1750, 1.1);
      this.tone('triangle', this.midiToFreq(chord[1]), t, 0.1, 0.05, 2400, 0, 0.002);
      if (boss) this.noiseHit(t, 0.09, 0.08, 'highpass', 3300, 0.8);
    }
    // Marching roll that swells toward the end of every second bar.
    if (combat && bar % 2 === 1 && pos >= 12) {
      const swell = 0.5 + (pos - 12) * 0.18;
      this.noiseHit(t, 0.05, (boss ? 0.09 : 0.06) * swell, 'bandpass', 2100, 1.4);
    }
    if (boss && (pos === 4 || pos === 12)) {
      this.noiseHit(t, 0.1, 0.1, 'bandpass', 1300, 2.2);
    }

    if (theme.hatSteps.includes(pos) || (boss && bar % 2 === 1 && pos % 2 === 1)) {
      const open = pos % 8 === 7;
      const amp = boss ? 0.075 : combat ? 0.05 : 0.022;
      this.noiseHit(t, open ? 0.1 : 0.035, amp, 'highpass', 7200, 0.7);
    }
    // 16th tick shaker keeps the high end alive under the hook.
    if (combat && pos % 4 === 2) {
      this.noiseHit(t, 0.02, boss ? 0.035 : 0.024, 'highpass', 9200, 0.6);
    }

    if (combat && theme.id !== 'NEON' && pos % 8 === 5) {
      this.noiseHit(t, 0.16, boss ? 0.055 : 0.045, 'bandpass', 2400, 6);
    }

    // 3. Cyber arpeggiator, 16th notes in boss rooms.
    const arpSteps = sparse ? theme.arpSteps.filter((s) => s % 4 === 0) : theme.arpSteps;
    if (arpSteps.includes(pos) || (boss && pos % 2 === 0)) {
      const noteIdx = (bar * 3 + pos) % chord.length;
      const octave = boss && pos >= 8 ? 12 : 0;
      const freq = this.midiToFreq(chord[noteIdx] + octave);
      const amp = boss ? 0.1 : combat ? 0.078 : sparse ? 0.05 : 0.062;
      this.tone(theme.arpWave, freq, t, stepDur * 1.35, amp, 3000 + (boss ? 1600 : 0), 0, 0.006);
      if (combat) {
        this.tone('sine', freq * 2, t + stepDur * 2, stepDur * 1.1, amp * 0.3, 5200, 0, 0.004);
      }
    }

    // 4. Lead line: the "epic" hook, widened by a harmony and an echo.
    const leadNote = theme.lead[pos];
    if (leadNote !== null && (boss || mode === 'COMBAT' || (mode === 'MENU' && pos % 8 === 0))) {
      const freq = this.midiToFreq(chord[0] + leadNote + (boss ? 12 : 0));
      const amp = boss ? 0.09 : mode === 'MENU' ? 0.045 : 0.066;
      this.tone(theme.leadWave, freq, t, stepDur * 2.6, amp, 3800, 0, 0.02);
      // Perfect-fifth harmony makes the hook sound twice as wide.
      this.tone('triangle', freq * 1.4983, t + stepDur * 0.5, stepDur * 2.2, amp * 0.32, 4600, 0, 0.03);
      if (boss) {
        this.tone('sawtooth', freq * 2, t, stepDur * 1.9, amp * 0.38, 5600, 0, 0.03);
        this.tone(theme.leadWave, freq, t + stepDur * 3, stepDur * 1.6, amp * 0.28, 2600, 0, 0.02);
      }
    }

    // 4b. Counter-melody answers the hook in the middle of the phrase.
    const counter = theme.counter;
    if (counter && (boss || mode === 'COMBAT')) {
      const n = counter[pos];
      if (n !== null && n !== undefined) {
        this.tone('square', this.midiToFreq(chord[2] + n + 12), t + stepDur * 0.25, stepDur * 1.1, 0.045, 3400, 0, 0.01);
      }
    }

    // 5. Wide detuned pad at the top of each phrase.
    if ((pos === 0 && (bar % 2 === 0 || boss)) || (boss && pos === 8)) {
      const dur = stepDur * (boss && pos === 8 ? 7.5 : 15.5);
      const padAmp = boss ? 0.04 : mode === 'MENU' ? 0.028 : 0.032;
      chord.forEach((note, i) => {
        this.tone(theme.padWave, this.midiToFreq(note), t, dur, padAmp, theme.cutoff, i % 2 === 0 ? 7 : -7, 0.35);
      });
      this.tone('sine', this.midiToFreq(root), t, dur, padAmp * 0.8, 400, 0, 0.4);
    }

    // 6. Boss brass stabs over the break.
    if (boss && (pos === 0 || pos === 10) && !breakdown) {
      chord.forEach((note) => {
        this.tone('sawtooth', this.midiToFreq(note + 12), t, stepDur * 2.2, 0.05, 4600, 0, 0.004);
      });
    }

    // 7. Breakdown riser, loop riser and the impact that opens the loop.
    if (breakdown && pos >= 8) {
      const progress = (pos - 8) / 8;
      this.noiseHit(t, stepDur * 1.2, 0.03 + progress * 0.07, 'bandpass', 700 + progress * 3200, 0.9);
    }
    if (finalBar && pos >= 12) {
      const progress = (pos - 12) / 4;
      this.noiseHit(t, stepDur * 1.6, 0.02 + progress * 0.06, 'highpass', 500 + progress * 3600, 0.8);
    }
    if (bar === 0 && pos === 0) {
      const impact = boss ? 0.2 : 0.12;
      this.tone('sine', this.midiToFreq(28), t, 0.9, impact, 300, 0, 0.02);
      this.noiseHit(t, 0.5, impact * 0.5, 'lowpass', 420, 0.7);
    }

    if (combat && section === 3 && pos === 15) {
      this.noiseHit(t, stepDur * 4, boss ? 0.09 : 0.06, 'bandpass', 900, 0.8);
    }
  }

  public playShot(weapon: WeaponId, slowed = false, sourceX?: number, sourceY?: number) {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;

    const now = ctx.currentTime;
    const pitchScale = slowed ? 0.72 : 1.0;
    const spatial = this.createSpatialNode(sourceX, sourceY);

    if (weapon === 'PLASMA_RIFLE') {
      const osc = ctx.createOscillator();
      const oscGain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(880 * pitchScale, now);
      osc.frequency.exponentialRampToValueAtTime(140 * pitchScale, now + 0.11);
      oscGain.gain.setValueAtTime(0.18 * spatial.volMult, now);
      oscGain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
      osc.connect(oscGain);
      oscGain.connect(spatial.node);
      osc.start(now);
      osc.stop(now + 0.12);
      return;
    }

    if (weapon === 'RAILGUN') {
      const osc = ctx.createOscillator();
      const oscGain = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(1350 * pitchScale, now);
      osc.frequency.exponentialRampToValueAtTime(42 * pitchScale, now + 0.28);
      oscGain.gain.setValueAtTime(0.35 * spatial.volMult, now);
      oscGain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
      osc.connect(oscGain);
      oscGain.connect(spatial.node);
      osc.start(now);
      osc.stop(now + 0.31);

      const noise = ctx.createBufferSource();
      noise.buffer = this.noiseBuffer;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(2900 * pitchScale, now);
      filter.Q.value = 3.0;
      const nGain = ctx.createGain();
      nGain.gain.setValueAtTime(0.3 * spatial.volMult, now);
      nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
      noise.connect(filter);
      filter.connect(nGain);
      nGain.connect(spatial.node);
      noise.start(now);
      noise.stop(now + 0.22);
      return;
    }

    if (weapon === 'BURST_RIFLE') {
      const osc = ctx.createOscillator();
      const oscGain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(390 * pitchScale, now);
      osc.frequency.exponentialRampToValueAtTime(85 * pitchScale, now + 0.065);
      oscGain.gain.setValueAtTime(0.16 * spatial.volMult, now);
      oscGain.gain.exponentialRampToValueAtTime(0.001, now + 0.065);
      osc.connect(oscGain);
      oscGain.connect(spatial.node);
      osc.start(now);
      osc.stop(now + 0.07);
      return;
    }

    const osc = ctx.createOscillator();
    const oscGain = ctx.createGain();
    osc.type = weapon === 'SHOTGUN' ? 'sawtooth' : 'triangle';

    const startFreq = (weapon === 'REVOLVER' ? 240 : weapon === 'SMG' ? 320 : 150) * pitchScale;
    const endFreq = 45 * pitchScale;
    const dur = weapon === 'SHOTGUN' ? 0.16 : weapon === 'REVOLVER' ? 0.12 : 0.075;

    osc.frequency.setValueAtTime(startFreq, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + dur);

    oscGain.gain.setValueAtTime((weapon === 'SMG' ? 0.14 : 0.22) * spatial.volMult, now);
    oscGain.gain.exponentialRampToValueAtTime(0.001, now + dur);

    osc.connect(oscGain);
    oscGain.connect(spatial.node);
    osc.start(now);
    osc.stop(now + dur);

    const noise = ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime((weapon === 'SHOTGUN' ? 950 : 1600) * pitchScale, now);
    filter.Q.value = 1.2;

    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime((weapon === 'SHOTGUN' ? 0.24 : 0.14) * spatial.volMult, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + dur * 0.9);

    noise.connect(filter);
    filter.connect(nGain);
    nGain.connect(spatial.node);
    noise.start(now);
    noise.stop(now + dur);
  }

  public playEnemyShot(slowed = false, sourceX?: number, sourceY?: number) {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const p = slowed ? 0.52 : 1.0;
    const spatial = this.createSpatialNode(sourceX, sourceY);
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(280 * p, now);
    osc.frequency.exponentialRampToValueAtTime(75 * p, now + 0.08);
    g.gain.setValueAtTime(0.065 * spatial.volMult, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
    osc.connect(g);
    g.connect(spatial.node);
    osc.start(now);
    osc.stop(now + 0.085);
  }

  public playHit(shielded = false, sourceX?: number, sourceY?: number) {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const p = this.chronoMuffled ? 0.72 : 1.0;
    const spatial = this.createSpatialNode(sourceX, sourceY);
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    if (shielded) {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(1250 * p, now);
      osc.frequency.exponentialRampToValueAtTime(640 * p, now + 0.07);
      g.gain.setValueAtTime(0.12 * spatial.volMult, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
      osc.connect(g);
      g.connect(spatial.node);
      osc.start(now);
      osc.stop(now + 0.08);
    } else {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(160 * p, now);
      osc.frequency.exponentialRampToValueAtTime(55 * p, now + 0.06);
      g.gain.setValueAtTime(0.11 * spatial.volMult, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
      osc.connect(g);
      g.connect(spatial.node);
      osc.start(now);
      osc.stop(now + 0.065);
    }
  }

  public playDash() {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;
    const p = this.chronoMuffled ? 0.72 : 1.0;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.setValueAtTime(600 * p, now);
    filter.frequency.exponentialRampToValueAtTime(2400 * p, now + 0.14);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.14, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    src.connect(filter);
    filter.connect(g);
    g.connect((this.sfxOut ?? ctx.destination));
    src.start(now);
    src.stop(now + 0.15);
  }

  public playChronoToggle(activating: boolean) {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const p = this.chronoMuffled ? 0.72 : 1.0;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sawtooth';
    if (activating) {
      osc.frequency.setValueAtTime(420 * p, now);
      osc.frequency.exponentialRampToValueAtTime(58 * p, now + 0.28);
    } else {
      osc.frequency.setValueAtTime(68 * p, now);
      osc.frequency.exponentialRampToValueAtTime(360 * p, now + 0.18);
    }
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(900 * p, now);
    g.gain.setValueAtTime(0.18, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
    osc.connect(filter);
    filter.connect(g);
    g.connect((this.sfxOut ?? ctx.destination));
    osc.start(now);
    osc.stop(now + 0.31);
  }

  /** Neon blade / hammer / scythe / whip swing: one voice per kill style. */
  public playMelee(style: MeleeKillStyle, slowed = false, sourceX?: number, sourceY?: number) {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;
    const p = slowed ? 0.7 : 1.0;
    const spatial = this.createSpatialNode(sourceX, sourceY);

    if (style === 'CRUSH') {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(150 * p, now);
      osc.frequency.exponentialRampToValueAtTime(30 * p, now + 0.22);
      g.gain.setValueAtTime(0.3 * spatial.volMult, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
      osc.connect(g);
      g.connect(spatial.node);
      osc.start(now);
      osc.stop(now + 0.27);
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(380 * p, now);
      const ng = ctx.createGain();
      ng.gain.setValueAtTime(0.26 * spatial.volMult, now);
      ng.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
      src.connect(filter);
      filter.connect(ng);
      ng.connect(spatial.node);
      src.start(now);
      src.stop(now + 0.32);
      return;
    }

    if (style === 'CHAIN') {
      [1200, 1650, 2200].forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'square';
        osc.frequency.setValueAtTime(freq * p, now + i * 0.03);
        g.gain.setValueAtTime(0.07 * spatial.volMult, now + i * 0.03);
        g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.03 + 0.1);
        osc.connect(g);
        g.connect(spatial.node);
        osc.start(now + i * 0.03);
        osc.stop(now + i * 0.03 + 0.11);
      });
      return;
    }

    // CUT / HARVEST: a bright metallic whoosh with an airy tail.
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = style === 'HARVEST' ? 'triangle' : 'sawtooth';
    osc.frequency.setValueAtTime((style === 'HARVEST' ? 1500 : 1900) * p, now);
    osc.frequency.exponentialRampToValueAtTime((style === 'HARVEST' ? 320 : 420) * p, now + 0.13);
    g.gain.setValueAtTime(0.11 * spatial.volMult, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    osc.connect(g);
    g.connect(spatial.node);
    osc.start(now);
    osc.stop(now + 0.17);

    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.setValueAtTime(2600 * p, now);
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(0.16 * spatial.volMult, now);
    ng.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    src.connect(filter);
    filter.connect(ng);
    ng.connect(spatial.node);
    src.start(now);
    src.stop(now + 0.15);
  }

  public playQuickhack() {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const p = this.chronoMuffled ? 0.72 : 1.0;
    const notes = [660, 990, 1320];
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq * p, now + i * 0.035);
      g.gain.setValueAtTime(0.1, now + i * 0.035);
      g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.035 + 0.09);
      osc.connect(g);
      g.connect((this.sfxOut ?? ctx.destination));
      osc.start(now + i * 0.035);
      osc.stop(now + i * 0.035 + 0.1);
    });
  }

  public playExplosion(sourceX?: number, sourceY?: number) {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;
    const p = this.chronoMuffled ? 0.72 : 1.0;
    const spatial = this.createSpatialNode(sourceX, sourceY);
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(520 * p, now);
    filter.frequency.exponentialRampToValueAtTime(70 * p, now + 0.38);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.32 * spatial.volMult, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.4);
    src.connect(filter);
    filter.connect(g);
    g.connect(spatial.node);
    src.start(now);
    src.stop(now + 0.42);
  }

  public playPickup(major = false, sourceX?: number, sourceY?: number) {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const p = this.chronoMuffled ? 0.72 : 1.0;
    const spatial = this.createSpatialNode(sourceX, sourceY);
    const seq = major ? [523, 659, 784, 1046] : [587, 880];
    seq.forEach((f, idx) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f * p, now + idx * 0.055);
      g.gain.setValueAtTime(0.11 * spatial.volMult, now + idx * 0.055);
      g.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.055 + 0.12);
      osc.connect(g);
      g.connect(spatial.node);
      osc.start(now + idx * 0.055);
      osc.stop(now + idx * 0.055 + 0.13);
    });
  }

  /**
   * A dry terminal tick: a short filtered noise snap over a low body, in the
   * same family as the gun and door clicks. No cartoon pitch slide.
   */
  private uiTick(volume: number, snapHz: number, bodyHz: number, decay: number): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const out = this.sfxOut ?? ctx.destination;
    const now = ctx.currentTime;

    const length = Math.max(1, Math.floor(ctx.sampleRate * 0.045));
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) {
      // Fast decay noise: a mechanical snap, not a beep.
      data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / length, 6);
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    const band = ctx.createBiquadFilter();
    band.type = 'bandpass';
    band.frequency.setValueAtTime(snapHz, now);
    band.Q.setValueAtTime(1.4, now);
    const noiseGain = ctx.createGain();
    noiseGain.gain.setValueAtTime(volume, now);
    noiseGain.gain.exponentialRampToValueAtTime(0.0005, now + 0.05);
    noise.connect(band);
    band.connect(noiseGain);
    noiseGain.connect(out);
    noise.start(now);
    noise.stop(now + 0.05);

    const body = ctx.createOscillator();
    const bodyGain = ctx.createGain();
    body.type = 'sine';
    body.frequency.setValueAtTime(bodyHz, now);
    body.frequency.exponentialRampToValueAtTime(bodyHz * 0.62, now + decay);
    bodyGain.gain.setValueAtTime(volume * 0.7, now);
    bodyGain.gain.exponentialRampToValueAtTime(0.0005, now + decay);
    body.connect(bodyGain);
    bodyGain.connect(out);
    body.start(now);
    body.stop(now + decay + 0.01);
  }

  /** Menu move: a quiet, low tick, never panned. */
  public playUiFocus(): void {
    if (this.muted) return;
    this.uiTick(0.05, 2600, 140, 0.05);
  }

  /** Menu press: one heavier, dry mechanical click. */
  public playUiClick(): void {
    if (this.muted) return;
    this.uiTick(0.11, 1900, 108, 0.09);
  }

  /** Confirm: the same click with a short low tail, weightier than a hover. */
  public playUiSelect(): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    this.uiTick(0.1, 2200, 120, 0.1);
    const out = this.sfxOut ?? ctx.destination;
    const now = ctx.currentTime + 0.055;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(392, now);
    osc.frequency.exponentialRampToValueAtTime(294, now + 0.14);
    g.gain.setValueAtTime(0.05, now);
    g.gain.exponentialRampToValueAtTime(0.0005, now + 0.15);
    osc.connect(g);
    g.connect(out);
    osc.start(now);
    osc.stop(now + 0.16);
  }

  /** Back: a falling step, softer than a confirm. */
  public playUiBack(): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const out = this.sfxOut ?? ctx.destination;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(360, now);
    osc.frequency.exponentialRampToValueAtTime(200, now + 0.12);
    g.gain.setValueAtTime(0.07, now);
    g.gain.exponentialRampToValueAtTime(0.0005, now + 0.14);
    osc.connect(g);
    g.connect(out);
    osc.start(now);
    osc.stop(now + 0.15);
  }

  public playWolfHurt() {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(190, now);
    osc.frequency.exponentialRampToValueAtTime(62, now + 0.22);
    g.gain.setValueAtTime(0.22, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
    osc.connect(g);
    g.connect((this.sfxOut ?? ctx.destination));
    osc.start(now);
    osc.stop(now + 0.23);
  }

  public playDoorOpen(sourceX?: number, sourceY?: number) {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const spatial = this.createSpatialNode(sourceX, sourceY);
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(320, now);
    osc.frequency.exponentialRampToValueAtTime(640, now + 0.16);
    g.gain.setValueAtTime(0.1 * spatial.volMult, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    osc.connect(g);
    g.connect(spatial.node);
    osc.start(now);
    osc.stop(now + 0.19);
  }

  public playSafeCrack(progress: number) {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(320 + progress * 620, now);
    g.gain.setValueAtTime(0.05, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    osc.connect(g);
    g.connect((this.sfxOut ?? ctx.destination));
    osc.start(now);
    osc.stop(now + 0.1);
  }

  public playSafeOpen(sourceX?: number, sourceY?: number) {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const spatial = this.createSpatialNode(sourceX, sourceY);
    [392, 523, 659, 880].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + i * 0.06);
      g.gain.setValueAtTime(0.1 * spatial.volMult, now + i * 0.06);
      g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.06 + 0.16);
      osc.connect(g);
      g.connect(spatial.node);
      osc.start(now + i * 0.06);
      osc.stop(now + i * 0.06 + 0.17);
    });
  }

  public playLaserZap(sourceX?: number, sourceY?: number) {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;
    const spatial = this.createSpatialNode(sourceX, sourceY);
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(2400, now);
    filter.Q.value = 2.4;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.16 * spatial.volMult, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    src.connect(filter);
    filter.connect(g);
    g.connect(spatial.node);
    src.start(now);
    src.stop(now + 0.17);
  }

  public playMineBeep(sourceX?: number, sourceY?: number) {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const spatial = this.createSpatialNode(sourceX, sourceY);
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(1180, now);
    g.gain.setValueAtTime(0.06 * spatial.volMult, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
    osc.connect(g);
    g.connect(spatial.node);
    osc.start(now);
    osc.stop(now + 0.08);
  }

  public playHackWarning(sourceX?: number, sourceY?: number) {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const spatial = this.createSpatialNode(sourceX, sourceY);
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(760, now);
    osc.frequency.setValueAtTime(980, now + 0.06);
    g.gain.setValueAtTime(0.08 * spatial.volMult, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    osc.connect(g);
    g.connect(spatial.node);
    osc.start(now);
    osc.stop(now + 0.15);
  }

  public playHackedByEnemy(sourceX?: number, sourceY?: number) {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const spatial = this.createSpatialNode(sourceX, sourceY);
    [520, 310, 180].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(freq, now + i * 0.045);
      g.gain.setValueAtTime(0.11 * spatial.volMult, now + i * 0.045);
      g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.045 + 0.09);
      osc.connect(g);
      g.connect(spatial.node);
      osc.start(now + i * 0.045);
      osc.stop(now + i * 0.045 + 0.1);
    });
  }

  public playBossPhase(sourceX?: number, sourceY?: number) {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const spatial = this.createSpatialNode(sourceX, sourceY);
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(110, now);
    osc.frequency.exponentialRampToValueAtTime(340, now + 0.35);
    g.gain.setValueAtTime(0.2 * spatial.volMult, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.42);
    osc.connect(g);
    g.connect(spatial.node);
    osc.start(now);
    osc.stop(now + 0.44);
  }

  public playKeyPickup(sourceX?: number, sourceY?: number) {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const spatial = this.createSpatialNode(sourceX, sourceY);
    [740, 1110, 1480].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + i * 0.045);
      g.gain.setValueAtTime(0.11 * spatial.volMult, now + i * 0.045);
      g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.045 + 0.14);
      osc.connect(g);
      g.connect(spatial.node);
      osc.start(now + i * 0.045);
      osc.stop(now + i * 0.045 + 0.15);
    });
  }

  public playDoorUnlock(sourceX?: number, sourceY?: number) {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const spatial = this.createSpatialNode(sourceX, sourceY);
    [220, 440, 660].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(freq, now + i * 0.05);
      g.gain.setValueAtTime(0.085 * spatial.volMult, now + i * 0.05);
      g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.05 + 0.14);
      osc.connect(g);
      g.connect(spatial.node);
      osc.start(now + i * 0.05);
      osc.stop(now + i * 0.05 + 0.15);
    });
  }

  public playEnemyDash(sourceX?: number, sourceY?: number) {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const spatial = this.createSpatialNode(sourceX, sourceY);
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(420, now);
    osc.frequency.exponentialRampToValueAtTime(140, now + 0.11);
    g.gain.setValueAtTime(0.075 * spatial.volMult, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
    osc.connect(g);
    g.connect(spatial.node);
    osc.start(now);
    osc.stop(now + 0.13);
  }

  public playShockCharge(sourceX?: number, sourceY?: number) {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const spatial = this.createSpatialNode(sourceX, sourceY);
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(240, now);
    osc.frequency.exponentialRampToValueAtTime(880, now + 0.18);
    g.gain.setValueAtTime(0.08 * spatial.volMult, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
    osc.connect(g);
    g.connect(spatial.node);
    osc.start(now);
    osc.stop(now + 0.21);
  }

  public playMedicHeal(sourceX?: number, sourceY?: number) {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const spatial = this.createSpatialNode(sourceX, sourceY);
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(480, now);
    osc.frequency.exponentialRampToValueAtTime(760, now + 0.16);
    g.gain.setValueAtTime(0.08 * spatial.volMult, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.17);
    osc.connect(g);
    g.connect(spatial.node);
    osc.start(now);
    osc.stop(now + 0.18);
  }
}

export const sound = new SoundEngine();
