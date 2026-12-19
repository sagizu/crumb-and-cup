import { GARLAND_ON_MINUTES } from './config';
import type { PlayerId, SoundEventKind } from './types';

/**
 * Gentle procedural Web Audio synthesizer for Crumb & Cup.
 * - Routes all SFX & ambient layers through a gentle compressor + shared masterGain for click-free muting.
 * - Supports Player-Anchored Split-Screen Stereo (-0.35 P1 / +0.35 P2) so co-op feels clear and cozy.
 * - Live progress-coupled rising steam pitch & window-facing garden acoustics.
 * - Initializes AudioContext lazily on first user interaction (zero browser autoplay warnings).
 */
export class CozyAudio {
  private ctx: AudioContext | null = null;
  private mixBus: AudioNode | null = null;
  private masterGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private steamSource: AudioBufferSourceNode | null = null;
  private steamFilter: BiquadFilterNode | null = null;
  private steamGain: GainNode | null = null;
  private muted = false;
  private ambientTimer = 4.5;

  setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.cancelScheduledValues(this.ctx.currentTime);
      this.masterGain.gain.setTargetAtTime(
        muted ? 0.0001 : 0.9,
        this.ctx.currentTime,
        0.025,
      );
    }
  }

  dispose(): void {
    this.stopSteamLoop();
    if (this.ctx) {
      void this.ctx.close().catch(() => {
        // Ignore close errors during teardown
      });
      this.ctx = null;
      this.mixBus = null;
      this.masterGain = null;
      this.noiseBuffer = null;
    }
  }

  private stopSteamLoop(): void {
    if (this.steamSource) {
      try {
        this.steamSource.stop();
      } catch {
        // Ignore already-stopped source
      }
      this.steamSource.disconnect();
      this.steamSource = null;
    }
    if (this.steamFilter) {
      this.steamFilter.disconnect();
      this.steamFilter = null;
    }
    if (this.steamGain) {
      this.steamGain.disconnect();
      this.steamGain = null;
    }
  }

  private ensureContext(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.setValueAtTime(this.muted ? 0.0001 : 0.9, this.ctx.currentTime);
      this.masterGain.connect(this.ctx.destination);

      // Gentle dynamics compressor keeps overlapping 2-player café SFX warm and non-chaotic
      if (typeof this.ctx.createDynamicsCompressor === 'function') {
        const comp = this.ctx.createDynamicsCompressor();
        comp.threshold.setValueAtTime(-16, this.ctx.currentTime);
        comp.ratio.setValueAtTime(3.2, this.ctx.currentTime);
        comp.connect(this.masterGain);
        this.mixBus = comp;
      } else {
        this.mixBus = this.masterGain;
      }
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {
        // Ignore until next user gesture
      });
    }
    return this.ctx;
  }

  private connectWithPan(
    ctx: AudioContext,
    node: AudioNode,
    pan: number,
  ): StereoPannerNode | null {
    const dest = this.mixBus ?? this.masterGain;
    if (!dest) return null;
    if (pan !== 0 && typeof ctx.createStereoPanner === 'function') {
      const panner = ctx.createStereoPanner();
      panner.pan.setValueAtTime(Math.max(-1, Math.min(1, pan)), ctx.currentTime);
      node.connect(panner);
      panner.connect(dest);
      return panner;
    }
    node.connect(dest);
    return null;
  }

  private ensureNoiseBuffer(ctx: AudioContext): AudioBuffer {
    if (this.noiseBuffer && this.noiseBuffer.sampleRate === ctx.sampleRate) {
      return this.noiseBuffer;
    }
    const length = Math.floor(ctx.sampleRate * 0.6);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) {
      data[i] = Math.random() * 2 - 1;
    }
    this.noiseBuffer = buffer;
    return buffer;
  }

  private jitter(base: number): number {
    return base * (0.96 + Math.random() * 0.08);
  }

  private playTone(
    freqStart: number,
    freqEnd: number,
    duration: number,
    type: OscillatorType,
    volume: number,
    delay = 0,
    pan = 0,
  ): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;

    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, now);
    osc.frequency.exponentialRampToValueAtTime(
      Math.max(40, freqEnd),
      now + duration,
    );

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.014);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    const panner = this.connectWithPan(ctx, gain, pan);

    osc.onended = () => {
      osc.disconnect();
      gain.disconnect();
      panner?.disconnect();
    };

    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  private playSweptSteam(
    freqStart: number,
    freqEnd: number,
    duration: number,
    volume: number,
    pan = 0,
  ): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;

    const now = ctx.currentTime;
    const source = ctx.createBufferSource();
    source.buffer = this.ensureNoiseBuffer(ctx);
    source.loop = true;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(freqStart, now);
    filter.frequency.exponentialRampToValueAtTime(freqEnd, now + duration);
    filter.Q.setValueAtTime(1.5, now);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.05);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    source.connect(filter);
    filter.connect(gain);
    const panner = this.connectWithPan(ctx, gain, pan);

    source.onended = () => {
      source.disconnect();
      filter.disconnect();
      gain.disconnect();
      panner?.disconnect();
    };

    source.start(now);
    source.stop(now + duration + 0.03);
  }

  /**
   * Live continuous progress-coupled milk steam hiss: pitch rises smoothly as milk warms (1150Hz -> 2650Hz)
   * so players literally HEAR silky microfoam peaking in First-Person POV!
   */
  tickLiveSteam(isSteaming: boolean, progress: number): void {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') {
      if (this.steamGain && this.ctx) {
        this.steamGain.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.04);
      }
      return;
    }

    const now = this.ctx.currentTime;
    if (!isSteaming) {
      if (this.steamGain) {
        this.steamGain.gain.setTargetAtTime(0.0001, now, 0.06);
      }
      return;
    }

    if (!this.steamSource || !this.steamFilter || !this.steamGain) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.ensureNoiseBuffer(this.ctx);
      src.loop = true;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.Q.setValueAtTime(2.4, now);
      filter.frequency.setValueAtTime(1150, now);
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.0001, now);
      src.connect(filter);
      filter.connect(gain);
      const dest = this.mixBus ?? this.masterGain;
      if (dest) gain.connect(dest);
      src.start(now);
      this.steamSource = src;
      this.steamFilter = filter;
      this.steamGain = gain;
    }

    const clamped = Math.max(0, Math.min(1, progress));
    const targetFreq = 1150 + clamped * 1500; // Rising pitch as milk warms!
    this.steamFilter.frequency.setTargetAtTime(targetFreq, now, 0.06);
    this.steamGain.gain.setTargetAtTime(0.028, now, 0.06);
  }

  /**
   * Subtle time-of-day procedural garden ambiance with window-facing acoustics!
   * - Facing the sunlit Serving Window (`windowFactor -> 1`) opens up gentle garden birdsong & breeze.
   */
  tickAmbient(dayTimeMinutes: number, dt: number, windowFactor = 0.65): void {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
    this.ambientTimer -= dt;
    if (this.ambientTimer > 0) return;

    const acScale = 0.55 + Math.max(0, Math.min(1, windowFactor)) * 0.7;

    if (dayTimeMinutes < 11 * 60 + 30) {
      // Gentle morning birdsong two-note chirp
      const notes = [1046, 1175, 1318, 1568];
      const base = notes[Math.floor(Math.random() * notes.length)];
      this.playTone(base, base * 1.18, 0.08, 'sine', 0.022 * acScale, 0);
      this.playTone(base * 1.12, base * 0.96, 0.09, 'sine', 0.018 * acScale, 0.11);
      this.ambientTimer = 6.2 + Math.random() * 4.8;
    } else if (dayTimeMinutes >= GARLAND_ON_MINUTES) {
      // Subtle warm evening cricket trill
      this.playTone(3200, 3240, 0.05, 'sine', 0.01 * acScale, 0);
      this.playTone(3200, 3240, 0.05, 'sine', 0.01 * acScale, 0.08);
      this.ambientTimer = 5.5 + Math.random() * 4.5;
    } else {
      // Quiet midday gentle garden breeze
      this.playSweptSteam(520, 420, 0.55, 0.009 * acScale);
      this.ambientTimer = 8.5 + Math.random() * 4.5;
    }
  }

  play(kind: SoundEventKind, playerId?: PlayerId): void {
    if (this.muted) return;
    // Gentle Split-Screen Stereo anchoring (-0.35 left for P1, +0.35 right for P2)
    const pan = playerId === 1 ? -0.35 : playerId === 2 ? 0.35 : 0;

    switch (kind) {
      case 'pickup':
        this.playTone(this.jitter(390), this.jitter(540), 0.11, 'sine', 0.085, 0, pan);
        break;
      case 'drop':
        this.playTone(this.jitter(300), this.jitter(210), 0.1, 'triangle', 0.08, 0, pan);
        break;
      case 'action':
        this.playTone(this.jitter(440), this.jitter(520), 0.12, 'triangle', 0.07, 0, pan);
        break;
      case 'snap_tick':
        // Ultra-subtle tactile tick when Smart Highlight snaps onto a new station
        this.playTone(this.jitter(620), 540, 0.035, 'sine', 0.02, 0, pan);
        break;
      case 'water':
      case 'wash':
        this.playTone(520, 680, 0.09, 'sine', 0.07, 0, pan);
        this.playTone(620, 790, 0.11, 'sine', 0.06, 0.07, pan);
        break;
      case 'chime':
        this.playTone(660, 660, 0.16, 'sine', 0.065, 0, pan);
        this.playTone(880, 880, 0.22, 'sine', 0.055, 0.07, pan);
        break;
      case 'sign_flip':
        this.playTone(280, 420, 0.09, 'triangle', 0.08, 0, pan);
        this.playTone(420, 350, 0.1, 'triangle', 0.06, 0.06, pan);
        break;
      case 'grind':
        // Rhythmic burr chatter + coffee bean rattle
        this.playTone(this.jitter(145), 115, 0.09, 'sawtooth', 0.032, 0, pan);
        this.playTone(this.jitter(160), 125, 0.09, 'sawtooth', 0.032, 0.1, pan);
        this.playTone(this.jitter(150), 120, 0.1, 'sawtooth', 0.028, 0.2, pan);
        this.playSweptSteam(950, 720, 0.28, 0.024, pan);
        break;
      case 'brew':
        // Crisp metallic portafilter twist-lock clack + warm espresso pump hum + ceramic-drip plinks!
        this.playTone(this.jitter(860), 420, 0.04, 'triangle', 0.075, 0, pan);
        this.playTone(this.jitter(1240), 740, 0.045, 'square', 0.03, 0.045, pan);
        this.playTone(185, 220, 0.34, 'sine', 0.045, 0.08, pan);
        this.playSweptSteam(1300, 1550, 0.38, 0.035, pan);
        this.playTone(760, 820, 0.05, 'sine', 0.03, 0.26, pan);
        this.playTone(810, 870, 0.05, 'sine', 0.025, 0.38, pan);
        break;
      case 'froth':
        // Rising microfoam steam wand initial swoosh (live continuous steam follows in tickLiveSteam!)
        this.playSweptSteam(1500, 2600, 0.42, 0.042, pan);
        break;
      case 'dough_pat':
        // Tactile rhythmic wooden chop / flour-dusted dough thump!
        this.playTone(this.jitter(135), 72, 0.1, 'sine', 0.09, 0, pan);
        this.playTone(this.jitter(155), 82, 0.085, 'triangle', 0.065, 0.12, pan);
        this.playSweptSteam(750, 520, 0.1, 0.02, pan);
        break;
      case 'oven_bell':
        this.playTone(1046, 1042, 0.42, 'sine', 0.095, 0);
        this.playTone(2092, 2085, 0.26, 'sine', 0.04, 0.01);
        break;
      case 'serve':
        this.playTone(420, 640, 0.1, 'sine', 0.08, 0, pan);
        this.playTone(640, 820, 0.12, 'sine', 0.07, 0.05, pan);
        break;
      case 'combo':
        // Celebratory Crumb & Cup Pairing Combo chordal lift!
        this.playTone(523, 523, 0.18, 'sine', 0.075, 0);
        this.playTone(659, 659, 0.2, 'sine', 0.07, 0.06);
        this.playTone(784, 784, 0.22, 'sine', 0.075, 0.12);
        this.playTone(1046, 1046, 0.35, 'sine', 0.08, 0.18);
        break;
      case 'coins':
        this.playTone(987, 987, 0.11, 'sine', 0.065, 0.06);
        this.playTone(1318, 1318, 0.18, 'sine', 0.07, 0.14);
        break;
      case 'compost':
        this.playTone(260, 175, 0.12, 'triangle', 0.065, 0, pan);
        this.playSweptSteam(680, 420, 0.14, 0.025, pan);
        break;
      case 'dog_bark':
        this.playTone(340, 560, 0.09, 'triangle', 0.075, 0, pan);
        this.playTone(380, 620, 0.095, 'triangle', 0.065, 0.12, pan);
        break;
      case 'polite_bye':
        // Warm descending friendly goodbye chime
        this.playTone(659, 659, 0.14, 'sine', 0.045, 0);
        this.playTone(523, 523, 0.2, 'sine', 0.04, 0.1);
        break;
      case 'garlands_on':
        this.playTone(523, 523, 0.35, 'sine', 0.055, 0);
        this.playTone(659, 659, 0.38, 'sine', 0.05, 0.08);
        this.playTone(784, 784, 0.45, 'sine', 0.055, 0.16);
        break;
      case 'day_end':
        this.playTone(587, 587, 0.36, 'sine', 0.065, 0);
        this.playTone(440, 440, 0.55, 'sine', 0.06, 0.18);
        break;
      case 'purchase':
        this.playTone(587, 587, 0.14, 'triangle', 0.075, 0);
        this.playTone(740, 740, 0.16, 'triangle', 0.07, 0.07);
        this.playTone(880, 880, 0.24, 'sine', 0.08, 0.14);
        break;
      case 'place_decor':
        this.playTone(190, 120, 0.1, 'triangle', 0.085, 0);
        this.playTone(720, 840, 0.1, 'sine', 0.05, 0.05);
        break;
      case 'celebration':
        this.playTone(523, 523, 0.26, 'sine', 0.065, 0);
        this.playTone(659, 659, 0.28, 'sine', 0.06, 0.1);
        this.playTone(784, 784, 0.32, 'sine', 0.06, 0.2);
        this.playTone(1046, 1046, 0.45, 'sine', 0.065, 0.3);
        break;
      case 'syrup_pump':
        // Tactile glass syrup pump glug + sweet golden caramel drizzle sparkle
        this.playTone(this.jitter(290), 470, 0.075, 'triangle', 0.075, 0, pan);
        this.playTone(this.jitter(760), 1040, 0.12, 'sine', 0.06, 0.055, pan);
        this.playTone(1174, 1318, 0.14, 'sine', 0.05, 0.11, pan);
        break;
      case 'plant_wrap':
        // Soft kraft-paper crinkle + gentle terracotta pot set-down
        this.playSweptSteam(2200, 1400, 0.18, 0.032, pan);
        this.playTone(this.jitter(210), 145, 0.07, 'triangle', 0.065, 0.06, pan);
        this.playSweptSteam(1900, 1150, 0.16, 0.026, pan);
        break;
      case 'mist_spray':
        // Fine sparkling botanical water-mist spritz
        this.playSweptSteam(3400, 5200, 0.14, 0.038, pan);
        this.playSweptSteam(3200, 4800, 0.14, 0.03, pan);
        this.playTone(880, 1174, 0.16, 'sine', 0.05, 0.08, pan);
        break;
      case 'sweet_spot':
        // Crisp shimmering 3-note golden Artisan Perfect harmonic chime!
        this.playTone(784, 784, 0.16, 'sine', 0.08, 0, pan);
        this.playTone(987, 987, 0.2, 'sine', 0.075, 0.055, pan);
        this.playTone(1318, 1318, 0.34, 'sine', 0.085, 0.11, pan);
        this.playTone(1568, 1568, 0.24, 'triangle', 0.04, 0.13, pan);
        break;
    }
  }
}
