// ---------------------------------------------------------------------------
//  LA GALA DEL BALÓN DE ORO Y LA BOTA DE ORO
//  Al acabar la Champions se celebra la gala: el Balón de Oro es el máximo
//  goleador de la Champions y la Bota de Oro el de todas las ligas. Aquí vive
//  todo lo que no es interfaz: quién gana (a partir de las tablas de goleadores
//  que ya calcula temporada.js), el guardado en localStorage —para que el
//  HISTORIAL pueda contarlo más tarde— y el dibujo en canvas del trofeo, la bota
//  y el fondo de focos con confeti.
//
//  Este módulo no toca ni el DOM ni el resto del juego: recibe datos y pinta en
//  un canvas que le dan. Así la gala no puede romper la temporada.
// ---------------------------------------------------------------------------

// El cajón de los trofeos, en este navegador. Una entrada por temporada.
export const CLAVE_GALARDONES = 'fifaToni.galardones.v1';
const MAXIMO_GALARDONES = 24;

// Lee la lista guardada (la más nueva primero). Nunca lanza: si el navegador no
// deja leer, la gala de esta temporada sigue funcionando sin historial.
export function leerGalardones() {
  try {
    const bruto = localStorage.getItem(CLAVE_GALARDONES);
    if (!bruto) return [];
    const datos = JSON.parse(bruto);
    if (!Array.isArray(datos)) return [];
    return datos.filter((fila) => fila && typeof fila === 'object');
  } catch (err) {
    return [];
  }
}

// Guarda los dos ganadores de una temporada. Si esa temporada ya estaba (mismo
// sello) la sustituye en vez de repetirla, así mirar la gala dos veces no
// duplica el palmarés.
export function anotarGalardones(entrada) {
  if (!entrada) return [];
  const sello = String(entrada.sello || '');
  const lista = leerGalardones().filter((fila) => String(fila.sello || '') !== sello || !sello);
  lista.unshift(entrada);
  const recortada = lista.slice(0, MAXIMO_GALARDONES);
  try {
    localStorage.setItem(CLAVE_GALARDONES, JSON.stringify(recortada));
  } catch (err) { /* sin sitio o sin permiso: el palmarés de esta partida no se recuerda */ }
  return recortada;
}

// ------------------------------------------------------------- QUIÉN GANA
// `champFilas` son los goleadores de la Champions y `ligaFilas` los de todas las
// ligas, tal y como los devuelve tablaGoleadores(). `rondaDeClub` dice hasta qué
// ronda llegó cada club en la Champions (0 octavos, 3 final, 4 campeón): sirve de
// desempate, porque el que marca en un equipo que llega lejos lo hace en más
// partidos. Si sigue el empate manda el nombre, para que la gala sea siempre la
// misma y no cambie al volver a mirarla.
function mejorGoleador(filas, rondaDeClub) {
  const lista = (filas || []).filter((fila) => fila && fila.club);
  if (!lista.length) return null;
  const ronda = (fila) => {
    const valor = rondaDeClub ? Number(rondaDeClub[fila.club.id]) : 0;
    return isFinite(valor) ? valor : 0;
  };
  const orden = lista.slice().sort((a, b) => (b.goles | 0) - (a.goles | 0)
    || ronda(b) - ronda(a)
    || String(a.nombre).localeCompare(String(b.nombre)));
  const primero = orden[0];
  const goles = primero.goles | 0;
  const empatados = orden.filter((fila) => (fila.goles | 0) === goles).length;
  return Object.assign({}, primero, { goles, ronda: ronda(primero), empatados });
}

export function elegirGanadores({ champFilas = [], ligaFilas = [], rondaDeClub = {} } = {}) {
  return {
    balon: mejorGoleador(champFilas, rondaDeClub),
    bota: mejorGoleador(ligaFilas, null)
  };
}

// Lo que se guarda de un ganador: sólo lo que hace falta para contarlo después.
export function fichaDeGanador(ganador) {
  if (!ganador || !ganador.club) return null;
  return {
    nombre: ganador.nombre,
    clubId: ganador.club.id,
    club: ganador.club.nombre,
    liga: ganador.club.liga,
    // El id del futbolista dentro de su club: con él se le suma el trofeo
    // individual a sus propios datos.
    jugadorId: typeof ganador.jugadorId === 'string' ? ganador.jugadorId : '',
    rol: ganador.rol,
    dorsal: ganador.dorsal,
    goles: ganador.goles | 0,
    ronda: ganador.ronda | 0,
    empatados: ganador.empatados | 0
  };
}

// --------------------------------------------------------------- EL DIBUJO
const ORO = {
  luz: '#fffbe3',
  claro: '#ffe89a',
  medio: '#f0c34b',
  oro: '#d9a419',
  oscuro: '#8a6410',
  sombra: '#412c04'
};

// Un dado con semilla fija: el confeti sale siempre igual, así la gala no
// cambia de aspecto entre fotogramas ni entre partidas.
function azarFijo(semilla) {
  let estado = semilla >>> 0 || 1;
  return () => {
    estado = (Math.imul(estado, 1664525) + 1013904223) >>> 0;
    return estado / 4294967296;
  };
}

const CONFELI = new WeakMap();

function confetiDe(canvas, cuantos) {
  const guardado = CONFELI.get(canvas);
  if (guardado && guardado.length === cuantos) return guardado;
  const azar = azarFijo(20260401);
  const lista = [];
  for (let i = 0; i < cuantos; i++) {
    lista.push({
      x: azar(),
      y: azar(),
      caida: 0.03 + azar() * 0.09,
      vaiven: 0.02 + azar() * 0.05,
      fase: azar() * Math.PI * 2,
      giro: azar() * Math.PI,
      vuelta: (azar() - 0.5) * 2.4,
      largo: 0.9 + azar() * 1.7,
      ancho: 0.4 + azar() * 0.8,
      brillo: 0.35 + azar() * 0.65,
      tono: azar() < 0.25 ? 1 : 0
    });
  }
  CONFELI.set(canvas, lista);
  return lista;
}

// El fondo de la gala: oscuro, con focos dorados desde arriba, haces que giran
// despacio y confeti cayendo. Se pinta en un canvas que ocupa toda la tarjeta.
export function pintarFondoGala(canvas, opciones = {}) {
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const W = canvas.width;
  const H = canvas.height;
  const t = opciones.t || 0;

  const fondo = ctx.createLinearGradient(0, 0, 0, H);
  fondo.addColorStop(0, '#1d1404');
  fondo.addColorStop(0.42, '#100b03');
  fondo.addColorStop(1, '#050402');
  ctx.fillStyle = fondo;
  ctx.fillRect(0, 0, W, H);

  // Dos focos abiertos desde arriba, como en un teatro.
  [[0.16, 1], [0.84, -1]].forEach(([x, lado]) => {
    const foco = ctx.createRadialGradient(W * x, -H * 0.12, 0, W * x, -H * 0.12, H * 0.95);
    foco.addColorStop(0, 'rgba(255, 232, 150, 0.5)');
    foco.addColorStop(0.32, 'rgba(255, 202, 92, 0.14)');
    foco.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = foco;
    ctx.fillRect(0, 0, W, H);
    // El haz de luz, que se abre hacia abajo.
    const haz = ctx.createLinearGradient(0, 0, 0, H);
    haz.addColorStop(0, 'rgba(255, 240, 190, 0.30)');
    haz.addColorStop(0.6, 'rgba(255, 215, 120, 0.07)');
    haz.addColorStop(1, 'rgba(255, 200, 90, 0)');
    ctx.fillStyle = haz;
    ctx.beginPath();
    ctx.moveTo(W * x - W * 0.02, -H * 0.02);
    ctx.lineTo(W * x + W * 0.02, -H * 0.02);
    ctx.lineTo(W * x + lado * W * 0.34, H);
    ctx.lineTo(W * x - lado * W * 0.06, H);
    ctx.closePath();
    ctx.fill();
  });

  // Los destellos que giran: dos abanicos de rayos finos desde el centro alto.
  ctx.save();
  ctx.translate(W * 0.5, -H * 0.06);
  for (let i = 0; i < 16; i++) {
    const angulo = (i / 16) * Math.PI * 2 + t * 0.16;
    ctx.save();
    ctx.rotate(angulo);
    const rayo = ctx.createLinearGradient(0, 0, 0, H * 1.15);
    rayo.addColorStop(0, 'rgba(255, 240, 180, 0.20)');
    rayo.addColorStop(1, 'rgba(255, 220, 120, 0)');
    ctx.fillStyle = rayo;
    ctx.beginPath();
    ctx.moveTo(-W * 0.012, 0);
    ctx.lineTo(W * 0.012, 0);
    ctx.lineTo(W * 0.11, H * 1.2);
    ctx.lineTo(-W * 0.11, H * 1.2);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();

  // El confeti dorado, cayendo y girando.
  const trozos = confetiDe(canvas, 90);
  trozos.forEach((p) => {
    const caida = (p.y + t * p.caida) % 1.15;
    const y = (caida - 0.08) * H;
    const x = (p.x + Math.sin(t * p.vaiven * 3 + p.fase) * 0.03) * W;
    const giro = p.giro + t * p.vuelta;
    const ancho = p.ancho * (W / 720) * 6;
    const largo = p.largo * (W / 720) * 6;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(giro);
    ctx.globalAlpha = p.brillo * (0.35 + 0.65 * Math.abs(Math.sin(giro)));
    ctx.fillStyle = p.tono ? '#fff0b8' : '#f2c445';
    ctx.fillRect(-ancho / 2, -largo / 2, ancho, largo);
    ctx.restore();
  });

  // Un velo abajo, para que el texto siempre se lea.
  const velo = ctx.createLinearGradient(0, H * 0.55, 0, H);
  velo.addColorStop(0, 'rgba(4, 3, 1, 0)');
  velo.addColorStop(1, 'rgba(4, 3, 1, 0.82)');
  ctx.fillStyle = velo;
  ctx.fillRect(0, H * 0.55, W, H * 0.45);
}

// Un polígono regular de seis lados: una de las piezas del balón.
function hexagono(ctx, cx, cy, radio, giro) {
  ctx.beginPath();
  for (let k = 0; k < 6; k++) {
    const angulo = (Math.PI / 3) * k - Math.PI / 2 + giro;
    const x = cx + Math.cos(angulo) * radio;
    const y = cy + Math.sin(angulo) * radio;
    if (k === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
}

// EL BALÓN DE ORO: un balón de paneles hexagonales esculpido en oro macizo,
// sobre una base irregular de mineral dorado con su placa grabada. Todo el
// brillo se mueve con `t`, así que el trofeo parece reluciente de verdad.
export function pintarBalonDeOro(canvas, opciones = {}) {
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const W = canvas.width;
  const H = canvas.height;
  const t = opciones.t || 0;
  ctx.clearRect(0, 0, W, H);
  const cx = W / 2;

  // 1) El resplandor que envuelve el trofeo.
  const halo = ctx.createRadialGradient(cx, H * 0.40, W * 0.04, cx, H * 0.40, W * 0.60);
  halo.addColorStop(0, 'rgba(255, 224, 130, 0.40)');
  halo.addColorStop(0.45, 'rgba(226, 164, 40, 0.16)');
  halo.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, W, H);

  // 2) La base: un trozo irregular de mineral dorado (pirita).
  const baseY = H * 0.585;
  const baseAlto = H * 0.20;
  const baseAncho = W * 0.54;
  const forma = [
    [-0.50, 0.12], [-0.42, -0.04], [-0.31, -0.12], [-0.19, -0.07], [-0.07, -0.16],
    [0.06, -0.08], [0.18, -0.15], [0.29, -0.03], [0.41, 0.02], [0.50, 0.15],
    [0.40, 0.30], [0.22, 0.37], [0.05, 0.34], [-0.11, 0.40], [-0.28, 0.33], [-0.43, 0.24]
  ];
  ctx.beginPath();
  forma.forEach(([x, y], i) => {
    const px = cx + x * baseAncho;
    const py = baseY + y * baseAlto;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  });
  ctx.closePath();
  const piedra = ctx.createLinearGradient(cx - baseAncho / 2, baseY - baseAlto, cx + baseAncho / 2, baseY + baseAlto);
  piedra.addColorStop(0, '#ffeeb4');
  piedra.addColorStop(0.28, '#e8b93f');
  piedra.addColorStop(0.62, '#a3760f');
  piedra.addColorStop(1, '#3e2a04');
  ctx.fillStyle = piedra;
  ctx.fill();
  ctx.lineWidth = Math.max(2, W * 0.006);
  ctx.strokeStyle = 'rgba(255, 238, 176, 0.55)';
  ctx.stroke();

  // Las facetas de pirita, que devuelven la luz como espejos pequeños.
  const facetas = [
    [-0.31, -0.02, 0.10], [-0.10, 0.10, 0.08], [0.13, -0.05, 0.09],
    [0.32, 0.14, 0.07], [-0.22, 0.24, 0.06], [0.04, 0.26, 0.06], [0.24, 0.30, 0.05]
  ];
  facetas.forEach(([x, y, r], i) => {
    const px = cx + x * baseAncho;
    const py = baseY + y * baseAlto;
    const radio = r * baseAncho * 0.55;
    const brillo = 0.35 + 0.35 * Math.abs(Math.sin(t * 0.7 + i));
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(Math.PI / 4);
    const cara = ctx.createLinearGradient(-radio, -radio, radio, radio);
    cara.addColorStop(0, 'rgba(255, 250, 214, ' + (0.55 + brillo * 0.4).toFixed(3) + ')');
    cara.addColorStop(1, 'rgba(150, 106, 12, ' + (0.35 + brillo * 0.3).toFixed(3) + ')');
    ctx.fillStyle = cara;
    ctx.fillRect(-radio, -radio, radio * 2, radio * 2);
    ctx.restore();
  });

  // 3) La placa grabada, delante de la base.
  const placaAlto = H * 0.072;
  const placaAncho = W * 0.46;
  const placaY = baseY + baseAlto * 0.46;
  const placa = ctx.createLinearGradient(cx - placaAncho / 2, placaY, cx + placaAncho / 2, placaY + placaAlto);
  placa.addColorStop(0, '#fff3c0');
  placa.addColorStop(0.5, '#e6b83c');
  placa.addColorStop(1, '#8d660c');
  ctx.fillStyle = placa;
  const radio = Math.min(14, placaAlto / 2);
  const px0 = cx - placaAncho / 2;
  const py0 = placaY;
  const px1 = cx + placaAncho / 2;
  const py1 = placaY + placaAlto;
  ctx.beginPath();
  ctx.moveTo(px0 + radio, py0);
  ctx.lineTo(px1 - radio, py0);
  ctx.quadraticCurveTo(px1, py0, px1, py0 + radio);
  ctx.lineTo(px1, py1 - radio);
  ctx.quadraticCurveTo(px1, py1, px1 - radio, py1);
  ctx.lineTo(px0 + radio, py1);
  ctx.quadraticCurveTo(px0, py1, px0, py1 - radio);
  ctx.lineTo(px0, py0 + radio);
  ctx.quadraticCurveTo(px0, py0, px0 + radio, py0);
  ctx.closePath();
  ctx.fill();
  ctx.lineWidth = Math.max(2, W * 0.005);
  ctx.strokeStyle = 'rgba(90, 62, 6, 0.7)';
  ctx.stroke();
  ctx.fillStyle = '#4a3204';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '800 ' + Math.round(placaAlto * 0.44) + 'px system-ui, sans-serif';
  ctx.fillText(opciones.placa || 'BALÓN DE ORO', cx, placaY + placaAlto * 0.42);
  ctx.font = '700 ' + Math.round(placaAlto * 0.3) + 'px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(74, 50, 4, 0.72)';
  ctx.fillText(opciones.lema || 'EL MEJOR GOLEADOR DE EUROPA', cx, placaY + placaAlto * 0.76);

  // 4) El balón de oro macizo.
  const R = W * 0.30;
  const cy = baseY - R * 0.62;
  const esfera = ctx.createRadialGradient(cx - R * 0.34, cy - R * 0.4, R * 0.08, cx, cy, R * 1.04);
  esfera.addColorStop(0, ORO.luz);
  esfera.addColorStop(0.3, ORO.claro);
  esfera.addColorStop(0.62, ORO.medio);
  esfera.addColorStop(0.86, ORO.oscuro);
  esfera.addColorStop(1, ORO.sombra);
  ctx.beginPath();
  ctx.arc(cx, cy, R, 0, Math.PI * 2);
  ctx.fillStyle = esfera;
  ctx.fill();

  // Los paneles hexagonales, recortados a la esfera.
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, R * 0.985, 0, Math.PI * 2);
  ctx.clip();
  const lado = R * 0.285;
  const anchoH = Math.sqrt(3) * lado;
  const altoH = 1.5 * lado;
  const luzX = cx - R * 0.32;
  const luzY = cy - R * 0.38;
  for (let fila = -4; fila <= 4; fila++) {
    const filaY = cy + fila * altoH;
    const desfase = fila % 2 === 0 ? 0 : anchoH / 2;
    for (let col = -4; col <= 4; col++) {
      const px = cx + col * anchoH + desfase;
      const distancia = Math.hypot(px - cx, filaY - cy);
      if (distancia > R * 1.04) continue;
      const cerca = Math.max(0, 1 - Math.hypot(px - luzX, filaY - luzY) / (R * 1.7));
      const borde = 1 - Math.min(1, distancia / R);
      const luz = 34 + 40 * cerca + 14 * borde;
      hexagono(ctx, px, filaY, lado * 0.93, 0);
      ctx.fillStyle = 'hsl(44, 82%, ' + luz.toFixed(1) + '%)';
      ctx.fill();
      ctx.lineWidth = Math.max(1.5, W * 0.0035);
      ctx.strokeStyle = 'rgba(64, 44, 4, 0.55)';
      ctx.stroke();
    }
  }
  // El brillo que recorre la superficie, girando despacio.
  const angulo = t * 0.55;
  const sx = cx + Math.cos(angulo) * R * 0.46;
  const sy = cy + Math.sin(angulo) * R * 0.40;
  const brillo = ctx.createRadialGradient(sx, sy, 0, sx, sy, R * 0.72);
  brillo.addColorStop(0, 'rgba(255, 255, 255, 0.62)');
  brillo.addColorStop(0.45, 'rgba(255, 250, 220, 0.20)');
  brillo.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = brillo;
  ctx.fillRect(cx - R, cy - R, R * 2, R * 2);
  // La sombra del propio balón, abajo a la derecha.
  const sombra = ctx.createRadialGradient(cx + R * 0.45, cy + R * 0.5, R * 0.1, cx + R * 0.45, cy + R * 0.5, R * 0.95);
  sombra.addColorStop(0, 'rgba(52, 34, 2, 0.42)');
  sombra.addColorStop(1, 'rgba(52, 34, 2, 0)');
  ctx.fillStyle = sombra;
  ctx.fillRect(cx - R, cy - R, R * 2, R * 2);
  ctx.restore();

  // 5) El canto del balón recién pulido.
  ctx.beginPath();
  ctx.arc(cx, cy, R, 0, Math.PI * 2);
  ctx.lineWidth = Math.max(2.5, W * 0.008);
  ctx.strokeStyle = 'rgba(255, 244, 198, 0.85)';
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, cy, R * 1.01, Math.PI * 0.15, Math.PI * 0.75);
  ctx.lineWidth = Math.max(2, W * 0.006);
  ctx.strokeStyle = 'rgba(92, 64, 6, 0.5)';
  ctx.stroke();

  // 6) La sombra del balón sobre la base.
  ctx.beginPath();
  ctx.ellipse(cx, baseY + baseAlto * 0.02, R * 0.62, R * 0.13, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(52, 34, 2, 0.45)';
  ctx.fill();

  // 7) Destellos de cuatro puntas, como los de las fotos de trofeos.
  [[cx - R * 0.72, cy - R * 0.66, R * 0.20], [cx + R * 0.74, cy - R * 0.18, R * 0.15],
    [cx + R * 0.1, cy - R * 0.95, R * 0.13]].forEach(([x, y, tam], i) => {
    const pulso = 0.55 + 0.45 * Math.abs(Math.sin(t * 1.3 + i * 1.7));
    ctx.save();
    ctx.translate(x, y);
    ctx.globalAlpha = pulso;
    ctx.fillStyle = '#fffdf0';
    ctx.beginPath();
    ctx.moveTo(0, -tam);
    ctx.lineTo(tam * 0.22, -tam * 0.22);
    ctx.lineTo(tam, 0);
    ctx.lineTo(tam * 0.22, tam * 0.22);
    ctx.lineTo(0, tam);
    ctx.lineTo(-tam * 0.22, tam * 0.22);
    ctx.lineTo(-tam, 0);
    ctx.lineTo(-tam * 0.22, -tam * 0.22);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  });
}

// LA BOTA DE ORO: la bota de fútbol dorada, pequeña, para el recuadro de abajo.
export function pintarBotaDeOro(canvas, opciones = {}) {
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const W = canvas.width;
  const H = canvas.height;
  const t = opciones.t || 0;
  ctx.clearRect(0, 0, W, H);

  const halo = ctx.createRadialGradient(W * 0.5, H * 0.55, W * 0.04, W * 0.5, H * 0.55, W * 0.55);
  halo.addColorStop(0, 'rgba(255, 222, 120, 0.34)');
  halo.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, W, H);

  const bronce = ctx.createLinearGradient(W * 0.2, H * 0.1, W * 0.85, H * 0.9);
  bronce.addColorStop(0, ORO.luz);
  bronce.addColorStop(0.32, ORO.claro);
  bronce.addColorStop(0.66, ORO.medio);
  bronce.addColorStop(1, ORO.sombra);

  // El cuerpo de la bota (vista de lado, apuntando a la derecha).
  ctx.beginPath();
  ctx.moveTo(W * 0.30, H * 0.14);
  ctx.lineTo(W * 0.52, H * 0.12);
  ctx.quadraticCurveTo(W * 0.55, H * 0.30, W * 0.57, H * 0.44);
  ctx.quadraticCurveTo(W * 0.72, H * 0.50, W * 0.86, H * 0.60);
  ctx.quadraticCurveTo(W * 0.95, H * 0.66, W * 0.90, H * 0.74);
  ctx.lineTo(W * 0.34, H * 0.76);
  ctx.quadraticCurveTo(W * 0.22, H * 0.74, W * 0.22, H * 0.60);
  ctx.lineTo(W * 0.24, H * 0.20);
  ctx.quadraticCurveTo(W * 0.25, H * 0.13, W * 0.30, H * 0.14);
  ctx.closePath();
  ctx.fillStyle = bronce;
  ctx.fill();
  ctx.lineWidth = Math.max(2, W * 0.008);
  ctx.strokeStyle = 'rgba(255, 245, 200, 0.8)';
  ctx.stroke();

  // La suela.
  ctx.beginPath();
  ctx.moveTo(W * 0.20, H * 0.74);
  ctx.lineTo(W * 0.91, H * 0.72);
  ctx.quadraticCurveTo(W * 0.94, H * 0.80, W * 0.86, H * 0.83);
  ctx.lineTo(W * 0.26, H * 0.85);
  ctx.quadraticCurveTo(W * 0.18, H * 0.83, W * 0.20, H * 0.74);
  ctx.closePath();
  const suela = ctx.createLinearGradient(0, H * 0.72, 0, H * 0.86);
  suela.addColorStop(0, '#f4cf62');
  suela.addColorStop(1, '#6a4a08');
  ctx.fillStyle = suela;
  ctx.fill();

  // Los tacos.
  [0.30, 0.48, 0.66, 0.82].forEach((x) => {
    ctx.beginPath();
    ctx.moveTo(W * x - W * 0.012, H * 0.84);
    ctx.lineTo(W * x + W * 0.012, H * 0.84);
    ctx.lineTo(W * x + W * 0.006, H * 0.92);
    ctx.lineTo(W * x - W * 0.006, H * 0.92);
    ctx.closePath();
    ctx.fillStyle = '#8a6410';
    ctx.fill();
  });

  // Los cordones.
  ctx.strokeStyle = 'rgba(74, 50, 4, 0.65)';
  ctx.lineWidth = Math.max(1.6, W * 0.006);
  for (let i = 0; i < 3; i++) {
    const y = H * (0.26 + i * 0.10);
    ctx.beginPath();
    ctx.moveTo(W * 0.31, y);
    ctx.lineTo(W * 0.48, y + H * 0.03);
    ctx.stroke();
  }

  // Las costuras del empeine.
  ctx.beginPath();
  ctx.moveTo(W * 0.56, H * 0.46);
  ctx.quadraticCurveTo(W * 0.66, H * 0.58, W * 0.80, H * 0.64);
  ctx.strokeStyle = 'rgba(74, 50, 4, 0.45)';
  ctx.stroke();

  // El brillo que pasa por encima, de izquierda a derecha y vuelta.
  const recorrido = (Math.sin(t * 0.9) + 1) / 2;
  const x = W * (0.18 + recorrido * 0.66);
  const barrido = ctx.createLinearGradient(x - W * 0.12, 0, x + W * 0.12, 0);
  barrido.addColorStop(0, 'rgba(255, 255, 255, 0)');
  barrido.addColorStop(0.5, 'rgba(255, 255, 255, 0.55)');
  barrido.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(W * 0.30, H * 0.14);
  ctx.lineTo(W * 0.52, H * 0.12);
  ctx.quadraticCurveTo(W * 0.55, H * 0.30, W * 0.57, H * 0.44);
  ctx.quadraticCurveTo(W * 0.72, H * 0.50, W * 0.86, H * 0.60);
  ctx.quadraticCurveTo(W * 0.95, H * 0.66, W * 0.90, H * 0.74);
  ctx.lineTo(W * 0.34, H * 0.76);
  ctx.quadraticCurveTo(W * 0.22, H * 0.74, W * 0.22, H * 0.60);
  ctx.lineTo(W * 0.24, H * 0.20);
  ctx.quadraticCurveTo(W * 0.25, H * 0.13, W * 0.30, H * 0.14);
  ctx.closePath();
  ctx.clip();
  ctx.fillStyle = barrido;
  ctx.fillRect(0, 0, W, H);
  ctx.restore();
}
