// ---------------------------------------------------------------------------
//  Stadium sound. The referee's whistle, the kicks, the saves and the little
//  clicks of the menus are synthesised here with the Web Audio API; the crowd
//  and the goal celebration are the two real recordings kept beside the page in
//  icons/, which is what the person asked for.
// ---------------------------------------------------------------------------

// The recordings, written exactly as they sit on disk: the extension has to
// match the real file (the goal one is GOL.mp3, in capital letters) and a space
// in a name becomes %20 in the address.
const AMBIENTE_URL = './icons/ambiente.mp3';
const GOL_URL = './icons/GOL.mp3';
const AMBIENTE_VOLUME = 0.42;   // a murmur under the game, never over the whistle
const GOL_VOLUME = 0.9;

export class StadiumAudio {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.enabled = true;
    this.excitement = 0.12;      // 0 quiet .. 1 roaring
    this._noise = null;
    this.started = false;
    this.ambienteEl = null;      // <audio> with the stadium, playing on a loop
    this.golEl = null;           // <audio> with the goal celebration
    this.ambienteSonando = false;
    this._ambienteReintento = null;
    this._ambientePulso = 0;
    this._ultimoRugido = 0;      // so the net under the goal file can't double up
  }

  // Browsers only allow audio after a gesture, so this is called on the first
  // key press / tap / button press.
  unlock() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    try {
      this.ctx = new AC();
    } catch (e) {
      this.ctx = null;
      return;
    }
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.85;
    this.master.connect(this.ctx.destination);
    this._media();
    this.started = true;
  }

  _noiseBuffer(seconds) {
    const sr = this.ctx.sampleRate;
    const len = Math.floor(sr * seconds);
    const buf = this.ctx.createBuffer(1, len, sr);
    const d = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      last = 0.97 * last + 0.03 * white;   // brown-ish noise: soft like a crowd
      d[i] = last * 3.2;
    }
    return buf;
  }

  // The crowd and the goal are the two recordings kept beside the page. They are
  // plain <audio> elements: the browser streams the file, loops it, and stops it
  // the moment the match ends - nothing is decoded or mixed here.
  _media() {
    if (!this.ambienteEl) {
      const a = new Audio(AMBIENTE_URL);
      a.loop = true;
      a.preload = 'auto';
      a.volume = AMBIENTE_VOLUME;
      a.muted = !this.enabled;
      this.ambienteEl = a;
    }
    if (!this.golEl) {
      const g = new Audio(GOL_URL);
      g.preload = 'auto';
      g.volume = GOL_VOLUME;
      g.muted = !this.enabled;
      // If the file can't be decoded, the celebration still makes a noise.
      g.addEventListener('error', () => this._rugidoSintetico());
      this.golEl = g;
    }
  }

  // The stadium comes up when a match starts: from the beginning, on a loop,
  // and it stays for the whole match.
  ambienteOn() {
    this._media();
    const a = this.ambienteEl;
    if (!a) return;
    this.ambienteSonando = true;
    a.loop = true;
    a.muted = !this.enabled;
    a.volume = this.volumenAmbiente();
    try { a.currentTime = 0; } catch (e) { /* todavía no ha cargado el archivo */ }
    const play = a.play();
    if (play && play.catch) {
      play.catch(() => {
        // A browser may refuse to start a sound on its own. The next tap of the
        // person tries again instead of leaving the match in silence.
        if (this._ambienteReintento) return;
        this._ambienteReintento = () => {
          this._ambienteReintento = null;
          if (!this.ambienteSonando || !this.enabled) return;
          const otra = a.play();
          if (otra && otra.catch) otra.catch(() => {});
        };
        document.addEventListener('pointerdown', this._ambienteReintento, { once: true });
      });
    }
  }

  // The final whistle, or the person leaving: the stand falls silent at once.
  ambienteOff() {
    this.ambienteSonando = false;
    if (this._ambienteReintento) {
      document.removeEventListener('pointerdown', this._ambienteReintento);
      this._ambienteReintento = null;
    }
    const a = this.ambienteEl;
    if (!a) return;
    try { a.pause(); } catch (e) { /* no estaba sonando */ }
    try { a.currentTime = 0; } catch (e) { /* no ha cargado el archivo */ }
  }

  // The crowd swells a little with the excitement of the moment.
  volumenAmbiente() {
    return AMBIENTE_VOLUME * (0.85 + this.excitement * 0.45);
  }

  // The recording replaces the synthesised murmur, so excitement now only turns
  // the crowd up or down with the moment (a goal, a shoot-out).
  setExcitement(v) {
    this.excitement = Math.max(0, Math.min(1, v));
    if (this.ambienteEl) this.ambienteEl.volume = this.volumenAmbiente();
  }

  setEnabled(on) {
    this.enabled = on;
    if (this.master) this.master.gain.value = on ? 0.85 : 0;
    // the recordings are outside the Web Audio graph, so they are muted here
    if (this.ambienteEl) {
      this.ambienteEl.muted = !on;
      if (!on) {
        try { this.ambienteEl.pause(); } catch (e) { /* no estaba sonando */ }
      } else if (this.ambienteSonando) {
        const play = this.ambienteEl.play();
        if (play && play.catch) play.catch(() => {});
      }
    }
    if (this.golEl) this.golEl.muted = !on;
  }

  _env(node, time, peak, attack, decay) {
    const g = node.gain;
    g.cancelScheduledValues(time);
    g.setValueAtTime(0.0001, time);
    g.linearRampToValueAtTime(peak, time + attack);
    g.exponentialRampToValueAtTime(0.0001, time + attack + decay);
  }

  whistle(kind = 'short') {
    if (!this.ctx || !this.enabled) return;
    const ctx = this.ctx;
    const t0 = ctx.currentTime + 0.01;
    const blasts = kind === 'final' ? [0, 0.22, 0.44] : kind === 'double' ? [0, 0.16] : [0];
    for (const off of blasts) {
      const t = t0 + off;
      const dur = kind === 'final' ? 0.5 : 0.13;
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(2350, t);
      osc.frequency.linearRampToValueAtTime(2500, t + dur * 0.5);
      const vib = ctx.createOscillator();
      vib.frequency.value = 32;
      const vibGain = ctx.createGain();
      vibGain.gain.value = 120;
      vib.connect(vibGain).connect(osc.frequency);
      const g = ctx.createGain();
      this._env(g, t, 0.22, 0.012, dur);
      osc.connect(g).connect(this.master);
      osc.start(t); vib.start(t);
      osc.stop(t + dur + 0.15);
      vib.stop(t + dur + 0.15);
      // a little breath noise on top of the pea whistle
      const n = ctx.createBufferSource();
      n.buffer = this._noiseBuffer(0.3);
      const nf = ctx.createBiquadFilter();
      nf.type = 'bandpass'; nf.frequency.value = 2400; nf.Q.value = 3;
      const ng = ctx.createGain();
      this._env(ng, t, 0.06, 0.01, dur);
      n.connect(nf).connect(ng).connect(this.master);
      n.start(t); n.stop(t + dur + 0.2);
    }
  }

  kick(power = 0.6) {
    if (!this.ctx || !this.enabled) return;
    const ctx = this.ctx;
    const t = ctx.currentTime + 0.005;
    // dry thump
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(150 + 60 * power, t);
    osc.frequency.exponentialRampToValueAtTime(58, t + 0.11);
    const og = ctx.createGain();
    this._env(og, t, 0.28 + 0.3 * power, 0.004, 0.13);
    osc.connect(og).connect(this.master);
    osc.start(t); osc.stop(t + 0.25);
    // the slap of the boot on the leather
    const n = ctx.createBufferSource();
    n.buffer = this._noiseBuffer(0.2);
    const nf = ctx.createBiquadFilter();
    nf.type = 'bandpass'; nf.frequency.value = 1300 + 900 * power; nf.Q.value = 1.1;
    const ng = ctx.createGain();
    this._env(ng, t, 0.18 + 0.22 * power, 0.002, 0.06);
    n.connect(nf).connect(ng).connect(this.master);
    n.start(t); n.stop(t + 0.2);
  }

  // The click of a camera shutter, for the signing: a short bright burst of
  // noise (the mirror) and a lower tick (the shutter closing) - twice.
  shutter() {
    if (!this.ctx || !this.enabled) return;
    const ctx = this.ctx;
    const t0 = ctx.currentTime + 0.004;
    [0, 0.075].forEach((desfase, i) => {
      const t = t0 + desfase;
      const n = ctx.createBufferSource();
      n.buffer = this._noiseBuffer(0.12);
      const f = ctx.createBiquadFilter();
      f.type = 'bandpass';
      f.frequency.value = i === 0 ? 3400 : 2100;
      f.Q.value = 1.6;
      const g = ctx.createGain();
      this._env(g, t, i === 0 ? 0.22 : 0.14, 0.001, i === 0 ? 0.045 : 0.06);
      n.connect(f).connect(g).connect(this.master);
      n.start(t); n.stop(t + 0.14);
      const golpe = ctx.createOscillator();
      golpe.type = 'triangle';
      golpe.frequency.setValueAtTime(i === 0 ? 420 : 260, t);
      golpe.frequency.exponentialRampToValueAtTime(90, t + 0.06);
      const g2 = ctx.createGain();
      this._env(g2, t, 0.12, 0.001, 0.055);
      golpe.connect(g2).connect(this.master);
      golpe.start(t); golpe.stop(t + 0.1);
    });
  }

  // The stamp hitting the contract: a heavy thump of the desk, the slap of the
  // paper, and the ring of the official seal over it.
  sello() {
    if (!this.ctx || !this.enabled) return;
    const ctx = this.ctx;
    const t = ctx.currentTime + 0.004;
    // el golpe en la mesa
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(128, t);
    osc.frequency.exponentialRampToValueAtTime(48, t + 0.18);
    const g = ctx.createGain();
    this._env(g, t, 0.42, 0.004, 0.26);
    osc.connect(g).connect(this.master);
    osc.start(t); osc.stop(t + 0.32);
    // el papel que se aplasta
    const n = ctx.createBufferSource();
    n.buffer = this._noiseBuffer(0.16);
    const f = ctx.createBiquadFilter();
    f.type = 'bandpass'; f.frequency.value = 1500; f.Q.value = 0.9;
    const ng = ctx.createGain();
    this._env(ng, t, 0.16, 0.001, 0.09);
    n.connect(f).connect(ng).connect(this.master);
    n.start(t); n.stop(t + 0.2);
    // el timbre del sello oficial, dos notas limpias que se apagan
    [1320, 1980].forEach((frec, i) => {
      const o = ctx.createOscillator();
      o.type = 'sine';
      o.frequency.value = frec;
      const og = ctx.createGain();
      this._env(og, t + 0.01, 0.075 / (i + 1), 0.006, 0.9 - i * 0.3);
      o.connect(og).connect(this.master);
      o.start(t); o.stop(t + 1.2);
    });
  }

  // A burst of cameras: several shutters close together, as in a photo call.
  rafaga() {
    if (!this.ctx || !this.enabled) return;
    const ctx = this.ctx;
    const t0 = ctx.currentTime + 0.01;
    const cuantos = 3 + Math.floor(Math.random() * 3);
    for (let i = 0; i < cuantos; i++) {
      const t = t0 + i * (0.055 + Math.random() * 0.055);
      const n = ctx.createBufferSource();
      n.buffer = this._noiseBuffer(0.1);
      const f = ctx.createBiquadFilter();
      f.type = 'bandpass';
      f.frequency.value = 2500 + Math.random() * 1900;
      f.Q.value = 1.5;
      const g = ctx.createGain();
      this._env(g, t, 0.07, 0.001, 0.05);
      n.connect(f).connect(g).connect(this.master);
      n.start(t); n.stop(t + 0.13);
      const c = ctx.createOscillator();
      c.type = 'triangle';
      c.frequency.setValueAtTime(300 + Math.random() * 170, t);
      c.frequency.exponentialRampToValueAtTime(88, t + 0.05);
      const cg = ctx.createGain();
      this._env(cg, t, 0.06, 0.001, 0.06);
      c.connect(cg).connect(this.master);
      c.start(t); c.stop(t + 0.1);
    }
  }

  post() {
    if (!this.ctx || !this.enabled) return;
    const ctx = this.ctx;
    const t = ctx.currentTime + 0.005;
    [1180, 1790, 2540].forEach((f, i) => {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = f;
      const g = ctx.createGain();
      this._env(g, t, 0.20 / (i + 1), 0.002, 0.55 - i * 0.12);
      osc.connect(g).connect(this.master);
      osc.start(t); osc.stop(t + 0.8);
    });
  }

  save() {
    if (!this.ctx || !this.enabled) return;
    const ctx = this.ctx;
    const t = ctx.currentTime + 0.005;
    const n = ctx.createBufferSource();
    n.buffer = this._noiseBuffer(0.4);
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass'; f.frequency.value = 900;
    const g = ctx.createGain();
    this._env(g, t, 0.28, 0.005, 0.16);
    n.connect(f).connect(g).connect(this.master);
    n.start(t); n.stop(t + 0.5);
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(220, t);
    osc.frequency.exponentialRampToValueAtTime(90, t + 0.15);
    const og = ctx.createGain();
    this._env(og, t, 0.18, 0.004, 0.15);
    osc.connect(og).connect(this.master);
    osc.start(t); osc.stop(t + 0.3);
  }

  // A goal: the stand bursts with the real recording from icons/ (GOL.mp3),
  // once, from the top. The synthesised roar is gone; the whistle and the kick
  // are exactly as they were.
  goalRoar() {
    this._media();
    const g = this.golEl;
    if (!g) return;
    g.muted = !this.enabled;
    try { g.currentTime = 0; } catch (e) { /* todavía no ha cargado el archivo */ }
    const play = g.play();
    if (play && play.catch) play.catch(() => this._rugidoSintetico());
  }

  // A net under the recording: a swell of noise, only heard when GOL.mp3 cannot
  // be played. It waits a moment after the last one so the file and the net
  // never sound together.
  _rugidoSintetico() {
    if (!this.ctx || !this.enabled) return;
    const ahora = this.ctx.currentTime;
    if (this._ultimoRugido && ahora - this._ultimoRugido < 1.5) return;
    this._ultimoRugido = ahora;
    const ctx = this.ctx;
    const t = ahora + 0.02;
    const n = ctx.createBufferSource();
    n.buffer = this._noiseBuffer(3.0);
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.setValueAtTime(600, t);
    f.frequency.linearRampToValueAtTime(2600, t + 0.5);
    f.frequency.linearRampToValueAtTime(900, t + 2.8);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.42, t + 0.4);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 3.0);
    n.connect(f); f.connect(g); g.connect(this.master);
    n.start(t); n.stop(t + 3.1);
  }

  ui() {
    if (!this.ctx || !this.enabled) return;
    const ctx = this.ctx;
    const t = ctx.currentTime + 0.005;
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(660, t);
    osc.frequency.exponentialRampToValueAtTime(990, t + 0.06);
    const g = ctx.createGain();
    this._env(g, t, 0.08, 0.004, 0.09);
    osc.connect(g).connect(this.master);
    osc.start(t); osc.stop(t + 0.2);
  }

  // The crowd is a recording now, so there is nothing to synthesise while the
  // match runs. All this does is keep the loop alive: a phone that was taken
  // over by a call or another app comes back with the sound paused.
  tick(dt = 0.016) {
    const a = this.ambienteEl;
    if (!a || !this.ambienteSonando) return;
    this._ambientePulso += Number(dt) || 0;
    if (this._ambientePulso < 1) return;
    this._ambientePulso = 0;
    if (!a.paused) return;
    const play = a.play();
    if (play && play.catch) play.catch(() => {});
  }
}
