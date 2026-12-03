// ---------------------------------------------------------------------------
//  LEYENDAS / SALÓN DE LA FAMA
//  Dos cosas que no se pierden nunca, guardadas en dos claves NUEVAS de
//  localStorage (ninguna clave que ya existiera cambia de nombre ni de forma):
//
//  · `salonLeyendas`   — los futbolistas que cuelgan las botas en el Año 8
//                        habiendo ganado al menos un Balón de Oro o una Bota de
//                        Oro. Entran la misma noche en que se retiran, con su
//                        último club y sus trofeos, y se quedan para siempre.
//  · `recordsGoleadores` — el techo de goles de una sola temporada: el de la
//                        Champions, el de todas las ligas juntas (Bota de Oro) y
//                        el de cada una de las 8 ligas. Sólo se sustituye
//                        cuando una campaña lo supera de verdad (más goles).
//
//  Si ya había temporadas guardadas antes de este archivo, los récords se
//  estrenan leyéndolas (una sola vez), así que no empiezan vacíos.
// ---------------------------------------------------------------------------

import { LIGAS, ligaPorId, equipoPorId } from './ligasEquipos.js';
import { pintarBandera, pintarEscudo } from './escudos.js';
import { insigniasDeJugador } from './vitrina.js';
import { leerHistorial } from './historial.js';

export const CLAVE_SALON = 'salonLeyendas';
export const CLAVE_RECORDS = 'recordsGoleadores';

// --------------------------------------------------------------- el guardado
function leerJSON(clave, porDefecto) {
  try {
    const bruto = localStorage.getItem(clave);
    if (!bruto) return porDefecto;
    const dato = JSON.parse(bruto);
    return dato === null || dato === undefined ? porDefecto : dato;
  } catch (err) {
    return porDefecto;                 // guardado roto o prohibido: se empieza limpio
  }
}

function guardarJSON(clave, dato) {
  try { localStorage.setItem(clave, JSON.stringify(dato)); } catch (err) { /* sin sitio */ }
  return dato;
}

function texto(valor) {
  return String(valor === null || valor === undefined ? '' : valor).trim();
}

function entero(valor) {
  const numero = Math.round(Number(valor));
  return Number.isFinite(numero) ? Math.max(0, numero) : 0;
}

// ------------------------------------------------- 1) el Salón de la Fama
export function leerSalon() {
  const bruto = leerJSON(CLAVE_SALON, []);
  return Array.isArray(bruto) ? bruto.filter((fila) => fila && texto(fila.nombre)) : [];
}

// El orden de la pantalla: primero quien suma más trofeos, y a igualdad de
// total, quien tiene más Balones de Oro.
export function salonOrdenado(lista) {
  return (Array.isArray(lista) ? lista.slice() : []).sort((uno, otro) => {
    const totalUno = entero(uno.total) || (entero(uno.balones) + entero(uno.botas));
    const totalOtro = entero(otro.total) || (entero(otro.balones) + entero(otro.botas));
    if (totalOtro !== totalUno) return totalOtro - totalUno;
    if (entero(otro.balones) !== entero(uno.balones)) return entero(otro.balones) - entero(uno.balones);
    return texto(uno.nombre).localeCompare(texto(otro.nombre));
  });
}

// Los que se acaban de retirar y ganaron algún premio individual entran aquí.
// Se llama al cerrar la temporada, con la lista que devuelve la plantilla.
export function archivarLeyendas(retirados, opciones) {
  const ajustes = opciones || {};
  const salon = leerSalon();
  const nuevos = Array.isArray(retirados) ? retirados : [];
  const temporada = texto(ajustes.temporada);
  let entraron = 0;
  nuevos.forEach((quien) => {
    if (!quien) return;
    const balones = entero(quien.balonesDeOro);
    const botas = entero(quien.botasDeOro);
    if (!balones && !botas) return;              // sin premio individual no entra
    const nombre = texto(quien.nombre) || 'Sin nombre';
    const club = texto(quien.club);
    const clubId = texto(quien.clubId);
    const yaEstaba = salon.some((fila) => texto(fila.nombre) === nombre && texto(fila.club) === club);
    if (yaEstaba) return;
    salon.push({
      nombre,
      club,
      clubId,
      liga: texto(quien.liga),
      balones,
      botas,
      total: balones + botas,
      temporada
    });
    entraron += 1;
  });
  if (entraron) guardarJSON(CLAVE_SALON, salon);
  return salon;
}

// ------------------------------------------------- 2) los récords de goles
function marcaVacia() {
  return { nombre: '', club: '', clubId: '', liga: '', goles: 0, temporada: '' };
}

function normalizarMarca(bruto) {
  const marca = marcaVacia();
  if (!bruto || typeof bruto !== 'object') return null;
  marca.nombre = texto(bruto.nombre);
  marca.club = texto(bruto.club);
  marca.clubId = texto(bruto.clubId);
  marca.liga = texto(bruto.liga);
  marca.goles = entero(bruto.goles);
  marca.temporada = texto(bruto.temporada);
  return marca.nombre && marca.goles > 0 ? marca : null;
}

export function leerRecords() {
  const bruto = leerJSON(CLAVE_RECORDS, null);
  const caja = {
    champions: null,
    general: null,
    ligas: {},
    sembrado: false
  };
  if (!bruto || typeof bruto !== 'object') return caja;
  caja.champions = normalizarMarca(bruto.champions);
  caja.general = normalizarMarca(bruto.general);
  const ligas = bruto.ligas && typeof bruto.ligas === 'object' ? bruto.ligas : {};
  Object.keys(ligas).forEach((ligaId) => {
    const marca = normalizarMarca(ligas[ligaId]);
    if (marca) caja.ligas[ligaId] = marca;
  });
  caja.sembrado = bruto.sembrado === true;
  return caja;
}

function guardarRecords(records) {
  guardarJSON(CLAVE_RECORDS, {
    champions: records.champions || null,
    general: records.general || null,
    ligas: records.ligas || {},
    sembrado: records.sembrado === true
  });
  return records;
}

// Sólo se queda la marca nueva si supera DE VERDAD a la vigente (más goles).
function ponerMarca(records, donde, marca) {
  if (!marca) return false;
  const vieja = records[donde];
  if (vieja && vieja.goles >= marca.goles) return false;
  records[donde] = marca;
  return true;
}

function etiquetaDeTemporada(entrada, posicion) {
  const objeto = entrada && typeof entrada === 'object' ? entrada : {};
  let numero = entero(objeto.numero);
  // La foto que llega desde el cierre todavía no lleva el número: se busca en el
  // historial por su sello (una temporada ya guardada siempre lo tiene).
  if (!numero && texto(objeto.sello)) {
    const sello = texto(objeto.sello);
    const guardada = leerHistorial().find((fila) => fila && texto(fila.sello) === sello);
    if (guardada) numero = entero(guardada.numero);
  }
  if (!numero && posicion !== undefined && posicion !== null) numero = entero(posicion) + 1;
  if (numero > 0) return 'Temporada ' + numero;
  return texto(objeto.nombre) || 'Temporada';
}

// Una temporada del historial: el Balón de Oro es el máximo goleador de la
// Champions, la Bota de Oro el de todas las ligas, y cada liga tiene su
// Pichichi. Con eso se comparan los tres grupos de récords.
export function anotarRecordsDeTemporada(entrada, posicion) {
  if (!entrada || typeof entrada !== 'object') return leerRecords();
  const records = leerRecords();
  const temporada = etiquetaDeTemporada(entrada, posicion);

  const balon = entrada.balon || null;
  if (balon && entero(balon.goles) > 0) {
    ponerMarca(records, 'champions', {
      nombre: texto(balon.nombre),
      club: texto(balon.club),
      clubId: texto(balon.clubId),
      liga: texto(balon.liga),
      goles: entero(balon.goles),
      temporada
    });
  }

  const bota = entrada.bota || null;
  if (bota && entero(bota.goles) > 0) {
    ponerMarca(records, 'general', {
      nombre: texto(bota.nombre),
      club: texto(bota.club),
      clubId: texto(bota.clubId),
      liga: texto(bota.liga),
      goles: entero(bota.goles),
      temporada
    });
  }

  const filas = Array.isArray(entrada.ligas) ? entrada.ligas : [];
  filas.forEach((fila) => {
    if (!fila || !fila.pichichi) return;
    const ligaId = texto(fila.ligaId);
    if (!ligaId) return;
    const goles = entero(fila.pichichi.goles);
    if (goles <= 0) return;
    const vieja = records.ligas[ligaId];
    if (vieja && vieja.goles >= goles) return;
    records.ligas[ligaId] = {
      nombre: texto(fila.pichichi.nombre),
      club: texto(fila.pichichi.club),
      clubId: texto(fila.pichichi.clubId),
      liga: texto(fila.liga) || ((ligaPorId(ligaId) || {}).nombre || ''),
      goles,
      temporada
    };
  });

  guardarRecords(records);
  return records;
}

// La primera vez (o si la tabla se quedó vacía) los récords se estrenan con las
// temporadas que ya estuvieran guardadas: nadie empieza de cero.
export function asegurarRecords() {
  const records = leerRecords();
  if (records.sembrado) return records;
  const temporadas = leerHistorial();
  let salida = records;
  temporadas.forEach((entrada, indice) => {
    salida = anotarRecordsDeTemporada(entrada, indice);
  });
  salida.sembrado = true;
  return guardarRecords(salida);
}

// ------------------------------------------------------------------- dibujo
function linea(clase, contenido) {
  const p = document.createElement('p');
  p.className = clase;
  p.textContent = contenido;
  return p;
}

function banderaDe(ligaId, ancho, alto) {
  const lienzo = document.createElement('canvas');
  lienzo.width = ancho;
  lienzo.height = alto;
  lienzo.className = 'leyBandera';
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
  lienzo.className = 'leyEscudo';
  try { pintarEscudo(lienzo, equipo); } catch (err) { return null; }
  return lienzo;
}

// Una fila del Salón: el puesto, el nombre con sus trofeos en miniatura y su
// último club.
function filaDeLeyenda(leyenda, puesto) {
  const fila = document.createElement('div');
  fila.className = 'leyFila';

  const medalla = document.createElement('p');
  medalla.className = 'leyPuesto';
  medalla.textContent = String(puesto);
  fila.appendChild(medalla);

  const textoCaja = document.createElement('div');
  textoCaja.className = 'leyTexto';

  const nombre = document.createElement('p');
  nombre.className = 'leyNombre';
  const nombreTexto = document.createElement('span');
  nombreTexto.textContent = texto(leyenda.nombre);
  nombre.appendChild(nombreTexto);
  const insignias = insigniasDeJugador(
    { balonesDeOro: entero(leyenda.balones), botasDeOro: entero(leyenda.botas) },
    { alto: 18 }
  );
  if (insignias) nombre.appendChild(insignias);
  textoCaja.appendChild(nombre);

  const club = texto(leyenda.club) || 'Sin club';
  textoCaja.appendChild(linea('leyClub', 'Último club: ' + club));
  textoCaja.appendChild(linea('leyRetiro', texto(leyenda.temporada)
    ? 'Entró en el Salón en la ' + texto(leyenda.temporada)
    : 'Colgó las botas al cumplir su 8.ª temporada'));
  fila.appendChild(textoCaja);

  const cuenta = [];
  if (entero(leyenda.balones)) cuenta.push(entero(leyenda.balones) + ' Balón' + (entero(leyenda.balones) === 1 ? '' : 'es') + ' de Oro');
  if (entero(leyenda.botas)) cuenta.push(entero(leyenda.botas) + ' Bota' + (entero(leyenda.botas) === 1 ? '' : 's') + ' de Oro');
  const total = document.createElement('p');
  total.className = 'leyTotal';
  total.textContent = cuenta.join(' · ');
  fila.appendChild(total);

  return fila;
}

// Una tarjeta de récord: escudo, goleador, club y la temporada del hito.
function tarjetaDeRecord(etiqueta, marca, clase) {
  const caja = document.createElement('div');
  caja.className = 'leyRecord' + (clase ? ' ' + clase : '');
  caja.appendChild(linea('leyRecordEtiqueta', etiqueta));
  if (!marca) {
    caja.appendChild(linea('leyRecordNombre leySinDato', 'Aún sin récord'));
    caja.appendChild(linea('leyRecordPie', 'En cuanto se juegue una campaña con goles, el mejor goleador aparece aquí.'));
    return caja;
  }
  const fila = document.createElement('div');
  fila.className = 'leyRecordFila';
  const escudo = escudoDe(marca.clubId, 34, 34);
  if (escudo) fila.appendChild(escudo);
  const textoCaja = document.createElement('div');
  textoCaja.className = 'leyRecordTexto';
  textoCaja.appendChild(linea('leyRecordNombre', texto(marca.nombre) || '—'));
  textoCaja.appendChild(linea('leyRecordClub', texto(marca.club) || 'Sin club'));
  fila.appendChild(textoCaja);
  const goles = document.createElement('p');
  goles.className = 'leyRecordGoles';
  goles.textContent = marca.goles + ' goles';
  fila.appendChild(goles);
  caja.appendChild(fila);
  caja.appendChild(linea('leyRecordPie', texto(marca.temporada) || 'Temporada —'));
  return caja;
}

// Una fila de los 8 récords por liga: bandera, nombre de la liga y su récord.
function filaDeLiga(liga, marca) {
  const fila = document.createElement('div');
  fila.className = 'leyLigaFila';
  fila.appendChild(banderaDe(liga.id, 40, 27));
  const textoCaja = document.createElement('div');
  textoCaja.className = 'leyLigaTexto';
  textoCaja.appendChild(linea('leyLigaNombre', liga.nombre || liga.id));
  if (!marca) {
    textoCaja.appendChild(linea('leyLigaDato leySinDato', 'Aún sin récord en esta liga'));
  } else {
    const quien = texto(marca.nombre) || '—';
    const club = texto(marca.club);
    textoCaja.appendChild(linea('leyLigaQuien', quien + (club ? ' (' + club + ')' : '')));
    textoCaja.appendChild(linea('leyLigaDato', marca.goles + ' goles · ' + (texto(marca.temporada) || 'Temporada —')));
  }
  fila.appendChild(textoCaja);
  return fila;
}

// La pantalla entera. `elementos` son las cajas de index.html.
export function pintarLeyendas(elementos) {
  const refs = elementos || {};
  const salon = salonOrdenado(leerSalon());
  const records = asegurarRecords();

  if (refs.salon) refs.salon.textContent = '';
  if (refs.salonVacio) refs.salonVacio.hidden = salon.length > 0;
  if (refs.salon) refs.salon.hidden = salon.length === 0;
  if (refs.salon && salon.length) {
    salon.forEach((leyenda, indice) => refs.salon.appendChild(filaDeLeyenda(leyenda, indice + 1)));
  }

  if (refs.records) {
    refs.records.textContent = '';
    refs.records.appendChild(tarjetaDeRecord('Récord absoluto · Champions', records.champions, 'leyRecordOro'));
    refs.records.appendChild(tarjetaDeRecord('Récord absoluto · Bota de Oro (todas las ligas)', records.general, 'leyRecordBota'));

    const bloque = document.createElement('div');
    bloque.className = 'leyLigas';
    bloque.appendChild(linea('leyLigasTitulo', 'Récord de goles de cada una de las 8 ligas'));
    LIGAS.forEach((liga) => {
      bloque.appendChild(filaDeLiga(liga, records.ligas[(liga && liga.id) || ''] || null));
    });
    refs.records.appendChild(bloque);
  }

  if (refs.subtitulo) {
    const trofeos = salon.reduce((suma, fila) => suma + (entero(fila.total) || 0), 0);
    const partes = [];
    partes.push(salon.length
      ? (salon.length === 1 ? 'Una leyenda en el Salón' : salon.length + ' leyendas en el Salón')
      : 'El Salón espera a su primer crack');
    if (trofeos) partes.push(trofeos + ' trofeos individuales');
    refs.subtitulo.textContent = partes.join(' · ');
  }

  return { salon, records };
}
