function randRange(min, max) {
  return min + Math.random() * (max - min);
}

export class SoundFX {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.humNode = null;
    this.noiseBuf = null;
    this.muted = false;
    this.stepAlt = 0;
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
    this.master.gain.value = 0.36;
    this.master.connect(this.ctx.destination);

    // Pre-build 0.8s white noise buffer
    const len = Math.floor(this.ctx.sampleRate * 0.8);
    this.noiseBuf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = this.noiseBuf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;

    this.startHum();
  }

  startHum() {
    if (!this.ctx || this.humNode) return;
    const osc = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    const sub = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.value = 60;
    osc2.type = 'triangle';
    osc2.frequency.value = 120.7;
    sub.type = 'sine';
    sub.frequency.value = 42;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 135;
    gain.gain.value = 0.045;
    osc.connect(filter);
    osc2.connect(filter);
    sub.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);
    osc.start();
    osc2.start();
    sub.start();
    this.humNode = { osc, osc2, sub, gain };
  }

  _noise(dur, freq, q, vol, t0 = 0, type = 'bandpass') {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime + t0;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    const f = this.ctx.createBiquadFilter();
    f.type = type;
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

  _shellCasing(t0 = 0.25) {
    const pitch = randRange(3400, 5200);
    this._tone('sine', pitch, pitch * 0.92, 0.045, 0.055, t0);
    this._tone('sine', pitch * 1.12, pitch, 0.03, 0.035, t0 + randRange(0.09, 0.14));
  }

  shoot(weaponId) {
    const j = randRange(0.92, 1.08);
    if (weaponId === 'shotgun') {
      // Boom + crack + warehouse echo + pump rack
      this._noise(0.28, 480 * j, 0.6, 0.95, 0, 'lowpass');
      this._noise(0.14, 2400 * j, 0.8, 0.5, 0, 'bandpass');
      this._tone('sawtooth', 125 * j, 28, 0.24, 0.6);
      this._noise(0.32, 700, 0.5, 0.2, 0.12, 'lowpass'); // tail
      // Pump clack-clack
      this._noise(0.06, 1100, 2.2, 0.22, 0.26);
      this._tone('square', 240, 140, 0.04, 0.14, 0.26);
      this._noise(0.06, 1600, 2.5, 0.24, 0.42);
      this._tone('square', 380, 210, 0.04, 0.16, 0.42);
      this._shellCasing(0.45);
    } else if (weaponId === 'smg') {
      // Tight punchy auto bark + bolt snap + brass ping
      this._noise(0.075, 1900 * j, 1.1, 0.48);
      this._tone('sawtooth', 240 * j, 70, 0.055, 0.28);
      this._noise(0.03, 4200 * j, 1.8, 0.22, 0.015);
      this._shellCasing(randRange(0.18, 0.28));
    } else {
      // Crisp pistol crack + slap + short tail + casing
      this._noise(0.13, 1450 * j, 0.9, 0.65);
      this._noise(0.05, 3600 * j, 1.2, 0.35);
      this._tone('sawtooth', 200 * j, 46, 0.11, 0.42);
      this._noise(0.16, 620, 0.6, 0.16, 0.07, 'lowpass');
      this._shellCasing(randRange(0.24, 0.34));
    }
  }

  dryFire() {
    this._tone('square', randRange(820, 980), 260, 0.025, 0.13);
    this._noise(0.02, 2600, 3.0, 0.12);
  }

  reload(weaponId = 'pistol') {
    if (weaponId === 'shotgun') {
      for (let i = 0; i < 3; i++) {
        this._tone('square', 340 + i * 35, 190, 0.045, 0.16, i * 0.26);
        this._noise(0.04, 1800, 2.5, 0.15, i * 0.26);
      }
      this._tone('triangle', 480, 720, 0.06, 0.2, 0.98);
    } else if (weaponId === 'smg') {
      this._noise(0.05, 1400, 2.2, 0.18, 0); // mag out
      this._tone('square', 300, 170, 0.05, 0.18, 0.02);
      this._noise(0.06, 1750, 2.4, 0.22, 0.48); // mag in
      this._tone('triangle', 460, 680, 0.06, 0.22, 0.5);
      this._noise(0.05, 2900, 2.6, 0.2, 0.85); // bolt rack
      this._tone('square', 620, 360, 0.05, 0.18, 0.86);
    } else {
      this._tone('square', 360, 210, 0.045, 0.18, 0);
      this._noise(0.045, 1500, 2.0, 0.16, 0.01);
      this._tone('triangle', 520, 760, 0.055, 0.2, 0.42);
      this._noise(0.045, 2800, 2.8, 0.2, 0.72);
    }
  }

  switchWeapon() {
    this._noise(0.05, 1600, 2.0, 0.16);
    this._tone('triangle', 320, 520, 0.045, 0.14);
  }

  hit(crit = false) {
    // Wet meaty impact + sharp bone crack
    const f = crit ? randRange(1500, 1900) : randRange(1100, 1450);
    this._tone('square', f, f * 0.55, 0.04, 0.16);
    this._noise(0.09, randRange(360, 560), 1.4, 0.42, 0, 'lowpass');
    this._noise(0.055, randRange(950, 1400), 2.2, 0.34, 0.02);
    if (crit) {
      this._noise(0.11, 2100, 1.8, 0.32, 0.01);
      this._tone('sawtooth', 160, 48, 0.09, 0.25);
    }
  }

  ricochet() {
    const start = randRange(1800, 3200);
    this._tone('sine', start, start * 0.35, 0.14, 0.08);
    this._noise(0.05, 2400, 1.6, 0.14);
  }

  crateHit() {
    this._noise(0.06, randRange(420, 620), 1.2, 0.22);
    this._tone('triangle', randRange(140, 210), 65, 0.06, 0.18);
  }

  kill(type = 'shambler') {
    // Wet ripping gore burst + bone snap + splatter drips
    const heavy = type === 'loader';
    const dur = heavy ? 0.42 : 0.26;
    this._noise(dur, heavy ? 280 : 420, 0.9, heavy ? 0.68 : 0.52, 0, 'lowpass');
    this._noise(0.14, randRange(950, 1500), 2.0, 0.42, 0.02);
    this._noise(0.12, randRange(1800, 2600), 1.5, 0.26, 0.06); // wet rip
    this._tone('sawtooth', heavy ? 140 : 210, 32, dur, heavy ? 0.48 : 0.32);
    this._tone('square', heavy ? 95 : 155, 38, 0.18, 0.24, 0.08);
    // Wet drip/splat tail
    for (let i = 0; i < (heavy ? 4 : 2); i++) {
      this._noise(0.05, randRange(650, 1300), 2.8, 0.16, 0.16 + i * randRange(0.06, 0.11));
    }
  }

  enemyTelegraph() {
    this._tone('sine', 640, 1280, 0.16, 0.12);
  }

  enemyShoot() {
    const j = randRange(0.9, 1.12);
    this._noise(0.1, 1020 * j, 1.2, 0.3);
    this._tone('sawtooth', 360 * j, 85, 0.1, 0.2);
  }

  enemyMelee() {
    this._noise(0.14, 300, 0.9, 0.44, 0, 'lowpass');
    this._noise(0.09, 1350, 1.8, 0.32, 0.02);
    this._tone('sawtooth', 135, 42, 0.16, 0.32);
  }

  hurt() {
    this._tone('sawtooth', randRange(115, 145), 38, 0.2, 0.48);
    this._noise(0.14, 280, 0.6, 0.36);
  }

  heartbeat() {
    this._tone('sine', 64, 38, 0.12, 0.22, 0);
    this._tone('sine', 58, 34, 0.1, 0.16, 0.16);
  }

  pickup(kind = 'cash') {
    if (kind === 'med') {
      this._tone('triangle', 523, 784, 0.1, 0.2, 0);
      this._tone('triangle', 784, 1046, 0.14, 0.2, 0.08);
    } else if (kind === 'ammo') {
      this._noise(0.05, 1800, 2.0, 0.18, 0);
      this._tone('square', 440, 660, 0.06, 0.16, 0.03);
    } else {
      this._tone('square', randRange(740, 820), 1180, 0.06, 0.14, 0);
      this._tone('square', 1180, 1560, 0.09, 0.13, 0.055);
    }
  }

  buy() {
    this._tone('triangle', 587, 880, 0.07, 0.24, 0);
    this._tone('triangle', 880, 1175, 0.12, 0.24, 0.06);
    this._tone('sine', 1760, 2349, 0.16, 0.12, 0.12);
  }

  shopError() {
    this._tone('sawtooth', 170, 130, 0.12, 0.18, 0);
    this._tone('sawtooth', 135, 105, 0.14, 0.18, 0.09);
  }

  shopHover() {
    this._tone('square', 720, 820, 0.02, 0.05);
  }

  wave() {
    this._tone('sawtooth', 165, 220, 0.38, 0.22, 0);
    this._tone('sawtooth', 220, 155, 0.48, 0.22, 0.34);
    this._tone('square', 330, 440, 0.2, 0.1, 0.08);
  }

  jump() {
    this._noise(0.06, 420, 1.0, 0.14);
    this._tone('triangle', 120, 220, 0.08, 0.12);
  }

  land() {
    this._noise(0.08, 260, 0.9, 0.22);
    this._tone('sine', 95, 42, 0.09, 0.2);
  }

  step() {
    this.stepAlt = 1 - this.stepAlt;
    const f = this.stepAlt ? randRange(260, 340) : randRange(360, 450);
    this._noise(0.045, f, 1.5, 0.13);
    this._tone('triangle', f * 0.4, 60, 0.03, 0.06);
  }
}
