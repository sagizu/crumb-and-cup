import type { SoundEventKind } from './types';

/**
 * Gentle procedural Web Audio synthesizer for Crumb & Cup.
 * Initializes AudioContext lazily on first user interaction so browsers never log autoplay warnings.
 */
export class CozyAudio {
  private ctx: AudioContext | null = null;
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
    osc.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), now + duration);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    osc.stop(now + duration + 0.02);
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
        this.playTone(520, 680, 0.09, 'sine', 0.07, 0);
        this.playTone(620, 790, 0.11, 'sine', 0.06, 0.07);
        break;
      case 'chime':
        this.playTone(660, 660, 0.18, 'sine', 0.07, 0);
        this.playTone(880, 880, 0.24, 'sine', 0.06, 0.08);
        break;
      case 'sign_flip':
        this.playTone(280, 420, 0.09, 'triangle', 0.08, 0);
        this.playTone(420, 350, 0.1, 'triangle', 0.06, 0.06);
        break;
    }
  }
}
