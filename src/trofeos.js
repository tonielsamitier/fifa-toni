// ---------------------------------------------------------------------------
//  trofeos.js — todos los trofeos, dibujados a mano con Canvas 2D.
//
//  No se carga ninguna imagen: cada copa es un dibujo vectorial (trazos,
//  degradados metálicos y sombras), así que el mismo código sirve para una fila
//  pequeña del palmarés y para la pantalla grande del campeón de Europa, y no
//  hay ficheros que puedan faltar. Cada trofeo se dibuja dentro de una caja de
//  100 x 140 unidades con el suelo en y = 136, y luego se escala al canvas que
//  lo pide, así que el dibujo no depende del tamaño.
// ---------------------------------------------------------------------------

const PLATA = 'plata';
const ORO = 'oro';

// Cada metal son cinco tonos: borde oscuro, medio, luz, sombra y borde.
const METALES = {
  plata: ['#6f7d8d', '#c3cede', '#f4f9ff', '#9eacbd', '#5f6d7d'],
  oro: ['#8a5f12', '#d9a326', '#fff3b8', '#c08a1c', '#77500e']
};

function metal(ctx, x0, x1, tipo) {
  const t = METALES[tipo] || METALES[PLATA];
  const g = ctx.createLinearGradient(x0, 0, x1, 0);
  g.addColorStop(0, t[0]);
  g.addColorStop(0.18, t[1]);
  g.addColorStop(0.38, t[2]);
  g.addColorStop(0.52, t[1]);
  g.addColorStop(0.72, t[3]);
  g.addColorStop(0.88, t[1]);
  g.addColorStop(1, t[4]);
  return g;
}

function redondo(ctx, x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.lineTo(x + w - rr, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rr);
  ctx.lineTo(x + w, y + h - rr);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rr, y + h);
  ctx.lineTo(x + rr, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rr);
  ctx.lineTo(x, y + rr);
  ctx.quadraticCurveTo(x, y, x + rr, y);
  ctx.closePath();
}

function elipse(ctx, cx, cy, rx, ry) {
  ctx.beginPath();
  ctx.ellipse(cx, cy, Math.max(0.1, rx), Math.max(0.1, ry), 0, 0, Math.PI * 2);
}

// La sombra suave que apoya el trofeo en el suelo.
function sombra(ctx, cx, base, rx) {
  const g = ctx.createRadialGradient(cx, base, 1, cx, base, rx);
  g.addColorStop(0, 'rgba(0, 0, 0, 0.45)');
  g.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = g;
  elipse(ctx, cx, base, rx, rx * 0.26);
  ctx.fill();
}

// El cuerpo de una copa: boca ancha arriba y cuello estrecho abajo.
function cuerpoCopa(ctx, cx, arriba, alto, anchoBoca, anchoPie) {
  const b = anchoBoca / 2;
  const p = anchoPie / 2;
  ctx.beginPath();
  ctx.moveTo(cx - b, arriba);
  ctx.bezierCurveTo(cx - b, arriba + alto * 0.56, cx - p * 1.6, arriba + alto * 0.70, cx - p, arriba + alto);
  ctx.lineTo(cx + p, arriba + alto);
  ctx.bezierCurveTo(cx + p * 1.6, arriba + alto * 0.70, cx + b, arriba + alto * 0.56, cx + b, arriba);
  ctx.closePath();
}

// El borde de la copa: un anillo metálico con el interior en sombra.
function bocaCopa(ctx, cx, y, medioAncho, tipo) {
  elipse(ctx, cx, y, medioAncho, medioAncho * 0.19);
  ctx.fillStyle = metal(ctx, cx - medioAncho, cx + medioAncho, tipo);
  ctx.fill();
  elipse(ctx, cx, y + 0.6, medioAncho * 0.86, medioAncho * 0.15);
  ctx.fillStyle = 'rgba(12, 20, 30, 0.55)';
  ctx.fill();
}

// Un brillo vertical que da el golpe de luz del metal pulido.
function brillo(ctx, x, y, w, h, alfa) {
  const g = ctx.createLinearGradient(x, 0, x + w, 0);
  g.addColorStop(0, 'rgba(255, 255, 255, 0)');
  g.addColorStop(0.5, 'rgba(255, 255, 255, ' + alfa + ')');
  g.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = g;
  redondo(ctx, x, y, w, h, w / 2);
  ctx.fill();
}

// ---------------------------------------------------------------------------
//  Los ocho trofeos de liga, cada uno con su forma y sus colores.
// ---------------------------------------------------------------------------

// ESPAÑA: copa de plata con dos asas grandes y peana oscura.
function trofeoEspana(ctx) {
  sombra(ctx, 50, 137, 40);
  ctx.fillStyle = '#12161d';
  redondo(ctx, 23, 118, 54, 17, 4);
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.10)';
  redondo(ctx, 23, 118, 54, 4, 2);
  ctx.fill();
  ctx.fillStyle = metal(ctx, 41, 59, PLATA);
  ctx.fillRect(43, 100, 14, 20);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.20)';
  ctx.fillRect(48, 100, 4, 20);

  // las dos asas, abiertas
  ctx.lineCap = 'round';
  ctx.strokeStyle = metal(ctx, 6, 34, PLATA);
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(22, 40);
  ctx.bezierCurveTo(-1, 50, 5, 90, 33, 95);
  ctx.stroke();
  ctx.strokeStyle = metal(ctx, 66, 94, PLATA);
  ctx.beginPath();
  ctx.moveTo(78, 40);
  ctx.bezierCurveTo(101, 50, 95, 90, 67, 95);
  ctx.stroke();

  cuerpoCopa(ctx, 50, 32, 74, 60, 13);
  ctx.fillStyle = metal(ctx, 20, 80, PLATA);
  ctx.fill();
  brillo(ctx, 34, 40, 9, 58, 0.55);
  bocaCopa(ctx, 50, 32, 30, PLATA);
}

// INGLATERRA: copa de oro, corona encima y cintas en las asas.
function trofeoInglaterra(ctx) {
  sombra(ctx, 50, 137, 38);
  ctx.fillStyle = '#101319';
  redondo(ctx, 25, 120, 50, 15, 5);
  ctx.fill();
  ctx.fillStyle = metal(ctx, 28, 72, ORO);
  redondo(ctx, 30, 115, 40, 7, 3);
  ctx.fill();
  ctx.fillStyle = metal(ctx, 40, 60, ORO);
  ctx.fillRect(42, 102, 16, 15);

  ctx.lineCap = 'round';
  ctx.strokeStyle = metal(ctx, 14, 32, ORO);
  ctx.lineWidth = 5.5;
  ctx.beginPath();
  ctx.moveTo(23, 48);
  ctx.bezierCurveTo(6, 58, 11, 84, 31, 90);
  ctx.stroke();
  ctx.strokeStyle = metal(ctx, 68, 86, ORO);
  ctx.beginPath();
  ctx.moveTo(77, 48);
  ctx.bezierCurveTo(94, 58, 89, 84, 69, 90);
  ctx.stroke();

  cuerpoCopa(ctx, 50, 44, 60, 56, 15);
  ctx.fillStyle = metal(ctx, 22, 78, ORO);
  ctx.fill();
  brillo(ctx, 36, 50, 8, 46, 0.5);
  bocaCopa(ctx, 50, 44, 28, ORO);

  // las cintas que cuelgan de las asas
  ctx.fillStyle = '#6fc7e8';
  ctx.beginPath();
  ctx.moveTo(20, 62);
  ctx.lineTo(27, 64);
  ctx.lineTo(26, 86);
  ctx.lineTo(19, 80);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#a9e4f7';
  ctx.beginPath();
  ctx.moveTo(72, 64);
  ctx.lineTo(79, 62);
  ctx.lineTo(80, 82);
  ctx.lineTo(73, 87);
  ctx.closePath();
  ctx.fill();

  // la corona, arriba del todo
  ctx.fillStyle = metal(ctx, 34, 66, ORO);
  ctx.beginPath();
  ctx.moveTo(35, 30);
  ctx.lineTo(64, 30);
  ctx.lineTo(66, 22);
  ctx.lineTo(57, 26);
  ctx.lineTo(50, 10);
  ctx.lineTo(43, 26);
  ctx.lineTo(34, 22);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = metal(ctx, 34, 66, ORO);
  redondo(ctx, 34, 30, 32, 7, 3);
  ctx.fill();
  ctx.fillStyle = '#fff6cf';
  elipse(ctx, 50, 9.5, 3, 3);
  ctx.fill();
}

// ALEMANIA: la ensaladera de plata, redonda y baja, con dos asas pequeñas.
function trofeoAlemania(ctx) {
  sombra(ctx, 50, 137, 42);
  ctx.fillStyle = metal(ctx, 36, 64, PLATA);
  ctx.beginPath();
  ctx.moveTo(40, 112);
  ctx.lineTo(60, 112);
  ctx.lineTo(66, 130);
  ctx.lineTo(34, 130);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
  redondo(ctx, 34, 128, 32, 4, 2);
  ctx.fill();
  ctx.fillStyle = metal(ctx, 44, 56, PLATA);
  ctx.fillRect(45, 96, 10, 18);

  // las asas pequeñas de la bandeja
  ctx.strokeStyle = metal(ctx, 2, 26, PLATA);
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(12, 74, 12, -1.2, 1.2);
  ctx.stroke();
  ctx.strokeStyle = metal(ctx, 74, 98, PLATA);
  ctx.beginPath();
  ctx.arc(88, 74, 12, Math.PI - 1.2, Math.PI + 1.2, false);
  ctx.stroke();

  // el cuerpo bajo de la ensaladera
  ctx.beginPath();
  ctx.moveTo(6, 62);
  ctx.bezierCurveTo(8, 92, 30, 100, 50, 100);
  ctx.bezierCurveTo(70, 100, 92, 92, 94, 62);
  ctx.closePath();
  ctx.fillStyle = metal(ctx, 6, 94, PLATA);
  ctx.fill();
  brillo(ctx, 24, 66, 13, 28, 0.45);

  // el borde de la bandeja, visto casi de frente
  elipse(ctx, 50, 62, 44, 11);
  ctx.fillStyle = metal(ctx, 6, 94, PLATA);
  ctx.fill();
  elipse(ctx, 50, 63, 37, 7.5);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.62)';
  ctx.fill();
  elipse(ctx, 50, 64.5, 33, 5.5);
  ctx.fillStyle = 'rgba(120, 135, 152, 0.55)';
  ctx.fill();
}

// ITALIA: copa moderna de oro sobre una peana azul.
function trofeoItalia(ctx) {
  sombra(ctx, 50, 137, 36);
  // la peana azul, con su aro de plata
  ctx.fillStyle = '#16306e';
  redondo(ctx, 29, 108, 42, 29, 7);
  ctx.fill();
  ctx.fillStyle = 'rgba(90, 140, 255, 0.45)';
  redondo(ctx, 32, 111, 16, 22, 6);
  ctx.fill();
  ctx.fillStyle = metal(ctx, 28, 72, PLATA);
  redondo(ctx, 27, 104, 46, 7, 3);
  ctx.fill();

  ctx.lineCap = 'round';
  ctx.strokeStyle = metal(ctx, 16, 34, ORO);
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(26, 44);
  ctx.bezierCurveTo(10, 56, 14, 88, 33, 94);
  ctx.stroke();
  ctx.strokeStyle = metal(ctx, 66, 84, ORO);
  ctx.beginPath();
  ctx.moveTo(74, 44);
  ctx.bezierCurveTo(90, 56, 86, 88, 67, 94);
  ctx.stroke();

  // copa esbelta
  cuerpoCopa(ctx, 50, 34, 70, 44, 12);
  ctx.fillStyle = metal(ctx, 26, 74, ORO);
  ctx.fill();
  brillo(ctx, 37, 42, 8, 54, 0.55);
  // el anillo que ciñe la copa
  ctx.fillStyle = metal(ctx, 34, 66, ORO);
  redondo(ctx, 34, 76, 32, 6, 3);
  ctx.fill();
  bocaCopa(ctx, 50, 34, 22, ORO);
}

// FRANCIA: copa de plata de cuerpo hexagonal y peana tricolor.
function trofeoFrancia(ctx) {
  sombra(ctx, 50, 137, 36);
  // peana con la bandera francesa
  ctx.fillStyle = '#101319';
  redondo(ctx, 26, 112, 48, 24, 4);
  ctx.fill();
  ctx.fillStyle = '#1f3fbf';
  ctx.fillRect(28, 116, 15, 16);
  ctx.fillStyle = '#f4f7ff';
  ctx.fillRect(43, 116, 14, 16);
  ctx.fillStyle = '#e0322f';
  ctx.fillRect(57, 116, 15, 16);
  ctx.fillStyle = metal(ctx, 44, 56, PLATA);
  ctx.fillRect(45, 100, 10, 14);

  // asas rectas
  ctx.strokeStyle = metal(ctx, 10, 30, PLATA);
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(24, 44);
  ctx.lineTo(12, 62);
  ctx.lineTo(26, 84);
  ctx.stroke();
  ctx.strokeStyle = metal(ctx, 70, 90, PLATA);
  ctx.beginPath();
  ctx.moveTo(76, 44);
  ctx.lineTo(88, 62);
  ctx.lineTo(74, 84);
  ctx.stroke();

  // cuerpo hexagonal
  ctx.beginPath();
  ctx.moveTo(22, 34);
  ctx.lineTo(78, 34);
  ctx.lineTo(70, 62);
  ctx.lineTo(60, 100);
  ctx.lineTo(40, 100);
  ctx.lineTo(30, 62);
  ctx.closePath();
  ctx.fillStyle = metal(ctx, 22, 78, PLATA);
  ctx.fill();
  brillo(ctx, 38, 42, 8, 50, 0.5);
  elipse(ctx, 50, 34, 28, 5.5);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
  ctx.fill();
  elipse(ctx, 50, 35, 23, 3.6);
  ctx.fillStyle = 'rgba(40, 55, 70, 0.45)';
  ctx.fill();
}

// HOLANDA: la bandeja de plata con la cinta naranja.
function trofeoHolanda(ctx) {
  sombra(ctx, 50, 137, 40);
  ctx.fillStyle = metal(ctx, 40, 60, PLATA);
  ctx.beginPath();
  ctx.moveTo(42, 114);
  ctx.lineTo(58, 114);
  ctx.lineTo(64, 131);
  ctx.lineTo(36, 131);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(0, 0, 0, 0.25)';
  redondo(ctx, 36, 129, 28, 4, 2);
  ctx.fill();

  ctx.strokeStyle = metal(ctx, 4, 26, PLATA);
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(14, 78, 11, -1.3, 1.3);
  ctx.stroke();
  ctx.strokeStyle = metal(ctx, 74, 96, PLATA);
  ctx.beginPath();
  ctx.arc(86, 78, 11, Math.PI - 1.3, Math.PI + 1.3, false);
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(10, 68);
  ctx.bezierCurveTo(12, 92, 30, 100, 50, 100);
  ctx.bezierCurveTo(70, 100, 88, 92, 90, 68);
  ctx.closePath();
  ctx.fillStyle = metal(ctx, 10, 90, PLATA);
  ctx.fill();

  elipse(ctx, 50, 68, 40, 9.5);
  ctx.fillStyle = metal(ctx, 10, 90, PLATA);
  ctx.fill();
  elipse(ctx, 50, 69, 34, 6.5);
  ctx.fillStyle = 'rgba(214, 232, 245, 0.65)';
  ctx.fill();

  // la banda naranja cruzando la bandeja
  ctx.fillStyle = '#f08a1e';
  ctx.beginPath();
  ctx.moveTo(20, 66);
  ctx.bezierCurveTo(30, 58, 70, 58, 80, 66);
  ctx.bezierCurveTo(70, 74, 30, 74, 20, 66);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.25)';
  ctx.fillRect(38, 62, 24, 3);
}

// PORTUGAL: copa de plata con tapa, remate en bola y cintas verdes y rojas.
function trofeoPortugal(ctx) {
  sombra(ctx, 50, 137, 38);
  ctx.fillStyle = '#101319';
  redondo(ctx, 25, 118, 50, 17, 5);
  ctx.fill();
  ctx.fillStyle = metal(ctx, 28, 72, PLATA);
  redondo(ctx, 30, 114, 40, 6, 3);
  ctx.fill();
  ctx.fillStyle = metal(ctx, 42, 58, PLATA);
  ctx.fillRect(43, 100, 14, 16);

  ctx.lineCap = 'round';
  ctx.strokeStyle = metal(ctx, 12, 32, PLATA);
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(23, 46);
  ctx.bezierCurveTo(7, 58, 12, 84, 32, 90);
  ctx.stroke();
  ctx.strokeStyle = metal(ctx, 68, 88, PLATA);
  ctx.beginPath();
  ctx.moveTo(77, 46);
  ctx.bezierCurveTo(93, 58, 88, 84, 68, 90);
  ctx.stroke();

  cuerpoCopa(ctx, 50, 46, 58, 54, 14);
  ctx.fillStyle = metal(ctx, 23, 77, PLATA);
  ctx.fill();
  brillo(ctx, 36, 52, 8, 44, 0.5);

  // la tapa abombada y la bola del remate
  ctx.beginPath();
  ctx.moveTo(26, 46);
  ctx.bezierCurveTo(32, 28, 68, 28, 74, 46);
  ctx.closePath();
  ctx.fillStyle = metal(ctx, 26, 74, PLATA);
  ctx.fill();
  ctx.fillStyle = metal(ctx, 44, 56, PLATA);
  elipse(ctx, 50, 24, 3.4, 3.4);
  ctx.fill();

  // las cintas: verde y roja
  ctx.fillStyle = '#1f7a4d';
  ctx.beginPath();
  ctx.moveTo(20, 58);
  ctx.lineTo(27, 60);
  ctx.lineTo(25, 84);
  ctx.lineTo(18, 78);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#c62b2b';
  ctx.beginPath();
  ctx.moveTo(73, 60);
  ctx.lineTo(80, 58);
  ctx.lineTo(82, 78);
  ctx.lineTo(75, 84);
  ctx.closePath();
  ctx.fill();
}

// RESTO DE EUROPA: copa de plata con una estrella de oro en el pecho.
function trofeoResto(ctx) {
  sombra(ctx, 50, 137, 36);
  ctx.fillStyle = '#132a5c';
  redondo(ctx, 28, 116, 44, 19, 6);
  ctx.fill();
  ctx.fillStyle = metal(ctx, 42, 58, PLATA);
  ctx.fillRect(44, 100, 12, 18);

  ctx.lineCap = 'round';
  ctx.strokeStyle = metal(ctx, 14, 32, PLATA);
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(25, 42);
  ctx.bezierCurveTo(10, 54, 14, 84, 33, 90);
  ctx.stroke();
  ctx.strokeStyle = metal(ctx, 68, 86, PLATA);
  ctx.beginPath();
  ctx.moveTo(75, 42);
  ctx.bezierCurveTo(90, 54, 86, 84, 67, 90);
  ctx.stroke();

  cuerpoCopa(ctx, 50, 32, 72, 50, 13);
  ctx.fillStyle = metal(ctx, 25, 75, PLATA);
  ctx.fill();
  brillo(ctx, 36, 40, 8, 52, 0.5);
  bocaCopa(ctx, 50, 32, 25, PLATA);

  // la estrella de oro
  ctx.fillStyle = metal(ctx, 40, 60, ORO);
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const ang = -Math.PI / 2 + (i * Math.PI) / 5;
    const r = i % 2 === 0 ? 11 : 4.6;
    const px = 50 + Math.cos(ang) * r;
    const py = 62 + Math.sin(ang) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
}

// CHAMPIONS: la "Orejona", copa de plata con asas enormes.
function trofeoOrejona(ctx) {
  sombra(ctx, 50, 138, 44);

  // las dos asas grandes, primero, para que la copa quede delante
  ctx.lineCap = 'round';
  ctx.strokeStyle = metal(ctx, 0, 30, PLATA);
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.moveTo(24, 34);
  ctx.bezierCurveTo(-2, 44, -2, 92, 28, 102);
  ctx.stroke();
  ctx.strokeStyle = metal(ctx, 70, 100, PLATA);
  ctx.beginPath();
  ctx.moveTo(76, 34);
  ctx.bezierCurveTo(102, 44, 102, 92, 72, 102);
  ctx.stroke();
  // el hueco de las asas
  ctx.strokeStyle = 'rgba(12, 20, 30, 0.35)';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(22, 40);
  ctx.bezierCurveTo(3, 50, 3, 88, 27, 96);
  ctx.stroke();

  // la copa
  cuerpoCopa(ctx, 50, 26, 84, 52, 15);
  ctx.fillStyle = metal(ctx, 24, 76, PLATA);
  ctx.fill();
  brillo(ctx, 36, 34, 9, 66, 0.6);
  // la banda grabada
  ctx.fillStyle = 'rgba(90, 108, 128, 0.35)';
  redondo(ctx, 33, 56, 34, 3, 1.5);
  ctx.fill();
  redondo(ctx, 33, 63, 34, 3, 1.5);
  ctx.fill();
  bocaCopa(ctx, 50, 26, 26, PLATA);

  // peana negra con aro de plata
  ctx.fillStyle = '#0d1016';
  redondo(ctx, 24, 116, 52, 20, 5);
  ctx.fill();
  ctx.fillStyle = metal(ctx, 24, 76, PLATA);
  redondo(ctx, 27, 113, 46, 6, 3);
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.10)';
  redondo(ctx, 24, 116, 52, 5, 2);
  ctx.fill();
}

const TROFEOS = {
  espana: trofeoEspana,
  inglaterra: trofeoInglaterra,
  alemania: trofeoAlemania,
  italia: trofeoItalia,
  francia: trofeoFrancia,
  holanda: trofeoHolanda,
  portugal: trofeoPortugal,
  resto: trofeoResto
};

// ---------------------------------------------------------------------------
//  Los colores del club, con recambio por si el club aún no está elegido.
// ---------------------------------------------------------------------------
function coloresDe(club) {
  return {
    uno: (club && club.colorPrimario) || '#39d98a',
    dos: (club && club.colorSecundario) || '#ffffff',
    tres: (club && club.colorTercero) || (club && club.colorSecundario) || '#ffffff'
  };
}

// Pinta en un <canvas> cualquiera el trofeo de esa liga.
export function pintarTrofeo(canvas, ligaId, club) {
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const w = canvas.width;
  const h = canvas.height;
  if (!w || !h) return;
  ctx.clearRect(0, 0, w, h);
  const dibujo = TROFEOS[ligaId] || TROFEOS.resto;
  const escala = Math.min(w / 100, h / 140);
  ctx.save();
  ctx.translate((w - 100 * escala) / 2, h - 140 * escala);
  ctx.scale(escala, escala);
  dibujo(ctx, coloresDe(club));
  ctx.restore();
}

// Pinta la Orejona sola, en el canvas que se le pase (la usa la fiesta).
export function pintarOrejona(canvas, club) {
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const w = canvas.width;
  const h = canvas.height;
  if (!w || !h) return;
  ctx.clearRect(0, 0, w, h);
  const escala = Math.min(w / 100, h / 140);
  ctx.save();
  ctx.translate((w - 100 * escala) / 2, h - 140 * escala);
  ctx.scale(escala, escala);
  trofeoOrejona(ctx, coloresDe(club));
  ctx.restore();
}

// ---------------------------------------------------------------------------
//  La foto del míster, cargada una sola vez y guardada para siempre.
// ---------------------------------------------------------------------------
const caras = new Map();

export function cargarCara(url, alCargar) {
  if (!url) return null;
  const ya = caras.get(url);
  if (ya) return ya;
  const img = new Image();
  img.onload = () => {
    if (typeof alCargar === 'function') alCargar();
  };
  img.src = url;
  caras.set(url, img);
  return img;
}

// ---------------------------------------------------------------------------
//  La fiesta del título: jugadores y míster levantando la Orejona entre confeti.
//  Se pinta en el canvas de la tarjeta del campeón, a su tamaño real.
// ---------------------------------------------------------------------------

// Los confetis se sortean una vez y se mueven con el tiempo, así que dos
// fotogramas nunca salen iguales y el dibujo sigue siendo barato.
const CONFeti = (() => {
  let semilla = 987654321;
  const azar = () => {
    semilla = (semilla * 1103515245 + 12345) & 0x7fffffff;
    return semilla / 0x7fffffff;
  };
  const lista = [];
  for (let i = 0; i < 120; i++) {
    lista.push({
      x: azar(),
      y: azar(),
      vel: 0.05 + azar() * 0.13,
      w: 3 + azar() * 6,
      h: 6 + azar() * 9,
      giro: (azar() - 0.5) * 7,
      fase: azar() * 6.283,
      tono: i % 6
    });
  }
  return lista;
})();

// Un jugador, de pie y con los brazos en alto, con la camiseta del club.
function figuraJugador(ctx, x, base, alto, col, fase) {
  const ancho = alto * 0.30;
  const hombros = base - alto * 0.72;
  const cadera = base - alto * 0.42;

  // piernas
  ctx.strokeStyle = '#f0d0ae';
  ctx.lineWidth = alto * 0.075;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x - ancho * 0.26, cadera);
  ctx.lineTo(x - ancho * 0.34 + Math.sin(fase) * 2, base);
  ctx.moveTo(x + ancho * 0.26, cadera);
  ctx.lineTo(x + ancho * 0.34 - Math.sin(fase) * 2, base);
  ctx.stroke();
  // medias
  ctx.strokeStyle = col.dos;
  ctx.lineWidth = alto * 0.075;
  ctx.beginPath();
  ctx.moveTo(x - ancho * 0.30, base - alto * 0.10);
  ctx.lineTo(x - ancho * 0.34 + Math.sin(fase) * 2, base);
  ctx.moveTo(x + ancho * 0.30, base - alto * 0.10);
  ctx.lineTo(x + ancho * 0.34 - Math.sin(fase) * 2, base);
  ctx.stroke();

  // pantalón
  ctx.fillStyle = '#1b2331';
  redondo(ctx, x - ancho * 0.42, cadera - alto * 0.03, ancho * 0.84, alto * 0.12, alto * 0.02);
  ctx.fill();

  // brazos en alto, con la manga del club
  ctx.strokeStyle = '#f0d0ae';
  ctx.lineWidth = alto * 0.06;
  ctx.beginPath();
  ctx.moveTo(x - ancho * 0.34, hombros + alto * 0.05);
  ctx.lineTo(x - ancho * 0.60, hombros - alto * 0.20 + Math.sin(fase) * 3);
  ctx.moveTo(x + ancho * 0.34, hombros + alto * 0.05);
  ctx.lineTo(x + ancho * 0.60, hombros - alto * 0.20 - Math.sin(fase) * 3);
  ctx.stroke();
  ctx.strokeStyle = col.uno;
  ctx.lineWidth = alto * 0.075;
  ctx.beginPath();
  ctx.moveTo(x - ancho * 0.34, hombros + alto * 0.04);
  ctx.lineTo(x - ancho * 0.44, hombros - alto * 0.02);
  ctx.moveTo(x + ancho * 0.34, hombros + alto * 0.04);
  ctx.lineTo(x + ancho * 0.44, hombros - alto * 0.02);
  ctx.stroke();

  // el torso
  ctx.fillStyle = col.uno;
  redondo(ctx, x - ancho * 0.44, hombros, ancho * 0.88, cadera - hombros + alto * 0.03, alto * 0.035);
  ctx.fill();
  ctx.fillStyle = col.dos;
  ctx.fillRect(x - ancho * 0.44, hombros + alto * 0.02, ancho * 0.10, cadera - hombros);
  ctx.fillRect(x + ancho * 0.34, hombros + alto * 0.02, ancho * 0.10, cadera - hombros);
  // el dorsal
  ctx.fillStyle = col.dos;
  ctx.font = 'bold ' + Math.round(alto * 0.14) + 'px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('10', x, hombros + alto * 0.20);

  // la cabeza
  ctx.fillStyle = '#f0d0ae';
  elipse(ctx, x, hombros - alto * 0.06, alto * 0.085, alto * 0.095);
  ctx.fill();
  ctx.fillStyle = '#2a1d16';
  ctx.beginPath();
  ctx.arc(x, hombros - alto * 0.09, alto * 0.086, Math.PI, Math.PI * 2);
  ctx.fill();
}

// El míster, con traje, la copa en las manos y su foto de cara redonda.
function figuraMister(ctx, x, base, alto, col, cara) {
  const ancho = alto * 0.34;
  const hombros = base - alto * 0.74;
  const cadera = base - alto * 0.34;

  // piernas del traje
  ctx.strokeStyle = '#171d29';
  ctx.lineWidth = alto * 0.09;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x - ancho * 0.20, cadera);
  ctx.lineTo(x - ancho * 0.24, base);
  ctx.moveTo(x + ancho * 0.20, cadera);
  ctx.lineTo(x + ancho * 0.24, base);
  ctx.stroke();

  // la chaqueta
  ctx.fillStyle = '#1d2636';
  redondo(ctx, x - ancho * 0.50, hombros, ancho, cadera - hombros + alto * 0.05, alto * 0.045);
  ctx.fill();
  ctx.fillStyle = '#26334a';
  ctx.fillRect(x - ancho * 0.50, hombros, ancho * 0.14, cadera - hombros);

  // la camisa y la corbata
  ctx.fillStyle = '#f7fafc';
  ctx.beginPath();
  ctx.moveTo(x - ancho * 0.16, hombros + alto * 0.01);
  ctx.lineTo(x + ancho * 0.16, hombros + alto * 0.01);
  ctx.lineTo(x, hombros + alto * 0.20);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = col.uno;
  ctx.beginPath();
  ctx.moveTo(x - alto * 0.022, hombros + alto * 0.04);
  ctx.lineTo(x + alto * 0.022, hombros + alto * 0.04);
  ctx.lineTo(x + alto * 0.03, hombros + alto * 0.17);
  ctx.lineTo(x, hombros + alto * 0.21);
  ctx.lineTo(x - alto * 0.03, hombros + alto * 0.17);
  ctx.closePath();
  ctx.fill();

  // los brazos subiendo hasta la copa
  ctx.strokeStyle = '#1d2636';
  ctx.lineWidth = alto * 0.085;
  ctx.beginPath();
  ctx.moveTo(x - ancho * 0.46, hombros + alto * 0.06);
  ctx.lineTo(x - ancho * 0.72, hombros - alto * 0.30);
  ctx.moveTo(x + ancho * 0.46, hombros + alto * 0.06);
  ctx.lineTo(x + ancho * 0.72, hombros - alto * 0.30);
  ctx.stroke();
  ctx.strokeStyle = '#f0d0ae';
  ctx.lineWidth = alto * 0.07;
  ctx.beginPath();
  ctx.moveTo(x - ancho * 0.72, hombros - alto * 0.30);
  ctx.lineTo(x - ancho * 0.80, hombros - alto * 0.40);
  ctx.moveTo(x + ancho * 0.72, hombros - alto * 0.30);
  ctx.lineTo(x + ancho * 0.80, hombros - alto * 0.40);
  ctx.stroke();

  // la cabeza: la foto guardada, recortada en círculo
  const r = alto * 0.105;
  const cy = hombros - alto * 0.04;
  ctx.save();
  elipse(ctx, x, cy, r, r);
  ctx.closePath();
  ctx.fillStyle = '#f0d0ae';
  ctx.fill();
  if (cara && cara.complete && cara.naturalWidth) {
    ctx.clip();
    const lado = Math.min(cara.naturalWidth, cara.naturalHeight);
    ctx.drawImage(
      cara,
      (cara.naturalWidth - lado) / 2, (cara.naturalHeight - lado) / 2, lado, lado,
      x - r, cy - r, r * 2, r * 2
    );
  } else {
    // sin foto: silueta, como en la presentación
    ctx.clip();
    ctx.fillStyle = '#8d9aab';
    ctx.fillRect(x - r, cy - r, r * 2, r * 2);
    ctx.fillStyle = '#f0d0ae';
    elipse(ctx, x, cy + r * 0.30, r * 0.52, r * 0.62);
    ctx.fill();
  }
  ctx.restore();
  ctx.strokeStyle = col.uno;
  ctx.lineWidth = Math.max(1.5, alto * 0.016);
  elipse(ctx, x, cy, r, r);
  ctx.stroke();
}

export function pintarFiesta(canvas, opciones) {
  if (!canvas) return;
  const o = opciones || {};
  const col = coloresDe(o.equipo);
  const t = typeof o.t === 'number' ? o.t : 0;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const W = canvas.width;
  const H = canvas.height;
  if (!W || !H) return;

  ctx.clearRect(0, 0, W, H);

  // el cielo del estadio
  const cielo = ctx.createLinearGradient(0, 0, 0, H);
  cielo.addColorStop(0, '#050e1b');
  cielo.addColorStop(0.55, '#0b2033');
  cielo.addColorStop(1, '#07160f');
  ctx.fillStyle = cielo;
  ctx.fillRect(0, 0, W, H);

  // los focos
  [[0.12, 0.05, 0.42], [0.88, 0.05, 0.42], [0.42, 0.02, 0.30], [0.62, 0.02, 0.30]].forEach((f) => {
    const g = ctx.createRadialGradient(W * f[0], H * f[1], 2, W * f[0], H * f[1], W * f[2]);
    g.addColorStop(0, 'rgba(190, 226, 255, 0.22)');
    g.addColorStop(1, 'rgba(190, 226, 255, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H * 0.8);
  });

  const linea = H * 0.76;                 // dónde empieza el césped
  const gradaAlto = H * 0.30;

  // la grada, con la afición en puntos
  ctx.fillStyle = 'rgba(3, 9, 16, 0.86)';
  ctx.fillRect(0, linea - gradaAlto, W, gradaAlto);
  for (let i = 0; i < 220; i++) {
    const x = ((i * 41) % 220) / 220 * W;
    const y = linea - gradaAlto + 6 + ((i * 67) % 200) / 200 * (gradaAlto - 12);
    ctx.fillStyle = i % 7 === 0 ? 'rgba(255, 214, 102, 0.55)' : 'rgba(210, 228, 245, 0.16)';
    ctx.fillRect(x, y, 3, 3);
  }

  // el césped, a franjas
  const alto = H - linea;
  for (let i = 0; i < 8; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#123d22' : '#153f26';
    ctx.fillRect((i * W) / 8, linea, W / 8, alto);
  }
  const luz = ctx.createLinearGradient(0, linea, 0, H);
  luz.addColorStop(0, 'rgba(255, 255, 255, 0.10)');
  luz.addColorStop(1, 'rgba(0, 0, 0, 0.25)');
  ctx.fillStyle = luz;
  ctx.fillRect(0, linea, W, alto);

  const suelo = linea + alto * 0.62;
  const altoFig = H * 0.34;

  // el grupo: cuatro jugadores detrás y el míster delante, en el centro
  figuraJugador(ctx, W * 0.24, suelo - H * 0.03, altoFig * 0.94, col, t * 2.1);
  figuraJugador(ctx, W * 0.76, suelo - H * 0.03, altoFig * 0.94, col, t * 2.1 + 1.6);
  figuraJugador(ctx, W * 0.36, suelo - H * 0.09, altoFig * 0.88, col, t * 2.1 + 0.8);
  figuraJugador(ctx, W * 0.64, suelo - H * 0.09, altoFig * 0.88, col, t * 2.1 + 2.4);
  figuraMister(ctx, W * 0.50, suelo, altoFig, col, o.cara);

  // la Orejona, en el aire, encima de todas las manos
  const altoCopa = H * 0.30;
  ctx.save();
  ctx.translate(W * 0.50, suelo - altoFig * 0.86);
  ctx.rotate(Math.sin(t * 0.9) * 0.03);
  const escala = altoCopa / 140;
  ctx.scale(escala, escala);
  ctx.translate(-50, -140);
  trofeoOrejona(ctx, col);
  ctx.restore();

  // el confeti
  const tonos = [col.uno, col.dos, '#ffd166', '#ffffff', '#7ee787', '#63b3ff'];
  CONFeti.forEach((p) => {
    const caida = (p.y + t * p.vel) % 1;
    const x = p.x * W + Math.sin(t * 0.9 + p.fase) * 18;
    const y = caida * H;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(p.giro * t + p.fase);
    ctx.fillStyle = tonos[p.tono];
    ctx.globalAlpha = 0.9;
    ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h * Math.abs(Math.cos(t * 1.6 + p.fase)));
    ctx.restore();
  });

  // los destellos
  ctx.globalAlpha = 1;
  for (let i = 0; i < 7; i++) {
    const x = W * (0.2 + ((i * 17) % 60) / 100);
    const y = H * (0.14 + ((i * 29) % 40) / 100);
    const s = 4 + 3 * Math.abs(Math.sin(t * 2 + i));
    ctx.strokeStyle = 'rgba(255, 255, 255, ' + (0.35 + 0.35 * Math.abs(Math.sin(t * 2 + i))) + ')';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(x - s, y);
    ctx.lineTo(x + s, y);
    ctx.moveTo(x, y - s);
    ctx.lineTo(x, y + s);
    ctx.stroke();
  }

  // el viñeteado
  const viñeta = ctx.createRadialGradient(W / 2, H / 2, H * 0.35, W / 2, H / 2, H * 0.95);
  viñeta.addColorStop(0, 'rgba(0, 0, 0, 0)');
  viñeta.addColorStop(1, 'rgba(0, 0, 0, 0.55)');
  ctx.fillStyle = viñeta;
  ctx.fillRect(0, 0, W, H);
}
