import { GARLAND_ON_MINUTES } from './config';
import type { SoundEventKind } from './types';

/**
 * Gentle procedural Web Audio synthesizer for Crumb & Cup.
 * - Routes all SFX & ambient layers through a shared masterGain for instant click-free muting.
 * - Initializes AudioContext lazily on first user interaction (zero browser autoplay warnings).
 */
export class CozyAudio {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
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
    if (this.ctx) {
      void this.ctx.close().catch(() => {
        // Ignore close errors during teardown
      });
      this.ctx = null;
      this.masterGain = null;
      this.noiseBuffer = null;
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
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {
        // Ignore until next user gesture
      });
    }
    return this.ctx;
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
    gain.connect(this.masterGain);

    osc.onended = () => {
      osc.disconnect();
      gain.disconnect();
    };

    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  private playSweptSteam(
    freqStart: number,
    freqEnd: number,
    duration: number,
    volume: number,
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
    gain.connect(this.masterGain);

    source.onended = () => {
      source.disconnect();
      filter.disconnect();
      gain.disconnect();
    };

    source.start(now);
    source.stop(now + duration + 0.03);
  }

  /**
   * Subtle time-of-day procedural garden ambiance (only triggers once AudioContext is running).
   * - Morning (07:00–11:30): occasional gentle pentatonic birdsong chirp
   * - Sunset (17:30+): soft distant twilight cricket shimmer
   */
  tickAmbient(dayTimeMinutes: number, dt: number): void {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
    this.ambientTimer -= dt;
    if (this.ambientTimer > 0) return;

    if (dayTimeMinutes < 11 * 60 + 30) {
      // Gentle morning birdsong two-note chirp
      const notes = [1046, 1175, 1318, 1568];
      const base = notes[Math.floor(Math.random() * notes.length)];
      this.playTone(base, base * 1.18, 0.08, 'sine', 0.022, 0);
      this.playTone(base * 1.12, base * 0.96, 0.09, 'sine', 0.018, 0.11);
      this.ambientTimer = 6.5 + Math.random() * 5.0;
    } else if (dayTimeMinutes >= GARLAND_ON_MINUTES) {
      // Subtle warm evening cricket trill
      this.playTone(3200, 3240, 0.05, 'sine', 0.01, 0);
      this.playTone(3200, 3240, 0.05, 'sine', 0.01, 0.08);
      this.ambientTimer = 5.5 + Math.random() * 4.5;
    } else {
      // Quiet midday gentle breeze
      this.playSweptSteam(520, 420, 0.55, 0.008);
      this.ambientTimer = 9.0 + Math.random() * 5.0;
    }
  }

  play(kind: SoundEventKind): void {
    if (this.muted) return;

    switch (kind) {
      case 'pickup':
        this.playTone(this.jitter(390), this.jitter(540), 0.11, 'sine', 0.085);
        break;
      case 'drop':
        this.playTone(this.jitter(300), this.jitter(210), 0.1, 'triangle', 0.08);
        break;
      case 'action':
        this.playTone(this.jitter(440), this.jitter(520), 0.12, 'triangle', 0.07);
        break;
      case 'snap_tick':
        // Ultra-subtle tactile tick when Smart Highlight snaps onto a new station
        this.playTone(this.jitter(620), 540, 0.035, 'sine', 0.02);
        break;
      case 'water':
      case 'wash':
        this.playTone(520, 680, 0.09, 'sine', 0.07, 0);
        this.playTone(620, 790, 0.11, 'sine', 0.06, 0.07);
        break;
      case 'chime':
        this.playTone(660, 660, 0.16, 'sine', 0.065, 0);
        this.playTone(880, 880, 0.22, 'sine', 0.055, 0.07);
        break;
      case 'sign_flip':
        this.playTone(280, 420, 0.09, 'triangle', 0.08, 0);
        this.playTone(420, 350, 0.1, 'triangle', 0.06, 0.06);
        break;
      case 'grind':
        // Rhythmic burr chatter + coffee bean rattle
        this.playTone(this.jitter(145), 115, 0.09, 'sawtooth', 0.032, 0);
        this.playTone(this.jitter(160), 125, 0.09, 'sawtooth', 0.032, 0.1);
        this.playTone(this.jitter(150), 120, 0.1, 'sawtooth', 0.028, 0.2);
        this.playSweptSteam(950, 720, 0.28, 0.024);
        break;
      case 'brew':
        // Warm espresso pump hum + soft ceramic-drip plinks
        this.playTone(185, 220, 0.32, 'sine', 0.045, 0);
        this.playSweptSteam(1300, 1550, 0.38, 0.035);
        this.playTone(760, 820, 0.05, 'sine', 0.03, 0.22);
        this.playTone(810, 870, 0.05, 'sine', 0.025, 0.34);
        break;
      case 'froth':
        // Rising microfoam steam wand swoosh (1800Hz -> 3200Hz)
        this.playSweptSteam(1800, 3200, 0.5, 0.048);
        break;
      case 'dough_pat':
        // Soft flour-dusted dough thump
        this.playTone(this.jitter(125), 68, 0.12, 'sine', 0.095, 0);
        this.playSweptSteam(750, 520, 0.1, 0.022);
        break;
      case 'oven_bell':
        this.playTone(1046, 1042, 0.42, 'sine', 0.095, 0);
        this.playTone(2092, 2085, 0.26, 'sine', 0.04, 0.01);
        break;
      case 'serve':
        this.playTone(420, 640, 0.1, 'sine', 0.08, 0);
        this.playTone(640, 820, 0.12, 'sine', 0.07, 0.05);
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
        this.playTone(260, 175, 0.12, 'triangle', 0.065, 0);
        this.playSweptSteam(680, 420, 0.14, 0.025);
        break;
      case 'dog_bark':
        this.playTone(340, 560, 0.09, 'triangle', 0.075, 0);
        this.playTone(380, 620, 0.095, 'triangle', 0.065, 0.12);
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
    }
  }
}
