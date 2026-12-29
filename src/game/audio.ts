// Procedural Web Audio synth for crisp, zero-404 feedback in both the Sanctuary Hub and Wild Hunt mini-game.

export class SoundEngine {
  private ctx: AudioContext | null = null;
  private muted = false;

  unlock() {
    if (this.muted) return;
    if (!this.ctx) {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AC) this.ctx = new AC();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  setMuted(mute: boolean) {
    this.muted = mute;
  }

  isMuted(): boolean {
    return this.muted;
  }

  private tone(
    freq: number,
    endFreq: number,
    duration: number,
    type: OscillatorType,
    volume: number,
    delay = 0
  ) {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
    const t = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (endFreq !== freq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), t + duration);
    }
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.linearRampToValueAtTime(volume, t + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + duration);
    osc.connect(gain).connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + duration + 0.02);
  }

  click() {
    this.unlock();
    this.tone(520, 680, 0.07, 'triangle', 0.06);
  }

  coin() {
    this.unlock();
    this.tone(660, 880, 0.12, 'sine', 0.07);
    this.tone(988, 1318, 0.18, 'triangle', 0.055, 0.05);
  }

  chirp() {
    this.unlock();
    this.tone(440, 740, 0.09, 'sine', 0.075);
    this.tone(620, 920, 0.11, 'sine', 0.055, 0.07);
  }

  build() {
    this.unlock();
    this.tone(180, 95, 0.14, 'triangle', 0.12);
    this.tone(440, 659, 0.18, 'sine', 0.07, 0.06);
    this.tone(659, 880, 0.24, 'triangle', 0.06, 0.13);
  }

  evolve() {
    this.unlock();
    [330, 440, 554, 659, 880].forEach((f, i) => {
      this.tone(f, f * 1.04, 0.34, 'triangle', 0.06, i * 0.07);
    });
  }

  planetSwitch() {
    this.unlock();
    this.tone(260, 520, 0.22, 'sine', 0.065);
    this.tone(520, 780, 0.28, 'triangle', 0.045, 0.08);
  }

  shoot() {
    this.unlock();
    this.tone(760, 210, 0.09, 'triangle', 0.085);
    this.tone(1120, 420, 0.06, 'sine', 0.04);
  }

  dash() {
    this.unlock();
    this.tone(220, 480, 0.12, 'sawtooth', 0.04);
    this.tone(480, 180, 0.14, 'triangle', 0.05, 0.04);
  }

  hit(combo = 1) {
    this.unlock();
    const pitchBoost = Math.min(combo, 12) * 35;
    this.tone(160, 70, 0.11, 'triangle', 0.12);
    this.tone(480 + pitchBoost, 680 + pitchBoost, 0.13, 'sine', 0.065, 0.02);
  }

  telegraph() {
    this.unlock();
    this.tone(210, 145, 0.18, 'sawtooth', 0.045);
  }

  playerHurt() {
    this.unlock();
    this.tone(190, 62, 0.22, 'sawtooth', 0.1);
  }

  victory() {
    this.unlock();
    [523, 659, 784, 1046].forEach((f, i) => {
      this.tone(f, f, 0.28, 'triangle', 0.08, i * 0.09);
    });
  }

  gameOver() {
    this.unlock();
    [392, 330, 261, 196].forEach((f, i) => {
      this.tone(f, f * 0.96, 0.26, 'triangle', 0.075, i * 0.11);
    });
  }
}
