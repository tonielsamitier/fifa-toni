// ---------------------------------------------------------------------------
//  The ball and the players.
//
//  A player is drawn from parts - head, shirt with its number, shorts, socks,
//  boots, arms - with a running cycle and a kicking swing. Keepers get a
//  contrasting shirt, gloves and a diving stretch.
// ---------------------------------------------------------------------------

import { CFG, clamp, lerp } from './config.js';
import { shade } from './view.js';
import { pintarPatron } from './escudos.js';

export class Ball {
  constructor() {
    this.reset(CFG.pitch.length / 2, CFG.pitch.width / 2);
  }

  reset(x, y) {
    this.x = x;
    this.y = y;
    this.z = 0;
    this.vx = 0;
    this.vy = 0;
    this.vz = 0;
    this.spin = 0;
    this.curva = 0;          // efecto: radianes por segundo que gira el tiro
    this.owner = null;
    this.lastTouch = null;   // player who last touched it
    this.inGoal = null;      // 'left' | 'right' while inside the net
    this.speed = 0;
  }

  get isAirborne() { return this.z > 0.35; }

  place(x, y, z = 0) {
    this.reset(x, y);
    this.z = z;
  }

  kick(dx, dy, speed, lift, curva = 0) {
    const len = Math.hypot(dx, dy) || 1;
    this.vx = (dx / len) * speed;
    this.vy = (dy / len) * speed;
    this.vz = lift;
    this.curva = curva;       // un 90 o un 100 le pega con efecto, un 50 casi no
    this.owner = null;
    this.inGoal = null;
  }

  draw(ctx, view) {
    const r = view.ballR * view.sizeAt(this.y);
    const gx = view.px(this.x);
    const groundY = view.py(this.y);
    const by = view.py(this.y, this.z);

    // shadow on the grass: its size and darkness tell you how high the ball is
    const heightFactor = clamp(this.z / 9, 0, 1);
    // the higher the ball climbs, the wider and softer the patch under it gets
    const shadowR = r * (1.05 + heightFactor * 1.05);
    ctx.fillStyle = `rgba(6,32,14,${0.42 - heightFactor * 0.24})`;
    ctx.beginPath();
    ctx.ellipse(gx, groundY, shadowR, shadowR * view.depthScale / view.scaleX * 1.5 + 1, 0, 0, Math.PI * 2);
    ctx.fill();

    // a soft streak when it is travelling fast
    if (this.speed > 18) {
      const s = clamp((this.speed - 18) / 16, 0, 1);
      const vlen = Math.hypot(this.vx, this.vy) || 1;
      const ux = this.vx / vlen;
      const uy = this.vy / vlen;
      const lenPx = view.scaleX * (0.6 + s * 2.6);
      ctx.strokeStyle = `rgba(255,255,255,${0.10 + s * 0.20})`;
      ctx.lineWidth = r * 1.4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(gx - ux * lenPx * 0.6, by - uy * lenPx * (view.depthScale / view.scaleX) * 0.6 - (this.vz / 22) * lenPx * 0.5);
      ctx.lineTo(gx, by);
      ctx.stroke();
    }

    // the ball
    const g = ctx.createRadialGradient(gx - r * 0.35, by - r * 0.4, r * 0.2, gx, by, r * 1.1);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.75, '#f2f4f6');
    g.addColorStop(1, '#c9d1d8');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(gx, by, r, 0, Math.PI * 2);
    ctx.fill();

    // pentagon panels, turning as the ball rolls
    ctx.fillStyle = '#22262b';
    for (let i = 0; i < 5; i++) {
      const a = this.spin + (i * Math.PI * 2) / 5;
      const pr = r * 0.36;
      const cx = gx + Math.cos(a) * r * 0.5;
      const cy = by + Math.sin(a) * r * 0.5;
      ctx.beginPath();
      for (let k = 0; k < 5; k++) {
        const ka = a + (k * Math.PI * 2) / 5;
        const px = cx + Math.cos(ka) * pr;
        const py = cy + Math.sin(ka) * pr;
        if (k === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
    }
    ctx.strokeStyle = 'rgba(40,44,50,0.55)';
    ctx.lineWidth = Math.max(0.7, r * 0.12);
    ctx.beginPath();
    ctx.arc(gx, by, r * 0.98, 0, Math.PI * 2);
    ctx.stroke();
  }
}

let playerSerial = 0;

export class Player {
  constructor(opts) {
    this.id = ++playerSerial;
    this.team = opts.team;             // 'home' | 'away'
    this.role = opts.role;             // GK, DEF, MID, FWD
    this.slot = opts.slot;             // { x, y } formation fraction
    this.kit = opts.kit;
    this.name = opts.name || '';
    // El id del jugador en la plantilla del club, para poder apuntarle el gol
    // en la tabla de goleadores de la liga o de la Champions.
    this.squadId = opts.squadId || '';
    // El nivel (50 normal, 75 bueno, 90 muy bueno, 100 estrella): mueve un poco
    // la velocidad y lo fino que sale el pase o el tiro.
    this.nivel = opts.nivel || 75;
    this.number = opts.number;
    this.skin = opts.skin;
    this.hair = opts.hair;
    this.x = opts.x;
    this.y = opts.y;
    this.vx = 0;
    this.vy = 0;
    this.facing = opts.facing || 1;
    this.phase = Math.random() * 6.28;
    this.kickTimer = 0;
    this.kickDir = 1;
    this.diveTimer = 0;
    this.diveDir = 0;
    this.diveExtend = 0;
    this.kickCooldown = 0;
    this.isUser = false;
    this.intent = { x: this.x, y: this.y, sprint: false };
    this.celebrate = 0;
  }

  get isGK() { return this.role === 'GK'; }

  get speed() { return Math.hypot(this.vx, this.vy); }

  // Straight-line movement toward a target with acceleration and deceleration.
  seek(tx, ty, dt, maxSpeed, accel = CFG.player.accel) {
    let dx = tx - this.x;
    let dy = ty - this.y;
    const d = Math.hypot(dx, dy);
    if (d < 0.05) {
      const k = Math.max(0, 1 - CFG.player.decel * dt / Math.max(0.001, this.speed || 0.001));
      this.vx *= Math.max(0, 1 - CFG.player.decel * dt);
      this.vy *= Math.max(0, 1 - CFG.player.decel * dt);
      return;
    }
    // Un jugador de nivel 90 o 100 corre un poco más que uno de 50, y el
    // ritmoExtra del partido (la ventaja de Potencial) lo acelera o lo frena un
    // poco más. Al jugador que llevas tú se le deja la velocidad que ya tenía.
    const curva = this.isUser ? 1 : 0.90 + 0.24 * (((this.nivel || 75) - 50) / 50);
    const ritmo = maxSpeed * curva * (this.ritmoExtra || 1);
    const desiredX = (dx / d) * ritmo;
    const desiredY = (dy / d) * ritmo;
    const maxDelta = accel * dt;
    let ax = desiredX - this.vx;
    let ay = desiredY - this.vy;
    const al = Math.hypot(ax, ay);
    if (al > maxDelta) { ax = (ax / al) * maxDelta; ay = (ay / al) * maxDelta; }
    this.vx += ax;
    this.vy += ay;
  }

  brake(dt) {
    const k = Math.max(0, 1 - CFG.player.decel * dt);
    this.vx *= k;
    this.vy *= k;
  }

  integrate(dt) {
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    if (Math.abs(this.vx) > 0.25) this.facing = this.vx > 0 ? 1 : -1;
    const sp = this.speed;
    this.phase += dt * (2.4 + sp * 1.75);
    if (this.kickTimer > 0) this.kickTimer = Math.max(0, this.kickTimer - dt);
    if (this.kickCooldown > 0) this.kickCooldown = Math.max(0, this.kickCooldown - dt);
    if (this.diveTimer > 0) {
      this.diveTimer = Math.max(0, this.diveTimer - dt);
      this.diveExtend = Math.min(1, this.diveExtend + dt * 5.5);
    } else {
      this.diveExtend = Math.max(0, this.diveExtend - dt * 4);
    }
    if (this.celebrate > 0) this.celebrate = Math.max(0, this.celebrate - dt);
  }

  startKick(dir) {
    this.kickTimer = 0.34;
    this.kickDir = dir;
    this.kickCooldown = CFG.player.kickCooldown;
  }

  startDive(dir, dx, dy) {
    if (this.diveTimer > 0) return;
    this.diveTimer = CFG.player.keeper.diveTime;
    this.diveDir = dir;                 // -1 up/left, +1 down/right of screen depth
    this.diveExtend = 0;
    this.diveVecX = dx;
    this.diveVecY = dy;
  }

  // ---------------------------------------------------------------- drawing
  draw(ctx, view, time) {
    const H = view.playerH * view.sizeAt(this.y);
    const px = view.px(this.x);
    const py = view.py(this.y);
    const dir = this.facing >= 0 ? 1 : -1;
    const sp = this.speed;

    // ground shadow: a soft oval round the boots with a darker core inside it
    const squash = view.depthScale / view.scaleX;
    ctx.fillStyle = 'rgba(4,28,12,0.18)';
    ctx.beginPath();
    ctx.ellipse(px, py, H * 0.27, H * 0.27 * squash + 2.0, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(4,28,12,0.34)';
    ctx.beginPath();
    ctx.ellipse(px, py, H * 0.19, H * 0.19 * squash + 1.1, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.save();
    ctx.translate(px, py);
    ctx.scale(dir, 1);

    // keeper dive: tilt the whole body and stretch the arms out
    if (this.diveExtend > 0.01) {
      const tilt = this.diveDir * 1.45 * this.diveExtend;
      ctx.translate(0, -H * 0.42);
      ctx.rotate(tilt);
      ctx.translate(0, H * 0.42);
      // the leap lifts him a little off the ground and drops him back
      ctx.translate(0, -H * 0.10 * Math.sin(this.diveExtend * Math.PI));
    }

    const kit = this.kit;
    const shirt = this.isGK ? kit.keeper : kit.shirt;
    const shirtDark = this.isGK ? shade(kit.keeper, -0.28) : kit.shirtDark;
    const shorts = this.isGK ? '#22262e' : kit.shorts;
    const socks = this.isGK ? shade(kit.keeper, -0.2) : kit.socks;

    const hipY = -H * 0.50;
    const shoulderY = -H * 0.78;
    const headR = H * 0.105;
    const headY = -H * 0.885;

    // --- running cycle
    const run = sp > 0.4 ? Math.sin(this.phase) : 0;
    const run2 = sp > 0.4 ? Math.sin(this.phase + Math.PI) : 0;
    const stride = clamp(sp / 6.5, 0, 1);

    // lean the whole body into a sprint, and back a little through a shot
    const lean = stride * 0.13 + (this.kickTimer > 0 ? -0.09 : 0);
    if (this.diveExtend <= 0.01 && Math.abs(lean) > 0.002) {
      ctx.translate(0, -H * 0.30);
      ctx.rotate(lean);
      ctx.translate(0, H * 0.30);
    }

    // --- kick swing overrides the near leg
    let nearLeg = run * 0.85 * stride;
    let nearKnee = nearLeg * 0.6;
    let farLeg = run2 * 0.85 * stride;
    let farKnee = farLeg * 0.7;
    if (this.kickTimer > 0) {
      const t = 1 - this.kickTimer / 0.34;            // 0..1 through the swing
      const swing = Math.sin(Math.min(1, t * 1.15) * Math.PI);
      nearLeg = lerp(-0.55, 1.25, swing);
      nearKnee = lerp(0.35, -0.15, swing);
      farLeg = -0.25;
      farKnee = 0.55;
    }

    // a dive is one long line: both legs go straight out behind the body
    if (this.diveExtend > 0.01 && this.isGK) {
      nearLeg = 0.12 * this.diveExtend;
      nearKnee = 0.05 * this.diveExtend;
      farLeg = -0.16 * this.diveExtend;
      farKnee = 0.02 * this.diveExtend;
    }

    const legLen = H * 0.25;
    const thighLen = H * 0.25;

    const legDraw = (x0, y0, a1, a2, width, sockColour, bootColour, legColour) => {
      const kx = x0 + Math.sin(a1) * thighLen;
      const ky = y0 + Math.cos(a1) * thighLen;
      const fx = kx + Math.sin(a2) * legLen;
      const fy = ky + Math.cos(a2) * legLen;
      ctx.strokeStyle = legColour;
      ctx.lineWidth = width;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.lineTo(kx, ky);
      ctx.lineTo(fx, fy);
      ctx.stroke();
      // sock
      ctx.strokeStyle = sockColour;
      ctx.lineWidth = width * 0.92;
      ctx.beginPath();
      ctx.moveTo(kx + (fx - kx) * 0.35, ky + (fy - ky) * 0.35);
      ctx.lineTo(fx, fy);
      ctx.stroke();
      // boot
      ctx.fillStyle = bootColour;
      const bootW = width * 1.8;
      const bootH = width * 0.85;
      ctx.save();
      ctx.translate(fx, fy);
      ctx.rotate(-Math.sin(a2) * 0.5);
      ctx.beginPath();
      ctx.roundRect ? ctx.roundRect(-bootW * 0.28, -bootH * 0.15, bootW, bootH, bootH * 0.4) : ctx.rect(-bootW * 0.28, -bootH * 0.15, bootW, bootH);
      ctx.fill();
      ctx.restore();
      return { fx, fy };
    };

    const legColour = this.skin;
    const bootColour = '#15181d';

    // far leg and arm behind the body
    legDraw(-H * 0.02, hipY, farLeg, farKnee, H * 0.072, shade(socks, -0.18), shade(bootColour, 0.15), shade(legColour, -0.12));

    const armSwing = -run * 0.7 * stride;
    const armDraw = (side, colour, width) => {
      const sx = side * H * 0.03;
      const sy = shoulderY + H * 0.03;
      let a1 = armSwing + (this.kickTimer > 0 ? -0.8 : 0);
      let a2 = a1 * 0.7 + 0.25;
      // a dive stretches both arms after the ball, further the more he extends
      const reach = (this.diveExtend > 0.01 && this.isGK)
        ? H * (0.14 + 0.055 * this.diveExtend) : H * 0.14;
      if (this.diveExtend > 0.01 && this.isGK) { a1 = 1.58; a2 = 1.80; }
      const ex = sx + Math.sin(a1) * reach;
      const ey = sy + Math.cos(a1) * reach;
      const hx = ex + Math.sin(a2) * reach;
      const hy = ey + Math.cos(a2) * reach;
      ctx.strokeStyle = colour;
      ctx.lineWidth = width;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(ex, ey);
      ctx.lineTo(hx, hy);
      ctx.stroke();
      // hand or glove
      ctx.fillStyle = this.isGK ? '#f2f4f7' : legColour;
      ctx.beginPath();
      ctx.arc(hx, hy, width * 0.58, 0, Math.PI * 2);
      ctx.fill();
    };

    armDraw(-1, shade(shirtDark, -0.05), H * 0.052);

    // --- shorts
    ctx.fillStyle = shorts;
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(-H * 0.105, hipY - H * 0.10, H * 0.21, H * 0.17, H * 0.04);
    else ctx.rect(-H * 0.105, hipY - H * 0.10, H * 0.21, H * 0.17);
    ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,0.16)';
    ctx.fillRect(-H * 0.105, hipY - H * 0.005, H * 0.21, H * 0.02);

    // near leg
    legDraw(H * 0.015, hipY, nearLeg, nearKnee, H * 0.078, socks, bootColour, legColour);

    // --- torso: the shirt
    const torsoTop = shoulderY;
    const torsoH = hipY - shoulderY + H * 0.04;
    const torsoW = H * 0.215;
    ctx.fillStyle = shirt;
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(-torsoW / 2, torsoTop, torsoW, torsoH, H * 0.05);
    else ctx.rect(-torsoW / 2, torsoTop, torsoW, torsoH);
    ctx.fill();

    // the club's real pattern, painted with the same code as the club cards:
    // vertical stripes, a chest band, halves, contrasting sleeves or plain
    ctx.save();
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(-torsoW / 2, torsoTop, torsoW, torsoH, H * 0.05);
    else ctx.rect(-torsoW / 2, torsoTop, torsoW, torsoH);
    ctx.clip();
    pintarPatron(ctx, -torsoW / 2, torsoTop, torsoW, torsoH, {
      patron: kit.patron,
      detalle: kit.detalle,
      banda: kit.banda,
      colorPrimario: shirt,
      colorSecundario: kit.shirt2 || shirtDark,
      colorTercero: kit.shirt3 || null
    });
    // a little light from above and shade below, so the torso still reads round
    ctx.fillStyle = 'rgba(255,255,255,0.10)';
    ctx.fillRect(-torsoW / 2, torsoTop, torsoW, torsoH * 0.35);
    ctx.fillStyle = 'rgba(0,0,0,0.14)';
    ctx.fillRect(-torsoW / 2, torsoTop + torsoH * 0.62, torsoW, Math.max(1, H * 0.01));
    ctx.restore();

    // shirt trim and a faint fold
    ctx.fillStyle = kit.trim;
    ctx.fillRect(-torsoW / 2, torsoTop, torsoW, Math.max(1, H * 0.014));
    ctx.fillStyle = 'rgba(0,0,0,0.12)';
    ctx.fillRect(-torsoW * 0.5, torsoTop + torsoH * 0.62, torsoW, Math.max(1, H * 0.01));

    // sleeve
    ctx.fillStyle = kit.sleeve || shirtDark;
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(-torsoW * 0.5 - H * 0.012, torsoTop + H * 0.012, H * 0.05, H * 0.075, H * 0.02);
    else ctx.rect(-torsoW * 0.5 - H * 0.012, torsoTop + H * 0.012, H * 0.05, H * 0.075);
    ctx.fill();

    // number on the shirt (unflipped so it reads correctly)
    ctx.save();
    ctx.scale(dir, 1);
    ctx.fillStyle = kit.trim;
    ctx.font = `700 ${Math.round(H * 0.13)}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.globalAlpha = 0.92;
    ctx.fillText(String(this.number), dir * H * 0.0, torsoTop + torsoH * 0.44);
    ctx.restore();

    // near arm in front of the shirt
    armDraw(1, shirt, H * 0.058);

    // --- head
    ctx.fillStyle = legColour;
    ctx.beginPath();
    ctx.arc(0, headY, headR, 0, Math.PI * 2);
    ctx.fill();
    // neck
    ctx.fillStyle = shade(legColour, -0.12);
    ctx.fillRect(-headR * 0.42, headY + headR * 0.6, headR * 0.84, H * 0.045);

    // hair
    ctx.fillStyle = this.hair;
    ctx.beginPath();
    ctx.arc(0, headY - headR * 0.12, headR * 1.02, Math.PI * 1.03, Math.PI * 2.0);
    ctx.fill();
    // a little fringe at the front
    ctx.beginPath();
    ctx.ellipse(headR * 0.55, headY - headR * 0.3, headR * 0.42, headR * 0.3, -0.4, 0, Math.PI * 2);
    ctx.fill();

    // ear
    ctx.fillStyle = shade(legColour, -0.14);
    ctx.beginPath();
    ctx.arc(-headR * 0.28, headY + headR * 0.05, headR * 0.22, 0, Math.PI * 2);
    ctx.fill();

    // face hint: eye and nose pointing the way he runs
    ctx.fillStyle = 'rgba(20,16,14,0.8)';
    ctx.beginPath();
    ctx.arc(headR * 0.6, headY - headR * 0.12, Math.max(0.9, headR * 0.13), 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,0.12)';
    ctx.beginPath();
    ctx.arc(headR * 0.82, headY + headR * 0.22, headR * 0.2, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();

    // el que lleva el balón lleva su nombre encima de la cabeza: en rojo si es
    // de tu equipo y en azul si es del rival, con contorno para que se lea
    // sobre el césped. Solo el que controla el balón, para no llenar el campo.
    if (this.conBalon && this.name) {
      ctx.save();
      ctx.font = 'bold ' + Math.max(11, Math.round(H * 0.26)) + 'px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const nameY = py - H * 1.30;
      ctx.lineWidth = Math.max(3, H * 0.055);
      ctx.lineJoin = 'round';
      ctx.strokeStyle = 'rgba(4, 10, 6, 0.92)';
      ctx.strokeText(this.name, px, nameY);
      ctx.fillStyle = this.esMio ? '#ff3b30' : '#3b82ff';
      ctx.fillText(this.name, px, nameY);
      ctx.restore();
    }

    // the glowing ring under the feet of the player the person controls
    if (this.isUser) {
      const pulse = 0.5 + 0.5 * Math.sin(time * 4.2);
      const rx = H * 0.30 + pulse * H * 0.035;
      const ry = rx * squash + 1.1;
      ctx.save();
      const halo = ctx.createRadialGradient(px, py, rx * 0.2, px, py, rx * 1.5);
      halo.addColorStop(0, 'rgba(120,245,255,0)');
      halo.addColorStop(0.60, 'rgba(120,245,255,' + (0.16 + pulse * 0.12).toFixed(3) + ')');
      halo.addColorStop(1, 'rgba(120,245,255,0)');
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.ellipse(px, py, rx * 1.5, ry * 1.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(160,250,255,' + (0.55 + pulse * 0.35).toFixed(3) + ')';
      ctx.lineWidth = Math.max(1.6, H * 0.034);
      ctx.beginPath();
      ctx.ellipse(px, py, rx, ry, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,0.34)';
      ctx.lineWidth = Math.max(0.8, H * 0.014);
      ctx.beginPath();
      ctx.ellipse(px, py, rx * 0.64, ry * 0.64, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // the person's marker: a small arrow that bobs above the player
    if (this.isUser) {
      const bob = Math.sin(time * 5) * H * 0.03;
      const topY = py - H * 1.02 + bob;
      ctx.fillStyle = '#0f2a3f';
      ctx.beginPath();
      ctx.moveTo(px, topY + H * 0.09);
      ctx.lineTo(px - H * 0.09, topY - H * 0.02);
      ctx.lineTo(px + H * 0.09, topY - H * 0.02);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#ffd84a';
      ctx.beginPath();
      ctx.moveTo(px, topY + H * 0.06);
      ctx.lineTo(px - H * 0.06, topY);
      ctx.lineTo(px + H * 0.06, topY);
      ctx.closePath();
      ctx.fill();
    }
    // celebration: fists up and a bounce
    if (this.celebrate > 0) {
      const t = this.celebrate;
      ctx.globalAlpha = Math.min(1, t * 2);
      ctx.fillStyle = '#ffe14a';
      ctx.font = `700 ${Math.round(H * 0.2)}px system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillText('!', px, py - H * 1.15);
      ctx.globalAlpha = 1;
    }
  }
}
