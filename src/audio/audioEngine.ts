/**
 * Studio-Grade 0 KB Web Audio DSP Engine for DriverNotFound.
 * Mirrors docs/sound-lab-reference.html:
 *   Dry + Procedural Velvet Room Reverb (1.15 s stereo LP-filtered noise IR)
 *   → Warmth Lowpass (9500 Hz, Q 0.6)
 *   → DynamicsCompressor (threshold -14, knee 18, ratio 4, attack 4 ms, release 160 ms)
 *   → Master Gain → destination.
 *
 * Zero MP3/WAV assets. Zero raw square/sawtooth waves. Soft attacks & cooldown guards.
 * Safe autoplay unlock on first user gesture. Auto-silences when document.hidden === true.
 */
export type BrainAudioPersona = 'atlas' | 'echo' | 'darwin' | 'nova';

interface ToneOptions {
  freq: number;
  freqEnd?: number | null;
  type?: 'sine' | 'triangle';
  start?: number;
  attack?: number;
  decay?: number;
  gain?: number;
  wet?: number;
  filterHz?: number;
  pan?: number;
}

class DriverNotFoundAudioEngine {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private dryGain: GainNode | null = null;
  private wetGain: GainNode | null = null;
  private convolver: ConvolverNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  // Continuous EV powertrain + road/rain + tyre scrub nodes
  private motorOsc1: OscillatorNode | null = null;
  private motorOsc2: OscillatorNode | null = null;
  private motorOscSub: OscillatorNode | null = null;
  private evFilter: BiquadFilterNode | null = null;
  private motorGain: GainNode | null = null;
  private roadSource: AudioBufferSourceNode | null = null;
  private roadFilter: BiquadFilterNode | null = null;
  private roadGain: GainNode | null = null;
  private skidSource: AudioBufferSourceNode | null = null;
  private skidFilter: BiquadFilterNode | null = null;
  private skidGain: GainNode | null = null;

  private muted = false;
  private unlocked = false;
  private visibilityBound = false;
  private readonly volume = 0.42;
  private readonly reverbAmount = 0.28;
  private readonly lastPlayed = new Map<string, number>();

  get isMuted(): boolean {
    return this.muted;
  }

  setMuted(m: boolean): void {
    this.muted = m;
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(m ? 0 : this.volume, this.ctx.currentTime, 0.025);
    }
    if (m) {
      this.silenceDriveFoley();
    }
  }

  toggleMute(): boolean {
    this.setMuted(!this.muted);
    return this.muted;
  }

  private nowMs(): number {
    if (typeof performance !== 'undefined' && typeof performance.now === 'function') {
      return performance.now();
    }
    return Date.now();
  }

  private cooldown(key: string, ms: number): boolean {
    const now = this.nowMs();
    const prev = this.lastPlayed.get(key) ?? -Infinity;
    if (now - prev < ms) return false;
    this.lastPlayed.set(key, now);
    return true;
  }

  private isDocHidden(): boolean {
    return typeof document !== 'undefined' && document.hidden === true;
  }

  private canPlay(): boolean {
    return this.unlocked && this.ctx !== null && this.dryGain !== null && !this.muted && !this.isDocHidden();
  }

  private createReverbIR(ctx: AudioContext, seconds = 1.15, decay = 3.2): AudioBuffer {
    const rate = ctx.sampleRate;
    const len = Math.max(1, Math.floor(rate * seconds));
    const buf = ctx.createBuffer(2, len, rate);
    for (let ch = 0; ch < 2; ch++) {
      const data = buf.getChannelData(ch);
      let lp = 0;
      let seed = ch === 0 ? 133791 : 987643;
      for (let i = 0; i < len; i++) {
        seed = (seed * 16807) % 2147483647;
        const white = (seed / 1073741823.5) - 1;
        const env = (1 - i / len) ** decay;
        lp = lp * 0.72 + white * 0.28; // warm velvet tail, never metallic
        data[i] = lp * env * 0.45;
      }
    }
    return buf;
  }

  private createPinkNoiseBuffer(ctx: AudioContext, seconds = 2.5): AudioBuffer {
    const rate = ctx.sampleRate;
    const len = Math.max(1, Math.floor(rate * seconds));
    const buf = ctx.createBuffer(1, len, rate);
    const out = buf.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
    let seed = 4042026;
    for (let i = 0; i < len; i++) {
      seed = (seed * 16807) % 2147483647;
      const w = (seed / 1073741823.5) - 1;
      b0 = 0.99886 * b0 + w * 0.0555179;
      b1 = 0.99332 * b1 + w * 0.0750759;
      b2 = 0.96900 * b2 + w * 0.1538520;
      b3 = 0.86650 * b3 + w * 0.3104856;
      b4 = 0.55000 * b4 + w * 0.5329522;
      b5 = -0.7616 * b5 - w * 0.0168980;
      out[i] = Math.max(-1, Math.min(1, (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.045));
      b6 = w * 0.115926;
    }
    return buf;
  }

  private send(node: AudioNode, wet = 0.28): void {
    if (!this.ctx || !this.dryGain) return;
    node.connect(this.dryGain);
    if (wet > 0 && this.convolver) {
      const wg = this.ctx.createGain();
      wg.gain.value = wet;
      node.connect(wg);
      wg.connect(this.convolver);
    }
  }

  private tone(opts: ToneOptions): void {
    if (!this.canPlay() || !this.ctx) return;
    const ctx = this.ctx;
    const t0 = ctx.currentTime + (opts.start ?? 0);
    const attack = Math.max(0.005, Math.min(0.04, opts.attack ?? 0.008));
    const decay = Math.max(0.02, opts.decay ?? 0.18);
    const peakGain = Math.max(0.0002, opts.gain ?? 0.16);

    const osc = ctx.createOscillator();
    const flt = ctx.createBiquadFilter();
    const amp = ctx.createGain();

    osc.type = opts.type ?? 'sine';
    osc.frequency.setValueAtTime(Math.max(20, opts.freq), t0);
    if (opts.freqEnd !== undefined && opts.freqEnd !== null) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, opts.freqEnd), t0 + attack + decay);
    }

    flt.type = 'lowpass';
    flt.frequency.setValueAtTime(opts.filterHz ?? 6000, t0);

    amp.gain.setValueAtTime(0.0001, t0);
    amp.gain.linearRampToValueAtTime(peakGain, t0 + attack);
    amp.gain.exponentialRampToValueAtTime(0.0001, t0 + attack + decay);

    osc.connect(flt);
    flt.connect(amp);

    if (opts.pan !== undefined && typeof ctx.createStereoPanner === 'function') {
      const panner = ctx.createStereoPanner();
      panner.pan.value = Math.max(-1, Math.min(1, opts.pan));
      amp.connect(panner);
      this.send(panner, opts.wet ?? 0.28);
    } else {
      this.send(amp, opts.wet ?? 0.28);
    }

    osc.start(t0);
    osc.stop(t0 + attack + decay + 0.03);
  }

  private bindVisibilityListener(): void {
    if (this.visibilityBound || typeof document === 'undefined' || !document.addEventListener) return;
    this.visibilityBound = true;
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        this.silenceDriveFoley();
      }
    });
  }

  unlock(): void {
    this.bindVisibilityListener();
    if (this.unlocked || typeof window === 'undefined') return;
    try {
      const AC =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AC) return;
      const ctx = new AC();
      this.ctx = ctx;
      if (ctx.state === 'suspended') {
        void ctx.resume();
      }

      // Master Warmth & Anti-Clip Bus
      const master = ctx.createGain();
      master.gain.value = this.muted ? 0 : this.volume;

      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -14;
      comp.knee.value = 18;
      comp.ratio.value = 4;
      comp.attack.value = 0.004;
      comp.release.value = 0.16;

      const warmth = ctx.createBiquadFilter();
      warmth.type = 'lowpass';
      warmth.frequency.value = 9500;
      warmth.Q.value = 0.6;

      const dryGain = ctx.createGain();
      dryGain.gain.value = 1.0;

      const convolver = ctx.createConvolver();
      convolver.buffer = this.createReverbIR(ctx, 1.15, 3.2);

      const wetGain = ctx.createGain();
      wetGain.gain.value = this.reverbAmount;

      dryGain.connect(warmth);
      convolver.connect(wetGain);
      wetGain.connect(warmth);
      warmth.connect(comp);
      comp.connect(master);
      master.connect(ctx.destination);

      this.master = master;
      this.dryGain = dryGain;
      this.wetGain = wetGain;
      this.convolver = convolver;
      this.noiseBuffer = this.createPinkNoiseBuffer(ctx, 2.5);

      // Continuous Taycan-style EV harmonic triad (triangle fundamental + sine fifth + sub-octave)
      const evFilter = ctx.createBiquadFilter();
      evFilter.type = 'lowpass';
      evFilter.frequency.value = 220;
      evFilter.Q.value = 1.6;

      const motorGain = ctx.createGain();
      motorGain.gain.value = 0.0001;

      const osc1 = ctx.createOscillator();
      osc1.type = 'triangle';
      osc1.frequency.value = 68;
      osc1.connect(evFilter);
      osc1.start();

      const osc2 = ctx.createOscillator();
      osc2.type = 'sine';
      osc2.frequency.value = 68 * 1.498;
      osc2.connect(evFilter);
      osc2.start();

      const oscSub = ctx.createOscillator();
      oscSub.type = 'sine';
      oscSub.frequency.value = 34;
      oscSub.connect(evFilter);
      oscSub.start();

      evFilter.connect(motorGain);
      this.send(motorGain, 0.22);

      this.motorOsc1 = osc1;
      this.motorOsc2 = osc2;
      this.motorOscSub = oscSub;
      this.evFilter = evFilter;
      this.motorGain = motorGain;

      // Looped pink-noise road & monsoon rain bed
      const roadSrc = ctx.createBufferSource();
      roadSrc.buffer = this.noiseBuffer;
      roadSrc.loop = true;
      const roadFilter = ctx.createBiquadFilter();
      roadFilter.type = 'bandpass';
      roadFilter.frequency.value = 280;
      roadFilter.Q.value = 0.8;
      const roadGain = ctx.createGain();
      roadGain.gain.value = 0.0001;
      roadSrc.connect(roadFilter);
      roadFilter.connect(roadGain);
      this.send(roadGain, 0.2);
      roadSrc.start();

      this.roadSource = roadSrc;
      this.roadFilter = roadFilter;
      this.roadGain = roadGain;

      // Narrowband resonant tyre scrub (fades in ONLY when slipping)
      const skidSrc = ctx.createBufferSource();
      skidSrc.buffer = this.noiseBuffer;
      skidSrc.loop = true;
      const skidFilter = ctx.createBiquadFilter();
      skidFilter.type = 'bandpass';
      skidFilter.frequency.value = 1320;
      skidFilter.Q.value = 6.5;
      const skidGain = ctx.createGain();
      skidGain.gain.value = 0.0001;
      skidSrc.connect(skidFilter);
      skidFilter.connect(skidGain);
      this.send(skidGain, 0.28);
      skidSrc.start();

      this.skidSource = skidSrc;
      this.skidFilter = skidFilter;
      this.skidGain = skidGain;

      this.unlocked = true;
    } catch {
      // Ignore audio initialization errors in restricted headless environments
    }
  }

  // ===== 1. TACTILE UI =====

  playUiTap(): void {
    if (!this.canPlay() || !this.ctx || !this.noiseBuffer) return;
    if (!this.cooldown('tap', 35)) return;
    this.tone({ freq: 520, freqEnd: 240, type: 'triangle', attack: 0.005, decay: 0.028, gain: 0.14, wet: 0.08, filterHz: 1800 });
    const ctx = this.ctx;
    const t0 = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 2400;
    bp.Q.value = 3.2;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(0.12, t0 + 0.005);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.022);
    src.connect(bp);
    bp.connect(g);
    this.send(g, 0.05);
    src.start(t0);
    src.stop(t0 + 0.032);
  }

  playSliderDetent(): void {
    if (!this.canPlay()) return;
    if (!this.cooldown('detent', 45)) return;
    this.tone({ freq: 920, freqEnd: 680, type: 'sine', attack: 0.005, decay: 0.02, gain: 0.075, wet: 0.05, filterHz: 2600 });
  }

  playToggleOn(): void {
    if (!this.canPlay()) return;
    if (!this.cooldown('toggle', 50)) return;
    this.tone({ freq: 440, type: 'sine', start: 0, attack: 0.006, decay: 0.09, gain: 0.14, wet: 0.25 });
    this.tone({ freq: 659.25, type: 'triangle', start: 0.045, attack: 0.007, decay: 0.14, gain: 0.13, wet: 0.35, filterHz: 3200 });
  }

  playToggleOff(): void {
    if (!this.canPlay()) return;
    if (!this.cooldown('toggle', 50)) return;
    this.tone({ freq: 523.25, type: 'sine', start: 0, attack: 0.006, decay: 0.08, gain: 0.12, wet: 0.2 });
    this.tone({ freq: 349.23, type: 'sine', start: 0.04, attack: 0.006, decay: 0.11, gain: 0.11, wet: 0.2 });
  }

  playTermReveal(): void {
    if (!this.canPlay()) return;
    if (!this.cooldown('term', 80)) return;
    [587.33, 880, 1318.5].forEach((f, i) => {
      this.tone({ freq: f, type: 'sine', start: i * 0.035, attack: 0.01, decay: 0.24, gain: 0.09 - i * 0.018, wet: 0.6 });
    });
  }

  // ===== 2. LEARNING MILESTONES & BRAIN SIGNATURES =====

  playGoalTick(): void {
    if (!this.canPlay()) return;
    if (!this.cooldown('goal', 120)) return;
    this.tone({ freq: 783.99, type: 'sine', start: 0, attack: 0.006, decay: 0.22, gain: 0.18, wet: 0.45 });
    this.tone({ freq: 1567.98, type: 'sine', start: 0, attack: 0.005, decay: 0.07, gain: 0.05, wet: 0.3 });
    this.tone({ freq: 1174.66, type: 'sine', start: 0.075, attack: 0.006, decay: 0.28, gain: 0.16, wet: 0.55 });
  }

  playQuizCorrect(): void {
    if (!this.canPlay()) return;
    if (!this.cooldown('quiz', 160)) return;
    [523.25, 659.25, 783.99, 987.77].forEach((f, i) => {
      this.tone({ freq: f, type: 'triangle', start: i * 0.065, attack: 0.008, decay: 0.34, gain: 0.14, wet: 0.52, filterHz: 3400 });
      this.tone({ freq: f * 2, type: 'sine', start: i * 0.065, attack: 0.006, decay: 0.14, gain: 0.035, wet: 0.58 });
    });
  }

  playQuizGentleRetry(): void {
    if (!this.canPlay()) return;
    if (!this.cooldown('quiz', 160)) return;
    this.tone({ freq: 293.66, freqEnd: 260, type: 'triangle', start: 0, attack: 0.006, decay: 0.12, gain: 0.15, wet: 0.2, filterHz: 900 });
    this.tone({ freq: 233.08, freqEnd: 215, type: 'triangle', start: 0.1, attack: 0.006, decay: 0.16, gain: 0.14, wet: 0.2, filterHz: 800 });
  }

  playChapterComplete(): void {
    if (!this.canPlay()) return;
    if (!this.cooldown('cert', 300)) return;
    [261.63, 392.0, 587.33, 659.25, 987.77].forEach((f, i) => {
      this.tone({
        freq: f,
        type: i < 2 ? 'triangle' : 'sine',
        start: i * 0.055,
        attack: 0.014,
        decay: 0.95,
        gain: i === 0 ? 0.16 : 0.11,
        wet: 0.72,
        filterHz: 2800,
      });
    });
  }

  playBrainSignature(persona: BrainAudioPersona): void {
    if (!this.canPlay()) return;
    if (!this.cooldown('brain', 90)) return;
    if (persona === 'atlas') {
      this.tone({ freq: 660, type: 'sine', start: 0, attack: 0.005, decay: 0.09, gain: 0.14, wet: 0.25 });
      this.tone({ freq: 990, type: 'sine', start: 0.05, attack: 0.005, decay: 0.14, gain: 0.12, wet: 0.3 });
    } else if (persona === 'echo') {
      this.tone({ freq: 523.25, type: 'triangle', start: 0, attack: 0.01, decay: 0.2, gain: 0.14, wet: 0.58, filterHz: 2200 });
      this.tone({ freq: 523.25, type: 'sine', start: 0.11, attack: 0.01, decay: 0.22, gain: 0.08, wet: 0.72 });
    } else if (persona === 'darwin') {
      [440, 554.37, 659.25].forEach((f, i) => {
        this.tone({ freq: f, type: 'sine', start: i * 0.045, attack: 0.006, decay: 0.19, gain: 0.11, wet: 0.45 });
      });
    } else {
      this.tone({ freq: 392, freqEnd: 587.33, type: 'triangle', start: 0, attack: 0.012, decay: 0.24, gain: 0.13, wet: 0.55, filterHz: 3000 });
      this.tone({ freq: 784, type: 'sine', start: 0.06, attack: 0.01, decay: 0.22, gain: 0.09, wet: 0.65 });
    }
  }

  // ===== 3. DRIVING FOLEY & ROAD EVENTS =====

  updateDriveFoley(speedMs: number, slipping: boolean, wet: boolean): void {
    if (!this.canPlay() || !this.ctx || !this.motorGain || !this.motorOsc1 || !this.motorOsc2 || !this.motorOscSub || !this.evFilter) {
      return;
    }
    const now = this.ctx.currentTime;
    const speedKmh = Math.max(0, speedMs * 3.6);
    const norm = Math.max(0, Math.min(1, speedKmh / 120));
    const base = 68 + norm * 147; // 68 Hz -> 215 Hz warm EV harmonic triad

    this.motorOsc1.frequency.setTargetAtTime(base, now, 0.06);
    this.motorOsc2.frequency.setTargetAtTime(base * 1.498, now, 0.06);
    this.motorOscSub.frequency.setTargetAtTime(base * 0.5, now, 0.06);
    this.evFilter.frequency.setTargetAtTime(220 + norm * 520, now, 0.06); // 220 -> 740 Hz
    this.motorGain.gain.setTargetAtTime(norm > 0.02 ? 0.025 + norm * 0.085 : 0.0001, now, 0.08);

    if (this.roadFilter && this.roadGain) {
      this.roadFilter.frequency.setTargetAtTime(wet ? 1150 + norm * 650 : 280 + norm * 320, now, 0.1);
      this.roadGain.gain.setTargetAtTime(wet ? 0.12 + norm * 0.14 : norm * 0.085, now, 0.1);
    }

    if (this.skidFilter && this.skidGain) {
      this.skidFilter.frequency.setTargetAtTime(1320 + norm * 420, now, 0.05);
      this.skidGain.gain.setTargetAtTime(slipping && speedKmh > 12 ? 0.2 : 0.0001, now, 0.06);
    }
  }

  silenceDriveFoley(): void {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    this.motorGain?.gain.setTargetAtTime(0.0001, now, 0.05);
    this.roadGain?.gain.setTargetAtTime(0.0001, now, 0.05);
    this.skidGain?.gain.setTargetAtTime(0.0001, now, 0.04);
  }

  playHazardDrop(): void {
    if (!this.canPlay()) return;
    if (!this.cooldown('hazard', 90)) return;
    this.tone({ freq: 150, freqEnd: 52, type: 'sine', start: 0, attack: 0.005, decay: 0.16, gain: 0.24, wet: 0.15 });
    this.tone({ freq: 620, freqEnd: 460, type: 'triangle', start: 0.01, attack: 0.005, decay: 0.14, gain: 0.11, wet: 0.45, filterHz: 2400 });
  }

  playTtcCaution(): void {
    if (!this.canPlay()) return;
    if (!this.cooldown('ttc', 420)) return;
    [0, 0.115].forEach((s) => {
      this.tone({ freq: 740, type: 'sine', start: s, attack: 0.008, decay: 0.09, gain: 0.13, wet: 0.3 });
      this.tone({ freq: 1108.73, type: 'sine', start: s, attack: 0.008, decay: 0.075, gain: 0.045, wet: 0.35 });
    });
  }

  playSafetyShieldFire(): void {
    if (!this.canPlay()) return;
    if (!this.cooldown('shield', 280)) return;
    this.tone({ freq: 880, freqEnd: 587.33, type: 'triangle', start: 0, attack: 0.005, decay: 0.15, gain: 0.16, wet: 0.3, filterHz: 2800 });
    this.tone({ freq: 220, freqEnd: 95, type: 'sine', start: 0, attack: 0.006, decay: 0.22, gain: 0.22, wet: 0.15 });
  }

  playPuddleSplash(): void {
    if (!this.canPlay() || !this.ctx || !this.noiseBuffer) return;
    if (!this.cooldown('splash', 220)) return;
    const ctx = this.ctx;
    const t0 = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(520, t0);
    bp.frequency.exponentialRampToValueAtTime(1950, t0 + 0.09);
    bp.frequency.exponentialRampToValueAtTime(420, t0 + 0.34);
    bp.Q.value = 1.4;

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(0.36, t0 + 0.025);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.36);

    src.connect(bp);
    bp.connect(g);
    this.send(g, 0.42);
    src.start(t0);
    src.stop(t0 + 0.4);
  }

  playCollisionImpact(): void {
    if (!this.canPlay() || !this.ctx || !this.noiseBuffer) return;
    if (!this.cooldown('crash', 300)) return;
    this.tone({ freq: 118, freqEnd: 34, type: 'sine', start: 0, attack: 0.005, decay: 0.32, gain: 0.38, wet: 0.15 });
    this.tone({ freq: 195, freqEnd: 58, type: 'triangle', start: 0, attack: 0.005, decay: 0.2, gain: 0.2, wet: 0.2, filterHz: 600 });

    const ctx = this.ctx;
    const t0 = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(1350, t0);
    lp.frequency.exponentialRampToValueAtTime(220, t0 + 0.26);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(0.4, t0 + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.28);
    src.connect(lp);
    lp.connect(g);
    this.send(g, 0.25);
    src.start(t0);
    src.stop(t0 + 0.32);
  }

  playRewindSweep(): void {
    if (!this.canPlay()) return;
    if (!this.cooldown('rewind', 180)) return;
    this.tone({ freq: 720, freqEnd: 240, type: 'sine', start: 0, attack: 0.014, decay: 0.26, gain: 0.14, wet: 0.58 });
    this.tone({ freq: 540, freqEnd: 180, type: 'triangle', start: 0.02, attack: 0.014, decay: 0.24, gain: 0.08, wet: 0.58, filterHz: 1400 });
  }

  // ===== 4. BACKWARD-COMPATIBLE LEGACY ALIASES =====

  playClick(): void {
    this.playUiTap();
  }

  playSonar(pan = 0, ttc = 1.2): void {
    if (!this.canPlay()) return;
    if (!this.cooldown('ttc', 420)) return;
    const freq = ttc < 0.9 ? 880 : 740;
    this.tone({ freq, type: 'sine', start: 0, attack: 0.008, decay: 0.09, gain: 0.12, wet: 0.28, pan });
    this.tone({ freq: freq * 1.498, type: 'sine', start: 0, attack: 0.008, decay: 0.075, gain: 0.04, wet: 0.32, pan });
  }

  playRelayLock(): void {
    this.playGoalTick();
  }

  playGoalChime(): void {
    this.playQuizCorrect();
  }

  playOddAlarm(): void {
    this.playSafetyShieldFire();
  }

  playCertificationChord(): void {
    this.playChapterComplete();
  }
}

export const audioEngine = new DriverNotFoundAudioEngine();
