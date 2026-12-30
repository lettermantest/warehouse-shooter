export class SoundFX {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.humNode = null;
    this.noiseBuf = null;
    this.muted = false;
  }

  unlock() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.35;
    this.master.connect(this.ctx.destination);

    // Pre-build short noise buffer
    const len = Math.floor(this.ctx.sampleRate * 0.5);
    this.noiseBuf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = this.noiseBuf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;

    this.startHum();
  }

  startHum() {
    if (!this.ctx || this.humNode) return;
    const osc = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.value = 60;
    osc2.type = 'triangle';
    osc2.frequency.value = 120.4;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 140;
    gain.gain.value = 0.04;
    osc.connect(filter);
    osc2.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);
    osc.start();
    osc2.start();
    this.humNode = { osc, osc2, gain };
  }

  _noise(dur, freq, q, vol, t0 = 0) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime + t0;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    const f = this.ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.setValueAtTime(freq, t);
    f.Q.value = q;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(f);
    f.connect(g);
    g.connect(this.master);
    src.start(t);
    src.stop(t + dur);
  }

  _tone(type, f1, f2, dur, vol, t0 = 0) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime + t0;
    const osc = this.ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(f1, t);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, f2), t + dur);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(g);
    g.connect(this.master);
    osc.start(t);
    osc.stop(t + dur);
  }

  shoot(weaponId) {
    if (weaponId === 'shotgun') {
      this._noise(0.22, 650, 0.7, 0.9);
      this._tone('sawtooth', 140, 32, 0.18, 0.55);
    } else if (weaponId === 'smg') {
      this._noise(0.07, 1700, 1.1, 0.45);
      this._tone('square', 220, 65, 0.06, 0.25);
    } else {
      this._noise(0.12, 1300, 0.9, 0.65);
      this._tone('sawtooth', 190, 48, 0.1, 0.4);
    }
  }

  dryFire() {
    this._tone('square', 900, 300, 0.03, 0.12);
  }

  reload() {
    this._tone('square', 360, 220, 0.05, 0.18, 0);
    this._tone('triangle', 520, 740, 0.06, 0.18, 0.18);
  }

  hit() {
    this._tone('square', 1400, 900, 0.04, 0.18);
  }

  kill() {
    this._noise(0.14, 520, 0.8, 0.35);
    this._tone('sawtooth', 260, 55, 0.15, 0.25);
  }

  enemyShoot() {
    this._noise(0.09, 980, 1.2, 0.3);
    this._tone('sawtooth', 320, 90, 0.09, 0.18);
  }

  hurt() {
    this._tone('sawtooth', 130, 45, 0.18, 0.45);
    this._noise(0.12, 300, 0.6, 0.35);
  }

  pickup() {
    this._tone('square', 660, 990, 0.09, 0.16, 0);
    this._tone('square', 990, 1320, 0.1, 0.16, 0.07);
  }

  buy() {
    this._tone('triangle', 587, 880, 0.08, 0.25, 0);
    this._tone('triangle', 880, 1175, 0.14, 0.25, 0.07);
  }

  wave() {
    this._tone('sawtooth', 180, 220, 0.35, 0.2, 0);
    this._tone('sawtooth', 220, 165, 0.45, 0.2, 0.35);
  }

  step() {
    this._noise(0.045, 320, 1.4, 0.12);
  }
}
