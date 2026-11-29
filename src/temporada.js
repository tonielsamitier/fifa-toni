// ---------------------------------------------------------------------------
//  La temporada de liga: calendario, resultados, clasificaciones, plantilla y
//  campeones. Todo sale de los 64 clubes de ligasEquipos.js y de los partidos
//  ya jugados, así que las cuatro pantallas de la temporada nunca pueden
//  contradecirse entre ellas.
//
//  Este módulo no toca el DOM, ni el canvas, ni el audio: son datos y cuentas.
//  Lo único que guarda es la temporada en localStorage (cargarTemporada /
//  guardarTemporada), para que el progreso siga ahí al cerrar el juego.
// ---------------------------------------------------------------------------

import { LIGAS, equiposDeLiga, equipoPorId, ligaPorId, jugadoresDe, mediaDe } from './ligasEquipos.js';
import { plantillaDeClub, potencialDeClub, selloDeTemporada } from './plantillas.js';

export const CLAVE_TEMPORADA = 'fifaToni.temporada.v1';
export const JORNADAS = 7;              // 8 clubes: una vuelta, todos contra todos
export const PARTIDOS_JORNADA = 4;      // los 4 partidos de una jornada de 8 clubes

// --------------------------------------------------------------- las formas
// Las mismas coordenadas que usa el motor del partido: x va de 0 (portería
// propia) a 1 (portería contraria) y y de 0 a 1 a lo ancho. Los tres dibujos
// llevan los mismos papeles, sólo cambia dónde se colocan.
export const FORMAS = [
  {
    id: 'equilibrada',
    nombre: '1-2-2-2',
    etiqueta: 'Equilibrada',
    slots: [
      { role: 'GK', x: 0.035, y: 0.50 },
      { role: 'DEF', x: 0.235, y: 0.30 },
      { role: 'DEF', x: 0.235, y: 0.70 },
      { role: 'MID', x: 0.455, y: 0.36 },
      { role: 'MID', x: 0.455, y: 0.64 },
      { role: 'FWD', x: 0.680, y: 0.38 },
      { role: 'FWD', x: 0.680, y: 0.62 }
    ]
  },
  {
    id: 'defensiva',
    nombre: '1-2-2-2',
    etiqueta: 'Defensiva',
    slots: [
      { role: 'GK', x: 0.035, y: 0.50 },
      { role: 'DEF', x: 0.225, y: 0.30 },
      { role: 'DEF', x: 0.225, y: 0.70 },
      { role: 'MID', x: 0.435, y: 0.34 },
      { role: 'MID', x: 0.435, y: 0.66 },
      { role: 'FWD', x: 0.640, y: 0.38 },
      { role: 'FWD', x: 0.640, y: 0.62 }
    ]
  },
  {
    id: 'ofensiva',
    nombre: '1-2-2-2',
    etiqueta: 'Ofensiva',
    slots: [
      { role: 'GK', x: 0.035, y: 0.50 },
      { role: 'DEF', x: 0.255, y: 0.32 },
      { role: 'DEF', x: 0.255, y: 0.68 },
      { role: 'MID', x: 0.485, y: 0.34 },
      { role: 'MID', x: 0.485, y: 0.66 },
      { role: 'FWD', x: 0.705, y: 0.36 },
      { role: 'FWD', x: 0.705, y: 0.64 }
    ]
  }
];

export function formaDe(id) {
  return FORMAS.find((f) => f.id === id) || FORMAS[0];
}

// --------------------------------------------------------------- la plantilla
// Once jugadores por club (los siete que juegan y cuatro en el banquillo). El
// nombre sale de la lista de abajo, elegido de forma fija a partir del id del
// club: el mismo club tiene siempre la misma plantilla, sin guardar nada.
// Los nombres ya no se inventan aquí: cada club trae sus siete futbolistas de
// verdad (nombre, puesto y nivel) desde ligasEquipos.js, que es la única lista
// de nombres del juego. El dorsal se reparte por el orden de esa lista, que
// siempre viene 1 portero, 2 defensas, 2 medios y 2 delanteros.
const DORSALES_SIETE = [1, 4, 5, 8, 6, 9, 11];

// 2 porteros, 3 defensas, 3 medios y 3 delanteros: con eso se puede jugar
// cualquiera de las tres formas.
const ROLES_PLANTILLA = ['GK', 'GK', 'DEF', 'DEF', 'DEF', 'MID', 'MID', 'MID', 'FWD', 'FWD', 'FWD'];
const DORSALES = { GK: [1, 13], DEF: [2, 3, 4], MID: [6, 8, 10], FWD: [7, 9, 11] };

// Un número fijo a partir de un texto: así "Mónaco" da siempre lo mismo.
function semilla(texto) {
  let h = 2166136261;
  for (let i = 0; i < texto.length; i++) {
    h ^= texto.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

// Baraja una copia de la lista con un generador propio: determinista.
function barajar(lista, s) {
  const copia = lista.slice();
  let estado = s >>> 0 || 1;
  for (let i = copia.length - 1; i > 0; i--) {
    estado = (Math.imul(estado, 1664525) + 1013904223) >>> 0;
    const j = estado % (i + 1);
    const cambio = copia[i];
    copia[i] = copia[j];
    copia[j] = cambio;
  }
  return copia;
}

export function crearPlantilla(clubId) {
  // Los jugadores salen del guardado del club: los siete de siempre, sus cuatro
  // reservas y los canteranos que haya. Y la alineación guardada manda, siempre
  // que los siete encajen en los huecos de la forma.
  const club = plantillaDeClub(clubId);
  const jugadores = club.jugadores.map((j, i) => ({
    id: j.id,
    nombre: j.nombre,
    rol: j.rol,
    dorsal: j.dorsal || DORSALES_SIETE[i] || i + 1,
    nivel: j.nivel,
    canterano: j.canterano === true,
    joya: j.joya === true,
    temporadasJugadas: j.temporadasJugadas || 1,
    balonesDeOro: Math.max(0, Math.round(Number(j.balonesDeOro) || 0)),
    botasDeOro: Math.max(0, Math.round(Number(j.botasDeOro) || 0))
  }));

  const plantilla = { forma: 'equilibrada', jugadores, titulares: club.titulares.slice() };
  const huecos = formaDe(plantilla.forma).slots;
  const encaja = plantilla.titulares.length === huecos.length
    && plantilla.titulares.every((id, i) => {
      const jugador = jugadores.find((j) => j.id === id);
      return jugador && jugador.rol === huecos[i].role;
    });
  return encaja ? plantilla : ajustarTitulares(plantilla);
}

// La plantilla de una partida ya guardada: se vuelve a leer del registro de
// futbolistas (así una temporada vieja aparece con los nombres de verdad) pero
// se respeta la forma y los titulares que había elegido el míster.
function plantillaGuardada(guardada, clubId) {
  const fresca = crearPlantilla(clubId);
  if (!guardada) return fresca;
  fresca.forma = formaDe(guardada.forma).id;
  if (Array.isArray(guardada.titulares)) fresca.titulares = guardada.titulares.slice();
  return ajustarTitulares(fresca);
}

// Los siete que juegan, en el orden de los huecos de la forma elegida.
export function titularesDe(plantilla) {
  const forma = formaDe(plantilla.forma);
  return (plantilla.titulares || []).map((id, i) => {
    const jugador = plantilla.jugadores.find((j) => j.id === id);
    const slot = forma.slots[i] || forma.slots[0];
    return jugador ? { ...jugador, slot } : { id: null, nombre: '—', rol: slot.role, dorsal: 0, slot };
  });
}

// Rellena los siete huecos respetando la forma: primero intenta dejar donde
// estaban los que ya jugaban, y después tira del banquillo del mismo papel.
export function ajustarTitulares(plantilla) {
  const forma = formaDe(plantilla.forma);
  const antes = (plantilla.titulares || []).slice();
  const puestos = new Set();
  plantilla.titulares = forma.slots.map((slot, i) => {
    const previo = plantilla.jugadores.find((j) => j.id === antes[i]);
    if (previo && previo.rol === slot.role && !puestos.has(previo.id)) {
      puestos.add(previo.id);
      return previo.id;
    }
    const libre = plantilla.jugadores.find((j) => j.rol === slot.role && !puestos.has(j.id) && !antes.includes(j.id))
      || plantilla.jugadores.find((j) => j.rol === slot.role && !puestos.has(j.id));
    if (libre) {
      puestos.add(libre.id);
      return libre.id;
    }
    // Si la forma pide tres de un puesto y la plantilla real sólo trae dos
    // (las plantillas son 1-2-2-2), juega ahí el mejor que quede libre.
    const suelto = plantilla.jugadores
      .filter((j) => !puestos.has(j.id))
      .sort((a, b) => (b.nivel || 75) - (a.nivel || 75))[0];
    if (suelto) {
      puestos.add(suelto.id);
      return suelto.id;
    }
    return previo ? previo.id : null;
  });
  return plantilla;
}

// Cambiar la forma: los mismos nombres, colocados de otra manera.
export function cambiarForma(plantilla, formaId) {
  plantilla.forma = formaDe(formaId).id;
  return ajustarTitulares(plantilla);
}

// Meter a un jugador del banquillo en ese hueco. Si el que entra ya estaba en
// otro hueco, los dos se intercambian.
export function cambiarTitular(plantilla, hueco, jugadorId) {
  const forma = formaDe(plantilla.forma);
  const slot = forma.slots[hueco];
  const jugador = plantilla.jugadores.find((j) => j.id === jugadorId);
  if (!slot || !jugador || jugador.rol !== slot.role) return plantilla;
  const antes = plantilla.titulares[hueco];
  const estaba = plantilla.titulares.indexOf(jugadorId);
  plantilla.titulares[hueco] = jugadorId;
  if (estaba !== -1 && estaba !== hueco) plantilla.titulares[estaba] = antes;
  return plantilla;
}

// Los que se quedan fuera del once, agrupados por papel: es la lista del
// banquillo en la pantalla de la plantilla.
export function banquilloDe(plantilla) {
  const dentro = new Set(plantilla.titulares || []);
  return plantilla.jugadores.filter((j) => !dentro.has(j.id));
}

// Poner la plantilla de la temporada al día con el guardado del club: entran
// los canteranos nuevos, se corrigen los nombres que se hayan cambiado y la
// alineación que manda es la del guardado. Así un canterano sacado en FICHAJES
// aparece en la TEMPORADA (y al revés) sin cerrar el juego.
export function sincronizarPlantilla(plantilla, clubId) {
  if (!plantilla || !Array.isArray(plantilla.jugadores)) return plantilla;
  const club = plantillaDeClub(clubId);
  const tenidos = new Map(plantilla.jugadores.map((j) => [j.id, j]));
  const delClub = new Set(club.jugadores.map((j) => j.id));

  // El guardado del club manda: el que se vendió o se despidió sale de la
  // temporada (y de los partidos) en cuanto se vuelve a mirar la plantilla.
  plantilla.jugadores = plantilla.jugadores.filter((j) => delClub.has(j.id));

  club.jugadores.forEach((j) => {
    const dentro = tenidos.get(j.id);
    if (dentro) {
      dentro.nombre = j.nombre;
      dentro.rol = j.rol;
      dentro.nivel = j.nivel;
      dentro.dorsal = j.dorsal || dentro.dorsal;
      dentro.canterano = j.canterano === true;
      dentro.joya = j.joya === true;
      dentro.temporadasJugadas = j.temporadasJugadas || 1;
      dentro.balonesDeOro = Math.max(0, Math.round(Number(j.balonesDeOro) || 0));
      dentro.botasDeOro = Math.max(0, Math.round(Number(j.botasDeOro) || 0));
      return;
    }
    plantilla.jugadores.push({
      id: j.id, nombre: j.nombre, rol: j.rol, dorsal: j.dorsal, nivel: j.nivel,
      canterano: j.canterano === true, joya: j.joya === true,
      temporadasJugadas: j.temporadasJugadas || 1,
      balonesDeOro: Math.max(0, Math.round(Number(j.balonesDeOro) || 0)),
      botasDeOro: Math.max(0, Math.round(Number(j.botasDeOro) || 0))
    });
  });

  // Los siete del guardado si siguen ahí y encajan en los huecos de la forma;
  // si no (un fichaje nuevo que no llena el hueco de su puesto), la forma los
  // reparte otra vez.
  const huecos = formaDe(plantilla.forma).slots;
  const conocidos = new Set(plantilla.jugadores.map((j) => j.id));
  const once = club.titulares.filter((id) => conocidos.has(id));
  const encaja = once.length === huecos.length && once.every((id, i) => {
    const jugador = plantilla.jugadores.find((j) => j.id === id);
    return jugador && jugador.rol === huecos[i].role;
  });
  if (encaja) plantilla.titulares = once.slice();
  else ajustarTitulares(plantilla);
  return plantilla;
}

// ------------------------------------------------------------ los goleadores
// Cada gol de cada partido (jugado o simulado) se apunta a un jugador concreto
// de la plantilla de su club. La plantilla de un club se calcula siempre igual,
// así que basta con guardar "club|jugador" y el número de goles.
const PLANTILLAS = new Map();

// Tras un fichaje o un despido las plantillas guardadas en memoria ya no valen:
// se tiran para que el siguiente gol se apunte al jugador que toca.
export function olvidarPlantillas() {
  PLANTILLAS.clear();
}

export function plantillaDe(clubId) {
  const clave = String(clubId);
  if (!PLANTILLAS.has(clave)) PLANTILLAS.set(clave, crearPlantilla(clubId));
  return PLANTILLAS.get(clave);
}

// Quién marca: los delanteros mucho, los medios bastante, los defensas poco y
// el portero casi nunca; y los siete titulares más que los del banquillo.
function elegirPorPeso(lista, pesos, azar) {
  const total = pesos.reduce((a, b) => a + b, 0);
  if (!(total > 0)) return lista[lista.length - 1];
  let r = azar() * total;
  for (let i = 0; i < lista.length; i++) {
    r -= pesos[i];
    if (r <= 0) return lista[i];
  }
  return lista[lista.length - 1];
}

// Ocho de cada diez goles de un partido simulado son de un delantero o de un
// medio de 90 o 100 (Mbappé, Haaland, Lamine Yamal, Kane, Salah, Lautaro...),
// para que los cracks peleen de verdad la Bota de Oro y el Balón de Oro. El
// otro par de goles se reparte entre los demás, defensas y porteros incluidos.
const GOLES_DE_CRACK = 0.80;

function elegirAnotador(plantilla, azar) {
  const titulares = new Set(plantilla.titulares || []);
  const jugadores = plantilla.jugadores || [];
  if (!jugadores.length) return null;
  const pesoRol = (j) => (j.rol === 'FWD' ? 7 : j.rol === 'MID' ? 4 : j.rol === 'DEF' ? 1.2 : 0.15);
  // Un jugador de nivel 90 o 100 marca bastante más que uno de 50.
  const pesoNivel = (j) => 0.55 + ((j.nivel || 75) / 100) * 0.9;
  const peso = (j) => pesoRol(j) * pesoNivel(j) * (titulares.has(j.id) ? 2 : 1);
  const cracks = jugadores.filter((j) => (j.nivel || 0) >= 90 && (j.rol === 'FWD' || j.rol === 'MID'));
  if (cracks.length && azar() < GOLES_DE_CRACK) return elegirPorPeso(cracks, cracks.map(peso), azar);
  const resto = jugadores.filter((j) => !cracks.includes(j));
  if (resto.length) return elegirPorPeso(resto, resto.map(peso), azar);
  return elegirPorPeso(jugadores, jugadores.map(peso), azar);
}

// Suma a un mapa { 'club|jugador': goles } los goles de un club en un partido.
export function anotarGoles(mapa, clubId, goles, azar = Math.random, plantilla = null) {
  if (!mapa || !clubId) return mapa;
  const cuantos = Math.max(0, goles | 0);
  if (!cuantos) return mapa;
  const once = plantilla && Array.isArray(plantilla.jugadores) ? plantilla : plantillaDe(clubId);
  for (let i = 0; i < cuantos; i++) {
    const jugador = elegirAnotador(once, azar);
    if (!jugador) continue;
    const clave = String(clubId) + '|' + jugador.id;
    mapa[clave] = (mapa[clave] | 0) + 1;
  }
  return mapa;
}

// Suma los goles que marcaron unos jugadores concretos, por su id: es lo que
// usa un partido jugado de verdad, en el que se sabe quién la metió. Si de
// algún gol no se sabe el autor (un rechace, un gol en propia) se reparte con
// el dado de siempre, para que el total de goles cuadre igualmente.
export function anotarGolesExactos(mapa, clubId, ids, azar = Math.random, cuantos = 0, plantilla = null) {
  if (!mapa || !clubId) return mapa;
  const once = plantilla && Array.isArray(plantilla.jugadores) ? plantilla : plantillaDe(clubId);
  const porId = new Map(once.jugadores.map((j) => [String(j.id), j]));
  let puestos = 0;
  for (const id of Array.isArray(ids) ? ids : []) {
    const jugador = porId.get(String(id));
    if (!jugador) continue;            // ya no está en la plantilla: no se apunta
    const clave = String(clubId) + '|' + jugador.id;
    mapa[clave] = (mapa[clave] | 0) + 1;
    puestos += 1;
  }
  if (puestos < Math.max(0, cuantos | 0)) {
    anotarGoles(mapa, clubId, Math.max(0, cuantos | 0) - puestos, azar, once);
  }
  return mapa;
}

// La tabla de goleadores ya ordenada: posición, nombre, dorsal, club y goles.
// `ligaId` la limita a una liga y `clubes` a un grupo de clubes.
export function tablaGoleadores(mapa, opciones = {}) {
  const ligaId = opciones.ligaId || null;
  const clubes = opciones.clubes || null;
  const maximo = opciones.maximo || 25;
  const filas = [];
  Object.keys(mapa || {}).forEach((clave) => {
    const partes = clave.split('|');
    const equipo = equipoPorId(partes[0]);
    if (!equipo) return;
    if (ligaId && equipo.liga !== ligaId) return;
    if (clubes && !clubes.has(equipo.id)) return;
    const jugador = plantillaDe(equipo.id).jugadores.find((j) => j.id === partes[1]);
    if (!jugador) return;
    filas.push({
      jugadorId: jugador.id,
      nombre: jugador.nombre,
      dorsal: jugador.dorsal,
      rol: jugador.rol,
      goles: mapa[clave] | 0,
      club: equipo
    });
  });
  filas.sort((a, b) => b.goles - a.goles || a.nombre.localeCompare(b.nombre));
  return filas.slice(0, maximo);
}

// Un dado con semilla fija: el mismo gol reparte siempre el mismo goleador, así
// que la tabla se puede volver a calcular entera y sale idéntica.
function azarFijo(clave) {
  let estado = semilla(String(clave)) >>> 0 || 1;
  return () => {
    estado = (Math.imul(estado, 1664525) + 1013904223) >>> 0;
    return estado / 4294967296;
  };
}

// La tabla de goleadores de las 8 ligas, recalculada desde los marcadores: cada
// gol de cada jornada suma exactamente una vez al jugador que lo marcó. Los
// partidos simulados reparten sus goles con el dado de siempre; el partido que
// se juega de verdad trae en el marcador, como tercer dato, los ids de quienes
// marcaron, y entonces se apunta a esos y no a suertes.
export function goleadoresDeLiga(temporada) {
  const mapa = {};
  if (!temporada || !temporada.resultados) return mapa;
  LIGAS.forEach((liga) => {
    const calendario = calendarioDe(liga.id);
    const guardados = temporada.resultados[liga.id] || [];
    for (let j = 0; j < calendario.length; j++) {
      const jornada = guardados[j];
      if (!jornada) continue;
      calendario[j].forEach((partido, i) => {
        const marcador = jornada[i];
        if (!marcador) return;
        const gl = Math.max(0, marcador[0] | 0);
        const gv = Math.max(0, marcador[1] | 0);
        const clave = liga.id + '|' + (j + 1) + '|' + i;
        const quien = marcador[2] && typeof marcador[2] === 'object' ? marcador[2] : null;
        if (quien && Array.isArray(quien.local)) {
          anotarGolesExactos(mapa, partido.local, quien.local, azarFijo(clave + '|L'), gl);
          anotarGolesExactos(mapa, partido.visitante, quien.visitante, azarFijo(clave + '|V'), gv);
        } else {
          anotarGoles(mapa, partido.local, gl, azarFijo(clave + '|L'));
          anotarGoles(mapa, partido.visitante, gv, azarFijo(clave + '|V'));
        }
      });
    }
  });
  return mapa;
}

// --------------------------------------------------------------- el calendario
// Todos contra todos en una vuelta: 8 clubes dan 7 jornadas de 4 partidos. Se
// calcula (no se guarda), así que un cambio en la lista de clubes no rompe una
// temporada vieja: se vuelve a emparejar con los 8 clubes de ahora.
export function calendarioDe(ligaId) {
  const ids = equiposDeLiga(ligaId).map((e) => e.id);
  const n = ids.length;
  if (n < 2) return [];
  const jornadas = [];
  const fijo = ids[0];
  let vuelta = ids.slice(1);

  for (let r = 0; r < n - 1; r++) {
    const lista = [fijo, ...vuelta];
    const jornada = [];
    for (let i = 0; i < n / 2; i++) {
      const a = lista[i];
      const b = lista[n - 1 - i];
      const enCasa = r % 2 === 0 ? i % 2 === 0 : i % 2 === 1;
      jornada.push(enCasa ? { local: a, visitante: b } : { local: b, visitante: a });
    }
    jornadas.push(jornada);
    vuelta = [vuelta[vuelta.length - 1], ...vuelta.slice(0, vuelta.length - 1)];
  }
  return jornadas;
}

// El partido de un club en una jornada (o null).
export function partidoDe(ligaId, jornada, clubId) {
  const calendario = calendarioDe(ligaId);
  const fila = calendario[jornada - 1];
  if (!fila) return null;
  return fila.find((p) => p.local === clubId || p.visitante === clubId) || null;
}

// El rival del club en esa jornada (o null).
export function rivalDe(ligaId, jornada, clubId) {
  const partido = partidoDe(ligaId, jornada, clubId);
  if (!partido) return null;
  return partido.local === clubId ? partido.visitante : partido.local;
}

// --------------------------------------------------------------- la tabla
// PJ, G, E, P, GF, GC, DG y PTS, con 3 puntos por victoria y 1 por empate. El
// orden es puntos, diferencia de goles y goles a favor.
export function tablaDe(ligaId, resultados) {
  const filas = equiposDeLiga(ligaId).map((e) => ({
    id: e.id, nombre: e.nombre, liga: e.liga,
    pj: 0, g: 0, e: 0, p: 0, gf: 0, gc: 0, dg: 0, pts: 0
  }));
  const porId = new Map(filas.map((f) => [f.id, f]));
  const calendario = calendarioDe(ligaId);
  const guardados = (resultados && resultados[ligaId]) || [];

  guardados.forEach((jornada, j) => {
    if (!jornada || !calendario[j]) return;
    calendario[j].forEach((partido, i) => {
      const marcador = jornada[i];
      if (!marcador) return;
      const local = porId.get(partido.local);
      const visitante = porId.get(partido.visitante);
      if (!local || !visitante) return;
      const gl = Math.max(0, marcador[0] | 0);
      const gv = Math.max(0, marcador[1] | 0);
      local.pj += 1; visitante.pj += 1;
      local.gf += gl; local.gc += gv;
      visitante.gf += gv; visitante.gc += gl;
      if (gl > gv) { local.g += 1; visitante.p += 1; local.pts += 3; }
      else if (gl < gv) { visitante.g += 1; local.p += 1; visitante.pts += 3; }
      else { local.e += 1; visitante.e += 1; local.pts += 1; visitante.pts += 1; }
    });
  });

  filas.forEach((f) => { f.dg = f.gf - f.gc; });
  filas.sort((a, b) => b.pts - a.pts || b.dg - a.dg || b.gf - a.gf || a.nombre.localeCompare(b.nombre));
  return filas;
}

export function tablaDeLocal(tabla, clubId) {
  return tabla.find((f) => f.id === clubId) || null;
}

// ------------------------------------------------------- el Potencial Total
// El Potencial Total de un equipo es la suma de la media de sus siete titulares
// (50, 75, 90 o 100 cada uno): va de 350 (siete de 50) a 700 (siete estrellas).
// Es el número que se enseña en la Plantilla, en el Próximo Partido y en
// Fichajes, y el que decide la dificultad del partido y los resultados
// simulados de las otras ligas y de la Champions.
export function potencialDeJugadores(jugadores) {
  const lista = Array.isArray(jugadores) ? jugadores : [];
  if (!lista.length) return 0;
  return lista.reduce((suma, j) => suma + (Number(j && j.nivel) || 75), 0);
}

// Los siete que van a jugar (la alineación elegida; si no hay, los siete de la
// plantilla).
export function potencialDePlantilla(plantilla) {
  if (!plantilla) return 0;
  const once = Array.isArray(plantilla.titulares) && plantilla.titulares.length
    ? titularesDe(plantilla)
    : (Array.isArray(plantilla.jugadores) ? plantilla.jugadores : []);
  return potencialDeJugadores(once);
}

// El Potencial de un club con su plantilla de serie: el que se enseña en
// Fichajes y el que entra en los partidos simulados.
export function potencialClub(clubId) {
  if (!clubId) return 0;
  // Los SIETE TITULARES de verdad: la alineación guardada (o la de serie) y sus
  // fichajes. Antes se sumaba la lista del club sin mirar quién juega, y por eso
  // la comparación de Potenciales salía mal en cuanto el míster cambiaba un
  // titular o fichaba.
  let siete = 0;
  try {
    siete = potencialDeClub(clubId);
  } catch (err) {
    siete = 0;
  }
  if (siete > 0) return siete;
  return potencialDeJugadores(jugadoresDe(clubId).slice(0, 7));
}

// --------------------------------------------------------------- la fuerza
// El motor del partido no guarda un nivel por club: la fuerza sale de la media
// de nivel de los siete futbolistas de verdad del equipo (50 normal, 75 bueno,
// 90 muy bueno, 100 estrella). Es lo que hace que los clubes con estrellas
// ganen más partidos simulados.
export function fuerzaDe(equipo) {
  if (!equipo) return 0.8;
  const media = Math.max(50, Math.min(100, mediaDe(equipo.id)));
  return 0.76 + ((media - 50) / 50) * 0.34;
}

// Un número al azar con forma de Poisson, que es como se reparten los goles en
// un partido de verdad: casi siempre 0, 1 o 2, y de vez en cuando 4 o 5.
function poisson(media, azar) {
  const limite = Math.exp(-Math.max(0.05, media));
  let k = 0;
  let p = 1;
  do {
    k += 1;
    p *= azar();
  } while (p > limite && k < 14);
  return k - 1;
}

// La regla del 1 al 10 de los partidos simulados. Con Potenciales distintos se
// tira un número entero del 1 al 10: del 1 al 6 (60 %) gana el favorito, el de
// más Potencial; el 7 o el 8 (20 %) empatan; y el 9 o el 10 (20 %) salta la
// sorpresa y gana el de menos Potencial. Si la diferencia pasa de 40 puntos el
// favorito gana con el 1-8 (80 %), para que los modestos no le ganen la liga a
// un grande. Con el mismo Potencial el resultado es un sorteo equilibrado.
export function tiradaSorpresa(azar = Math.random) {
  return 1 + Math.min(9, Math.max(0, Math.floor(azar() * 10)));
}

// Un marcador con ganador, de los que se ven de verdad: 1-0, 2-0, 2-1, 3-1, 3-2
// o 4-2. Devuelve [goles del ganador, goles del perdedor].
function marcadorGanador(azar) {
  const t = azar();
  const gf = t < 0.34 ? 1 : t < 0.70 ? 2 : t < 0.90 ? 3 : 4;
  const gc = Math.min(gf - 1, poisson(0.85, azar));
  return [gf, gc];
}

// Un empate de los de siempre: 0-0, 1-1 o 2-2.
function marcadorEmpate(azar) {
  const t = azar();
  return t < 0.34 ? [0, 0] : t < 0.80 ? [1, 1] : [2, 2];
}

// El marcador de un partido simulado: el de las otras ligas y el de los cruces
// de Champions que no juega el jugador.
export function marcadorSimulado(local, visitante, azar = Math.random) {
  const pl = potencialClub(local && local.id);
  const pv = potencialClub(visitante && visitante.id);

  // mismo Potencial: sorteo equilibrado entre las tres cosas
  if (pl === pv) {
    const t = azar();
    if (t < 1 / 3) return marcadorGanador(azar);
    if (t < 2 / 3) return marcadorEmpate(azar);
    const g = marcadorGanador(azar);
    return [g[1], g[0]];
  }

  const favoritoLocal = pl > pv;
  const dif = Math.abs(pl - pv);
  const tirada = tiradaSorpresa(azar);

  // Con 40 puntos o más de Potencial el grande casi no perdona: la sorpresa
  // baja del 20 % al 10 %, así un modesto no acaba ganando la liga por delante
  // de un gigante.
  const ganaHasta = dif > 40 ? 8 : 6;
  const empataHasta = dif > 40 ? 9 : 8;

  if (tirada <= ganaHasta) {               // 1-6 (o 1-8): gana el de más Potencial
    const g = marcadorGanador(azar);
    return favoritoLocal ? g : [g[1], g[0]];
  }
  if (tirada <= empataHasta) return marcadorEmpate(azar);   // 7-8: empate

  const g = marcadorGanador(azar);         // 9-10: la sorpresa
  return favoritoLocal ? [g[1], g[0]] : g;
}

// --------------------------------------------------------------- la temporada
// Lo que se guarda: la liga, el club, por qué jornada va y los marcadores de
// todas las ligas. Todo lo demás (calendario, tablas, campeones) se calcula.
export function crearTemporada(equipo) {
  return {
    v: 1,
    liga: equipo.liga,
    club: equipo.id,
    jornada: 1,
    resultados: {},
    goleadores: { liga: {}, champions: {} },
    champions: null,
    // Sello de esta temporada: cuando cambia, el escaparate de las 4 joyas
    // extranjeras se renueva solo (ver plantillas.js).
    sello: selloDeTemporada(),
    plantilla: crearPlantilla(equipo.id)
  };
}

// Los dos mapas de goleadores, creados si una temporada vieja no los trae.
export function asegurarGoleadores(temporada) {
  if (!temporada.goleadores || typeof temporada.goleadores !== 'object') {
    temporada.goleadores = { liga: {}, champions: {} };
  }
  if (!temporada.goleadores.liga || typeof temporada.goleadores.liga !== 'object') {
    temporada.goleadores.liga = {};
  }
  if (!temporada.goleadores.champions || typeof temporada.goleadores.champions !== 'object') {
    temporada.goleadores.champions = {};
  }
  return temporada.goleadores;
}

// Jugar la jornada en la que está el club: el resultado del partido del jugador
// es el que se jugó de verdad y los otros 31 (4 de cada una de las 8 ligas) se
// simulan. Después la temporada avanza a la jornada siguiente (8 = terminada).
// `anotadores` es opcional: los ids de quienes marcaron en el partido de verdad
// ({ home, away }), que se guardan con el marcador para la tabla de goleadores.
export function jugarJornada(temporada, golesFavor, golesContra, azar = Math.random, anotadores = null) {
  const jornada = Math.max(1, Math.min(JORNADAS, temporada.jornada | 0 || 1));
  const clubId = temporada.club;

  for (const liga of LIGAS) {
    const calendario = calendarioDe(liga.id);
    const fila = calendario[jornada - 1];
    if (!fila) continue;
    if (!Array.isArray(temporada.resultados[liga.id])) {
      temporada.resultados[liga.id] = new Array(JORNADAS).fill(null);
    }
    const guardados = temporada.resultados[liga.id];
    if (guardados[jornada - 1]) continue;   // esa jornada ya se jugó: no se repite

    guardados[jornada - 1] = fila.map((partido) => {
      let gl;
      let gv;
      if (partido.local === clubId) { gl = golesFavor; gv = golesContra; }
      else if (partido.visitante === clubId) { gl = golesContra; gv = golesFavor; }
      else {
        const suyo = marcadorSimulado(equipoPorId(partido.local), equipoPorId(partido.visitante), azar);
        gl = suyo[0];
        gv = suyo[1];
      }
      // El partido del míster guarda además quién marcó, en el orden del
      // calendario (local, visitante), para que la tabla de goleadores sume a
      // esos jugadores y no a suertes.
      if (anotadores && (partido.local === clubId || partido.visitante === clubId)) {
        const detalle = partido.local === clubId
          ? { local: anotadores.home || [], visitante: anotadores.away || [] }
          : { local: anotadores.away || [], visitante: anotadores.home || [] };
        return [gl, gv, detalle];
      }
      return [gl, gv];
    });
  }

  // Los goles de esta jornada se suman a los de todas las anteriores: la tabla
  // se recalcula entera desde los marcadores ya guardados de las 8 ligas, así
  // que ninguna jornada previa se pierde ni se cuenta dos veces.
  asegurarGoleadores(temporada).liga = goleadoresDeLiga(temporada);

  temporada.jornada = Math.min(JORNADAS + 1, jornada + 1);
  return temporada;
}

// ¿Está jugada esa jornada de esa liga?
export function jornadaJugada(temporada, ligaId, jornada) {
  const fila = (temporada.resultados && temporada.resultados[ligaId]) || [];
  return Boolean(fila[jornada - 1]);
}

// Los cuatro partidos de una jornada con sus nombres y su marcador (null si
// todavía no se ha jugado). Es lo que pinta RESULTADOS y el CALENDARIO.
export function partidosDe(ligaId, jornada, resultados) {
  const calendario = calendarioDe(ligaId);
  const fila = calendario[jornada - 1] || [];
  const guardados = ((resultados && resultados[ligaId]) || [])[jornada - 1] || null;
  return fila.map((partido, i) => {
    const local = equipoPorId(partido.local);
    const visitante = equipoPorId(partido.visitante);
    const marcador = guardados ? guardados[i] : null;
    return {
      local: partido.local,
      visitante: partido.visitante,
      localNombre: local ? local.nombre : partido.local,
      visitanteNombre: visitante ? visitante.nombre : partido.visitante,
      gl: marcador ? marcador[0] : null,
      gv: marcador ? marcador[1] : null
    };
  });
}

// Los ocho campeones de liga y los dieciséis que se clasifican para la
// Champions (los dos primeros de cada liga).
export function campeonesDe(temporada) {
  return LIGAS.map((liga) => {
    const tabla = tablaDe(liga.id, temporada.resultados);
    return {
      liga,
      tabla,
      campeon: tabla[0] || null,
      clasificados: tabla.slice(0, 2)
    };
  });
}

export function ligaDelClub(equipo) {
  return equipo ? ligaPorId(equipo.liga) : null;
}

// Nombres de un club por su id, con el id como último recurso.
export function nombreDe(id) {
  const equipo = equipoPorId(id);
  return equipo ? equipo.nombre : String(id || '—');
}

// --------------------------------------------------------------- el guardado
// El progreso se guarda en este navegador, en su propia clave, envuelto en
// try/catch: si el almacenamiento está lleno o desactivado, la temporada
// sigue funcionando en memoria en lugar de romper la pantalla.
export function guardarTemporada(temporada) {
  try {
    window.localStorage.setItem(CLAVE_TEMPORADA, JSON.stringify(temporada));
    return true;
  } catch (e) {
    return false;
  }
}

export function cargarTemporada() {
  let crudo = null;
  try {
    crudo = window.localStorage.getItem(CLAVE_TEMPORADA);
  } catch (e) {
    return null;
  }
  if (!crudo) return null;

  let datos = null;
  try {
    datos = JSON.parse(crudo);
  } catch (e) {
    return null;
  }
  if (!datos || datos.v !== 1) return null;

  const equipo = equipoPorId(datos.club);
  if (!equipo || !ligaPorId(datos.liga)) return null;   // ese club ya no existe

  const temporada = {
    v: 1,
    liga: equipo.liga,
    club: equipo.id,
    jornada: Math.max(1, Math.min(JORNADAS + 1, datos.jornada | 0 || 1)),
    // Una temporada cerrada (ya se vio el cierre y se volvió al menú) no se
    // reabre: al guardarla aquí, la siguiente arranca de cero.
    cerrada: datos.cerrada === true,
    enHistorial: typeof datos.enHistorial === 'string' ? datos.enHistorial : '',
    resultados: datos.resultados && typeof datos.resultados === 'object' ? datos.resultados : {},
    // La plantilla se relee del registro de futbolistas: una partida guardada
    // con nombres viejos pasa a tener los de verdad, sin perder la forma ni los
    // titulares que eligió el míster.
    plantilla: plantillaGuardada(datos.plantilla, equipo.id)
  };

  // Una plantilla vieja o a medias se recompone con la forma que tenga guardada.
  temporada.plantilla = ajustarTitulares({
    forma: formaDe(temporada.plantilla.forma).id,
    jugadores: temporada.plantilla.jugadores,
    titulares: Array.isArray(temporada.plantilla.titulares) ? temporada.plantilla.titulares : []
  });

  // Los goleadores y la Champions viajan con la temporada: si una partida vieja
  // no los tiene, se crean vacíos y se sigue jugando igual.
  temporada.goleadores = datos.goleadores && typeof datos.goleadores === 'object'
    ? datos.goleadores
    : { liga: {}, champions: {} };
  asegurarGoleadores(temporada);
  temporada.champions = datos.champions && typeof datos.champions === 'object' && datos.champions.v === 1
    ? datos.champions
    : null;

  // Una partida vieja puede traer jornadas jugadas y ningún goleador: se
  // recalculan desde sus marcadores para que la tabla no empiece de cero.
  temporada.goleadores.liga = goleadoresDeLiga(temporada);

  return temporada;
}
