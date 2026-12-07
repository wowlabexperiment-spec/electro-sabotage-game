export type BgmMode = 'OFF' | 'LOBBY' | 'PLAYING' | 'ALERT';

// Procedural Web Audio API Sound Synthesizer (Zero external audio files)

class SoundEngine {
  private ctx: AudioContext | null = null;
  private muted: boolean = false;
  private lastStepTime: number = 0;
  private lastCrackleTime: number = 0;

  // Background Music (BGM) Sequencer
  private bgmMode: BgmMode = 'OFF';
  private bgmGain: GainNode | null = null;
  private bgmTimer: number | null = null;
  private bgmStep: number = 0;

  private ensureCtx(forBgm = false): AudioContext | null {
    if (this.muted && !forBgm) return null;
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (!this.bgmGain && this.ctx) {
      this.bgmGain = this.ctx.createGain();
      this.bgmGain.gain.value = this.muted ? 0 : 0.13;
      this.bgmGain.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public unlockAudio(): void {
    const ctx = this.ensureCtx(true);
    if (!ctx) return;
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    try {
      // Play a silent 0.01s buffer to fully unlock Web Audio on iOS Safari & Chrome Android
      const length = Math.max(1, Math.floor(ctx.sampleRate * 0.01));
      const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
      const source = ctx.createBufferSource();
      source.buffer = buffer;
      source.connect(ctx.destination);
      source.start(0);
    } catch {
      // ignore if context isn't ready
    }
    if (this.bgmGain) {
      const target = this.muted ? 0 : this.getBgmVolume(this.bgmMode);
      this.bgmGain.gain.setTargetAtTime(target, ctx.currentTime, 0.05);
    }
  }

  public unlock(): void {
    this.unlockAudio();
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (!muted) {
      this.unlockAudio();
    }
    if (this.ctx && this.bgmGain) {
      const t = this.ctx.currentTime;
      const target = muted ? 0 : this.getBgmVolume(this.bgmMode);
      this.bgmGain.gain.cancelScheduledValues(t);
      this.bgmGain.gain.setTargetAtTime(target, t, 0.06);
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  private getBgmVolume(mode: BgmMode): number {
    if (mode === 'OFF') return 0;
    if (mode === 'LOBBY') return 0.11;
    if (mode === 'ALERT') return 0.14;
    return 0.12;
  }

  public setBgmMode(mode: BgmMode): void {
    if (this.bgmMode === mode && (mode === 'OFF' || this.bgmTimer !== null)) return;
    this.bgmMode = mode;

    if (this.bgmTimer !== null) {
      window.clearInterval(this.bgmTimer);
      this.bgmTimer = null;
    }

    if (mode === 'OFF') {
      if (this.ctx && this.bgmGain) {
        this.bgmGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.08);
      }
      return;
    }

    const ctx = this.ensureCtx(true);
    if (ctx && this.bgmGain) {
      const target = this.muted ? 0 : this.getBgmVolume(mode);
      this.bgmGain.gain.setTargetAtTime(target, ctx.currentTime, 0.15);
    }

    const stepMs = mode === 'LOBBY' ? 340 : mode === 'ALERT' ? 215 : 260;
    this.bgmStep = 0;
    this.tickBgm();
    this.bgmTimer = window.setInterval(() => this.tickBgm(), stepMs);
  }

  private tickBgm(): void {
    if (this.muted || this.bgmMode === 'OFF') return;
    const ctx = this.ctx;
    const master = this.bgmGain;
    if (!ctx || !master || ctx.state !== 'running') return;

    const t = ctx.currentTime + 0.02;
    const step = this.bgmStep++;

    if (this.bgmMode === 'LOBBY') {
      // Calm futuristic electronics lab synth pad + soft D minor 9 arpeggio
      const arp = [293.66, 349.23, 440.0, 523.25, 440.0, 392.0, 329.63, 349.23]; // D4 F4 A4 C5 A4 G4 E4 F4
      const bassRoots = [73.42, 73.42, 58.27, 65.41]; // D2, D2, Bb1, C2
      const note = arp[step % arp.length];

      this.playBgmVoice(ctx, master, t, note, 0.36, 'sine', 0.24, 950);

      if (step % 4 === 0) {
        const root = bassRoots[Math.floor(step / 4) % bassRoots.length];
        this.playBgmVoice(ctx, master, t, root, 1.25, 'triangle', 0.34, 340);
      }
      return;
    }

    if (this.bgmMode === 'PLAYING') {
      // Steady Cyberpunk Lab Pulse (D minor groove)
      const bassLine = [73.42, 73.42, 87.31, 73.42, 55.0, 65.41, 73.42, 82.41]; // D2 D2 F2 D2 A1 C2 D2 E2
      const leadPattern = [293.66, 0, 349.23, 440.0, 0, 392.0, 329.63, 261.63]; // D4 - F4 A4 - G4 E4 C4
      const bassFreq = bassLine[step % bassLine.length];
      const leadFreq = leadPattern[step % leadPattern.length];

      // Subtle filtered sawtooth bass
      this.playBgmVoice(ctx, master, t, bassFreq, 0.21, 'sawtooth', 0.28, 380);

      // Clean triangle/sine pluck on melody beats
      if (leadFreq > 0 && step % 16 < 12) {
        this.playBgmVoice(ctx, master, t, leadFreq, 0.19, 'triangle', 0.18, 1200);
      }

      // Soft electronic tick on offbeats
      if (step % 2 === 1) {
        this.playBgmTick(ctx, master, t, 0.055);
      }
      return;
    }

    if (this.bgmMode === 'ALERT') {
      // Urgent reactor crisis pulse (D Phrygian bass + subtle warning harmonic)
      const alertBass = [73.42, 73.42, 77.78, 73.42, 65.41, 73.42, 77.78, 87.31]; // D2 D2 Eb2 D2 C2 D2 Eb2 F2
      const tensionNotes = [440.0, 0, 466.16, 0, 523.25, 0, 466.16, 0]; // A4 - Bb4 - C5 - Bb4 -
      const bFreq = alertBass[step % alertBass.length];
      const tFreq = tensionNotes[step % tensionNotes.length];

      this.playBgmVoice(ctx, master, t, bFreq, 0.17, 'sawtooth', 0.34, 460);
      if (tFreq > 0) {
        this.playBgmVoice(ctx, master, t, tFreq, 0.16, 'sine', 0.15, 1100);
      }
      this.playBgmTick(ctx, master, t, step % 2 === 0 ? 0.065 : 0.04);
    }
  }

  private playBgmVoice(
    ctx: AudioContext,
    dest: AudioNode,
    startTime: number,
    freq: number,
    duration: number,
    type: OscillatorType,
    peakGain: number,
    cutoffHz: number
  ): void {
    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, startTime);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(cutoffHz, startTime);
    filter.Q.setValueAtTime(1.2, startTime);

    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.linearRampToValueAtTime(peakGain, startTime + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0008, startTime + duration);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(dest);

    osc.start(startTime);
    osc.stop(startTime + duration + 0.02);
  }

  private playBgmTick(ctx: AudioContext, dest: AudioNode, startTime: number, peakGain: number): void {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(1850, startTime);
    osc.frequency.exponentialRampToValueAtTime(620, startTime + 0.03);
    gain.gain.setValueAtTime(peakGain, startTime);
    gain.gain.exponentialRampToValueAtTime(0.0008, startTime + 0.035);
    osc.connect(gain);
    gain.connect(dest);
    osc.start(startTime);
    osc.stop(startTime + 0.04);
  }

  public playFootstep(): void {
    const now = performance.now();
    if (now - this.lastStepTime < 230) return;
    this.lastStepTime = now;

    const ctx = this.ensureCtx();
    if (!ctx) return;

    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(115 + Math.random() * 25, t);
    osc.frequency.exponentialRampToValueAtTime(48, t + 0.045);

    gain.gain.setValueAtTime(0.055, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.05);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t);
    osc.stop(t + 0.055);
  }

  public playShortCircuitCrackle(): void {
    const now = performance.now();
    if (now - this.lastCrackleTime < 920) return;
    this.lastCrackleTime = now;

    const ctx = this.ensureCtx();
    if (!ctx) return;
    const t = ctx.currentTime;

    const bufferSize = Math.floor(ctx.sampleRate * 0.14);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      const burst = Math.random() > 0.65 ? 1 : 0.18;
      data[i] = (Math.random() * 2 - 1) * burst * Math.exp(-i / (bufferSize * 0.45));
    }

    const noise = ctx.createBufferSource();
    noise.buffer = buffer;

    const bandpass = ctx.createBiquadFilter();
    bandpass.type = 'bandpass';
    bandpass.frequency.setValueAtTime(2800 + Math.random() * 900, t);
    bandpass.Q.setValueAtTime(3.0, t);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.11, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.14);

    noise.connect(bandpass);
    bandpass.connect(gain);
    gain.connect(ctx.destination);
    noise.start(t);

    const zap = ctx.createOscillator();
    const zapGain = ctx.createGain();
    zap.type = 'sawtooth';
    zap.frequency.setValueAtTime(340 + Math.random() * 140, t);
    zap.frequency.exponentialRampToValueAtTime(95, t + 0.09);
    zapGain.gain.setValueAtTime(0.045, t);
    zapGain.gain.exponentialRampToValueAtTime(0.001, t + 0.095);
    zap.connect(zapGain);
    zapGain.connect(ctx.destination);
    zap.start(t);
    zap.stop(t + 0.1);
  }

  public playClick(pitch = 620): void {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(pitch, t);
    osc.frequency.exponentialRampToValueAtTime(pitch * 0.7, t + 0.04);
    gain.gain.setValueAtTime(0.08, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.045);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t);
    osc.stop(t + 0.05);
  }

  public playSpark(): void {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const t = ctx.currentTime;

    // White noise burst for electric arc crackle
    const bufferSize = Math.floor(ctx.sampleRate * 0.24);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.35));
    }

    const noise = ctx.createBufferSource();
    noise.buffer = buffer;

    const bandpass = ctx.createBiquadFilter();
    bandpass.type = 'bandpass';
    bandpass.frequency.setValueAtTime(2400, t);
    bandpass.Q.setValueAtTime(2.2, t);

    const noiseGain = ctx.createGain();
    noiseGain.gain.setValueAtTime(0.24, t);
    noiseGain.gain.exponentialRampToValueAtTime(0.001, t + 0.24);

    noise.connect(bandpass);
    bandpass.connect(noiseGain);
    noiseGain.connect(ctx.destination);
    noise.start(t);

    // Low buzz drop
    const osc = ctx.createOscillator();
    const oscGain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(190, t);
    osc.frequency.exponentialRampToValueAtTime(55, t + 0.22);
    oscGain.gain.setValueAtTime(0.12, t);
    oscGain.gain.exponentialRampToValueAtTime(0.001, t + 0.23);
    osc.connect(oscGain);
    oscGain.connect(ctx.destination);
    osc.start(t);
    osc.stop(t + 0.24);
  }

  public playRepairSuccess(): void {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const t = ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.5]; // C5 E5 G5 C6
    notes.forEach((freq, idx) => {
      const start = t + idx * 0.07;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.12, start);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.22);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.24);
    });
  }

  public playSabotageAlarm(): void {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const t = ctx.currentTime;
    for (let i = 0; i < 2; i++) {
      const start = t + i * 0.24;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(660, start);
      osc.frequency.linearRampToValueAtTime(420, start + 0.2);
      gain.gain.setValueAtTime(0.1, start);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.22);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.23);
    }
  }

  public playBlackout(): void {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(340, t);
    osc.frequency.exponentialRampToValueAtTime(42, t + 0.55);
    gain.gain.setValueAtTime(0.18, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.58);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t);
    osc.stop(t + 0.6);
  }

  public playEmergencyKlaxon(): void {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const t = ctx.currentTime;
    for (let i = 0; i < 3; i++) {
      const start = t + i * 0.28;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(480, start);
      osc.frequency.setValueAtTime(360, start + 0.12);
      gain.gain.setValueAtTime(0.09, start);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.24);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.25);
    }
  }

  public playKidnap(): void {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(520, t);
    osc.frequency.exponentialRampToValueAtTime(110, t + 0.34);
    gain.gain.setValueAtTime(0.16, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.36);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t);
    osc.stop(t + 0.38);
  }
}

export const soundEngine = new SoundEngine();

export function unlockAudio(): void {
  soundEngine.unlockAudio();
}

if (typeof window !== 'undefined') {
  (window as unknown as { unlockAudio?: () => void }).unlockAudio = unlockAudio;
}
