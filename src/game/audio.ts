import { EngineTelemetry } from './types';

/**
 * Pure Web Audio API 1980s arcade synthesizer.
 * Generates RPM-reactive F1 engine drone (with subtle auto gear-shift harmonics),
 * cornering tire screech, off-track grass rumble, countdown beeps, low-time ticks,
 * and time-gate fanfare without any external audio file dependencies.
 */
export class RetroAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;

  // Continuous engine voice
  private engineOscMain: OscillatorNode | null = null;
  private engineOscSub: OscillatorNode | null = null;
  private engineFilter: BiquadFilterNode | null = null;
  private engineGain: GainNode | null = null;

  // Continuous tire screech voice
  private screechGain: GainNode | null = null;
  private screechFilter: BiquadFilterNode | null = null;

  // Continuous grass rumble voice
  private grassGain: GainNode | null = null;

  private muted = false;
  private initialized = false;

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.ctx && this.masterGain) {
      this.masterGain.gain.setTargetAtTime(
        muted ? 0 : 0.32,
        this.ctx.currentTime,
        0.03
      );
    }
  }

  public toggleMute(): boolean {
    this.setMuted(!this.muted);
    return this.muted;
  }

  /**
   * Must be invoked inside a user gesture (click / keydown / touch) for iOS & desktop audio unlock.
   */
  public unlock(): void {
    if (typeof window === 'undefined') return;

    if (!this.initialized) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtx) return;

      try {
        const ctx = new AudioCtx();
        this.ctx = ctx;

        const master = ctx.createGain();
        master.gain.value = this.muted ? 0 : 0.32;
        master.connect(ctx.destination);
        this.masterGain = master;

        this.setupContinuousVoices(ctx, master);
        this.initialized = true;
      } catch {
        // Gracefully ignore audio initialization failures in restricted sandboxes
      }
    }

    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {
        // Ignore resume rejection
      });
    }
  }

  private setupContinuousVoices(ctx: AudioContext, master: GainNode): void {
    // 1. Engine oscillators -> low-pass filter -> engine gain
    const engineFilter = ctx.createBiquadFilter();
    engineFilter.type = 'lowpass';
    engineFilter.frequency.value = 380;
    engineFilter.Q.value = 3.2;

    const engineGain = ctx.createGain();
    engineGain.gain.value = 0;

    const oscMain = ctx.createOscillator();
    oscMain.type = 'sawtooth';
    oscMain.frequency.value = 72;

    const oscSub = ctx.createOscillator();
    oscSub.type = 'square';
    oscSub.frequency.value = 36;

    const subMix = ctx.createGain();
    subMix.gain.value = 0.45;

    oscMain.connect(engineFilter);
    oscSub.connect(subMix);
    subMix.connect(engineFilter);
    engineFilter.connect(engineGain);
    engineGain.connect(master);

    oscMain.start();
    oscSub.start();

    this.engineOscMain = oscMain;
    this.engineOscSub = oscSub;
    this.engineFilter = engineFilter;
    this.engineGain = engineGain;

    // Shared looping white noise buffer for tire screech & grass rumble
    const bufferSize = ctx.sampleRate * 2;
    const noiseBuffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }

    // 2. Cornering tire screech (narrow bandpass noise)
    const screechSource = ctx.createBufferSource();
    screechSource.buffer = noiseBuffer;
    screechSource.loop = true;

    const screechFilter = ctx.createBiquadFilter();
    screechFilter.type = 'bandpass';
    screechFilter.frequency.value = 1720;
    screechFilter.Q.value = 7.5;

    const screechGain = ctx.createGain();
    screechGain.gain.value = 0;

    screechSource.connect(screechFilter);
    screechFilter.connect(screechGain);
    screechGain.connect(master);
    screechSource.start();

    this.screechFilter = screechFilter;
    this.screechGain = screechGain;

    // 3. Off-track grass rumble (low-pass filtered noise)
    const grassSource = ctx.createBufferSource();
    grassSource.buffer = noiseBuffer;
    grassSource.loop = true;

    const grassFilter = ctx.createBiquadFilter();
    grassFilter.type = 'lowpass';
    grassFilter.frequency.value = 240;

    const grassGain = ctx.createGain();
    grassGain.gain.value = 0;

    grassSource.connect(grassFilter);
    grassFilter.connect(grassGain);
    grassGain.connect(master);
    grassSource.start();

    this.grassGain = grassGain;
  }

  public update(telemetry: EngineTelemetry): void {
    if (!this.ctx || !this.initialized) return;
    if (this.ctx.state !== 'running') return;

    const now = this.ctx.currentTime;

    if (!telemetry.isActiveAudio || this.muted) {
      this.engineGain?.gain.setTargetAtTime(0, now, 0.05);
      this.screechGain?.gain.setTargetAtTime(0, now, 0.04);
      this.grassGain?.gain.setTargetAtTime(0, now, 0.04);
      return;
    }

    // Simulate subtle 4-gear arcade F1 RPM sawtooth curve
    const sr = Math.max(0, Math.min(1, telemetry.speedRatio));
    let gearNorm = sr;
    if (sr < 0.24) {
      gearNorm = sr / 0.24;
    } else if (sr < 0.5) {
      gearNorm = 0.28 + ((sr - 0.24) / 0.26) * 0.72;
    } else if (sr < 0.76) {
      gearNorm = 0.34 + ((sr - 0.5) / 0.26) * 0.66;
    } else {
      gearNorm = 0.42 + ((sr - 0.76) / 0.24) * 0.58;
    }

    const baseFreq = 68 + gearNorm * 145 + sr * 55;
    const targetEngineGain =
      0.11 + (telemetry.isAccelerating ? 0.08 : 0.02) + sr * 0.06;

    this.engineOscMain?.frequency.setTargetAtTime(baseFreq, now, 0.045);
    this.engineOscSub?.frequency.setTargetAtTime(baseFreq * 0.502, now, 0.045);
    this.engineFilter?.frequency.setTargetAtTime(
      320 + gearNorm * 900 + (telemetry.isAccelerating ? 260 : 0),
      now,
      0.05
    );
    this.engineGain?.gain.setTargetAtTime(targetEngineGain, now, 0.05);

    // Tire screech on sharp bends
    const screechVol = telemetry.screechIntensity * 0.24;
    this.screechGain?.gain.setTargetAtTime(screechVol, now, 0.035);
    this.screechFilter?.frequency.setTargetAtTime(
      1520 + telemetry.screechIntensity * 460,
      now,
      0.04
    );

    // Off-track grass rumble
    const grassVol =
      telemetry.isOffTrack && sr > 0.04 ? Math.min(0.42, 0.14 + sr * 0.45) : 0;
    this.grassGain?.gain.setTargetAtTime(grassVol, now, 0.04);
  }

  public playCountdownBeep(step: number): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const isGo = step >= 4;
    this.playTone(
      isGo ? 880 : 440,
      isGo ? 0.34 : 0.16,
      'square',
      isGo ? 0.28 : 0.2
    );
  }

  public playGateFanfare(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const notes = [523.25, 659.25, 783.99, 1046.5]; // C5, E5, G5, C6
    notes.forEach((freq, idx) => {
      this.playTone(freq, idx === notes.length - 1 ? 0.32 : 0.11, 'square', 0.24, idx * 0.085);
    });
  }

  public playLowTimeTick(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    this.playTone(980, 0.06, 'triangle', 0.18);
  }

  public playOvertakeBeep(gained: boolean): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    if (gained) {
      this.playTone(660, 0.07, 'triangle', 0.14);
      this.playTone(880, 0.08, 'triangle', 0.12, 0.055);
    } else {
      this.playTone(360, 0.08, 'triangle', 0.12);
      this.playTone(260, 0.09, 'triangle', 0.1, 0.06);
    }
  }

  public playGameOverJingle(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const notes = [440, 392, 349.23, 261.63];
    notes.forEach((freq, idx) => {
      this.playTone(freq, idx === notes.length - 1 ? 0.45 : 0.14, 'square', 0.22, idx * 0.13);
    });
  }

  public playCrashSound(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;

    // 1. Filtered retro white-noise explosion burst sweeping downward
    const duration = 0.72;
    const bufferSize = Math.floor(ctx.sampleRate * duration);
    const noiseBuffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }

    const noise = ctx.createBufferSource();
    noise.buffer = noiseBuffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1600, now);
    filter.frequency.exponentialRampToValueAtTime(140, now + duration);

    const noiseGain = ctx.createGain();
    noiseGain.gain.setValueAtTime(0.55, now);
    noiseGain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    noise.connect(filter);
    filter.connect(noiseGain);
    noiseGain.connect(this.masterGain);
    noise.start(now);
    noise.stop(now + duration + 0.02);

    // 2. Heavy descending arcade impact crunch oscillator
    const osc = ctx.createOscillator();
    const oscGain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(190, now);
    osc.frequency.exponentialRampToValueAtTime(34, now + 0.42);

    oscGain.gain.setValueAtTime(0.35, now);
    oscGain.gain.exponentialRampToValueAtTime(0.001, now + 0.44);

    osc.connect(oscGain);
    oscGain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.46);
  }

  private playTone(
    freq: number,
    duration: number,
    type: OscillatorType,
    volume: number,
    delay = 0
  ): void {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  public dispose(): void {
    try {
      this.engineOscMain?.stop();
      this.engineOscSub?.stop();
      this.ctx?.close();
    } catch {
      // Ignore cleanup errors
    }
    this.ctx = null;
    this.initialized = false;
  }
}
