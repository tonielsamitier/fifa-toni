// ---------------------------------------------------------------------------
//  The side-on "TV" camera: metres in, pixels out.
//  The 105 m length always fits the canvas width; the 68 m width is squashed
//  into a band, so a straight line on the grass stays straight on screen and
//  things further away are drawn a little smaller (2.5D).
// ---------------------------------------------------------------------------

import { CFG, clamp } from './config.js';

export class View {
  constructor(w = 960, h = 540) {
    this.resize(w, h);
  }

  resize(w, h) {
    const v = CFG.view;
    this.w = w;
    this.h = h;
    this.marginX = w * v.marginX;
    this.originX = this.marginX;
    this.scaleX = (w - 2 * this.marginX) / CFG.pitch.length;
    this.farY = h * v.farLineY;
    this.nearY = h * v.nearLineY;
    this.depthScale = (this.nearY - this.farY) / CFG.pitch.width;
    this.playerH = clamp(h * v.playerHeight, v.minPlayerHeight, v.maxPlayerHeight);
    this.heightScale = this.playerH / CFG.player.meterHeight;
    this.standsTop = 0;
    this.standsBottom = h * v.standsHeight;
    this.ballR = Math.max(4.5, this.playerH * 0.115);
    this.goalHeight = CFG.pitch.goalHeight * this.heightScale;
    this.postW = Math.max(2.5, this.scaleX * CFG.pitch.postRadius * 2);
    this.apronTop = this.nearY;
  }

  px(x) {
    return this.originX + x * this.scaleX;
  }

  // Ground position. y = 0 is the far touchline, y = 68 the near one.
  py(y, z = 0) {
    return this.farY + y * this.depthScale - (z || 0) * this.heightScale;
  }

  // Things further away are drawn slightly smaller.
  sizeAt(y) {
    return 0.88 + 0.24 * (y / CFG.pitch.width);
  }

  // Convert a canvas point back to a spot on the grass (used by aiming).
  toWorld(px, py) {
    return {
      x: (px - this.originX) / this.scaleX,
      y: (py - this.farY) / this.depthScale
    };
  }
}

// A few small drawing helpers shared by the pitch, players and HUD.
export function roundRect(ctx, x, y, w, h, r) {
  const rr = Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

export function ellipseFill(ctx, cx, cy, rx, ry, fill) {
  ctx.beginPath();
  ctx.ellipse(cx, cy, Math.abs(rx), Math.abs(ry), 0, 0, Math.PI * 2);
  ctx.fillStyle = fill;
  ctx.fill();
}

// Shade a hex colour: t = -1 darkens to black, +1 lightens to white.
export function shade(hex, t) {
  const h = hex.replace('#', '');
  const n = parseInt(h.length === 3 ? h.split('').map((c) => c + c).join('') : h, 16);
  let r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  if (t < 0) {
    r = Math.round(r * (1 + t)); g = Math.round(g * (1 + t)); b = Math.round(b * (1 + t));
  } else {
    r = Math.round(r + (255 - r) * t); g = Math.round(g + (255 - g) * t); b = Math.round(b + (255 - b) * t);
  }
  return `rgb(${r},${g},${b})`;
}
