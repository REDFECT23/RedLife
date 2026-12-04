import { MeleeKillStyle, MusicMode, WeaponId } from './types';

interface MusicTheme {
  id: string;
  bpm: number;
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

    // Pan: -1 (far left in headphones) to +1 (far right). Normal scale across ~460px
    const pan = Math.max(-0.95, Math.min(0.95, dx / 460));
    // Distance attenuation: drops smoothly down to 30% volume at 950px distance
    const volMult = Math.max(0.28, 1 - Math.min(1, dist / 950) * 0.65);

    if (typeof ctx.createStereoPanner === 'function') {
      const panner = ctx.createStereoPanner();
      panner.pan.setValueAtTime(pan, ctx.currentTime);
      panner.connect(this.sfxOut);
      return { node: panner, volMult };
    }

    return { node: this.sfxOut, volMult };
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
      this.musicMode === 'BOSS' ? theme.bpm * 1.12 : this.musicMode === 'COMBAT' ? theme.bpm * 1.05 : theme.bpm;
    const effectiveBpm = this.chronoMuffled ? bpm * 0.78 : bpm;
    const stepDur = 60 / effectiveBpm / 4; // 16th note

    while (this.nextNoteTime < this.ctx.currentTime + 0.14) {
      this.scheduleMusicStep(this.stepIndex, this.nextNoteTime, stepDur);
      this.nextNoteTime += stepDur;
      this.stepIndex = (this.stepIndex + 1) % 64;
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
    const bar = Math.floor(step / 16); // 0..3
    const pos = step % 16;
    const root = theme.roots[bar % theme.roots.length];
    const chord = theme.chords[bar % theme.chords.length];

    // 1. Driving synth bass with a sub layer under fire.
    const bassSteps = sparse ? theme.bassSteps.filter((s) => s % 4 === 0) : theme.bassSteps;
    if (bassSteps.includes(pos)) {
      const octJump = theme.id === 'CORE' && pos % 4 === 2 ? 12 : 0;
      const note = root + octJump + (pos === 14 ? 12 : 0);
      const amp = boss ? 0.26 : combat ? 0.21 : sparse ? 0.13 : 0.17;
      const cutoff = boss ? 1150 : combat ? 840 : theme.cutoff * 0.35;
      this.tone(theme.bassWave, this.midiToFreq(note), time, stepDur * 1.55, amp, cutoff, 0, 0.01);
      if (combat) {
        this.tone('sine', this.midiToFreq(note - 12), time, stepDur * 1.7, amp * 0.45, 320, 0, 0.012);
      }
    }

    // 2. Kick, snare, hats and industrial clanks.
    if (theme.kickSteps.includes(pos) && mode !== 'MENU') {
      const amp = boss ? 0.32 : combat ? 0.26 : 0.14;
      this.kick(time, amp, boss ? 150 : 132);
      if (boss && (pos === 6 || pos === 14)) this.kick(time, amp * 0.5, 108);
    }

    if (theme.snareSteps.includes(pos) && combat) {
      this.noiseHit(time, 0.12, boss ? 0.16 : 0.11, 'bandpass', 1750, 1.1);
      if (boss) this.noiseHit(time, 0.09, 0.08, 'highpass', 3300, 0.8);
    }

    if (theme.hatSteps.includes(pos)) {
      const open = pos % 8 === 7;
      const amp = boss ? 0.07 : combat ? 0.045 : 0.022;
      this.noiseHit(time, open ? 0.09 : 0.035, amp, 'highpass', 6800, 0.7);
    }

    if (combat && theme.id !== 'NEON' && pos % 8 === 3) {
      this.noiseHit(time, 0.16, boss ? 0.06 : 0.045, 'bandpass', 2400, 6);
    }

    // 3. Cyber arpeggiator.
    const arpSteps = sparse ? theme.arpSteps.filter((s) => s % 4 === 0) : theme.arpSteps;
    if (arpSteps.includes(pos)) {
      const noteIdx = (bar + pos) % chord.length;
      const octave = boss && pos >= 8 ? 12 : 0;
      const freq = this.midiToFreq(chord[noteIdx] + octave);
      const amp = boss ? 0.095 : combat ? 0.075 : sparse ? 0.05 : 0.062;
      this.tone(theme.arpWave, freq, time, stepDur * 1.35, amp, 2800 + (boss ? 1400 : 0), 0, 0.006);
    }

    // 4. Lead line: the "epic" hook that only opens up in combat and bosses.
    const leadNote = theme.lead[pos];
    if (leadNote !== null && (boss || mode === 'COMBAT' || (mode === 'MENU' && pos % 8 === 0))) {
      const freq = this.midiToFreq(chord[0] + leadNote + (boss ? 12 : 0));
      const amp = boss ? 0.085 : mode === 'MENU' ? 0.05 : 0.065;
      this.tone(theme.leadWave, freq, time, stepDur * 2.6, amp, 3600, 0, 0.02);
      if (boss) {
        this.tone('triangle', freq * 2, time, stepDur * 2.0, amp * 0.35, 5200, 0, 0.03);
      }
    }

    // 5. Wide detuned pad at the top of each bar.
    if (pos === 0 || (boss && pos === 8)) {
      const dur = stepDur * 15.5;
      const padAmp = boss ? 0.045 : mode === 'MENU' ? 0.03 : 0.034;
      chord.forEach((note, i) => {
        this.tone(theme.padWave, this.midiToFreq(note), time, dur, padAmp, theme.cutoff, i % 2 === 0 ? 6 : -7, 0.25);
      });
      this.tone('sine', this.midiToFreq(root), time, dur, padAmp * 0.6, 400, 0, 0.3);
    }

    // 6. Boss brass stabs and end-of-loop riser.
    if (boss && (pos === 0 || pos === 10)) {
      chord.forEach((note) => {
        this.tone('sawtooth', this.midiToFreq(note + 12), time, stepDur * 2.2, 0.05, 4200, 0, 0.005);
      });
    }

    if (combat && bar === 3 && pos === 14) {
      this.noiseHit(time, stepDur * 4, boss ? 0.09 : 0.06, 'bandpass', 900, 0.8);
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
