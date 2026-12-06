import { EqualizerPreset } from '../types/music';

/**
 * Lightweight Web Audio API harmonic synthesizer so every track plays real,
 * warm ambient musical tones matching its scale, tempo, volume, and EQ preset.
 */
class LokaAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private filterNode: BiquadFilterNode | null = null;
  private stepTimer: number | null = null;
  private stepIndex = 0;
  private isPlaying = false;
  private volume = 0.8;
  private speed = 1.0;
  private scale: number[] = [220, 261.63, 329.63, 392, 440];
  private tempoMs = 650;
  private eqPreset: EqualizerPreset = 'Studio';

  private ensureContext() {
    if (typeof window === 'undefined') return;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.filterNode = this.ctx.createBiquadFilter();
      this.filterNode.type = 'lowpass';
      this.filterNode.frequency.value = 1800;

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.volume * 0.14;

      this.filterNode.connect(this.masterGain);
      this.masterGain.connect(this.ctx.destination);
      this.applyEqPreset();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
  }

  private applyEqPreset() {
    if (!this.filterNode) return;
    switch (this.eqPreset) {
      case 'Warm Bass':
        this.filterNode.type = 'lowpass';
        this.filterNode.frequency.value = 1100;
        break;
      case 'Acoustic':
        this.filterNode.type = 'peaking';
        this.filterNode.frequency.value = 2200;
        break;
      case 'Vocal Boost':
        this.filterNode.type = 'bandpass';
        this.filterNode.frequency.value = 1600;
        break;
      case 'Studio':
      default:
        this.filterNode.type = 'lowpass';
        this.filterNode.frequency.value = 2400;
        break;
    }
  }

  private triggerNote() {
    if (!this.ctx || !this.filterNode || !this.isPlaying) return;
    const now = this.ctx.currentTime;
    const freq = this.scale[this.stepIndex % this.scale.length];
    const bassFreq = this.scale[0] * 0.5;
    this.stepIndex += 1;

    // Warm main pad oscillator
    const osc = this.ctx.createOscillator();
    const noteGain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, now);

    const dur = Math.max(0.25, (this.tempoMs / 1000 / this.speed) * 1.4);
    noteGain.gain.setValueAtTime(0.001, now);
    noteGain.gain.exponentialRampToValueAtTime(0.42, now + 0.06);
    noteGain.gain.exponentialRampToValueAtTime(0.001, now + dur);

    osc.connect(noteGain);
    noteGain.connect(this.filterNode);
    osc.start(now);
    osc.stop(now + dur + 0.05);

    // Subtle bass pulse every 2 steps
    if (this.stepIndex % 2 === 1) {
      const sub = this.ctx.createOscillator();
      const subGain = this.ctx.createGain();
      sub.type = 'sine';
      sub.frequency.setValueAtTime(bassFreq, now);
      subGain.gain.setValueAtTime(0.001, now);
      subGain.gain.exponentialRampToValueAtTime(0.35, now + 0.04);
      subGain.gain.exponentialRampToValueAtTime(0.001, now + dur * 1.1);
      sub.connect(subGain);
      subGain.connect(this.filterNode);
      sub.start(now);
      sub.stop(now + dur * 1.15);
    }
  }

  private restartLoop() {
    if (this.stepTimer !== null) {
      window.clearInterval(this.stepTimer);
      this.stepTimer = null;
    }
    if (!this.isPlaying) return;
    this.triggerNote();
    const interval = Math.max(200, Math.round(this.tempoMs / this.speed));
    this.stepTimer = window.setInterval(() => {
      this.triggerNote();
    }, interval);
  }

  public start(scale: number[], tempoMs: number) {
    this.scale = scale;
    this.tempoMs = tempoMs;
    this.isPlaying = true;
    this.ensureContext();
    this.restartLoop();
  }

  public pause() {
    this.isPlaying = false;
    if (this.stepTimer !== null) {
      window.clearInterval(this.stepTimer);
      this.stepTimer = null;
    }
  }

  public setVolume(vol: number) {
    this.volume = Math.max(0, Math.min(1, vol));
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.volume * 0.14, this.ctx.currentTime, 0.03);
    }
  }

  public setSpeed(speed: number) {
    this.speed = speed;
    if (this.isPlaying) {
      this.restartLoop();
    }
  }

  public setEqPreset(preset: EqualizerPreset) {
    this.eqPreset = preset;
    this.applyEqPreset();
  }
}

export const audioEngine = new LokaAudioEngine();
