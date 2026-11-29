// ---------------------------------------------------------------------------
//  EL PALMARÉS DE LOS CLUBES
//  Los trofeos de equipo se acumulan para siempre: cada vez que se cierra una
//  temporada, los 8 campeones de liga suman +1 Liga y el campeón de Europa suma
//  +1 Champions. Se guarda en una sola clave de localStorage, por club, y de ahí
//  sale la vitrina en miniatura de FICHAJES.
//
//  Los trofeos individuales (Balón de Oro y Bota de Oro) NO están aquí: son del
//  futbolista y viven en sus propios datos (ver plantillas.js), para que viajen
//  con él cuando lo fichan y desaparezcan cuando se retira.
// ---------------------------------------------------------------------------

import { EQUIPOS } from './ligasEquipos.js';

export const CLAVE_PALMARES = 'fifaToni.palmares.v1';

function vacio() {
  return { v: 1, sello: '', clubes: {} };
}

function normalizarClub(valor) {
  const ligas = Math.max(0, Math.round(Number(valor && valor.ligas) || 0));
  const champions = Math.max(0, Math.round(Number(valor && valor.champions) || 0));
  return { ligas, champions };
}

// La lista entera, saneada: sólo clubes que existen y contadores de verdad.
// Nunca lanza; un navegador que no deja leer deja la vitrina vacía.
export function leerPalmares() {
  try {
    const bruto = localStorage.getItem(CLAVE_PALMARES);
    if (!bruto) return vacio();
    const datos = JSON.parse(bruto);
    if (!datos || typeof datos !== 'object') return vacio();
    const conocidos = new Set(EQUIPOS.map((e) => e.id));
    const clubes = {};
    const guardados = datos.clubes && typeof datos.clubes === 'object' ? datos.clubes : {};
    Object.keys(guardados).forEach((id) => {
      if (!conocidos.has(id)) return;
      const limpio = normalizarClub(guardados[id]);
      if (limpio.ligas || limpio.champions) clubes[id] = limpio;
    });
    return { v: 1, sello: typeof datos.sello === 'string' ? datos.sello : '', clubes };
  } catch (err) {
    return vacio();
  }
}

function guardar(datos) {
  try {
    localStorage.setItem(CLAVE_PALMARES, JSON.stringify(datos));
  } catch (err) { /* sin sitio o sin permiso: la vitrina no crece, pero el juego sigue */ }
  return datos;
}

// Lo que ha ganado un club: { ligas, champions }.
export function titulosDeClub(clubId) {
  const datos = leerPalmares();
  return normalizarClub(datos.clubes[String(clubId || '')]);
}

// Suma los trofeos de una temporada cerrada. `sello` es el de la temporada: si
// ya se apuntó esa misma, no se suma otra vez (volver al cierre no infla nada).
// Devuelve { ok, datos }: ok=false cuando la temporada ya estaba contada.
export function sumarTitulos({ campeones = [], campeon = '', sello = '' } = {}) {
  const datos = leerPalmares();
  const marca = String(sello || '');
  if (marca && datos.sello === marca) return { ok: false, datos };
  const suma = (id, campo) => {
    const clave = String(id || '');
    if (!clave) return;
    const antes = normalizarClub(datos.clubes[clave]);
    const despues = { ligas: antes.ligas, champions: antes.champions };
    despues[campo] += 1;
    datos.clubes[clave] = despues;
  };
  (Array.isArray(campeones) ? campeones : []).forEach((id) => suma(id, 'ligas'));
  if (campeon) suma(campeon, 'champions');
  datos.sello = marca;
  return { ok: true, datos: guardar(datos) };
}
