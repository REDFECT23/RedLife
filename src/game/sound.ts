import { MusicMode, WeaponId } from './types';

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

  public setSector(sector: number, isEndless: boolean) {
    this.currentSector = sector;
    this.isEndless = isEndless;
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

  private tickMusicScheduler() {
    if (!this.ctx || !this.musicFilter || this.ctx.state !== 'running') return;
    if (this.muted || this.musicMuted) {
      this.nextNoteTime = this.ctx.currentTime + 0.05;
      return;
    }

    const bpm =
      this.musicMode === 'BOSS'
        ? 138
        : this.musicMode === 'COMBAT'
        ? 124
        : this.musicMode === 'EXPLORE'
        ? 106
        : 94;
    const effectiveBpm = this.chronoMuffled ? bpm * 0.78 : bpm;
    const stepDur = 60 / effectiveBpm / 4; // 16th note

    while (this.nextNoteTime < this.ctx.currentTime + 0.14) {
      this.scheduleMusicStep(this.stepIndex, this.nextNoteTime, stepDur);
      this.nextNoteTime += stepDur;
      this.stepIndex = (this.stepIndex + 1) % 64;
    }
  }

  private scheduleMusicStep(step: number, time: number, stepDur: number) {
    if (!this.ctx || !this.musicFilter) return;
    const ctx = this.ctx;
    const bar = Math.floor(step / 16); // 0..3
    const pos = step % 16;

    // Sector-based adaptive musical progression & atmosphere
    let rootNotes = [38, 34, 31, 33]; // D2, Bb1, G1, A1 (D minor default dungeon)
    let arpChords = [
      [62, 65, 69, 74], // Dm
      [58, 62, 65, 70], // Bb
      [55, 58, 62, 67], // Gm
      [57, 61, 64, 69], // A
    ];

    if (this.currentSector <= 3) {
      // Outdoor Cyber Street: Bright Synthwave in C minor (C3, Ab2, Fm, G)
      rootNotes = [36, 32, 29, 34]; // C2, Ab1, F1, G1
      arpChords = [
        [60, 63, 67, 72], // Cm
        [56, 60, 63, 68], // Ab
        [53, 56, 60, 65], // Fm
        [58, 62, 65, 70], // G
      ];
    } else if (this.currentSector >= 8 || this.isEndless) {
      // Industrial Core / Endless Mode: Heavy E minor industrial
      rootNotes = [40, 36, 33, 35]; // E2, C2, A1, B1
      arpChords = [
        [64, 67, 71, 76], // Em
        [60, 64, 67, 72], // C
        [57, 60, 64, 69], // Am
        [59, 63, 66, 71], // B
      ];
    }

    const root = rootNotes[bar];
    const chord = arpChords[bar];

    // 1. Driving Synthwave Bassline
    const bassHit =
      this.musicMode === 'MENU' || this.musicMode === 'EXPLORE'
        ? pos % 4 === 0
        : pos % 2 === 0;
    if (bassHit) {
      const note = pos === 14 ? root + 12 : root;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      const filter = ctx.createBiquadFilter();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(this.midiToFreq(note), time);
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(
        this.musicMode === 'BOSS' ? 880 : this.musicMode === 'COMBAT' ? 660 : 380,
        time
      );
      filter.frequency.exponentialRampToValueAtTime(140, time + stepDur * 1.4);

      const amp = this.musicMode === 'MENU' ? 0.16 : 0.24;
      g.gain.setValueAtTime(0.001, time);
      g.gain.linearRampToValueAtTime(amp, time + 0.01);
      g.gain.exponentialRampToValueAtTime(0.001, time + stepDur * 1.6);

      osc.connect(filter);
      filter.connect(g);
      g.connect(this.musicFilter);
      osc.start(time);
      osc.stop(time + stepDur * 1.7);
    }

    // 2. Kick & Snare Drums during Explore/Combat/Boss
    if (this.musicMode !== 'MENU' && pos % 4 === 0) {
      const kick = ctx.createOscillator();
      const kg = ctx.createGain();
      kick.type = 'sine';
      kick.frequency.setValueAtTime(135, time);
      kick.frequency.exponentialRampToValueAtTime(38, time + 0.11);
      kg.gain.setValueAtTime(this.musicMode === 'EXPLORE' ? 0.18 : 0.34, time);
      kg.gain.exponentialRampToValueAtTime(0.001, time + 0.13);
      kick.connect(kg);
      kg.connect(this.musicFilter);
      kick.start(time);
      kick.stop(time + 0.14);
    }

    if ((this.musicMode === 'COMBAT' || this.musicMode === 'BOSS') && (pos === 4 || pos === 12)) {
      if (this.noiseBuffer) {
        const sn = ctx.createBufferSource();
        sn.buffer = this.noiseBuffer;
        const hp = ctx.createBiquadFilter();
        hp.type = 'bandpass';
        hp.frequency.setValueAtTime(1750, time);
        const sg = ctx.createGain();
        sg.gain.setValueAtTime(0.18, time);
        sg.gain.exponentialRampToValueAtTime(0.001, time + 0.12);
        sn.connect(hp);
        hp.connect(sg);
        sg.connect(this.musicFilter);
        sn.start(time);
        sn.stop(time + 0.13);
      }
    }

    // Crisp offbeat hi-hats in Combat / Boss
    if ((this.musicMode === 'COMBAT' || this.musicMode === 'BOSS') && pos % 2 === 1 && this.noiseBuffer) {
      const hh = ctx.createBufferSource();
      hh.buffer = this.noiseBuffer;
      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.setValueAtTime(6200, time);
      const hg = ctx.createGain();
      hg.gain.setValueAtTime(this.musicMode === 'BOSS' ? 0.08 : 0.055, time);
      hg.gain.exponentialRampToValueAtTime(0.001, time + 0.045);
      hh.connect(hp);
      hp.connect(hg);
      hg.connect(this.musicFilter);
      hh.start(time);
      hh.stop(time + 0.05);
    }

    // 3. Noir / Cyber Arpeggiator & Boss Lead
    const playArp =
      this.musicMode === 'BOSS'
        ? true
        : this.musicMode === 'COMBAT'
        ? pos % 2 === 0 || pos === 11
        : pos % 4 === 0 || pos === 10;

    if (playArp) {
      const noteIdx = (pos + bar) % chord.length;
      const freq = this.midiToFreq(chord[noteIdx] + (this.musicMode === 'BOSS' && pos >= 8 ? 12 : 0));
      const arp = ctx.createOscillator();
      const ag = ctx.createGain();
      arp.type = this.musicMode === 'BOSS' ? 'square' : 'triangle';
      arp.frequency.setValueAtTime(freq, time);
      const arpAmp =
        this.musicMode === 'BOSS' ? 0.11 : this.musicMode === 'COMBAT' ? 0.095 : 0.075;
      ag.gain.setValueAtTime(0.001, time);
      ag.gain.linearRampToValueAtTime(arpAmp, time + 0.008);
      ag.gain.exponentialRampToValueAtTime(0.001, time + stepDur * 1.45);
      arp.connect(ag);
      ag.connect(this.musicFilter);
      arp.start(time);
      arp.stop(time + stepDur * 1.5);
    }

    // 4. Deep atmospheric pad at start of each bar
    if (pos === 0) {
      const pad = ctx.createOscillator();
      const pg = ctx.createGain();
      pad.type = 'sawtooth';
      pad.frequency.setValueAtTime(this.midiToFreq(root + 12), time);
      pg.gain.setValueAtTime(0.001, time);
      pg.gain.linearRampToValueAtTime(0.06, time + 0.25);
      pg.gain.exponentialRampToValueAtTime(0.001, time + stepDur * 15);
      pad.connect(pg);
      pg.connect(this.musicFilter);
      pad.start(time);
      pad.stop(time + stepDur * 15.5);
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
