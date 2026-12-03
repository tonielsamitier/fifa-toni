// ---------------------------------------------------------------------------
//  EL HISTORIAL: todas las temporadas jugadas, guardadas para siempre
//  Cada vez que una campaña se cierra (Champions, gala y cierre de temporada),
//  main.js hace la foto de lo que pasó y la deja aquí: un array en localStorage
//  bajo la clave `historialTemporadas`, una entrada por temporada y ordenado de
//  la 1 en adelante. De esa lista come la pantalla HISTORIAL del menú.
//
//  Aquí sólo hay tres cosas: el cajón (leer y guardar), el texto de la final y
//  el dibujo de la pantalla. Nada de esto decide quién gana ni toca el partido:
//  si el navegador no deja guardar, la temporada sigue sin romperse.
// ---------------------------------------------------------------------------

import { LIGAS, equipoPorId, ligaPorId } from './ligasEquipos.js';
import { pintarBandera, pintarEscudo } from './escudos.js';

// El cajón. El nombre es el que se ve en el navegador (F12 › Application ›
// Local Storage), así que es el que se pidió: `historialTemporadas`.
export const CLAVE_HISTORIAL = 'historialTemporadas';
const MAXIMO_TEMPORADAS = 80;      // ochenta campañas caben de sobra

// Las ocho ligas en su orden de siempre, por si una temporada guardada trae
// menos de ocho filas (un guardado antiguo o una liga sin jugar).
function ligasDeLaCasa() {
  return LIGAS.map((liga) => ({
    ligaId: liga.id,
    liga: liga.nombre,
    campeon: null,
    pichichi: null,
    jugada: false
  }));
}

// Lee la lista guardada, de la Temporada 1 a la última. Nunca lanza: si el
// navegador no deja leer, el HISTORIAL enseña el mensaje de "aún no hay nada".
export function leerHistorial() {
  try {
    const bruto = localStorage.getItem(CLAVE_HISTORIAL);
    if (!bruto) return [];
    const datos = JSON.parse(bruto);
    if (!Array.isArray(datos)) return [];
    return datos
      .filter((fila) => fila && typeof fila === 'object')
      .map((fila, i) => Object.assign({}, fila, { numero: Number(fila.numero) || i + 1 }))
      .sort((a, b) => a.numero - b.numero);
  } catch (err) {
    return [];
  }
}

function guardarHistorial(lista) {
  try {
    localStorage.setItem(CLAVE_HISTORIAL, JSON.stringify(lista));
  } catch (err) { /* sin sitio o sin permiso: esta campaña no se recordará */ }
  return lista;
}

// Guarda una temporada recién terminada. El número sale siempre de la lista
// (1, 2, 3…), y una temporada ya apuntada —mismo sello— no se toca: volver a
// pasar por el cierre no duplica el palmarés ni le cambia el número.
export function anotarTemporada(entrada) {
  if (!entrada) return [];
  const sello = String(entrada.sello || '');
  const lista = leerHistorial();
  if (sello && lista.some((fila) => String(fila.sello || '') === sello)) return lista;
  const numero = lista.reduce((mayor, fila) => Math.max(mayor, Number(fila.numero) || 0), 0) + 1;
  const fila = Object.assign({}, entrada, {
    numero,
    nombre: 'Temporada ' + numero,
    fecha: entrada.fecha || new Date().toISOString()
  });
  lista.push(fila);
  lista.sort((a, b) => a.numero - b.numero);
  return guardarHistorial(lista.slice(-MAXIMO_TEMPORADAS));
}

export function nombreDeTemporada(numero) {
  return 'Temporada ' + (Number(numero) || 1);
}

// "2 - 1" o, si la final se decidió desde los once metros, "1 - 1 (4-3 en los
// penaltis)". Se cuenta siempre con el campeón delante.
export function textoDeFinal(final) {
  if (!final) return 'Final no disputada';
  const goles = (final.golesCampeon | 0) + ' - ' + (final.golesSubcampeon | 0);
  if (!final.penaltis) return goles;
  return goles + ' (' + (final.penaltis.campeon | 0) + '-' + (final.penaltis.subcampeon | 0)
    + ' en los penaltis)';
}

function fechaCorta(iso) {
  const fecha = iso ? new Date(iso) : null;
  if (!fecha || isNaN(fecha.getTime())) return '';
  try {
    return fecha.toLocaleDateString('es-ES', { day: 'numeric', month: 'short', year: 'numeric' });
  } catch (err) {
    return fecha.getFullYear() + '';
  }
}

// --------------------------------------------------------------- EL DIBUJO
// Un canvas pequeño con la bandera de la liga o el escudo del club, para que la
// lista se lea de un vistazo. Si el club no existe (un guardado de otra
// versión), el hueco se queda vacío en vez de romper la pantalla.
function banderaDe(ligaId, ancho, alto) {
  const lienzo = document.createElement('canvas');
  lienzo.width = ancho;
  lienzo.height = alto;
  lienzo.className = 'histBandera';
  const liga = ligaPorId(ligaId);
  try { pintarBandera(lienzo, liga ? liga.bandera : ligaId); } catch (err) { /* sin bandera */ }
  return lienzo;
}

function escudoDe(clubId, ancho, alto) {
  const equipo = clubId ? equipoPorId(clubId) : null;
  if (!equipo) return null;
  const lienzo = document.createElement('canvas');
  lienzo.width = ancho;
  lienzo.height = alto;
  lienzo.className = 'histEscudo';
  try { pintarEscudo(lienzo, equipo); } catch (err) { return null; }
  return lienzo;
}

function linea(clase, texto) {
  const p = document.createElement('p');
  p.className = clase;
  p.textContent = texto;
  return p;
}

// Un trofeo con su ganador: la etiqueta, el nombre, el club y los goles.
function fichaDeOro(titulo, ganador, queGoles) {
  const caja = document.createElement('div');
  caja.className = 'histOro' + (queGoles === 'Champions' ? ' histOroBalon' : ' histOroBota');
  caja.appendChild(linea('histOroEtiqueta', titulo));
  if (!ganador) {
    caja.appendChild(linea('histOroNombre', 'Sin adjudicar'));
    return caja;
  }
  const fila = document.createElement('div');
  fila.className = 'histOroFila';
  const escudo = escudoDe(ganador.clubId, 44, 52);
  if (escudo) fila.appendChild(escudo);
  const texto = document.createElement('div');
  texto.className = 'histOroTexto';
  texto.appendChild(linea('histOroNombre', ganador.nombre || 'Sin nombre'));
  texto.appendChild(linea('histOroClub', ganador.club || ''));
  texto.appendChild(linea('histOroGoles', (ganador.goles | 0) + ' goles en ' + queGoles));
  fila.appendChild(texto);
  caja.appendChild(fila);
  return caja;
}

// El bloque de los ocho campeones de liga, cada uno con su Pichichi.
function bloqueDeLigas(temporada) {
  const bloque = document.createElement('section');
  bloque.className = 'histBloque histBloqueLigas';
  bloque.appendChild(linea('histBloqueTitulo', 'Los 8 campeones de Liga y sus Pichichis'));
  const filas = Array.isArray(temporada.ligas) && temporada.ligas.length ? temporada.ligas : ligasDeLaCasa();
  const propio = (temporada.club && temporada.club.id) || '';
  filas.forEach((fila) => {
    const caja = document.createElement('div');
    caja.className = 'histLigaFila';
    caja.appendChild(banderaDe(fila.ligaId, 40, 27));
    const texto = document.createElement('div');
    texto.className = 'histLigaTexto';
    const nombreLiga = fila.liga || (ligaPorId(fila.ligaId) || {}).nombre || 'Liga';
    texto.appendChild(linea('histLigaNombre', nombreLiga));
    if (!fila.campeon) {
      texto.appendChild(linea('histLigaCampeon histLigaVacia', 'Liga sin terminar'));
    } else {
      const campeon = document.createElement('p');
      campeon.className = 'histLigaCampeon';
      campeon.textContent = fila.campeon.nombre || 'Campeón';
      if (propio && fila.campeon.id === propio) campeon.classList.add('histTuyo');
      texto.appendChild(campeon);
    }
    if (fila.pichichi) {
      const pichichi = document.createElement('p');
      pichichi.className = 'histPichichi';
      pichichi.textContent = 'Pichichi: ' + (fila.pichichi.nombre || '—')
        + (fila.pichichi.club ? ' (' + fila.pichichi.club + ')' : '')
        + ' · ' + (fila.pichichi.goles | 0) + ' goles';
      if (propio && fila.pichichi.clubId === propio) pichichi.classList.add('histTuyo');
      texto.appendChild(pichichi);
    } else {
      texto.appendChild(linea('histPichichi histLigaVacia', 'Pichichi: —'));
    }
    caja.appendChild(texto);
    bloque.appendChild(caja);
  });
  return bloque;
}

// El bloque de la Champions: campeón en dorado, subcampeón y marcador exacto.
function bloqueDeChampions(temporada) {
  const final = temporada.champions || {};
  const bloque = document.createElement('section');
  bloque.className = 'histBloque histBloqueChamp';
  bloque.appendChild(linea('histBloqueTitulo', 'Final de la Champions'));
  const propio = (temporada.club && temporada.club.id) || '';
  if (!final.campeon) {
    bloque.appendChild(linea('histCampeon', 'Sin campeón'));
    return bloque;
  }
  const campeon = document.createElement('p');
  campeon.className = 'histCampeon';
  campeon.textContent = 'Campeón · ' + (final.campeon.nombre || '');
  if (propio && final.campeon.id === propio) campeon.classList.add('histTuyo');
  bloque.appendChild(campeon);
  const subcampeon = document.createElement('p');
  subcampeon.className = 'histSubcampeon';
  subcampeon.textContent = 'Subcampeón · ' + ((final.subcampeon && final.subcampeon.nombre) || '—');
  if (propio && final.subcampeon && final.subcampeon.id === propio) subcampeon.classList.add('histTuyo');
  bloque.appendChild(subcampeon);
  bloque.appendChild(linea('histMarcador', 'Final: ' + textoDeFinal(final)));
  return bloque;
}

// Una temporada entera: la cabecera que se pulsa y los tres bloques.
function tarjetaDeTemporada(temporada, abierta) {
  const caja = document.createElement('article');
  caja.className = 'histTemporada';
  caja.id = 'histT' + (temporada.numero || 1);

  const cabeza = document.createElement('button');
  cabeza.type = 'button';
  cabeza.className = 'histCabeza';
  cabeza.setAttribute('aria-expanded', abierta ? 'true' : 'false');
  const num = document.createElement('span');
  num.className = 'histNum';
  num.textContent = nombreDeTemporada(temporada.numero);
  const meta = document.createElement('span');
  meta.className = 'histMeta';
  const club = (temporada.club && temporada.club.nombre) || 'sin club';
  // Quién dirigió esa campaña, junto al club. Las temporadas guardadas antes de
  // este campo no lo traen: en esas la línea se queda como estaba.
  const entrenador = String(temporada.entrenadorNombre || '').trim();
  const fecha = fechaCorta(temporada.fecha);
  meta.textContent = 'Club dirigido: ' + club
    + (entrenador ? ' — Entrenador: ' + entrenador : '')
    + (fecha ? ' · ' + fecha : '');
  const titulos = temporada.titulos || {};
  const copas = [];
  if (titulos.champions) copas.push('Campeón de Europa');
  if (titulos.liga) copas.push('Campeón de Liga');
  if (copas.length) {
    const insignia = document.createElement('span');
    insignia.className = 'histInsignia';
    insignia.textContent = '★ ' + copas.join(' · ');
    meta.appendChild(insignia);
  }
  const flecha = document.createElement('span');
  flecha.className = 'histFlecha';
  flecha.textContent = '▾';
  cabeza.appendChild(num);
  cabeza.appendChild(meta);
  cabeza.appendChild(flecha);

  const cuerpo = document.createElement('div');
  cuerpo.className = 'histCuerpo';
  cuerpo.hidden = !abierta;
  cuerpo.appendChild(bloqueDeChampions(temporada));

  const oro = document.createElement('section');
  oro.className = 'histBloque histBloqueOro';
  oro.appendChild(linea('histBloqueTitulo', 'Balón de Oro y Bota de Oro'));
  oro.appendChild(fichaDeOro('Balón de Oro', temporada.balon, 'Champions'));
  oro.appendChild(fichaDeOro('Bota de Oro', temporada.bota, 'Liga'));
  cuerpo.appendChild(oro);

  cuerpo.appendChild(bloqueDeLigas(temporada));

  cabeza.addEventListener('click', () => {
    const abrir = cuerpo.hidden;
    cuerpo.hidden = !abrir;
    cabeza.setAttribute('aria-expanded', abrir ? 'true' : 'false');
    caja.classList.toggle('histAbierta', abrir);
  });
  if (abierta) caja.classList.add('histAbierta');

  caja.appendChild(cabeza);
  caja.appendChild(cuerpo);
  return caja;
}

// La pantalla completa: o el mensaje de "aún no hay nada", o todas las
// temporadas con su selector rápido arriba.
export function pintarHistorial(elementos) {
  const refs = elementos || {};
  const temporadas = leerHistorial();
  if (refs.lista) refs.lista.textContent = '';
  if (refs.selector) refs.selector.textContent = '';
  const hay = temporadas.length > 0;
  if (refs.vacio) refs.vacio.hidden = hay;
  if (refs.lista) refs.lista.hidden = !hay;
  if (refs.selector) refs.selector.hidden = temporadas.length < 2;
  if (refs.subtitulo) {
    refs.subtitulo.textContent = hay
      ? (temporadas.length === 1
        ? 'Una temporada guardada en este navegador.'
        : temporadas.length + ' temporadas guardadas en este navegador.')
      : 'Todavía no has terminado ninguna temporada.';
  }
  if (!hay) return temporadas;

  // El selector rápido: una ficha por temporada que abre la suya.
  if (refs.selector) {
    temporadas.forEach((temporada) => {
      const ficha = document.createElement('button');
      ficha.type = 'button';
      ficha.className = 'histChip';
      ficha.textContent = 'T' + (temporada.numero || 1);
      ficha.addEventListener('click', () => {
        const destino = document.getElementById('histT' + (temporada.numero || 1));
        if (!destino) return;
        const cabeza = destino.querySelector('.histCabeza');
        const cuerpo = destino.querySelector('.histCuerpo');
        if (cuerpo && cuerpo.hidden && cabeza) cabeza.click();
        if (destino.scrollIntoView) destino.scrollIntoView({ block: 'start', behavior: 'smooth' });
      });
      refs.selector.appendChild(ficha);
    });
  }

  // La última temporada se enseña desplegada; el resto, cerradas.
  const ultima = temporadas[temporadas.length - 1];
  if (refs.lista) {
    temporadas.forEach((temporada) => {
      refs.lista.appendChild(tarjetaDeTemporada(temporada, temporada === ultima));
    });
  }
  return temporadas;
}
