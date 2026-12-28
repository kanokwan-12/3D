/** Zero-dependency procedural Web Audio synthesizer for rain ambiance and engineering feedback. */
export class SoundEngine {
  private ctx: AudioContext | null = null;
  private muted = false;
  private rainGain: GainNode | null = null;
  private rainSource: AudioBufferSourceNode | null = null;
  private unlocked = false;

  public unlock() {
    if (this.unlocked) return;
    try {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      this.unlocked = true;
      this.startRainBed();
    } catch {
      // Audio unavailable
    }
  }

  public setMuted(muted: boolean) {
    this.muted = muted;
    if (this.rainGain && this.ctx) {
      this.rainGain.gain.setTargetAtTime(muted ? 0 : 0.03, this.ctx.currentTime, 0.15);
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  private startRainBed() {
    if (!this.ctx) return;
    const len = this.ctx.sampleRate * 2;
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.08 * white) / 1.08;
      data[i] = last * 2.2;
    }

    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 1150;
    filter.Q.value = 0.65;

    const gain = this.ctx.createGain();
    gain.gain.value = 0;

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);
    src.start();

    this.rainSource = src;
    this.rainGain = gain;
  }

  public setRainIntensity(intensity: number, active: boolean) {
    if (!this.ctx || !this.rainGain) return;
    const target = this.muted || !active ? 0 : Math.min(0.11, 0.01 + intensity * 0.085);
    this.rainGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.25);
  }

  private playTone(
    freq: number,
    endFreq: number,
    duration: number,
    type: OscillatorType,
    volume = 0.12,
  ) {
    if (this.muted || !this.ctx) return;
    try {
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = type;
      const jitter = 0.96 + Math.random() * 0.08;
      osc.frequency.setValueAtTime(freq * jitter, now);
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq * jitter), now + duration);

      gain.gain.setValueAtTime(volume, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + duration + 0.02);
    } catch {
      // Ignore transient audio scheduling issues
    }
  }

  public playBuild() {
    this.playTone(210, 320, 0.11, 'triangle', 0.12);
    window.setTimeout(() => this.playTone(390, 480, 0.09, 'sine', 0.09), 55);
  }

  public playError() {
    this.playTone(180, 120, 0.14, 'sawtooth', 0.07);
  }

  public playClearDebris() {
    this.playTone(440, 680, 0.1, 'sine', 0.11);
    window.setTimeout(() => this.playTone(660, 880, 0.12, 'triangle', 0.09), 70);
  }

  public playDemolish() {
    this.playTone(260, 95, 0.16, 'triangle', 0.11);
  }

  public playCarSafe() {
    this.playTone(523, 659, 0.08, 'sine', 0.045);
  }

  public playWarning() {
    this.playTone(320, 240, 0.18, 'triangle', 0.09);
  }

  public playWaveStart() {
    this.playTone(165, 220, 0.32, 'triangle', 0.11);
    window.setTimeout(() => this.playTone(247, 196, 0.38, 'sine', 0.08), 160);
  }

  public playVictory() {
    [523, 659, 784, 1046].forEach((f, idx) => {
      window.setTimeout(() => this.playTone(f, f * 1.02, 0.28, 'triangle', 0.12), idx * 110);
    });
  }

  public playGameOver() {
    [330, 277, 220, 165].forEach((f, idx) => {
      window.setTimeout(() => this.playTone(f, f * 0.94, 0.32, 'sawtooth', 0.08), idx * 140);
    });
  }

  public dispose() {
    try {
      this.rainSource?.stop();
      this.rainSource?.disconnect();
      this.rainGain?.disconnect();
      void this.ctx?.close();
    } catch {
      // Ignore cleanup errors
    }
    this.ctx = null;
    this.rainSource = null;
    this.rainGain = null;
  }
}
