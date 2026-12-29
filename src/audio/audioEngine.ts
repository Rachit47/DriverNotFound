/**
 * 0 KB Web Audio DSP Foley Engine for DriverNotFound.
 * Zero MP3/WAV assets. Safe autoplay unlock on first user gesture.
 */
class DriverNotFoundAudioEngine {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private motorOsc1: OscillatorNode | null = null;
  private motorOsc2: OscillatorNode | null = null;
  private motorGain: GainNode | null = null;
  private noiseSource: AudioBufferSourceNode | null = null;
  private rollFilter: BiquadFilterNode | null = null;
  private rollGain: GainNode | null = null;
  private scrubFilter: BiquadFilterNode | null = null;
  private scrubGain: GainNode | null = null;
  private muted = false;
  private unlocked = false;
  private lastSonarTime = 0;

  get isMuted(): boolean {
    return this.muted;
  }

  setMuted(m: boolean): void {
    this.muted = m;
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(m ? 0 : 0.35, this.ctx.currentTime, 0.04);
    }
  }

  toggleMute(): boolean {
    this.setMuted(!this.muted);
    return this.muted;
  }

  unlock(): void {
    if (this.unlocked || typeof window === 'undefined') return;
    try {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 0.35;
      this.master.connect(this.ctx.destination);

      // Dual-harmonic EV motor hum
      this.motorGain = this.ctx.createGain();
      this.motorGain.gain.value = 0;
      this.motorGain.connect(this.master);

      this.motorOsc1 = this.ctx.createOscillator();
      this.motorOsc1.type = 'sine';
      this.motorOsc1.frequency.value = 80;
      this.motorOsc1.connect(this.motorGain);
      this.motorOsc1.start();

      this.motorOsc2 = this.ctx.createOscillator();
      this.motorOsc2.type = 'triangle';
      this.motorOsc2.frequency.value = 160;
      const g2 = this.ctx.createGain();
      g2.gain.value = 0.25;
      this.motorOsc2.connect(g2);
      g2.connect(this.motorGain);
      this.motorOsc2.start();

      // Shared pink-noise buffer for tyre roll, hydroplane splash, and scrub screech
      const bufLen = this.ctx.sampleRate * 2;
      const buffer = this.ctx.createBuffer(1, bufLen, this.ctx.sampleRate);
      const data = buffer.getChannelData(0);
      let b0 = 0, b1 = 0, b2 = 0;
      for (let i = 0; i < bufLen; i++) {
        const white = (i * 16807 % 2147483647) / 1073741823.5 - 1;
        b0 = 0.997 * b0 + white * 0.029;
        b1 = 0.985 * b1 + white * 0.032;
        b2 = 0.95 * b2 + white * 0.048;
        data[i] = Math.max(-1, Math.min(1, (b0 + b1 + b2 + white * 0.12) * 1.4));
      }

      this.noiseSource = this.ctx.createBufferSource();
      this.noiseSource.buffer = buffer;
      this.noiseSource.loop = true;

      this.rollFilter = this.ctx.createBiquadFilter();
      this.rollFilter.type = 'bandpass';
      this.rollFilter.frequency.value = 260;
      this.rollFilter.Q.value = 0.7;
      this.rollGain = this.ctx.createGain();
      this.rollGain.gain.value = 0;
      this.noiseSource.connect(this.rollFilter);
      this.rollFilter.connect(this.rollGain);
      this.rollGain.connect(this.master);

      this.scrubFilter = this.ctx.createBiquadFilter();
      this.scrubFilter.type = 'bandpass';
      this.scrubFilter.frequency.value = 1480;
      this.scrubFilter.Q.value = 9.0;
      this.scrubGain = this.ctx.createGain();
      this.scrubGain.gain.value = 0;
      this.noiseSource.connect(this.scrubFilter);
      this.scrubFilter.connect(this.scrubGain);
      this.scrubGain.connect(this.master);

      this.noiseSource.start();
      this.unlocked = true;
    } catch {
      // Ignore audio init errors in headless browsers
    }
  }

  /** Update continuous powertrain, tyre roll, and friction-circle scrub layers. */
  updateDriveFoley(speedMs: number, slipping: boolean, wet: boolean): void {
    if (!this.unlocked || !this.ctx || this.muted || !this.motorGain || !this.motorOsc1 || !this.motorOsc2) return;
    const now = this.ctx.currentTime;
    const vNorm = Math.min(1, Math.max(0, speedMs / 32));
    this.motorOsc1.frequency.setTargetAtTime(68 + vNorm * 195, now, 0.05);
    this.motorOsc2.frequency.setTargetAtTime((68 + vNorm * 195) * 2.02, now, 0.05);
    this.motorGain.gain.setTargetAtTime(vNorm > 0.02 ? 0.028 + vNorm * 0.055 : 0, now, 0.08);

    if (this.rollFilter && this.rollGain) {
      this.rollFilter.frequency.setTargetAtTime(wet ? 480 + vNorm * 640 : 190 + vNorm * 340, now, 0.08);
      this.rollGain.gain.setTargetAtTime(vNorm > 0.03 ? vNorm * (wet ? 0.14 : 0.065) : 0, now, 0.08);
    }
    if (this.scrubGain && this.scrubFilter) {
      this.scrubFilter.frequency.setTargetAtTime(wet ? 920 : 1520, now, 0.04);
      this.scrubGain.gain.setTargetAtTime(slipping && vNorm > 0.12 ? 0.18 : 0, now, 0.03);
    }
  }

  silenceDriveFoley(): void {
    if (!this.ctx || !this.motorGain || !this.rollGain || !this.scrubGain) return;
    const now = this.ctx.currentTime;
    this.motorGain.gain.setTargetAtTime(0, now, 0.06);
    this.rollGain.gain.setTargetAtTime(0, now, 0.06);
    this.scrubGain.gain.setTargetAtTime(0, now, 0.04);
  }

  /** Mechanical 8 ms rotary dial click. */
  playClick(): void {
    if (!this.unlocked || !this.ctx || !this.master || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(1600, now);
    osc.frequency.exponentialRampToValueAtTime(420, now + 0.009);
    g.gain.setValueAtTime(0.16, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.012);
    osc.connect(g);
    g.connect(this.master);
    osc.start(now);
    osc.stop(now + 0.014);
  }

  /** Stereo-panned proximity sonar matching left/right obstacle side. */
  playSonar(pan = 0, ttc = 1.2): void {
    if (!this.unlocked || !this.ctx || !this.master || this.muted) return;
    const now = this.ctx.currentTime;
    const minInterval = Math.max(0.14, Math.min(0.65, ttc * 0.25));
    if (now - this.lastSonarTime < minInterval) return;
    this.lastSonarTime = now;

    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    const panner = this.ctx.createStereoPanner();
    panner.pan.value = Math.max(-1, Math.min(1, pan));
    osc.type = 'sine';
    osc.frequency.setValueAtTime(ttc < 0.9 ? 1140 : 760, now);
    g.gain.setValueAtTime(0.14, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    osc.connect(g);
    g.connect(panner);
    panner.connect(this.master);
    osc.start(now);
    osc.stop(now + 0.1);
  }

  /** Magnetic relay lock click (Kalman/Particle lock). */
  playRelayLock(): void {
    if (!this.unlocked || !this.ctx || !this.master || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(880, now + 0.06);
    g.gain.setValueAtTime(0.15, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
    osc.connect(g);
    g.connect(this.master);
    osc.start(now);
    osc.stop(now + 0.12);
  }

  /** Pentatonic glass-marimba arpeggio on discovery goals & NEAT neuron growth. */
  playGoalChime(): void {
    if (!this.unlocked || !this.ctx || !this.master || this.muted) return;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, idx) => {
      if (!this.ctx || !this.master) return;
      const t = this.ctx.currentTime + idx * 0.065;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0.12, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
      osc.connect(g);
      g.connect(this.master);
      osc.start(t);
      osc.stop(t + 0.3);
    });
  }

  /** Dual-tone ODD exit alarm. */
  playOddAlarm(): void {
    if (!this.unlocked || !this.ctx || !this.master || this.muted) return;
    [440, 349.23].forEach((freq, i) => {
      if (!this.ctx || !this.master) return;
      const t = this.ctx.currentTime + i * 0.14;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0.06, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
      osc.connect(g);
      g.connect(this.master);
      osc.start(t);
      osc.stop(t + 0.13);
    });
  }

  /** Major-9th certification chord on mission pass / licence minting. */
  playCertificationChord(): void {
    if (!this.unlocked || !this.ctx || !this.master || this.muted) return;
    const freqs = [261.63, 329.63, 392.0, 493.88, 587.33];
    freqs.forEach((f, idx) => {
      if (!this.ctx || !this.master) return;
      const t = this.ctx.currentTime + idx * 0.04;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, t);
      g.gain.setValueAtTime(0.08, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.95);
      osc.connect(g);
      g.connect(this.master);
      osc.start(t);
      osc.stop(t + 1.0);
    });
  }
}

export const audioEngine = new DriverNotFoundAudioEngine();
