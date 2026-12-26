// ---------------------------------------------------------------------------
//  Entry point: sizes the canvas for the screen, wires the menus and the
//  buttons, runs the frame loop, and offers two scripted entry points for
//  checking the build - ?screenshot (starts a match straight away so a picture
//  can be taken) and ?selftest (drives the game and prints a JSON report).
// ---------------------------------------------------------------------------

import { CFG, TEAM_PRESETS, clamp } from './config.js';
import { Input } from './input.js';
import { StadiumAudio } from './audio.js';
import { Game } from './game.js';
import { shade } from './view.js';
import { LIGAS, ligaPorId, equiposDeLiga, equipoPorId, indiceDeLiga, jugadoresDe, EQUIPOS, presupuestoOficial } from './ligasEquipos.js';
import { pintarBandera, pintarCamiseta, pintarEscudo, pintarBufanda, pintarFichaje } from './escudos.js';
import { pintarTrofeo, pintarFiesta, cargarCara } from './trofeos.js';
import { PresentacionFichaje } from './presentacion.js';
// La gala de fin de temporada (Balón de Oro y Bota de Oro): quién gana, el
// palmarés guardado en localStorage y el dibujo del trofeo, la bota y el confeti.
import {
  elegirGanadores, fichaDeGanador, anotarGalardones, leerGalardones,
  pintarFondoGala, pintarBalonDeOro, pintarBotaDeOro
} from './gala.js';
// El cajón de las temporadas: cada campaña cerrada se guarda para siempre en
// localStorage y el HISTORIAL del menú la cuenta (src/historial.js).
import { anotarTemporada, pintarHistorial } from './historial.js';
// LEYENDAS: el Salón de la Fama (los que se retiran con Balón o Bota de Oro) y
// los récords históricos de goles, cada uno con su clave nueva de localStorage.
import {
  archivarLeyendas, asegurarRecords, anotarRecordsDeTemporada, pintarLeyendas
} from './leyendas.js';
// El palmarés de los clubs: las Ligas y las Champions que ha ganado cada uno,
// acumuladas temporada a temporada (src/palmares.js), y la vitrina en miniatura
// que las enseña, reutilizando los trofeos oficiales de src/trofeos.js.
import { titulosDeClub, sumarTitulos } from './palmares.js';
import {
  vitrinaDeTrofeos, insigniasDeJugador, dibujarBalonMini, dibujarBotaMini
} from './vitrina.js';
import {
  JORNADAS, formaDe, crearTemporada, crearPlantilla, cargarTemporada, guardarTemporada,
  jugarJornada, tablaDe, partidosDe, campeonesDe, rivalDe, partidoDe,
  titularesDe, banquilloDe, cambiarForma, cambiarTitular, sincronizarPlantilla,
  tablaGoleadores, asegurarGoleadores, olvidarPlantillas,
  potencialDePlantilla
} from './temporada.js';
import {
  RONDAS, crearChampions, clasificadosDe, sortearOctavos, sortearRonda,
  simularRonda, ganadoresDe, clubesVivos, estaVivo, cruceDe, cerrarCruce,
  marcadorTexto, nombreRonda
} from './champions.js';
// Las plantillas de club (titulares, reservas, canteranos, alineación y
// presupuesto) viven en un módulo aparte que guarda todo en localStorage, para
// que FICHAJES y la TEMPORADA lean siempre lo mismo.
import {
  plantillaDeClub, potencialDeClub, presupuestoDe, intercambiarJugador,
  fijarTitulares, generarCanterano, renombrarCanterano, nombreDelClub,
  onceDeClub,
  COSTE_CANTERANO, traspasar, despedirJugador, precioDeJugador, puedeVender,
  joyasDe, renovarJoyas, ficharJoya, renombrarJoya, renombrarJugador,
  presupuestosDeTodos, selloDeTemporada, repartirPremios, avanzarAnoDeJugadores,
  etiquetaDeAno, esUltimaTemporada, TEMPORADAS_CARRERA,
  anotarTrofeoDeJugador,
  inyectarPresupuesto,
  PREMIO_DESPIDO, MINIMO_JUGADORES
} from './plantillas.js';

// Any error thrown while the page loads or runs is reported to the console, so
// a scripted check can see it.
window.addEventListener('error', (e) => {
  console.error('GAME-ERROR', e.message, e.filename, e.lineno);
  window.__lastError = e.message + ' @' + e.filename + ':' + e.lineno;
});
window.addEventListener('unhandledrejection', (e) => {
  console.error('GAME-ERROR-PROMISE', String(e.reason));
  window.__lastError = 'promise: ' + String(e.reason);
});

const params = new URLSearchParams(location.search);
const SCREENSHOT = params.has('screenshot') || params.has('shot');
const SELFTEST = params.has('selftest') || params.has('self-test');
const SIM = params.has('sim');

const canvas = document.getElementById('game');
const input = new Input();
const audio = new StadiumAudio();
const game = new Game(canvas, input, audio);
input.attach(document);
input.onAnyInput = () => audio.unlock();

// ---------------------------------------------------------------- the screen
let cssW = 0;
let cssH = 0;
function fitCanvas() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const rect = canvas.parentElement
    ? canvas.parentElement.getBoundingClientRect()
    : { width: window.innerWidth, height: window.innerHeight };
  cssW = Math.max(320, Math.round(rect.width));
  cssH = Math.max(240, Math.round(rect.height));
  canvas.width = Math.round(cssW * dpr);
  canvas.height = Math.round(cssH * dpr);
  canvas.style.width = cssW + 'px';
  canvas.style.height = cssH + 'px';
  game.resize(cssW, cssH);
  game.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
window.addEventListener('resize', fitCanvas);
window.addEventListener('orientationchange', () => setTimeout(fitCanvas, 120));
fitCanvas();

// -------------------------------------------------------------- team choice
const selection = {
  home: { name: TEAM_PRESETS[0].name, colour: TEAM_PRESETS[0].kit.shirt },
  away: { name: TEAM_PRESETS[1].name, colour: TEAM_PRESETS[1].kit.shirt }
};

function isLight(hex) {
  const c = hex.replace('#', '');
  const r = parseInt(c.slice(0, 2), 16);
  const g = parseInt(c.slice(2, 4), 16);
  const b = parseInt(c.slice(4, 6), 16);
  return (r * 0.299 + g * 0.587 + b * 0.114) > 165;
}

function buildKit(colour, keeperColour, equipo) {
  const light = isLight(colour);
  const keeper = keeperColour || (light ? '#3a3f4a' : '#39d98a');
  // El patrón de la camiseta es el del club de verdad (franjas, media camiseta,
  // mangas de otro color...) y lo pinta el mismo dibujo que las tarjetas del
  // carrusel y la camiseta del fichaje. Sin club guardado, la camiseta es lisa.
  const patron = equipo && equipo.patron ? equipo.patron : 'lisa';
  const segundo = equipo && equipo.colorSecundario ? equipo.colorSecundario : (light ? '#20242c' : '#ffffff');
  return {
    shirt: colour,
    shirtDark: shade(colour, -0.30),
    shirt2: segundo,
    shirt3: (equipo && equipo.colorTercero) || null,
    sleeve: patron === 'mangasContrastadas' ? segundo : null,
    patron,
    detalle: (equipo && equipo.detalle) || null,
    banda: (equipo && equipo.banda) || null,
    trim: light ? '#22262e' : '#ffffff',
    shorts: light ? '#2b2f38' : '#f4f6f8',
    socks: colour,
    keeper
  };
}

// ------------------------------------- equipación negra del rival si hay lío
// Dos camisetas se confunden cuando su color primario es de la misma familia:
// rojo contra rojo (Milan y Roma, Arsenal y United), blanco contra blanco
// (Madrid y Sevilla), azul contra azul. Antes se comparaba canal a canal y sólo
// saltaba con tonos casi idénticos; ahora manda la familia de color, que junta
// todos los rojos, granates y rojinegros, todos los blancos y cremas y todos
// los azules y celestes. Si los dos equipos son de la misma familia, el rival
// juega de negro (#111111, ribetes dorados y grises, tela lisa) para que en el
// campo se distinga a simple vista quién es de cada equipo. Si no chocan, lleva
// su camiseta de siempre, con su patrón.
function rgbDe(hex) {
  const limpio = String(hex || '').replace('#', '').trim();
  if (limpio.length === 3) {
    return {
      r: parseInt(limpio[0] + limpio[0], 16),
      g: parseInt(limpio[1] + limpio[1], 16),
      b: parseInt(limpio[2] + limpio[2], 16)
    };
  }
  if (limpio.length < 6) return null;
  const r = parseInt(limpio.slice(0, 2), 16);
  const g = parseInt(limpio.slice(2, 4), 16);
  const b = parseInt(limpio.slice(4, 6), 16);
  if (isNaN(r) || isNaN(g) || isNaN(b)) return null;
  return { r, g, b };
}

// La familia de un color. Dos equipos de la misma familia se confunden en el
// campo aunque no gasten el mismo tono: todos los rojos, granates y rojinegros
// (Milan, Roma, Arsenal, Manchester United, Liverpool, Bayern, Atlético,
// Athletic) son "roja"; todos los blancos y cremas, "blanca"; todos los azules,
// celestes y marinos, "azul"; y lo mismo con verdes, amarillos, naranjas y
// morados. Se mira el tono, cuánto color tiene y su luz.
function familiaDeColor(color) {
  const c = rgbDe(color);
  if (!c) return null;
  const r = c.r / 255, g = c.g / 255, b = c.b / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const luz = (max + min) / 2;
  const croma = max - min;
  if (luz >= 0.86 && croma <= 0.25) return 'blanca';        // blancos y cremas
  if (luz <= 0.20 && croma <= 0.16) return 'negra';         // negros
  if (luz <= 0.12) return 'negra';                          // negros con un punto de color
  if (croma <= 0.06) return luz >= 0.82 ? 'blanca' : 'gris';
  const sat = luz > 0.5 ? croma / (2 - max - min) : croma / (max + min);
  if (sat <= 0.18) return luz >= 0.78 ? 'blanca' : 'gris';  // grises y casi grises
  let tono;
  if (max === r) tono = 60 * (((g - b) / croma) % 6);
  else if (max === g) tono = 60 * ((b - r) / croma + 2);
  else tono = 60 * ((r - g) / croma + 4);
  if (tono < 0) tono += 360;
  if (tono >= 325 || tono <= 22) return 'roja';             // rojos, granates, claretes
  if (tono <= 40) return 'naranja';
  if (tono <= 70) return 'amarilla';
  if (tono <= 175) return 'verde';
  if (tono <= 260) return 'azul';                           // azules, celestes, marinos
  return 'morada';
}

function coloresParecidos(uno, otro) {
  // Primero, por familia: dos rojos chocan aunque uno sea escarlata y el otro
  // granate. Si alguno no se puede leer como color, se cae al cálculo de
  // siempre: cuánto se separan los dos, canal a canal.
  const fa = familiaDeColor(uno);
  const fb = familiaDeColor(otro);
  if (fa && fb) return fa === fb;
  const a = rgbDe(uno);
  const b = rgbDe(otro);
  if (!a || !b) return String(uno || '').toLowerCase() === String(otro || '').toLowerCase();
  const dr = a.r - b.r;
  const dg = a.g - b.g;
  const db = a.b - b.b;
  // Menos de ~30 puntos por canal: el ojo no los separa a la distancia de juego.
  return dr * dr + dg * dg + db * db <= 2700;
}

// La segunda equipación: camiseta negra lisa, con un dorado discreto en los
// ribetes. Mismas piezas que buildKit, para que el dibujo no eche nada en falta.
function kitNegro() {
  return {
    shirt: '#111111',
    shirtDark: '#0a0a0a',
    shirt2: '#3a3f4a',
    shirt3: null,
    sleeve: null,
    patron: 'lisa',
    detalle: null,
    banda: null,
    trim: '#c9a227',
    shorts: '#151515',
    socks: '#111111',
    keeper: '#39d98a'
  };
}

// La otra equipación de emergencia, para cuando el de casa ya juega de negro:
// blanca lisa, con gris para los ribetes. Mismas piezas que kitNegro.
function kitBlanco() {
  return {
    shirt: '#f4f6f8',
    shirtDark: '#d8dde4',
    shirt2: '#9aa3b0',
    shirt3: null,
    sleeve: null,
    patron: 'lisa',
    detalle: null,
    banda: null,
    trim: '#5c6470',
    shorts: '#22262e',
    socks: '#f4f6f8',
    keeper: '#39d98a'
  };
}

// La camiseta del rival para ESTE partido: la suya, salvo que su color primario
// choque con el del equipo de casa. Se decide antes de dibujar a nadie, así que
// el cambio vale sólo para el partido y el club sigue con sus colores guardados.
function kitDeRival(colorCasa, colorRival, equipoRival, colorPortero) {
  if (coloresParecidos(colorCasa, colorRival)) {
    // La equipación de emergencia del rival es la negra. Si el que juega de
    // local ya sale de negro (Newcastle, Leverkusen...), la negra no separaría
    // nada de nada: en ese caso el rival se pone la blanca lisa.
    return familiaDeColor(colorCasa) === 'negra' ? kitBlanco() : kitNegro();
  }
  const portero = colorPortero || (equipoRival && equipoRival.colorSecundario) || '#ffffff';
  return buildKit(colorRival, portero, equipoRival);
}

function crestFor(colour, shapeIndex) {
  const shapes = ['stripe', 'ring', 'chevron', 'dot'];
  return {
    bg: colour,
    fg: isLight(colour) ? '#20242c' : '#ffffff',
    shape: shapes[shapeIndex % shapes.length]
  };
}

const menu = document.getElementById('menu');
const pausePanel = document.getElementById('pause');
const overPanel = document.getElementById('over');

// Un amistoso suelto (y el atajo de ?selftest) juega con la camiseta del club
// del míster si ya hay uno; si no, con los colores de siempre. Antes esto se
// elegía en FICHAJES con el selector de camisetas, que ya no existe.
function startGame() {
  audio.unlock();
  musicStop();                 // silence for the whole match: no music over the game sounds
  // Si el míster ya fichó por un club, el equipo de casa juega con esa camiseta:
  // sus dos colores y su patrón, igual que en el carrusel de clubes.
  const equipoCasa = clubActual();
  const camisetaCasa = equipoCasa ? equipoCasa.colorPrimario : selection.home.colour;
  const homeKit = buildKit(camisetaCasa, '#39d98a', equipoCasa);
  // Si los dos equipos salieran con el mismo color (o uno casi igual), el rival
  // se pone la negra y no hay manera de confundirlos.
  const awayKit = kitDeRival(camisetaCasa, selection.away.colour, null, '#ffca3a');
  game.startMatch({
    homeName: equipoCasa ? equipoCasa.nombre : selection.home.name,
    awayName: selection.away.name,
    homeKit,
    awayKit,
    homeCrest: crestFor(homeKit.shirt, 0),
    awayCrest: crestFor(awayKit.shirt, 1)
  });
  menu.hidden = true;
  pausePanel.hidden = true;
  overPanel.hidden = true;
  hideIntro();                 // whatever screen we came from, the match is not covered
  closePanels();
  closeCoach();                // ... and the coach creator is put away
  partidoLiga = null;          // a friendly is not a league fixture
  partidoChamp = null;
  cerrarTemporada();
  cerrarChampions();
  state = 'playing';
}

function openMenu() {
  state = 'menu';
  hideIntro();                 // the intro belongs to the very first opening
  closePanels();
  closeCoach();                // coming back leaves the coach creator behind
  partidoLiga = null;          // y la temporada, a salvo en el navegador
  partidoChamp = null;
  cerrarTemporada();
  cerrarChampions();
  menu.hidden = false;
  pausePanel.hidden = true;
  overPanel.hidden = true;
  game.phase = 'menu';
  audio.ambienteOff();         // leaving the match: the stadium falls silent too
  document.getElementById('overTitle').textContent = '';
  musicPlay();                 // the menu has its own music, from the top
}

function pauseGame() {
  if (state !== 'playing') return;
  state = 'paused';
  input.releaseAll();
  pausePanel.hidden = false;
}

function resumeGame() {
  if (state !== 'paused') return;
  pausePanel.hidden = true;
  state = 'playing';
  last = performance.now();
}

let state = 'intro';

document.getElementById('startBtn')?.addEventListener('click', openCoach);
document.getElementById('resumeBtn')?.addEventListener('click', resumeGame);
document.getElementById('quitBtn')?.addEventListener('click', openMenu);
document.getElementById('againBtn')?.addEventListener('click', startGame);
document.getElementById('menuBtn')?.addEventListener('click', openMenu);
document.getElementById('pauseBtn')?.addEventListener('click', () => {
  if (state === 'paused') resumeGame(); else pauseGame();
});

const soundBtn = document.getElementById('soundBtn');
function refreshSound() {
  if (!soundBtn) return;
  soundBtn.textContent = audio.enabled ? '🔊 Sonido' : '🔇 Silencio';
  soundBtn.setAttribute('aria-pressed', String(audio.enabled));
}
soundBtn?.addEventListener('click', () => {
  audio.unlock();
  audio.setEnabled(!audio.enabled);
  refreshSound();
  musicSync();                 // the music obeys the same button as the game sound
});
refreshSound();

// Phones only allow audio to start from a real touch: any tap inside the menu
// retries it, which costs nothing when it is already playing. Tapping EMPEZAR
// TEMPORADA is left out, so the music cannot blip before the match silences it.
window.addEventListener('pointerdown', (e) => {
  if (state !== 'menu' && state !== 'panel' && state !== 'temporada' && state !== 'champions') return;
  if (e.target && e.target.closest && e.target.closest('#startBtn')) return;
  musicPlay();
}, { passive: true });

// ------------------------------------------------- 1-2. la entrada y el vídeo
// A black screen with one button, then the 22-second film full screen, then the
// night menu. The black screen is not decoration: a real tap from the person is
// the one thing that lets a browser play a video WITH SOUND, so the film can
// only start from inside that click.
const introEl = document.getElementById('intro');
const filmEl = document.getElementById('introFilm');
const introVideo = document.getElementById('introVideo');
const enterBtn = document.getElementById('enterBtn');
const skipBtn = document.getElementById('skipBtn');
const signingsPanel = document.getElementById('signings');
const historyPanel = document.getElementById('history');
// ------------------------------------------------- 1b. música de los menús
// The music belongs to the menus alone: it loops while the person moves between
// the menu, FICHAJES and HISTORIAL, and it stops dead when a match starts so it
// never mixes with the crowd and the kicks. Back in the menu, it starts again
// from the top.
const menuMusic = document.getElementById('menuMusic');
const MENU_MUSIC_VOLUME = 0.55;

function musicPlay() {
  // En las pantallas de la Champions manda el himno, no la música de los menús.
  if (state === 'champions') {
    if (menuMusic) {
      try { menuMusic.pause(); } catch (e) { /* was not playing */ }
      try { menuMusic.currentTime = 0; } catch (e) { /* not loaded yet */ }
    }
    champMusicPlay();
    return;
  }
  champMusicStop();                // el himno no suena fuera de la Champions
  if (!menuMusic || !audio.enabled) return;
  menuMusic.loop = true;
  menuMusic.muted = false;
  menuMusic.volume = MENU_MUSIC_VOLUME;
  const started = menuMusic.play();
  // Before the first tap a browser may refuse to play: that is not an error,
  // the next tap inside the menu starts it again.
  if (started && started.catch) started.catch(() => {});
}

function musicStop() {
  champMusicStop();
  if (!menuMusic) return;
  try { menuMusic.pause(); } catch (e) { /* was not playing */ }
  try { menuMusic.currentTime = 0; } catch (e) { /* not loaded yet */ }
}

// --------------------------------------------- 1b bis. el himno de la Champions
// The Champions screens carry their own anthem: the sound track of the film
// that opens the draw. It loops while the person moves through the draw, the
// bracket, the round results and the scorers, it is cut the moment a match
// starts (the walk into the stadium), and it starts again on the way back.
const champMusic = document.getElementById('champMusic');
const CHAMP_MUSIC_VOLUME = 0.55;
let champRetry = null;

function champMusicPlay() {
  if (!champMusic || !audio.enabled) return;
  champMusic.loop = true;
  champMusic.muted = false;
  champMusic.volume = CHAMP_MUSIC_VOLUME;
  const started = champMusic.play();
  // A phone may refuse this first automatic play: the next tap retries it.
  if (started && started.catch) {
    started.catch(() => {
      if (champRetry) return;
      champRetry = () => {
        champRetry = null;
        if (!champMusic || !champMusic.paused) return;
        const again = champMusic.play();
        if (again && again.catch) again.catch(() => {});
      };
      document.addEventListener('pointerdown', champRetry, { once: true });
    });
  }
}

function champMusicStop() {
  if (champRetry) {
    document.removeEventListener('pointerdown', champRetry);
    champRetry = null;
  }
  if (!champMusic) return;
  try { champMusic.pause(); } catch (e) { /* no estaba sonando */ }
  try { champMusic.currentTime = 0; } catch (e) { /* todavía no ha cargado */ }
}

// The sound button turns the music off and on with the rest of the game.
function musicSync() {
  const enMenu = state === 'menu' || state === 'panel' || state === 'temporada' || state === 'champions';
  if (audio.enabled && enMenu) musicPlay();
  else musicStop();
}

// ------------------------------------------------- 1c. la música de la firma
// The signing film and the SPORT front page share one cue: it starts at second
// 0 of the presentation, runs on while the newspaper is on screen, and is cut
// back to the beginning the moment the person leaves (CONTINUAR A LA TEMPORADA
// or Saltar), so the next signing starts from the top.
const prensaMusic = document.getElementById('prensaMusic');
const PRENSA_VOLUME = 0.7;
let prensaRetry = null;

function prensaPlay() {
  if (!prensaMusic || !audio.enabled) return;
  prensaMusic.loop = true;
  prensaMusic.muted = false;
  prensaMusic.volume = PRENSA_VOLUME;
  try { prensaMusic.currentTime = 0; } catch (e) { /* todavía no ha cargado */ }
  const started = prensaMusic.play();
  // A browser may refuse this first automatic play. The next tap retries it
  // instead of leaving the scene silent for good.
  if (started && started.catch) {
    started.catch(() => {
      if (prensaRetry) return;
      prensaRetry = () => {
        prensaRetry = null;
        if (!prensaMusic || !prensaMusic.paused) return;
        const again = prensaMusic.play();
        if (again && again.catch) again.catch(() => {});
      };
      document.addEventListener('pointerdown', prensaRetry, { once: true });
    });
  }
}

function prensaStop() {
  if (prensaRetry) {
    document.removeEventListener('pointerdown', prensaRetry);
    prensaRetry = null;
  }
  if (!prensaMusic) return;
  try { prensaMusic.pause(); } catch (e) { /* no estaba sonando */ }
  try { prensaMusic.currentTime = 0; } catch (e) { /* no ha cargado */ }
}

let introWatchdog = 0;

function hideIntro() {
  clearTimeout(introWatchdog);
  if (introEl) introEl.hidden = true;
  if (filmEl) filmEl.hidden = true;
  if (introVideo) {
    try { introVideo.pause(); } catch (e) { /* nothing to pause yet */ }
  }
}

// The film ended, or the person pressed Saltar intro: straight to the menu.
function finishIntro() {
  hideIntro();
  openMenu();
}

function playIntro() {
  audio.unlock();
  if (!introVideo) { finishIntro(); return; }
  if (introEl) introEl.hidden = true;
  if (filmEl) filmEl.hidden = false;
  state = 'film';
  try { introVideo.currentTime = 0; } catch (e) { /* not loaded yet */ }
  introVideo.muted = false;
  introVideo.volume = 1;
  const started = introVideo.play();
  if (started && started.catch) {
    started.catch(() => {
      // Some browsers still refuse the sound. Play it silent rather than leave
      // the person looking at a black screen, and the menu comes afterwards.
      introVideo.muted = true;
      const again = introVideo.play();
      if (again && again.catch) again.catch(() => finishIntro());
    });
  }
  // If nothing at all has been drawn a few seconds later (a broken file, a
  // browser that won't start it), the menu takes over instead of a black screen.
  clearTimeout(introWatchdog);
  introWatchdog = setTimeout(() => {
    if (state === 'film' && (introVideo.paused || introVideo.readyState < 2)) finishIntro();
  }, 6000);
}

function closePanels() {
  if (signingsPanel) signingsPanel.hidden = true;
  if (historyPanel) historyPanel.hidden = true;
  const leyendas = document.getElementById('legends');
  if (leyendas) leyendas.hidden = true;
  // El panel de la Inyección Económica vive encima de FICHAJES: si se cierra la
  // pantalla, se cierra él también para que no quede flotando sobre el menú.
  const inyeccion = document.getElementById('inyeccionDialog');
  if (inyeccion) inyeccion.hidden = true;
}

// FICHAJES and HISTORIAL are provisional pages for now: a card and a VOLVER.
function showPanel(which) {
  hideIntro();
  menu.hidden = true;
  pausePanel.hidden = true;
  overPanel.hidden = true;
  if (signingsPanel) signingsPanel.hidden = which !== 'signings';
  if (historyPanel) historyPanel.hidden = which !== 'history';
  const leyendas = document.getElementById('legends');
  if (leyendas) leyendas.hidden = which !== 'legends';
  if (which === 'signings') renderFichajes();   // el explorador de las 8 ligas
  if (which === 'history') pintarHistorialTemporadas();   // todas las temporadas jugadas
  if (which === 'legends') pintarLeyendasPantalla();      // el Salón y los récords
  state = 'panel';
  musicPlay();                 // FICHAJES and HISTORIAL keep the menu music going
  audio.ui();
}

// LEYENDAS: el Salón de la Fama y los récords de goles, tal y como estén ahora
// mismo en el guardado (las claves nuevas se estrenan con lo ya jugado).
function pintarLeyendasPantalla() {
  try {
    pintarLeyendas({
      subtitulo: document.getElementById('legendsSubtitulo'),
      salon: document.getElementById('legendsSalon'),
      salonVacio: document.getElementById('legendsSalonVacio'),
      records: document.getElementById('legendsRecords')
    });
  } catch (err) {
    console.warn('LEYENDAS: no se pudo pintar el Salón', err);
  }
}

enterBtn?.addEventListener('click', playIntro);
skipBtn?.addEventListener('click', finishIntro);
if (introVideo) {
  introVideo.addEventListener('ended', () => { if (state === 'film') finishIntro(); });
  introVideo.addEventListener('error', () => finishIntro());   // missing or unreadable file
  introVideo.addEventListener('playing', () => clearTimeout(introWatchdog));
}
document.getElementById('signingsBtn')?.addEventListener('click', () => showPanel('signings'));
document.getElementById('historyBtn')?.addEventListener('click', () => showPanel('history'));
document.getElementById('legendsBtn')?.addEventListener('click', () => showPanel('legends'));
document.getElementById('signingsBack')?.addEventListener('click', () => openMenu());
document.getElementById('historyBack')?.addEventListener('click', () => openMenu());
document.getElementById('histVacioBtn')?.addEventListener('click', () => openMenu());
document.getElementById('legendsBack')?.addEventListener('click', () => openMenu());
document.getElementById('legendsVolver')?.addEventListener('click', () => openMenu());

// ------------------------------- REINICIAR TODO: el botón discreto del menú
// Pregunta antes de borrar nada y, si se confirma, vacía todo el guardado del
// juego y recarga la página, que arranca otra vez como el primer día.
function abrirReiniciar() {
  const caja = document.getElementById('resetDialog');
  if (!caja) return;
  caja.hidden = false;
  try { audio.ui(); } catch (e) { /* sin sonido se abre igual */ }
  const si = document.getElementById('resetYesBtn');
  if (si && typeof si.focus === 'function') si.focus();
}

function cerrarReiniciar() {
  const caja = document.getElementById('resetDialog');
  if (caja) caja.hidden = true;
  try { audio.ui(); } catch (e) { /* nada que parar */ }
}

function borrarTodoElJuego() {
  try { localStorage.clear(); } catch (err) { /* si no deja, se recarga igual */ }
  try {
    // La recarga desde cero: sin caché vieja del service worker si se puede.
    window.location.reload();
  } catch (err) { /* nada más que hacer */ }
}

document.getElementById('resetBtn')?.addEventListener('click', abrirReiniciar);
document.getElementById('resetNoBtn')?.addEventListener('click', cerrarReiniciar);
document.getElementById('resetYesBtn')?.addEventListener('click', borrarTodoElJuego);
document.getElementById('resetDialog')?.addEventListener('click', (ev) => {
  // Tocar fuera de la tarjeta también cancela: nunca borra sin querer.
  if (ev.target && ev.target.id === 'resetDialog') cerrarReiniciar();
});
window.addEventListener('keydown', (ev) => {
  const caja = document.getElementById('resetDialog');
  if (!caja || caja.hidden) return;
  if (ev.key === 'Escape') cerrarReiniciar();
});

// ------------------------------- FICHAJES: el explorador de las 8 ligas
// Ocho banderas, ocho clubes por liga con su camiseta y su Potencial Total, y
// al tocar un club se abre su plantilla: los siete con su puesto (POR, DEF,
// MED, DEL) y su media (50, 75, 90 o 100).
const fichBandera = document.getElementById('fichBandera');
const fichLigaNombre = document.getElementById('fichLigaNombre');
const fichClubes = document.getElementById('fichClubes');
const fichPlantilla = document.getElementById('fichPlantilla');
const fichJoyas = document.getElementById('fichJoyas');
const fichJoyasNota = document.getElementById('fichJoyasNota');
const fichJoyasRenovar = document.getElementById('fichJoyasRenovar');
let fichLigaIndex = 0;
let fichClub = null;
let fichElegido = null;      // { id, titular, hueco } elegido para cambiar en FICHAJES
let fichMercadoTexto = '';   // el último traspaso o despido, para contarlo en la ficha

// Las joyas y la temporada van de la mano: cada temporada nueva trae su sello y
// con él cuatro joyas nuevas. Sin temporada empezada el escaparate es "libre".
function etiquetaJoyas() {
  if (temporada && temporada.sello) return String(temporada.sello);
  return '';
}

function renderFichajes() {
  const liga = LIGAS[fichLigaIndex] || LIGAS[0];
  if (!liga) return;
  pintarBandera(fichBandera, liga.bandera);
  if (fichLigaNombre) fichLigaNombre.textContent = liga.nombre;
  if (fichClubes) {
    fichClubes.innerHTML = '';
    equiposDeLiga(liga.id).forEach((equipo) => {
      const carta = document.createElement('button');
      carta.type = 'button';
      carta.className = 'clubCard' + (fichClub === equipo.id ? ' clubElegido' : '');
      carta.dataset.club = equipo.id;
      carta.setAttribute('aria-label', 'Ver la plantilla de ' + equipo.nombre);

      const camiseta = document.createElement('canvas');
      camiseta.width = 180;
      camiseta.height = 180;
      camiseta.className = 'clubCamiseta';
      camiseta.setAttribute('aria-hidden', 'true');
      pintarCamiseta(camiseta, equipo);

      const nombre = document.createElement('span');
      nombre.className = 'clubNombre';
      nombre.textContent = equipo.nombre;

      const pot = document.createElement('span');
      pot.className = 'fichPot';
      pot.textContent = 'Potencial ' + potencialDeClub(equipo.id);

      // El presupuesto oficial del club, con su moneda, debajo del Potencial.
      const pasta = document.createElement('span');
      pasta.className = 'fichPot fichPasta';
      pasta.textContent = '💰 ' + presupuestoDe(equipo.id);

      carta.appendChild(camiseta);

      // La vitrina, justo ENCIMA del nombre: una copa por Liga ganada y una
      // Orejona por Champions. Si el club no ha ganado nada, no se pone nada.
      const vitrina = vitrinaDeTrofeos(titulosDeClub(equipo.id), {
        ligaId: equipo.liga,
        club: equipo,
        alto: 20
      });
      if (vitrina) carta.appendChild(vitrina);

      carta.appendChild(nombre);
      carta.appendChild(pot);
      carta.appendChild(pasta);
      carta.addEventListener('click', () => {
        fichClub = fichClub === equipo.id ? null : equipo.id;
        fichElegido = null;
        audio.ui();
        renderFichajes();
      });
      fichClubes.appendChild(carta);
    });
  }
  pintarPlantillaFichajes();
  pintarJoyas();
}

function pintarPlantillaFichajes() {
  if (!fichPlantilla) return;
  fichPlantilla.innerHTML = '';
  const equipo = fichClub ? equipoPorId(fichClub) : null;
  if (!equipo) {
    const p = document.createElement('p');
    p.className = 'tag';
    p.textContent = 'Toca un club para ver sus siete titulares, sus reservas y su presupuesto.';
    fichPlantilla.appendChild(p);
    fichElegido = null;
    return;
  }
  const jugadores = plantillaDeClub(equipo.id);
  const cabeza = document.createElement('p');
  cabeza.className = 'fichCabeza';
  cabeza.textContent = equipo.nombre + ' · Potencial Total ' + potencialDeClub(equipo.id);
  fichPlantilla.appendChild(cabeza);

  // El presupuesto oficial, con su moneda, justo debajo del Potencial.
  const cuenta = document.createElement('p');
  cuenta.className = 'fichPresupuesto';
  cuenta.textContent = '💰 Presupuesto ' + jugadores.presupuesto;

  // Su vitrina, al lado del presupuesto: las copas que ha ganado este club.
  const vitrinaClub = vitrinaDeTrofeos(titulosDeClub(equipo.id), {
    ligaId: equipo.liga,
    club: equipo,
    alto: 20,
    clase: 'vitrinaClub'
  });
  if (vitrinaClub) cuenta.appendChild(vitrinaClub);
  fichPlantilla.appendChild(cuenta);

  // Cómo va el mercado aquí: si este club puede vender y cómo quedó lo último.
  const puedeSalir = jugadores.jugadores.length > MINIMO_JUGADORES;
  const regla = document.createElement('p');
  regla.className = 'fichRegla';
  regla.textContent = puedeSalir
    ? 'Cada jugador vale su nivel: FICHAR lo vende al club que elijas y DESPEDIR te da +' + PREMIO_DESPIDO + '.'
    : 'Tiene ' + jugadores.jugadores.length + ' jugadores: con ' + MINIMO_JUGADORES + ' o menos no se puede vender ni despedir.';
  fichPlantilla.appendChild(regla);
  if (fichMercadoTexto) {
    const aviso = document.createElement('p');
    aviso.className = 'fichMercadoAviso';
    aviso.textContent = fichMercadoTexto;
    fichPlantilla.appendChild(aviso);
  }

  // Primero los SIETE TITULARES: son los únicos que suman para el Potencial.
  const cabTitulares = document.createElement('p');
  cabTitulares.className = 'fichSeparacion';
  cabTitulares.textContent = 'Titulares (7) · los únicos que cuentan para el Potencial';
  fichPlantilla.appendChild(cabTitulares);
  const porId = new Map(jugadores.jugadores.map((j) => [j.id, j]));
  jugadores.titulares.forEach((id, hueco) => {
    const jugador = porId.get(id);
    if (jugador) fichPlantilla.appendChild(filaFichaje(equipo.id, jugador, true, hueco, puedeSalir));
  });

  // Y después los suplentes: los cuatro reservas y los canteranos que haya.
  const banquillo = jugadores.jugadores.filter((j) => jugadores.titulares.indexOf(j.id) === -1);
  const cabSuplentes = document.createElement('p');
  cabSuplentes.className = 'fichSeparacion';
  cabSuplentes.textContent = 'Suplentes (' + banquillo.length + ') · toca uno y luego un titular';
  fichPlantilla.appendChild(cabSuplentes);
  banquillo.forEach((jugador) => {
    fichPlantilla.appendChild(filaFichaje(equipo.id, jugador, false, -1, puedeSalir));
  });

  // La cantera: cuesta 50 y no se puede pulsar si el club no llega.
  const puede = jugadores.presupuesto >= COSTE_CANTERANO;
  const boton = document.createElement('button');
  boton.type = 'button';
  boton.className = 'fichCanteraBtn';
  boton.textContent = puede
    ? 'GENERAR CANTERANO (Coste: ' + COSTE_CANTERANO + ')'
    : 'GENERAR CANTERANO · Presupuesto insuficiente';
  boton.disabled = !puede;
  boton.addEventListener('click', () => abrirCantera(equipo.id));
  fichPlantilla.appendChild(boton);

  const nota = document.createElement('p');
  nota.className = 'fichCanteraNota';
  nota.textContent = puede
    ? 'Sorteo del 1 al 10: 1-5 nivel 50, 6-7 nivel 75, 8-9 nivel 90, 10 nivel 100.'
    : 'Presupuesto insuficiente: hacen falta ' + COSTE_CANTERANO + ' y quedan ' + jugadores.presupuesto + '.';
  fichPlantilla.appendChild(nota);
}

// Una línea de jugador en FICHAJES. Los titulares llevan su hueco para saber
// con quién se cambian; el lápiz de los canteranos deja cambiarles el nombre.
function filaFichaje(clubId, jugador, titular, hueco, puedeSalir) {
  const fila = document.createElement('div');
  fila.className = 'fichJugador fichBoton'
    + (titular ? ' fichTitular' : '')
    + (jugador.canterano ? ' fichCanterano' : '')
    + (esUltimaTemporada(jugador) ? ' fichFilaFinal' : '')
    + (fichElegido && fichElegido.id === jugador.id ? ' fichElegido' : '');
  fila.dataset.jugador = jugador.id;
  fila.tabIndex = 0;

  const rol = document.createElement('span');
  rol.className = 'fichRol';
  rol.textContent = ROL_CORTO[jugador.rol] || jugador.rol;

  const nombre = document.createElement('span');
  nombre.className = 'fichNombre' + (esUltimaTemporada(jugador) ? ' fichNombreFinal' : '');
  nombre.textContent = jugador.nombre;
  // El año de carrera, pegado al nombre: "Año 3/8". En el 8 se pone en rojo.
  const ano = document.createElement('span');
  ano.className = 'fichAno' + (esUltimaTemporada(jugador) ? ' fichAnoFinal' : '');
  ano.textContent = etiquetaDeAno(jugador.temporadasJugadas);
  if (esUltimaTemporada(jugador)) ano.title = 'Última temporada: se retira al acabar la campaña';
  nombre.appendChild(ano);
  // Y sus trofeos, justo al lado del nombre: un Balón de Oro por cada uno que
  // haya ganado y una Bota de Oro por cada Bota. Sin trofeos no se pone nada.
  const insignias = insigniasDeJugador(jugador);
  if (insignias) nombre.appendChild(insignias);

  const nivel = document.createElement('span');
  nivel.className = 'fichNivel';
  nivel.textContent = String(jugador.nivel);

  fila.appendChild(rol);
  fila.appendChild(nombre);
  fila.appendChild(nivel);

  if (jugador.canterano || jugador.fichado || jugador.joya) {
    const lapiz = document.createElement('button');
    lapiz.type = 'button';
    lapiz.className = 'fichLapiz';
    lapiz.title = 'Cambiar el nombre';
    lapiz.setAttribute('aria-label', 'Cambiar el nombre de ' + jugador.nombre);
    lapiz.textContent = '✎';
    lapiz.addEventListener('click', (ev) => {
      ev.stopPropagation();
      abrirRenombrar(clubId, jugador);
    });
    fila.appendChild(lapiz);
  }

  // El mercado: cada futbolista se puede vender a otro club por su nivel o
  // despedir por 20. Los botones paran el toque, que aquí sirve para cambiar.
  const acciones = document.createElement('div');
  acciones.className = 'fichAcciones';

  const fichar = document.createElement('button');
  fichar.type = 'button';
  fichar.className = 'fichAccion fichFichar';
  fichar.textContent = 'FICHAR (Coste: ' + precioDeJugador(jugador) + ')';
  if (!puedeSalir) {
    fichar.disabled = true;
    fichar.title = 'Su club necesita al menos ' + MINIMO_JUGADORES + ' jugadores';
  }
  fichar.addEventListener('click', (ev) => {
    ev.stopPropagation();
    abrirFichaje(clubId, jugador);
  });
  acciones.appendChild(fichar);

  const despedir = document.createElement('button');
  despedir.type = 'button';
  despedir.className = 'fichAccion fichDespedir';
  despedir.textContent = 'DESPEDIR (+' + PREMIO_DESPIDO + ')';
  if (!puedeSalir) {
    despedir.disabled = true;
    despedir.title = 'Su club necesita al menos ' + MINIMO_JUGADORES + ' jugadores';
  }
  despedir.addEventListener('click', (ev) => {
    ev.stopPropagation();
    abrirDespido(clubId, jugador);
  });
  acciones.appendChild(despedir);

  fila.appendChild(acciones);

  const tocar = () => tocarJugador(clubId, jugador.id, titular, hueco);
  fila.addEventListener('click', tocar);
  fila.addEventListener('keydown', (ev) => {
    if (ev.key === 'Enter' || ev.key === ' ' || ev.key === 'Spacebar') {
      ev.preventDefault();
      tocar();
    }
  });
  return fila;
}

// Un toque elige un jugador; el segundo lo cambia por el elegido. Vale para
// cualquier pareja: titular/titular cambian de sitio, y si el segundo viene del
// banquillo se sienta el que estaba. El Potencial se recalcula al momento.
function tocarJugador(clubId, jugadorId, titular, hueco) {
  const antes = fichElegido;
  if (!antes) {
    fichElegido = { id: jugadorId, titular: titular, hueco: hueco };
    audio.ui();
    pintarPlantillaFichajes();
    return;
  }
  if (antes.id === jugadorId) {
    fichElegido = null;
    pintarPlantillaFichajes();
    return;
  }
  let destino = -1;
  if (titular) destino = hueco;
  else if (antes.titular) destino = antes.hueco;
  if (destino < 0) {
    // los dos están en el banquillo: sólo cambia cuál está elegido
    fichElegido = { id: jugadorId, titular: titular, hueco: hueco };
    audio.ui();
    pintarPlantillaFichajes();
    return;
  }
  const once = intercambiarJugador(clubId, destino, jugadorId);
  fichElegido = null;
  if (once) audio.ui();
  renderFichajes();
}

// ------------------------------------------------ GENERAR CANTERANO (coste 50)
// La tarjeta vive fuera de las pantallas porque vale para FICHAJES y para la
// Plantilla de la temporada. Al pulsar GENERAR ya se cobran los 50 y el chaval
// queda guardado con un nombre inventado; GUARDAR CANTERANO sólo le pone el que
// escriba el míster, y si cierra la tarjeta se queda el inventado.
let canteraPendiente = null;

const cantera = document.getElementById('cantera');
const canteraTitulo = document.getElementById('canteraTitulo');
const canteraClub = document.getElementById('canteraClub');
const canteraSorteo = document.getElementById('canteraSorteo');
const canteraNombre = document.getElementById('canteraNombre');
const canteraGuardar = document.getElementById('canteraGuardar');
const canteraNota = document.getElementById('canteraNota');

function pintarCantera(datos) {
  canteraPendiente = datos;
  if (!cantera) return;
  const rol = ROL_CORTO[datos.jugador.rol] || datos.jugador.rol;
  const esJoya = datos.modo === 'joya';
  if (canteraTitulo) {
    canteraTitulo.textContent = esJoya
      ? 'Nombre de la joya'
      : (datos.modo === 'renombrar' ? 'Cambiar el nombre' : '¡Nuevo canterano!');
  }
  if (canteraClub) {
    canteraClub.textContent = esJoya
      ? 'Extranjero · todavía sin club'
      : nombreDelClub(datos.clubId);
  }
  if (canteraSorteo) {
    canteraSorteo.textContent = datos.modo === 'renombrar' || esJoya
      ? rol + ' · Nivel ' + datos.jugador.nivel
      : 'Salió un ' + datos.tirada + ' · ' + rol + ' · Nivel ' + datos.jugador.nivel;
    canteraSorteo.classList.toggle('canteraCrack', datos.jugador.nivel >= 90);
  }
  if (canteraNombre) canteraNombre.value = datos.jugador.nombre;
  if (canteraGuardar) canteraGuardar.textContent = esJoya ? 'GUARDAR NOMBRE' : 'GUARDAR JUGADOR';
  if (canteraNota) {
    canteraNota.textContent = esJoya
      ? 'El nombre se puede cambiar antes o después de ficharla.'
      : (datos.modo === 'renombrar'
        ? 'Ya está en la plantilla: cambia el nombre cuando quieras.'
        : 'Coste pagado: ' + COSTE_CANTERANO + ' de presupuesto.');
  }
  cantera.hidden = false;
  if (canteraNombre) {
    canteraNombre.focus();
    if (canteraNombre.select) canteraNombre.select();
  }
}

function cerrarCantera() {
  if (cantera) cantera.hidden = true;
  canteraPendiente = null;
}

function abrirCantera(clubId) {
  const resultado = generarCanterano(clubId);
  if (!resultado.ok) {
    if (plantCanteraNota) plantCanteraNota.textContent = 'Presupuesto insuficiente: hacen falta ' + COSTE_CANTERANO + '.';
    return;
  }
  audio.ui();
  pintarCantera({ modo: 'nuevo', clubId: clubId, jugador: resultado.jugador, tirada: resultado.tirada });
  renderFichajes();
  if (temporada) renderPlantilla();
}

function abrirRenombrar(clubId, jugador) {
  audio.ui();
  pintarCantera({ modo: 'renombrar', clubId: clubId, jugador: jugador });
}

if (canteraGuardar) {
  canteraGuardar.addEventListener('click', () => {
    if (!canteraPendiente) return;
    const escrito = canteraNombre ? canteraNombre.value : '';
    if (escrito && escrito.trim()) {
      if (canteraPendiente.modo === 'joya') renombrarJoya(canteraPendiente.indice, escrito);
      else renombrarJugador(canteraPendiente.clubId, canteraPendiente.jugador.id, escrito);
    }
    audio.ui();
    cerrarCantera();
    renderFichajes();
    if (temporada) renderPlantilla();
  });
}

if (canteraNombre) {
  // Mientras se escribe el nombre, el teclado no debe mover al jugador: el
  // manejador de la ventana no llega a ver las teclas.
  canteraNombre.addEventListener('keydown', (e) => {
    e.stopPropagation();
    if (e.key === 'Enter') {
      e.preventDefault();
      if (canteraGuardar) canteraGuardar.click();
    }
  });
  canteraNombre.addEventListener('keyup', (e) => e.stopPropagation());
}

if (cantera) {
  cantera.addEventListener('click', (e) => {
    if (e.target === cantera) cerrarCantera();
  });
}

// ------------------------------------------------ las 4 JOYAS EXTRANJERAS
// Cuatro extranjeros por temporada, uno por puesto. Se renombran, se fichan por
// su nivel y el escaparate siempre enseña cuatro: la que se va se sustituye.
function pintarJoyas() {
  if (!fichJoyas) return;
  fichJoyas.innerHTML = '';
  const lista = joyasDe(etiquetaJoyas());
  lista.forEach((joya, indice) => {
    const carta = document.createElement('div');
    carta.className = 'joyaCard' + (joya.nivel >= 90 ? ' joyaCrack' : '');

    const rol = document.createElement('p');
    rol.className = 'joyaRol';
    rol.textContent = 'EXTRANJERO · ' + (ROL_CORTO[joya.rol] || joya.rol);

    const nombre = document.createElement('button');
    nombre.type = 'button';
    nombre.className = 'joyaNombre';
    nombre.title = 'Cambiar el nombre';
    nombre.textContent = joya.nombre + ' ✎';
    nombre.addEventListener('click', () => {
      audio.ui();
      pintarCantera({ modo: 'joya', indice: indice, jugador: joya });
    });

    const nivel = document.createElement('p');
    nivel.className = 'joyaNivel';
    nivel.textContent = 'Nivel ' + joya.nivel + ' · Precio 💰 ' + precioDeJugador(joya);

    const fichar = document.createElement('button');
    fichar.type = 'button';
    fichar.className = 'joyaFichar';
    fichar.textContent = 'FICHAR JOYA';
    fichar.addEventListener('click', () => abrirCompradorJoya(indice, joya));

    carta.appendChild(rol);
    carta.appendChild(nombre);
    carta.appendChild(nivel);
    carta.appendChild(fichar);
    fichJoyas.appendChild(carta);
  });
  if (fichJoyasNota) {
    fichJoyasNota.textContent = 'Sorteo del 1 al 10: 1-4 nivel 50, 5-6 nivel 75, 7-8 nivel 90, 9-10 nivel 100. Se renuevan cada temporada.';
  }
}

if (fichJoyasRenovar) {
  fichJoyasRenovar.addEventListener('click', () => {
    renovarJoyas(etiquetaJoyas());
    audio.ui();
    pintarJoyas();
    renderFichajes();
  });
}

// ------------------------------------------ INYECCIÓN ECONÓMICA (en FICHAJES)
// Un botón discreto al final de FICHAJES abre un panel pequeño: se elige uno
// de los 64 clubes en el desplegable, se escribe la cantidad exacta y SUMAR
// PRESUPUESTO la mete en la caja de ese club y la guarda en el acto en la
// clave de siempre. La lista de clubes se llena una sola vez (por ligas) y el
// desplegable se abre ya puesto en el club que se estuviera mirando.
const inyeccionDialog = document.getElementById('inyeccionDialog');
const inyeccionBtn = document.getElementById('fichInyeccionBtn');
const inyeccionClub = document.getElementById('inyeccionClub');
const inyeccionCantidad = document.getElementById('inyeccionCantidad');
const inyeccionSumar = document.getElementById('inyeccionSumar');
const inyeccionCerrar = document.getElementById('inyeccionCerrar');
const inyeccionAviso = document.getElementById('inyeccionAviso');

function llenarClubesInyeccion() {
  if (!inyeccionClub || inyeccionClub.options.length) return;
  LIGAS.forEach((liga) => {
    const grupo = document.createElement('optgroup');
    grupo.label = liga.nombre;
    equiposDeLiga(liga.id).forEach((equipo) => {
      const opcion = document.createElement('option');
      opcion.value = equipo.id;
      opcion.textContent = equipo.nombre;
      grupo.appendChild(opcion);
    });
    inyeccionClub.appendChild(grupo);
  });
}

function abrirInyeccion() {
  llenarClubesInyeccion();
  if (inyeccionClub && fichClub) inyeccionClub.value = fichClub;
  if (inyeccionAviso) inyeccionAviso.textContent = '';
  if (inyeccionDialog) inyeccionDialog.hidden = false;
  audio.ui();
}

function cerrarInyeccion() {
  if (inyeccionDialog) inyeccionDialog.hidden = true;
}

function sumarInyeccion() {
  if (!inyeccionClub || !inyeccionCantidad) return;
  const clubId = inyeccionClub.value;
  const equipo = clubId ? equipoPorId(clubId) : null;
  const cantidad = Number(String(inyeccionCantidad.value).replace(',', '.').trim());
  if (!equipo) {
    if (inyeccionAviso) inyeccionAviso.textContent = 'Elige un club de la lista.';
    return;
  }
  if (!String(inyeccionCantidad.value).trim() || !isFinite(cantidad) || cantidad <= 0) {
    if (inyeccionAviso) inyeccionAviso.textContent = 'Escribe una cantidad mayor que 0.';
    return;
  }
  const res = inyectarPresupuesto(clubId, cantidad);
  if (!res || !res.ok) {
    if (inyeccionAviso) inyeccionAviso.textContent = 'No se pudo guardar la inyección.';
    return;
  }
  audio.ui();
  if (inyeccionAviso) inyeccionAviso.textContent = equipo.nombre + ' suma ' + cantidad + ' → 💰 ' + res.presupuesto;
  fichMercadoTexto = 'Inyección económica: ' + equipo.nombre + ' ingresa ' + cantidad + '.';
  renderFichajes();      // las tarjetas y la ficha ya enseñan la caja nueva
}

if (inyeccionBtn) inyeccionBtn.addEventListener('click', abrirInyeccion);
if (inyeccionCerrar) inyeccionCerrar.addEventListener('click', () => { audio.ui(); cerrarInyeccion(); });
if (inyeccionSumar) inyeccionSumar.addEventListener('click', sumarInyeccion);
if (inyeccionCantidad) inyeccionCantidad.addEventListener('keydown', (ev) => {
  if (ev.key === 'Enter') { ev.preventDefault(); sumarInyeccion(); }
});

// --------------------------------------------------- EL MERCADO (fichar/despedir)
const mercado = document.getElementById('mercado');
const mercadoKicker = document.getElementById('mercadoKicker');
const mercadoTitulo = document.getElementById('mercadoTitulo');
const mercadoTexto = document.getElementById('mercadoTexto');
const mercadoLista = document.getElementById('mercadoLista');
const mercadoOk = document.getElementById('mercadoOk');
const mercadoCancelar = document.getElementById('mercadoCancelar');
const mercadoNota = document.getElementById('mercadoNota');
// Lo que hay abierto ahora mismo en el cuadro del mercado. Antes sólo se
// guardaba el despido, y como los botones de club lo consultaban antes de
// llamar al traspaso, pulsar un club no hacía nada: por eso no se fichaba.
let mercadoAccion = null;

function cerrarMercado() {
  if (mercado) mercado.hidden = true;
  mercadoAccion = null;
  if (mercadoLista) mercadoLista.innerHTML = '';
}

// Los clubes que pueden pagar ese precio, del más rico al más pobre.
function clubesQuePagan(precio, excluirId) {
  const cuentas = presupuestosDeTodos();
  const lista = [];
  EQUIPOS.forEach((equipo) => {
    if (equipo.id === excluirId) return;
    const dinero = cuentas.has(equipo.id) ? cuentas.get(equipo.id) : presupuestoOficial(equipo.id);
    if (dinero >= precio) lista.push({ id: equipo.id, dinero });
  });
  lista.sort((a, b) => b.dinero - a.dinero);
  return lista;
}

function abrirMercado(datos) {
  if (!mercado) return;
  // Se guarda la acción entera (traspaso, joya o despido): los botones de club
  // necesitan su `elegir` para cerrar el fichaje al primer toque.
  mercadoAccion = datos || null;
  const elige = datos.tipo !== 'despedir';
  if (mercadoKicker) mercadoKicker.textContent = datos.kicker || 'MERCADO';
  if (mercadoTitulo) mercadoTitulo.textContent = datos.titulo || '';
  if (mercadoTexto) mercadoTexto.textContent = datos.texto || '';
  if (mercadoNota) mercadoNota.textContent = datos.nota || '';
  if (mercadoLista) mercadoLista.innerHTML = '';
  if (mercadoOk) {
    mercadoOk.hidden = elige;
    mercadoOk.textContent = datos.boton || 'CONFIRMAR';
  }
  if (mercadoCancelar) mercadoCancelar.textContent = elige ? 'CANCELAR' : 'ME LO PIENSO';
  // El mismo `elegir` para todos los botones, cogido del cuadro que se acaba de
  // abrir: aunque el estado del mercado cambie, el toque siempre traspasa.
  const elegirDestino = typeof datos.elegir === 'function' ? datos.elegir : null;
  (datos.clubes || []).forEach((club) => {
    const clubId = typeof club === 'string' ? club : club.id;
    const dinero = typeof club === 'string' ? presupuestoDe(club) : club.dinero;
    const boton = document.createElement('button');
    boton.type = 'button';
    boton.className = 'mercadoClub';
    boton.dataset.club = clubId;
    boton.textContent = nombreDelClub(clubId) + ' · 💰 ' + dinero;
    boton.addEventListener('click', (evento) => {
      if (evento) {
        evento.preventDefault();
        evento.stopPropagation();
      }
      if (!elegirDestino) return;
      elegirDestino(clubId);
    });
    if (mercadoLista) mercadoLista.appendChild(boton);
  });
  mercado.hidden = false;
}

// Después de mover a alguien: FICHAJES al día y la temporada también, para que
// el que se fue no siga jugando ni el que llegó se quede sin aparecer.
function refrescarTrasMercado() {
  olvidarPlantillas();
  renderFichajes();
  if (temporada) {
    sincronizarPlantilla(temporada.plantilla, temporada.club);
    guardarTemporada(temporada);
    renderPlantilla();
  }
}

// FICHAR: elegir quién paga. Sólo salen los clubes con presupuesto de sobra.
function abrirFichaje(clubId, jugador) {
  const precio = precioDeJugador(jugador);
  const rol = ROL_CORTO[jugador.rol] || jugador.rol;
  const clubes = clubesQuePagan(precio, clubId);
  audio.ui();
  if (!clubes.length) {
    fichMercadoTexto = 'Nadie puede pagar los 💰 ' + precio + ' de ' + jugador.nombre + '.';
    renderFichajes();
    return;
  }
  abrirMercado({
    tipo: 'traspaso',
    kicker: 'TRASPASO',
    titulo: '¿Quién ficha a ' + jugador.nombre + '?',
    texto: rol + ' · Nivel ' + jugador.nivel + ' · Precio 💰 ' + precio + ' · de ' + nombreDelClub(clubId),
    clubes: clubes,
    nota: 'Sólo aparecen los clubes que pueden pagarlo. Al tocar uno se cierra el traspaso al momento.',
    elegir: (destinoId) => {
      const resultado = traspasar(clubId, jugador.id, destinoId);
      if (!resultado.ok) {
        if (mercadoNota) {
          mercadoNota.textContent = resultado.motivo === 'presupuesto'
            ? 'Ese club ya no llega a los 💰 ' + precio + '.'
            : 'Ese club necesita al menos ' + MINIMO_JUGADORES + ' jugadores: no puede venderlo.';
        }
        return;
      }
      fichMercadoTexto = '¡Fichaje completado! ' + jugador.nombre + ' traspasado a ' + nombreDelClub(destinoId)
        + ' por 💰 ' + resultado.precio + '. Ya está en su banquillo: toca uno de los siete para subirlo.';
      audio.ui();
      cerrarMercado();
      refrescarTrasMercado();
    }
  });
}

// FICHAR JOYA: la misma lista de compradores, con el precio de la joya.
function abrirCompradorJoya(indice, joya) {
  const precio = precioDeJugador(joya);
  const rol = ROL_CORTO[joya.rol] || joya.rol;
  const clubes = clubesQuePagan(precio);
  audio.ui();
  if (!clubes.length) {
    if (fichJoyasNota) fichJoyasNota.textContent = 'Ningún club llega a los 💰 ' + precio + ' de esa joya.';
    return;
  }
  abrirMercado({
    tipo: 'joya',
    kicker: 'JOYA EXTRANJERA',
    titulo: '¿Quién ficha a ' + joya.nombre + '?',
    texto: rol + ' · Nivel ' + joya.nivel + ' · Precio 💰 ' + precio,
    clubes: clubes,
    nota: 'Entra en la plantilla del que pague (al banquillo) y en el escaparate aparece otra joya en su sitio.',
    elegir: (clubId) => {
      const resultado = ficharJoya(indice, clubId, etiquetaJoyas());
      if (!resultado.ok) {
        if (mercadoNota) {
          mercadoNota.textContent = resultado.motivo === 'presupuesto'
            ? 'Ese club ya no llega a los 💰 ' + precio + '.'
            : 'Esa joya ya no está en el escaparate.';
        }
        return;
      }
      fichMercadoTexto = '¡Fichaje completado! ' + joya.nombre + ' es nuevo jugador de ' + nombreDelClub(clubId)
        + ' por 💰 ' + resultado.precio + '. En el escaparate ya hay otra joya.';
      audio.ui();
      cerrarMercado();
      refrescarTrasMercado();
    }
  });
}

// DESPEDIR: una confirmación rápida y el club ingresa 20 al momento.
function abrirDespido(clubId, jugador) {
  audio.ui();
  abrirMercado({
    tipo: 'despedir',
    kicker: 'BAJA',
    titulo: '¿Despedir a ' + jugador.nombre + '?',
    texto: (ROL_CORTO[jugador.rol] || jugador.rol) + ' · Nivel ' + jugador.nivel + ' · ' + nombreDelClub(clubId),
    boton: 'DESPEDIR (+' + PREMIO_DESPIDO + ')',
    nota: 'Se va del club y del juego para siempre. Su puesto lo ocupa un reserva del mismo puesto.',
    clubId: clubId,
    jugador: jugador
  });
}

if (mercadoOk) {
  mercadoOk.addEventListener('click', () => {
    const accion = mercadoAccion;
    if (!accion || accion.tipo !== 'despedir') return;
    const resultado = despedirJugador(accion.clubId, accion.jugador.id);
    if (!resultado.ok) {
      if (mercadoNota) {
        mercadoNota.textContent = 'Su club no puede bajar de ' + MINIMO_JUGADORES + ' jugadores.';
      }
      return;
    }
    fichMercadoTexto = accion.jugador.nombre + ' causó baja: 💰 +' + PREMIO_DESPIDO + ' para '
      + nombreDelClub(accion.clubId) + '.';
    audio.ui();
    cerrarMercado();
    refrescarTrasMercado();
  });
}

if (mercadoCancelar) mercadoCancelar.addEventListener('click', () => { audio.ui(); cerrarMercado(); });

if (mercado) {
  mercado.addEventListener('click', (e) => {
    if (e.target === mercado) cerrarMercado();
  });
}

document.getElementById('fichLigaPrev')?.addEventListener('click', () => {
  fichLigaIndex = (fichLigaIndex - 1 + LIGAS.length) % LIGAS.length;
  fichClub = null;
  audio.ui();
  renderFichajes();
});
document.getElementById('fichLigaNext')?.addEventListener('click', () => {
  fichLigaIndex = (fichLigaIndex + 1) % LIGAS.length;
  fichClub = null;
  audio.ui();
  renderFichajes();
});

// ----------------------------------------------- los vídeos de transición
// Two films go in front of the game: the start of the season (after the SPORT
// front page) and the walk into the stadium (before every match). One overlay
// serves both — the address is the only thing that changes — and it always
// plays full screen with sound, with a quiet "Saltar" in the top right corner.
const VIDEO_COMIENZO_TEMPORADA = './icons/comienzo%20temporada.mp4';
const VIDEO_ENTRADA_ESTADIO = './icons/entrada%20estadio.mp4';
const videoPasoEl = document.getElementById('videoPaso');
const videoPasoFilm = document.getElementById('videoPasoFilm');
const videoPasoSkip = document.getElementById('videoPasoSkip');
let videoPasoLuego = null;            // what to do once the film is over
let videoPasoReloj = 0;
let videoPasoEspera = 0;              // "start anyway" timer while it buffers
let videoPasoQuiere = false;          // this film has not started yet

// The film is over (or skipped): stop the sound, hide the overlay and carry on
// with whatever was waiting behind it.
function cerrarVideoPaso() {
  const luego = videoPasoLuego;
  videoPasoLuego = null;                     // taken first, so nothing runs twice
  if (state === 'video') state = 'menu';     // whoever follows sets the real one
  clearTimeout(videoPasoReloj);
  videoPasoReloj = 0;
  clearTimeout(videoPasoEspera);
  videoPasoEspera = 0;
  videoPasoQuiere = false;                   // the next film starts from scratch
  if (videoPasoFilm) {
    try { videoPasoFilm.pause(); } catch (e) { /* nothing was playing */ }
    videoPasoFilm.removeAttribute('src');
    try { videoPasoFilm.load(); } catch (e) { /* some browsers skip this */ }
  }
  if (videoPasoEl) videoPasoEl.hidden = true;
  document.body.classList.remove('filmOn');  // the screen behind moves again
  if (luego) luego();
}

// Start the film, but only once the browser says it can actually play it.
// `canplay` arrives when there is a few seconds of sound and picture in hand, so
// the first frame moves straight away instead of freezing while the rest of the
// file arrives. The 3 s timer in pasarVideo is the only other way in, so a
// browser that never sends the event cannot leave the person on a black screen.
function arrancarVideoPaso() {
  if (!videoPasoQuiere || state !== 'video' || !videoPasoFilm) return;
  videoPasoQuiere = false;
  clearTimeout(videoPasoEspera);
  videoPasoEspera = 0;
  videoPasoFilm.muted = false;
  videoPasoFilm.volume = 1;
  const started = videoPasoFilm.play();
  if (started && started.catch) {
    started.catch(() => {
      if (state !== 'video') return;
      // The browser refused the sound: play it silent rather than leave a black
      // screen with nothing on it.
      videoPasoFilm.muted = true;
      const again = videoPasoFilm.play();
      if (again && again.catch) again.catch(() => { cerrarVideoPaso(); });
    });
  }
}

// Play one film, then run `luego`. Skipping it runs the same thing at once, so
// there is a single way out of the screen.
function pasarVideo(url, luego, alToque = false) {
  audio.unlock();
  musicStop();                 // the menu music never plays under the film
  audio.ambienteOff();         // nor does the stadium: one sound at a time
  if (!videoPasoEl || !videoPasoFilm) { luego(); return; }
  videoPasoLuego = luego;
  videoPasoEl.hidden = false;
  if (videoPasoSkip) videoPasoSkip.hidden = false;
  state = 'video';
  document.body.classList.add('filmOn');   // nothing behind the film keeps moving
  videoPasoFilm.muted = false;
  videoPasoFilm.volume = 1;
  videoPasoFilm.preload = 'auto';       // the same as the attribute, set here too
  videoPasoFilm.src = url;
  try { videoPasoFilm.currentTime = 0; } catch (e) { /* not loaded yet */ }
  try { videoPasoFilm.load(); } catch (e) { /* some browsers skip this */ }
  // Nothing is played yet: canplay (or loadeddata) starts it, and this timer
  // starts it anyway if that signal never comes.
  videoPasoQuiere = true;
  clearTimeout(videoPasoEspera);
  videoPasoEspera = setTimeout(arrancarVideoPaso, 3000);
  // El himno se pide ya, dentro del mismo toque que lo trajo: es lo único que
  // algunos móviles aceptan para dejar sonar el audio de un vídeo. Si el
  // navegador contesta que todavía no hay datos, no pasa nada: el aviso de
  // canplay y el temporizador de arriba lo arrancan igualmente.
  if (alToque) {
    try {
      const arranque = videoPasoFilm.play();
      if (arranque && arranque.catch) arranque.catch(() => { /* lo intenta canplay */ });
    } catch (e) { /* lo intenta canplay */ }
  }
  // Una película que ya tiene imagen no se corta: manda el vídeo, y el jugador
  // siempre puede pulsar Saltar. El reloj solo cierra la pantalla si el archivo
  // no ha dado ni un byte reproducible (un 404, un formato que no se abre), para
  // que nadie se quede clavado mirando un negro.
  clearTimeout(videoPasoReloj);
  videoPasoReloj = setTimeout(() => {
    if (state !== 'video') return;
    if (videoPasoFilm.readyState === 0) cerrarVideoPaso();
  }, 15000);
}

if (videoPasoFilm) {
  videoPasoFilm.addEventListener('ended', () => { if (state === 'video') cerrarVideoPaso(); });
  videoPasoFilm.addEventListener('error', () => { if (state === 'video') cerrarVideoPaso(); });
  videoPasoFilm.addEventListener('playing', () => clearTimeout(videoPasoReloj));
  // the two signals that say "there is enough here to play": whichever comes
  // first starts the film, and arrancarVideoPaso ignores the second one
  videoPasoFilm.addEventListener('canplay', arrancarVideoPaso);
  videoPasoFilm.addEventListener('loadeddata', arrancarVideoPaso);
}
videoPasoSkip?.addEventListener('click', () => {
  if (state !== 'video') return;
  audio.ui();
  cerrarVideoPaso();
});

// Enter starts the film, Escape skips it: the keyboard is the second way in.
window.addEventListener('keydown', (e) => {
  const t = e.target;
  if (t && t.tagName && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA')) return;   // typing wins
  if (state === 'intro' && (e.key === 'Enter' || e.key === ' ')) {
    e.preventDefault();
    playIntro();
  } else if (state === 'film' && (e.key === 'Escape' || e.key === 'Enter' || e.key === ' ')) {
    e.preventDefault();
    finishIntro();
  } else if (state === 'video' && (e.key === 'Escape' || e.key === 'Enter' || e.key === ' ')) {
    e.preventDefault();                       // the transition film: same "Saltar"
    cerrarVideoPaso();
  }
});

// ------------------------------------------------------------------ install
let installPrompt = null;
const installBtn = document.getElementById('installBtn');
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  installPrompt = e;
  if (installBtn) installBtn.hidden = false;
});
installBtn?.addEventListener('click', async () => {
  if (!installPrompt) return;
  installPrompt.prompt();
  await installPrompt.userChoice.catch(() => {});
  installPrompt = null;
  installBtn.hidden = true;
});

if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  });
}

// ---------------------------------------------------------------- the loop
let last = performance.now();
let frames = 0;
let loopErrors = 0;

function stepFrame(now) {
  const dt = SCREENSHOT ? 1 / 60 : clamp((now - last) / 1000, 0, 0.05);
  last = now;
  frames++;

  // The black screen and the films cover everything: nothing is drawn or
  // animated behind them, so a transition film gets the whole machine.
  if (state === 'intro' || state === 'film' || state === 'video') return;

  if (state === 'playing') {
    if (input.justPressed('pause')) pauseGame();
    if (game.phase === 'ended') {
      if (tanda) {
        cerrarTandaReal();            // la tanda se ha decidido: directo al resumen
      } else if (partidoChamp) {
        terminarPartidoDeChampions(); // la eliminatoria de Champions: cuenta para el cuadro
      } else if (partidoLiga) {
        terminarPartidoDeLiga();      // el partido de liga: cuenta para la tabla
      } else if (state === 'playing') {
        state = 'over';
        document.getElementById('overTitle').textContent = game.resultText || 'Final';
        document.getElementById('overScore').textContent = `${game.score.home} - ${game.score.away}`;
        overPanel.hidden = false;
      }
    } else {
      game.update(dt);
    }
  } else if (state === 'over') {
    if (input.justPressed('confirm')) openMenu();
  } else if (state === 'menu' || state === 'coach' || state === 'temporada' || state === 'champions') {
    game.stadium.update(dt, 0.12);   // an idle stadium behind the menus, the coach and the season
  } else if (state === 'paused') {
    if (input.justPressed('pause') || input.justPressed('confirm')) resumeGame();
  }

  game.draw(game.ctx);

  if (SCREENSHOT && frames === 120) {
    window.__screenshotReady = true;
    document.title = 'LISTO — fútbol';
  }
}

// The loop survives a bad frame: the error is noted and the next frame still
// comes, so one mistake can never freeze the game for good.
function frame(now) {
  try {
    stepFrame(now);
  } catch (err) {
    loopErrors += 1;
    const where = String((err && err.stack) || '').split('\n')[1] || '';
    window.__lastError = ((err && err.message) || String(err)) + ' ' + where.trim();
    if (loopErrors <= 5) console.error('LOOP-ERROR', err);
  }
  input.endFrame();
  requestAnimationFrame(frame);
}

// --------------------------------------------------------------- self test
function step(game, input, seconds, dt = 1 / 60) {
  const n = Math.max(1, Math.round(seconds / dt));
  for (let i = 0; i < n; i++) {
    game.update(dt);
    input.endFrame();
  }
}

// Watch the ball travel for a moment and give back the fastest it went. The
// game recalculates the ball's speed every frame and the net kills it, so the
// strike has to be caught in flight instead of sampled after the ball is dead.
function fly(game, input, ball, seconds, dt = 1 / 60) {
  const n = Math.max(1, Math.round(seconds / dt));
  let peak = ball.speed;
  for (let i = 0; i < n; i++) {
    game.update(dt);
    input.endFrame();
    if (ball.speed > peak) peak = ball.speed;
  }
  return peak;
}

function runSelfTest() {
  // The report a build check reads: exactly {version, steps:[{step, passed, detail}]}.
  const steps = [];
  const push = (step, passed, detail) => steps.push({ step, passed: !!passed, detail: String(detail) });

  game.resize(1280, 720);

  // Start the game the way a player does: press the menu's own JUGAR button.
  const startBtn = document.getElementById('startBtn');
  let started = false;
  if (startBtn) {
    startBtn.click();
    started = !!(game.players && game.players.length);
  }
  if (!started) startGame();
  state = 'playing';

  // 1. MOVE: hold "right" and watch the player the person steers travel.
  step(game, input, 1.4);                 // let the kick-off countdown finish
  const p = game.userPlayer;
  const from = { x: p.x, y: p.y };
  input.simulateDown('right');
  step(game, input, 1.2);
  input.simulateUp('right');
  const moved = Math.hypot(p.x - from.x, p.y - from.y);
  push('move', moved > 1.2,
    'avanzo ' + moved.toFixed(1) + ' m con el mando (de ' + from.x.toFixed(1) + ' m a ' + p.x.toFixed(1) + ' m)');

  // 2. ACT: the main action is shooting - hold CHUTAR to charge, let go to strike.
  //    Five attempts from a shooting position, scored from the game's own counters.
  const b = game.ball;
  let fired = 0;
  let scored = 0;
  let fastest = 0;
  for (let i = 0; i < 5; i++) {
    game.phase = 'play';
    game.timer = 0;
    game.charge = 0;
    p.x = 88;                             // 17 m from the goal they attack
    p.y = CFG.pitch.width / 2;
    p.vx = 0; p.vy = 0;
    p.facing = 1;
    b.owner = p;
    b.x = p.x + 0.6;
    b.y = p.y;
    b.z = 0;
    b.inGoal = null;
    b.vx = 0; b.vy = 0; b.vz = 0;
    const shotsBefore = game.testLog.shots;
    const goalsBefore = game.testLog.goals;
    input.simulateDown('down');           // aim low, away from the keeper's hands
    input.simulateDown('shoot');
    step(game, input, 0.45);              // charge for 0.45 s
    game.testLog.lastShotSpeed = 0;       // the strike writes this itself
    input.simulateUp('shoot');            // release: this is what fires the shot
    // Three readings of the same strike, all from the game's own state: the
    // speed the game gives the ball when it is struck, the fastest the ball is
    // seen going frame by frame, and what it still carries once it stops.
    const salida = fly(game, input, b, 1.1);
    fastest = Math.max(fastest, salida, game.testLog.lastShotSpeed);
    if (game.testLog.shots > shotsBefore) fired += 1;
    if (game.testLog.goals > goalsBefore) scored += 1;
    input.simulateUp('down');
    input.releaseAll();
  }
  push('act', fired >= 4 && fastest > 8,
    'tiro ' + fired + ' veces de 5, metio ' + scored + ' gol(es) y el balon salio a ' + fastest.toFixed(1) + ' m/s');

  // 3. HUD: draw a whole frame and look at the top corner, where the broadcast
  //    scoreboard sits (crests, team names, goals, clock, first/second half).
  game.draw(game.ctx);
  const cw = game.canvas.width;
  const ch = game.canvas.height;
  const strip = game.ctx.getImageData(0, 0, cw, Math.max(1, Math.round(ch * 0.16))).data;
  let painted = 0;
  let bright = 0;
  for (let i = 0; i < strip.length; i += 4) {
    if (strip[i + 3] > 10) {
      painted++;
      if (strip[i] > 170 && strip[i + 1] > 170 && strip[i + 2] > 170) bright++;
    }
  }
  const clockOk = /^\d{2}:\d{2}$/.test(game.clockText());
  const halfTxt = 'parte ' + game.half;
  push('hud', painted > 2000 && bright > 60 && clockOk,
    'marcador dibujado en la esquina: ' + game.score.home + '-' + game.score.away +
    ', reloj ' + game.clockText() + ', ' + halfTxt +
    ' (' + painted + ' px pintados, ' + bright + ' claros)');

  // ------------------------------------------------------------- the report
  const report = { version: 1, steps };
  window.__selfTestResult = report;
  console.log('SELFTEST-JSON ' + JSON.stringify(report));
  const holder = document.getElementById('selftest-json');
  if (holder) holder.textContent = JSON.stringify(report);
  const summary = steps.map((s) => (s.passed ? '+' : '-') + s.step).join(' ');
  document.title = 'SELFTEST ' + (steps.every((s) => s.passed) ? 'OK' : 'FAIL') + ' ' + summary;

  return report;
}

// ------------------------------------- creador del perfil del entrenador
// EMPEZAR TEMPORADA starts with the coach, not with a match: first the photo
// (framed inside a circle and cut out with a canvas), then the name. Both are
// kept in this browser's localStorage - no server, nothing to sign into - so
// the coach is waiting the next time the game is opened.
const COACH_KEY = 'fifaToni.coach.v1';   // one record: { name, face, faceKind }
const COACH_FACE_SIZE = 256;             // the preview circle is cut at 256 x 256 px
const COACH_FACE_SAVE = 150;             // what is stored: 150 x 150 px, a few KB
const COACH_FACE_JPEG = 0.75;            // JPEG quality, so a photo never fills the store
const COACH_NAME_MAX = 25;          // nombre y apellidos, con espacios
const CROP_VIEW = 320;                   // the framing canvas counts in these units
const CROP_ZOOM_MAX = 3.2;

const coachEl = document.getElementById('coach');
const coachBack = document.getElementById('coachBack');
const coachNoteEl = document.getElementById('coachNote');
const coachCards = {
  known: document.getElementById('coachKnown'),
  pick: document.getElementById('coachPick'),
  crop: document.getElementById('coachCrop'),
  name: document.getElementById('coachNameCard'),
  liga: document.getElementById('coachLiga'),
  club: document.getElementById('coachClub'),
  ready: document.getElementById('coachReady')
};
const coachKnownFace = document.getElementById('coachKnownFace');
const coachKnownName = document.getElementById('coachKnownName');
const coachContinueBtn = document.getElementById('coachContinueBtn');
const coachNewBtn = document.getElementById('coachNewBtn');
const coachUploadBtn = document.getElementById('coachUploadBtn');
const coachFileInput = document.getElementById('coachFile');
const coachSkipBtn = document.getElementById('coachSkipBtn');
const cropCanvas = document.getElementById('cropCanvas');
const cropZoomInput = document.getElementById('cropZoom');
const coachSaveFaceBtn = document.getElementById('coachSaveFaceBtn');
const coachNamePhoto = document.getElementById('coachNamePhoto');
const coachNameInput = document.getElementById('coachNameInput');
const coachNameBtn = document.getElementById('coachNameBtn');
const coachReadyPhoto = document.getElementById('coachReadyPhoto');
const coachReadyName = document.getElementById('coachReadyName');
const coachReadyBtn = document.getElementById('coachReadyBtn');
const coachReadyClub = document.getElementById('coachReadyClub');
const coachReadyCrest = document.getElementById('coachReadyCrest');

// --- el carrusel de ligas (paso 3) y los clubes (paso 4)
const ligaCard = document.getElementById('ligaCard');
const ligaBandera = document.getElementById('ligaBandera');
const ligaNombre = document.getElementById('ligaNombre');
const ligaCuenta = document.getElementById('ligaCuenta');
const ligaPuntos = document.getElementById('ligaPuntos');
const ligaPrev = document.getElementById('ligaPrev');
const ligaNext = document.getElementById('ligaNext');
const ligaElegirBtn = document.getElementById('ligaElegirBtn');
const clubGrid = document.getElementById('clubGrid');
const clubLigaNombre = document.getElementById('clubLigaNombre');
const clubCambiarLigaBtn = document.getElementById('clubCambiarLigaBtn');

// --- la presentación oficial (paso 5)
const presentacion = document.getElementById('presentacion');
const firmaEscena = document.getElementById('firmaEscena');
const firmaLienzo = document.getElementById('firmaLienzo');
const portadaEscena = document.getElementById('portadaEscena');
const firmaSaltarBtn = document.getElementById('firmaSaltarBtn');
const portadaTitular = document.getElementById('portadaTitular');
const portadaAntetitulo = document.getElementById('portadaAntetitulo');
const portadaFecha = document.getElementById('portadaFecha');
const portadaPie = document.getElementById('portadaPie');
const portadaFoto = document.getElementById('portadaFoto');
const portadaEscudo = document.getElementById('portadaEscudo');
const portadaContinuarBtn = document.getElementById('portadaContinuarBtn');
const portadaSaltarBtn = document.getElementById('portadaSaltarBtn');

let coach = loadCoach();     // what this browser remembers, or null
let pendingFace = null;      // { face, faceKind } chosen during this visit
let cropImage = null;        // the picture being framed
let cropZoom = 1;            // 1 = the photo just covers the circle
let cropX = 0;               // how far it has been dragged, in CROP_VIEW units
let cropY = 0;
let cropDrag = null;

// El club actual del entrenador se guarda aparte del perfil, porque lo usan
// también Fichajes y Partidos: una liga y un equipo de la base de datos maestra.
const CLUB_KEY = 'fifaToni.club.v1';
let club = loadClub();       // { liga, equipo } o null
let ligaIndex = 0;           // qué liga enseña el carrusel ahora mismo
let ligaAbierta = null;      // la liga cuyos 8 clubes están en pantalla
let firmaTimer = null;       // escena 1 -> escena 2
let flashTimer = null;       // los flashes de las cámaras
let firmaFoto = null;        // la foto del entrenador como Image, para la portada

// ------------------------------------------------------------ lo que se guarda
function loadCoach() {
  try {
    const raw = localStorage.getItem(COACH_KEY);
    if (!raw) return null;
    const rec = JSON.parse(raw);
    if (!rec || typeof rec !== 'object') return null;
    const face = typeof rec.face === 'string' ? rec.face : '';
    if (face.slice(0, 11) !== 'data:image/') return null;   // not a picture: start over
    return {
      name: typeof rec.name === 'string' ? rec.name.slice(0, COACH_NAME_MAX) : '',
      face,
      faceKind: rec.faceKind === 'photo' ? 'photo' : 'silhouette'
    };
  } catch (err) {
    return null;             // a damaged record, or storage turned off
  }
}

function storeCoach(record) {
  coach = { name: record.name, face: record.face, faceKind: record.faceKind };
  try {
    localStorage.setItem(COACH_KEY, JSON.stringify({ v: 1, ...coach, savedAt: new Date().toISOString() }));
    return true;
  } catch (err) {
    // Private mode, or the store is full: the coach still works for this visit.
    coachNote('No se ha podido guardar en este navegador: el entrenador dura hasta cerrar la página.');
    return false;
  }
}

// ------------------------------------------------- el club que eligió el míster
function loadClub() {
  try {
    const raw = localStorage.getItem(CLUB_KEY);
    if (!raw) return null;
    const rec = JSON.parse(raw);
    if (!rec || typeof rec !== 'object') return null;
    const equipo = equipoPorId(rec.equipo);
    if (!equipo) return null;                // un club que ya no está en la lista
    return { liga: equipo.liga, equipo: equipo.id };
  } catch (err) {
    return null;
  }
}

function storeClub(record) {
  if (!record) {
    club = null;
    try { localStorage.removeItem(CLUB_KEY); } catch (err) { /* nada que borrar */ }
    return null;
  }
  const equipo = equipoPorId(record.equipo);
  if (!equipo) return null;
  club = { liga: equipo.liga, equipo: equipo.id };
  try {
    localStorage.setItem(CLUB_KEY, JSON.stringify({ v: 1, ...club, savedAt: new Date().toISOString() }));
  } catch (err) {
    coachNote('No se ha podido guardar el club en este navegador.');
  }
  return club;
}

// El club actual, ya como ficha de la base de datos (o null).
function clubActual() {
  return club ? equipoPorId(club.equipo) : null;
}

function cleanCoachName(raw) {
  return String(raw || '').replace(/\s+/g, ' ').trim().slice(0, COACH_NAME_MAX);
}

function coachNote(text) {
  if (!coachNoteEl) return;
  coachNoteEl.textContent = text || '';
  coachNoteEl.hidden = !text;
}

// ---------------------------------------------------------------- las pantallas
function showCoachStep(which) {
  for (const key of Object.keys(coachCards)) {
    const card = coachCards[key];
    if (card) card.hidden = key !== which;
  }
  if (coachEl) {
    coachEl.hidden = false;
    coachEl.scrollTop = 0;
  }
}

function openCoach() {
  hideIntro();
  closePanels();
  menu.hidden = true;
  pausePanel.hidden = true;
  overPanel.hidden = true;
  state = 'coach';
  musicStop();              // starting the season is quiet, as EMPEZAR TEMPORADA always was
  cerrarPresentacion();
  pendingFace = null;
  cropImage = null;
  cropDrag = null;
  ligaIndex = club ? Math.max(0, indiceDeLiga(club.liga)) : 0;
  coachNote('');
  audio.ui();
  if (coach && coach.face) {
    if (coachKnownFace) coachKnownFace.src = coach.face;
    if (coachKnownName) coachKnownName.textContent = coach.name || 'Entrenador';
    showCoachStep('known');
  } else {
    showCoachStep('pick');
  }
}

function closeCoach() {
  if (coachEl) coachEl.hidden = true;
  cerrarPresentacion();
  if (coachFileInput) {
    try { coachFileInput.value = ''; } catch (err) { /* some browsers refuse */ }
  }
  pendingFace = null;
  cropImage = null;
  cropDrag = null;
  coachNote('');
}

// --------------------------------------------------------- el recorte circular
function cropGeometry() {
  const iw = cropImage ? (cropImage.naturalWidth || cropImage.width || 1) : 1;
  const ih = cropImage ? (cropImage.naturalHeight || cropImage.height || 1) : 1;
  const cover = Math.max(CROP_VIEW / iw, CROP_VIEW / ih);   // the photo always fills the circle
  const scale = cover * cropZoom;
  const w = iw * scale;
  const h = ih * scale;
  return { w, h, x: (CROP_VIEW - w) / 2 + cropX, y: (CROP_VIEW - h) / 2 + cropY };
}

function clampCrop() {
  const geo = cropGeometry();
  const mx = Math.max(0, (geo.w - CROP_VIEW) / 2);
  const my = Math.max(0, (geo.h - CROP_VIEW) / 2);
  cropX = Math.min(mx, Math.max(-mx, cropX));
  cropY = Math.min(my, Math.max(-my, cropY));
}

// Paints the framed photo as a circle of `size` pixels. The same function draws
// the preview and the picture that gets saved, so what is seen is what is kept.
function paintCrop(ctx, size) {
  const k = size / CROP_VIEW;
  const geo = cropGeometry();
  ctx.clearRect(0, 0, size, size);
  ctx.save();
  ctx.beginPath();
  ctx.arc(size / 2, size / 2, size / 2, 0, Math.PI * 2);
  ctx.closePath();
  ctx.clip();
  if (cropImage) ctx.drawImage(cropImage, geo.x * k, geo.y * k, geo.w * k, geo.h * k);
  ctx.restore();
}

function refreshCrop() {
  if (!cropCanvas) return;
  paintCrop(cropCanvas.getContext('2d'), CROP_VIEW);
}

// The circle is cut out of the photo in a canvas and kept as a small JPEG data
// URL: 150 x 150 px at quality 0.75, a few kilobytes, so a phone's storage is
// never in danger. A JPEG cannot be transparent, so the corners get the game's
// own dark blue instead of a black square.
function faceFromCrop() {
  const cut = document.createElement('canvas');
  cut.width = COACH_FACE_SAVE;
  cut.height = COACH_FACE_SAVE;
  const g = cut.getContext('2d');
  g.fillStyle = '#0b1a26';
  g.fillRect(0, 0, COACH_FACE_SAVE, COACH_FACE_SAVE);
  // paintCrop keeps everything outside the circle transparent, so it is drawn on
  // its own canvas and laid over the flat colour: the saved square has no holes.
  const circle = document.createElement('canvas');
  circle.width = COACH_FACE_SAVE;
  circle.height = COACH_FACE_SAVE;
  paintCrop(circle.getContext('2d'), COACH_FACE_SAVE);
  g.drawImage(circle, 0, 0);
  return cut.toDataURL('image/jpeg', COACH_FACE_JPEG);
}

// The SALTAR photo is drawn here, so the game needs no extra picture file: a
// plain sports silhouette, cut into the circle exactly like a real photo.
function silhouetteFace() {
  const cut = document.createElement('canvas');
  cut.width = COACH_FACE_SIZE;
  cut.height = COACH_FACE_SIZE;
  const g = cut.getContext('2d');
  const s = COACH_FACE_SIZE;
  g.save();
  g.beginPath();
  g.arc(s / 2, s / 2, s / 2, 0, Math.PI * 2);
  g.closePath();
  g.clip();
  const bg = g.createLinearGradient(0, 0, 0, s);
  bg.addColorStop(0, '#2d4d68');
  bg.addColorStop(1, '#07121c');
  g.fillStyle = bg;
  g.fillRect(0, 0, s, s);
  g.fillStyle = 'rgba(188, 214, 233, 0.92)';
  g.beginPath();                                     // head
  g.arc(s * 0.5, s * 0.4, s * 0.16, 0, Math.PI * 2);
  g.fill();
  g.beginPath();                                     // shoulders
  g.ellipse(s * 0.5, s * 0.9, s * 0.34, s * 0.3, 0, Math.PI, Math.PI * 2);
  g.fill();
  g.restore();
  return cut.toDataURL('image/png');
}

// ---------------------------------------------------------------- los dos pasos
function openCropper(file) {
  const reader = new FileReader();
  reader.onload = () => {
    const img = new Image();
    img.onload = () => {
      cropImage = img;
      cropZoom = 1;
      cropX = 0;
      cropY = 0;
      if (cropZoomInput) cropZoomInput.value = '100';
      coachNote('');
      refreshCrop();
      showCoachStep('crop');
    };
    img.onerror = () => coachNote('Esa foto no se ha podido abrir. Prueba con otra.');
    img.src = String(reader.result || '');
  };
  reader.onerror = () => coachNote('No se ha podido leer el archivo. Prueba con otra foto.');
  reader.readAsDataURL(file);
}

function showNameStep() {
  const face = (pendingFace && pendingFace.face) || (coach && coach.face) || '';
  if (coachNamePhoto) coachNamePhoto.src = face;
  if (coachNameInput && !coachNameInput.value) coachNameInput.value = (coach && coach.name) || '';
  showCoachStep('name');
  if (coachNameInput) setTimeout(() => { try { coachNameInput.focus(); } catch (err) { /* no keyboard */ } }, 90);
}

function showCoachReady() {
  if (coachReadyPhoto) coachReadyPhoto.src = (coach && coach.face) || '';
  if (coachReadyName) coachReadyName.textContent = (coach && coach.name) || 'Entrenador';
  const equipo = clubActual();
  if (coachReadyClub) {
    const liga = equipo ? ligaPorId(equipo.liga) : null;
    coachReadyClub.textContent = equipo
      ? equipo.nombre + (liga ? ' · ' + liga.nombre : '')
      : 'Sin club todavía';
  }
  if (coachReadyCrest) {
    coachReadyCrest.hidden = !equipo;
    if (equipo) pintarEscudo(coachReadyCrest, equipo);
  }
  showCoachStep('ready');
}

function confirmCoachName() {
  const name = cleanCoachName(coachNameInput ? coachNameInput.value : '');
  if (!name) {
    coachNote('Escribe un nombre para el entrenador.');
    if (coachNameInput) coachNameInput.focus();
    return;
  }
  const face = (pendingFace && pendingFace.face) || (coach && coach.face) || silhouetteFace();
  const faceKind = (pendingFace && pendingFace.faceKind) || (coach && coach.faceKind) || 'silhouette';
  storeCoach({ name, face, faceKind });
  coachNote('');
  audio.ui();
  showCoachLiga();          // el nombre ya está: ahora toca elegir liga
}

// ------------------------------------------- paso 3: el carrusel de las ligas
// Ocho ligas, una detrás de otra: se pasan con las flechas o arrastrando el dedo
// (o el ratón) y cada una enseña su bandera dibujada en un canvas.
function pintarPuntos() {
  if (!ligaPuntos) return;
  ligaPuntos.innerHTML = '';
  LIGAS.forEach((l, i) => {
    const punto = document.createElement('span');
    punto.className = 'punto' + (i === ligaIndex ? ' puntoOn' : '');
    ligaPuntos.appendChild(punto);
  });
}

function renderLiga() {
  const liga = LIGAS[ligaIndex];
  if (!liga) return;
  pintarBandera(ligaBandera, liga.bandera);
  if (ligaNombre) ligaNombre.textContent = liga.nombre;
  if (ligaCuenta) ligaCuenta.textContent = (ligaIndex + 1) + ' de ' + LIGAS.length;
  pintarPuntos();
}

function showCoachLiga() {
  renderLiga();
  showCoachStep('liga');
}

function moverLiga(paso) {
  ligaIndex = (ligaIndex + paso + LIGAS.length) % LIGAS.length;
  audio.ui();
  renderLiga();
}

// --------------------------------------------- paso 4: los 8 clubes de la liga
function pintarClubes(ligaId) {
  if (!clubGrid) return;
  clubGrid.innerHTML = '';
  equiposDeLiga(ligaId).forEach((equipo) => {
    const carta = document.createElement('button');
    carta.type = 'button';
    carta.className = 'clubCard';
    carta.dataset.club = equipo.id;
    carta.setAttribute('aria-label', 'Elegir ' + equipo.nombre);

    const camiseta = document.createElement('canvas');
    camiseta.width = 180;
    camiseta.height = 180;
    camiseta.className = 'clubCamiseta';
    camiseta.setAttribute('aria-hidden', 'true');
    pintarCamiseta(camiseta, equipo);

    const nombre = document.createElement('span');
    nombre.className = 'clubNombre';
    nombre.textContent = equipo.nombre;

    carta.appendChild(camiseta);
    carta.appendChild(nombre);
    if (club && club.equipo === equipo.id) carta.classList.add('clubElegido');
    carta.addEventListener('click', () => elegirClub(equipo.id));
    clubGrid.appendChild(carta);
  });
}

function abrirClubes(ligaId) {
  const liga = ligaPorId(ligaId) || LIGAS[0];
  ligaAbierta = liga.id;
  ligaIndex = Math.max(0, indiceDeLiga(liga.id));
  if (clubLigaNombre) clubLigaNombre.textContent = liga.nombre;
  pintarClubes(liga.id);
  audio.ui();
  showCoachStep('club');
}

function elegirClub(id) {
  const equipo = equipoPorId(id);
  if (!equipo) return;
  storeClub({ liga: equipo.liga, equipo: equipo.id });   // el club actual, en localStorage
  audio.ui();
  abrirPresentacion(equipo);
}

// ------------------------------- paso 5: la firma en el despacho y la portada
function cargarFoto(url) {
  return new Promise((resolve) => {
    if (!url) { resolve(null); return; }
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = url;
  });
}

// La presentación es una animación dibujada en un canvas (src/presentacion.js):
// el entrenador entra, firma, sella, se hace la foto con la camiseta y salen los
// flashes. Se crea una sola vez y se reutiliza cada vez que se elige un club.
let presentacionAnim = null;

function getPresentacion() {
  if (!firmaLienzo) return null;
  if (!presentacionAnim) {
    presentacionAnim = new PresentacionFichaje(firmaLienzo, {
      audio,
      alTerminar: () => showPortada(clubActual())    // a los 11 s se pasa sola a la portada
    });
  }
  return presentacionAnim;
}

function pararPresentacion() {
  if (presentacionAnim) presentacionAnim.detener();
  if (firmaTimer) { clearTimeout(firmaTimer); firmaTimer = null; }
  if (flashTimer) { clearInterval(flashTimer); flashTimer = null; }
}

function showPortada(equipo) {
  const clubElegido = equipo || clubActual();
  if (!clubElegido || !portadaEscena) return;
  pararPresentacion();
  if (firmaEscena) firmaEscena.hidden = true;
  portadaEscena.hidden = false;

  const nombre = ((coach && coach.name) || 'El entrenador').toUpperCase();
  const liga = ligaPorId(clubElegido.liga);
  if (portadaTitular) {
    portadaTitular.textContent = '¡NOTICIA BOMBA! ' + nombre + ', NUEVO ENTRENADOR DEL ' + clubElegido.nombre.toUpperCase();
  }
  if (portadaAntetitulo) portadaAntetitulo.textContent = 'ÚLTIMA HORA · ' + (liga ? liga.nombre.toUpperCase() : 'FICHAJES');
  if (portadaFecha) {
    let hoy = 'Edición especial';
    try { hoy = new Date().toLocaleDateString('es-ES', { day: 'numeric', month: 'long', year: 'numeric' }); } catch (err) { /* sin fecha, no pasa nada */ }
    portadaFecha.textContent = hoy;
  }
  if (portadaPie) portadaPie.textContent = 'El nuevo entrenador, con la camiseta del ' + clubElegido.nombre + '.';

  // el periódico entra girando: se reinicia la animación cada vez
  const hoja = document.getElementById('periodico');
  if (hoja) {
    hoja.classList.remove('entra');
    void hoja.offsetWidth;             // obliga al navegador a recalcular
    hoja.classList.add('entra');
  }

  pintarEscudo(portadaEscudo, clubElegido);
  pintarFichaje(portadaFoto, clubElegido, firmaFoto);
  cargarFoto((coach && coach.face) || '').then((img) => {
    if (!img) return;
    firmaFoto = img;
    if (portadaEscena && !portadaEscena.hidden) pintarFichaje(portadaFoto, clubElegido, img);
  });
}

function abrirPresentacion(equipo) {
  const clubElegido = equipo || clubActual();
  if (!clubElegido) { showCoachLiga(); return; }
  if (!presentacion) return;
  pararPresentacion();
  presentacion.hidden = false;
  if (portadaEscena) portadaEscena.hidden = true;
  if (firmaEscena) firmaEscena.hidden = false;
  firmaFoto = null;
  prensaPlay();                       // la música arranca en el segundo 0 de la animación
  const nombreMister = (coach && coach.name) || 'El entrenador';
  const anim = getPresentacion();
  if (anim) anim.reproducir(clubElegido, nombreMister, (coach && coach.face) || '');
  cargarFoto((coach && coach.face) || '').then((img) => { firmaFoto = img; });
}

function cerrarPresentacion() {
  pararPresentacion();
  prensaStop();                       // CONTINUAR o Saltar: la música se corta y vuelve a 0
  if (presentacion) presentacion.hidden = true;
  if (firmaEscena) firmaEscena.hidden = false;
  if (portadaEscena) portadaEscena.hidden = true;
}

function terminarPresentacion() {
  cerrarPresentacion();
  openTemporada();           // CONTINUAR A LA TEMPORADA o Saltar: empieza la liga
}

// ------------------------------------------------------------ los botones
coachBack?.addEventListener('click', () => { audio.ui(); openMenu(); });
coachReadyBtn?.addEventListener('click', () => { audio.ui(); openMenu(); });
coachContinueBtn?.addEventListener('click', () => {
  audio.ui();
  if (clubActual()) openTemporada();    // ya hay club: este entrenador sigue su temporada
  else showCoachLiga();                 // le falta elegir liga y club
});
coachNewBtn?.addEventListener('click', () => {
  pendingFace = null;
  coachNote('');
  storeClub(null);                      // entrenador nuevo, carrera nueva: sin club
  ligaIndex = 0;
  audio.ui();
  showCoachStep('pick');
});
coachUploadBtn?.addEventListener('click', () => {
  audio.ui();
  if (coachFileInput) coachFileInput.click();       // a real tap opens the gallery
});
coachSkipBtn?.addEventListener('click', () => {
  pendingFace = { face: silhouetteFace(), faceKind: 'silhouette' };
  audio.ui();
  showNameStep();
});
coachSaveFaceBtn?.addEventListener('click', () => {
  if (!cropImage) return;
  pendingFace = { face: faceFromCrop(), faceKind: 'photo' };
  audio.ui();
  showNameStep();
});
coachNameBtn?.addEventListener('click', confirmCoachName);
coachNameInput?.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') {
    e.preventDefault();
    confirmCoachName();
  }
});
coachFileInput?.addEventListener('change', () => {
  const file = coachFileInput.files && coachFileInput.files[0];
  if (!file) return;
  try { coachFileInput.value = ''; } catch (err) { /* picking the same photo again still works */ }
  if (file.type && file.type.indexOf('image/') !== 0) {
    coachNote('Ese archivo no es una foto.');
    return;
  }
  openCropper(file);
});

// Dragging the photo inside the circle, with a finger or with the mouse: the
// pointer events cover both.
function cropPoint(e) {
  const rect = cropCanvas.getBoundingClientRect();
  const k = CROP_VIEW / (rect.width || CROP_VIEW);
  return { x: (e.clientX - rect.left) * k, y: (e.clientY - rect.top) * k };
}

cropCanvas?.addEventListener('pointerdown', (e) => {
  if (!cropImage) return;
  e.preventDefault();
  const p = cropPoint(e);
  cropDrag = { x: p.x, y: p.y, fromX: cropX, fromY: cropY, id: e.pointerId };
  try { cropCanvas.setPointerCapture(e.pointerId); } catch (err) { /* not fatal */ }
});

cropCanvas?.addEventListener('pointermove', (e) => {
  if (!cropDrag) return;
  e.preventDefault();
  const p = cropPoint(e);
  cropX = cropDrag.fromX + (p.x - cropDrag.x);
  cropY = cropDrag.fromY + (p.y - cropDrag.y);
  clampCrop();
  refreshCrop();
});

function endCropDrag() {
  if (!cropDrag) return;
  const id = cropDrag.id;
  cropDrag = null;
  try { cropCanvas.releasePointerCapture(id); } catch (err) { /* already released */ }
}

cropCanvas?.addEventListener('pointerup', endCropDrag);
cropCanvas?.addEventListener('pointercancel', endCropDrag);
cropCanvas?.addEventListener('lostpointercapture', endCropDrag);

cropZoomInput?.addEventListener('input', () => {
  const next = Math.min(CROP_ZOOM_MAX, Math.max(1, (Number(cropZoomInput.value) || 100) / 100));
  const k = next / (cropZoom || 1);
  cropZoom = next;
  cropX *= k;               // whatever sits in the middle of the circle stays there
  cropY *= k;
  clampCrop();
  refreshCrop();
});

// ------------------------------------------------- paso 3: pasar las ligas
ligaPrev?.addEventListener('click', () => moverLiga(-1));
ligaNext?.addEventListener('click', () => moverLiga(1));
ligaElegirBtn?.addEventListener('click', () => abrirClubes(LIGAS[ligaIndex].id));

// Arrastrar la bandera a izquierda o derecha pasa de liga; un toque sin arrastre
// abre los clubes de esa liga.
let swipeLiga = null;
ligaCard?.addEventListener('pointerdown', (e) => {
  swipeLiga = { x: e.clientX, recorrido: 0 };
  try { ligaCard.setPointerCapture(e.pointerId); } catch (err) { /* no es grave */ }
});
ligaCard?.addEventListener('pointermove', (e) => {
  if (!swipeLiga) return;
  const dx = e.clientX - swipeLiga.x;
  swipeLiga.recorrido = Math.max(swipeLiga.recorrido, Math.abs(dx));
  if (dx > 46) { swipeLiga = null; moverLiga(-1); }
  else if (dx < -46) { swipeLiga = null; moverLiga(1); }
});
ligaCard?.addEventListener('pointerup', () => {
  if (!swipeLiga) return;
  const fueUnToque = swipeLiga.recorrido < 12;
  swipeLiga = null;
  if (fueUnToque) abrirClubes(LIGAS[ligaIndex].id);
});
ligaCard?.addEventListener('pointercancel', () => { swipeLiga = null; });
ligaCard?.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' || e.key === ' ') {
    e.preventDefault();
    abrirClubes(LIGAS[ligaIndex].id);
  } else if (e.key === 'ArrowLeft') {
    e.preventDefault();
    moverLiga(-1);
  } else if (e.key === 'ArrowRight') {
    e.preventDefault();
    moverLiga(1);
  }
});

// ---------------------------------------------------- paso 4: los clubes
clubCambiarLigaBtn?.addEventListener('click', () => { audio.ui(); showCoachLiga(); });

// ------------------------------------------------- paso 5: la presentación
firmaSaltarBtn?.addEventListener('click', () => {
  audio.ui();
  const anim = getPresentacion();
  if (anim && anim.enMarcha) anim.saltar();     // corta el anuncio y abre la portada
  else showPortada(clubActual());
});
// CONTINUAR A LA TEMPORADA goes through the season film first; Saltar on the
// front page still jumps straight to the panel.
portadaContinuarBtn?.addEventListener('click', () => {
  audio.ui();
  cerrarPresentacion();                          // el periódico se cierra antes del vídeo
  pasarVideo(VIDEO_COMIENZO_TEMPORADA, openTemporada);
});
portadaSaltarBtn?.addEventListener('click', () => { audio.ui(); terminarPresentacion(); });

// =========================================================== LA TEMPORADA
// El panel del míster, el próximo partido, la clasificación de las 8 ligas, la
// plantilla, el calendario, los resultados de la jornada y los campeones. Todo
// lo que se ve aquí sale de src/temporada.js: esta parte solo pinta y escucha.
const tempEl = document.getElementById('temporada');
const tempCards = {
  panel: document.getElementById('tempPanel'),
  proximo: document.getElementById('tempProximo'),
  clasif: document.getElementById('tempClasif'),
  plantilla: document.getElementById('tempPlantilla'),
  calendario: document.getElementById('tempCalendario'),
  resultados: document.getElementById('tempResultados'),
  campeones: document.getElementById('tempCampeones'),
  goleadores: document.getElementById('tempGoleadores')
};
const tempCoachPhoto = document.getElementById('tempCoachPhoto');
const tempCoachName = document.getElementById('tempCoachName');
const tempClubName = document.getElementById('tempClubName');
const tempJornadaEl = document.getElementById('tempJornada');
const tempCrest = document.getElementById('tempCrest');
const tempShirt = document.getElementById('tempShirt');
const proxJornadaEl = document.getElementById('proxJornada');
const proxLocalCrest = document.getElementById('proxLocalCrest');
const proxLocalShirt = document.getElementById('proxLocalShirt');
const proxLocalName = document.getElementById('proxLocalName');
const proxVisitCrest = document.getElementById('proxVisitCrest');
const proxVisitShirt = document.getElementById('proxVisitShirt');
const proxVisitName = document.getElementById('proxVisitName');
const proxNota = document.getElementById('proxNota');
const clasBandera = document.getElementById('clasBandera');
const clasLigaNombre = document.getElementById('clasLigaNombre');
const clasPuntos = document.getElementById('clasPuntos');
const clasTabla = document.getElementById('clasTabla');
const plantPitch = document.getElementById('plantPitch');
const plantFormacion = document.getElementById('plantFormacion');
const plantPotencial = document.getElementById('plantPotencial');
const plantPresupuesto = document.getElementById('plantPresupuesto');
const plantCanteraBtn = document.getElementById('plantCanteraBtn');
const plantCanteraNota = document.getElementById('plantCanteraNota');
const tempPotencial = document.getElementById('tempPotencial');
const proxLocalPot = document.getElementById('proxLocalPot');
const proxVisitPot = document.getElementById('proxVisitPot');
const plantInfo = document.getElementById('plantInfo');
const plantBanquillo = document.getElementById('plantBanquillo');
const calTitulo = document.getElementById('calTitulo');
const calLista = document.getElementById('calLista');
const resBandera = document.getElementById('resBandera');
const resLigaNombre = document.getElementById('resLigaNombre');
const resJornadaEl = document.getElementById('resJornada');
const resLista = document.getElementById('resLista');
const campLista = document.getElementById('campLista');
const campChampions = document.getElementById('campChampions');

let temporada = null;        // la temporada en curso (null = todavía ninguna)
let partidoLiga = null;      // el partido de liga que se está jugando
let tempLigaIndex = 0;       // la liga que se ve en CLASIFICACIÓN y RESULTADOS
let tempJornadaVista = 1;    // la jornada que enseñan RESULTADOS
let tempHueco = -1;          // el hueco elegido en PLANTILLA (-1 = ninguno)

const ROL_CORTO = { GK: 'POR', DEF: 'DEF', MID: 'MED', FWD: 'DEL' };

// En qué lugar de LIGAS está esta liga (para abrir la clasificación en la tuya).
function indiceLiga(ligaId) {
  const i = LIGAS.findIndex((l) => l.id === ligaId);
  return i < 0 ? 0 : i;
}

function showTempStep(which) {
  for (const key of Object.keys(tempCards)) {
    const card = tempCards[key];
    if (card) card.hidden = key !== which;
  }
  if (tempEl) {
    tempEl.hidden = false;
    tempEl.scrollTop = 0;
  }
}

function cerrarTemporada() {
  if (tempEl) tempEl.hidden = true;
  tempHueco = -1;
}

// La temporada guardada de este club, o una nueva si no hay ninguna. Una
// temporada ya cerrada (se acabó y se volvió al menú) no se reabre: la
// siguiente empieza limpia en el paso de entrenador, liga y club.
function asegurarTemporada() {
  const equipo = clubActual();
  if (!equipo) return null;
  const guardada = cargarTemporada();
  if (guardada && guardada.cerrada) {
    temporada = crearTemporada(equipo);
    guardarTemporada(temporada);
    return temporada;
  }
  if (guardada && guardada.club === equipo.id) {
    temporada = guardada;
    // Una temporada guardada antes de las joyas no trae sello: se le pone uno,
    // así el escaparate de las cuatro joyas tiene su temporada y no se repite.
    if (!temporada.sello) {
      temporada.sello = selloDeTemporada();
      guardarTemporada(temporada);
    }
    return temporada;
  }
  temporada = crearTemporada(equipo);
  guardarTemporada(temporada);
  return temporada;
}

function openTemporada() {
  const equipo = clubActual();
  if (!equipo) { showCoachLiga(); return; }
  hideIntro();
  closePanels();
  closeCoach();
  cerrarChampions();
  menu.hidden = true;
  pausePanel.hidden = true;
  overPanel.hidden = true;
  if (!asegurarTemporada()) return;
  state = 'temporada';
  musicPlay();
  audio.ui();
  if (temporada.jornada > JORNADAS) {
    renderCampeones();
    showTempStep('campeones');
  } else {
    renderPanel();
    showTempStep('panel');
  }
}

// ------------------------------------------------------------- 1. el panel
function renderPanel() {
  const equipo = clubActual();
  if (!equipo || !temporada) return;
  if (tempCoachPhoto) {
    if (coach && coach.face) {
      tempCoachPhoto.src = coach.face;
      tempCoachPhoto.hidden = false;
    } else {
      tempCoachPhoto.hidden = true;
    }
  }
  if (tempCoachName) tempCoachName.textContent = (coach && coach.name) || 'Entrenador';
  if (tempClubName) tempClubName.textContent = equipo.nombre;
  if (tempPotencial) tempPotencial.textContent = 'Potencial Total ' + potencialDePlantilla(temporada.plantilla)
    + ' · 💰 ' + presupuestoDe(temporada.club);
  if (tempJornadaEl) {
    const j = Math.min(temporada.jornada, JORNADAS);
    tempJornadaEl.textContent = 'Jornada ' + j + ' de ' + JORNADAS;
  }
  pintarEscudo(tempCrest, equipo);
  pintarCamiseta(tempShirt, equipo);
}

// ----------------------------------------------------- 2. el próximo partido
function renderProximo() {
  const equipo = clubActual();
  if (!equipo || !temporada) return;
  const jornada = Math.min(temporada.jornada, JORNADAS);
  const rival = equipoPorId(rivalDe(temporada.liga, jornada, equipo.id));
  const partido = partidoDe(temporada.liga, jornada, equipo.id);

  if (proxJornadaEl) proxJornadaEl.textContent = 'Jornada ' + jornada + ' de ' + JORNADAS;
  if (proxLocalName) proxLocalName.textContent = equipo.nombre;
  if (proxVisitName) proxVisitName.textContent = rival ? rival.nombre : 'Rival';
  // El Potencial Total de los dos: la suma de la media de sus siete titulares.
  const miPotencial = potencialDePlantilla(temporada.plantilla);
  const suPotencial = rival ? potencialDeClub(rival.id) : 0;
  if (proxLocalPot) proxLocalPot.textContent = 'Potencial ' + miPotencial + ' · 💰 ' + presupuestoDe(equipo.id);
  if (proxVisitPot) proxVisitPot.textContent = rival ? 'Potencial ' + suPotencial + ' · 💰 ' + presupuestoDe(rival.id) : '';
  pintarEscudo(proxLocalCrest, equipo);
  pintarCamiseta(proxLocalShirt, equipo);
  if (rival) {
    pintarEscudo(proxVisitCrest, rival);
    pintarCamiseta(proxVisitShirt, rival);
  }
  if (proxNota) {
    const enCasa = partido ? partido.local === equipo.id : true;
    const sitio = rival
      ? (enCasa ? 'Juegas en casa contra el ' + rival.nombre + '.' : 'Visitas al ' + rival.nombre + '.')
      : 'No hay rival para esta jornada.';
    // y cómo pinta el partido según la diferencia de Potencial
    const dif = suPotencial ? miPotencial - suPotencial : 0;
    let como = ' Partido parejo: nadie tiene ventaja.';
    if (dif > 20) como = ' ' + Math.abs(dif) + ' puntos más: vas un poco más rápido, apuntas mejor e interceptas más.';
    else if (dif < -20) como = ' ' + Math.abs(dif) + ' puntos menos: el rival corre más y presiona mejor.';
    proxNota.textContent = sitio + como;
  }
}

// ------------------------------------------------ 3. la clasificación (8 ligas)
function filaClasificacion(textos, clase) {
  const fila = document.createElement('div');
  fila.className = 'clasFila' + (clase ? ' ' + clase : '');
  textos.forEach((t, i) => {
    const celda = document.createElement('span');
    if (i === 1) celda.className = 'clasNombre';
    celda.textContent = String(t);
    fila.appendChild(celda);
  });
  return fila;
}

function renderClasificacion() {
  const liga = LIGAS[tempLigaIndex] || LIGAS[0];
  if (!liga || !temporada) return;
  pintarBandera(clasBandera, liga.bandera);
  if (clasLigaNombre) clasLigaNombre.textContent = liga.nombre;

  const tabla = tablaDe(liga.id, temporada.resultados);
  if (clasTabla) {
    clasTabla.innerHTML = '';
    clasTabla.appendChild(filaClasificacion(
      ['#', 'Equipo', 'PJ', 'G', 'E', 'P', 'GF', 'GC', 'DG', 'PTS'], 'clasCabecera'
    ));
    tabla.forEach((f, i) => {
      const yo = f.id === temporada.club;
      const textos = [
        i + 1,
        f.nombre,
        f.pj, f.g, f.e, f.p, f.gf, f.gc,
        (f.dg > 0 ? '+' : '') + f.dg,
        f.pts
      ];
      const fila = filaClasificacion(textos, yo ? 'clasYo' : '');
      if (yo) fila.setAttribute('aria-current', 'true');
      clasTabla.appendChild(fila);
    });
  }
}

function cambiarLigaVista(paso) {
  tempLigaIndex = (tempLigaIndex + paso + LIGAS.length) % LIGAS.length;
  audio.ui();
  renderClasificacion();
}

// --------------------------------------------------------- 4. la plantilla
function pintarCampo() {
  if (!plantPitch || !temporada) return;
  const ctx = plantPitch.getContext('2d');
  const W = plantPitch.width;
  const H = plantPitch.height;
  ctx.clearRect(0, 0, W, H);

  const cesped = ctx.createLinearGradient(0, 0, 0, H);
  cesped.addColorStop(0, '#1f6b3a');
  cesped.addColorStop(1, '#123f24');
  ctx.fillStyle = cesped;
  ctx.fillRect(0, 0, W, H);

  ctx.fillStyle = 'rgba(255, 255, 255, 0.05)';
  for (let i = 0; i < 8; i += 2) ctx.fillRect((W / 8) * i, 0, W / 8, H);

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.5)';
  ctx.lineWidth = 3;
  ctx.strokeRect(12, 12, W - 24, H - 24);
  ctx.beginPath();
  ctx.moveTo(W / 2, 12);
  ctx.lineTo(W / 2, H - 12);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(W / 2, H / 2, Math.min(W, H) * 0.12, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeRect(12, H * 0.28, W * 0.13, H * 0.44);
  ctx.strokeRect(W - 12 - W * 0.13, H * 0.28, W * 0.13, H * 0.44);

  const siete = titularesDe(temporada.plantilla);
  const x0 = 46;
  const x1 = W - 46;
  const y0 = 52;
  const y1 = H - 52;
  siete.forEach((j, i) => {
    const px = x0 + j.slot.x * (x1 - x0);
    const py = y0 + j.slot.y * (y1 - y0);
    const r = 30;

    ctx.beginPath();
    ctx.arc(px, py, r, 0, Math.PI * 2);
    ctx.fillStyle = i === tempHueco ? '#ffd23f' : 'rgba(9, 20, 14, 0.82)';
    ctx.fill();
    ctx.lineWidth = i === tempHueco ? 5 : 3;
    ctx.strokeStyle = i === tempHueco ? '#fff3b0' : 'rgba(255, 255, 255, 0.75)';
    ctx.stroke();

    ctx.fillStyle = i === tempHueco ? '#1a1204' : '#ffffff';
    ctx.font = 'bold 22px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(j.dorsal), px, py);

    const nombre = j.nombre.length > 14 ? j.nombre.slice(0, 13) + '…' : j.nombre;
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.fillStyle = 'rgba(8, 16, 11, 0.65)';
    const ancho = ctx.measureText(nombre).width + 12;
    ctx.fillRect(px - ancho / 2, py + r + 5, ancho, 22);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(nombre, px, py + r + 16);

    // Sus Balones de Oro y sus Botas de Oro, pegados a la placa del nombre:
    // pelotas doradas primero y botas después, como en FICHAJES.
    const balones = Math.max(0, Math.round(Number(j.balonesDeOro) || 0));
    const botas = Math.max(0, Math.round(Number(j.botasDeOro) || 0));
    if (balones || botas) {
      const lado = 18;
      const yTrofeo = py + r + 16;
      let xTrofeo = px + ancho / 2 + 6 + lado / 2;
      for (let k = 0; k < balones; k++) {
        dibujarBalonMini(ctx, xTrofeo, yTrofeo, lado);
        xTrofeo += lado + 3;
      }
      for (let k = 0; k < botas; k++) {
        dibujarBotaMini(ctx, xTrofeo, yTrofeo, lado);
        xTrofeo += lado + 3;
      }
    }

    // y encima, su nivel (y su año de carrera): así se ve de un vistazo quién
    // es estrella (90 o 100) y quién está jugando su última temporada.
    ctx.font = 'bold 12px system-ui, sans-serif';
    const ultima = esUltimaTemporada(j);
    ctx.fillStyle = ultima ? '#ff8080' : ((j.nivel || 75) >= 90 ? '#ffd23f' : 'rgba(255, 255, 255, 0.78)');
    ctx.fillText('NIVEL ' + (j.nivel || 75) + ' · ' + etiquetaDeAno(j.temporadasJugadas), px, py - r - 9);
  });
}

function pintarBanquillo() {
  if (!plantBanquillo || !temporada) return;
  plantBanquillo.innerHTML = '';
  const hueco = tempHueco >= 0 ? formaDe(temporada.plantilla.forma).slots[tempHueco] : null;
  banquilloDe(temporada.plantilla).forEach((j) => {
    const boton = document.createElement('button');
    boton.type = 'button';
    boton.className = 'plantSuplente';
    boton.dataset.jugador = j.id;
    const encaja = hueco ? j.rol === hueco.role : false;
    if (hueco && !encaja) boton.classList.add('plantFuera');
    const dorsal = document.createElement('span');
    dorsal.className = 'plantDorsal';
    dorsal.textContent = String(j.dorsal);
    const nombre = document.createElement('span');
    nombre.textContent = j.nombre + ' · ' + (ROL_CORTO[j.rol] || j.rol) + ' · ' + j.nivel
      + (j.canterano ? ' · canterano' : '');
    // El año de carrera, en su propia etiqueta: en el 8 va en rojo.
    const ano = document.createElement('span');
    ano.className = 'plantAno' + (esUltimaTemporada(j) ? ' plantAnoFinal' : '');
    ano.textContent = esUltimaTemporada(j)
      ? etiquetaDeAno(j.temporadasJugadas) + ' · última'
      : etiquetaDeAno(j.temporadasJugadas);
    boton.appendChild(dorsal);
    boton.appendChild(nombre);
    boton.appendChild(ano);
    // Sus Balones de Oro y sus Botas de Oro, al lado del nombre.
    const insigniasBanquillo = insigniasDeJugador(j);
    if (insigniasBanquillo) boton.appendChild(insigniasBanquillo);
    boton.addEventListener('click', () => {
      if (tempHueco < 0) {
        if (plantInfo) plantInfo.textContent = 'Toca primero a uno de los siete del campo.';
        return;
      }
      if (!encaja) {
        if (plantInfo) plantInfo.textContent = 'Ese jugador es ' + (ROL_CORTO[j.rol] || j.rol) + ': el hueco pide ' + (ROL_CORTO[hueco.role] || hueco.role) + '.';
        return;
      }
      cambiarTitular(temporada.plantilla, tempHueco, j.id);
      guardarTemporada(temporada);
      // la alineación de la temporada manda también en FICHAJES
      fijarTitulares(temporada.club, temporada.plantilla.titulares);
      audio.ui();
      tempHueco = -1;
      renderPlantilla();
    });
    plantBanquillo.appendChild(boton);
  });
}

function renderPlantilla() {
  if (!temporada) return;
  // Lo que se haya hecho en FICHAJES (un canterano nuevo, un nombre cambiado)
  // aparece aquí al momento; y la alineación de esta pantalla se guarda para
  // que FICHAJES enseñe exactamente la misma.
  sincronizarPlantilla(temporada.plantilla, temporada.club);
  fijarTitulares(temporada.club, temporada.plantilla.titulares);
  const forma = formaDe(temporada.plantilla.forma);
  if (plantFormacion) plantFormacion.textContent = forma.etiqueta + ' · ' + forma.nombre;
  if (plantPotencial) plantPotencial.textContent = 'Potencial Total ' + potencialDePlantilla(temporada.plantilla)
    + ' · ' + titularesDe(temporada.plantilla).length + ' titulares';
  const pasta = presupuestoDe(temporada.club);
  if (plantPresupuesto) plantPresupuesto.textContent = '💰 Presupuesto ' + pasta;
  const puede = pasta >= COSTE_CANTERANO;
  if (plantCanteraBtn) {
    plantCanteraBtn.disabled = !puede;
    plantCanteraBtn.textContent = puede
      ? 'GENERAR CANTERANO (Coste: ' + COSTE_CANTERANO + ')'
      : 'GENERAR CANTERANO · Presupuesto insuficiente';
  }
  if (plantCanteraNota) {
    plantCanteraNota.textContent = puede
      ? 'Sorteo del 1 al 10: 1-5 nivel 50, 6-7 nivel 75, 8-9 nivel 90, 10 nivel 100.'
      : 'Presupuesto insuficiente: hacen falta ' + COSTE_CANTERANO + ' y quedan ' + pasta + '.';
  }
  document.querySelectorAll('#tempPlantilla [data-forma]').forEach((b) => {
    b.classList.toggle('plantFormaOn', b.dataset.forma === forma.id);
  });
  pintarCampo();
  pintarBanquillo();
  if (plantInfo) {
    plantInfo.textContent = tempHueco < 0
      ? 'Toca un jugador del campo y luego a uno del banquillo para cambiarlo.'
      : 'Hueco elegido: ' + (ROL_CORTO[forma.slots[tempHueco].role] || forma.slots[tempHueco].role) + '. Elige del banquillo.';
  }
}

// El botón de la cantera de la Plantilla: el club es el que se eligió al
// empezar la temporada.
if (plantCanteraBtn) {
  plantCanteraBtn.addEventListener('click', () => {
    if (!temporada) return;
    abrirCantera(temporada.club);
  });
}

// El toque en el campo se convierte a las coordenadas del canvas y se busca el
// jugador más cercano: así vale igual con el dedo y con el ratón.
function toqueEnCampo(e) {
  if (!plantPitch || !temporada) return;
  const caja = plantPitch.getBoundingClientRect();
  if (!caja.width || !caja.height) return;
  const x = ((e.clientX - caja.left) / caja.width) * plantPitch.width;
  const y = ((e.clientY - caja.top) / caja.height) * plantPitch.height;
  const forma = formaDe(temporada.plantilla.forma);
  const W = plantPitch.width;
  const H = plantPitch.height;
  const x0 = 46;
  const x1 = W - 46;
  const y0 = 52;
  const y1 = H - 52;
  let mejor = -1;
  let distancia = 60;
  forma.slots.forEach((slot, i) => {
    const px = x0 + slot.x * (x1 - x0);
    const py = y0 + slot.y * (y1 - y0);
    const d = Math.hypot(px - x, py - y);
    if (d < distancia) { distancia = d; mejor = i; }
  });
  tempHueco = mejor;
  renderPlantilla();
  if (mejor >= 0) audio.ui();
}

// ---------------------------------------------------------- 5. el calendario
function renderCalendario() {
  if (!temporada || !calLista) return;
  const equipo = clubActual();
  const liga = LIGAS[tempLigaIndex] || LIGAS[0];
  if (calTitulo) {
    calTitulo.textContent = (liga ? liga.nombre : 'Liga') + ' · Jornada ' + Math.min(temporada.jornada, JORNADAS) + ' de ' + JORNADAS;
  }
  calLista.innerHTML = '';
  for (let j = 1; j <= JORNADAS; j++) {
    const bloque = document.createElement('div');
    bloque.className = 'calJornada';
    const titulo = document.createElement('div');
    titulo.className = 'calJornadaTitulo';
    titulo.textContent = 'Jornada ' + j;
    bloque.appendChild(titulo);
    partidosDe(liga.id, j, temporada.resultados).forEach((p) => {
      const fila = document.createElement('div');
      const mio = equipo && (p.local === equipo.id || p.visitante === equipo.id);
      fila.className = 'calPartido' + (mio ? ' calMio' : '');
      const texto = document.createElement('span');
      texto.textContent = p.localNombre + ' - ' + p.visitanteNombre;
      const marca = document.createElement('span');
      marca.className = 'calMarcador' + (p.gl === null ? ' calPendiente' : '');
      marca.textContent = p.gl === null ? 'pendiente' : p.gl + ' - ' + p.gv;
      fila.appendChild(texto);
      fila.appendChild(marca);
      bloque.appendChild(fila);
    });
    calLista.appendChild(bloque);
  }
}

// -------------------------------------- 6. los resultados de esa jornada
function renderResultados() {
  if (!temporada) return;
  const liga = LIGAS[tempLigaIndex] || LIGAS[0];
  const equipo = clubActual();
  pintarBandera(resBandera, liga.bandera);
  if (resLigaNombre) resLigaNombre.textContent = liga.nombre;
  if (resJornadaEl) resJornadaEl.textContent = 'Jornada ' + tempJornadaVista + ' de ' + JORNADAS;
  if (!resLista) return;
  resLista.innerHTML = '';
  partidosDe(liga.id, tempJornadaVista, temporada.resultados).forEach((p) => {
    const fila = document.createElement('div');
    const mio = equipo && (p.local === equipo.id || p.visitante === equipo.id);
    fila.className = 'resFila' + (mio ? ' resMio' : '');
    const texto = document.createElement('span');
    texto.textContent = p.localNombre + ' - ' + p.visitanteNombre;
    const marca = document.createElement('span');
    marca.className = 'resGoles';
    marca.textContent = p.gl === null ? '—' : p.gl + ' - ' + p.gv;
    fila.appendChild(texto);
    fila.appendChild(marca);
    resLista.appendChild(fila);
  });
}

function cambiarLigaResultados(paso) {
  tempLigaIndex = (tempLigaIndex + paso + LIGAS.length) % LIGAS.length;
  audio.ui();
  renderResultados();
}

// -------------------------------------------------------- 7. los campeones
function renderCampeones() {
  if (!temporada) return;
  const cuadro = campeonesDe(temporada);
  if (campLista) {
    campLista.innerHTML = '';
    cuadro.forEach((fila) => {
      const caja = document.createElement('div');
      caja.className = 'campFila';

      const bandera = document.createElement('canvas');
      bandera.width = 60;
      bandera.height = 40;
      bandera.className = 'campBandera';
      bandera.setAttribute('aria-hidden', 'true');
      pintarBandera(bandera, fila.liga.bandera);

      const copa = document.createElement('span');
      copa.className = 'campCopa';
      // El trofeo de su liga, dibujado a mano en un canvas pequeño: plata con
      // asas y peana oscura en España, oro con corona en Inglaterra, la
      // ensaladera alemana, la copa azul italiana... los ocho son distintos.
      if (fila.campeon) {
        const copaDibujo = document.createElement('canvas');
        copaDibujo.width = 108;
        copaDibujo.height = 148;
        copaDibujo.setAttribute('aria-hidden', 'true');
        pintarTrofeo(copaDibujo, fila.liga.id, fila.campeon);
        copa.appendChild(copaDibujo);
      } else {
        copa.textContent = '🏆';
      }

      const texto = document.createElement('div');
      const liga = document.createElement('p');
      liga.className = 'campLiga';
      liga.textContent = fila.liga.nombre;
      const gana = document.createElement('p');
      gana.className = 'campNombre';
      gana.textContent = fila.campeon ? fila.campeon.nombre : '—';
      texto.appendChild(liga);
      texto.appendChild(gana);

      caja.appendChild(bandera);
      caja.appendChild(copa);
      caja.appendChild(texto);
      campLista.appendChild(caja);
    });
  }

  if (campChampions) {
    campChampions.innerHTML = '';
    const vistos = new Set();
    cuadro.forEach((fila) => {
      fila.clasificados.forEach((equipo, i) => {
        if (!equipo || vistos.has(equipo.id)) return;
        vistos.add(equipo.id);
        const plaza = document.createElement('span');
        plaza.className = 'campClasificado';
        const puesto = document.createElement('b');
        puesto.textContent = (i + 1) + 'º';
        plaza.appendChild(puesto);
        plaza.appendChild(document.createTextNode(equipo.nombre));
        campChampions.appendChild(plaza);
      });
    });
  }
}

// ------------------------------------------- jugar el partido de la jornada
// La IA rival de la LIGA aprieta un 8 % más que antes: sus reacciones y su
// toma de decisiones (decision, que también marca lo que tarda en estirarse el
// portero) y su precisión de pase y de tiro (punteria) se multiplican por 1,08
// en los partidos de Liga. Sólo se toca a los jugadores del rival y sólo desde
// este lanzador: los cruces de Champions siguen exactamente como estaban.
const REFUERZO_IA_LIGA = 1.08;
function reforzarIALiga() {
  const rival = game.userTeam === 'away' ? 'home' : 'away';
  const equipo = game.teams && game.teams[rival];
  if (!equipo) return;
  equipo.forEach((p) => {
    ['decision', 'punteria'].forEach((clave) => {
      if (typeof p[clave] === 'number') p[clave] *= REFUERZO_IA_LIGA;
    });
  });
}

function lanzarPartidoDeLiga() {
  const equipo = clubActual();
  if (!equipo || !temporada) return;
  const jornada = Math.min(temporada.jornada, JORNADAS);
  const rival = equipoPorId(rivalDe(temporada.liga, jornada, equipo.id));

  const homeKit = buildKit(equipo.colorPrimario, equipo.colorSecundario || '#39d98a', equipo);
  // El rival sale con sus colores y su patrón, salvo que choquen con los tuyos:
  // entonces se pone la negra de segunda equipación durante este partido.
  const awayKit = kitDeRival(
    equipo.colorPrimario,
    rival ? rival.colorPrimario : '#2b6cb0',
    rival,
    rival ? (rival.colorSecundario || '#ffffff') : '#ffca3a'
  );

  const siete = titularesDe(temporada.plantilla);
  game.startMatch({
    homeName: equipo.nombre,
    awayName: rival ? rival.nombre : 'Rival',
    homeKit,
    awayKit,
    homeCrest: crestFor(homeKit.shirt, 0),
    awayCrest: crestFor(awayKit.shirt, 1),
    homeSquad: siete.map((j) => ({ id: j.id, nombre: j.nombre, dorsal: j.dorsal, nivel: j.nivel })),
    // el rival baja al campo con los siete titulares de su plantilla viva
    // (fichajes, canteranos, joyas y cambios de alineación), no con la de siempre
    awaySquad: rival ? onceDeClub(rival.id) : null,
    // y los dos Potenciales Totales: de ellos sale la dificultad del partido
    homePotencial: potencialDePlantilla(temporada.plantilla),
    awayPotencial: rival ? potencialDeClub(rival.id) : null,
    homeSlots: siete.map((j) => ({ x: j.slot.x, y: j.slot.y }))
  });
  // La Liga se juega con la IA rival un 8 % más exigente (ver arriba).
  reforzarIALiga();

  partidoLiga = { jornada: jornada, rival: rival ? rival.id : null };
  cerrarTemporada();
  hideIntro();
  closePanels();
  closeCoach();
  menu.hidden = true;
  pausePanel.hidden = true;
  overPanel.hidden = true;
  musicStop();
  audio.ui();
  state = 'playing';
  last = performance.now();
}

// Quién marcó en el partido que se acaba de jugar: el motor apunta cada gol con
// el id del jugador que lo metió (game.anotadores), y de ahí salen las dos
// listas, la del local y la del visitante, para la tabla de goleadores.
function anotadoresDelPartido() {
  const lista = Array.isArray(game.anotadores) ? game.anotadores : [];
  const deLado = (lado) => lista.filter((g) => g && g.team === lado).map((g) => g.id).filter(Boolean);
  return { home: deLado('home'), away: deLado('away') };
}

// Los goles del cruce repartidos a los dos equipos del cuadro: el míster es
// siempre el local del motor, pero en el cuadro puede tocarle el a o el b.
function detalleDelCruce(lado, lista) {
  const quien = lista || anotadoresDelPartido();
  return lado === 'a'
    ? { a: quien.home || [], b: quien.away || [] }
    : { a: quien.away || [], b: quien.home || [] };
}

// El partido de liga ha terminado: el marcador real cuenta para la tabla y los
// otros 31 partidos de la jornada se simulan. Después, RESULTADOS DE LA JORNADA.
function terminarPartidoDeLiga() {
  const jugado = partidoLiga ? partidoLiga.jornada : (temporada ? temporada.jornada : 1);
  const golesFavor = game.score.home;      // el míster juega siempre como local del motor
  const golesContra = game.score.away;
  partidoLiga = null;
  if (temporada) {
    jugarJornada(temporada, golesFavor, golesContra, Math.random, anotadoresDelPartido());
    guardarTemporada(temporada);
    tempJornadaVista = jugado;
    tempLigaIndex = indiceLiga(temporada.liga);
  }
  state = 'temporada';
  musicPlay();
  renderResultados();
  showTempStep('resultados');
}

// El CONTINUAR de los resultados: al panel, o a los campeones si era la última.
function seguirTrasResultados() {
  if (!temporada) { openMenu(); return; }
  audio.ui();
  if (temporada.jornada > JORNADAS) {
    renderCampeones();
    showTempStep('campeones');
  } else {
    renderPanel();
    showTempStep('panel');
  }
}

// Deslizar con el dedo (o el ratón) pasa de liga, igual que en el carrusel del
// entrenador.
function conDeslizar(elemento, alPasar) {
  if (!elemento) return;
  let inicio = null;
  elemento.addEventListener('pointerdown', (e) => { inicio = { x: e.clientX }; });
  elemento.addEventListener('pointerup', (e) => {
    if (!inicio) return;
    const dx = e.clientX - inicio.x;
    inicio = null;
    if (dx > 42) alPasar(-1);
    else if (dx < -42) alPasar(1);
  });
  elemento.addEventListener('pointercancel', () => { inicio = null; });
}

// ---------------------------------------------------------------- los botones
document.getElementById('tempBack')?.addEventListener('click', () => { audio.ui(); openMenu(); });
document.getElementById('tempProximoBtn')?.addEventListener('click', () => {
  audio.ui();
  renderProximo();
  showTempStep('proximo');
});
document.getElementById('tempClasificacionBtn')?.addEventListener('click', () => {
  audio.ui();
  tempLigaIndex = indiceLiga(temporada.liga);
  renderClasificacion();
  showTempStep('clasif');
});
document.getElementById('tempPlantillaBtn')?.addEventListener('click', () => {
  audio.ui();
  tempHueco = -1;
  renderPlantilla();
  showTempStep('plantilla');
});
document.getElementById('tempCalendarioBtn')?.addEventListener('click', () => {
  audio.ui();
  tempLigaIndex = indiceLiga(temporada.liga);
  renderCalendario();
  showTempStep('calendario');
});
document.getElementById('proxVolverBtn')?.addEventListener('click', () => {
  audio.ui();
  renderPanel();
  showTempStep('panel');
});
document.getElementById('clasVolverBtn')?.addEventListener('click', () => {
  audio.ui();
  renderPanel();
  showTempStep('panel');
});
document.getElementById('plantVolverBtn')?.addEventListener('click', () => {
  audio.ui();
  tempHueco = -1;
  renderPanel();
  showTempStep('panel');
});
document.getElementById('calVolverBtn')?.addEventListener('click', () => {
  audio.ui();
  renderPanel();
  showTempStep('panel');
});
document.getElementById('jugarPartidoBtn')?.addEventListener('click', () => {
  audio.ui();
  // La entrada al estadio, a pantalla completa, y después el partido.
  pasarVideo(VIDEO_ENTRADA_ESTADIO, lanzarPartidoDeLiga);
});
document.getElementById('clasLigaPrev')?.addEventListener('click', () => cambiarLigaVista(-1));
document.getElementById('clasLigaNext')?.addEventListener('click', () => cambiarLigaVista(1));
document.getElementById('resPrev')?.addEventListener('click', () => cambiarLigaResultados(-1));
document.getElementById('resNext')?.addEventListener('click', () => cambiarLigaResultados(1));
document.getElementById('resContinuarBtn')?.addEventListener('click', seguirTrasResultados);
// --------------------------------------------------- el himno antes del sorteo
// Al dejar la liga atrás, el himno se ve y se oye a pantalla completa: el toque
// en "IR AL SORTEO DE CHAMPIONS" es justo lo que el navegador necesita para
// dejar sonar el vídeo. Solo cuando la película termina - o cuando el jugador
// pulsa Saltar - se abre el sorteo de octavos, y el mismo himno se queda
// sonando en bucle por las pantallas de la Champions.
const HIMNO_CHAMPIONS = './icons/himno%20champions.mp4';

function irAlSorteoDeChampions() {
  audio.ui();                       // el toque desbloquea el sonido del vídeo
  pasarVideo(HIMNO_CHAMPIONS, () => {
    openChampions();                // el sorteo de octavos, tal cual estaba
    // Terminado el vídeo, el himno sigue en bucle por el sorteo, el cuadro, los
    // resultados y los goleadores. champMusicPlay reintenta solo en el
    // siguiente toque si el móvil se niega a arrancarlo por su cuenta.
    try { champMusicPlay(); } catch (e) { /* el himno es un adorno */ }
  }, true);   // pedido dentro del mismo toque: el móvil deja sonar el audio
}

document.getElementById('campSorteoBtn')?.addEventListener('click', irAlSorteoDeChampions);

// Cada paso de la Champions (sorteo, cuadro, resultados, goleadores, campeón)
// pasa por aquí, así que este es el sitio para el himno: suena en las
// pantallas y se calla en cuanto el paso es el partido (ahí manda la música
// del vídeo de entrada al estadio). try/catch para no estropear nunca un paso.
function showChampStep(paso) {
  const salida = showChampStepBase.apply(this, arguments);
  try {
    if (paso === 'partido') champMusicStop();
    else champMusicPlay();
  } catch (e) { /* el himno es un adorno: nunca frena el torneo */ }
  return salida;
}
document.getElementById('tempGoleadoresBtn')?.addEventListener('click', () => {
  audio.ui();
  golTab = 'liga';
  golLigaIndex = -1;          // siempre abre en la liga del míster
  renderGoleadores();
  showTempStep('goleadores');
});
document.getElementById('golTabLiga')?.addEventListener('click', () => {
  audio.ui();
  golTab = 'liga';
  renderGoleadores();
});
document.getElementById('golTabChamp')?.addEventListener('click', () => {
  audio.ui();
  golTab = 'champions';
  renderGoleadores();
});
document.getElementById('golVolverBtn')?.addEventListener('click', () => {
  audio.ui();
  renderPanel();
  showTempStep('panel');
});

plantPitch?.addEventListener('pointerdown', toqueEnCampo);
document.querySelectorAll('#tempPlantilla [data-forma]').forEach((b) => {
  b.addEventListener('click', () => {
    if (!temporada) return;
    cambiarForma(temporada.plantilla, b.dataset.forma);
    guardarTemporada(temporada);
    audio.ui();
    tempHueco = -1;
    renderPlantilla();
  });
});
conDeslizar(clasLigaNombre ? clasLigaNombre.parentElement : null, cambiarLigaVista);
conDeslizar(resLigaNombre ? resLigaNombre.parentElement : null, cambiarLigaResultados);

// ==================================================== LOS GOLEADORES
// La quinta tarjeta de la temporada: los máximos goleadores de la liga del
// míster y los de la Champions, en dos pestañas. Cada fila lleva el puesto, el
// escudo del club, el nombre del jugador y sus goles.
let golTab = 'liga';
const golTabLiga = document.getElementById('golTabLiga');
const golTabChamp = document.getElementById('golTabChamp');
const golTitulo = document.getElementById('golTitulo');
const golLista = document.getElementById('golLista');
// El carrusel de ligas de GOLEADORES (el mismo de la clasificación).
const golCarrusel = document.getElementById('golCarrusel');
const golBandera = document.getElementById('golBandera');
const golLigaNombre = document.getElementById('golLigaNombre');
// Qué enseña GOLEADORES LIGA: -1 = la liga del míster, 0..7 = una liga,
// 8 = todas las ligas juntas (la Bota de Oro de los 64 clubes).
let golLigaIndex = -1;
const GOL_VISTAS = LIGAS.length + 1;

function escudoChico(equipo, ancho = 30, alto = 34) {
  const cv = document.createElement('canvas');
  cv.width = ancho * 2;
  cv.height = alto * 2;
  cv.style.width = ancho + 'px';
  cv.style.height = alto + 'px';
  cv.setAttribute('aria-hidden', 'true');
  if (equipo) pintarEscudo(cv, equipo);
  return cv;
}

function filaGoleador(fila, puesto, clubPropio) {
  const caja = document.createElement('div');
  caja.className = 'golFila' + (clubPropio && fila.club && fila.club.id === clubPropio ? ' golMio' : '');
  const pos = document.createElement('span');
  pos.className = 'golPos';
  pos.textContent = String(puesto);
  const texto = document.createElement('div');
  texto.className = 'golNombre';
  const nombre = document.createElement('b');
  nombre.textContent = fila.nombre;
  const club = document.createElement('span');
  club.textContent = (fila.club ? fila.club.nombre : '') + (fila.dorsal ? ' · ' + fila.dorsal : '');
  texto.appendChild(nombre);
  texto.appendChild(club);
  const goles = document.createElement('span');
  goles.className = 'golGoles';
  goles.textContent = String(fila.goles);
  caja.appendChild(pos);
  caja.appendChild(escudoChico(fila.club));
  caja.appendChild(texto);
  caja.appendChild(goles);
  return caja;
}

function pintarListaGoles(contenedor, filas, vacio, clubPropio) {
  if (!contenedor) return;
  contenedor.innerHTML = '';
  if (!filas.length) {
    const aviso = document.createElement('p');
    aviso.className = 'golVacio';
    aviso.textContent = vacio;
    contenedor.appendChild(aviso);
    return;
  }
  filas.forEach((fila, i) => contenedor.appendChild(filaGoleador(fila, i + 1, clubPropio)));
}

function renderGoleadores() {
  if (!temporada || !golLista) return;
  const mapa = asegurarGoleadores(temporada);
  const champions = golTab === 'champions';
  const liga = ligaPorId(temporada.liga);
  const propio = clubActual();
  if (golTabLiga) golTabLiga.classList.toggle('golTabOn', !champions);
  if (golTabChamp) golTabChamp.classList.toggle('golTabOn', champions);
  // El carrusel sólo tiene sentido en la pestaña de liga.
  if (golCarrusel) golCarrusel.style.display = champions ? 'none' : '';
  const vistas = GOL_VISTAS;
  if (golLigaIndex >= vistas) golLigaIndex = -1;
  const indice = golLigaIndex < 0 ? indiceLiga(temporada.liga) : golLigaIndex;
  const todas = indice >= LIGAS.length;
  const ligaVista = todas ? null : (LIGAS[indice] || LIGAS[0]);
  if (!champions) {
    pintarBandera(golBandera, todas ? 'union-europea' : ligaVista.bandera);
    if (golLigaNombre) golLigaNombre.textContent = todas ? 'Todas las Ligas' : ligaVista.nombre;
  }
  if (golTitulo) {
    golTitulo.textContent = champions
      ? 'Goleadores de la Champions'
      : todas
        ? 'Bota de Oro · todas las ligas'
        : 'Goleadores · ' + (ligaVista ? ligaVista.nombre : (liga ? liga.nombre : 'tu liga'));
  }
  const filas = champions
    ? tablaGoleadores((temporada.champions && temporada.champions.goleadores) || {}, { maximo: 25 })
    : todas
      ? tablaGoleadores(mapa.liga, { maximo: 25 })
      : tablaGoleadores(mapa.liga, { ligaId: ligaVista.id, maximo: 20 });
  pintarListaGoles(
    golLista,
    filas,
    champions
      ? 'Todavía no hay goles en la Champions. Se apuntan en el sorteo y en las eliminatorias.'
      : 'Todavía no hay goles. Juega una jornada y aparecerán aquí.',
    propio ? propio.id : null
  );
}

// Las flechas (y el dedo, con el mismo deslizamiento de la clasificación) pasan
// de liga en liga, y después de la octava entra "Todas las Ligas": la Bota de
// Oro, que suma los goles de los 64 equipos.
function cambiarLigaGoles(paso) {
  const desde = golLigaIndex < 0
    ? (temporada ? indiceLiga(temporada.liga) : 0)
    : golLigaIndex;
  golLigaIndex = (desde + paso + GOL_VISTAS) % GOL_VISTAS;
  audio.ui();
  renderGoleadores();
}

document.getElementById('golLigaPrev')?.addEventListener('click', () => cambiarLigaGoles(-1));
document.getElementById('golLigaNext')?.addEventListener('click', () => cambiarLigaGoles(1));
conDeslizar(golLigaNombre ? golLigaNombre.parentElement : null, cambiarLigaGoles);

// ====================================================== LA CHAMPIONS
// El sorteo, el cuadro, los resultados de cada ronda, la tanda de penaltis (que
// se tira en el campo), la pantalla del eliminado y la del campeón. Todo el
// cálculo está en src/champions.js; aquí sólo se pinta y se escucha.
const champEl = document.getElementById('champions');
const champCards = {
  sorteo: document.getElementById('champSorteo'),
  cuadro: document.getElementById('champCuadro'),
  ronda: document.getElementById('champRonda'),
  eliminado: document.getElementById('champEliminado'),
  campeon: document.getElementById('champCampeon'),
  gala: document.getElementById('champGala'),
  cierre: document.getElementById('champCierre'),
  goleadores: document.getElementById('champGoleadores')
};
const sorteoTitulo = document.getElementById('sorteoTitulo');
const sorteoLista = document.getElementById('sorteoLista');
const sorteoContinuarBtn = document.getElementById('sorteoContinuarBtn');
const cuadroTitulo = document.getElementById('cuadroTitulo');
const cuadroLista = document.getElementById('cuadroLista');
const cuadroJugarBtn = document.getElementById('cuadroJugarBtn');
const cuadroGoleadoresBtn = document.getElementById('cuadroGoleadoresBtn');
const cuadroSalirBtn = document.getElementById('cuadroSalirBtn');
const rondaTitulo = document.getElementById('rondaTitulo');
const rondaLista = document.getElementById('rondaLista');
const rondaContinuarBtn = document.getElementById('rondaContinuarBtn');
const elimTitulo = document.getElementById('elimTitulo');
const elimTexto = document.getElementById('elimTexto');
const elimEquipos = document.getElementById('elimEquipos');
const elimSimularBtn = document.getElementById('elimSimularBtn');
const elimCuadroBtn = document.getElementById('elimCuadroBtn');
const campeonCrest = document.getElementById('campeonCrest');
const campeonShirt = document.getElementById('campeonShirt');
const campeonNombre = document.getElementById('campeonNombre');
const campeonCuadro = document.getElementById('campeonCuadro');
const campeonGoleadoresBtn = document.getElementById('campeonGoleadoresBtn');
const campeonVolverBtn = document.getElementById('campeonVolverBtn');
const premiosLista = document.getElementById('premiosLista');
const premiosTotal = document.getElementById('premiosTotal');
const retiradosTotal = document.getElementById('retiradosTotal');
const retiradosLista = document.getElementById('retiradosLista');
const champGolLista = document.getElementById('champGolLista');
const champGolVolverBtn = document.getElementById('champGolVolverBtn');

let partidoChamp = null;      // el cruce de Champions que se está jugando
let champRondaVista = 0;
let sorteoReloj = null;
let tanda = null;             // la tanda de penaltis en curso, que se tira en el campo
let golChampDesde = 'cuadro'; // de dónde se abrió la tabla de goleadores europea

function showChampStepBase(que) {
  if (!champEl) return;
  champEl.hidden = false;
  Object.keys(champCards).forEach((clave) => {
    if (champCards[clave]) champCards[clave].hidden = clave !== que;
  });
  champEl.scrollTop = 0;
}

function cerrarChampions() {
  if (champEl) champEl.hidden = true;
  if (sorteoReloj) { clearTimeout(sorteoReloj); sorteoReloj = null; }
  tanda = null;
}

// La Champions de esta temporada, creándola si el guardado es antiguo.
function asegurarChampions() {
  if (!temporada) return null;
  let champ = temporada.champions;
  if (!champ || champ.v !== 1) {
    champ = crearChampions(temporada.club);
    temporada.champions = champ;
    guardarTemporada(temporada);
  }
  if (!Array.isArray(champ.cuadro) || champ.cuadro.length !== 4) champ.cuadro = [[], [], [], []];
  if (!champ.goleadores || typeof champ.goleadores !== 'object') champ.goleadores = {};
  if (!champ.club) champ.club = temporada.club;
  return champ;
}

function filaCruce(champ, tie) {
  const fila = document.createElement('div');
  const mio = tie.a === champ.club || tie.b === champ.club;
  fila.className = 'cruce' + (mio ? ' cruceMio' : '');
  const a = equipoPorId(tie.a);
  const b = equipoPorId(tie.b);
  fila.appendChild(escudoChico(a, 32, 38));
  const izq = document.createElement('span');
  izq.className = 'cruceNombre' + (tie.ganador && tie.ganador === tie.a ? ' cruceGana' : '');
  izq.textContent = a ? a.nombre : '—';
  fila.appendChild(izq);
  const marca = document.createElement('span');
  marca.className = 'cruceMarca' + (tie.gl === null || tie.gl === undefined ? ' crucePend' : '');
  marca.textContent = tie.gl === null || tie.gl === undefined ? 'vs' : marcadorTexto(tie);
  fila.appendChild(marca);
  const der = document.createElement('span');
  der.className = 'cruceNombre cruceDer' + (tie.ganador && tie.ganador === tie.b ? ' cruceGana' : '');
  der.textContent = b ? b.nombre : '—';
  fila.appendChild(der);
  fila.appendChild(escudoChico(b, 32, 38));
  return fila;
}

function pintarCuadroEn(contenedor, champ) {
  if (!contenedor) return;
  contenedor.innerHTML = '';
  RONDAS.forEach((r, i) => {
    const bloque = document.createElement('div');
    bloque.className = 'cuadroRonda';
    const titulo = document.createElement('h3');
    titulo.textContent = r.nombre;
    bloque.appendChild(titulo);
    const cruces = (champ.cuadro[i] || []).filter(Boolean);
    if (!cruces.length) {
      const vacia = document.createElement('p');
      vacia.className = 'cuadroVacia';
      vacia.textContent = i === 0 ? 'Sin sortear todavía' : 'Se sortea al acabar la ronda anterior';
      bloque.appendChild(vacia);
    } else {
      cruces.forEach((tie) => bloque.appendChild(filaCruce(champ, tie)));
    }
    contenedor.appendChild(bloque);
  });
}

function renderCuadro() {
  const champ = asegurarChampions();
  if (!champ) return;
  const ronda = champ.ronda | 0;
  if (cuadroTitulo) {
    cuadroTitulo.textContent = champ.campeon
      ? 'Cuadro final'
      : 'Cuadro · ' + nombreRonda(ronda);
  }
  pintarCuadroEn(cuadroLista, champ);
  const busca = estaVivo(champ, champ.club) ? cruceDe(champ, champ.club, ronda) : null;
  if (cuadroJugarBtn) {
    const puede = !!busca && !(busca.tie && busca.tie.ganador);
    cuadroJugarBtn.hidden = !puede;
    if (puede) cuadroJugarBtn.textContent = 'JUGAR ' + (RONDAS[ronda] ? RONDAS[ronda].corto : '');
  }
}

function renderRonda() {
  const champ = asegurarChampions();
  if (!champ || !rondaLista) return;
  const ronda = champRondaVista | 0;
  if (rondaTitulo) rondaTitulo.textContent = nombreRonda(ronda);
  rondaLista.innerHTML = '';
  (champ.cuadro[ronda] || []).filter(Boolean).forEach((tie) => rondaLista.appendChild(filaCruce(champ, tie)));
}

function renderGolChamp() {
  const champ = asegurarChampions();
  if (!champ) return;
  const propio = clubActual();
  pintarListaGoles(
    champGolLista,
    tablaGoleadores(champ.goleadores, { maximo: 25 }),
    'Todavía no hay goles en la Champions.',
    propio ? propio.id : null
  );
}

// --- el sorteo ------------------------------------------------------------
function sortearLaRonda(champ) {
  const ronda = champ.ronda | 0;
  if (champ.cuadro[ronda] && champ.cuadro[ronda].length) return champ.cuadro[ronda];
  champ.cuadro[ronda] = ronda === 0
    ? sortearOctavos(clasificadosDe(temporada))
    : sortearRonda(ganadoresDe(champ, ronda - 1));
  guardarTemporada(temporada);
  return champ.cuadro[ronda];
}

function abrirSorteo() {
  const champ = asegurarChampions();
  if (!champ) return;
  sortearLaRonda(champ);
  if (sorteoTitulo) sorteoTitulo.textContent = 'Sorteo de ' + nombreRonda(champ.ronda | 0).toLowerCase();
  showChampStep('sorteo');
  animarSorteo(champ);
}

function animarSorteo(champ) {
  if (!sorteoLista) return;
  const cruces = (champ.cuadro[champ.ronda | 0] || []).filter(Boolean);
  if (sorteoReloj) { clearTimeout(sorteoReloj); sorteoReloj = null; }
  sorteoLista.innerHTML = '';
  if (sorteoContinuarBtn) sorteoContinuarBtn.hidden = true;
  let i = 0;
  const paso = () => {
    sorteoReloj = null;
    if (i >= cruces.length) {
      if (sorteoContinuarBtn) sorteoContinuarBtn.hidden = false;
      return;
    }
    const caja = document.createElement('div');
    caja.className = 'sorteoFila';
    caja.appendChild(filaCruce(champ, cruces[i]));
    sorteoLista.appendChild(caja);
    audio.ui();
    i++;
    sorteoReloj = setTimeout(paso, 420);
  };
  paso();
}

function seguirTrasSorteo() {
  const champ = asegurarChampions();
  if (!champ) return;
  audio.ui();
  if (!estaVivo(champ, champ.club)) {
    mostrarEliminado(champ.ronda | 0);
    return;
  }
  renderCuadro();
  showChampStep('cuadro');
}

function seguirTrasRonda() {
  const champ = asegurarChampions();
  if (!champ) return;
  audio.ui();
  const ronda = champRondaVista | 0;
  if (ronda >= RONDAS.length - 1) {
    champ.campeon = ganadoresDe(champ, ronda)[0] || null;
    guardarTemporada(temporada);
    renderCampeon();
    showChampStep('campeon');
    return;
  }
  // Primero se cierra la ronda entera: los cruces que falten se simulan para
  // que la lista de ganadores esté escrita. Sólo después se mira si el míster
  // sigue dentro, y así quien acaba de ganar su eliminatoria (en el tiempo
  // reglamentario o por penaltis) nunca ve el cartel de "Has sido eliminado".
  simularRonda(champ, ronda, Math.random);
  const mia = cruceDe(champ, champ.club, ronda);
  const gane = !!(mia && mia.tie && mia.tie.ganador === champ.club);
  champ.ronda = ronda + 1;
  champ.cuadro[champ.ronda] = [];
  guardarTemporada(temporada);
  // El cartel de eliminado, sólo si de verdad perdió su partido.
  if (!gane && !estaVivo(champ, champ.club)) {
    mostrarEliminado(ronda);
    return;
  }
  abrirSorteo();
}

// La IA rival de la Champions juega un 5 % más blanda que en Liga: sus
// reacciones y su toma de decisiones (también la del portero, que tarda más en
// estirarse) y su precisión de pase y de tiro se multiplican por 0,95 en los
// partidos del torneo. Sólo se toca a los jugadores del rival, y sólo desde el
// cruce de Champions: los partidos de Liga y los amistosos no pasan por aquí y
// se quedan exactamente como estaban.
const MERMA_IA_CHAMPIONS = 0.95;
function mermarIAChampions() {
  const rival = game.userTeam === 'away' ? 'home' : 'away';
  const equipo = game.teams && game.teams[rival];
  if (!equipo) return;
  equipo.forEach((p) => {
    ['decision', 'intercepcion', 'punteria'].forEach((clave) => {
      if (typeof p[clave] === 'number') p[clave] *= MERMA_IA_CHAMPIONS;
    });
  });
}

// --- jugar el cruce del míster --------------------------------------------
function lanzarPartidoDeChampions() {
  const champ = asegurarChampions();
  if (!champ || !temporada) return;
  const busca = estaVivo(champ, champ.club) ? cruceDe(champ, champ.club, champ.ronda | 0) : null;
  if (!busca || !busca.tie) return;
  const tie = busca.tie;
  const yo = equipoPorId(champ.club);
  const rivalId = tie.a === champ.club ? tie.b : tie.a;
  const rival = equipoPorId(rivalId);
  if (!yo || !rival) return;
  const homeKit = buildKit(yo.colorPrimario, yo.colorSecundario || '#39d98a', yo);
  // Igual que en Liga: si las dos camisetas se parecen, el rival de negro.
  const awayKit = kitDeRival(
    yo.colorPrimario,
    rival.colorPrimario,
    rival,
    rival.colorSecundario || '#ffffff'
  );
  const siete = titularesDe(temporada.plantilla);
  game.startMatch({
    homeName: yo.nombre,
    awayName: rival.nombre,
    homeKit,
    awayKit,
    homeCrest: crestFor(homeKit.shirt, 0),
    awayCrest: crestFor(awayKit.shirt, 1),
    homeSquad: siete.map((j) => ({ id: j.id, nombre: j.nombre, dorsal: j.dorsal, nivel: j.nivel })),
    // el rival baja al campo con los siete titulares de su plantilla viva
    // (fichajes, canteranos, joyas y cambios de alineación), no con la de siempre
    awaySquad: rival ? onceDeClub(rival.id) : null,
    // y los dos Potenciales Totales: de ellos sale la dificultad del partido
    homePotencial: potencialDePlantilla(temporada.plantilla),
    awayPotencial: rival ? potencialDeClub(rival.id) : null,
    homeSlots: siete.map((j) => ({ x: j.slot.x, y: j.slot.y }))
  });
  // La Champions se juega con la IA rival un 5 % más blanda (ver arriba).
  mermarIAChampions();
  partidoChamp = { ronda: busca.ronda, indice: busca.indice, lado: tie.a === champ.club ? 'a' : 'b' };
  partidoLiga = null;
  cerrarTemporada();
  cerrarChampions();
  hideIntro();
  closePanels();
  closeCoach();
  menu.hidden = true;
  pausePanel.hidden = true;
  overPanel.hidden = true;
  musicStop();
  audio.ui();
  state = 'playing';
  last = performance.now();
}

// El partido de Champions ha terminado: el marcador real entra en el cuadro y,
// si hay empate, la tanda de penaltis la decide la persona.
function terminarPartidoDeChampions() {
  const info = partidoChamp;
  partidoChamp = null;
  const champ = asegurarChampions();
  if (!info || !champ) {
    state = 'temporada';
    return;
  }
  const cruces = champ.cuadro[info.ronda] || [];
  const tie = cruces[info.indice];
  state = 'champions';
  musicPlay();
  if (!tie) {
    renderCuadro();
    showChampStep('cuadro');
    return;
  }
  const golesMios = game.score.home;      // el míster juega siempre como local del motor
  const golesSuyos = game.score.away;
  tie.gl = info.lado === 'a' ? golesMios : golesSuyos;
  tie.gv = info.lado === 'a' ? golesSuyos : golesMios;
  if (tie.gl === tie.gv) {
    abrirTanda(info, golesMios, golesSuyos);
    return;
  }
  cerrarCruce(champ, tie, 0, 0, Math.random, detalleDelCruce(info.lado));
  simularRonda(champ, info.ronda, Math.random, info.indice);
  guardarTemporada(temporada);
  champRondaVista = info.ronda;
  renderRonda();
  showChampStep('ronda');
}

// --- la tanda de penaltis: se tira en el campo ----------------------------
// Ya no hay ventana con botones: la tanda se juega en el césped, con el mismo
// motor del partido (Game.startPens). Aquí solo se abre y, cuando el motor dice
// que está decidida, se cierra la eliminatoria y se va derechito al resumen.
function cerrarTandaReal() {
  const champ = asegurarChampions();
  const info = tanda;
  tanda = null;
  if (!champ || !info) {
    state = 'champions';
    return;
  }
  const kicks = (game && game.pens && game.pens.kicks) || { home: [], away: [] };
  const miLado = game && game.userTeam === 'away' ? 'away' : 'home';
  const nuestro = kicks[miLado] || [];
  const suyo = kicks[miLado === 'home' ? 'away' : 'home'] || [];
  const penMio = nuestro.filter(Boolean).length;
  const penSuyo = suyo.filter(Boolean).length;

  const cruces = champ.cuadro[info.ronda] || [];
  const tie = cruces[info.indice];
  if (!tie) {
    state = 'champions';
    renderCuadro();
    showChampStep('cuadro');
    return;
  }
  tie.gl = info.lado === 'a' ? info.golesMios : info.golesSuyos;
  tie.gv = info.lado === 'a' ? info.golesSuyos : info.golesMios;
  tie.pen = true;
  const pa = info.lado === 'a' ? penMio : penSuyo;
  const pb = info.lado === 'a' ? penSuyo : penMio;
  cerrarCruce(champ, tie, pa, pb, Math.random, detalleDelCruce(info.lado, info.anotadores));
  simularRonda(champ, info.ronda, Math.random, info.indice);
  guardarTemporada(temporada);
  champRondaVista = info.ronda;
  state = 'champions';
  musicPlay();
  renderRonda();
  showChampStep('ronda');
}

function abrirTanda(info, golesMios, golesSuyos) {
  const champ = asegurarChampions();
  if (!champ) return;
  const cruces = champ.cuadro[info.ronda] || [];
  const tie = cruces[info.indice];
  if (!tie) return;
  const rivalId = info.lado === 'a' ? tie.b : tie.a;
  const rival = equipoPorId(rivalId);
  tanda = {
    ronda: info.ronda,
    indice: info.indice,
    lado: info.lado,
    rival: (rival ? rival.nombre : 'RIVAL').toUpperCase(),
    golesMios: golesMios,
    golesSuyos: golesSuyos,
    // los goleadores del partido, guardados aquí porque la tanda puede durar y
    // el motor de juego ya no se vuelve a mirar
    anotadores: anotadoresDelPartido()
  };
  // la tanda se tira en el campo: el mismo motor del partido pone el balón en
  // el punto de penalti, hace chutar al que tira y hace volar al portero
  hideIntro();
  closePanels();
  closeCoach();
  menu.hidden = true;
  pausePanel.hidden = true;
  overPanel.hidden = true;
  musicStop();
  input.releaseAll();
  state = 'playing';
  last = performance.now();
  game.startPens();
}



// --- eliminado / sin clasificar -------------------------------------------
function mostrarEliminado(rondaPerdida) {
  const champ = asegurarChampions();
  if (!champ) return;
  const yo = equipoPorId(champ.club);
  const clasificado = clasificadosDe(temporada).some((e) => e.clubId === champ.club);
  if (elimTitulo) elimTitulo.textContent = clasificado ? 'Eliminado' : 'Sin Champions';
  if (elimTexto) {
    const nombre = yo ? yo.nombre : 'tu equipo';
    elimTexto.textContent = clasificado
      ? 'El ' + nombre + ' ha caído en ' + nombreRonda(rondaPerdida === undefined ? champ.ronda : rondaPerdida)
        + '. Puedes coger otro equipo vivo y llevarlo hasta la final, o simular el resto.'
      : 'El ' + nombre + ' no quedó entre los dos primeros de su liga, así que no juega la Champions. '
        + 'Puedes coger uno de los dieciséis clasificados o simular el torneo entero.';
  }
  if (elimEquipos) {
    elimEquipos.innerHTML = '';
    clubesVivos(champ).forEach((id) => {
      const equipo = equipoPorId(id);
      if (!equipo) return;
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'elimEquipo';
      b.appendChild(escudoChico(equipo, 26, 30));
      const n = document.createElement('span');
      n.textContent = equipo.nombre;
      b.appendChild(n);
      b.addEventListener('click', () => cogerEquipo(id));
      elimEquipos.appendChild(b);
    });
  }
  showChampStep('eliminado');
}

function cogerEquipo(clubId) {
  const champ = asegurarChampions();
  if (!champ || !temporada) return;
  champ.club = clubId;
  champ.tomado = true;
  // Se cambia de club de verdad: la plantilla del equipo anterior se tira
  // entera y se cargan los siete titulares reales del club nuevo, para que
  // jueguen ellos y sus goles cuenten para los goleadores de ese club.
  temporada.plantilla = crearPlantilla(clubId);
  guardarTemporada(temporada);
  audio.ui();
  renderCuadro();
  showChampStep('cuadro');
}

// Simula todo lo que queda: sortea cada ronda que falte y la juega entera.
function simularTorneo() {
  const champ = asegurarChampions();
  if (!champ) return null;
  let vueltas = 0;
  while (!champ.campeon && vueltas < 8) {
    vueltas++;
    const ronda = Math.min(champ.ronda | 0, RONDAS.length - 1);
    if (!champ.cuadro[ronda] || !champ.cuadro[ronda].length) {
      champ.cuadro[ronda] = ronda === 0
        ? sortearOctavos(clasificadosDe(temporada))
        : sortearRonda(ganadoresDe(champ, ronda - 1));
    }
    simularRonda(champ, ronda);
    if (ronda === RONDAS.length - 1) {
      champ.campeon = ganadoresDe(champ, ronda)[0] || null;
      break;
    }
    champ.cuadro[ronda + 1] = sortearRonda(ganadoresDe(champ, ronda));
    champ.ronda = ronda + 1;
  }
  guardarTemporada(temporada);
  return champ;
}

// ------------------------- los premios de fin de temporada ----------------
// Se pagan UNA sola vez por temporada: la primera vez que se proclama el
// campeón de Europa. Quedan apuntados en la temporada guardada (con su sello)
// para que volver a mirar la pantalla del campeón no los cobre otra vez.
function pagarPremiosDeTemporada(champ) {
  if (!temporada || !champ || !champ.campeon) return null;
  const sello = temporada.sello || '';
  if (temporada.premios && temporada.premios.sello === sello) return temporada.premios;
  const campeones = [];
  const clasificados = [];
  // Sólo cuentan las ligas que se han jugado enteras: si el míster se va
  // directo a la Champions, una liga a medias no corona a nadie.
  campeonesDe(temporada).forEach((fila) => {
    const jugada = fila.tabla.length > 0 && fila.tabla[0].pj >= JORNADAS;
    if (!jugada) return;
    if (fila.campeon && fila.campeon.id) campeones.push(fila.campeon.id);
    fila.clasificados.forEach((equipo) => {
      if (equipo && equipo.id) clasificados.push(equipo.id);
    });
  });
  const premios = repartirPremios({ campeones, clasificados, campeon: champ.campeon });
  premios.sello = sello;
  // El cierre de temporada también pasa la hoja del calendario: todos cumplen un
  // año y el que estaba en el Año 8 se retira. Va aquí, con el mismo sello, para
  // que ocurra exactamente una vez por campaña y quede apuntado.
  const paso = avanzarAnoDeJugadores();
  premios.retirados = paso.retirados;
  premios.cumplieron = paso.cumplieron;

  // Los que cuelgan las botas con algún Balón o Bota de Oro pasan al Salón de la
  // Fama la misma noche del cierre, antes de desaparecer de la plantilla.
  try {
    archivarLeyendas(paso.retirados);
  } catch (err) { /* el Salón es un adorno: el cierre de la temporada sigue igual */ }
  temporada.premios = premios;
  guardarTemporada(temporada);
  // La plantilla guardada de cada club se rehace sin los retirados.
  olvidarPlantillas();
  // La próxima campaña estrena escaparate: las 4 joyas se sortean de nuevo.
  renovarJoyas();
  return premios;
}

// El desglose, club por club, dentro de la tarjeta del campeón.
function pintarPremios(premios) {
  if (!premiosLista || !premiosTotal) return;
  premiosLista.innerHTML = '';
  const filas = (premios && premios.resumen) || [];
  if (!filas.length) {
    premiosTotal.textContent = 'Todavía no hay premios: se pagan al proclamarse el campeón.';
    return;
  }
  premiosTotal.textContent = 'Repartidos 💰 ' + premios.total + ' entre ' + filas.length + ' clubes.';
  filas.forEach((fila) => {
    const caja = document.createElement('div');
    caja.className = 'premioFila';
    const nombre = document.createElement('p');
    nombre.className = 'premioClub';
    nombre.textContent = fila.nombre;
    const importe = document.createElement('p');
    importe.className = 'premioImporte';
    importe.textContent = '+' + fila.importe;
    const detalle = document.createElement('p');
    detalle.className = 'premioDetalle';
    detalle.textContent = (fila.conceptos || []).join(' · ')
      + ' → presupuesto 💰 ' + fila.despues;
    caja.appendChild(nombre);
    caja.appendChild(importe);
    caja.appendChild(detalle);
    premiosLista.appendChild(caja);
  });
}

// La lista de los que se retiran, junto a los premios. Se lee de la temporada
// guardada, así que se puede volver a mirar sin que nadie se retire dos veces.
function pintarRetirados(premios) {
  if (!retiradosLista || !retiradosTotal) return;
  retiradosLista.innerHTML = '';
  const lista = (premios && premios.retirados) || [];
  if (!lista.length) {
    retiradosTotal.textContent = 'Nadie se ha retirado: todos siguen en activo.';
    return;
  }
  retiradosTotal.textContent = lista.length === 1
    ? 'Se retira 1 jugador.'
    : 'Se retiran ' + lista.length + ' jugadores.';
  // Los del club del míster, primero: son los que le importan de verdad.
  const propio = temporada ? temporada.club : '';
  const orden = lista.slice().sort((a, b) => {
    const aPropio = a.clubId === propio ? 0 : 1;
    const bPropio = b.clubId === propio ? 0 : 1;
    return aPropio - bPropio || String(a.club).localeCompare(String(b.club));
  });
  orden.forEach((r) => {
    const fila = document.createElement('div');
    fila.className = 'retiradoFila' + (r.clubId === propio ? ' retiradoPropio' : '');
    const nombre = document.createElement('p');
    nombre.className = 'retiradoNombre';
    nombre.textContent = r.nombre;
    const detalle = document.createElement('p');
    detalle.className = 'retiradoDetalle';
    const puesto = ROL_CORTO[r.rol] || r.rol;
    detalle.textContent = r.club + ' · ' + puesto + ' · nivel ' + r.nivel
      + ' · Año ' + TEMPORADAS_CARRERA + '/' + TEMPORADAS_CARRERA
      + (r.sustituto ? ' → entra ' + r.sustituto : '');
    fila.appendChild(nombre);
    fila.appendChild(detalle);
    retiradosLista.appendChild(fila);
  });
}

function irAlCampeon() {
  const champ = simularTorneo();
  if (!champ) return;
  renderCampeon();
  showChampStep('campeon');
}

function renderCampeon() {
  const champ = asegurarChampions();
  if (!champ) return;
  const equipo = champ.campeon ? equipoPorId(champ.campeon) : null;
  if (campeonNombre) campeonNombre.textContent = equipo ? equipo.nombre : 'Campeón';
  if (campeonCrest && equipo) pintarEscudo(campeonCrest, equipo);
  if (campeonShirt && equipo) pintarCamiseta(campeonShirt, equipo);
  pintarCuadroEn(campeonCuadro, champ);
  // Los dos trofeos de la temporada se deciden aquí, mientras las plantillas de
  // la campaña todavía existen: se guardan en localStorage y la gala los lee
  // después. Los premios y el paso de los años se pagan al llegar al cierre.
  asegurarGalardones(champ);
  arrancarFiesta(equipo);
}

// --------------- la gala de fin de temporada: Balón de Oro y Bota de Oro ----
// Entre la celebración del campeón y el cierre (premios y paso de los años) va
// la gala: primero el vídeo, luego la pantalla de los trofeos. Los dos ganadores
// salen de las tablas de goleadores que ya calcula la temporada: el Balón de Oro
// es el máximo goleador de la Champions y la Bota de Oro el de todas las ligas.
// Se guardan en localStorage para que el HISTORIAL los recuerde.
const VIDEO_BALON_ORO = './icons/balon%20oro.mp4';
const NOMBRES_RONDA = ['Octavos', 'Cuartos de final', 'Semifinales', 'Final'];
const galaFondoEl = document.getElementById('galaFondo');
const galaBalonEl = document.getElementById('galaBalon');
const galaBotaEl = document.getElementById('galaBota');
const galaBalonNombre = document.getElementById('galaBalonNombre');
const galaBalonClub = document.getElementById('galaBalonClub');
const galaBalonGoles = document.getElementById('galaBalonGoles');
const galaBalonNota = document.getElementById('galaBalonNota');
const galaBalonEscudo = document.getElementById('galaBalonEscudo');
const galaBalonCamiseta = document.getElementById('galaBalonCamiseta');
const galaBotaNombre = document.getElementById('galaBotaNombre');
const galaBotaGoles = document.getElementById('galaBotaGoles');
const galaBotaNota = document.getElementById('galaBotaNota');
const galaBotaEscudo = document.getElementById('galaBotaEscudo');
const campeonGalaBtn = document.getElementById('campeonGalaBtn');
const galaContinuarBtn = document.getElementById('galaContinuarBtn');
const cierrePanelBtn = document.getElementById('cierrePanelBtn');
const histVacioEl = document.getElementById('histVacio');
const histSelectorEl = document.getElementById('histSelector');
const histTemporadasEl = document.getElementById('histTemporadas');
const histSubtituloEl = document.getElementById('histSubtitulo');

let galaPide = 0;
let galaGuardada = null;      // los dos ganadores de esta temporada

// Hasta qué ronda llegó cada club en la Champions: 0 octavos, 1 cuartos,
// 2 semifinales, 3 final y 99 el campeón. Es el desempate del Balón de Oro.
function rondaDeCadaClub(champ) {
  const ronda = {};
  const cuadro = (champ && champ.cuadro) || [];
  cuadro.forEach((cruces, indice) => {
    (cruces || []).forEach((cruce) => {
      if (!cruce) return;
      [cruce.a, cruce.b].forEach((id) => {
        if (!id) return;
        const hasta = ronda[id];
        ronda[id] = hasta === undefined ? indice : Math.max(hasta, indice);
      });
    });
  });
  if (champ && champ.campeon) ronda[champ.campeon] = 99;
  return ronda;
}

function textoDeRonda(ronda) {
  if (ronda >= 99) return 'campeón de Europa';
  const nombre = NOMBRES_RONDA[ronda | 0];
  return nombre ? nombre.toLowerCase() : 'la Champions';
}

// Calcula los dos trofeos de la temporada y los guarda, una sola vez por sello:
// mirar la gala dos veces no cambia a los ganadores ni duplica el palmarés.
function asegurarGalardones(champ) {
  if (!champ) return null;
  const sello = (temporada && temporada.sello) || '';
  if (galaGuardada && galaGuardada.sello === sello) return galaGuardada;
  const yaEstaba = leerGalardones().find((fila) => sello && String(fila.sello || '') === sello);
  if (yaEstaba) { galaGuardada = yaEstaba; return galaGuardada; }
  let filasChamp = [];
  let filasLiga = [];
  try { filasChamp = tablaGoleadores(champ.goleadores || {}, { maximo: 60 }); } catch (e) { filasChamp = []; }
  try {
    const mapa = temporada ? asegurarGoleadores(temporada) : null;
    filasLiga = tablaGoleadores((mapa && mapa.liga) || {}, { maximo: 60 });
  } catch (e) { filasLiga = []; }
  const ganadores = elegirGanadores({
    champFilas: filasChamp,
    ligaFilas: filasLiga,
    rondaDeClub: rondaDeCadaClub(champ)
  });
  const entrada = {
    sello,
    fecha: new Date().toISOString(),
    campeon: champ.campeon || '',
    balon: fichaDeGanador(ganadores.balon),
    bota: fichaDeGanador(ganadores.bota)
  };
  galaGuardada = entrada;
  anotarGalardones(entrada);
  // Y el trofeo se le apunta al futbolista, dentro de sus propios datos: es
  // suyo, así que se lo lleva si lo fichan y se va con él al retirarse.
  try {
    [['balon', entrada.balon], ['bota', entrada.bota]].forEach(([tipo, ficha]) => {
      if (!ficha || !ficha.clubId || !ficha.jugadorId) return;
      const cuenta = anotarTrofeoDeJugador(ficha.clubId, ficha.jugadorId, tipo);
      // Si es de mi equipo, se apunta también en la plantilla que está en
      // pantalla, para que su trofeo salga ya al lado del nombre.
      if (temporada && Array.isArray(temporada.plantilla && temporada.plantilla.jugadores)) {
        if (String(ficha.clubId) !== String(temporada.club)) return;
        const vivo = temporada.plantilla.jugadores.find((j) => j && j.id === ficha.jugadorId);
        if (vivo && cuenta) {
          if (tipo === 'balon') vivo.balonesDeOro = cuenta.balon;
          else vivo.botasDeOro = cuenta.bota;
        }
      }
    });
  } catch (err) { /* si el guardado falla, la gala se ve igual */ }
  return galaGuardada;
}

// El botón de la celebración: para el himno de la Champions y pone el vídeo de
// la gala a pantalla completa y con sonido. Al acabar (o al saltarlo) se enseña
// la pantalla de los trofeos, que es la misma llamada.
function abrirGala() {
  audio.ui();
  asegurarGalardones(asegurarChampions());
  try { champMusicStop(); } catch (e) { /* el himno es un adorno: nunca frena la gala */ }
  pasarVideo(VIDEO_BALON_ORO, () => {
    showChampStep('gala');
    renderGala();
  });
}

// El lienzo del fondo se ajusta a la tarjeta ya visible, para que el confeti y
// los focos llenen la pantalla entera y no una esquina.
function dimensionarGala() {
  if (!galaFondoEl) return;
  const tarjeta = champCards.gala;
  const ancho = Math.max(320, Math.round((tarjeta && tarjeta.clientWidth) || 720));
  const alto = Math.max(560, Math.round((tarjeta && tarjeta.scrollHeight) || 1180));
  if (galaFondoEl.width !== ancho) galaFondoEl.width = ancho;
  if (galaFondoEl.height !== alto) galaFondoEl.height = alto;
}

function vaciarLienzo(lienzo) {
  if (!lienzo) return;
  const ctx = lienzo.getContext('2d');
  if (ctx) ctx.clearRect(0, 0, lienzo.width, lienzo.height);
}

function renderGala() {
  const champ = asegurarChampions();
  const datos = asegurarGalardones(champ);
  const balon = datos ? datos.balon : null;
  const bota = datos ? datos.bota : null;
  dimensionarGala();

  // El protagonista: el Balón de Oro.
  const equipoBalon = balon && balon.clubId ? equipoPorId(balon.clubId) : null;
  if (galaBalonNombre) galaBalonNombre.textContent = balon ? balon.nombre : 'Todavía sin goleadores';
  if (galaBalonClub) galaBalonClub.textContent = equipoBalon ? equipoBalon.nombre : '—';
  if (galaBalonGoles) {
    galaBalonGoles.textContent = balon
      ? (balon.goles === 1 ? '1 gol en la Champions' : balon.goles + ' goles en la Champions')
      : '—';
  }
  if (galaBalonNota) {
    if (!balon) galaBalonNota.textContent = 'La Champions no ha dejado goleadores esta temporada.';
    else if (balon.empatados > 1) {
      galaBalonNota.textContent = 'Empate a ' + balon.goles + ' goles: decide el equipo que llegó más lejos ('
        + textoDeRonda(balon.ronda) + ').';
    } else {
      galaBalonNota.textContent = 'Máximo goleador de la Champions · llegó a ' + textoDeRonda(balon.ronda) + '.';
    }
  }
  if (equipoBalon) {
    if (galaBalonEscudo) pintarEscudo(galaBalonEscudo, equipoBalon);
    if (galaBalonCamiseta) pintarCamiseta(galaBalonCamiseta, equipoBalon);
  } else {
    vaciarLienzo(galaBalonEscudo);
    vaciarLienzo(galaBalonCamiseta);
  }

  // El reconocimiento pequeño: la Bota de Oro.
  const equipoBota = bota && bota.clubId ? equipoPorId(bota.clubId) : null;
  if (galaBotaNombre) galaBotaNombre.textContent = bota ? bota.nombre : 'Todavía sin goleadores';
  if (galaBotaGoles) {
    galaBotaGoles.textContent = bota
      ? (bota.goles === 1 ? '1 gol en liga' : bota.goles + ' goles en liga')
      : '—';
  }
  if (galaBotaNota) {
    let liga = null;
    try { liga = bota && bota.liga ? ligaPorId(bota.liga) : null; } catch (e) { liga = null; }
    galaBotaNota.textContent = bota
      ? 'Líder de Todas las Ligas · ' + (equipoBota ? equipoBota.nombre : '—') + (liga && liga.nombre ? ' (' + liga.nombre + ')' : '')
      : 'Las ligas no han dejado goleadores esta temporada.';
  }
  if (equipoBota) pintarEscudo(galaBotaEscudo, equipoBota);
  else vaciarLienzo(galaBotaEscudo);

  // Y el brillo en movimiento: focos, confeti, trofeo y bota.
  if (!galaPide) galaPide = requestAnimationFrame(pintarGalaFrame);
}

function pintarGalaFrame(ahora) {
  galaPide = 0;
  const tarjeta = champCards.gala;
  if (!tarjeta || tarjeta.hidden || tarjeta.offsetParent === null) return;
  const t = ahora / 1000;
  pintarFondoGala(galaFondoEl, { t });
  pintarBalonDeOro(galaBalonEl, { t, placa: 'BALÓN DE ORO' });
  pintarBotaDeOro(galaBotaEl, { t });
  galaPide = requestAnimationFrame(pintarGalaFrame);
}

// ------- el registro permanente: la foto de la temporada para el HISTORIAL ---
// Se toma ANTES de pagar los premios, porque al pagarlos todos cumplen un año y
// los que se retiran desaparecen de las plantillas: si se tomara después, el
// Pichichi (y hasta el Balón de Oro) se quedaría sin nombre. Todo lo que se
// guarda son textos y números sueltos, así que la foto no depende de nada vivo.
function fotoDeTemporada(champ) {
  if (!temporada || !champ) return null;
  const yo = equipoPorId(temporada.club);
  const galardones = asegurarGalardones(champ) || {};
  let mapa = null;
  try { mapa = asegurarGoleadores(temporada); } catch (e) { mapa = null; }
  const ligas = campeonesDe(temporada).map((fila) => {
    // Sólo corona la liga que se ha jugado entera: si el míster se fue directo
    // a la Champions, una liga a medias no tiene campeón.
    const jugada = fila.tabla.length > 0 && fila.tabla[0].pj >= JORNADAS;
    let pichichi = null;
    try {
      const filas = tablaGoleadores((mapa && mapa.liga) || {}, { ligaId: fila.liga.id, maximo: 1 });
      if (filas.length) {
        pichichi = {
          nombre: filas[0].nombre,
          clubId: filas[0].club.id,
          club: filas[0].club.nombre,
          goles: filas[0].goles | 0
        };
      }
    } catch (e) { pichichi = null; }
    return {
      ligaId: fila.liga.id,
      liga: fila.liga.nombre,
      jugada,
      campeon: jugada && fila.campeon ? { id: fila.campeon.id, nombre: fila.campeon.nombre } : null,
      pichichi
    };
  });
  // La final, con el marcador puesto del lado del campeón (y los penaltis, si
  // la tanda decidió el título).
  const ultima = RONDAS.length - 1;
  const tie = (champ.cuadro && champ.cuadro[ultima] && champ.cuadro[ultima][0]) || null;
  const campeonId = champ.campeon || (tie && tie.ganador) || '';
  const final = { campeon: null, subcampeon: null, golesCampeon: 0, golesSubcampeon: 0, penaltis: null };
  if (tie && tie.ganador) {
    const ganaA = tie.ganador === tie.a;
    const rivalId = ganaA ? tie.b : tie.a;
    const delCampeon = equipoPorId(campeonId);
    const delRival = equipoPorId(rivalId);
    final.campeon = { id: campeonId, nombre: delCampeon ? delCampeon.nombre : 'Campeón' };
    final.subcampeon = { id: rivalId, nombre: delRival ? delRival.nombre : 'Subcampeón' };
    final.golesCampeon = ganaA ? (tie.gl | 0) : (tie.gv | 0);
    final.golesSubcampeon = ganaA ? (tie.gv | 0) : (tie.gl | 0);
    if (tie.pen) {
      final.penaltis = {
        campeon: ganaA ? (tie.pa | 0) : (tie.pb | 0),
        subcampeon: ganaA ? (tie.pb | 0) : (tie.pa | 0)
      };
    }
  }
  const miId = temporada.club || '';
  return {
    sello: temporada.sello || '',
    fecha: new Date().toISOString(),
    club: {
      id: miId,
      nombre: yo ? yo.nombre : '',
      liga: yo ? yo.liga : (temporada.liga || '')
    },
    // Quién dirigía al equipo en esa campaña, para que la tarjeta del HISTORIAL
    // lo pueda decir al lado del club. Es un campo más dentro de la misma
    // entrada: la clave y el resto de la foto no cambian, y las temporadas ya
    // guardadas (que no lo traen) se siguen leyendo igual.
    entrenadorNombre: cleanCoachName((coach && coach.name) || ''),
    campeonDeEuropa: campeonId,
    ligas,
    champions: final,
    balon: galardones.balon || null,
    bota: galardones.bota || null,
    // Los títulos de la campaña, para destacar en la cabecera los que ganó él.
    titulos: {
      champions: !!campeonId && campeonId === miId,
      liga: ligas.some((fila) => fila.campeon && fila.campeon.id === miId)
    }
  };
}

// Guarda la foto en el cajón de las temporadas. Va con red: nunca puede frenar
// el cierre de la temporada. Y se apunta UNA sola vez: en cuanto la temporada
// tiene su sello en el historial, volver a esta pantalla, cambiar de vista o
// pulsar el botón dos veces no duplica nada.
function anotarTemporadaEnHistorial(champ) {
  if (!temporada || !champ) return;
  if (temporada.enHistorial) return;               // ya está apuntada
  try {
    const foto = fotoDeTemporada(champ);
    if (!foto) return;
    if (!foto.sello) foto.sello = 'T' + (temporada.club || 'x') + '-' + Date.now();
    anotarTemporada(foto);
    // Los récords de goles de LEYENDAS: la Champions, la Bota de Oro y cada una
    // de las 8 ligas se quedan con su mejor temporada, y sólo cambian cuando una
    // campaña la supera de verdad. La primera vez la tabla se estrena con las
    // temporadas que ya estuvieran guardadas.
    asegurarRecords();
    anotarRecordsDeTemporada(foto);
    // Y el palmarés: los campeones de las 8 ligas suman una Liga cada uno y el
    // campeón de Europa suma una Champions. `sello` impide contarlo dos veces.
    sumarTitulos({
      sello: foto.sello,
      campeones: foto.ligas.filter((fila) => fila.campeon).map((fila) => fila.campeon.id),
      campeon: foto.campeonDeEuropa
    });
    temporada.enHistorial = foto.sello;            // queda marcada para siempre
    guardarTemporada(temporada);
  } catch (err) { /* el HISTORIAL es un adorno: el cierre sigue igual */ }
}

// El cierre: los premios económicos y el paso de los años (con las retiradas).
// Se pagan UNA sola vez por temporada, con el sello de los premios, así que
// volver a esta pantalla no cobra ni envejece a nadie dos veces.
function renderCierre() {
  const champ = asegurarChampions();
  // Primero la foto de la temporada, que después de envejecer ya no sería igual.
  anotarTemporadaEnHistorial(champ);
  const premios = pagarPremiosDeTemporada(champ);
  pintarPremios(premios);
  pintarRetirados(premios);
  showChampStep('cierre');
}

// El cierre se acaba aquí: la temporada ya está guardada en el HISTORIAL y se
// marca como cerrada, y se vuelve al menú principal (nunca al cuadro de la
// Champions). Sin club, EMPEZAR TEMPORADA arranca limpio en el paso de
// entrenador, liga y club, para la temporada siguiente.
function finalizarTemporadaYVolverAlMenu() {
  if (temporada) {
    temporada.cerrada = true;
    if (!temporada.enHistorial) temporada.enHistorial = temporada.sello || 'cierre';
    try { guardarTemporada(temporada); } catch (err) { /* sin sitio: se sigue igual */ }
    temporada = null;
  }
  storeClub(null);
  openMenu();
}


// El HISTORIAL enseña todas las temporadas jugadas, de la 1 en adelante: la
// final de la Champions, los dos trofeos individuales y los ocho campeones de
// liga con sus Pichichis. Toda la lista la dibuja src/historial.js; aquí sólo se
// le pasan las cajas de la pantalla.
function pintarHistorialTemporadas() {
  try {
    pintarHistorial({
      vacio: histVacioEl,
      selector: histSelectorEl,
      lista: histTemporadasEl,
      subtitulo: histSubtituloEl
    });
  } catch (err) { /* el HISTORIAL es un adorno: nunca frena el menú */ }
}

// -------------------------- la fiesta del título: jugadores y míster --------
// La copa grande, con la plantilla y el entrenador levantándola entre confeti.
// Se dibuja fotograma a fotograma en el canvas de la tarjeta del campeón, y
// solo mientras esa tarjeta está a la vista: al salir de ella, el bucle se para
// solo, así que no hay nada que apagar a mano.
let fiestaPide = 0;
let fiestaEquipo = null;
let fiestaCara = null;
let fiestaCaraUrl = '';

function arrancarFiesta(equipo) {
  const lienzo = document.getElementById('campeonTrofeo');
  if (!lienzo) return;
  if (equipo) fiestaEquipo = equipo;
  const url = coach && coach.face ? coach.face : '';
  if (url !== fiestaCaraUrl) {
    fiestaCaraUrl = url;
    fiestaCara = url ? cargarCara(url, () => arrancarFiesta(equipo)) : null;
  }
  if (!fiestaPide) fiestaPide = requestAnimationFrame(pintarFiestaFrame);
}

function pintarFiestaFrame(ahora) {
  fiestaPide = 0;
  const lienzo = document.getElementById('campeonTrofeo');
  const tarjeta = document.getElementById('champCampeon');
  if (!lienzo) return;
  // Si la tarjeta del campeón ya no se ve, el bucle se para solo.
  if (!tarjeta || tarjeta.hidden || tarjeta.offsetParent === null) return;
  pintarFiesta(lienzo, { equipo: fiestaEquipo, cara: fiestaCara, t: ahora / 1000 });
  fiestaPide = requestAnimationFrame(pintarFiestaFrame);
}

function abrirGolChamp(desde) {
  golChampDesde = desde === 'campeon' ? 'campeon' : 'cuadro';
  renderGolChamp();
  showChampStep('goleadores');
}

function volverDeGolChamp() {
  audio.ui();
  if (golChampDesde === 'campeon') {
    renderCampeon();
    showChampStep('campeon');
    return;
  }
  renderCuadro();
  showChampStep('cuadro');
}

function openChampions() {
  const equipo = clubActual();
  if (!equipo) { showCoachLiga(); return; }
  if (!asegurarTemporada()) return;
  const champ = asegurarChampions();
  if (!champ) return;
  hideIntro();
  closePanels();
  closeCoach();
  cerrarTemporada();
  menu.hidden = true;
  pausePanel.hidden = true;
  overPanel.hidden = true;
  state = 'champions';
  musicPlay();
  audio.ui();
  const ronda = champ.ronda | 0;
  if (champ.campeon) { renderCampeon(); showChampStep('campeon'); return; }
  if (!champ.cuadro[ronda] || !champ.cuadro[ronda].length) { abrirSorteo(); return; }
  if (!estaVivo(champ, champ.club) && !champ.cuadro[ronda].every((t) => t && t.ganador)) {
    mostrarEliminado(ronda);
    return;
  }
  renderCuadro();
  showChampStep('cuadro');
}

cuadroJugarBtn?.addEventListener('click', () => {
  audio.ui();
  // La misma entrada al estadio que en liga, y luego el partido de Champions.
  pasarVideo(VIDEO_ENTRADA_ESTADIO, lanzarPartidoDeChampions);
});
cuadroGoleadoresBtn?.addEventListener('click', () => abrirGolChamp('cuadro'));
cuadroSalirBtn?.addEventListener('click', () => { audio.ui(); openTemporada(); });
sorteoContinuarBtn?.addEventListener('click', seguirTrasSorteo);
rondaContinuarBtn?.addEventListener('click', seguirTrasRonda);
elimSimularBtn?.addEventListener('click', () => { audio.ui(); irAlCampeon(); });
elimCuadroBtn?.addEventListener('click', () => { audio.ui(); renderCuadro(); showChampStep('cuadro'); });
campeonGoleadoresBtn?.addEventListener('click', () => abrirGolChamp('campeon'));
campeonVolverBtn?.addEventListener('click', () => { audio.ui(); openTemporada(); });
campeonGalaBtn?.addEventListener('click', abrirGala);
galaContinuarBtn?.addEventListener('click', () => { audio.ui(); renderCierre(); });
cierrePanelBtn?.addEventListener('click', () => { audio.ui(); finalizarTemporadaYVolverAlMenu(); });
champGolVolverBtn?.addEventListener('click', volverDeGolChamp);

// ------------------------------------------------------------------- start
// A scripted run (?screenshot, ?selftest, ?sim) never sees the black screen or
// the film: it goes straight to what it came to look at. A person always does.
if (SCREENSHOT || SELFTEST || SIM) {
  hideIntro();
  state = 'menu';
  menu.hidden = false;
}

if (SELFTEST) {
  fitCanvas();
  runSelfTest();
} else if (SCREENSHOT) {
  startGame();
  requestAnimationFrame(frame);
} else if (SIM) {
  // ?sim: a match ready to be stepped by hand from a browser console or a
  // scripted check (?sim alone draws one frame)
  startGame();
  game.draw(game.ctx);
} else {
  game.resize(cssW, cssH);
  requestAnimationFrame(frame);
}

window.__game = game;
window.__input = input;
window.__capture = () => canvas.toDataURL('image/png');

// What the match is doing right now, as plain data (used by scripted checks).
window.__state = () => {
  const b = game.ball;
  return {
    phase: game.phase,
    half: game.half,
    clock: game.clockText(),
    clockSeconds: +game.clock.toFixed(2),
    halfSeconds: CFG.match.halfSeconds,
    halfLabel: game.halfLabel(),
    score: { ...game.score },
    shots: { ...game.stats.shots },
    players: game.players ? game.players.length : 0,
    owner: b.owner ? b.owner.team + '#' + b.owner.number : null,
    ball: { x: +b.x.toFixed(2), y: +b.y.toFixed(2), z: +b.z.toFixed(2), speed: +b.speed.toFixed(2), inGoal: b.inGoal || null },
    user: game.userPlayer ? game.userPlayer.team + '#' + game.userPlayer.number : null,
    banner: +game.hud.goalBanner.toFixed(2),
    crowd: +game.stadium.excitement.toFixed(2),
    pens: {
      state: game.pens.state,
      turn: game.pens.turn,
      home: game.pens.kicks.home.slice(),
      away: game.pens.kicks.away.slice(),
      done: !!game.pens.done,
      winner: game.pens.winner || null
    },
    result: game.resultText || null,
    error: window.__lastError || null
  };
};

// Step the match by hand, without a screen, and report where it got to.
window.__sim = (seconds) => {
  const n = Math.max(1, Math.round(seconds * 60));
  for (let i = 0; i < n; i++) {
    game.update(1 / 60);
    input.endFrame();
  }
  return window.__state();
};

window.__draw = () => { game.draw(game.ctx); return true; };

// Colour statistics of the last painted frame: enough to prove the pitch,
// the stands, the kits and the scoreboard really reached the screen.
window.__pixelStats = () => {
  const c = canvas;
  const data = game.ctx.getImageData(0, 0, c.width, c.height).data;
  const cw = c.width;
  const ch = c.height;
  const bands = 6;
  const acc = [];
  for (let i = 0; i < bands; i++) acc.push({ r: 0, g: 0, b: 0, n: 0 });
  const seen = new Set();
  const out = { w: cw, h: ch, white: 0, green: 0, red: 0, blue: 0, dark: 0, colours: 0, bands: [] };
  for (let y = 0; y < ch; y += 2) {
    const band = Math.min(bands - 1, Math.floor((y / ch) * bands));
    const a = acc[band];
    for (let x = 0; x < cw; x += 2) {
      const i = (y * cw + x) * 4;
      const r = data[i];
      const g = data[i + 1];
      const b = data[i + 2];
      if (data[i + 3] < 8) continue;
      a.r += r; a.g += g; a.b += b; a.n++;
      if (r >= 200 && g >= 200 && b >= 200) out.white++;
      if (g > r + 12 && g > b + 12) out.green++;
      if (r > 100 && r > g + 35 && r > b + 35) out.red++;
      if (b > 100 && b > g + 35 && b > r + 15) out.blue++;
      if (r < 40 && g < 40 && b < 40) out.dark++;
      seen.add(((r >> 3) << 10) | ((g >> 3) << 5) | (b >> 3));
    }
  }
  out.bands = acc.map((a) => ({
    r: Math.round(a.r / (a.n || 1)),
    g: Math.round(a.g / (a.n || 1)),
    b: Math.round(a.b / (a.n || 1))
  }));
  out.colours = seen.size;
  return out;
};
