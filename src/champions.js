// ---------------------------------------------------------------------------
//  La CHAMPIONS: los 16 clasificados (los dos primeros de cada liga) juegan
//  octavos, cuartos, semifinales y final a partido único. Aquí vive el sorteo,
//  el cuadro, los emparejamientos de cada ronda y la simulación; las pantallas
//  sólo dibujan lo que dice este módulo, así que nunca se contradicen.
//
//  El estado se guarda dentro de la temporada (fifaToni.temporada.v1, campo
//  "champions"), de modo que un solo guardado conserva liga y Champions.
// ---------------------------------------------------------------------------
import { equipoPorId } from './ligasEquipos.js';
import { campeonesDe, marcadorSimulado, anotarGoles, anotarGolesExactos } from './temporada.js';

export const CLAVE_CHAMPIONS = 'fifaToni.champions.v1';

export const RONDAS = [
  { id: 'octavos', nombre: 'Octavos de final', corto: 'OCTAVOS', partidos: 8 },
  { id: 'cuartos', nombre: 'Cuartos de final', corto: 'CUARTOS', partidos: 4 },
  { id: 'semifinales', nombre: 'Semifinales', corto: 'SEMIFINALES', partidos: 2 },
  { id: 'final', nombre: 'Final', corto: 'FINAL', partidos: 1 }
];

export function crearChampions(clubId) {
  return {
    v: 1,
    club: clubId || null,
    ronda: 0,
    cuadro: [[], [], [], []],
    goleadores: {},
    campeon: null,
    tomado: false
  };
}

// Los 16 que se clasifican: el 1º y el 2º de cada una de las 8 ligas.
export function clasificadosDe(temporada) {
  const lista = [];
  campeonesDe(temporada).forEach((fila) => {
    fila.clasificados.forEach((equipo, i) => {
      if (!equipo) return;
      lista.push({ clubId: equipo.id, ligaId: fila.liga.id, puesto: i + 1, nombre: equipo.nombre });
    });
  });
  return lista;
}

function barajarLista(lista, azar) {
  const copia = lista.slice();
  for (let i = copia.length - 1; i > 0; i--) {
    const j = Math.floor(azar() * (i + 1));
    const t = copia[i];
    copia[i] = copia[j];
    copia[j] = t;
  }
  return copia;
}

function cruceNuevo(a, b) {
  return { a: a, b: b, gl: null, gv: null, pa: 0, pb: 0, pen: false, ganador: null };
}

// Octavos: cada 1º contra un 2º de otro país. Se baraja el orden de los
// campeones y se reparte con vuelta atrás, de forma que ningún cruce repita
// liga (con 8 ligas y 8 segundos siempre hay solución).
export function sortearOctavos(lista, azar = Math.random) {
  const primeros = barajarLista(lista.filter((e) => e.puesto === 1), azar);
  const segundos = lista.filter((e) => e.puesto === 2);
  const usados = new Set();
  const elegidos = new Array(primeros.length).fill(null);

  const repartir = (i) => {
    if (i >= primeros.length) return true;
    const opciones = barajarLista(
      segundos.filter((s) => !usados.has(s.clubId) && s.ligaId !== primeros[i].ligaId),
      azar
    );
    for (const s of opciones) {
      usados.add(s.clubId);
      elegidos[i] = s;
      if (repartir(i + 1)) return true;
      usados.delete(s.clubId);
      elegidos[i] = null;
    }
    return false;
  };

  if (!repartir(0)) {
    // Sin solución por país (no debería pasar): se empareja por orden.
    const resto = barajarLista(segundos, azar);
    return primeros.map((p, i) => cruceNuevo(p.clubId, resto[i] ? resto[i].clubId : null));
  }
  return primeros.map((p, i) => cruceNuevo(p.clubId, elegidos[i].clubId));
}

// Cuartos, semifinales y final: un sorteo nuevo entre los ganadores.
export function sortearRonda(ids, azar = Math.random) {
  const barajados = barajarLista(ids.filter(Boolean), azar);
  const cruces = [];
  for (let i = 0; i + 1 < barajados.length; i += 2) {
    cruces.push(cruceNuevo(barajados[i], barajados[i + 1]));
  }
  return cruces;
}

// Tanda de penaltis simulada: cuatro lanzamientos por equipo y, si siguen
// empatados, muerte súbita de uno en uno hasta que uno falla y el otro marca.
export function penalesSimulados(azar = Math.random) {
  const acierta = () => azar() < 0.76;
  let a = 0;
  let b = 0;
  for (let i = 0; i < 4; i++) {
    if (acierta()) a++;
    if (acierta()) b++;
  }
  let vueltas = 0;
  while (a === b && vueltas < 30) {
    if (acierta()) a++;
    if (acierta()) b++;
    vueltas++;
  }
  if (a === b) a++;          // último recurso: nunca se queda sin ganador
  return { pa: a, pb: b };
}

// Cierra un cruce: apunta los goles de los dos equipos a sus goleadores y
// decide quién pasa (los penaltis sólo cuentan si hubo empate). `detalle` es
// opcional: { a: [ids], b: [ids] } con los jugadores que marcaron en el cruce
// jugado de verdad, para que la tabla de goleadores los sume a ellos.
export function cerrarCruce(champ, tie, pa, pb, azar = Math.random, detalle = null) {
  if (!tie) return null;
  tie.pa = pa | 0;
  tie.pb = pb | 0;
  if (tie.gl === tie.gv) {
    tie.pen = true;
    if (tie.pa === tie.pb) tie.pb = tie.pa + 1;
    tie.ganador = tie.pa > tie.pb ? tie.a : tie.b;
  } else {
    tie.pen = false;
    tie.ganador = tie.gl > tie.gv ? tie.a : tie.b;
  }
  if (detalle) {
    anotarGolesExactos(champ.goleadores, tie.a, detalle.a, azar, tie.gl);
    anotarGolesExactos(champ.goleadores, tie.b, detalle.b, azar, tie.gv);
  } else {
    anotarGoles(champ.goleadores, tie.a, tie.gl, azar);
    anotarGoles(champ.goleadores, tie.b, tie.gv, azar);
  }
  return tie;
}

// Juega un cruce entero de forma simulada (con penaltis si acaba en empate).
export function jugarCruce(champ, ronda, indice, azar = Math.random) {
  const tie = champ.cuadro[ronda] ? champ.cuadro[ronda][indice] : null;
  if (!tie || tie.ganador) return tie;
  const local = equipoPorId(tie.a);
  const visita = equipoPorId(tie.b);
  if (!local || !visita) return null;
  const marcador = marcadorSimulado(local, visita, azar);
  tie.gl = marcador[0];
  tie.gv = marcador[1];
  let pa = 0;
  let pb = 0;
  if (tie.gl === tie.gv) {
    const tanda = penalesSimulados(azar);
    pa = tanda.pa;
    pb = tanda.pb;
  }
  return cerrarCruce(champ, tie, pa, pb, azar);
}

// Simula los cruces de una ronda que aún no se han jugado; `excepto` deja
// fuera el del jugador, que lo juega él.
export function simularRonda(champ, ronda, azar = Math.random, excepto = -1) {
  const cruces = champ.cuadro[ronda] || [];
  cruces.forEach((tie, i) => {
    if (i === excepto) return;
    if (!tie || tie.ganador) return;
    jugarCruce(champ, ronda, i, azar);
  });
  return cruces;
}

export function rondaCompleta(champ, ronda) {
  const cruces = champ.cuadro[ronda] || [];
  return cruces.length > 0 && cruces.every((t) => t && t.ganador);
}

export function ganadoresDe(champ, ronda) {
  return (champ.cuadro[ronda] || []).map((t) => (t ? t.ganador : null)).filter(Boolean);
}

// Los clubes que siguen vivos: los que juegan la ronda actual; si esa ronda ya
// está resuelta, los ganadores de la anterior (o el campeón).
export function clubesVivos(champ) {
  if (!champ) return [];
  if (champ.campeon) return [champ.campeon];
  const ronda = champ.ronda | 0;
  const pendientes = (champ.cuadro[ronda] || []).filter((t) => t && !t.ganador);
  if (pendientes.length) {
    const ids = [];
    pendientes.forEach((t) => {
      if (t.a) ids.push(t.a);
      if (t.b) ids.push(t.b);
    });
    return ids.filter((id, i) => ids.indexOf(id) === i);
  }
  // La ronda actual puede estar vacía: al pasar de ronda el cuadro de la
  // siguiente se crea sin cruces. En ese momento los que siguen vivos son los
  // ganadores de la ronda que se acaba de jugar, no una lista vacía (que era
  // lo que dejaba al míster que había ganado con el cartel de eliminado).
  if (!(champ.cuadro[ronda] || []).length && ronda > 0) return ganadoresDe(champ, ronda - 1);
  return ganadoresDe(champ, ronda);
}

export function estaVivo(champ, clubId) {
  return !!clubId && clubesVivos(champ).indexOf(clubId) !== -1;
}

// El cruce que le toca jugar al club del míster en la ronda actual, o null.
export function cruceDe(champ, clubId, ronda) {
  const fila = ronda === undefined ? champ.ronda | 0 : ronda;
  const cruces = champ.cuadro[fila] || [];
  for (let i = 0; i < cruces.length; i++) {
    const tie = cruces[i];
    if (tie && (tie.a === clubId || tie.b === clubId)) return { indice: i, tie: tie, ronda: fila };
  }
  return null;
}

// Simula todo lo que queda de torneo y deja el campeón puesto.
export function simularResto(champ, azar = Math.random) {
  if (!champ) return champ;
  let vueltas = 0;
  while (!champ.campeon && vueltas < 8) {
    vueltas++;
    const ronda = Math.min(champ.ronda | 0, RONDAS.length - 1);
    if (!champ.cuadro[ronda] || !champ.cuadro[ronda].length) break;
    simularRonda(champ, ronda, azar);
    if (ronda === RONDAS.length - 1) {
      champ.campeon = ganadoresDe(champ, ronda)[0] || null;
      break;
    }
    champ.cuadro[ronda + 1] = sortearRonda(ganadoresDe(champ, ronda), azar);
    champ.ronda = ronda + 1;
  }
  return champ;
}

export function nombreRonda(ronda) {
  const r = RONDAS[ronda | 0];
  return r ? r.nombre : 'Ronda';
}

// "2 - 1" o, si hubo tanda, "1 - 1 (4-3)".
export function marcadorTexto(tie) {
  if (!tie || tie.gl === null || tie.gl === undefined) return '—';
  if (tie.pen) return tie.gl + ' - ' + tie.gv + ' (' + tie.pa + '-' + tie.pb + ')';
  return tie.gl + ' - ' + tie.gv;
}
