// ---------------------------------------------------------------------------
//  Lo que cada club tiene ahora mismo: sus jugadores (los siete de siempre, sus
//  cuatro reservas y los canteranos que haya sacado la cantera), su alineación
//  y su presupuesto. Todo vive en una sola clave de localStorage, así que
//  FICHAJES y la TEMPORADA leen exactamente lo mismo y no pueden contradecirse.
//
//  Este módulo no toca el DOM, ni el canvas, ni el audio: son datos y cuentas.
// ---------------------------------------------------------------------------

import {
  EQUIPOS, equipoPorId, jugadoresDe, reservasDe, nombreGenerado, presupuestoOficial
} from './ligasEquipos.js';

export const CLAVE_CLUBES = 'fifaToni.clubes.v1';
export const COSTE_CANTERANO = 50;      // lo que cuesta sacar un canterano
// Los mismos dorsales que la plantilla de la temporada (1-4-5-8-6-9-11).
const DORSALES_BASE = [1, 4, 5, 8, 6, 9, 11];
const PUESTOS_CANTERA = ['GK', 'DEF', 'MID', 'FWD'];

// ------------------------------------------------------------ el guardado
// Un solo objeto { clubId: {presupuesto, canteranos, titulares} }. Si el
// navegador no deja guardar (modo privado, almacén lleno) se juega igual: la
// partida de este rato funciona, sólo que no se recuerda al cerrar.
function leerTodo() {
  try {
    const bruto = localStorage.getItem(CLAVE_CLUBES);
    if (!bruto) return {};
    const datos = JSON.parse(bruto);
    return datos && typeof datos === 'object' ? datos : {};
  } catch (err) {
    return {};
  }
}

function escribirTodo(todo) {
  try {
    localStorage.setItem(CLAVE_CLUBES, JSON.stringify(todo));
    return true;
  } catch (err) {
    return false;
  }
}

// El estado de un club dentro del guardado, completado con lo que falte: así
// una partida vieja (o un guardado a medias) nunca deja un campo sin valor.
function clubGuardado(todo, clubId) {
  const clave = String(clubId);
  const previo = todo[clave] && typeof todo[clave] === 'object' ? todo[clave] : {};
  const club = {
    presupuesto: typeof previo.presupuesto === 'number' && isFinite(previo.presupuesto)
      ? previo.presupuesto
      : presupuestoOficial(clave),
    canteranos: Array.isArray(previo.canteranos)
      ? previo.canteranos.filter((j) => j && typeof j.id === 'string' && typeof j.nombre === 'string')
      : [],
    // Los que han llegado de otro club (fichajes y joyas): también se guardan.
    fichados: Array.isArray(previo.fichados)
      ? previo.fichados.filter((j) => j && typeof j.id === 'string' && typeof j.nombre === 'string')
      : [],
    // Los que ya no están (vendidos o despedidos de la plantilla de siempre):
    // su id queda aquí para que no vuelvan a aparecer al recalcular.
    fuera: Array.isArray(previo.fuera)
      ? previo.fuera.filter((id) => typeof id === 'string')
      : [],
    titulares: Array.isArray(previo.titulares)
      ? previo.titulares.filter((id) => typeof id === 'string')
      : [],
    // Los años que lleva cada futbolista en el juego (1 a 8). Se guarda por id
    // porque cada club tiene sus propios j1..j7 y el que llega de otro equipo
    // cambia de id al fichar, así que su año se copia a mano en el traspaso.
    anos: (previo.anos && typeof previo.anos === 'object' && !Array.isArray(previo.anos))
      ? Object.keys(previo.anos).reduce((mapa, id) => {
          const anos = Number(previo.anos[id]);
          if (isFinite(anos) && anos >= 1) mapa[id] = Math.round(anos);
          return mapa;
        }, {})
      : {},
    // Los trofeos individuales de cada futbolista, también por id: los Balones
    // de Oro y las Botas de Oro que ha ganado. Van con él al fichar por otro
    // club y se borran el día que se retira.
    premios: (previo.premios && typeof previo.premios === 'object' && !Array.isArray(previo.premios))
      ? Object.keys(previo.premios).reduce((mapa, id) => {
          const suyos = previo.premios[id] && typeof previo.premios[id] === 'object' ? previo.premios[id] : {};
          const balon = Math.max(0, Math.round(Number(suyos.balon) || 0));
          const bota = Math.max(0, Math.round(Number(suyos.bota) || 0));
          if (balon || bota) mapa[id] = { balon, bota };
          return mapa;
        }, {})
      : {}
  };
  todo[clave] = club;
  return club;
}

// --------------------------------------------------------------- los jugadores
// Los siete de siempre (j1..j7), los cuatro reservas (r1..r4), los canteranos
// (c1, c2...) y los fichados (f1, f2...). Los ids de los siete no cambian nunca,
// así una temporada ya guardada sigue reconociendo a sus titulares. Los que
// están en `fuera` (vendidos o despedidos) no se devuelven jamás.
function todosLosJugadores(clubId, club) {
  const fuera = new Set(club.fuera);
  const base = jugadoresDe(clubId).map((j, i) => ({
    id: 'j' + (i + 1),
    nombre: j.nombre,
    rol: j.rol,
    nivel: j.nivel,
    dorsal: DORSALES_BASE[i] || i + 1
  })).filter((j) => !fuera.has(j.id));
  const canteranos = club.canteranos.map((j) => ({
    id: j.id,
    nombre: j.nombre,
    rol: j.rol,
    nivel: typeof j.nivel === 'number' ? j.nivel : 50,
    dorsal: typeof j.dorsal === 'number' ? j.dorsal : 30,
    canterano: true
  }));
  const fichados = club.fichados.map((j) => {
    const jugador = {
      id: j.id,
      nombre: j.nombre,
      rol: j.rol,
      nivel: typeof j.nivel === 'number' ? j.nivel : 50,
      dorsal: typeof j.dorsal === 'number' ? j.dorsal : 2
    };
    if (j.joya === true) jugador.joya = true;
    else jugador.fichado = true;
    if (typeof j.origen === 'string') jugador.origen = j.origen;
    return jugador;
  }).filter((j) => !fuera.has(j.id));
  return base
    .concat(reservasDe(clubId).filter((j) => !fuera.has(j.id)))
    .concat(canteranos, fichados)
    .map((j) => Object.assign({}, j, {
      temporadasJugadas: anosDe(club, j.id),
      balonesDeOro: premiosDe(club, j.id).balon,
      botasDeOro: premiosDe(club, j.id).bota
    }));
}

// -------------------------------------------------- LOS TROFEOS DE UN JUGADOR
// El Balón de Oro y la Bota de Oro son suyos y se guardan a su lado, junto a los
// años de carrera: { balon, bota }. Así el que se va fichado por otro club se
// lleva su palmarés, y el que se retira lo deja todo atrás.
function premiosDe(club, jugadorId) {
  const suyos = club.premios && club.premios[jugadorId];
  return {
    balon: Math.max(0, Math.round(Number(suyos && suyos.balon) || 0)),
    bota: Math.max(0, Math.round(Number(suyos && suyos.bota) || 0))
  };
}

// Suma un trofeo individual al futbolista. `tipo` es 'balon' o 'bota'.
export function anotarTrofeoDeJugador(clubId, jugadorId, tipo) {
  if (!jugadorId || (tipo !== 'balon' && tipo !== 'bota')) return null;
  const todo = leerTodo();
  const club = clubGuardado(todo, clubId);
  const antes = premiosDe(club, jugadorId);
  antes[tipo] += 1;
  club.premios[jugadorId] = antes;
  escribirTodo(todo);
  return antes;
}

// ------------------------------------------------------- LOS AÑOS DE CARRERA
// Cada futbolista dura 8 temporadas. Empieza en el Año 1 (1/8) y cumple un año
// cada vez que se cierra una temporada; en el Año 8 juega su última campaña
// (la pantalla lo avisa en rojo) y, al acabar, se retira.
export const TEMPORADAS_CARRERA = 8;

// El año en el que está un jugador. Si no hay nada guardado (una partida que ya
// existía antes de esto) empieza en el Año 1, como todos.
function anosDe(club, jugadorId) {
  const guardado = Number(club && club.anos ? club.anos[jugadorId] : 1);
  if (!isFinite(guardado) || guardado < 1) return 1;
  return Math.round(guardado);
}

// Para las pantallas: "Año 3/8", y si es el último, el aviso en rojo.
export function etiquetaDeAno(temporadasJugadas) {
  const ano = Math.min(Math.max(Number(temporadasJugadas) || 1, 1), TEMPORADAS_CARRERA);
  return 'Año ' + ano + '/' + TEMPORADAS_CARRERA;
}

export function esUltimaTemporada(jugador) {
  const ano = Number(jugador && jugador.temporadasJugadas);
  return isFinite(ano) && ano >= TEMPORADAS_CARRERA;
}

// La alineación que hay guardada, si sigue valiendo; si no, los siete de
// siempre. Quita repetidos para que un guardado raro no rompa la cuenta.
function onceGuardado(jugadores, club) {
  const conocidos = new Set(jugadores.map((j) => j.id));
  const limpios = [];
  club.titulares.forEach((id) => {
    if (conocidos.has(id) && limpios.indexOf(id) === -1) limpios.push(id);
  });
  if (limpios.length === 7) return limpios;
  return jugadores.slice(0, 7).map((j) => j.id);
}

// Todo lo de un club de una vez: sus jugadores, sus siete titulares y su
// presupuesto. Es lo que piden FICHAJES y la pantalla de la plantilla.
export function plantillaDeClub(clubId) {
  const todo = leerTodo();
  const club = clubGuardado(todo, clubId);
  const jugadores = todosLosJugadores(clubId, club);
  return {
    jugadores,
    titulares: onceGuardado(jugadores, club),
    presupuesto: club.presupuesto,
    canteranos: club.canteranos.slice()
  };
}

// El Potencial Total de un club: la suma del nivel de sus SIETE titulares. Los
// reservas y los canteranos que están en el banquillo no suman nada.
export function potencialDeClub(clubId) {
  const { jugadores, titulares } = plantillaDeClub(clubId);
  const niveles = new Map(jugadores.map((j) => [j.id, Number(j.nivel) || 75]));
  return titulares.reduce((suma, id) => suma + (niveles.get(id) || 0), 0);
}

// Los SIETE titulares de un club ya como jugadores de partido, en el orden de
// los huecos (portero, defensas, medios y delanteros). Salen de la plantilla
// viva de localStorage —fichajes, canteranos y joyas incluidos, y con los
// cambios de alineación que haya guardados—, nunca de la lista de siempre. Es
// lo que baja al campo cuando ese club es el rival, así que los nombres de
// encima de las cabezas y los goleadores son los suyos de verdad.
export function onceDeClub(clubId) {
  const { jugadores, titulares } = plantillaDeClub(clubId);
  const porId = new Map(jugadores.map((j) => [j.id, j]));
  const once = [];
  titulares.forEach((id) => {
    const j = porId.get(id);
    if (j && once.indexOf(j) === -1) once.push(j);
  });
  // Si a la plantilla le faltara alguno, se rellena con el resto para que bajen
  // siete igualmente; el que sobra no juega.
  jugadores.forEach((j) => {
    if (once.length < 7 && once.indexOf(j) === -1) once.push(j);
  });
  return once.slice(0, 7).map((j) => ({
    id: j.id, nombre: j.nombre, dorsal: j.dorsal, nivel: j.nivel
  }));
}

export function presupuestoDe(clubId) {
  return clubGuardado(leerTodo(), clubId).presupuesto;
}

// La caja de todos los clubes de una sola lectura, para la lista de compradores
// (pedirla club por club leería el guardado sesenta y cuatro veces).
export function presupuestosDeTodos() {
  const todo = leerTodo();
  const cuentas = new Map();
  Object.keys(todo).forEach((clave) => {
    if (clave === CLAVE_JOYAS) return;
    const club = todo[clave];
    if (!club || typeof club !== 'object') return;
    const dinero = Number(club.presupuesto);
    cuentas.set(clave, isFinite(dinero) ? dinero : presupuestoOficial(clave));
  });
  return cuentas;
}

// ------------------------------------------ INYECCIÓN ECONÓMICA (a mano)
// Meter dinero en la caja de un club: entra exactamente lo que se escribe, sin
// redondear. Se suma al presupuesto que ya tiene guardado (o al oficial si el
// club todavía no tiene ficha jugada) y se guarda en el acto en la clave de
// siempre, la misma en la que viven los demás clubes: nadie más se toca.
export function inyectarPresupuesto(clubId, cantidad) {
  const monto = Number(cantidad);
  if (!clubId || !isFinite(monto) || monto <= 0) return { ok: false, motivo: 'cantidad' };
  const todo = leerTodo();
  const club = clubGuardado(todo, clubId);
  club.presupuesto = Number(club.presupuesto) + monto;
  escribirTodo(todo);
  return { ok: true, presupuesto: club.presupuesto };
}

export function canteranosDe(clubId) {
  return clubGuardado(leerTodo(), clubId).canteranos.slice();
}

// -------------------------------------------- cambiar la alineación
// Meter a un jugador en el hueco de un titular. Si el que entra ya jugaba en
// otro hueco, los dos se cambian de sitio; si venía del banquillo, el que
// estaba se sienta. Sirve igual para un reserva que para un canterano.
export function intercambiarJugador(clubId, hueco, jugadorId) {
  const todo = leerTodo();
  const club = clubGuardado(todo, clubId);
  const jugadores = todosLosJugadores(clubId, club);
  const once = onceGuardado(jugadores, club);
  if (!(hueco >= 0 && hueco < once.length)) return null;
  if (!jugadores.some((j) => j.id === jugadorId)) return null;
  const estabaEn = once.indexOf(jugadorId);
  if (estabaEn === -1) {
    once[hueco] = jugadorId;
  } else if (estabaEn !== hueco) {
    const antes = once[hueco];
    once[hueco] = jugadorId;
    once[estabaEn] = antes;
  }
  club.titulares = once.slice();
  escribirTodo(todo);
  return once.slice();
}

// La alineación que elige el míster en la pantalla de la temporada manda: se
// copia al guardado para que FICHAJES enseñe la misma.
export function fijarTitulares(clubId, ids) {
  const todo = leerTodo();
  const club = clubGuardado(todo, clubId);
  const conocidos = new Set(todosLosJugadores(clubId, club).map((j) => j.id));
  const limpios = [];
  (Array.isArray(ids) ? ids : []).forEach((id) => {
    if (conocidos.has(id) && limpios.indexOf(id) === -1) limpios.push(id);
  });
  if (limpios.length !== 7) return null;
  club.titulares = limpios.slice();
  escribirTodo(todo);
  return limpios.slice();
}

// ------------------------------------------------------- GENERAR CANTERANO
// La tirada del sorteo: un número del 1 al 10 decide la calidad del chaval.
export function nivelDeTirada(numero) {
  if (numero <= 5) return 50;
  if (numero <= 7) return 75;
  if (numero <= 9) return 90;
  return 100;                            // ¡crack mundial!
}

// Sacar un canterano cuesta 50. Si el club no llega, no se cobra nada y se
// devuelve el motivo para que la pantalla lo explique.
export function generarCanterano(clubId, azar = Math.random) {
  const todo = leerTodo();
  const club = clubGuardado(todo, clubId);
  if (club.presupuesto < COSTE_CANTERANO) {
    return {
      ok: false,
      motivo: 'presupuesto',
      presupuesto: club.presupuesto,
      coste: COSTE_CANTERANO
    };
  }
  const tirada = 1 + Math.floor(azar() * 10);
  const nivel = nivelDeTirada(tirada);
  const rol = PUESTOS_CANTERA[Math.floor(azar() * PUESTOS_CANTERA.length)];
  let numero = club.canteranos.length + 1;
  while (club.canteranos.some((j) => j.id === 'c' + numero)) numero += 1;
  const jugador = {
    id: 'c' + numero,
    nombre: nombreGenerado(clubId, azar),
    rol,
    nivel,
    dorsal: 20 + Math.min(numero, 15)
  };
  club.presupuesto -= COSTE_CANTERANO;
  club.canteranos.push(jugador);
  club.anos[jugador.id] = 1;            // todo canterano empieza en el Año 1
  escribirTodo(todo);
  return {
    ok: true,
    jugador,
    tirada,
    nivel,
    rol,
    presupuesto: club.presupuesto,
    coste: COSTE_CANTERANO
  };
}

// Ponerle (o cambiarle) el nombre a un canterano. Se puede repetir cuando
// quiera: al pulsar su nombre en la lista se vuelve a abrir el cuadro de texto.
export function renombrarCanterano(clubId, jugadorId, nombre) {
  return renombrarJugador(clubId, jugadorId, nombre);
}

// Un canterano que ya no se quiere: se va de la plantilla (y de paso devuelve
// el sitio en la alineación). No se cobra ni se devuelve presupuesto.
export function quitarCanterano(clubId, jugadorId) {
  const todo = leerTodo();
  const club = clubGuardado(todo, clubId);
  const antes = club.canteranos.length;
  club.canteranos = club.canteranos.filter((j) => j.id !== jugadorId);
  if (club.canteranos.length === antes) return false;
  club.titulares = club.titulares.filter((id) => id !== jugadorId);
  escribirTodo(todo);
  return true;
}

// El nombre del club, para las cabeceras (por si algún día falta el id).
export function nombreDelClub(clubId) {
  const equipo = equipoPorId(clubId);
  return equipo ? equipo.nombre : String(clubId);
}

// ------------------------------------------------------------ EL MERCADO
// El precio de un futbolista es exactamente su nivel: 50, 75, 90 o 100. No hay
// cláusulas ni regateo, así que dos clubes nunca se pelean por el precio.
export const PREMIO_DESPIDO = 20;       // lo que entra al dar de baja a uno
export const MINIMO_JUGADORES = 8;      // con menos no se vende: hay que poder alinear siete
export const ROLES_JOYA = ['GK', 'DEF', 'MID', 'FWD'];

export function precioDeJugador(jugador) {
  const nivel = Number(jugador && jugador.nivel);
  return isFinite(nivel) && nivel > 0 ? Math.round(nivel) : 50;
}

// Un dorsal que no esté ocupado, para el que llega.
function dorsalLibre(jugadores) {
  const usados = new Set(jugadores.map((j) => Number(j.dorsal)).filter((n) => isFinite(n)));
  let numero = 2;
  while (usados.has(numero) && numero < 90) numero += 1;
  return numero;
}

function siguienteNumero(lista, prefijo) {
  let numero = lista.length + 1;
  while (lista.some((j) => j.id === prefijo + numero)) numero += 1;
  return numero;
}

// Sacar a un jugador del club: si era de los guardados (canterano o fichado) se
// borra; si era de los calculados (j1..j7, r1..r4) su id queda en `fuera`, que
// es lo que impide que reaparezca al recalcular la plantilla. En los dos casos
// se cae de la alineación.
function quitarDelClub(club, jugadorId) {
  const antes = club.canteranos.length + club.fichados.length;
  club.canteranos = club.canteranos.filter((j) => j.id !== jugadorId);
  club.fichados = club.fichados.filter((j) => j.id !== jugadorId);
  const eraGuardado = club.canteranos.length + club.fichados.length < antes;
  if (!eraGuardado && club.fuera.indexOf(jugadorId) === -1) club.fuera.push(jugadorId);
  club.titulares = club.titulares.filter((id) => id !== jugadorId);
  if (club.anos) delete club.anos[jugadorId];
  // sus trofeos individuales se van con él (las copas del club se quedan)
  if (club.premios) delete club.premios[jugadorId];
  return true;
}

// Los siete huecos otra vez llenos: se respetan los que ya estaban y, si se
// marchó un titular, el primero que entra es uno del mismo puesto (un reserva
// sube solo, como pidió el míster).
function completarOnce(jugadores, titulares, rolQueFalta) {
  const ids = jugadores.map((j) => j.id);
  const once = [];
  (Array.isArray(titulares) ? titulares : []).forEach((id) => {
    if (ids.indexOf(id) !== -1 && once.indexOf(id) === -1 && once.length < 7) once.push(id);
  });
  const libres = () => jugadores.filter((j) => once.indexOf(j.id) === -1);
  if (rolQueFalta && once.length < 7) {
    const mismo = libres().find((j) => j.rol === rolQueFalta);
    if (mismo) once.push(mismo.id);
  }
  while (once.length < 7) {
    const resto = libres();
    if (!resto.length) break;
    once.push(resto[0].id);
  }
  return once;
}

// Un club sólo puede vender si le quedan al menos ocho: bajando de ahí no habría
// once posible.
export function puedeVender(clubId) {
  return plantillaDeClub(clubId).jugadores.length > MINIMO_JUGADORES;
}

// Fichar a un jugador de OTRO club: el precio pasa del comprador al vendedor y
// el futbolista cambia de plantilla. Llega al banquillo (id f1, f2...), así que
// no suma para el Potencial hasta que el míster lo suba al once, que se puede
// hacer al instante desde la misma ficha.
export function traspasar(origenId, jugadorId, destinoId) {
  const desde = String(origenId);
  const hacia = String(destinoId);
  if (desde === hacia) return { ok: false, motivo: 'mismoClub' };
  const todo = leerTodo();
  const origen = clubGuardado(todo, desde);
  const destino = clubGuardado(todo, hacia);
  const jugadores = todosLosJugadores(desde, origen);
  const jugador = jugadores.find((j) => j.id === jugadorId);
  if (!jugador) return { ok: false, motivo: 'noEsta' };
  if (jugadores.length <= MINIMO_JUGADORES) return { ok: false, motivo: 'plantillaCorta', minimo: MINIMO_JUGADORES };
  const precio = precioDeJugador(jugador);
  if (destino.presupuesto < precio) return { ok: false, motivo: 'presupuesto', precio };

  // El año que llevaba se viene con él: si estaba en su Año 4, llega al nuevo
  // club en su Año 4 (y allí le quedan las mismas temporadas que le quedaban).
  const anosQueLleva = jugador.temporadasJugadas;
  quitarDelClub(origen, jugadorId);
  const fichado = {
    id: 'f' + siguienteNumero(destino.fichados, 'f'),
    nombre: jugador.nombre,
    rol: jugador.rol,
    nivel: jugador.nivel,
    dorsal: dorsalLibre(todosLosJugadores(hacia, destino)),
    origen: desde
  };
  if (jugador.joya === true) fichado.joya = true;
  destino.fichados.push(fichado);
  destino.anos[fichado.id] = anosQueLleva;
  // Y sus trofeos se vienen con él: el que llega con dos Balones de Oro y una
  // Bota de Oro los luce en la ficha de su nuevo club.
  if (jugador.balonesDeOro || jugador.botasDeOro) {
    destino.premios[fichado.id] = { balon: jugador.balonesDeOro || 0, bota: jugador.botasDeOro || 0 };
  }
  origen.presupuesto += precio;
  destino.presupuesto -= precio;
  origen.titulares = completarOnce(todosLosJugadores(desde, origen), origen.titulares, jugador.rol);
  escribirTodo(todo);
  return {
    ok: true,
    jugador: fichado,
    precio,
    presupuestoOrigen: origen.presupuesto,
    presupuestoDestino: destino.presupuesto,
    titularesOrigen: origen.titulares.slice()
  };
}

// Despedir a un futbolista: se va del juego para siempre, entra un reserva en
// su puesto y el club ingresa 20.
export function despedirJugador(clubId, jugadorId) {
  const todo = leerTodo();
  const club = clubGuardado(todo, clubId);
  const jugadores = todosLosJugadores(clubId, club);
  const jugador = jugadores.find((j) => j.id === jugadorId);
  if (!jugador) return { ok: false, motivo: 'noEsta' };
  if (jugadores.length <= MINIMO_JUGADORES) return { ok: false, motivo: 'plantillaCorta', minimo: MINIMO_JUGADORES };
  quitarDelClub(club, jugadorId);
  club.presupuesto += PREMIO_DESPIDO;
  club.titulares = completarOnce(todosLosJugadores(clubId, club), club.titulares, jugador.rol);
  escribirTodo(todo);
  return {
    ok: true,
    jugador,
    premio: PREMIO_DESPIDO,
    presupuesto: club.presupuesto,
    titulares: club.titulares.slice()
  };
}

// Cambiar el nombre de un jugador guardado (canterano o fichado, incluidas las
// joyas ya firmadas). Los siete de siempre no se renombran: son los del juego.
export function renombrarJugador(clubId, jugadorId, nombre) {
  const limpio = String(nombre == null ? '' : nombre).replace(/\s+/g, ' ').trim().slice(0, 22);
  if (!limpio) return null;
  const todo = leerTodo();
  const club = clubGuardado(todo, clubId);
  const jugador = club.canteranos.find((j) => j.id === jugadorId)
    || club.fichados.find((j) => j.id === jugadorId);
  if (!jugador) return null;
  jugador.nombre = limpio;
  escribirTodo(todo);
  return jugador;
}

// ------------------------------------------------- LAS 4 JOYAS EXTRANJERAS
// Un escaparate de cuatro extranjeros, uno por puesto, que se renueva solo al
// empezar cada temporada (o a mano con "Renovar joyas"). La tirada va del 1 al
// 10: 1-4 nivel 50, 5-6 nivel 75, 7-8 nivel 90 y 9-10 nivel 100.
const CLAVE_JOYAS = '__joyas';

export function nivelDeJoya(tirada) {
  if (tirada <= 4) return 50;
  if (tirada <= 6) return 75;
  if (tirada <= 8) return 90;
  return 100;
}

// Un sello nuevo por temporada: cuando cambia, las joyas se renuevan solas.
export function selloDeTemporada() {
  return 't' + Date.now().toString(36) + '-' + Math.floor(Math.random() * 1e6).toString(36);
}

function nuevaJoya(rol, indice, azar = Math.random) {
  const tirada = 1 + Math.floor(azar() * 10);
  const nivel = nivelDeJoya(tirada);
  return {
    id: 'y' + (indice + 1),
    nombre: nombreGenerado('res-joya', azar),
    rol,
    nivel,
    precio: nivel,
    tirada,
    extranjera: true
  };
}

function cuatroJoyas(etiqueta, azar = Math.random) {
  const lista = ROLES_JOYA.map((rol, i) => nuevaJoya(rol, i, azar));
  return { etiqueta: String(etiqueta || ''), lista };
}

function joyasValidas(guardadas) {
  return !!(guardadas && Array.isArray(guardadas.lista)
    && guardadas.lista.length === ROLES_JOYA.length
    && ROLES_JOYA.every((rol, i) => guardadas.lista[i] && guardadas.lista[i].rol === rol));
}

// Las cuatro joyas de ahora mismo. Si la temporada es otra (sello distinto) o
// no había ninguna, se sortean cuatro nuevas y se guardan.
export function asegurarJoyas(etiqueta) {
  const todo = leerTodo();
  const guardadas = todo[CLAVE_JOYAS];
  const sello = String(etiqueta || '');
  const distinta = sello && String((guardadas && guardadas.etiqueta) || '') !== sello;
  if (joyasValidas(guardadas) && !distinta) return guardadas.lista.slice();
  const nuevas = cuatroJoyas(sello);
  todo[CLAVE_JOYAS] = nuevas;
  escribirTodo(todo);
  return nuevas.lista.slice();
}

export function joyasDe(etiqueta = '') {
  return asegurarJoyas(etiqueta);
}

// El botón discreto: cuatro nuevas sin esperar a la temporada siguiente.
export function renovarJoyas(etiqueta = '') {
  const todo = leerTodo();
  const previo = todo[CLAVE_JOYAS];
  const sello = String(etiqueta || (previo && previo.etiqueta) || '');
  const nuevas = cuatroJoyas(sello);
  todo[CLAVE_JOYAS] = nuevas;
  escribirTodo(todo);
  return nuevas.lista.slice();
}

// Fichar una de las cuatro joyas: se paga su precio, entra en la plantilla del
// comprador y en el escaparate aparece al momento otra joya en su lugar (así
// siempre hay cuatro y ninguna se puede comprar dos veces).
export function ficharJoya(indice, clubId, etiqueta = '') {
  const todo = leerTodo();
  const guardadas = todo[CLAVE_JOYAS];
  if (!joyasValidas(guardadas) || !guardadas.lista[indice]) return { ok: false, motivo: 'sinJoya' };
  const joya = guardadas.lista[indice];
  const club = clubGuardado(todo, clubId);
  const precio = precioDeJugador(joya);
  if (club.presupuesto < precio) return { ok: false, motivo: 'presupuesto', precio };
  const fichado = {
    id: 'f' + siguienteNumero(club.fichados, 'f'),
    nombre: joya.nombre,
    rol: joya.rol,
    nivel: joya.nivel,
    dorsal: dorsalLibre(todosLosJugadores(clubId, club)),
    joya: true
  };
  club.fichados.push(fichado);
  club.anos[fichado.id] = 1;            // una joya llega siempre en el Año 1
  club.presupuesto -= precio;
  const reemplazo = nuevaJoya(joya.rol, indice);
  guardadas.lista[indice] = reemplazo;
  escribirTodo(todo);
  return {
    ok: true,
    jugador: fichado,
    joya,
    precio,
    reemplazo,
    presupuesto: club.presupuesto
  };
}

// Ponerle nombre a una joya: vale antes de ficharla (se guarda en el
// escaparate) y después (entonces el que se renombra es el jugador).
export function renombrarJoya(indice, nombre) {
  const limpio = String(nombre == null ? '' : nombre).replace(/\s+/g, ' ').trim().slice(0, 22);
  if (!limpio) return null;
  const todo = leerTodo();
  const guardadas = todo[CLAVE_JOYAS];
  if (!joyasValidas(guardadas) || !guardadas.lista[indice]) return null;
  guardadas.lista[indice].nombre = limpio;
  escribirTodo(todo);
  return guardadas.lista[indice];
}

// ----------------------------------- LOS PREMIOS DE FIN DE TEMPORADA
// Cuando se acaba la temporada (las 8 ligas jugadas y el campeón de la
// Champions proclamado) cada club ingresa dinero en su presupuesto guardado:
//   · campeón de España, Italia, Francia, Inglaterra o Alemania ..... +50
//   · campeón de Holanda, Portugal o Resto (Unión Europea) .......... +20
//   · cada uno de los 16 que juegan la Champions, por participar .... +20
//   · el campeón de Europa ......................................... +50
// Un campeón de liga que además juega la Champions suma las dos cosas.
export const PREMIO_LIGA_GRANDE = 50;
export const PREMIO_LIGA_PEQUENA = 20;
export const PREMIO_PLAZA_CHAMPIONS = 20;
export const PREMIO_COPA_CHAMPIONS = 50;
const LIGAS_GRANDES = ['espana', 'italia', 'francia', 'inglaterra', 'alemania'];

function ligaDeClub(clubId) {
  const equipo = equipoPorId(clubId);
  return equipo ? equipo.liga : '';
}

function premioDeLiga(ligaId) {
  return LIGAS_GRANDES.indexOf(ligaId) === -1 ? PREMIO_LIGA_PEQUENA : PREMIO_LIGA_GRANDE;
}

// Reparte los premios y los deja escritos en el presupuesto de cada club.
// `campeones` son los ocho campeones de liga, `clasificados` los dieciséis de
// la Champions y `campeon` el que gana la final. Devuelve el desglose.
export function repartirPremios({ campeones = [], clasificados = [], campeon = null } = {}) {
  const filas = [];
  const sumar = (clubId, concepto, importe) => {
    if (!clubId) return;
    const equipo = equipoPorId(clubId);
    filas.push({
      clubId,
      nombre: equipo ? equipo.nombre : nombreDelClub(clubId),
      liga: equipo ? equipo.liga : '',
      concepto,
      importe
    });
  };
  campeones.forEach((clubId) => {
    const importe = premioDeLiga(ligaDeClub(clubId));
    sumar(clubId, 'Campeón de liga +' + importe, importe);
  });
  clasificados.forEach((clubId) => {
    sumar(clubId, 'Plaza en la Champions +' + PREMIO_PLAZA_CHAMPIONS, PREMIO_PLAZA_CHAMPIONS);
  });
  if (campeon) sumar(campeon, 'Campeón de la Champions +' + PREMIO_COPA_CHAMPIONS, PREMIO_COPA_CHAMPIONS);

  const porClub = new Map();
  filas.forEach((fila) => {
    let cuenta = porClub.get(fila.clubId);
    if (!cuenta) {
      cuenta = { importe: 0, conceptos: [] };
      porClub.set(fila.clubId, cuenta);
    }
    cuenta.importe += fila.importe;
    cuenta.conceptos.push(fila.concepto);
  });

  const todo = leerTodo();
  const resumen = [];
  porClub.forEach((cuenta, clubId) => {
    const club = clubGuardado(todo, clubId);
    const antes = Math.round(club.presupuesto);
    club.presupuesto = antes + cuenta.importe;
    const equipo = equipoPorId(clubId);
    resumen.push({
      clubId,
      nombre: equipo ? equipo.nombre : clubId,
      liga: equipo ? equipo.liga : '',
      conceptos: cuenta.conceptos,
      importe: cuenta.importe,
      antes,
      despues: club.presupuesto
    });
  });
  escribirTodo(todo);

  resumen.sort((a, b) => b.importe - a.importe || a.nombre.localeCompare(b.nombre));
  const total = resumen.reduce((suma, fila) => suma + fila.importe, 0);
  return { ok: true, filas, resumen, total, clubes: resumen.length };
}

// ------------------------------ EL PASO DE LOS AÑOS Y LAS RETIRADAS
// Al cerrar cada temporada todos los futbolistas de los 64 clubes cumplen un
// año más. El que pasa del Año 8 se retira: se va del juego, no deja dinero en
// la caja (a diferencia del despido, que paga 20) y su puesto en el once lo
// ocupa un compañero del mismo puesto. Si el club se queda sin gente suficiente
// para alinear siete, la cantera le cubre el hueco gratis (un chaval en el
// Año 1), porque un club sin once rompería la temporada siguiente.
export function avanzarAnoDeJugadores() {
  const todo = leerTodo();
  const retirados = [];
  let cumplieron = 0;

  EQUIPOS.forEach((equipo) => {
    const clubId = equipo.id;
    const club = clubGuardado(todo, clubId);
    const plantilla = todosLosJugadores(clubId, club);
    if (!plantilla.length) return;

    // 1) Todos cumplen un año.
    plantilla.forEach((jugador) => {
      club.anos[jugador.id] = (Number(club.anos[jugador.id]) || 1) + 1;
      cumplieron += 1;
    });

    // 2) El que ya pasaba del Año 8 se retira.
    const seVan = plantilla.filter((jugador) => club.anos[jugador.id] > TEMPORADAS_CARRERA);
    seVan.forEach((jugador) => {
      const onceAntes = club.titulares.slice();
      const eraTitular = onceAntes.indexOf(jugador.id) !== -1;
      // Los trofeos individuales se leen ANTES de borrarlo del club: son los que
      // deciden si entra en el Salón de la Fama de LEYENDAS.
      const premios = premiosDe(club, jugador.id);
      quitarDelClub(club, jugador.id);
      club.titulares = completarOnce(todosLosJugadores(clubId, club), club.titulares, jugador.rol);
      const entra = club.titulares.find((id) => onceAntes.indexOf(id) === -1);
      const sustituto = entra ? todosLosJugadores(clubId, club).find((j) => j.id === entra) : null;
      retirados.push({
        clubId,
        club: equipo.nombre,
        nombre: jugador.nombre,
        rol: jugador.rol,
        nivel: jugador.nivel,
        balonesDeOro: premios.balon | 0,
        botasDeOro: premios.bota | 0,
        eraTitular: eraTitular,
        sustituto: sustituto ? sustituto.nombre : '',
        sustitutoRol: sustituto ? sustituto.rol : jugador.rol
      });
    });

    // 3) La cantera cubre lo que falte para poder alinear siete.
    let quedan = todosLosJugadores(clubId, club);
    while (quedan.length < MINIMO_JUGADORES) {
      const rol = PUESTOS_CANTERA[quedan.length % PUESTOS_CANTERA.length];
      const numero = siguienteNumero(club.canteranos, 'c');
      const canterano = {
        id: 'c' + numero,
        nombre: nombreGenerado(clubId),
        rol,
        nivel: 50,
        dorsal: 20 + Math.min(numero, 15),
        canterano: true
      };
      club.canteranos.push(canterano);
      club.anos[canterano.id] = 1;
      quedan = todosLosJugadores(clubId, club);
    }
    club.titulares = completarOnce(quedan, club.titulares, null);
  });

  escribirTodo(todo);
  return { ok: true, retirados, total: retirados.length, cumplieron };
}

