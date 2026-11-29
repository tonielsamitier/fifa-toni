// ---------------------------------------------------------------------------
//  Todo lo que el juego dibuja para representar una liga o un club: la bandera,
//  la camiseta (con su patrón real), el escudo, la bufanda y la foto del fichaje.
//
//  Se dibuja con canvas y no con imágenes, así que se ve igual de nítido en un
//  móvil que en un PC y no hay que descargar ningún archivo. Cada función recibe
//  un <canvas> y se encarga ella misma del tamaño interno (en píxeles reales),
//  de modo que el CSS solo tiene que decidir cuánto ocupa en pantalla.
//
//  La camiseta vive en dos funciones exportadas:
//    pintarPatron    pinta el patrón (rayas, franja, mitades…) dentro de un
//                    rectángulo que quien llama ya ha recortado con la silueta
//                    que quiera. La usa también el partido, para que el jugador
//                    lleve la misma camiseta que se eligió en el club.
//    dibujarCamiseta pinta la camiseta entera (cuerpo, mangas, cuello, puños y,
//                    si se pide, el nombre y el dorsal de la espalda).
// ---------------------------------------------------------------------------

// Los cinco patrones que existen. Cualquier otro valor se dibuja liso, para que
// un club mal escrito nunca deje la camiseta en blanco.
const PATRONES_VALIDOS = ['lisa', 'franjasVerticales', 'franjaHorizontal', 'mitades', 'mangasContrastadas'];

// --------------------------------------------------------------- utilidades
function contexto(canvas) {
  if (!canvas) return null;
  return canvas.getContext ? canvas.getContext('2d') : null;
}

function caminoRedondeado(ctx, x, y, w, h, r) {
  const radio = Math.max(0, Math.min(r, Math.min(w, h) / 2));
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

// El color del texto que se lee bien sobre un color de fondo.
function colorQueSeLee(hex) {
  const m = /^#?([0-9a-f]{6})$/i.exec(String(hex || ''));
  if (!m) return '#ffffff';
  const n = parseInt(m[1], 16);
  const r = (n >> 16) & 255;
  const g = (n >> 8) & 255;
  const b = n & 255;
  const l = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return l > 0.62 ? '#101820' : '#ffffff';
}

// Un valor de patrón que siempre se puede dibujar.
function patronSeguro(patron) {
  return PATRONES_VALIDOS.indexOf(patron) === -1 ? 'lisa' : patron;
}

// ---------------------------------------------------------------- la bandera
// Ocho banderas dibujadas a mano (nada de emojis ni de imágenes): cada liga se
// reconoce de un vistazo en el carrusel.
export function pintarBandera(canvas, bandera) {
  const ctx = contexto(canvas);
  if (!ctx) return;
  const W = 240;
  const H = 160;
  if (canvas.width !== W) canvas.width = W;
  if (canvas.height !== H) canvas.height = H;

  ctx.clearRect(0, 0, W, H);
  ctx.save();
  caminoRedondeado(ctx, 3, 3, W - 6, H - 6, 16);
  ctx.clip();

  const id = String(bandera || '');
  const franjasHorizontales = (colores) => {
    const alto = H / colores.length;
    colores.forEach((c, i) => {
      ctx.fillStyle = c;
      ctx.fillRect(0, i * alto, W, alto + 1);
    });
  };
  const franjasVerticales = (colores) => {
    const ancho = W / colores.length;
    colores.forEach((c, i) => {
      ctx.fillStyle = c;
      ctx.fillRect(i * ancho, 0, ancho + 1, H);
    });
  };

  if (id === 'espana') {
    franjasHorizontales(['#C60B1E', '#FFC400', '#C60B1E']);
    ctx.fillStyle = '#C60B1E';
    ctx.fillRect(0, 0, W, H / 4);
    ctx.fillRect(0, (H / 4) * 3, W, H / 4);
  } else if (id === 'italia') {
    franjasVerticales(['#008C45', '#F4F5F0', '#CD212A']);
  } else if (id === 'francia') {
    franjasVerticales(['#0055A4', '#F4F5F0', '#EF4135']);
  } else if (id === 'inglaterra') {
    ctx.fillStyle = '#F4F5F0';
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#CE1124';
    ctx.fillRect(0, H * 0.42, W, H * 0.16);          // el brazo horizontal
    ctx.fillRect(W * 0.42, 0, W * 0.16, H);          // el brazo vertical
  } else if (id === 'alemania') {
    franjasHorizontales(['#111111', '#DD0000', '#FFCE00']);
  } else if (id === 'holanda') {
    franjasHorizontales(['#AE1C28', '#F4F5F0', '#21468B']);
  } else if (id === 'portugal') {
    ctx.fillStyle = '#DA291C';
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#046A38';
    ctx.fillRect(0, 0, W * 0.4, H);
    ctx.fillStyle = '#FFE900';                        // la esfera armilar, simplificada
    ctx.beginPath();
    ctx.arc(W * 0.4, H / 2, H * 0.24, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(W * 0.4, H / 2, H * 0.15, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#DA291C';
    ctx.beginPath();
    ctx.arc(W * 0.4, H / 2, H * 0.11, 0, Math.PI * 2);
    ctx.fill();
  } else if (id === 'union-europea' || id === 'ue') {
    ctx.fillStyle = '#003399';                        // el azul de las estrellas
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#FFCC00';
    const cx = W / 2;
    const cy = H / 2;
    const radio = H * 0.3;
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2 - Math.PI / 2;
      ctx.beginPath();
      ctx.arc(cx + Math.cos(a) * radio, cy + Math.sin(a) * radio, H * 0.045, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    // una bandera neutra, para que nunca quede un hueco en blanco
    franjasVerticales(['#1c3550', '#2f6f8f', '#1c3550']);
  }

  // un brillo suave arriba y un borde: parece una bandera de verdad, no un rectángulo
  const brillo = ctx.createLinearGradient(0, 0, 0, H);
  brillo.addColorStop(0, 'rgba(255, 255, 255, 0.22)');
  brillo.addColorStop(0.45, 'rgba(255, 255, 255, 0.02)');
  brillo.addColorStop(1, 'rgba(0, 0, 0, 0.22)');
  ctx.fillStyle = brillo;
  ctx.fillRect(0, 0, W, H);
  ctx.restore();

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.5)';
  ctx.lineWidth = 3;
  caminoRedondeado(ctx, 3, 3, W - 6, H - 6, 16);
  ctx.stroke();
}

// --------------------------------------------------------------- la camiseta
// La silueta de una camiseta vista de frente: cuerpo y dos mangas cortas.
function cuerpoCamiseta(ctx, x, y, w, h) {
  ctx.beginPath();
  ctx.moveTo(x + w * 0.32, y + h * 0.17);
  ctx.lineTo(x + w * 0.13, y + h * 0.26);
  ctx.lineTo(x + w * 0.02, y + h * 0.47);
  ctx.lineTo(x + w * 0.21, y + h * 0.57);
  ctx.lineTo(x + w * 0.28, y + h * 0.44);
  ctx.lineTo(x + w * 0.28, y + h * 0.95);
  ctx.lineTo(x + w * 0.72, y + h * 0.95);
  ctx.lineTo(x + w * 0.72, y + h * 0.44);
  ctx.lineTo(x + w * 0.79, y + h * 0.57);
  ctx.lineTo(x + w * 0.98, y + h * 0.47);
  ctx.lineTo(x + w * 0.87, y + h * 0.26);
  ctx.lineTo(x + w * 0.68, y + h * 0.17);
  ctx.closePath();
}

// Las dos mangas, como polígonos, para poder pintarlas de otro color.
const MANGAS = [
  [[0.32, 0.17], [0.13, 0.26], [0.02, 0.47], [0.21, 0.57], [0.28, 0.44]],
  [[0.68, 0.17], [0.87, 0.26], [0.98, 0.47], [0.79, 0.57], [0.72, 0.44]]
];

function caminoManga(ctx, x, y, w, h, puntos) {
  ctx.beginPath();
  puntos.forEach((p, i) => {
    const px = x + w * p[0];
    const py = y + h * p[1];
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  });
  ctx.closePath();
}

// ------------------------------------------------------------- el patrón real
// Pinta el patrón de la camiseta dentro del rectángulo (x, y, w, h). Quien llama
// se encarga de recortar (clip) la silueta: la camiseta entera en el escaparate
// del club y el torso del jugador dentro del partido.
//
//   camiseta = { patron, detalle, banda, colorPrimario, colorSecundario, colorTercero }
export function pintarPatron(ctx, x, y, w, h, camiseta) {
  const c = camiseta || {};
  const patron = patronSeguro(c.patron);
  const uno = c.colorPrimario || '#8a94a6';
  const dos = c.colorSecundario || '#ffffff';
  const tres = c.colorTercero || null;
  const h1 = Math.max(0.6, h * 0.012);              // una línea muy fina, en píxeles

  if (patron === 'franjasVerticales') {
    // Siete rayas: cuatro del color primario y tres del secundario, empezando y
    // acabando por el primario, así el pecho queda centrado.
    const rayas = 7;
    const ancho = w / rayas;
    ctx.fillStyle = dos;
    for (let i = 1; i < rayas; i += 2) ctx.fillRect(x + i * ancho, y, ancho + h1, h);
  } else if (patron === 'franjaHorizontal') {
    const detalle = c.detalle || 'pecho';
    if (detalle === 'diagonal') {
      // Mónaco: la camiseta partida en diagonal, de abajo a la izquierda a
      // arriba a la derecha.
      ctx.fillStyle = dos;
      ctx.beginPath();
      ctx.moveTo(x, y + h * 0.58);
      ctx.lineTo(x + w, y + h * 0.20);
      ctx.lineTo(x + w, y + h);
      ctx.lineTo(x, y + h);
      ctx.closePath();
      ctx.fill();
    } else if (detalle === 'central') {
      // Ajax: una franja vertical ancha en el centro.
      ctx.fillStyle = dos;
      ctx.fillRect(x + w * 0.375, y, w * 0.25, h);
    } else if (detalle === 'chevron') {
      // Burdeos: una V grande en el pecho.
      ctx.strokeStyle = dos;
      ctx.lineWidth = Math.max(1.5, w * 0.13);
      ctx.lineJoin = 'miter';
      ctx.lineCap = 'butt';
      ctx.beginPath();
      ctx.moveTo(x + w * 0.14, y + h * 0.18);
      ctx.lineTo(x + w * 0.50, y + h * 0.62);
      ctx.lineTo(x + w * 0.86, y + h * 0.18);
      ctx.stroke();
    } else {
      // Sampdoria: la franja del pecho, blanca por fuera, roja por dentro y con
      // una línea negra arriba y abajo.
      const alto = h * 0.20;
      const top = y + h * 0.40;
      ctx.fillStyle = dos;
      ctx.fillRect(x, top, w, alto);
      if (tres) {
        ctx.fillStyle = tres;
        ctx.fillRect(x, top + alto * 0.28, w, alto * 0.44);
      }
      ctx.fillStyle = 'rgba(6, 16, 26, 0.85)';
      ctx.fillRect(x, top, w, h1);
      ctx.fillRect(x, top + alto - h1, w, h1);
    }
  } else if (patron === 'mitades') {
    // Feyenoord y Galatasaray: media camiseta de cada color.
    ctx.fillStyle = dos;
    ctx.fillRect(x + w * 0.5, y, w * 0.5, h);
  } else if (patron === 'lisa') {
    // PSG: lisa, pero con la banda central roja.
    if (c.banda === 'central') {
      ctx.fillStyle = dos;
      ctx.fillRect(x + w * 0.42, y, w * 0.16, h);
    }
  }
  // 'mangasContrastadas' no pinta nada aquí: las mangas se pintan aparte,
  // porque necesitan su propio polígono (ver dibujarCamiseta).
}

// ---------------------------------------------------------- la camiseta entera
// x, y, w, h: el rectángulo donde cabe. opciones (todas opcionales):
//   dorso:   { nombre, dorsal }  lo que va impreso en la espalda
//   sombra:  true para la sombra de suelo (por defecto sí, salvo que se pida no)
export function dibujarCamiseta(ctx, x, y, w, h, camiseta, opciones) {
  if (!ctx || !camiseta) return;
  const op = opciones || {};
  const uno = camiseta.colorPrimario || '#8a94a6';
  const dos = camiseta.colorSecundario || '#ffffff';
  const patron = patronSeguro(camiseta.patron);
  const oscuro = 'rgba(6, 16, 26, 0.8)';
  const mangasDeOtro = patron === 'mangasContrastadas';

  // cuerpo, del color primario
  cuerpoCamiseta(ctx, x, y, w, h);
  ctx.fillStyle = uno;
  ctx.fill();

  // todo lo que va dentro de la camiseta
  ctx.save();
  cuerpoCamiseta(ctx, x, y, w, h);
  ctx.clip();

  pintarPatron(ctx, x, y, w, h, camiseta);

  // mangas de otro color (Arsenal, Braga, Aston Villa)
  if (mangasDeOtro) {
    ctx.fillStyle = dos;
    MANGAS.forEach((pts) => {
      caminoManga(ctx, x, y, w, h, pts);
      ctx.fill();
    });
  }

  // costura del hombro: separa la manga del cuerpo y da volumen
  ctx.strokeStyle = 'rgba(6, 16, 26, 0.22)';
  ctx.lineWidth = Math.max(1, w * 0.008);
  [-1, 1].forEach((lado) => {
    ctx.beginPath();
    ctx.moveTo(x + w * (0.5 + lado * 0.18), y + h * 0.18);
    ctx.lineTo(x + w * (0.5 + lado * 0.22), y + h * 0.52);
    ctx.stroke();
  });

  // la luz: un poco más claro arriba a la izquierda y más oscuro abajo
  const luz = ctx.createLinearGradient(x, y, x + w * 0.4, y + h);
  luz.addColorStop(0, 'rgba(255, 255, 255, 0.20)');
  luz.addColorStop(0.45, 'rgba(255, 255, 255, 0.02)');
  luz.addColorStop(1, 'rgba(0, 0, 0, 0.20)');
  ctx.fillStyle = luz;
  ctx.fillRect(x, y, w, h);

  // los puños de las mangas
  ctx.strokeStyle = mangasDeOtro ? uno : dos;
  ctx.lineWidth = Math.max(1.4, h * 0.035);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x + w * 0.02, y + h * 0.47);
  ctx.lineTo(x + w * 0.21, y + h * 0.57);
  ctx.moveTo(x + w * 0.98, y + h * 0.47);
  ctx.lineTo(x + w * 0.79, y + h * 0.57);
  ctx.stroke();

  // el nombre y el dorsal de la espalda, si se piden (la camiseta del fichaje)
  if (op.dorso && (op.dorso.nombre || op.dorso.dorsal)) {
    const tinta = colorQueSeLee(uno);
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    if (op.dorso.dorsal) {
      ctx.fillStyle = tinta;
      ctx.font = 'bold ' + Math.round(h * 0.34) + 'px Impact, "Arial Narrow Bold", Arial, sans-serif';
      ctx.globalAlpha = 0.94;
      ctx.fillText(String(op.dorso.dorsal), x + w * 0.5, y + h * 0.52);
    }
    if (op.dorso.nombre) {
      const nombre = String(op.dorso.nombre).toUpperCase();
      let tam = Math.round(h * 0.095);
      ctx.font = 'bold ' + tam + 'px system-ui, Arial, sans-serif';
      // si el nombre no cabe, se hace más pequeño hasta que quepa
      const maxAncho = w * 0.42;
      while (tam > 6 && ctx.measureText(nombre).width > maxAncho) {
        tam -= 1;
        ctx.font = 'bold ' + tam + 'px system-ui, Arial, sans-serif';
      }
      ctx.globalAlpha = 0.9;
      ctx.fillStyle = tinta;
      ctx.fillText(nombre, x + w * 0.5, y + h * 0.30);
    }
    ctx.restore();
  }

  ctx.restore();

  // cuello redondo, del segundo color
  ctx.beginPath();
  ctx.moveTo(x + w * 0.33, y + h * 0.17);
  ctx.quadraticCurveTo(x + w * 0.5, y + h * 0.31, x + w * 0.67, y + h * 0.17);
  ctx.quadraticCurveTo(x + w * 0.5, y + h * 0.24, x + w * 0.33, y + h * 0.17);
  ctx.closePath();
  ctx.fillStyle = dos;
  ctx.fill();

  // contorno, para que una camiseta blanca se vea sobre fondo claro
  cuerpoCamiseta(ctx, x, y, w, h);
  ctx.strokeStyle = oscuro;
  ctx.lineWidth = Math.max(1.5, w * 0.016);
  ctx.stroke();
}

// La camiseta de un club, en su propio <canvas> cuadrado (el escaparate).
export function pintarCamiseta(canvas, equipo) {
  const ctx = contexto(canvas);
  if (!ctx || !equipo) return;
  const S = 180;
  if (canvas.width !== S) canvas.width = S;
  if (canvas.height !== S) canvas.height = S;
  ctx.clearRect(0, 0, S, S);
  // una sombra suave bajo la camiseta, para que no flote
  ctx.fillStyle = 'rgba(4, 12, 20, 0.18)';
  ctx.beginPath();
  ctx.ellipse(S / 2, S * 0.9, S * 0.3, S * 0.07, 0, 0, Math.PI * 2);
  ctx.fill();
  dibujarCamiseta(ctx, S * 0.04, S * 0.06, S * 0.92, S * 0.9, equipo);
}

// ----------------------------------------------------------------- el escudo
function iniciales(nombre) {
  const fuera = ['de', 'del', 'la', 'las', 'los', 'el'];
  const palabras = String(nombre || '')
    .split(/\s+/)
    .filter((p) => p && fuera.indexOf(p.toLowerCase()) === -1);
  if (!palabras.length) return '?';
  return palabras.slice(0, 3).map((p) => p[0].toUpperCase()).join('');
}

export function pintarEscudo(canvas, equipo) {
  const ctx = contexto(canvas);
  if (!ctx || !equipo) return;
  const W = 150;
  const H = 176;
  if (canvas.width !== W) canvas.width = W;
  if (canvas.height !== H) canvas.height = H;
  ctx.clearRect(0, 0, W, H);

  const forma = () => {
    ctx.beginPath();
    ctx.moveTo(W * 0.08, H * 0.06);
    ctx.lineTo(W * 0.92, H * 0.06);
    ctx.lineTo(W * 0.92, H * 0.58);
    ctx.quadraticCurveTo(W * 0.92, H * 0.86, W * 0.5, H * 0.96);
    ctx.quadraticCurveTo(W * 0.08, H * 0.86, W * 0.08, H * 0.58);
    ctx.closePath();
  };

  ctx.save();
  forma();
  ctx.clip();
  ctx.fillStyle = equipo.colorPrimario;
  ctx.fillRect(0, 0, W / 2, H);
  ctx.fillStyle = equipo.colorSecundario;
  ctx.fillRect(W / 2, 0, W / 2, H);
  // un brillo en diagonal
  const brillo = ctx.createLinearGradient(0, 0, W, H);
  brillo.addColorStop(0, 'rgba(255, 255, 255, 0.28)');
  brillo.addColorStop(0.55, 'rgba(255, 255, 255, 0.02)');
  brillo.addColorStop(1, 'rgba(0, 0, 0, 0.22)');
  ctx.fillStyle = brillo;
  ctx.fillRect(0, 0, W, H);
  ctx.restore();

  forma();
  ctx.strokeStyle = '#dfe9f2';
  ctx.lineWidth = 6;
  ctx.stroke();
  forma();
  ctx.strokeStyle = 'rgba(6, 16, 26, 0.75)';
  ctx.lineWidth = 2;
  ctx.stroke();

  // las iniciales, en el color que se lee sobre el tono primario
  ctx.fillStyle = colorQueSeLee(equipo.colorPrimario);
  ctx.font = 'bold ' + Math.round(H * 0.26) + 'px Impact, "Arial Narrow Bold", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = 'rgba(0, 0, 0, 0.45)';
  ctx.shadowBlur = 6;
  ctx.fillText(iniciales(equipo.nombre), W / 2, H * 0.46);
  ctx.shadowBlur = 0;
}

// ---------------------------------------------------------------- la bufanda
// La bufanda sobre la mesa del despacho: rayas en los dos colores del club.
export function pintarBufanda(canvas, equipo) {
  const ctx = contexto(canvas);
  if (!ctx || !equipo) return;
  const W = 360;
  const H = 150;
  if (canvas.width !== W) canvas.width = W;
  if (canvas.height !== H) canvas.height = H;
  ctx.clearRect(0, 0, W, H);

  const banda = () => {
    ctx.beginPath();
    ctx.moveTo(28, 62);
    ctx.quadraticCurveTo(W / 2, 34, W - 28, 66);      // el borde de arriba, algo curvo
    ctx.lineTo(W - 28, 112);
    ctx.quadraticCurveTo(W / 2, 84, 28, 110);
    ctx.closePath();
  };

  ctx.save();
  banda();
  ctx.clip();
  ctx.fillStyle = equipo.colorPrimario;
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = equipo.colorSecundario;
  const rayas = 9;
  for (let i = 0; i < rayas; i++) {
    const x = 28 + ((W - 56) / rayas) * i;
    ctx.fillRect(x, 0, (W - 56) / rayas / 2, H);
  }
  const sombra = ctx.createLinearGradient(0, 30, 0, 116);
  sombra.addColorStop(0, 'rgba(255, 255, 255, 0.2)');
  sombra.addColorStop(0.5, 'rgba(0, 0, 0, 0.05)');
  sombra.addColorStop(1, 'rgba(0, 0, 0, 0.35)');
  ctx.fillStyle = sombra;
  ctx.fillRect(0, 0, W, H);
  ctx.restore();

  banda();
  ctx.strokeStyle = 'rgba(6, 16, 26, 0.6)';
  ctx.lineWidth = 2.5;
  ctx.stroke();

  // los flecos de los dos extremos
  ctx.strokeStyle = equipo.colorPrimario;
  ctx.lineWidth = 3;
  for (let i = 0; i < 4; i++) {
    const y = 64 + i * 13;
    ctx.beginPath();
    ctx.moveTo(28, y);
    ctx.lineTo(12, y + 6);
    ctx.moveTo(W - 28, y + 2);
    ctx.lineTo(W - 12, y + 8);
    ctx.stroke();
  }
}

// ------------------------------------------------- la foto del fichaje (SPORT)
// El entrenador con la camiseta del club: su foto redonda hace de cabeza y la
// camiseta se dibuja debajo con los colores de la equipación.
export function pintarFichaje(canvas, equipo, foto) {
  const ctx = contexto(canvas);
  if (!ctx || !equipo) return;
  const W = 460;
  const H = 580;
  if (canvas.width !== W) canvas.width = W;
  if (canvas.height !== H) canvas.height = H;
  ctx.clearRect(0, 0, W, H);

  // el fondo de la foto del periódico
  const fondo = ctx.createLinearGradient(0, 0, 0, H);
  fondo.addColorStop(0, '#f6f7f4');
  fondo.addColorStop(1, '#dfe3dc');
  ctx.fillStyle = fondo;
  ctx.fillRect(0, 0, W, H);

  // la camiseta, un poco más abajo para dejar sitio a la cabeza
  dibujarCamiseta(ctx, W * 0.14, H * 0.34, W * 0.72, H * 0.62, equipo);

  // la cabeza: la foto guardada del entrenador, recortada en círculo
  const cx = W / 2;
  const cy = H * 0.27;
  const r = W * 0.24;
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.closePath();
  ctx.clip();
  ctx.fillStyle = '#2a3d4f';
  ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
  if (foto) {
    // la foto ya viene recortada en círculo; aquí se escala para llenar el hueco
    const lado = Math.min(foto.naturalWidth || foto.width, foto.naturalHeight || foto.height) || 1;
    const escala = (r * 2) / lado;
    const dw = (foto.naturalWidth || foto.width) * escala;
    const dh = (foto.naturalHeight || foto.height) * escala;
    try {
      ctx.drawImage(foto, cx - dw / 2, cy - dh / 2, dw, dh);
    } catch (err) { /* una foto dañada deja la silueta de fondo */ }
  } else {
    ctx.fillStyle = 'rgba(200, 218, 232, 0.9)';
    ctx.beginPath();
    ctx.arc(cx, cy + r * 0.2, r * 0.42, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(cx, cy + r * 1.0, r * 0.7, r * 0.5, 0, Math.PI, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // un aro con el color del club alrededor de la cara
  ctx.beginPath();
  ctx.arc(cx, cy, r + 4, 0, Math.PI * 2);
  ctx.strokeStyle = equipo.colorPrimario;
  ctx.lineWidth = 8;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, cy, r + 9, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(6, 16, 26, 0.35)';
  ctx.lineWidth = 2;
  ctx.stroke();

  // el cuello, por debajo del círculo: así no tapa ni una línea de la cara
  ctx.fillStyle = '#c99a72';
  ctx.beginPath();
  ctx.moveTo(cx - r * 0.32, cy + r * 0.98);
  ctx.lineTo(cx + r * 0.32, cy + r * 0.98);
  ctx.lineTo(cx + r * 0.40, cy + r * 1.20);
  ctx.lineTo(cx - r * 0.40, cy + r * 1.20);
  ctx.closePath();
  ctx.fill();
}
