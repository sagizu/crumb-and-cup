import type { SoundEventKind } from './types';

/**
 * Gentle procedural Web Audio synthesizer for Crumb & Cup.
 * Initializes AudioContext lazily on first user interaction so browsers never log autoplay warnings.
 */
export class CozyAudio {
  private ctx: AudioContext | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private muted = false;

  setMuted(muted: boolean): void {
    this.muted = muted;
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
    const length = Math.floor(ctx.sampleRate * 0.5);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) {
      data[i] = Math.random() * 2 - 1;
    }
    this.noiseBuffer = buffer;
    return buffer;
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
    if (!ctx) return;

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
    gain.gain.linearRampToValueAtTime(volume, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  private playSoftSteam(
    filterFreq: number,
    duration: number,
    volume: number,
  ): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const source = ctx.createBufferSource();
    source.buffer = this.ensureNoiseBuffer(ctx);
    source.loop = true;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(filterFreq, now);
    filter.Q.setValueAtTime(1.4, now);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.05);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    source.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);

    source.start(now);
    source.stop(now + duration + 0.03);
  }

  play(kind: SoundEventKind): void {
    if (this.muted) return;

    switch (kind) {
      case 'pickup':
        this.playTone(390, 540, 0.11, 'sine', 0.09);
        break;
      case 'drop':
        this.playTone(310, 220, 0.1, 'triangle', 0.08);
        break;
      case 'action':
        this.playTone(440, 520, 0.12, 'triangle', 0.07);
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
        // Soft wooden coffee burr pulse
        this.playTone(170, 140, 0.11, 'triangle', 0.06, 0);
        this.playTone(185, 150, 0.11, 'triangle', 0.06, 0.12);
        this.playTone(175, 145, 0.12, 'triangle', 0.05, 0.24);
        break;
      case 'brew':
        // Gentle espresso extraction hiss + warm low hum
        this.playSoftSteam(1450, 0.42, 0.045);
        this.playTone(210, 260, 0.22, 'sine', 0.04, 0.03);
        break;
      case 'froth':
        // Airy milk steaming swoosh
        this.playSoftSteam(2400, 0.45, 0.045);
        break;
      case 'oven_bell':
        // Warm bakery brass ding!
        this.playTone(1046, 1042, 0.42, 'sine', 0.095, 0);
        this.playTone(2092, 2085, 0.26, 'sine', 0.04, 0.01);
        break;
      case 'serve':
        // Happy soft serving pop
        this.playTone(420, 640, 0.1, 'sine', 0.08, 0);
        this.playTone(640, 820, 0.12, 'sine', 0.07, 0.05);
        break;
      case 'coins':
        // Pleasant warm double coin clink
        this.playTone(987, 987, 0.11, 'sine', 0.065, 0.06);
        this.playTone(1318, 1318, 0.18, 'sine', 0.07, 0.14);
        break;
      case 'dog_bark':
        // Cute, gentle, cheerful puppy double-yip!
        this.playTone(340, 560, 0.09, 'triangle', 0.075, 0);
        this.playTone(380, 620, 0.095, 'triangle', 0.065, 0.12);
        break;
      case 'garlands_on':
        // Warm magical acoustic triad shimmer when string lights click on at 17:30
        this.playTone(523, 523, 0.35, 'sine', 0.055, 0);
        this.playTone(659, 659, 0.38, 'sine', 0.05, 0.08);
        this.playTone(784, 784, 0.45, 'sine', 0.055, 0.16);
        break;
      case 'day_end':
        // Soft twilight closing bell
        this.playTone(587, 587, 0.36, 'sine', 0.065, 0);
        this.playTone(440, 440, 0.55, 'sine', 0.06, 0.18);
        break;
      case 'purchase':
        // Warm joyful upgrade chime
        this.playTone(587, 587, 0.14, 'triangle', 0.075, 0);
        this.playTone(740, 740, 0.16, 'triangle', 0.07, 0.07);
        this.playTone(880, 880, 0.24, 'sine', 0.08, 0.14);
        break;
      case 'place_decor':
        // Cozy wooden thump + gentle sparkle
        this.playTone(190, 120, 0.1, 'triangle', 0.085, 0);
        this.playTone(720, 840, 0.1, 'sine', 0.05, 0.05);
        break;
      case 'celebration':
        // Relaxed end-of-day warm arpeggio
        this.playTone(523, 523, 0.26, 'sine', 0.065, 0);
        this.playTone(659, 659, 0.28, 'sine', 0.06, 0.1);
        this.playTone(784, 784, 0.32, 'sine', 0.06, 0.2);
        this.playTone(1046, 1046, 0.45, 'sine', 0.065, 0.3);
        break;
    }
  }
}
