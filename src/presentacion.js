// ---------------------------------------------------------------------------
//  La presentación del fichaje, dibujada entera con canvas y animada fotograma a
//  fotograma (nada de imágenes ni de diapositivas quietas):
//
//    0,0 s - 3,0 s   la llegada: el entrenador entra despacio en el despacho
//                    presidencial, con los ventanales al estadio detrás, y se
//                    sienta cómodo en el sillón frente al presidente.
//    3,0 s - 6,5 s   la firma: la cámara se acerca a la mesa, el brazo baja con la
//                    pluma de oro y la rúbrica azul se escribe despacio en el
//                    contrato; después cae encima el sello rojo de "FIRMADO".
//    6,5 s - 11,0 s  el posado: se levantan los dos, miran al frente y sostienen
//                    la camiseta del club (con su patrón real y el nombre a la
//                    espalda) entre flashes suaves, mientras asienten.
//    11,0 s          la escena avisa para que se abra la portada del periódico.
//
//  Va en silencio a propósito: el sonido lo pondrá un archivo de audio más
//  adelante, así que aquí no se sintetiza ningún ruido.
//
//
//  Todo se dibuja en un espacio fijo de 1000x620 y luego se encaja en el canvas
//  que haya, así que se ve igual en un móvil y en un monitor.
// ---------------------------------------------------------------------------

import { dibujarCamiseta, pintarEscudo, pintarBufanda } from './escudos.js';

const ANCHO = 1000;
const ALTO = 620;

// Los tres tiempos del anuncio, en segundos.
const T_FIRMA = 3.0;     // se acaba la llegada: ya está sentado en el sillón
const T_POSADO = 6.5;    // se acaba la firma: se levantan y posan
const T_PORTADA = 11.0;  // la escena avisa para que se abra la portada

// Los momentos de dentro de los actos, todos juntos para poder afinarlos aquí.
const T_SENTARSE = 2.25;   // se deja caer en el sillón
const T_INCLINA = 2.95;    // se inclina sobre el contrato
const T_BRAZO = 3.05;      // el brazo baja hacia el papel
const T_PLOMA = 3.40;      // la pluma toca el papel
const T_RUBRICA = 5.85;    // la rúbrica está terminada
const T_SELLO_BAJA = 5.60; // el sello empieza a caer
const T_SELLO_GOLPE = 6.05;// el sello toca el papel
const T_SELLO_SUBE = 6.45; // el sello se levanta
const T_SONRISA = 6.40;    // se le escapa la sonrisa al levantarse

// La mesa del despacho y el contrato encima (coordenadas de la escena).
const MESA = { x0: 420, x1: 920, alto: 452, bajo: 572 };
const PAPEL = { x: 424, y: 382, w: 190, h: 48 };

// La rúbrica, en coordenadas del papel (0..1). Primero el trazo, luego el rasgo.
const TRAZO = [
  [0.10, 0.56], [0.15, 0.40], [0.19, 0.62], [0.24, 0.42], [0.29, 0.60],
  [0.27, 0.68], [0.35, 0.50], [0.44, 0.42], [0.48, 0.60], [0.56, 0.48],
  [0.40, 0.70], [0.60, 0.62], [0.74, 0.48], [0.80, 0.62], [0.86, 0.44]
];
const RASGO = [[0.18, 0.74], [0.34, 0.80], [0.52, 0.78], [0.70, 0.72], [0.84, 0.64]];

// --------------------------------------------------------------- utilidades
function limitar(v, a, b) { return v < a ? a : v > b ? b : v; }
function tramo(t, a, b) { return limitar((t - a) / (b - a), 0, 1); }
function suave(t) { const x = limitar(t, 0, 1); return x * x * (3 - 2 * x); }
function mezcla(a, b, t) { return a + (b - a) * t; }

function rectRedondeado(ctx, x, y, w, h, r) {
  const radio = Math.max(0, Math.min(r, Math.min(Math.abs(w), Math.abs(h)) / 2));
  ctx.beginPath();
  ctx.moveTo(x + radio, y);
  ctx.lineTo(x + w - radio, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radio);
  ctx.lineTo(x + w, y + h - radio);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radio, y + h);
  ctx.lineTo(x + radio, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radio);
  ctx.lineTo(x, y + radio);
  ctx.quadraticCurveTo(x, y, x + radio, y);
  ctx.closePath();
}

function lienzo(w, h) {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(w));
  c.height = Math.max(1, Math.round(h));
  return c;
}

// Un brazo o una pierna de dos tramos que llega hasta un punto: devuelve el
// ángulo del primer tramo y el del segundo, que es lo que dibuja el personaje.
// (0 radianes = colgando hacia abajo; positivo = hacia delante.)
function alcanzar(sx, sy, tx, ty, l1, l2, signo) {
  let dx = tx - sx;
  let dy = ty - sy;
  let d = Math.hypot(dx, dy) || 0.001;
  const maximo = l1 + l2 - 1;
  const minimo = Math.abs(l1 - l2) + 1;
  d = limitar(d, minimo, maximo);
  const base = Math.atan2(dx, dy);
  const coseno = (d * d + l1 * l1 - l2 * l2) / (2 * d * l1);
  const a1 = base - Math.acos(limitar(coseno, -1, 1)) * signo;
  const ex = sx + Math.sin(a1) * l1;
  const ey = sy + Math.cos(a1) * l1;
  const hx = sx + Math.sin(base) * d;
  const hy = sy + Math.cos(base) * d;
  return { a1, a2: Math.atan2(hx - ex, hy - ey) - a1 };
}

// ------------------------------------------------------------------- el fondo
// El despacho (pared, ventanales al estadio, suelo) se pinta una sola vez y
// luego se copia en cada fotograma: es lo único que no se mueve.
function pintarHabitacion(factor) {
  const f = factor || 1;
  const c = lienzo(1120 * f, 740 * f);
  const ctx = c.getContext('2d');
  if (!ctx) return c;
  ctx.scale(f, f);
  ctx.translate(60, 60);                      // 60 de margen por los cuatro lados

  // la pared, con un poco de luz cayendo desde arriba
  ctx.fillStyle = '#151b24';
  ctx.fillRect(-60, -60, 1120, 740);
  const pared = ctx.createLinearGradient(0, 0, 0, 470);
  pared.addColorStop(0, '#243040');
  pared.addColorStop(0.55, '#1b2531');
  pared.addColorStop(1, '#131b25');
  ctx.fillStyle = pared;
  ctx.fillRect(0, 0, 1000, 470);

  // el friso de madera y los paneles de la pared
  ctx.fillStyle = '#2a2018';
  ctx.fillRect(0, 300, 1000, 10);
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.25)';
  ctx.lineWidth = 2;
  for (let x = 30; x < 1000; x += 120) {
    ctx.beginPath();
    ctx.moveTo(x, 320);
    ctx.lineTo(x, 452);
    ctx.stroke();
  }

  // el suelo
  const suelo = ctx.createLinearGradient(0, 470, 0, 620);
  suelo.addColorStop(0, '#1d2530');
  suelo.addColorStop(0.45, '#141a22');
  suelo.addColorStop(1, '#0a0e13');
  ctx.fillStyle = suelo;
  ctx.fillRect(-60, 470, 1120, 210);
  ctx.strokeStyle = 'rgba(120, 150, 180, 0.10)';
  ctx.lineWidth = 2;
  for (let i = 1; i < 6; i++) {
    ctx.beginPath();
    ctx.moveTo(0, 470 + i * 26);
    ctx.lineTo(1000, 470 + i * 26);
    ctx.stroke();
  }
  ctx.fillStyle = '#2a2018';                  // el rodapié
  ctx.fillRect(0, 462, 1000, 12);

  // los dos ventanales, con el estadio de noche detrás
  const ventana = (vx, vy, vw, vh) => {
    const cielo = ctx.createLinearGradient(0, vy, 0, vy + vh);
    cielo.addColorStop(0, '#0c1a2c');
    cielo.addColorStop(0.55, '#16324c');
    cielo.addColorStop(0.78, '#1d4a3a');
    cielo.addColorStop(1, '#123a2a');
    ctx.fillStyle = cielo;
    ctx.fillRect(vx, vy, vw, vh);

    // las gradas
    ctx.fillStyle = '#0a1420';
    ctx.beginPath();
    ctx.moveTo(vx, vy + vh * 0.60);
    ctx.quadraticCurveTo(vx + vw / 2, vy + vh * 0.46, vx + vw, vy + vh * 0.62);
    ctx.lineTo(vx + vw, vy + vh * 0.80);
    ctx.lineTo(vx, vy + vh * 0.78);
    ctx.closePath();
    ctx.fill();
    // el público, un montón de puntitos cálidos
    for (let i = 0; i < 90; i++) {
      const rx = vx + ((i * 37) % Math.max(1, Math.round(vw)));
      const ry = vy + vh * 0.52 + ((i * 53) % Math.round(vh * 0.24));
      ctx.fillStyle = i % 5 === 0 ? 'rgba(255, 214, 150, 0.55)' : 'rgba(210, 226, 240, 0.30)';
      ctx.fillRect(rx, ry, 2, 2);
    }
    // los focos
    [[0.18, 0.24], [0.82, 0.22]].forEach(([fx, fy]) => {
      const px = vx + vw * fx;
      const py = vy + vh * fy;
      ctx.fillStyle = '#c9d8e8';
      ctx.fillRect(px - 16, py - 3, 32, 5);
      const halo = ctx.createRadialGradient(px, py, 2, px, py, vw * 0.30);
      halo.addColorStop(0, 'rgba(230, 244, 255, 0.55)');
      halo.addColorStop(1, 'rgba(230, 244, 255, 0)');
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(px, py, vw * 0.30, 0, Math.PI * 2);
      ctx.fill();
    });
    // el césped
    ctx.fillStyle = 'rgba(60, 150, 90, 0.45)';
    ctx.fillRect(vx, vy + vh * 0.82, vw, vh * 0.18);

    // la carpintería: marco, dos travesaños y una cruceta
    ctx.strokeStyle = '#2d241d';
    ctx.lineWidth = 12;
    ctx.strokeRect(vx, vy, vw, vh);
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(vx + vw / 2, vy);
    ctx.lineTo(vx + vw / 2, vy + vh);
    ctx.moveTo(vx, vy + vh * 0.45);
    ctx.lineTo(vx + vw, vy + vh * 0.45);
    ctx.stroke();
    // el cristal: un reflejo en diagonal
    ctx.save();
    ctx.beginPath();
    ctx.rect(vx, vy, vw, vh);
    ctx.clip();
    const brillo = ctx.createLinearGradient(vx, vy, vx + vw, vy + vh);
    brillo.addColorStop(0, 'rgba(255, 255, 255, 0.10)');
    brillo.addColorStop(0.35, 'rgba(255, 255, 255, 0)');
    brillo.addColorStop(1, 'rgba(255, 255, 255, 0.06)');
    ctx.fillStyle = brillo;
    ctx.fillRect(vx, vy, vw, vh);
    ctx.restore();
  };
  ventana(40, 62, 260, 330);
  ventana(620, 62, 320, 320);

  // una lámpara de mesa al fondo, que da la luz cálida del despacho
  const luz = ctx.createRadialGradient(300, 20, 20, 300, 20, 420);
  luz.addColorStop(0, 'rgba(255, 224, 168, 0.22)');
  luz.addColorStop(1, 'rgba(255, 224, 168, 0)');
  ctx.fillStyle = luz;
  ctx.fillRect(0, 0, 1000, 470);

  return c;
}

// El fondo del posado: una pared de rueda de prensa en los colores del club.
function pintarPanel(factor) {
  const f = factor || 1;
  const c = lienzo(1120 * f, 740 * f);
  const ctx = c.getContext('2d');
  if (!ctx) return c;
  ctx.scale(f, f);
  ctx.translate(60, 60);
  const fondo = ctx.createLinearGradient(0, 0, 0, 620);
  fondo.addColorStop(0, '#111a26');
  fondo.addColorStop(0.6, '#0c1420');
  fondo.addColorStop(1, '#070b11');
  ctx.fillStyle = fondo;
  ctx.fillRect(-60, -60, 1120, 740);
  return c;
}

// ---------------------------------------------------------------- el sello
function dibujarSelloMarca(ctx, x, y, r, giro, alfa) {
  ctx.save();
  ctx.globalAlpha = alfa;
  ctx.translate(x, y);
  ctx.rotate(giro);
  ctx.strokeStyle = 'rgba(178, 32, 46, 0.92)';
  ctx.lineWidth = Math.max(1.5, r * 0.13);
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.lineWidth = Math.max(1, r * 0.07);
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.74, 0, Math.PI * 2);
  ctx.stroke();
  // una estrella en el centro
  ctx.fillStyle = 'rgba(178, 32, 46, 0.92)';
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
    const rr = i % 2 === 0 ? r * 0.5 : r * 0.22;
    const px = Math.cos(a) * rr;
    const py = Math.sin(a) * rr;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

// -------------------------------------------------------------- la clase
export class PresentacionFichaje {
  constructor(canvas, opciones) {
    const op = opciones || {};
    this.canvas = canvas || null;
    this.ctx = canvas && canvas.getContext ? canvas.getContext('2d') : null;
    this.audio = op.audio || null;
    this.alTerminar = typeof op.alTerminar === 'function' ? op.alTerminar : function () {};
    this.activo = false;
    this.raf = 0;
    this.inicio = 0;
    this.t = 0;
    this.equipo = null;
    this.nombre = '';
    this.foto = null;
    this.flashes = [];
    this.proximoFlash = 0;
    this.proximaRafaga = 0;
    this.selloSonado = false;
    this.avisoPortada = false;
    this.fondoHabitacion = null;
    this.fondoPanel = null;
    this.lienzoBufanda = null;
    this.lienzoEscudo = null;
    this.escalaFondo = 1;
    this._paso = this._bucle.bind(this);
  }

  // Empieza el anuncio del club elegido, con el nombre del entrenador y la foto
  // que ya está guardada (si no hay foto, la cabeza sale dibujada).
  reproducir(equipo, nombre, fotoUrl) {
    this.detener();
    if (!this.ctx) return;
    this.equipo = equipo || null;
    this.nombre = String(nombre || 'EL ENTRENADOR').trim() || 'EL ENTRENADOR';
    this.foto = null;
    this.flashes = [];
    this.proximoFlash = 0.35;
    this.proximaRafaga = 0;
    this.selloSonado = false;
    this.avisoPortada = false;
    this.t = 0;

    this.escalaFondo = Math.min(2, Math.max(1, Math.min(2, window.devicePixelRatio || 1)));
    if (!this.fondoHabitacion) this.fondoHabitacion = pintarHabitacion(this.escalaFondo);
    if (!this.fondoPanel) this.fondoPanel = pintarPanel(this.escalaFondo);
    if (this.equipo) {
      this.lienzoBufanda = lienzo(360, 150);
      pintarBufanda(this.lienzoBufanda, this.equipo);
      this.lienzoEscudo = lienzo(150, 176);
      pintarEscudo(this.lienzoEscudo, this.equipo);
    }

    if (fotoUrl) {
      const img = new Image();
      img.onload = () => { this.foto = img; };
      img.onerror = () => { this.foto = null; };
      img.src = fotoUrl;
    }

    this.activo = true;
    this.inicio = (window.performance && performance.now ? performance.now() : Date.now());
    this.raf = requestAnimationFrame(this._paso);
  }

  detener() {
    this.activo = false;
    if (this.raf) {
      cancelAnimationFrame(this.raf);
      this.raf = 0;
    }
  }

  // El botón "Saltar": se corta la animación y se va derecho a la portada.
  saltar() {
    const avisar = !this.avisoPortada;
    this.detener();
    this.avisoPortada = true;
    if (avisar) this.alTerminar();
  }

  get enMarcha() { return this.activo; }

  // ---------------------------------------------------------------- el bucle
  _bucle(ahora) {
    if (!this.activo) return;
    const t = Math.max(0, (ahora - this.inicio) / 1000);
    this.t = t;
    this._dibujar(t);
    if (t >= T_PORTADA && !this.avisoPortada) {
      this.avisoPortada = true;
      try { this.alTerminar(); } catch (e) { /* la portada no puede romper el bucle */ }
    }
    if (t > T_PORTADA + 0.8) {           // la portada ya tapa la escena
      this.activo = false;
      return;
    }
    this.raf = requestAnimationFrame(this._paso);
  }

  // --------------------------------------------------------------- la escena
  _dibujar(t) {
    const ctx = this.ctx;
    if (!ctx) return;
    const cw = this.canvas.clientWidth || 960;
    const ch = this.canvas.clientHeight || 600;
    const dpr = Math.min(2, Math.max(1, window.devicePixelRatio || 1));
    const pw = Math.round(cw * dpr);
    const ph = Math.round(ch * dpr);
    if (this.canvas.width !== pw || this.canvas.height !== ph) {
      this.canvas.width = pw;
      this.canvas.height = ph;
    }

    // fuera de la escena, el mismo tono que la pared: no se ven bandas
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = '#0d131b';
    ctx.fillRect(0, 0, cw, ch);

    const s = Math.min(cw / ANCHO, ch / ALTO);
    const ox = (cw - ANCHO * s) / 2;
    const oy = (ch - ALTO * s) / 2;
    const encajar = (z, cx, cy) => {
      ctx.setTransform(dpr * s, 0, 0, dpr * s, dpr * ox, dpr * oy);
      if (z && z !== 1) {
        ctx.translate(cx, cy);
        ctx.scale(z, z);
        ctx.translate(-cx, -cy);
      }
    };

    // el despacho, con un empuje de cámara mientras se firma
    const zoom = 1 + 0.34 * (suave(tramo(t, T_FIRMA, T_FIRMA + 0.7)) - suave(tramo(t, 6.15, 6.6)));
    const barrido = suave(tramo(t, T_POSADO, T_POSADO + 0.45));
    ctx.globalAlpha = 1;
    if (barrido < 1) {
      ctx.globalAlpha = 1;
      encajar(zoom, PAPEL.x + PAPEL.w / 2, PAPEL.y + PAPEL.h / 2);
      this._dibujarDespacho(t);
    }
    if (barrido > 0) {
      ctx.globalAlpha = barrido;
      encajar(1 + 0.04 * suave(tramo(t, T_POSADO, T_PORTADA)), ANCHO / 2, ALTO * 0.45);
      this._dibujarPosado(t);
    }
    ctx.globalAlpha = 1;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // el primer fotograma ya está: el resto son los flashes de las cámaras
    if (t >= T_POSADO) this._dibujarFlashes(t, cw, ch, dpr);
  }

  // ---------------------------------------------------------- 1) el despacho
  _dibujarDespacho(t) {
    const ctx = this.ctx;
    const equipo = this.equipo;

    if (this.fondoHabitacion) ctx.drawImage(this.fondoHabitacion, -60, -60, ANCHO + 120, ALTO + 120);

    // el escudo del club enmarcado en la pared del fondo
    if (this.lienzoEscudo) {
      ctx.save();
      ctx.globalAlpha = 0.95;
      ctx.fillStyle = '#0d1218';
      rectRedondeado(ctx, 452, 96, 96, 122, 6);
      ctx.fill();
      ctx.strokeStyle = '#6d5228';
      ctx.lineWidth = 4;
      ctx.stroke();
      ctx.drawImage(this.lienzoEscudo, 460, 102, 80, 110);
      ctx.restore();
    }

    this._dibujarSillon(false);
    this._dibujarPresidente(t);
    this._dibujarMesa();
    this._dibujarObjetosMesa(t);
    this._dibujarEntrenador(t);
    this._dibujarSillon(true);
    this._dibujarSelloHerramienta(t);
  }

  _dibujarSillon(delante) {
    const ctx = this.ctx;
    const cuero = delante ? '#3a2216' : '#311c13';
    const cueroLuz = delante ? '#4b2d1d' : '#3f2518';
    if (!delante) {
      // el respaldo y el asiento
      ctx.fillStyle = cuero;
      rectRedondeado(ctx, 214, 300, 52, 176, 22);
      ctx.fill();
      ctx.fillStyle = cueroLuz;
      rectRedondeado(ctx, 224, 314, 30, 140, 14);
      ctx.fill();
      ctx.fillStyle = cuero;
      rectRedondeado(ctx, 214, 452, 190, 30, 12);
      ctx.fill();
      ctx.fillStyle = '#241209';
      ctx.fillRect(228, 480, 12, 78);
      ctx.fillRect(378, 480, 12, 78);
      return;
    }
    // el reposabrazos delantero, que tapa un poco al entrenador: está sentado
    ctx.fillStyle = cuero;
    rectRedondeado(ctx, 232, 398, 168, 24, 11);
    ctx.fill();
    ctx.fillStyle = cueroLuz;
    rectRedondeado(ctx, 240, 402, 150, 8, 4);
    ctx.fill();
  }

  // El presidente: sentado detrás de la mesa, traje oscuro y corbata del club.
  _dibujarPresidente(t) {
    const ctx = this.ctx;
    const equipo = this.equipo || {};
    const respira = Math.sin(t * 1.6) * 1.2;
    const saludo = Math.sin(t * 0.9) * 0.02;
    const r = this._dibujarPerfil({
      sueloX: 800,
      sueloY: 560,
      dir: -1,
      altoCadera: 105,
      caderaX: 0,
      piernas: [{ a1: 1.35, a2: -1.35 }, { a1: 1.2, a2: -1.2 }],
      largoMuslo: 78,
      largoEspinilla: 74,
      anchoPierna: 26,
      torso: { inclinacion: 0.06 + saludo, largo: 104, hombro: 74, cintura: 62 },
      brazo1: 76,
      brazo2: 72,
      anchoBrazo: 21,
      brazos: [
        { a1: 0.30, a2: -0.55 },
        { objetivo: { x: 100, y: -118 + respira }, signo: 1 }
      ],
      traje: '#252b36',
      trajeSombra: '#1c212a',
      camisa: '#eef2f6',
      corbata: equipo.colorSecundario || '#8b1f2c',
      piel: '#c99a72',
      pelo: '#b9bcc2',
      cabeza: { r: 27, giro: 0.02 + saludo, foto: null, sonrisa: 0.35, canas: true }
    });
    return r;
  }

  _dibujarMesa() {
    const ctx = this.ctx;
    // el tablero, en perspectiva
    ctx.fillStyle = '#5a3a22';
    ctx.beginPath();
    ctx.moveTo(MESA.x0, MESA.alto);
    ctx.lineTo(MESA.x1, MESA.alto);
    ctx.lineTo(MESA.x1 + 14, MESA.alto + 20);
    ctx.lineTo(MESA.x0 - 14, MESA.alto + 20);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#6d4829';
    ctx.fillRect(MESA.x0 - 14, MESA.alto + 20, MESA.x1 - MESA.x0 + 28, 7);
    // el frente, con sus molduras
    const frente = ctx.createLinearGradient(0, MESA.alto, 0, MESA.bajo);
    frente.addColorStop(0, '#472c19');
    frente.addColorStop(1, '#2a1a10');
    ctx.fillStyle = frente;
    ctx.fillRect(MESA.x0 - 14, MESA.alto + 27, MESA.x1 - MESA.x0 + 28, MESA.bajo - MESA.alto - 27);
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.45)';
    ctx.lineWidth = 3;
    for (let i = 0; i < 3; i++) {
      const x = MESA.x0 + 30 + i * 160;
      rectRedondeado(ctx, x, MESA.alto + 50, 126, 70, 6);
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(255, 226, 180, 0.10)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(MESA.x0 - 14, MESA.alto + 30);
    ctx.lineTo(MESA.x1 + 14, MESA.alto + 30);
    ctx.stroke();
  }

  // El contrato, la pluma, el sello y la bufanda del club encima de la mesa.
  _dibujarObjetosMesa(t) {
    const ctx = this.ctx;
    const equipo = this.equipo || {};

    // la bufanda del club, doblada en un extremo
    if (this.lienzoBufanda) {
      ctx.save();
      ctx.globalAlpha = 0.97;
      ctx.drawImage(this.lienzoBufanda, 760, 424, 170, 72);
      ctx.restore();
    }

    // el golpe del sello hace saltar el papel un instante (la secuencia va sin
    // sonido: el audio lo pondrá más adelante un archivo grabado)
    const golpe = t >= T_SELLO_GOLPE && t < T_SELLO_GOLPE + 0.18
      ? Math.sin((t - T_SELLO_GOLPE) * 60) * 3 * (1 - (t - T_SELLO_GOLPE) / 0.18)
      : 0;
    const px = PAPEL.x;
    const py = PAPEL.y + golpe;

    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(-0.045);
    // la hoja, con su sombra
    ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
    rectRedondeado(ctx, 4, 6, PAPEL.w, PAPEL.h, 3);
    ctx.fill();
    ctx.fillStyle = '#f6f3ea';
    rectRedondeado(ctx, 0, 0, PAPEL.w, PAPEL.h, 3);
    ctx.fill();
    // la cabecera del contrato
    ctx.fillStyle = '#20304a';
    ctx.fillRect(10, 7, PAPEL.w - 20, 3);
    ctx.fillStyle = 'rgba(40, 52, 70, 0.55)';
    for (let i = 0; i < 4; i++) ctx.fillRect(12, 16 + i * 6, PAPEL.w * (0.62 - i * 0.05), 1.6);
    ctx.fillRect(PAPEL.w * 0.60, 34, PAPEL.w * 0.3, 1.6);

    // la rúbrica azul, que va apareciendo al ritmo de la pluma
    const tinta = tramo(t, T_PLOMA + 0.1, T_RUBRICA);
    this._dibujarFirma(tinta);

    // el sello rojo de "FIRMADO", cuando ha caído
    if (t >= T_SELLO_GOLPE) {
      const entra = suave(tramo(t, T_SELLO_GOLPE, T_SELLO_GOLPE + 0.14));
      dibujarSelloMarca(ctx, PAPEL.w * 0.79, PAPEL.h * 0.34, PAPEL.h * 0.30 * (0.7 + 0.3 * entra), -0.22, 0.9 * entra);
    }
    ctx.restore();
  }

  // Dibuja la rúbrica hasta la fracción "avance" (0..1) de su recorrido total.
  _recorridoFirma() {
    const tramos = [TRAZO, RASGO];
    const largos = tramos.map((pts) => {
      let total = 0;
      for (let i = 1; i < pts.length; i++) {
        total += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
      }
      return total;
    });
    return { tramos, largos, total: largos[0] + largos[1] };
  }

  _dibujarFirma(avance) {
    const ctx = this.ctx;
    if (!(avance > 0)) return;
    const rec = this._recorridoFirma();
    let queda = limitar(avance, 0, 1) * rec.total;
    ctx.save();
    ctx.strokeStyle = '#1f3f9e';
    ctx.lineWidth = 1.9;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (let k = 0; k < rec.tramos.length && queda > 0; k++) {
      const pts = rec.tramos[k];
      ctx.beginPath();
      ctx.moveTo(pts[0][0] * PAPEL.w, pts[0][1] * PAPEL.h);
      let gastado = 0;
      for (let i = 1; i < pts.length; i++) {
        const a = pts[i - 1];
        const b = pts[i];
        const largo = Math.hypot(b[0] - a[0], b[1] - a[1]);
        if (gastado + largo <= queda) {
          ctx.lineTo(b[0] * PAPEL.w, b[1] * PAPEL.h);
          gastado += largo;
        } else {
          const u = largo ? (queda - gastado) / largo : 0;
          ctx.lineTo(mezcla(a[0], b[0], u) * PAPEL.w, mezcla(a[1], b[1], u) * PAPEL.h);
          gastado = queda;
          break;
        }
      }
      ctx.stroke();
      queda -= rec.largos[k];
    }
    ctx.restore();
  }

  // El punto de la rúbrica en la fracción "avance", en coordenadas de la hoja.
  _puntoFirma(avance) {
    const rec = this._recorridoFirma();
    let queda = limitar(avance, 0, 1) * rec.total;
    for (let k = 0; k < rec.tramos.length; k++) {
      const pts = rec.tramos[k];
      if (queda > rec.largos[k]) {
        queda -= rec.largos[k];
        continue;
      }
      for (let i = 1; i < pts.length; i++) {
        const a = pts[i - 1];
        const b = pts[i];
        const largo = Math.hypot(b[0] - a[0], b[1] - a[1]);
        if (queda <= largo) {
          const u = largo ? queda / largo : 0;
          return { x: mezcla(a[0], b[0], u), y: mezcla(a[1], b[1], u) };
        }
        queda -= largo;
      }
      const fin = pts[pts.length - 1];
      return { x: fin[0], y: fin[1] };
    }
    const fin = RASGO[RASGO.length - 1];
    return { x: fin[0], y: fin[1] };
  }

  // El sello de madera bajando hasta el papel.
  _dibujarSelloHerramienta(t) {
    if (t < T_SELLO_BAJA || t > T_SELLO_SUBE + 0.1) return;
    const ctx = this.ctx;
    const baja = suave(tramo(t, T_SELLO_BAJA, T_SELLO_GOLPE - 0.02));
    const sube = suave(tramo(t, T_SELLO_GOLPE + 0.03, T_SELLO_SUBE));
    const y = mezcla(300, PAPEL.y + 8, baja) - sube * 90;
    const x = PAPEL.x + PAPEL.w * 0.79;
    ctx.save();
    ctx.translate(x, y);
    // el mango
    ctx.fillStyle = '#7a4b24';
    rectRedondeado(ctx, -11, -46, 22, 46, 8);
    ctx.fill();
    ctx.fillStyle = '#9e6733';
    rectRedondeado(ctx, -7, -44, 6, 40, 3);
    ctx.fill();
    // la base
    ctx.fillStyle = '#2c3038';
    rectRedondeado(ctx, -30, -4, 60, 16, 4);
    ctx.fill();
    ctx.fillStyle = '#8b2433';
    rectRedondeado(ctx, -28, 9, 56, 6, 2);
    ctx.fill();
    ctx.restore();
  }

  // El entrenador: entra andando, se sienta, firma y se inclina sobre el papel.
  _dibujarEntrenador(t) {
    const ctx = this.ctx;
    const sueloY = 560;
    const x0 = -150;
    const x1 = 330;
    const llega = tramo(t, 0.15, T_SENTARSE);
    const x = mezcla(x0, x1, llega);
    const sienta = suave(tramo(t, T_SENTARSE, T_SENTARSE + 0.6));
    const seInclina = suave(tramo(t, T_INCLINA, T_INCLINA + 0.45)) * (1 - suave(tramo(t, 6.0, 6.45)));

    // los pasos, más pausados: se nota cada zancada
    const fase = t * 6.4;
    const piernaCerca = {
      a1: mezcla(0.40 * Math.sin(fase), 1.32, sienta),
      a2: mezcla(-0.45 * Math.max(0, -Math.sin(fase + 1.2)), -1.62, sienta)
    };
    const piernaLejos = {
      a1: mezcla(0.40 * Math.sin(fase + Math.PI), 1.22, sienta),
      a2: mezcla(-0.45 * Math.max(0, -Math.sin(fase + Math.PI + 1.2)), -1.83, sienta)
    };

    // el brazo que firma: primero descansa en la rodilla, luego busca la pluma
    const firma = tramo(t, T_PLOMA, T_RUBRICA);
    const punto = this._puntoFirma(firma);
    const plumaX = PAPEL.x + punto.x * PAPEL.w;
    const plumaY = PAPEL.y + punto.y * PAPEL.h;
    const yendo = suave(tramo(t, T_BRAZO, T_BRAZO + 0.5)) * (1 - suave(tramo(t, T_RUBRICA, T_RUBRICA + 0.3)));
    const reposo = { x: 82 + 12 * Math.sin(fase), y: -55 + 10 * Math.sin(fase + 0.8) };
    const objetivoMano = {
      x: mezcla(reposo.x, plumaX - x, yendo),
      y: mezcla(reposo.y, plumaY - sueloY - 6, yendo)
    };
    const brazoCerca = { objetivo: objetivoMano, signo: 1 };
    const brazoLejos = {
      a1: mezcla(0.34 * Math.sin(fase + Math.PI), 0.66, sienta),
      a2: mezcla(-0.30, -1.05, sienta)
    };

    const altoCadera = mezcla(156, 90, sienta);
    const resp = this._dibujarPerfil({
      sueloX: x,
      sueloY,
      dir: 1,
      altoCadera,
      caderaX: 0,
      piernas: [piernaLejos, piernaCerca],
      largoMuslo: 80,
      largoEspinilla: 76,
      anchoPierna: 25,
      torso: { inclinacion: mezcla(0.06, 0.15, sienta) + seInclina * 0.30, largo: 104, hombro: 70, cintura: 58 },
      brazo1: 82,
      brazo2: 78,
      anchoBrazo: 20,
      brazos: [brazoLejos, brazoCerca],
      traje: '#1b2438',
      trajeSombra: '#141b2a',
      camisa: '#f2f5f8',
      corbata: (this.equipo && this.equipo.colorPrimario) || '#2f6f8f',
      piel: '#c99a72',
      pelo: '#2a2118',
      cabeza: {
        r: 30,
        giro: seInclina * 0.22 + Math.sin(t * 2.2) * 0.015,
        foto: this.foto,
        sonrisa: 0.2 + 0.6 * suave(tramo(t, T_SONRISA, T_SONRISA + 0.6)),
        canas: false
      }
    });

    // la pluma de oro en la mano, apuntando al papel
    if (yendo > 0.05 && resp.mano) {
      const mx = resp.mano.x;
      const my = resp.mano.y;
      const dx = plumaX - mx;
      const dy = plumaY - my;
      const d = Math.hypot(dx, dy) || 1;
      const nx = dx / d;
      const ny = dy / d;
      ctx.save();
      ctx.lineCap = 'round';
      ctx.strokeStyle = '#d8ae4b';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(mx - nx * 22, my - ny * 22);
      ctx.lineTo(mx + nx * (d - 3), my + ny * (d - 3));
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255, 236, 180, 0.75)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(mx - nx * 20 - ny * 1.5, my - ny * 20 + nx * 1.5);
      ctx.lineTo(mx + nx * (d - 6), my + ny * (d - 6));
      ctx.stroke();
      ctx.strokeStyle = '#20242c';        // la punta
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(mx + nx * (d - 4), my + ny * (d - 4));
      ctx.lineTo(plumaX, plumaY);
      ctx.stroke();
      ctx.restore();
    }
  }

  // ------------------------------------------------------------- 2) el posado
  _dibujarPosado(t) {
    const ctx = this.ctx;
    const equipo = this.equipo;
    if (!equipo) return;
    if (this.fondoPanel) ctx.drawImage(this.fondoPanel, -60, -60, ANCHO + 120, ALTO + 120);

    // dos focos desde arriba, en el color del club
    [[300, 1], [700, -1]].forEach(([fx]) => {
      const luz = ctx.createRadialGradient(fx, -40, 10, fx, 420, 520);
      luz.addColorStop(0, 'rgba(255, 250, 235, 0.20)');
      luz.addColorStop(0.5, 'rgba(220, 230, 245, 0.06)');
      luz.addColorStop(1, 'rgba(220, 230, 245, 0)');
      ctx.fillStyle = luz;
      ctx.fillRect(fx - 520, -60, 1040, 700);
    });

    // el escudo del club, enorme y tenue, en la pared
    if (this.lienzoEscudo) {
      ctx.save();
      ctx.globalAlpha = 0.16;
      ctx.drawImage(this.lienzoEscudo, 350, 90, 300, 352);
      ctx.restore();
    }

    // el suelo del posado
    const suelo = ctx.createLinearGradient(0, 520, 0, 620);
    suelo.addColorStop(0, 'rgba(10, 16, 24, 0.2)');
    suelo.addColorStop(1, 'rgba(6, 10, 16, 0.95)');
    ctx.fillStyle = suelo;
    ctx.fillRect(-60, 520, 1120, 160);

    // los dos se ponen de pie mientras la escena se aclara
    const subida = suave(tramo(t, T_POSADO, T_POSADO + 0.75));
    ctx.save();
    ctx.translate(0, (1 - subida) * 34);

    // la camiseta, grande, con la espalda hacia la cámara y sostenida entre los dos
    const cam = { x: 320, y: 240, w: 360, h: 300 };
    const nodo = Math.sin(t * 2.4) * 0.014;
    const manoIzq = { x: cam.x + cam.w * 0.04, y: cam.y + cam.h * 0.10 };
    const manoDer = { x: cam.x + cam.w * 0.96, y: cam.y + cam.h * 0.10 };

    // los dos personajes (de frente), cada uno agarrando una esquina de arriba
    const esquinaIzq = { x: cam.x + cam.w * 0.10, y: cam.y + cam.h * 0.16 };
    const esquinaDer = { x: cam.x + cam.w * 0.90, y: cam.y + cam.h * 0.16 };
    this._dibujarDeFrente({
      x: 330, sueloY: 600, cabezaY: 150, r: 42,
      traje: '#1b2438', camisa: '#f2f5f8',
      corbata: equipo.colorPrimario, piel: '#c99a72', pelo: '#2a2118',
      foto: this.foto, sonrisa: 1, nod: nodo, manos: [manoIzq, esquinaIzq]
    });
    this._dibujarDeFrente({
      x: 670, sueloY: 600, cabezaY: 146, r: 38,
      traje: '#252b36', camisa: '#eef2f6',
      corbata: equipo.colorSecundario, piel: '#c99a72', pelo: '#b9bcc2',
      foto: null, sonrisa: 0.8, nod: -nodo * 0.8, manos: [esquinaDer, manoDer]
    });

    // la camiseta del club, con su patrón real y el nombre a la espalda
    ctx.save();
    ctx.translate(cam.x + cam.w / 2, cam.y + cam.h / 2);
    ctx.rotate(nodo * 0.6);
    dibujarCamiseta(ctx, -cam.w / 2, -cam.h / 2, cam.w, cam.h, equipo, {
      dorso: { nombre: this.nombre, dorsal: 10 }
    });
    ctx.restore();

    // las manos agarrando las mangas, por delante de la tela
    [[manoIzq, '#c99a72'], [manoDer, '#c99a72']].forEach(([m, color]) => {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(m.x, m.y, 13, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(0, 0, 0, 0.18)';
      ctx.beginPath();
      ctx.arc(m.x + 2, m.y + 2, 9, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.restore();
  }

  // Una persona de frente: cabeza, traje y brazos que agarran la camiseta.
  _dibujarDeFrente(c) {
    const ctx = this.ctx;
    const r = c.r;
    const sueloY = c.sueloY;
    const caderaY = sueloY - 200;
    const hombroY = c.cabezaY + r * 1.42;
    const ancho = r * 2.7;

    // las piernas y los zapatos
    ctx.strokeStyle = c.traje;
    ctx.lineWidth = r * 0.52;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(c.x - r * 0.4, caderaY);
    ctx.lineTo(c.x - r * 0.5, sueloY - 10);
    ctx.moveTo(c.x + r * 0.4, caderaY);
    ctx.lineTo(c.x + r * 0.5, sueloY - 10);
    ctx.stroke();
    ctx.fillStyle = '#12161c';
    rectRedondeado(ctx, c.x - r * 0.5 - r * 0.3, sueloY - 14, r * 0.66, r * 0.28, r * 0.1);
    ctx.fill();
    rectRedondeado(ctx, c.x + r * 0.5 - r * 0.3, sueloY - 14, r * 0.66, r * 0.28, r * 0.1);
    ctx.fill();

    // la chaqueta
    ctx.fillStyle = c.traje;
    ctx.beginPath();
    ctx.moveTo(c.x - ancho / 2, hombroY);
    ctx.quadraticCurveTo(c.x - ancho * 0.52, caderaY - 30, c.x - ancho * 0.40, caderaY + 6);
    ctx.lineTo(c.x + ancho * 0.40, caderaY + 6);
    ctx.quadraticCurveTo(c.x + ancho * 0.52, caderaY - 30, c.x + ancho / 2, hombroY);
    ctx.quadraticCurveTo(c.x, hombroY - r * 0.4, c.x - ancho / 2, hombroY);
    ctx.closePath();
    ctx.fill();
    // la camisa y la corbata
    ctx.fillStyle = c.camisa;
    ctx.beginPath();
    ctx.moveTo(c.x - r * 0.42, hombroY + 2);
    ctx.lineTo(c.x + r * 0.42, hombroY + 2);
    ctx.lineTo(c.x, hombroY + r * 1.5);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = c.corbata;
    ctx.beginPath();
    ctx.moveTo(c.x - r * 0.13, hombroY + r * 0.12);
    ctx.lineTo(c.x + r * 0.13, hombroY + r * 0.12);
    ctx.lineTo(c.x + r * 0.16, hombroY + r * 1.3);
    ctx.lineTo(c.x, hombroY + r * 1.7);
    ctx.lineTo(c.x - r * 0.16, hombroY + r * 1.3);
    ctx.closePath();
    ctx.fill();

    // los brazos, hasta la manga y la esquina de la camiseta
    [[c.x - ancho * 0.42, c.manos[0], -1], [c.x + ancho * 0.42, c.manos[1], 1]].forEach(([hx, mano, lado]) => {
      const a = alcanzar(hx, hombroY + r * 0.2, mano.x, mano.y, r * 1.6, r * 1.5, lado);
      const ex = hx + Math.sin(a.a1) * r * 1.6;
      const ey = hombroY + r * 0.2 + Math.cos(a.a1) * r * 1.6;
      const fx = ex + Math.sin(a.a1 + a.a2) * r * 1.5;
      const fy = ey + Math.cos(a.a1 + a.a2) * r * 1.5;
      ctx.strokeStyle = c.traje;
      ctx.lineWidth = r * 0.46;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(hx, hombroY + r * 0.2);
      ctx.lineTo(ex, ey);
      ctx.lineTo(fx, fy);
      ctx.stroke();
    });

    // el cuello y la cabeza (el cuello se dibuja antes, así la cara queda entera)
    ctx.fillStyle = c.piel;
    ctx.fillRect(c.x - r * 0.22, hombroY - r * 0.62, r * 0.44, r * 0.8);
    this._dibujarCabeza(c.x, c.cabezaY, r, c.foto, c.nod, c.pelo, c.sonrisa, 0);
  }

  // -------------------------------------------------------- 3) las cabezas
  _dibujarCabeza(x, y, r, foto, giro, pelo, sonrisa, lado) {
    const ctx = this.ctx;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(giro || 0);
    ctx.scale(lado ? -1 : 1, 1);
    // la sombra de la cabeza sobre el cuello, para que se apoye en el traje
    ctx.save();
    ctx.fillStyle = 'rgba(6, 10, 16, 0.28)';
    ctx.beginPath();
    ctx.ellipse(0, r * 0.96, r * 0.62, r * 0.20, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // la cara: la foto recortada en redondo, o una cara dibujada si no hay foto
    if (foto) {
      ctx.save();
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.closePath();
      ctx.clip();
      const fw = foto.naturalWidth || foto.width || 1;
      const fh = foto.naturalHeight || foto.height || 1;
      // se tapa el círculo entero (cover): así no queda ningún hueco ni se
      // estira la cara, y no se pinta nada por encima que tape media foto
      const escala = (r * 2) / Math.max(1, Math.min(fw, fh));
      const dw = fw * escala;
      const dh = fh * escala;
      try {
        ctx.drawImage(foto, -dw / 2, -dh / 2, dw, dh);
      } catch (e) { /* si la foto falla, queda la cara dibujada de abajo */ }
      ctx.restore();
    } else {
      ctx.fillStyle = '#c99a72';
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fill();
      // el pelo, sólo en la cara dibujada: una franja por arriba, dentro del
      // círculo, para que no se salga ni tape la frente
      if (pelo) {
        ctx.save();
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.clip();
        ctx.fillStyle = pelo;
        ctx.beginPath();
        ctx.arc(0, -r * 0.12, r * 0.98, Math.PI * 1.04, Math.PI * 1.96);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
      // ojos, nariz y boca
      ctx.fillStyle = '#20242c';
      ctx.beginPath();
      ctx.arc(r * 0.34, -r * 0.12, r * 0.09, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(40, 30, 26, 0.5)';
      ctx.lineWidth = Math.max(1, r * 0.05);
      ctx.beginPath();
      ctx.moveTo(r * 0.30, -r * 0.44);
      ctx.lineTo(r * 0.52, -r * 0.40);
      ctx.stroke();
      if (sonrisa > 0.2) {
        ctx.strokeStyle = '#8c3a34';
        ctx.lineWidth = Math.max(1, r * 0.07);
        ctx.beginPath();
        ctx.arc(r * 0.28, r * 0.18, r * 0.24, -0.2, Math.PI * 0.85);
        ctx.stroke();
      }
    }
    // el aro limpio que remata la cabeza
    ctx.strokeStyle = foto ? 'rgba(255, 255, 255, 0.42)' : 'rgba(10, 16, 22, 0.45)';
    ctx.lineWidth = Math.max(1.5, r * (foto ? 0.05 : 0.07));
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // ---------------------------------------------------- 4) los flashes (2D)
  _dibujarFlashes(t, cw, ch, dpr) {
    const ctx = this.ctx;
    if (t < T_POSADO) return;
    // se van creando destellos nuevos mientras dura el posado
    if (t < T_PORTADA) {
      this.proximoFlash -= 1 / 60;
      if (this.proximoFlash <= 0) {
        // flashes suaves y espaciados, de fotógrafos, no una tormenta
        this.proximoFlash = 0.42 + Math.random() * 0.36;
        const cuantos = Math.random() < 0.3 ? 2 : 1;
        for (let i = 0; i < cuantos; i++) {
          this.flashes.push({
            x: 40 + Math.random() * 920,
            y: 10 + Math.random() * 400,
            r: 150 + Math.random() * 190,
            vida: 0.28 + Math.random() * 0.26,
            edad: 0
          });
        }
      }
    }
    if (!this.flashes.length) return;

    const s = Math.min(cw / ANCHO, ch / ALTO);
    const ox = (cw - ANCHO * s) / 2;
    const oy = (ch - ALTO * s) / 2;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    let total = 0;
    this.flashes = this.flashes.filter((f) => {
      f.edad += 1 / 60;
      if (f.edad >= f.vida) return false;
      const vida = 1 - f.edad / f.vida;
      const p = Math.pow(vida, 2);
      total += p;
      const x = ox + f.x * s;
      const y = oy + f.y * s;
      const r = f.r * s * (0.6 + 0.5 * (1 - vida));
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, 'rgba(255, 255, 255, ' + (0.55 * p).toFixed(3) + ')');
      g.addColorStop(0.35, 'rgba(255, 250, 236, ' + (0.22 * p).toFixed(3) + ')');
      g.addColorStop(1, 'rgba(255, 248, 230, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
      // el destello en cruz del flash
      ctx.strokeStyle = 'rgba(255, 255, 255, ' + (0.30 * p).toFixed(3) + ')';
      ctx.lineWidth = Math.max(1, 2 * s);
      ctx.beginPath();
      ctx.moveTo(x - r * 0.55, y);
      ctx.lineTo(x + r * 0.55, y);
      ctx.moveTo(x, y - r * 0.55);
      ctx.lineTo(x, y + r * 0.55);
      ctx.stroke();
      return true;
    });
    ctx.restore();

    // el fogonazo general, para que la escena se ilumine entera
    if (total > 0) {
      ctx.fillStyle = 'rgba(255, 255, 255, ' + Math.min(0.18, total * 0.10).toFixed(3) + ')';
      ctx.fillRect(0, 0, cw, ch);
    }
  }

  // ---------------------------------------------------------- 5) el personaje
  // Dibuja una persona de perfil con las articulaciones que se le pidan y
  // devuelve dónde han quedado la mano y la cabeza (en coordenadas de escena).
  _dibujarPerfil(c) {
    const ctx = this.ctx;
    const dir = c.dir || 1;
    ctx.save();
    ctx.translate(c.sueloX, c.sueloY);
    ctx.scale(dir, 1);

    const hip = { x: c.caderaX || 0, y: -c.altoCadera };
    const incl = c.torso.inclinacion;
    const largoTorso = c.torso.largo;
    const hombro = {
      x: hip.x + Math.sin(incl) * largoTorso,
      y: hip.y - Math.cos(incl) * largoTorso
    };
    const l1 = c.largoMuslo;
    const l2 = c.largoEspinilla;
    const b1 = c.brazo1;
    const b2 = c.brazo2;
    const anchoPierna = c.anchoPierna;
    const anchoBrazo = c.anchoBrazo;

    const pierna = (p, tinta, ancho) => {
      const a12 = p.a1 + p.a2;
      const kx = hip.x + Math.sin(p.a1) * l1;
      const ky = hip.y + Math.cos(p.a1) * l1;
      const fx = kx + Math.sin(a12) * l2;
      const fy = ky + Math.cos(a12) * l2;
      ctx.strokeStyle = tinta;
      ctx.lineWidth = ancho;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(hip.x, hip.y);
      ctx.lineTo(kx, ky);
      ctx.lineTo(fx, fy);
      ctx.stroke();
      ctx.save();
      ctx.translate(fx, fy);
      ctx.rotate(limitar(a12 * 0.7, -0.35, 0.35));
      ctx.fillStyle = '#12161c';
      rectRedondeado(ctx, -ancho * 0.28, -ancho * 0.3, ancho * 1.5, ancho * 0.55, ancho * 0.22);
      ctx.fill();
      ctx.restore();
    };

    const brazo = (b, tinta, mano) => {
      let a1;
      let a2;
      if (b.objetivo) {
        const r = alcanzar(hombro.x, hombro.y, b.objetivo.x, b.objetivo.y, b1, b2, b.signo || 1);
        a1 = r.a1;
        a2 = r.a2;
      } else {
        a1 = b.a1;
        a2 = b.a2;
      }
      const a12 = a1 + a2;
      const ex = hombro.x + Math.sin(a1) * b1;
      const ey = hombro.y + Math.cos(a1) * b1;
      const hx = ex + Math.sin(a12) * b2;
      const hy = ey + Math.cos(a12) * b2;
      ctx.strokeStyle = tinta;
      ctx.lineWidth = anchoBrazo;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(hombro.x, hombro.y);
      ctx.lineTo(ex, ey);
      ctx.lineTo(hx, hy);
      ctx.stroke();
      ctx.fillStyle = mano;
      ctx.beginPath();
      ctx.arc(hx, hy, anchoBrazo * 0.48, 0, Math.PI * 2);
      ctx.fill();
      return { x: hx, y: hy };
    };

    // la pierna y el brazo del lado lejano, un poco más oscuros
    pierna(c.piernas[0], c.trajeSombra, anchoPierna);
    brazo(c.brazos[0], c.trajeSombra, c.piel);

    // el torso: la chaqueta, la camisa y la corbata
    ctx.save();
    ctx.translate(hip.x, hip.y);
    ctx.rotate(incl);
    const hombroAncho = c.torso.hombro;
    const cintura = c.torso.cintura;
    ctx.fillStyle = c.traje;
    ctx.beginPath();
    ctx.moveTo(-hombroAncho / 2, -largoTorso);
    ctx.quadraticCurveTo(-hombroAncho * 0.60, -largoTorso * 0.5, -cintura / 2, 4);
    ctx.lineTo(cintura / 2, 4);
    ctx.quadraticCurveTo(hombroAncho * 0.60, -largoTorso * 0.5, hombroAncho / 2, -largoTorso);
    ctx.quadraticCurveTo(0, -largoTorso - 6, -hombroAncho / 2, -largoTorso);
    ctx.closePath();
    ctx.fill();
    // la camisa, en uve
    ctx.fillStyle = c.camisa;
    ctx.beginPath();
    ctx.moveTo(-hombroAncho * 0.20, -largoTorso + 2);
    ctx.lineTo(hombroAncho * 0.20, -largoTorso + 2);
    ctx.lineTo(0, -largoTorso - 2);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-hombroAncho * 0.16, -largoTorso + 2);
    ctx.lineTo(hombroAncho * 0.16, -largoTorso + 2);
    ctx.lineTo(0, -largoTorso + largoTorso * 0.42);
    ctx.closePath();
    ctx.fill();
    // la corbata
    ctx.fillStyle = c.corbata;
    ctx.beginPath();
    ctx.moveTo(-4, -largoTorso + 4);
    ctx.lineTo(4, -largoTorso + 4);
    ctx.lineTo(6, -largoTorso * 0.52);
    ctx.lineTo(0, -largoTorso * 0.40);
    ctx.lineTo(-6, -largoTorso * 0.52);
    ctx.closePath();
    ctx.fill();
    // las solapas
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.30)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-hombroAncho * 0.16, -largoTorso + 2);
    ctx.lineTo(-cintura * 0.34, -largoTorso * 0.52);
    ctx.moveTo(hombroAncho * 0.16, -largoTorso + 2);
    ctx.lineTo(cintura * 0.34, -largoTorso * 0.52);
    ctx.stroke();
    ctx.restore();

    // la cabeza
    const r = c.cabeza.r;
    const hcx = hombro.x + Math.sin(incl) * r * 1.05;
    const hcy = hombro.y - Math.cos(incl) * r * 1.05;
    ctx.strokeStyle = c.piel;
    ctx.lineWidth = r * 0.55;
    ctx.lineCap = 'butt';
    ctx.beginPath();
    ctx.moveTo(hombro.x, hombro.y - 2);
    ctx.lineTo(hcx, hcy);
    ctx.stroke();
    this._dibujarCabeza(hcx, hcy, r, c.cabeza.foto, c.cabeza.giro, c.pelo, c.cabeza.sonrisa, dir < 0 ? 1 : 0);

    // la pierna y el brazo del lado cercano
    pierna(c.piernas[1], c.traje, anchoPierna);
    const mano = brazo(c.brazos[1], c.traje, c.piel);

    ctx.restore();

    // de vuelta a coordenadas de escena
    return {
      mano: { x: c.sueloX + mano.x * dir, y: c.sueloY + mano.y },
      hombro: { x: c.sueloX + hombro.x * dir, y: c.sueloY + hombro.y },
      cabeza: { x: c.sueloX + hcx * dir, y: c.sueloY + hcy, r }
    };
  }
}

export default PresentacionFichaje;
