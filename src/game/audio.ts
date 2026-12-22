import type { WeaponId } from './types';

export class SoundEngine {
  private ctx: AudioContext | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private muted: boolean;

  constructor(muted = false) {
    this.muted = muted;
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
  }

  public unlock(): void {
    if (this.muted) return;
    this.ensureContext();
  }

  private ensureContext(): AudioContext | null {
    if (this.muted) return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    if (!this.noiseBuffer && this.ctx) {
      const sampleRate = this.ctx.sampleRate;
      const length = Math.floor(sampleRate * 0.6);
      const buffer = this.ctx.createBuffer(1, length, sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < length; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      this.noiseBuffer = buffer;
    }
    return this.ctx;
  }

  private playNoise(duration: number, filterFreq: number, filterType: BiquadFilterType, gainPeak: number): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.setValueAtTime(filterFreq, now);
    filter.frequency.exponentialRampToValueAtTime(Math.max(120, filterFreq * 0.25), now + duration);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(gainPeak, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start(now);
    src.stop(now + duration);
  }

  private playTone(
    freqStart: number,
    freqEnd: number,
    duration: number,
    type: OscillatorType,
    gainPeak: number,
    delay = 0
  ): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(30, freqEnd), now + duration);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(gainPeak, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  public playShoot(weaponId: WeaponId): void {
    if (this.muted) return;
    switch (weaponId) {
      case 'pistol':
        this.playNoise(0.08, 1900, 'bandpass', 0.14);
        this.playTone(260, 75, 0.075, 'triangle', 0.1);
        break;
      case 'smg':
        this.playNoise(0.055, 2400, 'bandpass', 0.11);
        this.playTone(320, 110, 0.05, 'sawtooth', 0.055);
        break;
      case 'shotgun':
        this.playNoise(0.22, 900, 'lowpass', 0.25);
        this.playTone(150, 38, 0.18, 'sawtooth', 0.16);
        break;
      case 'rifle':
        this.playNoise(0.11, 1500, 'bandpass', 0.18);
        this.playTone(210, 58, 0.1, 'square', 0.08);
        break;
      case 'revolver':
        this.playNoise(0.16, 1250, 'bandpass', 0.24);
        this.playTone(190, 44, 0.15, 'sawtooth', 0.14);
        break;
      case 'autoshotgun':
        this.playNoise(0.18, 980, 'lowpass', 0.22);
        this.playTone(165, 42, 0.14, 'sawtooth', 0.14);
        break;
      case 'lmg':
        this.playNoise(0.09, 1300, 'bandpass', 0.16);
        this.playTone(175, 52, 0.08, 'square', 0.07);
        break;
      case 'sniper':
        this.playNoise(0.26, 2100, 'bandpass', 0.28);
        this.playTone(300, 34, 0.24, 'sawtooth', 0.16);
        break;
      case 'plasma':
        this.playTone(820, 210, 0.1, 'sine', 0.09);
        this.playTone(440, 120, 0.08, 'triangle', 0.06);
        break;
    }
  }

  public playEmptyClick(): void {
    if (this.muted) return;
    this.playTone(720, 480, 0.04, 'square', 0.04);
  }

  public playReloadStart(): void {
    if (this.muted) return;
    this.playTone(420, 290, 0.07, 'triangle', 0.06);
  }

  public playReloadComplete(): void {
    if (this.muted) return;
    this.playTone(540, 820, 0.06, 'triangle', 0.07);
    this.playTone(760, 980, 0.07, 'triangle', 0.07, 0.06);
  }

  public playHit(): void {
    if (this.muted) return;
    this.playTone(190, 90, 0.045, 'triangle', 0.045);
  }

  public playZombieDeath(): void {
    if (this.muted) return;
    this.playTone(165, 52, 0.13, 'sawtooth', 0.065);
    this.playNoise(0.08, 650, 'lowpass', 0.05);
  }

  public playPickup(isHp: boolean): void {
    if (this.muted) return;
    if (isHp) {
      this.playTone(523, 659, 0.08, 'sine', 0.08);
      this.playTone(659, 880, 0.12, 'sine', 0.08, 0.07);
    } else {
      this.playTone(620, 920, 0.06, 'triangle', 0.07);
      this.playTone(880, 1180, 0.07, 'triangle', 0.05, 0.05);
    }
  }

  public playJump(): void {
    if (this.muted) return;
    this.playNoise(0.14, 1100, 'highpass', 0.08);
    this.playTone(180, 460, 0.12, 'sine', 0.07);
  }

  public playEmp(): void {
    if (this.muted) return;
    this.playTone(680, 75, 0.42, 'sine', 0.16);
    this.playTone(340, 120, 0.35, 'sawtooth', 0.06);
  }

  public playGrenadeThrow(): void {
    if (this.muted) return;
    this.playTone(220, 440, 0.09, 'sine', 0.055);
  }

  public playExplosion(): void {
    if (this.muted) return;
    this.playNoise(0.45, 520, 'lowpass', 0.3);
    this.playTone(115, 28, 0.36, 'sawtooth', 0.18);
  }

  public playHurt(): void {
    if (this.muted) return;
    this.playTone(140, 58, 0.15, 'sawtooth', 0.12);
    this.playNoise(0.09, 420, 'lowpass', 0.08);
  }

  public playWaveStart(): void {
    if (this.muted) return;
    this.playTone(220, 293, 0.14, 'triangle', 0.08);
    this.playTone(293, 392, 0.18, 'triangle', 0.08, 0.12);
    this.playTone(392, 523, 0.24, 'triangle', 0.09, 0.26);
  }

  public playPurchase(): void {
    if (this.muted) return;
    this.playTone(587, 784, 0.07, 'sine', 0.08);
    this.playTone(784, 1046, 0.11, 'sine', 0.08, 0.06);
  }

  public playGameOver(): void {
    if (this.muted) return;
    this.playTone(260, 185, 0.24, 'sawtooth', 0.09);
    this.playTone(185, 110, 0.45, 'sawtooth', 0.09, 0.22);
  }

  public playBarrelHit(): void {
    if (this.muted) return;
    this.playTone(180, 120, 0.06, 'square', 0.05);
    this.playNoise(0.04, 1800, 'highpass', 0.04);
  }

  public playTurretPlace(): void {
    if (this.muted) return;
    this.playTone(300, 480, 0.08, 'triangle', 0.07);
    this.playTone(480, 620, 0.08, 'triangle', 0.06, 0.07);
  }

  public playTurretShoot(): void {
    if (this.muted) return;
    this.playNoise(0.045, 2200, 'bandpass', 0.07);
    this.playTone(380, 160, 0.04, 'triangle', 0.045);
  }

  public playMinePlace(): void {
    if (this.muted) return;
    this.playTone(540, 320, 0.07, 'sine', 0.07);
    this.playTone(760, 760, 0.05, 'sine', 0.04, 0.09);
  }

  public playAirdropDrop(): void {
    if (this.muted) return;
    this.playTone(520, 260, 0.25, 'sine', 0.06);
    this.playTone(440, 660, 0.22, 'triangle', 0.06, 0.22);
  }

  public playComboUp(mult: number): void {
    if (this.muted) return;
    const base = 420 + Math.min(5, mult) * 75;
    this.playTone(base, base * 1.25, 0.09, 'sine', 0.06);
  }
}
