// ---------------------------------------------------------------------------
//  The manager on the touchline.
//
//  He stands in the technical area in front of the near touchline, on the
//  apron of grass beside the pitch, halfway along it. His head is the round
//  photo the person saved in the coach creator (localStorage "fifaToni.coach.v1"),
//  so his portrait is drawn straight from that PNG.
//
//  Three moods, driven by the match itself:
//    calma   - he wanders sideways inside the technical area and gives the
//              team instructions with his hands, pointing at the pitch
//    gol     - OUR goal: he sprints a few steps along the line, arms up, with
//              sparkles around him
//    enfado  - the RIVAL scores: hands on his head, shaking with anger
//
//  Nothing here touches the ball, the players or the controls: the coach is
//  drawing only, plus its own little timers.
// ---------------------------------------------------------------------------

import { CFG, clamp } from './config.js';

const COACH_KEY = 'fifaToni.coach.v1';

// rounded rectangle that also works where ctx.roundRect is missing
function rr(ctx, x, y, w, h, r) {
  const rad = Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2);
  ctx.beginPath();
  if (ctx.roundRect) ctx.roundRect(x, y, w, h, rad);
  else ctx.rect(x, y, w, h);
}

export class BenchCoach {
  constructor() {
    this.nombre = '';
    this.faceUrl = '';
    this.img = null;
    this.imgOk = false;
    this.perfilLeido = false;

    this.t = 0;                     // seconds since he was born
    this.paso = 0;                  // walking clock, for his steps
    this.x = CFG.pitch.length * 0.5; // metres along the touchline
    this.objetivo = this.x;         // where he is wandering to
    this.espera = 1.2;              // seconds before he picks a new spot
    this.estado = 'calma';          // calma | gol | enfado
    this.timer = 0;                 // seconds left in gol / enfado
    this.dirCarrera = 1;            // which way he runs when we score
    this.sparks = [];               // the little sparks of a celebration
    this.saludo = 0;                // a small point-at-the-pitch gesture
    this.tvFin = 0;                 // milliseconds left in the bench close-up
    this.tvGol = false;             // was the goal that opened it ours?
    this.tvConfeti = null;          // the confetti of the close-up, made once
    this.cargarPerfil(true);
  }

  // ------------------------------------------------------------- the portrait
  cargarPerfil(force = false) {
    if (this.perfilLeido && !force) return;
    this.perfilLeido = true;
    let guardado = null;
    try {
      const crudo = window.localStorage.getItem(COACH_KEY);
      if (crudo) guardado = JSON.parse(crudo);
    } catch (e) {
      guardado = null;             // a full or disabled store just means no photo
    }
    const nombre = guardado && typeof guardado.name === 'string' ? guardado.name : '';
    const cara = guardado && typeof guardado.face === 'string' ? guardado.face : '';
    this.nombre = nombre;
    if (!cara) {
      this.faceUrl = '';
      this.img = null;
      this.imgOk = false;
      return;
    }
    if (cara === this.faceUrl && this.img) return;
    this.faceUrl = cara;
    this.imgOk = false;
    const img = new Image();
    img.onload = () => { this.imgOk = true; };
    img.onerror = () => { this.imgOk = false; };
    img.src = cara;
    this.img = img;
  }

  // a fresh match: back to calm, standing at the halfway line
  nuevoPartido() {
    this.cargarPerfil(true);
    this.estado = 'calma';
    this.timer = 0;
    this.tvFin = 0;
    this.sparks.length = 0;
    this.x = CFG.pitch.length * 0.5;
    this.objetivo = this.x;
    this.espera = 1.4;
  }

  // our goal, or theirs
  reaccionar(golNuestro) {
    this.cargarPerfil();
    this.abrirCamaraTV(golNuestro);
    if (golNuestro) {
      if (this.estado !== 'gol') this.sparks.length = 0;
      this.estado = 'gol';
      this.timer = 3.9;
      this.dirCarrera = this.x < CFG.pitch.length * 0.5 ? -1 : 1;
      for (let i = 0; i < 30; i++) {
        const a = -Math.PI * (0.15 + Math.random() * 0.7);
        const v = 0.5 + Math.random() * 1.0;
        this.sparks.push({
          ox: (Math.random() - 0.5) * 0.22,
          oy: -0.95 - Math.random() * 0.2,
          vx: Math.cos(a) * v * 0.55,
          vy: Math.sin(a) * v,
          edad: 0,
          vida: 0.7 + Math.random() * 0.8,
          r: 0.018 + Math.random() * 0.030,
          tono: Math.random() < 0.45 ? '255,236,140' : '255,178,72'
        });
      }
    } else {
      this.estado = 'enfado';
      this.timer = 3.4;
    }
  }

  // --------------------------------------------------------------- behaviour
  update(dt) {
    this.t += dt;
    this.paso += dt;

    if (this.timer > 0) {
      this.timer = Math.max(0, this.timer - dt);
      if (this.timer === 0) this.estado = 'calma';
    }

    const centro = CFG.pitch.length * 0.5;
    const lado = 10.5;                       // how far he may roam from the middle

    if (this.estado === 'gol') {
      // a few happy steps along the touchline, slowing down as he settles
      const prisa = clamp(this.timer / 3.9, 0, 1);
      this.x += dt * 5.6 * prisa * this.dirCarrera;
      this.x = clamp(this.x, centro - lado, centro + lado);
      if (this.x <= centro - lado || this.x >= centro + lado) this.dirCarrera *= -1;
    } else if (this.estado === 'enfado') {
      // he stays put and shakes
      this.x += Math.sin(this.t * 22) * dt * 0.35;
      this.x = clamp(this.x, centro - lado, centro + lado);
    } else {
      this.espera -= dt;
      if (this.espera <= 0) {
        this.espera = 1.8 + Math.random() * 2.4;
        this.objetivo = centro + (Math.random() - 0.5) * lado * 1.7;
      }
      const dx = this.objetivo - this.x;
      const v = 1.15;                        // m/s: an idle stroll
      if (Math.abs(dx) > 0.08) this.x += Math.sign(dx) * Math.min(Math.abs(dx), v * dt);
    }

    // sparks
    for (let i = this.sparks.length - 1; i >= 0; i--) {
      const s = this.sparks[i];
      s.edad += dt;
      if (s.edad >= s.vida) { this.sparks.splice(i, 1); continue; }
      s.ox += s.vx * dt;
      s.oy += s.vy * dt;
      s.vy += 2.1 * dt;                      // they fall back down
      s.vx *= 1 - 0.9 * dt;
    }
  }

  // ----------------------------------------------------------------- drawing
  draw(ctx, view) {
    if (this.img && !this.imgOk && this.img.complete && this.img.naturalWidth) this.imgOk = true;

    const centro = CFG.pitch.length * 0.5;
    const px = view.px(this.x);
    const nearY = view.py(CFG.pitch.width);   // the near touchline, at the bottom
    // Algo más bajo que antes (2.05 en vez de 2.60 veces un jugador), con un
    // mínimo en píxeles para que en un móvil su cara siga leyéndose.
    const H = Math.max(48, view.playerH * 2.05);
    // Los pies, lo más abajo que quepan, pero siempre por debajo de la línea de
    // banda: la cabeza queda en feetY - H, así que nunca sube al césped y en un
    // móvil no tapa el centro del campo. Si la pantalla es muy baja, antes se
    // recorta el muñeco por abajo que dejarle invadir el campo.
    const piesBanda = Math.min(nearY + view.playerH * 1.45, view.h - Math.max(3, H * 0.10));
    const feetY = Math.max(piesBanda, nearY + H);
    const prof = view.depthScale / Math.max(0.0001, view.scaleX);
    const kit = this.color || '#cf2f2f';

    // ---- the technical area: a chalked box on the apron, and a dark mat
    const ax0 = view.px(Math.max(0, centro - 11.5));
    const ax1 = view.px(Math.min(CFG.pitch.length, centro + 11.5));
    const ay0 = nearY + Math.max(1.5, view.playerH * 0.10);
    const ay1 = Math.min(view.h - 2, feetY + H * 0.26);
    ctx.save();
    ctx.fillStyle = 'rgba(6,20,12,0.20)';
    ctx.fillRect(ax0, ay0, ax1 - ax0, ay1 - ay0);
    ctx.strokeStyle = 'rgba(255,255,255,0.26)';
    ctx.lineWidth = Math.max(1, view.scaleX * 0.05);
    ctx.setLineDash([Math.max(3, view.scaleX * 0.6), Math.max(2.5, view.scaleX * 0.45)]);
    ctx.strokeRect(ax0, ay0, ax1 - ax0, ay1 - ay0);
    ctx.setLineDash([]);
    ctx.restore();

    // ---- his shadow on the apron
    ctx.save();
    ctx.fillStyle = 'rgba(4,22,12,0.34)';
    ctx.beginPath();
    ctx.ellipse(px, feetY, H * 0.24, H * 0.24 * prof + 1.2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // ---- where his body is this frame
    const hop = this.estado === 'gol' ? Math.abs(Math.sin(this.t * 7.5)) * H * 0.075 : 0;
    const temblor = this.estado === 'enfado' ? Math.sin(this.t * 24) * H * 0.012 : 0;
    const inclina = this.estado === 'gol' ? -0.06 : this.estado === 'enfado' ? 0.04 : 0;
    const caminando = this.estado === 'calma' ? 1 : 0;
    const swing = Math.sin(this.paso * (caminando ? 4.4 : 9)) * (caminando ? 0.10 : 0.16);

    ctx.save();
    ctx.translate(px + temblor, feetY - hop);
    ctx.scale(H, H);
    ctx.rotate(inclina);

    const traje = '#1e2734';
    const trajeLuz = '#313d50';
    const trajeSombra = '#141b25';

    // ---- legs (dark trousers), one behind the other
    const pierna = (lado) => {
      const sx = lado * 0.052;
      const rodilla = { x: sx + swing * lado * 0.55, y: -0.235 };
      const pie = { x: sx + swing * lado * 1.5, y: -0.012 };
      ctx.strokeStyle = lado > 0 ? trajeLuz : traje;
      ctx.lineWidth = 0.072;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(sx, -0.46);
      ctx.lineTo(rodilla.x, rodilla.y);
      ctx.lineTo(pie.x, pie.y);
      ctx.stroke();
      // a shine down the trouser leg
      ctx.strokeStyle = 'rgba(255,255,255,0.07)';
      ctx.lineWidth = 0.02;
      ctx.beginPath();
      ctx.moveTo(sx + 0.012, -0.44);
      ctx.lineTo(rodilla.x + 0.012, rodilla.y);
      ctx.stroke();
      // shoe
      ctx.fillStyle = '#0b0e13';
      ctx.beginPath();
      ctx.ellipse(pie.x + 0.012, pie.y, 0.052, 0.020, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.16)';
      ctx.beginPath();
      ctx.ellipse(pie.x + 0.004, pie.y - 0.008, 0.030, 0.008, 0, 0, Math.PI * 2);
      ctx.fill();
    };
    pierna(-1);

    // ---- jacket
    const g = ctx.createLinearGradient(-0.16, -0.8, 0.16, -0.4);
    g.addColorStop(0, trajeLuz);
    g.addColorStop(0.5, traje);
    g.addColorStop(1, trajeSombra);
    ctx.fillStyle = g;
    rr(ctx, -0.152, -0.80, 0.304, 0.37, 0.055);
    ctx.fill();

    // shirt and tie in the club's colour
    ctx.fillStyle = '#f4f6fa';
    ctx.beginPath();
    ctx.moveTo(-0.045, -0.80);
    ctx.lineTo(0, -0.70);
    ctx.lineTo(0.045, -0.80);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = kit;
    ctx.beginPath();
    ctx.moveTo(-0.016, -0.78);
    ctx.lineTo(0.016, -0.78);
    ctx.lineTo(0.010, -0.60);
    ctx.lineTo(-0.010, -0.60);
    ctx.closePath();
    ctx.fill();
    // lapels
    ctx.fillStyle = 'rgba(255,255,255,0.10)';
    ctx.beginPath();
    ctx.moveTo(-0.056, -0.80);
    ctx.lineTo(-0.012, -0.68);
    ctx.lineTo(-0.070, -0.62);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(0.056, -0.80);
    ctx.lineTo(0.012, -0.68);
    ctx.lineTo(0.070, -0.62);
    ctx.closePath();
    ctx.fill();
    // jacket hem and a button
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.fillRect(-0.152, -0.455, 0.304, 0.022);
    ctx.fillStyle = '#c9a24a';
    ctx.beginPath();
    ctx.arc(0, -0.545, 0.011, 0, Math.PI * 2);
    ctx.fill();

    // ---- arms: the mood decides where the hands go
    const brazo = (lado) => {
      const hombro = { x: lado * 0.132, y: -0.755 };
      let codo;
      let mano;
      if (this.estado === 'gol') {
        const onda = Math.sin(this.t * 9 + (lado > 0 ? 0 : 1.3)) * 0.035;
        codo = { x: lado * 0.34, y: -0.94 + onda };
        mano = { x: lado * 0.30 + onda * 0.5, y: -1.55 - onda };
      } else if (this.estado === 'enfado') {
        const onda = Math.sin(this.t * 17 + (lado > 0 ? 0.6 : 0)) * 0.018;
        codo = { x: lado * 0.42, y: -0.86 + onda };
        mano = { x: lado * 0.30, y: -1.10 + onda };
      } else {
        // calm: one hand sweeps out towards the pitch, the other rests
        const onda = Math.sin(this.t * 1.7 + (lado > 0 ? 0 : 2.1));
        codo = { x: lado * 0.175, y: -0.635 + onda * 0.02 };
        mano = { x: lado * 0.215 + onda * 0.05, y: -0.52 - onda * 0.05 };
      }
      ctx.strokeStyle = lado > 0 ? trajeLuz : traje;
      ctx.lineWidth = 0.058;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(hombro.x, hombro.y);
      ctx.lineTo(codo.x, codo.y);
      ctx.lineTo(mano.x, mano.y);
      ctx.stroke();
      // hand
      ctx.fillStyle = '#e8b98d';
      ctx.beginPath();
      ctx.arc(mano.x, mano.y, 0.026, 0, Math.PI * 2);
      ctx.fill();
    };
    brazo(-1);

    // ---- head: the person's saved photo, clipped to a circle.
    //      Proporciones de caricatura: la cabeza es mucho más grande que antes
    //      y se apoya directamente en los hombros, así que la foto se ve.
    const headR = 0.300;
    const headY = -1.045;
    ctx.save();
    ctx.beginPath();
    ctx.arc(0, headY, headR * 1.02, 0, Math.PI * 2);
    ctx.closePath();
    ctx.fillStyle = '#e8b98d';
    ctx.fill();
    if (this.imgOk && this.img) {
      ctx.clip();
      const side = Math.max(this.img.naturalWidth || 1, this.img.naturalHeight || 1);
      const dw = (this.img.naturalWidth || side) / side;
      const dh = (this.img.naturalHeight || side) / side;
      ctx.drawImage(this.img,
        -headR * dw, headY - headR * dh,
        headR * 2 * dw, headR * 2 * dh);
    } else {
      // no photo saved yet: a neat silhouette with hair and a hint of a face
      ctx.fillStyle = '#2a2f38';
      ctx.beginPath();
      ctx.arc(0, headY - headR * 0.16, headR * 1.02, Math.PI * 1.02, Math.PI * 2.02);
      ctx.fill();
      ctx.fillStyle = 'rgba(20,16,14,0.55)';
      ctx.beginPath();
      ctx.arc(-headR * 0.3, headY + headR * 0.06, headR * 0.10, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(headR * 0.3, headY + headR * 0.06, headR * 0.10, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    // rim, so the round portrait always reads against the grass: 3 px of white
    // tight against the photo and 3 px of gold outside it. The body is drawn at
    // a scale of H, so a width of 3 / H is exactly three real pixels.
    const aro = 3 / H;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = aro;
    ctx.beginPath();
    ctx.arc(0, headY, headR + aro * 0.5, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = '#f0c95a';
    ctx.lineWidth = aro;
    ctx.beginPath();
    ctx.arc(0, headY, headR + aro * 1.5, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(0,0,0,0.45)';
    ctx.lineWidth = aro * 0.55;
    ctx.beginPath();
    ctx.arc(0, headY, headR + aro * 2.3, 0, Math.PI * 2);
    ctx.stroke();

    // ---- the near arm in front of the jacket
    brazo(1);
    pierna(1);

    // ---- anger: two puffs of steam by his ears
    if (this.estado === 'enfado') {
      const puf = 0.5 + 0.5 * Math.sin(this.t * 18);
      ctx.fillStyle = `rgba(255,120,90,${0.18 + puf * 0.25})`;
      for (const lado of [-1, 1]) {
        ctx.beginPath();
        ctx.arc(lado * (headR + 0.055), headY - headR * 0.55 - puf * 0.02, 0.026 + puf * 0.012, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // ---- celebration sparkles
    for (const s of this.sparks) {
      const a = 1 - s.edad / s.vida;
      if (a <= 0) continue;
      ctx.fillStyle = `rgba(${s.tono},${a * 0.95})`;
      ctx.beginPath();
      ctx.arc(s.ox, s.oy, s.r * (0.5 + a * 0.9), 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();

    // ---- la cámara de banquillo: el primer plano del gol
    this.pintarCamaraTV(ctx, view);
  }

  // --------------------------------------------- la cámara de banquillo (TV)
  // Every goal, ours or theirs, puts the manager in close-up for 3.5 seconds in
  // the bottom left corner, like the bench camera of a TV broadcast. The clock
  // runs on performance.now(), so the shot lasts 3.5 s even if the match
  // freezes for a moment while the goal is being celebrated.
  abrirCamaraTV(golNuestro) {
    const ahora = (typeof performance !== 'undefined' && performance.now)
      ? performance.now()
      : Date.now();
    this.tvFin = ahora + 3500;
    this.tvGol = !!golNuestro;
    if (!this.tvConfeti) this.tvConfeti = this.confetiDeTV();
  }

  // the confetti of the close-up: made once, then thrown again every goal
  confetiDeTV() {
    const tonos = ['#ffd166', '#ffffff', '#7ee787', '#63b3ff', '#ff8fa3', '#f0c95a'];
    const piezas = [];
    for (let i = 0; i < 42; i++) {
      piezas.push({
        x: Math.random(),
        y: Math.random(),
        v: 0.55 + Math.random() * 0.95,
        deriva: (Math.random() - 0.5) * 0.5,
        giro: Math.random() * Math.PI * 2,
        vuelta: (Math.random() - 0.5) * 8,
        ancho: 0.4 + Math.random() * 0.7,
        alto: 1.1 + Math.random() * 1.4,
        tono: tonos[Math.floor(Math.random() * tonos.length)]
      });
    }
    return piezas;
  }

  pintarCamaraTV(ctx, view) {
    if (!this.tvFin) return;
    const ahora = (typeof performance !== 'undefined' && performance.now)
      ? performance.now()
      : Date.now();
    const queda = (this.tvFin - ahora) / 1000;
    if (queda <= 0) { this.tvFin = 0; return; }
    const edad = 3.5 - Math.min(3.5, queda);

    const alto = (view && view.h) || (ctx.canvas && ctx.canvas.clientHeight) || 360;
    const ancho = (view && view.w) || (ctx.canvas && ctx.canvas.clientWidth) || alto * 1.78;
    if (ancho < 200 || alto < 140) return;

    const w = Math.min(ancho * 0.40, Math.max(160, alto * 0.48));
    const h = w * 0.78;
    const m = Math.max(8, Math.round(Math.min(ancho, alto) * 0.022));
    const entra = Math.min(1, edad / 0.22);
    const sale = queda < 0.30 ? Math.max(0, queda / 0.30) : 1;
    const esc = (0.87 + 0.13 * entra) * (0.97 + 0.03 * sale);
    const x = m - (1 - entra) * w * 0.30;
    let y = alto - h - m;
    // la cruceta vive abajo a la izquierda: subimos el recuadro lo justo para
    // que no tape la cara del entrenador
    try {
      const pad = typeof document !== 'undefined' ? document.getElementById('pad') : null;
      const caja = pad && pad.getBoundingClientRect ? pad.getBoundingClientRect() : null;
      if (caja && caja.height > 0 && caja.top < alto) {
        y = Math.min(y, alto - h - m - (alto - caja.top) * 0.55);
      }
    } catch (e) { /* sin mando en pantalla no hay nada que esquivar */ }
    y = Math.max(m, y);

    const gol = !!this.tvGol;
    const kit = this.color || '#cf2f2f';
    const radio = Math.max(9, w * 0.045);

    ctx.save();
    ctx.translate(x + w / 2, y + h / 2);
    ctx.scale(esc, esc);
    ctx.translate(-(x + w / 2), -(y + h / 2));
    ctx.globalAlpha = Math.max(0, Math.min(1, 1.15 * entra * sale));

    // la caja
    const fondo = ctx.createLinearGradient(x, y, x, y + h);
    fondo.addColorStop(0, gol ? 'rgba(14,34,26,0.95)' : 'rgba(30,14,18,0.95)');
    fondo.addColorStop(1, 'rgba(3,6,10,0.97)');
    ctx.fillStyle = fondo;
    rr(ctx, x, y, w, h, radio);
    ctx.fill();

    // todo lo de dentro queda recortado por la caja
    ctx.save();
    rr(ctx, x, y, w, h, radio);
    ctx.clip();

    const luz = ctx.createRadialGradient(x + w * 0.5, y + h * 0.52, 0,
      x + w * 0.5, y + h * 0.52, w * 0.8);
    luz.addColorStop(0, gol ? 'rgba(64,104,80,0.85)' : 'rgba(74,58,62,0.85)');
    luz.addColorStop(1, 'rgba(4,8,13,0.95)');
    ctx.fillStyle = luz;
    ctx.fillRect(x, y, w, h);

    const cx = x + w * 0.5;
    const r = h * 0.30;
    const salto = gol ? Math.abs(Math.sin(edad * 7.2)) * r * 0.42 : 0;
    const temblor = gol ? 0 : Math.sin(edad * 26) * w * 0.006;
    const cy = y + h * 0.50 - salto;
    const hombroY = cy + r * 0.92;

    // chaqueta
    const traje = ctx.createLinearGradient(cx - r * 1.5, hombroY, cx + r * 1.5, y + h);
    traje.addColorStop(0, '#313d50');
    traje.addColorStop(0.55, '#1e2734');
    traje.addColorStop(1, '#141b25');
    ctx.fillStyle = traje;
    ctx.beginPath();
    ctx.moveTo(cx - r * 1.30 + temblor, y + h);
    ctx.quadraticCurveTo(cx - r * 1.30 + temblor, hombroY, cx - r * 0.66 + temblor, hombroY - r * 0.08);
    ctx.lineTo(cx + r * 0.66 + temblor, hombroY - r * 0.08);
    ctx.quadraticCurveTo(cx + r * 1.30 + temblor, hombroY, cx + r * 1.30 + temblor, y + h);
    ctx.closePath();
    ctx.fill();

    // camisa y corbata en el color del club
    ctx.fillStyle = '#f4f6fa';
    ctx.beginPath();
    ctx.moveTo(cx - r * 0.38 + temblor, hombroY - r * 0.05);
    ctx.lineTo(cx + temblor, hombroY + r * 0.62);
    ctx.lineTo(cx + r * 0.38 + temblor, hombroY - r * 0.05);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = kit;
    ctx.beginPath();
    ctx.moveTo(cx - r * 0.085 + temblor, hombroY + r * 0.08);
    ctx.lineTo(cx + r * 0.085 + temblor, hombroY + r * 0.08);
    ctx.lineTo(cx + r * 0.13 + temblor, y + h);
    ctx.lineTo(cx - r * 0.13 + temblor, y + h);
    ctx.closePath();
    ctx.fill();

    // brazos: arriba si el gol es nuestro, a la cabeza si es del rival
    const brazoTV = (lado) => {
      const hombro = { x: cx + lado * r * 0.84 + temblor, y: hombroY + r * 0.12 };
      let codo;
      let mano;
      if (gol) {
        const onda = Math.sin(edad * 9 + (lado > 0 ? 0 : 1.1)) * r * 0.10;
        codo = { x: cx + lado * r * 1.42 + temblor, y: hombroY - r * 0.52 + onda };
        mano = { x: cx + lado * r * 1.08 + temblor, y: cy - r * 1.16 - onda };
      } else {
        const onda = Math.sin(edad * 19 + (lado > 0 ? 0.5 : 0)) * r * 0.05;
        codo = { x: cx + lado * r * 1.48 + temblor, y: hombroY - r * 0.26 + onda };
        mano = { x: cx + lado * r * 0.94 + temblor, y: cy - r * 0.54 + onda };
      }
      ctx.strokeStyle = lado > 0 ? '#313d50' : '#1e2734';
      ctx.lineWidth = r * 0.30;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(hombro.x, hombro.y);
      ctx.lineTo(codo.x, codo.y);
      ctx.lineTo(mano.x, mano.y);
      ctx.stroke();
      return mano;
    };
    const manoIzq = brazoTV(-1);
    const manoDer = brazoTV(1);

    // la cara, enorme y recortada en círculo
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx + temblor, cy, r, 0, Math.PI * 2);
    ctx.closePath();
    ctx.fillStyle = '#e8b98d';
    ctx.fill();
    if (this.imgOk && this.img) {
      ctx.clip();
      const lado = Math.max(this.img.naturalWidth || 1, this.img.naturalHeight || 1);
      const dw = (this.img.naturalWidth || lado) / lado;
      const dh = (this.img.naturalHeight || lado) / lado;
      ctx.drawImage(this.img,
        cx + temblor - r * dw, cy - r * dh,
        r * 2 * dw, r * 2 * dh);
    } else {
      // sin foto guardada: silueta con pelo y dos ojos
      ctx.fillStyle = '#2a2f38';
      ctx.beginPath();
      ctx.arc(cx + temblor, cy - r * 0.20, r, Math.PI * 1.02, Math.PI * 2.02);
      ctx.fill();
      ctx.fillStyle = 'rgba(20,16,14,0.55)';
      for (const lado of [-1, 1]) {
        ctx.beginPath();
        ctx.arc(cx + temblor + lado * r * 0.30, cy + r * 0.06, r * 0.10, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();

    // aro blanco y aro dorado alrededor de la cara
    const grosor = Math.max(2.5, w * 0.011);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = grosor;
    ctx.beginPath();
    ctx.arc(cx + temblor, cy, r + grosor * 0.5, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = '#f0c95a';
    ctx.lineWidth = grosor;
    ctx.beginPath();
    ctx.arc(cx + temblor, cy, r + grosor * 1.5, 0, Math.PI * 2);
    ctx.stroke();

    // las manos, delante de la cara
    ctx.fillStyle = '#e8b98d';
    for (const mano of [manoIzq, manoDer]) {
      ctx.beginPath();
      ctx.arc(mano.x, mano.y, r * 0.18, 0, Math.PI * 2);
      ctx.fill();
    }

    if (gol) {
      // confeti cayendo dentro del recuadro
      for (const p of this.tvConfeti || []) {
        const caida = (p.y + edad * p.v * 0.42) % 1.15;
        const py = y + h * (caida - 0.1);
        const px2 = x + w * ((p.x + caida * p.deriva + 2) % 1);
        ctx.save();
        ctx.translate(px2, py);
        ctx.rotate(p.giro + edad * p.vuelta);
        ctx.globalAlpha = 0.85;
        ctx.fillStyle = p.tono;
        ctx.fillRect(-r * 0.05 * p.ancho, -r * 0.05 * p.alto,
          r * 0.10 * p.ancho, r * 0.10 * p.alto);
        ctx.restore();
      }
    } else {
      // los dos vahos de rabia, de cómic
      const puf = 0.5 + 0.5 * Math.sin(edad * 18);
      ctx.fillStyle = `rgba(255,120,90,${0.20 + puf * 0.35})`;
      for (const lado of [-1, 1]) {
        ctx.beginPath();
        ctx.arc(cx + temblor + lado * (r + grosor * 2.5), cy - r * 0.62,
          r * 0.18 + puf * r * 0.08, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // un poco de viñeta, para que parezca una cámara de verdad
    const viny = ctx.createRadialGradient(cx, y + h * 0.5, h * 0.15, cx, y + h * 0.5, h * 0.95);
    viny.addColorStop(0, 'rgba(0,0,0,0)');
    viny.addColorStop(1, 'rgba(0,0,0,0.55)');
    ctx.fillStyle = viny;
    ctx.fillRect(x, y, w, h);

    ctx.restore();                       // fin del recorte

    // rótulos: la barra de arriba con el punto rojo y el nombre abajo
    const barra = Math.max(15, h * 0.155);
    ctx.fillStyle = 'rgba(3,6,10,0.74)';
    ctx.fillRect(x, y, w, barra);
    if (Math.sin(edad * 7) > -0.25) {
      ctx.fillStyle = '#ff4d4d';
      ctx.beginPath();
      ctx.arc(x + w * 0.055, y + barra * 0.5, Math.max(2.4, barra * 0.20), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#f3d98a';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.font = `700 ${Math.max(9, Math.round(barra * 0.56))}px system-ui, -apple-system, Segoe UI, sans-serif`;
    ctx.fillText('CÁMARA DE BANQUILLO TV', x + w * 0.115, y + barra * 0.54);

    if (this.nombre) {
      const pie = Math.max(14, h * 0.145);
      ctx.fillStyle = 'rgba(3,6,10,0.72)';
      ctx.fillRect(x, y + h - pie, w, pie);
      ctx.fillStyle = '#e8eef7';
      ctx.font = `700 ${Math.max(9, Math.round(pie * 0.56))}px system-ui, -apple-system, Segoe UI, sans-serif`;
      ctx.fillText(this.nombre.toUpperCase(), x + w * 0.055, y + h - pie * 0.52);
    }

    // el marco dorado, por encima de todo
    ctx.strokeStyle = 'rgba(240,201,90,0.9)';
    ctx.lineWidth = Math.max(1.5, w * 0.009);
    rr(ctx, x + 1, y + 1, w - 2, h - 2, radio);
    ctx.stroke();

    ctx.restore();
  }
}
