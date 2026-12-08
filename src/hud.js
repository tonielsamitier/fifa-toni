// ---------------------------------------------------------------------------
//  On-screen information, broadcast style: a scoreboard pinned to the top with
//  crests, names, the score and the clock, plus the glowing GOOOL sign, the
//  charge meter and short messages (kick-off, half time, the shoot-out).
// ---------------------------------------------------------------------------

import { CFG, clamp } from './config.js';
import { roundRect } from './view.js';

export function drawCrest(ctx, cx, cy, r, crest) {
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.closePath();
  ctx.fillStyle = crest.bg;
  ctx.fill();
  ctx.clip();
  ctx.fillStyle = crest.fg;
  if (crest.shape === 'stripe') {
    ctx.fillRect(cx - r * 0.28, cy - r, r * 0.56, r * 2);
    ctx.fillStyle = 'rgba(255,255,255,0.20)';
    ctx.fillRect(cx - r, cy - r * 0.16, r * 2, r * 0.32);
  } else if (crest.shape === 'ring') {
    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.55, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = crest.fg;
    ctx.lineWidth = r * 0.16;
    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.82, 0, Math.PI * 2);
    ctx.stroke();
  } else if (crest.shape === 'chevron') {
    ctx.beginPath();
    ctx.moveTo(cx - r * 0.7, cy + r * 0.5);
    ctx.lineTo(cx, cy - r * 0.6);
    ctx.lineTo(cx + r * 0.7, cy + r * 0.5);
    ctx.closePath();
    ctx.fill();
  } else {
    ctx.beginPath();
    ctx.arc(cx, cy - r * 0.2, r * 0.42, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(cx - r * 0.5, cy + r * 0.1, r, r * 0.42);
  }
  ctx.restore();
  ctx.strokeStyle = 'rgba(255,255,255,0.55)';
  ctx.lineWidth = Math.max(1, r * 0.09);
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.97, 0, Math.PI * 2);
  ctx.stroke();
}

export class Hud {
  constructor() {
    this.goalBanner = 0;
    this.goalSide = 'home';
    this.goalScorer = '';
    this.flash = 0;
    this.hintTime = 0;
    this.charge = 0;
  }

  showGoal(team, nombre) {
    this.goalBanner = CFG.ui.goalBannerTime;
    this.goalSide = team;
    this.goalScorer = nombre || '';
    this.flash = 1;
  }

  update(dt) {
    this.goalBanner = Math.max(0, this.goalBanner - dt);
    this.flash = Math.max(0, this.flash - dt * 1.5);
  }

  // ------------------------------------------------------------- scoreboard
  drawScoreboard(ctx, view, game) {
    // en la tanda el marcador se va al centro, en una barra con los dos
    // escudos y los círculos de cada lanzamiento
    if (game.phase === 'pens' || (game.pens && game.pens.done)) {
      this.drawPensBar(ctx, view, game);
      return;
    }
    const w = view.w;
    const bw = clamp(w * 0.56, 320, 720);
    const bh = clamp(view.h * 0.074, 36, 62);
    const x0 = clamp(w * 0.012, 8, w * 0.3);   // the brief asks for the top corner
    const y0 = Math.max(8, view.h * 0.014);
    const r = bh * 0.16;

    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.45)';
    ctx.shadowBlur = 14;
    ctx.shadowOffsetY = 4;
    roundRect(ctx, x0, y0, bw, bh, r);
    ctx.fillStyle = 'rgba(10,18,28,0.90)';
    ctx.fill();
    ctx.restore();

    // club colour ticks at each end
    ctx.save();
    roundRect(ctx, x0, y0, bw, bh, r);
    ctx.clip();
    ctx.fillStyle = game.homeKit.shirt;
    ctx.fillRect(x0, y0, bw * 0.02, bh);
    ctx.fillStyle = game.awayKit.shirt;
    ctx.fillRect(x0 + bw * 0.98, y0, bw * 0.02, bh);
    ctx.fillStyle = 'rgba(255,255,255,0.06)';
    ctx.fillRect(x0, y0, bw, bh * 0.42);
    ctx.restore();

    const pad = bw * 0.022;
    const crestR = bh * 0.30;
    const fs = Math.round(bh * 0.33);
    const scoreFs = Math.round(bh * 0.52);

    // clock block
    const clockW = bw * 0.235;
    const cx = x0 + bw / 2;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#eef6ff';
    ctx.font = `700 ${Math.round(bh * 0.40)}px "Segoe UI", system-ui, sans-serif`;
    ctx.fillText(game.clockText(), cx, y0 + bh * 0.44);
    ctx.font = `600 ${Math.round(bh * 0.20)}px "Segoe UI", system-ui, sans-serif`;
    ctx.fillStyle = 'rgba(200,220,240,0.75)';
    ctx.fillText(game.halfLabel(), cx, y0 + bh * 0.78);

    // home side
    const homeCx = x0 + pad + crestR;
    drawCrest(ctx, homeCx, y0 + bh / 2, crestR, game.homeCrest);
    ctx.textAlign = 'left';
    ctx.fillStyle = '#f2f7ff';
    ctx.font = `700 ${fs}px "Segoe UI", system-ui, sans-serif`;
    let homeName = game.homeName;
    const maxNameW = (bw - clockW) / 2 - crestR * 2 - pad * 2.4;
    while (ctx.measureText(homeName).width > maxNameW && homeName.length > 3) {
      homeName = homeName.slice(0, -2);
    }
    ctx.fillText(homeName + (homeName !== game.homeName ? '…' : ''), homeCx + crestR * 1.35, y0 + bh / 2);
    ctx.textAlign = 'right';
    ctx.font = `800 ${scoreFs}px "Segoe UI", system-ui, sans-serif`;
    ctx.fillStyle = '#ffffff';
    ctx.fillText(String(game.score.home), cx - clockW / 2 - pad, y0 + bh / 2);

    // away side
    const awayCx = x0 + bw - pad - crestR;
    drawCrest(ctx, awayCx, y0 + bh / 2, crestR, game.awayCrest);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#f2f7ff';
    ctx.font = `700 ${fs}px "Segoe UI", system-ui, sans-serif`;
    let awayName = game.awayName;
    while (ctx.measureText(awayName).width > maxNameW && awayName.length > 3) {
      awayName = awayName.slice(0, -2);
    }
    ctx.fillText((awayName !== game.awayName ? '…' : '') + awayName, awayCx - crestR * 1.35, y0 + bh / 2);
    ctx.textAlign = 'left';
    ctx.font = `800 ${scoreFs}px "Segoe UI", system-ui, sans-serif`;
    ctx.fillStyle = '#ffffff';
    ctx.fillText(String(game.score.away), cx + clockW / 2 + pad, y0 + bh / 2);
    ctx.textAlign = 'left';

    // "GOOOL" flash border in the scorer's colours
    if (this.flash > 0.01 && this.goalBanner > 0) {
      ctx.save();
      ctx.globalAlpha = this.flash * 0.10;
      const col = this.goalSide === 'home' ? game.homeKit.shirt : game.awayKit.shirt;
      ctx.strokeStyle = col;
      ctx.lineWidth = 3;
      roundRect(ctx, x0 - 3, y0 - 3, bw + 6, bh + 6, r + 3);
      ctx.stroke();
      ctx.restore();
    }
  }

  // ------------------------------------------------------- shoot-out bar
  // En la tanda el marcador se va arriba al centro: los dos escudos, el
  // resultado de la tanda en medio y los círculos de cada lanzamiento
  // (verde = gol, rojo = fallo, hueco = todavía no ha tirado). En la muerte
  // súbita van saliendo huecos nuevos a los dos lados.
  drawPensBar(ctx, view, game) {
    const pen = game.pens || { kicks: { home: [], away: [] } };
    const home = pen.kicks.home || [];
    const away = pen.kicks.away || [];
    const slots = Math.max(CFG.match.penaltyRounds, home.length, away.length);
    const golesCasa = home.filter(Boolean).length;
    const golesFuera = away.filter(Boolean).length;

    const bh = clamp(view.h * 0.10, 52, 84);
    const pad = bh * 0.30;
    const crestR = bh * 0.26;
    const dotR = bh * 0.072;
    const gap = dotR * 2.9;
    const dotsW = slots * gap;
    const scoreW = bh * 1.45;
    const bw = Math.min(
      view.w * 0.94,
      pad * 2 + crestR * 4 + dotsW * 2 + scoreW + bh * 1.15
    );
    const x0 = (view.w - bw) / 2;
    const y0 = Math.max(8, view.h * 0.014);
    const midY = y0 + bh * 0.5;
    const r = bh * 0.24;

    // la barra, bien legible sobre el césped
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.55)';
    ctx.shadowBlur = 18;
    ctx.shadowOffsetY = 5;
    roundRect(ctx, x0, y0, bw, bh, r);
    ctx.fillStyle = 'rgba(9,17,26,0.94)';
    ctx.fill();
    ctx.restore();
    roundRect(ctx, x0, y0, bw, bh, r);
    ctx.strokeStyle = 'rgba(255,255,255,0.22)';
    ctx.lineWidth = Math.max(1, bh * 0.02);
    ctx.stroke();

    // los dos escudos
    const casaCx = x0 + pad + crestR;
    const fueraCx = x0 + bw - pad - crestR;
    drawCrest(ctx, casaCx, midY, crestR, game.homeCrest);
    drawCrest(ctx, fueraCx, midY, crestR, game.awayCrest);

    // los círculos de cada lanzamiento, del centro hacia fuera
    const pintar = (sx, list, hacia) => {
      for (let i = 0; i < slots; i++) {
        const x = sx + hacia * i * gap;
        const k = list[i];
        ctx.beginPath();
        ctx.arc(x, midY, dotR, 0, Math.PI * 2);
        if (k === undefined) {
          ctx.fillStyle = 'rgba(255,255,255,0.14)';
          ctx.fill();
          ctx.strokeStyle = 'rgba(255,255,255,0.32)';
          ctx.lineWidth = Math.max(1, bh * 0.016);
          ctx.stroke();
        } else {
          ctx.fillStyle = k ? '#4fd48a' : '#e2564a';
          ctx.fill();
        }
      }
    };
    pintar(casaCx + crestR + bh * 0.40, home, 1);
    pintar(fueraCx - crestR - bh * 0.40, away, -1);

    // el marcador de la tanda en el centro
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ffffff';
    ctx.font = `800 ${Math.round(bh * 0.40)}px "Segoe UI", system-ui, sans-serif`;
    ctx.fillText(`${golesCasa} - ${golesFuera}`, x0 + bw / 2, midY - bh * 0.02);
    ctx.font = `700 ${Math.round(bh * 0.15)}px "Segoe UI", system-ui, sans-serif`;
    ctx.fillStyle = 'rgba(200,220,240,0.72)';
    ctx.fillText('TANDA', x0 + bw / 2, midY + bh * 0.26);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
  }

  // ------------------------------------------------------------ GOOOL sign
  drawGoalBanner(ctx, view, game) {
    if (this.goalBanner <= 0) return;
    const t = 1 - this.goalBanner / CFG.ui.goalBannerTime;
    const grow = Math.min(1, t * 6);
    const wobble = Math.sin(t * 22) * 0.02 * (1 - t);
    const cx = view.w / 2;
    const cy = view.h * 0.40;
    const scale = 0.7 + grow * 0.42 + wobble;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(scale, scale);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    // the glowing sign behind the word
    const glow = ctx.createRadialGradient(0, 0, 10, 0, 0, view.w * 0.32);
    glow.addColorStop(0, 'rgba(255,240,120,0.35)');
    glow.addColorStop(0.45, 'rgba(255,180,40,0.18)');
    glow.addColorStop(1, 'rgba(255,180,40,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(-view.w, -view.h, view.w * 2, view.h * 2);

    const size = clamp(view.w * 0.115, 42, 170);
    ctx.font = `900 ${size}px "Segoe UI Black", "Arial Black", system-ui, sans-serif`;
    ctx.lineWidth = size * 0.10;
    ctx.strokeStyle = 'rgba(20,26,34,0.85)';
    ctx.strokeText('¡GOOOOL!', 0, 0);
    const g = ctx.createLinearGradient(0, -size * 0.6, 0, size * 0.6);
    g.addColorStop(0, '#fffbe0');
    g.addColorStop(0.5, '#ffd83a');
    g.addColorStop(1, '#ff9d18');
    ctx.fillStyle = g;
    ctx.shadowColor = 'rgba(255,190,40,0.85)';
    ctx.shadowBlur = 26;
    ctx.fillText('¡GOOOOL!', 0, 0);

    // whose goal
    ctx.shadowBlur = 0;
    ctx.font = `700 ${Math.round(size * 0.28)}px "Segoe UI", system-ui, sans-serif`;
    ctx.fillStyle = '#ffffff';
    const scorer = this.goalSide === 'home' ? game.homeName : game.awayName;
    ctx.fillText(scorer, 0, size * 0.78);

    // y debajo, el nombre del que la metió (cuando el partido trae plantilla)
    if (this.goalScorer) {
      ctx.font = `800 ${Math.round(size * 0.21)}px "Segoe UI", system-ui, sans-serif`;
      ctx.fillStyle = '#ffe9a8';
      ctx.fillText(this.goalScorer, 0, size * 1.08);
    }
    ctx.restore();
  }

  // --------------------------------------------------------------- messages
  drawMessage(ctx, view, title, subtitle, tint = 'rgba(8,16,26,0.72)') {
    const w = view.w;
    const bw = clamp(w * 0.5, 280, 620);
    const bh = clamp(view.h * 0.16, 70, 130);
    const x = (w - bw) / 2;
    const y = view.h * 0.36;
    roundRect(ctx, x, y, bw, bh, bh * 0.18);
    ctx.fillStyle = tint;
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.18)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ffffff';
    ctx.font = `800 ${Math.round(bh * 0.34)}px "Segoe UI", system-ui, sans-serif`;
    ctx.fillText(title, w / 2, y + bh * 0.41);
    if (subtitle) {
      ctx.fillStyle = 'rgba(214,230,246,0.85)';
      ctx.font = `600 ${Math.round(bh * 0.17)}px "Segoe UI", system-ui, sans-serif`;
      ctx.fillText(subtitle, w / 2, y + bh * 0.72);
    }
    ctx.textAlign = 'left';
  }

  // ------------------------------------------------------------ charge meter
  drawCharge(ctx, view, player, amount) {
    if (amount <= 0.01 || !player) return;
    const px = view.px(player.x);
    const py = view.py(player.y) + view.playerH * 0.16;
    const w = view.playerH * 0.74;
    const h = Math.max(4, view.playerH * 0.11);
    roundRect(ctx, px - w / 2, py, w, h, h / 2);
    ctx.fillStyle = 'rgba(10,18,28,0.75)';
    ctx.fill();
    const g = ctx.createLinearGradient(px - w / 2, 0, px + w / 2, 0);
    g.addColorStop(0, '#7ef0a0');
    g.addColorStop(0.6, '#ffe14a');
    g.addColorStop(1, '#ff6a3d');
    roundRect(ctx, px - w / 2 + 1, py + 1, (w - 2) * amount, h - 2, (h - 2) / 2);
    ctx.fillStyle = g;
    ctx.fill();
  }

  // ----------------------------------------------------------- control hints
  drawHints(ctx, view, touch) {
    if (this.hintTime > CFG.ui.hintFade) return;
    const alpha = clamp((CFG.ui.hintFade - this.hintTime) / 2, 0, 1);
    ctx.save();
    ctx.globalAlpha = alpha * 0.9;
    const lines = touch
      ? ['Joystick: mover  •  PASAR  •  CHUTAR (mantén)  •  CAMBIAR']
      : ['En pantalla: joystick para mover, PASAR, CHUTAR (mantén) y CAMBIAR   •   Teclado: flechas, ESPACIO, J, L'];
    ctx.font = `600 ${Math.round(clamp(view.h * 0.022, 11, 18))}px "Segoe UI", system-ui, sans-serif`;
    const pad = 10;
    const tw = ctx.measureText(lines[0]).width;
    const x = view.w / 2 - tw / 2 - pad;
    const y = view.h - Math.max(34, view.h * 0.055);
    roundRect(ctx, x, y, tw + pad * 2, Math.max(24, view.h * 0.038), 10);
    ctx.fillStyle = 'rgba(8,16,26,0.55)';
    ctx.fill();
    ctx.fillStyle = '#e8f1fb';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(lines[0], view.w / 2, y + Math.max(24, view.h * 0.038) / 2);
    ctx.restore();
    ctx.textAlign = 'left';
  }
}
