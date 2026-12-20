/**
 * Lightweight procedural Web Audio API foley engine.
 * Synthesizes tactile casino/arcade audio with zero external MP3 dependencies.
 */

class SoundEngine {
  private ctx: AudioContext | null = null;
  public muted = false;

  private ensureContext(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AC) return null;
      this.ctx = new AC();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private tone(
    freq: number,
    duration: number,
    type: OscillatorType = 'sine',
    volume = 0.08,
    endFreq?: number,
    delay = 0
  ) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
    }
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  click() {
    this.tone(520, 0.045, 'triangle', 0.045, 360);
  }

  chip() {
    this.tone(1850, 0.05, 'sine', 0.04, 1400);
    this.tone(2400, 0.04, 'triangle', 0.02, 2000, 0.015);
  }

  tick(pitchFactor = 1) {
    this.tone(680 * pitchFactor, 0.032, 'triangle', 0.04, 420 * pitchFactor);
  }

  pegHit(normDist = 0.5) {
    // subtle metallic marimba ping
    const base = 360 + normDist * 240;
    this.tone(base, 0.06, 'sine', 0.03, base * 0.92);
  }

  bucketLand(mult: number) {
    if (mult >= 10) {
      this.bigWin();
    } else if (mult >= 1.5) {
      this.tone(523.25, 0.14, 'triangle', 0.07);
      this.tone(659.25, 0.18, 'triangle', 0.07, undefined, 0.06);
      this.tone(783.99, 0.24, 'sine', 0.08, undefined, 0.12);
    } else if (mult >= 1) {
      this.tone(440, 0.11, 'sine', 0.05);
    } else {
      this.tone(210, 0.1, 'sine', 0.03, 165);
    }
  }

  gem(step = 1) {
    const scale = [523.25, 587.33, 659.25, 739.99, 880, 987.77, 1046.5, 1174.66];
    const freq = scale[Math.min(scale.length - 1, Math.max(0, step - 1))];
    this.tone(freq, 0.16, 'sine', 0.08);
    this.tone(freq * 1.5, 0.2, 'triangle', 0.04, undefined, 0.02);
  }

  card() {
    this.tone(320, 0.06, 'triangle', 0.04, 140);
  }

  coinFlip() {
    this.tone(1400, 0.07, 'sine', 0.05, 1800);
    this.tone(1900, 0.06, 'sine', 0.04, 1500, 0.07);
    this.tone(1600, 0.08, 'sine', 0.04, 2100, 0.14);
  }

  win() {
    this.tone(523.25, 0.12, 'triangle', 0.07);
    this.tone(659.25, 0.15, 'triangle', 0.07, undefined, 0.06);
    this.tone(783.99, 0.22, 'sine', 0.08, undefined, 0.12);
  }

  bigWin() {
    this.tone(523.25, 0.16, 'triangle', 0.08);
    this.tone(659.25, 0.16, 'triangle', 0.08, undefined, 0.07);
    this.tone(783.99, 0.2, 'triangle', 0.08, undefined, 0.14);
    this.tone(1046.5, 0.34, 'sine', 0.09, undefined, 0.22);
  }

  lose() {
    this.tone(240, 0.16, 'sawtooth', 0.04, 140);
    this.tone(175, 0.22, 'triangle', 0.05, 110, 0.06);
  }

  crash() {
    this.tone(190, 0.34, 'sawtooth', 0.08, 42);
    this.tone(120, 0.4, 'square', 0.04, 34, 0.02);
  }

  cashout() {
    this.tone(698.46, 0.1, 'sine', 0.07);
    this.tone(880, 0.14, 'sine', 0.08, undefined, 0.05);
    this.tone(1174.66, 0.24, 'triangle', 0.08, undefined, 0.1);
  }
}

export const sound = new SoundEngine();
