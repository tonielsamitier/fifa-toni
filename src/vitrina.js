// ---------------------------------------------------------------------------
//  LA VITRINA
//  Las copas en miniatura de los clubs y los trofeos individuales de cada
//  futbolista, hechos para caber en una fila de 14 píxeles al lado de un nombre.
//
//  Las copas NO se dibujan aquí otra vez: se piden a src/trofeos.js, el mismo
//  módulo que pinta el trofeo grande de la fiesta de fin de temporada, así que
//  la miniatura es exactamente la misma copa de siempre, sólo que pequeña. Lo
//  único que se dibuja en este archivo son el Balón de Oro y la Bota de Oro
//  diminutos, que a 14 píxeles necesitan una silueta más limpia que el trofeo
//  grande de la gala.
// ---------------------------------------------------------------------------

import { pintarTrofeo, pintarOrejona } from './trofeos.js';

const ORO = { luz: '#fffce8', claro: '#ffe9a0', medio: '#f0c34b', oro: '#d3a01a', oscuro: '#8a6410', sombra: '#3a2705' };

function degradado(ctx, x0, y0, x1, y1, paleta) {
  const g = ctx.createLinearGradient(x0, y0, x1, y1);
  g.addColorStop(0, paleta.luz);
  g.addColorStop(0.34, paleta.claro);
  g.addColorStop(0.64, paleta.medio);
  g.addColorStop(1, paleta.oscuro);
  return g;
}

// El Balón de Oro: la pelota dorada con sus paneles sobre una peana oscura.
function balonOro(ctx) {
  ctx.fillStyle = '#141009';
  ctx.beginPath();
  ctx.moveTo(28, 76);
  ctx.lineTo(72, 76);
  ctx.lineTo(64, 92);
  ctx.lineTo(36, 92);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.arc(50, 46, 30, 0, Math.PI * 2);
  ctx.fillStyle = degradado(ctx, 24, 20, 74, 72, ORO);
  ctx.fill();
  ctx.strokeStyle = ORO.oscuro;
  ctx.lineWidth = 3;
  ctx.beginPath();
  for (let i = 0; i < 5; i++) {
    const ang = (Math.PI * 2 / 5) * i - Math.PI / 2;
    const x = 50 + Math.cos(ang) * 10;
    const y = 42 + Math.sin(ang) * 10;
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fillStyle = ORO.oro;
  ctx.fill();
  ctx.stroke();
  [[18, 30], [82, 30], [50, 78]].forEach(([x, y]) => {
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(50, 42);
    ctx.stroke();
  });
  ctx.beginPath();
  ctx.arc(40, 32, 8, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255, 252, 226, 0.6)';
  ctx.fill();
}

// La Bota de Oro: una bota de perfil con sus tacos.
function botaOro(ctx) {
  ctx.beginPath();
  ctx.moveTo(22, 72);
  ctx.lineTo(22, 26);
  ctx.lineTo(44, 26);
  ctx.lineTo(46, 54);
  ctx.quadraticCurveTo(58, 60, 78, 62);
  ctx.quadraticCurveTo(90, 64, 90, 74);
  ctx.lineTo(22, 74);
  ctx.closePath();
  ctx.fillStyle = degradado(ctx, 18, 20, 90, 78, ORO);
  ctx.fill();
  ctx.strokeStyle = ORO.oscuro;
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(46, 34);
  ctx.lineTo(62, 38);
  ctx.lineTo(60, 52);
  ctx.lineTo(48, 52);
  ctx.closePath();
  ctx.fillStyle = ORO.claro;
  ctx.fill();
  ctx.fillStyle = ORO.oscuro;
  [26, 42, 58, 74].forEach((x) => ctx.fillRect(x, 74, 8, 10));
}

// En una caja de 100x100, para que el mismo dibujo valga a cualquier tamaño.
function enCaja(ctx, cx, cy, alto, pintar) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(alto / 100, alto / 100);
  ctx.translate(-50, -50);
  pintar(ctx);
  ctx.restore();
}

function nuevoLienzo(ancho, alto, clases) {
  const dpr = Math.min((typeof window !== 'undefined' && window.devicePixelRatio) || 1, 2);
  const lienzo = document.createElement('canvas');
  lienzo.width = Math.max(1, Math.round(ancho * dpr));
  lienzo.height = Math.max(1, Math.round(alto * dpr));
  lienzo.style.width = ancho + 'px';
  lienzo.style.height = alto + 'px';
  if (clases) lienzo.className = clases;
  lienzo.setAttribute('aria-hidden', 'true');
  return lienzo;
}

// ------------------------------------------------------- las copas de un club
// La copa de la liga de ese club, pedida al módulo de los trofeos grandes.
export function lienzoCopaDeLiga(ligaId, club = null, alto = 22) {
  const ancho = Math.max(8, Math.round(alto * 0.78));
  const lienzo = nuevoLienzo(ancho, alto, 'trofeoMini');
  try {
    pintarTrofeo(lienzo, ligaId, club);
  } catch (err) { /* si el dibujo falla, se queda el hueco: la vitrina no rompe nada */ }
  return lienzo;
}

// La Orejona de la Champions, la misma de la fiesta.
export function lienzoOrejona(club = null, alto = 22) {
  const ancho = Math.max(8, Math.round(alto * 0.78));
  const lienzo = nuevoLienzo(ancho, alto, 'trofeoMini');
  try {
    pintarOrejona(lienzo, club);
  } catch (err) { /* igual que arriba */ }
  return lienzo;
}

export function lienzoBalon(alto = 14) {
  const lienzo = nuevoLienzo(alto, alto, 'trofeoMini');
  const ctx = lienzo.getContext('2d');
  if (ctx) {
    const dpr = lienzo.width / alto;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    enCaja(ctx, alto / 2, alto / 2, alto, balonOro);
  }
  return lienzo;
}

export function lienzoBota(alto = 14) {
  const lienzo = nuevoLienzo(alto, alto, 'trofeoMini');
  const ctx = lienzo.getContext('2d');
  if (ctx) {
    const dpr = lienzo.width / alto;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    enCaja(ctx, alto / 2, alto / 2, alto, botaOro);
  }
  return lienzo;
}

// ------------------------------------------------------ la vitrina de un club
// Una fila con una copa por Liga ganada y una Orejona por Champions. Si el club
// no ha ganado nada devuelve null, y quien llama no pone nada en pantalla.
export function vitrinaDeTrofeos(titulos, opciones = {}) {
  const ligas = Math.max(0, Math.round(Number(titulos && titulos.ligas) || 0));
  const champions = Math.max(0, Math.round(Number(titulos && titulos.champions) || 0));
  if (!ligas && !champions) return null;
  const alto = opciones.alto || 22;
  const fila = document.createElement('span');
  fila.className = 'vitrina' + (opciones.clase ? ' ' + opciones.clase : '');
  for (let i = 0; i < ligas; i++) fila.appendChild(lienzoCopaDeLiga(opciones.ligaId, opciones.club || null, alto));
  for (let i = 0; i < champions; i++) fila.appendChild(lienzoOrejona(opciones.club || null, alto));
  const partes = [];
  if (ligas) partes.push(ligas + (ligas === 1 ? ' Liga' : ' Ligas'));
  if (champions) partes.push(champions + (champions === 1 ? ' Champions' : ' Champions'));
  const texto = 'Vitrina: ' + partes.join(' · ');
  fila.title = texto;
  fila.setAttribute('role', 'img');
  fila.setAttribute('aria-label', texto);
  return fila;
}

// ------------------------------------------- los trofeos de un futbolista
// Tantas pelotas doradas como Balones de Oro y tantas botas como Botas de Oro.
// Los trofeos son suyos: viajan con él si lo fichan y se van con él al retirarse.
export function insigniasDeJugador(jugador, opciones = {}) {
  const balones = Math.max(0, Math.round(Number(jugador && jugador.balonesDeOro) || 0));
  const botas = Math.max(0, Math.round(Number(jugador && jugador.botasDeOro) || 0));
  if (!balones && !botas) return null;
  const alto = opciones.alto || 13;
  const cajaInsignias = document.createElement('span');
  cajaInsignias.className = 'insignias' + (opciones.clase ? ' ' + opciones.clase : '');
  for (let i = 0; i < balones; i++) cajaInsignias.appendChild(lienzoBalon(alto));
  for (let i = 0; i < botas; i++) cajaInsignias.appendChild(lienzoBota(alto));
  const partes = [];
  if (balones) partes.push(balones + (balones === 1 ? ' Balón de Oro' : ' Balones de Oro'));
  if (botas) partes.push(botas + (botas === 1 ? ' Bota de Oro' : ' Botas de Oro'));
  const texto = partes.join(' · ');
  cajaInsignias.title = texto;
  cajaInsignias.setAttribute('role', 'img');
  cajaInsignias.setAttribute('aria-label', texto);
  return cajaInsignias;
}

// -------------------------------------------------- iconos sueltos en un canvas
// Para el campo de la alineación, donde el nombre se pinta a mano: un Balón de
// Oro diminuto centrado en (cx, cy) y una Bota de Oro del mismo alto.
export function dibujarBalonMini(ctx, cx, cy, alto) {
  if (!ctx || !(alto > 0)) return;
  enCaja(ctx, cx, cy, alto, balonOro);
}

export function dibujarBotaMini(ctx, cx, cy, alto) {
  if (!ctx || !(alto > 0)) return;
  enCaja(ctx, cx, cy, alto, botaOro);
}
