/**
 * Procedural Web Audio API synthesizer for crisp gunshots, hitmarkers, movement, and UI cues.
 */
export class SoundEngine {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.noiseBuffer = null;
    this.volume = 0.6;
  }

  unlock() {
    if (typeof window === 'undefined') return;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;

    if (!this.ctx) {
      this.ctx = new AudioCtx();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.volume;
      this.master.connect(this.ctx.destination);
      this.noiseBuffer = this._createNoiseBuffer(1.5);
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  setVolume(v) {
    this.volume = Math.max(0, Math.min(1, v));
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(this.volume, this.ctx.currentTime, 0.02);
    }
  }

  _createNoiseBuffer(seconds) {
    const sr = this.ctx.sampleRate;
    const len = Math.floor(sr * seconds);
    const buf = this.ctx.createBuffer(1, len, sr);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buf;
  }

  _playNoise(duration, filterType, startFreq, endFreq, gainAmt, delay = 0, q = 1.0) {
    if (!this.ctx || !this.noiseBuffer) return;
    const now = this.ctx.currentTime + delay;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = filterType;
    filter.Q.value = q;
    filter.frequency.setValueAtTime(startFreq, now);
    if (endFreq !== startFreq) {
      filter.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + duration);
    }

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(gainAmt, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);

    src.start(now);
    src.stop(now + duration + 0.02);
  }

  _playTone(type, startFreq, endFreq, duration, gainAmt, delay = 0) {
    if (!this.ctx) return;
    const now = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(startFreq, now);
    if (endFreq !== startFreq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
    }

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(gainAmt, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    osc.connect(gain);
    gain.connect(this.master);

    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  playGunshot(weaponId, distance = 0) {
    if (!this.ctx || this.ctx.state !== 'running') return;
    const atten = distance <= 0 ? 1 : Math.max(0.05, 1 / (1 + distance * 0.07));

    if (weaponId === 'sniper') {
      this._playTone('triangle', 155, 36, 0.24, 0.55 * atten);
      this._playNoise(0.32, 'lowpass', 3600, 380, 0.52 * atten);
      this._playNoise(0.14, 'bandpass', 1800, 900, 0.35 * atten);
      if (distance <= 0) {
        this._playTone('square', 950, 1200, 0.04, 0.06, 0.36);
        this._playTone('square', 1250, 880, 0.04, 0.06, 0.48);
      }
    } else if (weaponId === 'shotgun') {
      this._playTone('sine', 135, 34, 0.22, 0.58 * atten);
      this._playNoise(0.26, 'lowpass', 3200, 280, 0.58 * atten);
      if (distance <= 0) {
        this._playNoise(0.05, 'bandpass', 1600, 1100, 0.14, 0.25, 2.0);
        this._playNoise(0.05, 'bandpass', 2000, 1400, 0.14, 0.32, 2.0);
      }
    } else if (weaponId === 'smg') {
      this._playTone('triangle', 220, 75, 0.075, 0.28 * atten);
      this._playNoise(0.075, 'bandpass', 2400, 700, 0.28 * atten, 0, 1.1);
    } else if (weaponId === 'pistol') {
      this._playTone('triangle', 260, 68, 0.1, 0.34 * atten);
      this._playNoise(0.1, 'lowpass', 3400, 500, 0.3 * atten);
    } else {
      // Assault Rifle
      this._playTone('sawtooth', 190, 52, 0.11, 0.32 * atten);
      this._playNoise(0.12, 'lowpass', 3800, 480, 0.38 * atten);
    }
  }

  playHit(headshot = false) {
    if (!this.ctx || this.ctx.state !== 'running') return;
    if (headshot) {
      this._playTone('sine', 2100, 2750, 0.075, 0.26);
      this._playTone('triangle', 3100, 2500, 0.11, 0.2, 0.02);
    } else {
      this._playTone('triangle', 1450, 720, 0.045, 0.18);
    }
  }

  playKill() {
    if (!this.ctx || this.ctx.state !== 'running') return;
    this._playTone('sine', 520, 780, 0.09, 0.2);
    this._playTone('sine', 780, 1040, 0.14, 0.22, 0.06);
  }

  playReload() {
    if (!this.ctx || this.ctx.state !== 'running') return;
    this._playNoise(0.05, 'bandpass', 1500, 900, 0.16, 0, 2.5);
    this._playTone('square', 650, 420, 0.04, 0.08, 0.02);
    this._playTone('square', 850, 1180, 0.05, 0.09, 0.75);
  }

  playJump(isPad = false) {
    if (!this.ctx || this.ctx.state !== 'running') return;
    if (isPad) {
      this._playTone('sine', 240, 880, 0.24, 0.28);
      this._playNoise(0.22, 'bandpass', 800, 2600, 0.18, 0, 1.5);
    } else {
      this._playNoise(0.07, 'lowpass', 900, 300, 0.1);
    }
  }

  playSlide() {
    if (!this.ctx || this.ctx.state !== 'running') return;
    this._playNoise(0.26, 'bandpass', 1100, 340, 0.18, 0, 1.2);
  }

  playFootstep() {
    if (!this.ctx || this.ctx.state !== 'running') return;
    this._playTone('sine', 110, 52, 0.045, 0.065);
    this._playNoise(0.04, 'lowpass', 700, 250, 0.05);
  }

  playLand(speed = 8) {
    if (!this.ctx || this.ctx.state !== 'running') return;
    const gain = Math.min(0.24, Math.max(0.06, speed * 0.015));
    this._playTone('sine', 95, 36, 0.09, gain);
    this._playNoise(0.07, 'lowpass', 520, 140, gain * 0.8);
  }

  playHurt() {
    if (!this.ctx || this.ctx.state !== 'running') return;
    this._playTone('sawtooth', 120, 48, 0.12, 0.24);
    this._playNoise(0.1, 'lowpass', 600, 180, 0.16);
  }

  playPickup() {
    if (!this.ctx || this.ctx.state !== 'running') return;
    this._playTone('sine', 660, 880, 0.08, 0.16);
    this._playTone('sine', 880, 1320, 0.12, 0.18, 0.07);
  }
}
