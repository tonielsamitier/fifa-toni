// ---------------------------------------------------------------------------
//  The stadium: stands full of animated spectators above the far touchline,
//  the two-tone striped pitch with its white markings, and the two 2.5D goals
//  whose nets ripple and bulge when the ball hits them.
// ---------------------------------------------------------------------------

import { CFG } from './config.js';
import { shade, roundRect } from './view.js';

const CROWD_COLORS = [
  '#c94f4f', '#4f7ec9', '#d6b44a', '#57a86b', '#b06fc9', '#cfcfcf',
  '#e08a4f', '#4f4f5c', '#d76f9a', '#5fbcc9', '#8a6b4f', '#e6e0cf'
];

export class Stadium {
  constructor() {
    this.crowd = [];
    this.layoutKey = '';
    this.ripples = { left: [], right: [] };
    this.time = 0;
    this.excitement = 0.12;
    this.bannerPhrase = 0;
    this.homeKit = '#e23b3b';
    this.awayKit = '#2f6fe0';
    this.lineColour = 'rgba(252,255,252,0.95)';
    this.grassCanvas = null;      // the small tuft tile, painted once
    this.grassPattern = null;
    this.grassPatternKey = '';
  }

  setKits(home, away) {
    this.homeKit = home;
    this.awayKit = away;
    this.layoutKey = '';     // rebuild so scarves take the new colours
  }

  // Build the crowd once per canvas size (seeded by position, not random per frame).
  layout(view) {
    const key = `${Math.round(view.w)}x${Math.round(view.h)}`;
    if (key === this.layoutKey) return;
    this.layoutKey = key;
    this.crowd = [];
    const rows = CFG.crowd.rows;
    const top = view.standsTop + view.h * 0.012;
    const bottom = view.standsBottom;
    const rowH = (bottom - top) / rows;
    const perRow = CFG.crowd.aChance;
    for (let r = 0; r < rows; r++) {
      const yBase = bottom - r * rowH;
      const scale = 0.72 + 0.34 * (r / rows);      // back rows a little bigger (higher up)
      for (let i = 0; i < perRow; i++) {
        const x = (i + 0.5 + (r % 2) * 0.45) * (view.w / perRow);
        if (x > view.w + 4) continue;
        // most of the stand wears one of the two shirts on the pitch
        const pick = (i * 7 + r * 5 + Math.floor(i / perRow * 31)) % 10;
        const colour = pick < 4 ? this.homeKit
          : pick < 8 ? this.awayKit
            : CROWD_COLORS[pick % CROWD_COLORS.length];
        const scarfed = (i + r) % 3 === 0;
        this.crowd.push({
          x,
          y: yBase,
          w: (7.4 + ((i * 13 + r * 5) % 5)) * scale,
          h: (11 + ((i * 7 + r * 3) % 6)) * scale,
          colour,
          scarf: scarfed ? ((i + r) % 2 ? this.homeKit : this.awayKit) : null,
          phase: ((i * 1.7 + r * 2.3) % 6.283),
          speed: 0.7 + (((i * 37 + r * 11) % 100) / 100) * 1.1,
          hat: (i * 5 + r) % 11 === 0
        });
      }
    }
  }

  addNetHit(side, u, v, power) {
    const list = this.ripples[side];
    list.push({ u, v, power, age: 0, spread: 0.26, decay: 0.55 });
    if (list.length > 14) list.shift();
  }

  update(dt, excitement) {
    this.time += dt;
    this.excitement += (excitement - this.excitement) * Math.min(1, dt * 3.2);
    for (const side of ['left', 'right']) {
      const list = this.ripples[side];
      for (const r of list) r.age += dt;
      this.ripples[side] = list.filter((r) => r.age < 1.6);
    }
  }

  // How far the net surface at (u,v) is pushed in, in the same units as `u`.
  rippleAt(side, u, v) {
    let d = 0;
    for (const r of this.ripples[side]) {
      const du = u - r.u, dv = (v - r.v) * 0.7;
      const w = Math.exp(-(du * du + dv * dv) / (r.spread * r.spread));
      d += r.power * w * Math.exp(-r.age / r.decay) * Math.cos(r.age * 18);
    }
    return d;
  }

  // ---------------------------------------------------------------- stands
  drawStands(ctx, view) {
    const w = view.w;
    const top = view.standsTop;
    const bottom = view.standsBottom;

    // the stand structure behind the people
    const g = ctx.createLinearGradient(0, top, 0, bottom);
    g.addColorStop(0, '#0b1622');
    g.addColorStop(0.55, '#1a2a3a');
    g.addColorStop(1, '#24384c');
    ctx.fillStyle = g;
    ctx.fillRect(0, top, w, bottom - top);

    // roof shadow
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.fillRect(0, top, w, Math.max(6, (bottom - top) * 0.10));

    // tier steps
    const rows = CFG.crowd.rows;
    const rowH = (bottom - (top + view.h * 0.012)) / rows;
    for (let r = 0; r < rows; r++) {
      const y = bottom - r * rowH;
      ctx.fillStyle = r % 2 ? 'rgba(255,255,255,0.028)' : 'rgba(0,0,0,0.10)';
      ctx.fillRect(0, y - rowH, w, rowH * 0.42);
    }

    // the crowd itself, back rows first
    const ex = this.excitement;
    const waving = ex > 0.18;
    for (const p of this.crowd) {
      const bob = Math.sin(this.time * (2.2 + p.speed * 1.6) + p.phase) * (1.0 + ex * 3.4);
      const jump = ex > 0.45 ? Math.abs(Math.sin(this.time * (7 + p.speed * 3) + p.phase)) * ex * 11 : 0;
      const cy = p.y - bob - jump;

      if (p.scarf && waving) {
        const sway = Math.sin(this.time * (6 + p.speed * 2) + p.phase) * (3 + ex * 7);
        ctx.strokeStyle = p.scarf;
        ctx.lineWidth = Math.max(1.4, p.w * 0.22);
        ctx.beginPath();
        ctx.moveTo(p.x - p.w * 0.5, cy - p.h * 0.72);
        ctx.quadraticCurveTo(p.x, cy - p.h * 0.95 - Math.abs(sway) * 0.5, p.x + p.w * 0.9, cy - p.h * 0.68 + sway * 0.5);
        ctx.stroke();
      }

      // body
      ctx.fillStyle = p.colour;
      roundRect(ctx, p.x - p.w / 2, cy - p.h, p.w, p.h, p.w * 0.34);
      ctx.fill();
      // arms up when the place goes wild
      if (ex > 0.55) {
        ctx.strokeStyle = shade(p.colour, -0.25);
        ctx.lineWidth = Math.max(1.2, p.w * 0.2);
        ctx.beginPath();
        ctx.moveTo(p.x - p.w * 0.45, cy - p.h * 0.85);
        ctx.lineTo(p.x - p.w * 0.8, cy - p.h * 1.5);
        ctx.moveTo(p.x + p.w * 0.45, cy - p.h * 0.85);
        ctx.lineTo(p.x + p.w * 0.8, cy - p.h * 1.5);
        ctx.stroke();
      }
      // head
      const hr = p.h * 0.3;
      ctx.fillStyle = '#e8c39f';
      ctx.beginPath();
      ctx.arc(p.x, cy - p.h - hr * 0.55, hr, 0, Math.PI * 2);
      ctx.fill();
      if (p.hat) {
        ctx.fillStyle = shade(p.colour, 0.45);
        ctx.fillRect(p.x - hr, cy - p.h - hr * 1.5, hr * 2, hr * 0.7);
      }
    }

    // floodlight speckle over the top of the stand
    const lg = ctx.createLinearGradient(0, top, 0, bottom);
    lg.addColorStop(0, 'rgba(255,255,255,0.10)');
    lg.addColorStop(0.5, 'rgba(255,255,255,0.0)');
    ctx.fillStyle = lg;
    ctx.fillRect(0, top, w, bottom - top);

    // barrier / advertising boards along the far touchline
    const boardH = Math.max(10, view.h * 0.021);
    ctx.fillStyle = '#0e1a26';
    ctx.fillRect(0, bottom, w, boardH);
    this.drawBoards(ctx, view, bottom, boardH, w);
    this.standFlags(ctx, view, bottom);
  }

  // Big flags waved down in the stand: poles rising out of the hoardings with
  // cloth in the two shirts of the day, all rippling together.
  standFlags(ctx, view, baseY) {
    const n = 7;
    const poleH = Math.max(20, view.h * 0.10);
    const clothW = poleH * 0.92;
    const clothH = poleH * 0.52;
    for (let i = 0; i < n; i++) {
      const x = view.w * ((i + 0.5) / n) + Math.sin(i * 2.1) * view.w * 0.012;
      const y0 = baseY - 1;
      const col = i % 2 ? this.awayKit : this.homeKit;
      // the pole
      ctx.strokeStyle = 'rgba(226,234,244,0.85)';
      ctx.lineWidth = Math.max(1.4, view.h * 0.0035);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(x, y0);
      ctx.lineTo(x, y0 - poleH);
      ctx.stroke();
      // the cloth, three rippling panels
      const wave = this.time * 3.1 + i * 1.7;
      const dir = i % 2 ? -1 : 1;
      ctx.beginPath();
      ctx.moveTo(x, y0 - poleH);
      for (let k = 1; k <= 3; k++) {
        const t = k / 3;
        const wob = Math.sin(wave - t * 2.4) * clothH * 0.30 * t;
        ctx.lineTo(x + dir * clothW * t, y0 - poleH + wob);
      }
      for (let k = 3; k >= 0; k--) {
        const t = k / 3;
        const wob = Math.sin(wave - t * 2.4) * clothH * 0.30 * t;
        ctx.lineTo(x + dir * clothW * t, y0 - poleH + clothH + wob);
      }
      ctx.closePath();
      ctx.fillStyle = col;
      ctx.fill();
      ctx.strokeStyle = 'rgba(8,20,14,0.35)';
      ctx.lineWidth = Math.max(0.8, view.h * 0.0018);
      ctx.stroke();
      // a lighter band so the flag reads as cloth, not a flat block
      ctx.fillStyle = 'rgba(255,255,255,0.20)';
      ctx.fillRect(x + dir * clothW * 0.10, y0 - poleH + clothH * 0.22,
        clothW * 0.72, Math.max(1, clothH * 0.16));
    }
  }

  // Lit hoardings: dark panels with the words glowing from inside, so the
  // advertising stays readable even on a small phone screen.
  drawBoards(ctx, view, y, boardH, w) {
    const textos = ['FIFA TONI', 'FIFA TONI', 'TEMPORADA', 'FIFA TONI', 'FICHAJES', 'FIFA TONI'];
    const tintes = [this.homeKit, '#0f2c48', this.awayKit, '#123a5a', '#2a1a3c', this.homeKit];
    const n = textos.length;
    const adW = w / n;
    const fs = Math.max(7, boardH * 0.50);
    for (let i = 0; i < n; i++) {
      const x0 = i * adW;
      const col = tintes[i % tintes.length];
      const g = ctx.createLinearGradient(0, y, 0, y + boardH);
      g.addColorStop(0, shade(col, 0.18));
      g.addColorStop(0.55, col);
      g.addColorStop(1, shade(col, -0.45));
      ctx.fillStyle = g;
      ctx.fillRect(x0 + 1.5, y + 1.5, adW - 3, boardH - 3);
      ctx.fillStyle = 'rgba(255,255,255,0.55)';
      ctx.fillRect(x0 + 1.5, y + 1.5, adW - 3, Math.max(1, boardH * 0.10));
      ctx.save();
      ctx.beginPath();
      ctx.rect(x0 + 1.5, y, adW - 3, boardH);
      ctx.clip();
      ctx.font = `800 ${fs}px system-ui, -apple-system, Segoe UI, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.shadowColor = 'rgba(190,240,255,0.85)';
      ctx.shadowBlur = Math.max(2, boardH * 0.4);
      ctx.fillStyle = '#ffffff';
      ctx.fillText(textos[i], x0 + adW / 2, y + boardH * 0.56);
      ctx.shadowBlur = 0;
      ctx.restore();
    }
  }

  // ---------------------------------------------------------------- grass
  drawGrass(ctx, view) {
    const w = view.w;
    // apron grass behind/below everything
    ctx.fillStyle = '#1f6b33';
    ctx.fillRect(0, view.standsBottom, w, view.h - view.standsBottom);

    const L = CFG.pitch.length;
    const top = view.farY - view.h * 0.004;
    const grassH = view.nearY - view.farY + view.h * 0.008;

    // ---- 1) the bands cut down the length of the pitch
    const bands = Math.round(L / CFG.pitch.stripeWidth);
    const bw = CFG.pitch.stripeWidth;
    for (let i = 0; i < bands; i++) {
      const x0 = view.px(i * bw);
      const x1 = view.px(Math.min(L, (i + 1) * bw));
      ctx.fillStyle = i % 2 ? '#3f9b48' : '#358c3e';
      ctx.fillRect(x0, top, x1 - x0 + 0.6, grassH);
    }

    // ---- 2) and the bands cut across it, as a light wash on top, so the turf
    //         really is mown both ways instead of being one set of stripes
    const across = 8;
    const acrH = grassH / across;
    for (let j = 0; j < across; j++) {
      ctx.fillStyle = j % 2 ? 'rgba(255,255,255,0.055)' : 'rgba(0,0,0,0.048)';
      ctx.fillRect(0, top + j * acrH, w, acrH + 0.8);
    }

    // ---- 3) the fine seam where the two cuts meet
    ctx.strokeStyle = 'rgba(255,255,255,0.038)';
    ctx.lineWidth = 1;
    for (let j = 1; j < across; j++) {
      const y = top + j * acrH;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }

    // ---- 4) grass texture: a tiny tuft tile, repeated over the whole field
    const tufts = this.grassTile(ctx, view);
    if (tufts) {
      ctx.save();
      ctx.globalAlpha = 0.42;
      ctx.fillStyle = tufts;
      ctx.fillRect(0, top, w, grassH);
      ctx.restore();
    }

    // depth shading: darker far away, and a touch of turf shadow at the near line
    const g = ctx.createLinearGradient(0, view.farY, 0, view.nearY);
    g.addColorStop(0, 'rgba(0,0,0,0.20)');
    g.addColorStop(0.45, 'rgba(0,0,0,0.0)');
    g.addColorStop(1, 'rgba(255,255,255,0.06)');
    ctx.fillStyle = g;
    ctx.fillRect(0, view.farY - view.h * 0.004, w, view.nearY - view.farY + view.h * 0.008);

    // grass outside the side lines, a shade darker
    ctx.fillStyle = 'rgba(12,60,28,0.30)';
    ctx.fillRect(0, view.farY, w, Math.max(2, view.depthScale * 0.6));
    ctx.fillRect(0, view.nearY - Math.max(2, view.depthScale * 0.6), w, Math.max(2, view.depthScale * 0.6));

    // the apron in front of the near touchline, mown the other way
    const apronH = view.h - view.nearY;
    const ag = ctx.createLinearGradient(0, view.nearY, 0, view.nearY + apronH);
    ag.addColorStop(0, '#2f7f38');
    ag.addColorStop(1, '#1f5c2a');
    ctx.fillStyle = ag;
    ctx.fillRect(0, view.nearY, w, apronH);

    // the apron is cut across, in the same two greens
    const aprBands = 4;
    const apH = Math.max(1, apronH / aprBands);
    for (let j = 0; j < aprBands; j++) {
      ctx.fillStyle = j % 2 ? 'rgba(255,255,255,0.045)' : 'rgba(0,0,0,0.05)';
      ctx.fillRect(0, view.nearY + j * apH, w, apH + 0.8);
    }

    // ---- soft shadows around the field: the stands throw shade on the grass
    const softFar = ctx.createLinearGradient(0, view.farY - view.h * 0.05, 0, view.farY + view.h * 0.02);
    softFar.addColorStop(0, 'rgba(4,26,14,0.42)');
    softFar.addColorStop(1, 'rgba(4,26,14,0)');
    ctx.fillStyle = softFar;
    ctx.fillRect(0, view.farY - view.h * 0.05, w, view.h * 0.07);

    const softNear = ctx.createLinearGradient(0, view.nearY, 0, view.nearY + view.h * 0.055);
    softNear.addColorStop(0, 'rgba(4,26,14,0.32)');
    softNear.addColorStop(1, 'rgba(4,26,14,0)');
    ctx.fillStyle = softNear;
    ctx.fillRect(0, view.nearY, w, view.h * 0.055);

    // and a shade down each side line
    const shadeW = Math.max(8, view.scaleX * 1.6);
    const shadeL = ctx.createLinearGradient(0, 0, shadeW, 0);
    shadeL.addColorStop(0, 'rgba(4,26,14,0.38)');
    shadeL.addColorStop(1, 'rgba(4,26,14,0)');
    ctx.fillStyle = shadeL;
    ctx.fillRect(0, view.farY, shadeW, view.nearY - view.farY);
    const shadeR = ctx.createLinearGradient(w, 0, w - shadeW, 0);
    shadeR.addColorStop(0, 'rgba(4,26,14,0.38)');
    shadeR.addColorStop(1, 'rgba(4,26,14,0)');
    ctx.fillStyle = shadeR;
    ctx.fillRect(w - shadeW, view.farY, shadeW, view.nearY - view.farY);

    // ---- lit hoardings along the near edge, right in front of the camera
    const nearBoardH = Math.max(11, view.h * 0.024);
    ctx.fillStyle = '#0e1a26';
    ctx.fillRect(0, view.h - nearBoardH, w, nearBoardH);
    this.drawBoards(ctx, view, view.h - nearBoardH, nearBoardH, w);
  }

  // A 96 pixel square of speckled grass, painted once and then repeated.
  grassTile(ctx, view) {
    const key = Math.round(view.w) + 'x' + Math.round(view.h);
    if (this.grassPattern && this.grassPatternKey === key) return this.grassPattern;
    if (!this.grassCanvas) {
      let c = null;
      if (typeof document !== 'undefined' && document.createElement) {
        c = document.createElement('canvas');
        c.width = 96;
        c.height = 96;
      }
      const g = c && c.getContext ? c.getContext('2d') : null;
      if (!g) { this.grassCanvas = 'none'; return null; }
      for (let i = 0; i < 800; i++) {
        const a = 0.05 + Math.random() * 0.15;
        g.fillStyle = Math.random() < 0.5 ? 'rgba(255,255,255,' + a + ')' : 'rgba(0,0,0,' + a + ')';
        g.fillRect(Math.random() * 96, Math.random() * 96,
          1 + Math.random() * 1.5, 1 + Math.random() * 3);
      }
      this.grassCanvas = c;
    }
    if (this.grassCanvas === 'none') return null;
    this.grassPattern = ctx.createPattern(this.grassCanvas, 'repeat');
    this.grassPatternKey = key;
    return this.grassPattern;
  }

  // ---------------------------------------------------------------- lines
  // White markings with relief: a dark copy a hair lower, then the crisp line.
  drawLines(ctx, view) {
    const dx = Math.max(0.8, view.scaleX * 0.055);
    const dy = Math.max(1.2, view.playerH * 0.036);
    ctx.save();
    ctx.translate(dx, dy);
    this.lineColour = 'rgba(6,42,20,0.40)';
    this.markLines(ctx, view);
    ctx.restore();
    this.lineColour = 'rgba(252,255,252,0.95)';
    this.markLines(ctx, view);
    this.cornerFlags(ctx, view);
  }

  markLines(ctx, view) {
    const P = CFG.pitch;
    const lw = Math.max(1.4, view.scaleX * 0.10);
    ctx.strokeStyle = this.lineColour;
    ctx.lineWidth = lw;
    ctx.lineCap = 'butt';

    const line = (x1, y1, x2, y2) => {
      ctx.beginPath();
      ctx.moveTo(view.px(x1), view.py(y1));
      ctx.lineTo(view.px(x2), view.py(y2));
      ctx.stroke();
    };

    // touchlines
    line(0, 0, P.length, 0);
    line(0, P.width, P.length, P.width);
    // goal lines and halfway
    line(0, 0, 0, P.width);
    line(P.length, 0, P.length, P.width);
    line(P.length / 2, 0, P.length / 2, P.width);

    const ell = (cx, cy, rx, ry, a0 = 0, a1 = Math.PI * 2, close = false) => {
      ctx.beginPath();
      ctx.ellipse(view.px(cx), view.py(cy), rx * view.scaleX, ry * view.depthScale, 0, a0, a1);
      if (close) ctx.closePath();
      ctx.stroke();
    };

    // centre circle and spot
    ell(P.length / 2, P.width / 2, P.circleRadius, P.circleRadius);
    ctx.fillStyle = this.lineColour;
    ctx.beginPath();
    ctx.ellipse(view.px(P.length / 2), view.py(P.width / 2), lw * 1.2, lw * 0.9, 0, 0, Math.PI * 2);
    ctx.fill();

    const box = (x0, depth, width, full = true) => {
      const yA = P.width / 2 - width / 2;
      const yB = P.width / 2 + width / 2;
      const x1 = x0 === 0 ? depth : P.length - depth;
      if (full) {
        line(x0, yA, x1, yA);
        line(x0, yB, x1, yB);
        line(x1, yA, x1, yB);
      }
    };
    // penalty areas, goal areas
    box(0, P.penaltyAreaDepth, P.penaltyAreaWidth);
    box(P.length, P.penaltyAreaDepth, P.penaltyAreaWidth);
    box(0, P.goalAreaDepth, P.goalAreaWidth);
    box(P.length, P.goalAreaDepth, P.goalAreaWidth);

    // penalty spots
    for (const x of [P.penaltySpot, P.length - P.penaltySpot]) {
      ctx.beginPath();
      ctx.ellipse(view.px(x), view.py(P.width / 2), lw * 1.1, lw * 0.8, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    // the "D" outside each penalty area
    const dz = (P.penaltyAreaDepth - P.penaltySpot) / P.circleRadius;
    const a = Math.acos(Math.min(1, Math.max(-1, dz)));
    ell(P.penaltySpot, P.width / 2, P.circleRadius, P.circleRadius, -a, a);
    ell(P.length - P.penaltySpot, P.width / 2, P.circleRadius, P.circleRadius, Math.PI - a, Math.PI + a);

    // corner arcs
    ell(0, 0, P.cornerRadius, P.cornerRadius, 0, Math.PI / 2);
    ell(0, P.width, P.cornerRadius, P.cornerRadius, -Math.PI / 2, 0);
    ell(P.length, 0, P.cornerRadius, P.cornerRadius, Math.PI / 2, Math.PI);
    ell(P.length, P.width, P.cornerRadius, P.cornerRadius, Math.PI, Math.PI * 1.5);
  }

  // Four corner flags, their cloth moving with the wind.
  cornerFlags(ctx, view) {
    const P = CFG.pitch;
    const spots = [[0, 0], [0, P.width], [P.length, 0], [P.length, P.width]];
    const poleH = Math.max(12, view.playerH * 0.62);
    for (const spot of spots) {
      const cx = spot[0];
      const cy = spot[1];
      const x = view.px(cx);
      const y0 = view.py(cy);
      // the flag's own little shadow on the turf
      ctx.fillStyle = 'rgba(4,26,14,0.26)';
      ctx.beginPath();
      ctx.ellipse(x, y0 + 1, poleH * 0.32, Math.max(1.2, poleH * 0.08), 0, 0, Math.PI * 2);
      ctx.fill();
      // the pole
      ctx.strokeStyle = 'rgba(246,250,255,0.95)';
      ctx.lineWidth = Math.max(1.2, view.scaleX * 0.045);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(x, y0);
      ctx.lineTo(x, y0 - poleH);
      ctx.stroke();
      // the cloth: three rippling panels that fly towards the middle
      const dir = cx === 0 ? 1 : -1;
      const wave = Math.sin(this.time * 3.4 + cx * 0.7 + cy * 0.4);
      const len = poleH * 0.66;
      const hgt = poleH * 0.34;
      ctx.beginPath();
      ctx.moveTo(x, y0 - poleH);
      for (let i = 1; i <= 3; i++) {
        const t = i / 3;
        const wv = Math.sin(this.time * 4.2 - t * 2.2 + wave) * hgt * 0.36 * t;
        ctx.lineTo(x + dir * len * t, y0 - poleH + wv);
      }
      for (let i = 3; i >= 0; i--) {
        const t = i / 3;
        const wv = Math.sin(this.time * 4.2 - t * 2.2 + wave) * hgt * 0.36 * t;
        ctx.lineTo(x + dir * len * t, y0 - poleH + hgt + wv);
      }
      ctx.closePath();
      ctx.fillStyle = '#ffd84a';
      ctx.fill();
      ctx.strokeStyle = 'rgba(120,84,0,0.45)';
      ctx.lineWidth = Math.max(0.8, view.scaleX * 0.02);
      ctx.stroke();
    }
  }

  // ---------------------------------------------------------------- goals
  // Draw the netting of one goal (behind the players). side: 'left' | 'right'
  drawNet(ctx, view, side) {
    const P = CFG.pitch;
    const left = side === 'left';
    const goalLine = left ? 0 : P.length;
    const back = left ? -P.netDepth : P.length + P.netDepth;
    const halfW = P.goalWidth / 2;
    const y0 = P.width / 2 - halfW;   // far post
    const y1 = P.width / 2 + halfW;   // near post
    const height = P.goalHeight;

    const gx = view.px(goalLine);
    const gbx = view.px(back);
    const gy0 = view.py(y0);
    const gy1 = view.py(y1);
    const topY0 = view.py(y0) - height * view.heightScale;
    const topY1 = view.py(y1) - height * view.heightScale;

    // a soft dark backdrop so the net reads against the crowd
    ctx.fillStyle = 'rgba(8,26,16,0.30)';
    if (left) ctx.fillRect(gbx, topY0, gx - gbx, gy1 - topY0);
    else ctx.fillRect(gx, topY0, gbx - gx, gy1 - topY0);

    // netting lines: light, thin, semi-transparent
    ctx.strokeStyle = 'rgba(240,248,255,0.40)';
    ctx.lineWidth = Math.max(1, view.scaleX * 0.045);

    // 1) the back panel (a grid across the mouth, bulging toward the camera-side)
    const cols = 14, rows = 7;
    for (let c = 0; c <= cols; c++) {
      const u = c / cols;
      ctx.beginPath();
      for (let r = 0; r <= rows; r++) {
        const v = r / rows;
        const rip = this.rippleAt(side, u, v);
        const yy = view.py(y0 + (y1 - y0) * u) - height * view.heightScale * v;
        const xx = gbx + (left ? -1 : 1) * rip * view.scaleX * 3.0;
        if (r === 0) ctx.moveTo(xx, yy); else ctx.lineTo(xx, yy);
      }
      ctx.stroke();
    }
    for (let r = 0; r <= rows; r++) {
      const v = r / rows;
      ctx.beginPath();
      for (let c = 0; c <= cols; c++) {
        const u = c / cols;
        const rip = this.rippleAt(side, u, v);
        const yy = view.py(y0 + (y1 - y0) * u) - height * view.heightScale * v;
        const xx = gbx + (left ? -1 : 1) * rip * view.scaleX * 3.0;
        if (c === 0) ctx.moveTo(xx, yy); else ctx.lineTo(xx, yy);
      }
      ctx.stroke();
    }

    // 2) the side panel we can see: from the goal line back to the rear, at each post
    ctx.strokeStyle = 'rgba(255,255,255,0.42)';
    for (let r = 0; r <= rows; r++) {
      const v = r / rows;
      for (const yy0 of [gy0, gy1]) {
        const ripFar = this.rippleAt(side, yy0 === gy0 ? 0 : 1, v);
        ctx.beginPath();
        ctx.moveTo(gx, yy0 - height * view.heightScale * v);
        ctx.lineTo(gbx + (left ? -1 : 1) * ripFar * view.scaleX * 2.2,
          yy0 - height * view.heightScale * v * 0.86);
        ctx.stroke();
      }
    }
    // 3) the roof of the net: from the crossbar down to the back top edge
    for (let c = 0; c <= 8; c++) {
      const u = c / 8;
      const rip = this.rippleAt(side, u, 1);
      ctx.beginPath();
      ctx.moveTo(gx, view.py(y0 + (y1 - y0) * u) - height * view.heightScale);
      ctx.lineTo(gbx + (left ? -1 : 1) * rip * view.scaleX * 2.4, view.py(y0 + (y1 - y0) * u) - height * view.heightScale * 0.8);
      ctx.stroke();
    }
  }

  // The frame of one goal, drawn in front of the players so it always reads.
  drawFrame(ctx, view, side) {
    const P = CFG.pitch;
    const left = side === 'left';
    const goalLine = left ? 0 : P.length;
    const half = P.goalWidth / 2;
    const y0 = P.width / 2 - half;
    const y1 = P.width / 2 + half;
    const gx = view.px(goalLine);
    const topY0 = view.py(y0) - P.goalHeight * view.heightScale;
    const topY1 = view.py(y1) - P.goalHeight * view.heightScale;
    const botY0 = view.py(y0);
    const botY1 = view.py(y1);
    const postW = view.postW;

    const post = (x, yTop, yBot) => {
      const g = ctx.createLinearGradient(x - postW / 2, 0, x + postW / 2, 0);
      g.addColorStop(0, '#f4f7fb');
      g.addColorStop(0.5, '#ffffff');
      g.addColorStop(1, '#b9c6d4');
      ctx.fillStyle = g;
      ctx.fillRect(x - postW / 2, yTop, postW, yBot - yTop);
      ctx.fillStyle = 'rgba(0,0,0,0.20)';
      ctx.fillRect(x + postW * 0.32, yTop, Math.max(1, postW * 0.2), yBot - yTop);
      // a highlight that slides a little, so the metal reads as polished
      const lx = x - postW * 0.24 + Math.sin(this.time * 0.9) * postW * 0.07;
      ctx.fillStyle = 'rgba(255,255,255,0.90)';
      ctx.fillRect(lx, yTop + (yBot - yTop) * 0.05, Math.max(1, postW * 0.16), (yBot - yTop) * 0.90);
    };
    post(gx, topY0, botY0);
    post(gx, topY1, botY1);

    // crossbar, slightly bowed outward for a 2.5D feel
    const barH = Math.max(2.5, view.postW * 0.9);
    const barGrad = ctx.createLinearGradient(0, topY0 - barH / 2, 0, topY0 + barH / 2);
    barGrad.addColorStop(0, '#ffffff');
    barGrad.addColorStop(1, '#aebdcc');
    ctx.fillStyle = barGrad;
    ctx.beginPath();
    ctx.moveTo(gx - postW / 2, topY0 - barH * 0.3);
    ctx.quadraticCurveTo(gx, topY0 - barH * 1.5, gx + postW / 2, topY1 - barH * 0.3);
    ctx.lineTo(gx + postW / 2, topY1 + barH * 0.7);
    ctx.quadraticCurveTo(gx, topY1 + barH * 0.4, gx - postW / 2, topY0 + barH * 0.7);
    ctx.closePath();
    ctx.fill();

    // ground shadow under the goal mouth
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    ctx.beginPath();
    ctx.ellipse(gx + (left ? -view.scaleX * 0.6 : view.scaleX * 0.6),
      (botY0 + botY1) / 2, view.scaleX * 1.1, (botY1 - botY0) / 2, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}
