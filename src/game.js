// ---------------------------------------------------------------------------
//  The match: rules, clock, halves, fouls, the penalty shoot-out, ball physics,
//  who owns the ball, and the order everything is drawn in.
// ---------------------------------------------------------------------------

import { CFG, TEAM_PRESETS, SKIN_TONES, HAIR_TONES, clamp, lerp, nivelFactor } from './config.js';
import { View } from './view.js';
import { Stadium } from './pitch.js';
import { Ball, Player } from './entities.js';
import { updateAI } from './ai.js';
import { Hud } from './hud.js';
import { BenchCoach } from './coach.js';

const L = CFG.pitch.length;
const W = CFG.pitch.width;
const HALF_W = W / 2;
const MOUTH_Y0 = HALF_W - CFG.pitch.goalWidth / 2;
const MOUTH_Y1 = HALF_W + CFG.pitch.goalWidth / 2;

const NUMBERS = [1, 4, 5, 8, 6, 9, 11];

// ---------------------------------------------------------------------------
//  La ventaja del míster. Todo lo que hace el partido más divertido y más de
//  tu lado vive aquí, junto, para poder retocarlo de un vistazo: son sólo
//  multiplicadores sobre los números de CFG, así que los partidos simulados de
//  la liga (que no pasan por este motor) no cambian ni un gol.
// ---------------------------------------------------------------------------
const VENTAJA = {
  // Posesión y robo ya no viven aquí: el balón se coge, se retiene y se roba
  // con las mismas reglas para tu equipo y para el rival (ver updatePossession
  // y tryTackle). Lo que queda es sólo movilidad y puntería.
  velocidad: 1.27,     // tu punta con el balón (× walkSpeed): ~35 % más que el que te persigue
  velocidadSin: 1.32,  // tu punta sin el balón
  aceleron: 2.6,       // tu aceleración (× CFG.player.accel): giras al instante
  frenada: 0.018,      // lo que queda de tu velocidad al soltar el stick
  fuerzaTiro: 0.20,    // potencia extra en tu chut
  precisionMia: 0.62,  // dispersión de tu chut (×): menos es más puntería
  rumboMio: 0.75,      // y menos tembleque al elegir el palo
  porteroRival: 0.80   // lo que llega un portero rival (× su alcance)
};

export class Game {
  constructor(canvas, input, audio) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.input = input;
    this.audio = audio;
    this.view = new View(canvas.clientWidth || 960, canvas.clientHeight || 540);
    this.stadium = new Stadium();
    this.hud = new Hud();
    this.ball = new Ball();

    this.phase = 'menu';
    this.time = 0;
    this.clock = 0;
    this.half = 1;
    this.timer = 0;
    this.score = { home: 0, away: 0 };
    this.stats = { shots: { home: 0, away: 0 }, goals: { home: 0, away: 0 } };
    this.charge = 0;
    this.switchCooldown = 0;
    this.userTeam = 'home';
    this.userPlayer = null;
    this.testMode = false;          // used by the scripted self-test
    // Las cifras que el self-test lee del propio juego. lastShotSpeed guarda la
    // velocidad con la que sale el balón, porque en cuanto el balón muere en la
    // red o se para, su propia velocidad ya no dice nada del chut.
    this.testLog = { shots: 0, goals: 0, tackles: 0, saves: 0, lastShotSpeed: 0 };
    this.onExitToMenu = null;

    this.pens = {
      kicks: { home: [], away: [] },
      turn: 'home',
      state: 'aim',
      timer: 0,
      done: false,
      aimY: 0,
      taken: 0
    };

    this.configure({
      homeName: 'ROJO FC',
      awayName: 'AZUL FC',
      homeKit: TEAM_PRESETS[0].kit,
      awayKit: TEAM_PRESETS[1].kit,
      homeCrest: { bg: TEAM_PRESETS[0].kit.shirt, fg: '#ffffff', shape: 'stripe' },
      awayCrest: { bg: TEAM_PRESETS[1].kit.shirt, fg: '#ffffff', shape: 'ring' }
    });
  }

  // ------------------------------------------------------------------ setup
  configure(opts) {
    this.homeName = (opts.homeName || 'ROJO FC').slice(0, 14).toUpperCase();
    this.awayName = (opts.awayName || 'AZUL FC').slice(0, 14).toUpperCase();
    this.homeKit = opts.homeKit;
    this.awayKit = opts.awayKit;
    this.homeCrest = opts.homeCrest || { bg: opts.homeKit.shirt, fg: '#ffffff', shape: 'stripe' };
    this.awayCrest = opts.awayCrest || { bg: opts.awayKit.shirt, fg: '#ffffff', shape: 'ring' };
    // La temporada puede mandar su once: los dorsales elegidos en PLANTILLA y su
    // forma (dónde se colocan los siete). Si no llegan, todo sigue como antes.
    // Cada futbolista trae además su nombre y su nivel (50-100): el nombre sale
    // en la pantalla del gol y el nivel le da algo más de velocidad y puntería.
    this.homeSquad = Array.isArray(opts.homeSquad) ? opts.homeSquad : null;
    this.awaySquad = Array.isArray(opts.awaySquad) ? opts.awaySquad : null;
    // El Potencial Total de cada lado (la suma de la media de sus siete). Con
    // más de 20 puntos de diferencia el partido se inclina: el que va por
    // delante corre un poco más, apunta mejor e intercepta más, y el otro sufre.
    this.homePotencial = Number.isFinite(opts.homePotencial) ? opts.homePotencial : null;
    this.awayPotencial = Number.isFinite(opts.awayPotencial) ? opts.awayPotencial : null;
    this.homeSlots = Array.isArray(opts.homeSlots) && opts.homeSlots.length === CFG.match.formation.length
      ? opts.homeSlots
      : null;
    this.stadium.setKits(this.homeKit.shirt, this.awayKit.shirt);
    if (this.coach) this.coach.color = this.homeKit.shirt;
  }

  resize(w, h) {
    this.view.resize(w, h);
    this.stadium.layout(this.view);
  }

  buildTeams() {
    const make = (team) => {
      const kit = team === 'home' ? this.homeKit : this.awayKit;
      const once = team === 'home' ? this.homeSquad : this.awaySquad;
      const forma = team === 'home' && this.homeSlots
        ? CFG.match.formation.map((slot, i) => ({ ...slot, x: this.homeSlots[i].x, y: this.homeSlots[i].y }))
        : CFG.match.formation;
      return forma.map((slot, i) => {
        const x = team === 'home' ? slot.x * L : L - slot.x * L;
        const y = slot.y * W;
        return new Player({
          team,
          role: slot.role,
          slot: { x: slot.x, y: slot.y },
          kit,
          name: (once && once[i] && once[i].nombre) || '',
          squadId: (once && once[i] && once[i].id) || '',
          nivel: (once && once[i] && once[i].nivel) || 75,
          esMio: team === this.userTeam,
          number: (once && once[i] && once[i].dorsal) || NUMBERS[i] || i + 1,
          skin: SKIN_TONES[(i * 3 + (team === 'home' ? 0 : 2)) % SKIN_TONES.length],
          hair: HAIR_TONES[(i * 5 + (team === 'home' ? 1 : 4)) % HAIR_TONES.length],
          x,
          y,
          facing: team === 'home' ? 1 : -1
        });
      });
    };
    this.teams = { home: make('home'), away: make('away') };
    this.players = [...this.teams.home, ...this.teams.away];
    this.setUserPlayer(this.teams.home[4] || this.teams.home[3]);
  }

  // ------------------------------------------- la dificultad del partido
  // Se compara el Potencial Total de tu equipo con el del rival. Con más de 20
  // puntos de ventaja tus siete van un poco más rápidos, apuntan mejor e
  // interceptan más, y el rival va algo más lento y falla más; con más de 20 de
  // desventaja es al revés, pero sin pasarse: se puede ganar jugando bien. Con
  // 20 puntos o menos de diferencia el partido es parejo y nadie tiene ventaja.
  aplicarPotencial() {
    const mio = this.homePotencial;
    const suyo = this.awayPotencial;
    const hayDatos = Number.isFinite(mio) && Number.isFinite(suyo);
    const dif = hayDatos ? mio - suyo : 0;
    this.diferenciaPotencial = dif;

    let casa = { ritmo: 1, punteria: 1, intercepcion: 1, acoso: 1, decision: 1 };
    let fuera = { ritmo: 1, punteria: 1, intercepcion: 1, acoso: 1, decision: 1 };
    if (dif > 20) {
      casa = { ritmo: 1.06, punteria: 1.20, intercepcion: 1.35, acoso: 1.03 };
      fuera = { ritmo: 0.94, punteria: 0.82, intercepcion: 0.85, acoso: 0.95 };
    } else if (dif < -20) {
      casa = { ritmo: 0.95, punteria: 0.85, intercepcion: 0.86, acoso: 0.95 };
      fuera = { ritmo: 1.05, punteria: 1.16, intercepcion: 1.30, acoso: 1.06 };
    }
    // Con más de 40 puntos de Potencial el partido se pone cuesta arriba de
    // verdad: el grande presiona más y mueve el balón más rápido, y hay que
    // jugar muy bien para ganarle.
    if (dif < -40) {
      fuera = { ritmo: 1.09, punteria: 1.22, intercepcion: 1.32, acoso: 1.10 };
    } else if (dif > 40) {
      casa = { ritmo: 1.09, punteria: 1.24, intercepcion: 1.34, acoso: 1.06 };
    }
    // Con un rival de Potencial Total igual o mayor el partido es un partidazo:
    // reacciona antes, pasa mejor y dispara más fuerte (un 15 % más). Si ya
    // está 20 puntos por encima mandan los tramos de arriba y no se suma dos veces.
    if (hayDatos && suyo >= mio && dif >= -20) {
      fuera = { ritmo: 1.15, punteria: 1.15, intercepcion: 1.15, acoso: 1.12, empuje: 1.15 };
    }
    // El ajuste fino por el rival, sobre sus números de ahora mismo. Si su
    // Potencial Total es MENOR que el tuyo, reacción, precisión de pase y tiro y
    // toma de decisiones bajan un 4 % (×0,96); si es IGUAL o MAYOR, bajan un 5 %
    // (×0,95), que con los tramos de arriba sigue siendo exigente y divertido
    // sin resultar abusivo. La velocidad no entra aquí: los dos equipos corren
    // exactamente igual (ver RITMO en src/ai.js), corra el rival que corra.
    const ajuste = !hayDatos ? 1 : suyo < mio ? 0.96 : 0.95;
    fuera.intercepcion = (fuera.intercepcion || 1) * ajuste;  // reacción
    fuera.punteria = (fuera.punteria || 1) * ajuste;          // precisión de pase y de tiro
    fuera.decision = ajuste;                                  // toma de decisiones

    // El rival de Potencial Total igual o mayor venía demasiado alto: velocidad y
    // dificultad se quedan un 4 % por debajo de sus números de ahora mismo (×0,96),
    // que con todo lo de arriba sigue siendo exigente y divertido sin resultar
    // abusivo. Sólo se toca el rival, y sólo en este caso: contra uno más flojo no
    // cambia nada.
    const MERMA_IA = 0.96;
    if (hayDatos && suyo >= mio) {
      for (const clave of ['ritmo', 'intercepcion', 'punteria', 'acoso', 'empuje', 'decision']) {
        fuera[clave] = (fuera[clave] || 1) * MERMA_IA;
      }
    }

    this.ventaja = dif > 20 ? 'aFavor' : dif < -20 ? 'enContra' : 'parejo';

    const poner = (team, f) => {
      for (const p of this.teams[team] || []) {
        p.ritmoExtra = f.ritmo;   // ya no cambia la velocidad: los dos equipos corren igual
        p.punteria = f.punteria;
        p.intercepcion = f.intercepcion;
        p.acoso = f.acoso;        // idem
        p.empuje = f.empuje;
        p.decision = f.decision || 1;
      }
    };
    poner(this.userTeam || 'home', casa);
    poner(this.userTeam === 'away' ? 'home' : 'away', fuera);
  }

  setUserPlayer(p) {
    if (!p) return;
    for (const q of this.players) q.isUser = false;
    p.isUser = true;
    this.userPlayer = p;
  }

  switchToNearest() {
    if (!this.teams || !this.teams[this.userTeam]) return;
    const pool = this.teams[this.userTeam].filter((p) => !p.isGK);
    let best = null;
    let bestD = Infinity;
    for (const p of pool) {
      if (p === this.userPlayer) continue;
      const d = Math.hypot(p.x - this.ball.x, p.y - this.ball.y);
      if (d < bestD) { bestD = d; best = p; }
    }
    if (best) {
      this.setUserPlayer(best);
      this.switchCooldown = 0.45;
      this.audio.ui();
    }
  }

  startMatch(opts = {}) {
    if (opts.homeName !== undefined) this.configure(opts);
    this.buildTeams();
    this.aplicarPotencial();
    this.score = { home: 0, away: 0 };
    this.stats = { shots: { home: 0, away: 0 }, goals: { home: 0, away: 0 } };
    // Quién marcó cada gol de este partido, en orden: { team, id, name }. La
    // liga y la Champions leen esta lista para la tabla de goleadores, en vez
    // de repartir los goles a suertes entre la plantilla.
    this.anotadores = [];
    this.half = 1;
    this.clock = 0;
    this.charge = 0;
    this.pens = {
      kicks: { home: [], away: [] }, turn: 'home', state: 'idle', timer: 0,
      done: false, aimY: 0, taken: 0
    };
    this.hud.goalBanner = 0;
    this.hud.hintTime = 0;
    if (this.coach) this.coach.nuevoPartido();
    this.kickoff('home');
    this.audio.whistle('short');
    this.audio.ambienteOn();     // el estadio arranca con el partido, en bucle
  }

  kickoff(team) {
    this.phase = 'kickoff';
    this.timer = CFG.match.restartDelay;
    this.ball.reset(L / 2, HALF_W);
    this.placeFormation(team);
    // the side that kicks off has a player on the ball
    const taker = this.teams[team].find((p) => p.role === 'FWD') || this.teams[team][4];
    taker.x = L / 2 - (team === 'home' ? 1.2 : -1.2);
    taker.y = HALF_W;
    taker.facing = team === 'home' ? 1 : -1;
    this.ball.x = taker.x + taker.facing * 0.5;
    this.ball.y = taker.y;
    this.ball.owner = taker;
    if (team === this.userTeam) this.setUserPlayer(taker);
  }

  placeFormation(kickingTeam) {
    for (const team of ['home', 'away']) {
      const dir = team === 'home' ? 1 : -1;
      for (const p of this.teams[team]) {
        const x = dir > 0 ? p.slot.x * L : L - p.slot.x * L;
        // the kicking-off side starts in its own half
        const inOwnHalf = dir > 0 ? Math.min(x, L / 2 - 3) : Math.max(x, L / 2 + 3);
        p.x = team === kickingTeam ? (dir > 0 ? Math.min(inOwnHalf, L / 2 - 6) : Math.max(inOwnHalf, L / 2 + 6)) : inOwnHalf;
        p.y = p.slot.y * W;
        p.vx = 0; p.vy = 0;
        p.facing = dir;
        p.kickTimer = 0; p.diveTimer = 0; p.diveExtend = 0;
      }
    }
  }

  // --------------------------------------------------------------- helpers
  clockText() {
    // The clock is a broadcast clock: it runs from 0' to 45' in the first half and
    // carries on from 45' to 90' in the second, squeezed into 75 real seconds a half.
    const perHalf = CFG.match.halfSeconds;
    const offset = CFG.match.clockMinutesPerHalf * 60 * (this.half > 1 ? 1 : 0);
    const shown = offset + CFG.match.clockMinutesPerHalf * 60 * clamp(this.clock / perHalf, 0, 1);
    const m = Math.floor(shown / 60);
    const s = Math.floor(shown % 60);
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }

  halfLabel() {
    if (this.phase === 'pens' || this.pens.done) return 'PENALES';
    return this.half === 1 ? '1ª PARTE' : '2ª PARTE';
  }

  attackingGoal(team) {
    return team === 'home' ? { x: L, y: HALF_W } : { x: 0, y: HALF_W };
  }

  // --------------------------------------------------------------- actions
  kickFrom(p, tx, ty, kind, power, ajuste) {
    const b = this.ball;
    let dx = tx - b.x;
    let dy = ty - b.y;
    const d = Math.hypot(dx, dy);
    if (d < 0.15) { dx = p.facing; dy = 0; }
    const specs = kind === 'pass' ? CFG.ball.pass : kind === 'cross' ? CFG.ball.cross : CFG.ball.shot;
    // la media del que pega: un 90 o un 100 le da mucho más fuerte a la pelota,
    // un 50 se queda en un tiro flojo (el tope de velocidad lo pone CFG)
    const calidad = nivelFactor(p.nivel);
    // tu chut sale con más fuerza que el de un rival de tu mismo nivel: se nota
    // al pegarle desde la frontal
    const extraMio = kind === 'shot' && p.team === this.userTeam ? VENTAJA.fuerzaTiro : 0;
    // y el rival con tanto o más Potencial Total pega casi un 10 % más fuerte
    const fuerzaNivel = kind === 'shot'
      ? (0.84 + 0.30 * calidad + extraMio) * (p.empuje || 1)
      : 0.94 + 0.12 * calidad;
    const speed = (specs.minSpeed !== undefined
      ? lerp(specs.minSpeed, specs.maxSpeed, clamp(power, 0, 1))
      : specs.speed) * fuerzaNivel;
    const lift = specs.lift * (0.85 + Math.random() * 0.3) * ((ajuste && ajuste.lift) || 1);
    // a little spread so no two strikes are identical - and a good deal less of
    // it from a 90 or a 100, who passes and shoots where he means to
    const fino = 1.35 - 0.8 * calidad;
    // y la ventaja del partido: con más de 20 puntos a favor se apunta mejor,
    // con más de 20 en contra el tiro se va más largo de lo que se quiere
    const pulso = 1 / (p.punteria || 1);
    const precision = (ajuste && ajuste.precision) || 1;
    const spread = (specs.spread || 0) * fino * pulso * precision * (Math.random() - 0.5) * 2;
    const ang = Math.atan2(dy, dx) + spread;
    // efecto: el tiro de un buen delantero se abre en el aire; el de un 50 casi no
    const curva = ajuste && ajuste.curva !== undefined
      ? ajuste.curva
      : (kind === 'shot' ? (Math.random() - 0.5) * 0.22 * calidad : 0);
    b.kick(Math.cos(ang), Math.sin(ang), speed, lift, curva);
    b.lastTouch = p;
    b.owner = null;
    p.startKick(Math.sign(dx) || 1);
    this.audio.kick(kind === 'shot' ? 0.4 + clamp(power, 0, 1) * 0.6 : 0.32);
    if (kind === 'shot') {
      this.stats.shots[p.team] += 1;
      this.testLog.shots += 1;
      // la velocidad real del chut, calculada por el propio juego (con el tope de
      // CFG): el self-test la lee de aquí en vez de perseguir al balón ya parado
      this.testLog.lastShotSpeed = Math.min(speed, CFG.ball.maxSpeed);
    }
  }

  // find a team mate to pass to
  bestPassTarget(p, aim) {
    const dir = p.team === 'home' ? 1 : -1;
    let best = null;
    let bestScore = -Infinity;
    for (const mate of this.teams[p.team]) {
      if (mate === p) continue;
      const dx = mate.x - p.x;
      const dy = mate.y - p.y;
      const d = Math.hypot(dx, dy);
      if (d < 3 || d > 45) continue;
      const forward = (dx * dir) / (d || 1);
      let score = forward * 12 - d * 0.14 + (mate.role === 'FWD' ? 3 : 0);
      if (aim && (Math.abs(aim.x) > 0.2 || Math.abs(aim.y) > 0.2)) {
        const ax = dx / (d || 1), ay = dy / (d || 1);
        score += (ax * aim.x + ay * aim.y) * 14;
      }
      // don't pass back into your own box
      const ownGoalX = dir > 0 ? 0 : L;
      if (Math.abs(mate.x - ownGoalX) < 12) score -= 8;
      if (score > bestScore) { bestScore = score; best = mate; }
    }
    return best;
  }

  userShoot(power) {
    const p = this.userPlayer;
    if (!p) return;
    if (this.ball.owner !== p) return;
    const goal = this.attackingGoal(p.team);
    const aim = this.input.move();
    const medio = CFG.pitch.goalWidth / 2;
    // El stick marca la esquina: hacia arriba (y negativa) el palo de arriba y
    // hacia abajo el de abajo, y cuanto más en diagonal, más pegado al palo.
    const haciaArriba = (aim.y || 0) < -0.12;
    const haciaAbajo = (aim.y || 0) > 0.12;
    let lado;
    if (haciaArriba || haciaAbajo) lado = haciaAbajo ? 1 : -1;
    else if (Math.abs(p.y - HALF_W) > 0.6) lado = p.y < HALF_W ? 1 : -1; // cruzado al palo lejano
    else lado = Math.random() < 0.5 ? -1 : 1;                            // sin dirección: a una esquina
    // 0 sería el centro del marco y 1 el palo: cuanto más se apunta en
    // diagonal, más cerca del palo va el balón
    let cercania;
    if (haciaArriba || haciaAbajo) {
      cercania = 0.55 + 0.45 * clamp((Math.abs(aim.y) - 0.12) / 0.62, 0, 1);
    } else if (Math.abs(p.y - HALF_W) > 0.6) {
      cercania = 0.72 + Math.random() * 0.22;
    } else {
      cercania = 0.78 + Math.random() * 0.20;
    }
    // La media del tirador manda: un 90 o un 100 coloca el balón donde quiere,
    // le pega mucho más fuerte y le mete efecto; un 50 se va hasta un metro
    // fuera del palo y su tiro sale flojo (la fuerza la pone kickFrom).
    const calidad = nivelFactor(p.nivel);
    // A bocajarro el tiro va entre los tres palos: dentro del área no se falla
    // el marco, se busca el hueco y el balón entra o lo para el portero.
    const dGoal = Math.hypot(goal.x - this.ball.x, goal.y - this.ball.y);
    const bocajarro = dGoal < 18;
    const boca = Math.max(0.9, medio - (bocajarro ? 0.95 : 0.42));
    let aimY = HALF_W + lado * boca * cercania;
    aimY += (Math.random() - 0.5) * 2 * (1 - calidad) * (bocajarro ? 0.30 : 1.25) * VENTAJA.rumboMio;
    // Dentro del área el balón nunca se va fuera del marco; desde lejos, sí
    // puede irse al lado del palo como antes.
    aimY = bocajarro
      ? clamp(aimY, MOUTH_Y0 + 0.32, MOUTH_Y1 - 0.32)
      : clamp(aimY, MOUTH_Y0 - 0.9, MOUTH_Y1 + 0.9);
    // arriba el balón sube al palo alto; abajo va raso al palo bajo
    const lift = lado < 0 ? 1.9 : 0.55;
    const hacia = goal.x > this.ball.x ? 1 : -1;
    const curva = lado * hacia * (0.04 + 0.20 * calidad);
    this.kickFrom(p, goal.x, aimY, 'shot', clamp(power, 0.25, 1), {
      precision: (1.30 - 0.85 * calidad) * VENTAJA.precisionMia * (bocajarro ? 0.35 : 1),
      lift: lift,
      curva: curva
    });
  }

  userPass() {
    const p = this.userPlayer;
    if (!p) return;
    if (this.ball.owner !== p) {
      this.switchToNearest();
      return;
    }
    const aim = this.input.move();
    const mate = this.bestPassTarget(p, aim);
    if (!mate) {
      const dir = p.team === 'home' ? 1 : -1;
      this.kickFrom(p, p.x + dir * 20, clamp(p.y, 3, W - 3), 'pass', 0.6);
      return;
    }
    const lead = clamp(Math.hypot(mate.vx, mate.vy) * 0.42, 0, 6);
    const tx = mate.x + (mate.vx >= 0 ? lead : -lead);
    const ty = mate.y + mate.vy * 0.3;
    this.kickFrom(p, clamp(tx, 1, L - 1), clamp(ty, 1, W - 1), 'pass', 0.55);
    this.switchCooldown = 0.35;
  }

  userCross() {
    const p = this.userPlayer;
    if (!p) return;
    if (this.ball.owner !== p) { this.switchToNearest(); return; }
    const dir = p.team === 'home' ? 1 : -1;
    const goal = this.attackingGoal(p.team);
    // aim at the far post area
    const ty = clamp(HALF_W + (p.y > HALF_W ? -1 : 1) * 2.4, MOUTH_Y0 + 1, MOUTH_Y1 - 1);
    const tx = clamp(goal.x - dir * (6 + Math.random() * 4), 2, L - 2);
    this.kickFrom(p, tx, ty, 'cross', 0.7);
  }

  // CAMBIAR. Next to an opponent who has the ball it is a tackle ("hacer
  // entrada"); anywhere else it hands control to the team mate closest to the
  // ball, which is what the button did before.
  userSwitch() {
    const p = this.userPlayer;
    const carrier = this.ball.owner;
    if (p && carrier && carrier.team !== p.team) {
      const d = Math.hypot(p.x - carrier.x, p.y - carrier.y);
      if (d <= CFG.player.tackleRadius * 1.3) {
        this.tryTackle(p, carrier);
        return;
      }
    }
    this.switchToNearest();
  }

  tryTackle(defender, carrier) {
    if (!carrier || carrier.team === defender.team) return;
    const d = Math.hypot(defender.x - carrier.x, defender.y - carrier.y);
    // Misma distancia de contacto para él que para ti: 1,3 veces tackleRadius
    // (antes la tuya llegaba a 1,6 y la del rival a 1,3).
    if (d > CFG.player.tackleRadius * 1.3) return;
    // Y el mismo enfriamiento de robo para los dos: el que fija CFG.
    if (defender.kickCooldown > 0) return;
    defender.kickCooldown = CFG.player.kickCooldown;
    this.testLog.tackles += 1;
    // El choque se decide sólo por nivel: el que tiene más media gana la
    // mayoría de las veces. Ninguno de los dos equipos lleva bonus.
    const nivelDef = defender.nivel || 75;
    const nivelDue = carrier.nivel || 75;
    let gana = 0.5 + (nivelDef - nivelDue) / 70;
    if (Math.random() < clamp(gana, 0.10, 0.92)) {
      this.ball.owner = defender;
      this.ball.lastTouch = defender;
      this.audio.kick(0.18);
      return;
    }
    // No la roba: casi siempre sigue la jugada; de vez en cuando es falta.
    if (Math.random() < CFG.match.foulChance * 0.45) this.foul(defender, carrier);
  }

  foul(offender, victim) {
    this.audio.whistle('double');
    const team = victim.team;
    const x = clamp(victim.x, 3, L - 3);
    const y = clamp(victim.y, 3, W - 3);
    // the goal this team defends, and the way back towards the middle
    const ownGoalX = victim.team === 'home' ? 0 : L;
    const towardsMiddle = victim.team === 'home' ? 1 : -1;
    const inBox = Math.abs(x - ownGoalX) < CFG.pitch.penaltyAreaDepth;
    if (inBox) {
      // keep it simple: a free kick on the edge of the box rather than a full penalty kick
      const spotX = ownGoalX + towardsMiddle * (CFG.pitch.penaltyAreaDepth + 1);
      this.setPiece(team, clamp(spotX, 2, L - 2), HALF_W);
    } else {
      this.setPiece(team, x, y);
    }
  }

  setPiece(team, x, y) {
    this.phase = 'play';
    this.timer = CFG.match.restartDelay;
    this.ball.reset(x, y);
    this.ball.owner = null;
    this.restartTeam = team;
    const taker = this.nearestPlayer(team, x, y);
    if (taker) {
      taker.x = x - (team === 'home' ? 1.1 : -1.1);
      taker.y = y;
      taker.vx = 0; taker.vy = 0;
      this.ball.x = x; this.ball.y = y;
      this.ball.owner = taker;
      if (team === this.userTeam) this.setUserPlayer(taker);
    }
  }

  nearestPlayer(team, x, y) {
    let best = null;
    let bestD = Infinity;
    for (const p of this.teams[team]) {
      if (p.isGK) continue;
      const d = Math.hypot(p.x - x, p.y - y);
      if (d < bestD) { bestD = d; best = p; }
    }
    return best;
  }

  // ------------------------------------------------------------------ loop
  resizeView() {
    const rect = this.canvas.getBoundingClientRect();
    this.resize(rect.width, rect.height);
  }

  update(dt) {
    dt = Math.min(dt, 1 / 20);       // never let one long frame break the physics
    this.time += dt;
    // the manager on the touchline: created on the first frame, then it just
    // keeps its own little clock
    if (!this.coach) {
      this.coach = new BenchCoach();
      this.coach.color = this.homeKit.shirt;
    }
    this.coach.update(dt);
    this.hud.update(dt);
    this.hud.hintTime += dt;
    this.switchCooldown = Math.max(0, this.switchCooldown - dt);

    if (this.phase === 'menu' || this.phase === 'paused' || this.phase === 'ended') {
      this.stadium.update(dt, 0.14);
      this.audio.tick(dt);
      return;
    }

    this.stadium.update(dt, this.excitement());

    if (this.phase === 'kickoff') {
      this.timer -= dt;
      this.updateBall(dt);
      this.ballSteady();
      if (this.timer <= 0) { this.phase = 'play'; }
      return;
    }

    if (this.phase === 'goal') {
      this.timer -= dt;
      this.updateBall(dt);
      for (const p of this.players) p.integrate(dt);
      if (this.timer <= 0) {
        const conceding = this.scoringTeam === 'home' ? 'away' : 'home';
        this.audio.whistle('short');
        this.kickoff(conceding);
      }
      return;
    }

    if (this.phase === 'halftime') {
      this.timer -= dt;
      if (this.timer <= 0) {
        this.half = 2;
        this.clock = 0;
        this.audio.whistle('short');
        this.kickoff('away');
      }
      return;
    }

    if (this.phase === 'fulltime') {
      this.timer -= dt;
      if (this.timer <= 0) {
        // Un empate se queda en empate. En Liga reparte un punto a cada uno, y
        // la tanda de la Champions la lanza main.js, así que el motor termina
        // el partido sin abrir nunca una tanda por su cuenta: antes salía una
        // tanda en los partidos de liga y otra repetida después.
        this.endMatch();
      }
      return;
    }

    if (this.phase === 'pens') {
      this.updatePens(dt);
      return;
    }

    // ---- normal play
    this.clock += dt;
    this.controlUser(dt);
    updateAI(this, dt);
    for (const p of this.players) p.integrate(dt);
    this.keepPlayersInBounds();
    this.updatePossession(dt);
    this.updateBall(dt);
    this.autoSwitch();
    this.audio.tick(dt);

    // half and full time
    if (this.clock >= CFG.match.halfSeconds) {
      this.clock = CFG.match.halfSeconds;
      if (this.half === 1) {
        this.phase = 'halftime';
        this.timer = CFG.match.halftimeSeconds;
        this.audio.whistle('double');
      } else {
        this.phase = 'fulltime';
        this.timer = 2.0;
        this.audio.whistle('final');
      }
    }
  }

  autoSwitch() {
    const owner = this.ball.owner;
    if (!owner) return;
    if (owner.team !== this.userTeam) return;
    if (owner === this.userPlayer) return;
    if (owner.isGK) return;
    if (this.switchCooldown > 0) return;
    this.setUserPlayer(owner);
  }

  excitement() {
    const b = this.ball;
    let ex = 0.14;
    const nearGoal = Math.min(Math.abs(b.x - 0), Math.abs(b.x - L));
    ex += clamp((34 - nearGoal) / 34, 0, 1) * 0.42;
    if (this.phase === 'goal') ex = 1;
    if (this.phase === 'pens') ex = 0.8;
    const speedBonus = clamp(b.speed / 40, 0, 0.18);
    return clamp(ex + speedBonus, 0, 1);
  }

  controlUser(dt) {
    const p = this.userPlayer;
    if (!p) return;
    const mv = this.input.move();
    const moving = Math.abs(mv.x) > 0.12 || Math.abs(mv.y) > 0.12;
    const onBall = this.ball.owner === p;
    // Tu punta es la de todo el mundo (el rival corre lo mismo, ver RITMO en
    // src/ai.js); lo que sí llevas tú es una aceleración enorme para que el giro
    // sea inmediato (con el balón en los pies, algo menos rápido; sin él, algo más).
    const topSpeed = onBall ? CFG.player.walkSpeed * VENTAJA.velocidad
      : CFG.player.walkSpeed * (this.ball.owner && this.ball.owner.team !== p.team
        ? VENTAJA.velocidadSin : VENTAJA.velocidadSin + 0.04);
    if (moving) {
      p.seek(p.x + mv.x * 8, p.y + mv.y * 8, dt, topSpeed, CFG.player.accel * VENTAJA.aceleron);
    } else if (onBall) {
      p.vx *= VENTAJA.frenada;
      p.vy *= VENTAJA.frenada;
    } else {
      p.brake(dt);
    }

    // shot power builds while the button is held
    if (this.input.isDown('shoot') && onBall) {
      this.charge = Math.min(1, this.charge + dt / CFG.ball.chargeFullTime);
    }
    if (this.input.justReleased('shoot')) {
      if (onBall && this.charge > 0.02) this.userShoot(this.charge);
      this.charge = 0;
    }
    if (this.input.justPressed('pass')) this.userPass();
    if (this.input.justPressed('cross')) this.userCross();
    if (this.input.justPressed('switch')) this.userSwitch();
  }

  keepPlayersInBounds() {
    for (const p of this.players) {
      p.x = clamp(p.x, 0.6, L - 0.6);
      p.y = clamp(p.y, 1.2, W - 1.2);
    }
    // soft push apart so nobody stands inside a team mate
    for (let i = 0; i < this.players.length; i++) {
      for (let j = i + 1; j < this.players.length; j++) {
        const a = this.players[i];
        const b = this.players[j];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const d2 = dx * dx + dy * dy;
        const min = 0.85;
        if (d2 > 0.0001 && d2 < min * min) {
          const d = Math.sqrt(d2);
          const push = (min - d) / d * 0.5;
          a.x -= dx * push; a.y -= dy * push;
          b.x += dx * push; b.y += dy * push;
        }
      }
    }
  }

  updatePossession(dt) {
    const b = this.ball;

    if (b.owner) {
      const owner = b.owner;
      const dist = Math.hypot(owner.x - b.x, owner.y - b.y);
      // El mismo margen para cualquiera que lleve el balón: si se aleja más de
      // 2,4 m de él (o el balón sube de 2,2 m), lo suelta.
      if (dist > 2.4 || b.z > 2.2) {
        b.owner = null;
      } else {
        this.stickBall(owner, dt);
        // challenges from defenders: resolved by the tackle chance each second
        for (const opp of this.players) {
          if (opp.team === owner.team) continue;
          const d = Math.hypot(opp.x - owner.x, opp.y - owner.y);
          if (d < CFG.player.tackleRadius && opp.kickCooldown <= 0) {
            // La misma disputa para el balón de cualquiera: si el que lo lleva
            // está parado o entra de frente contra el defensa, se lo quitan; si
            // va regateando y se lo lleva lejos, no. Tu velocidad no se toca.
            let ritmo = 1.7;
            const parado = (owner.speed || 0) < 2.4;
            const deFrente = (owner.vx * (opp.x - owner.x) + owner.vy * (opp.y - owner.y)) > 0;
            if (parado) ritmo = 2.8;
            else if (deFrente) ritmo = 1.9;
            if (Math.random() < dt * ritmo * (opp.intercepcion || 1)) this.tryTackle(opp, owner);
          }
        }
      }
      return;
    }

    // a loose ball settles at the feet of the nearest player in reach; a keeper
    // reaches further and higher the better his media is, and a hard or high
    // shot is harder to hold on to than a slow roll
    let best = null;
    let bestD = Infinity;
    for (const p of this.players) {
      // Un solo rasero para los dos equipos: cualquiera controla el balón desde
      // CFG.ball.trapRadius y con el mismo enfriamiento. Ya no hay imán.
      if (p.kickCooldown > 0.16) continue;
      let reach = CFG.ball.trapRadius;
      let alto = 1.35;
      if (p.isGK) {
        const calidadGK = nivelFactor(p.nivel);
        // 50: 1.30 m de manos; 75: 1.73; 90: 1.98; 100: 2.15 … y un portero
        // rival llega bastante menos: se le puede marcar
        const escala = p.team === this.userTeam ? 1 : VENTAJA.porteroRival;
        reach = (CFG.player.keeper.reach + CFG.player.keeper.reachLevel * calidadGK) * escala;
        // y un 50 no llega a los balones altos, un 100 sí
        alto = CFG.player.keeper.highBase + CFG.player.keeper.highLevel * calidadGK;
        if (b.speed > 16) {
          // un chut potente o por alto se le escapa al que no tiene reflejos
          const dureza = clamp((b.speed - 16) / 34, 0, 1);
          const altura = clamp(b.z / CFG.pitch.goalHeight, 0, 1);
          reach *= 1 - (0.52 * dureza + 0.28 * altura) * (1 - 0.55 * calidadGK);
        }
        if (b.speed > 14) {
          // Y con el balón en marcha sólo la para si de verdad le llega al
          // cuerpo o a la mano: antes cubría un círculo de más de dos metros y
          // se llevaba balones que pasaban a un metro y medio de él.
          reach = Math.min(reach, 0.90 + 0.35 * calidadGK);
        }
      } else if (b.speed > 14) {
        // Un balón que vuela no se coge con imán, ni el tuyo ni el suyo: sólo
        // lo controla quien se lo come.
        reach *= 0.80;
      }
      if (b.z > alto) continue;
      const d = Math.hypot(p.x - b.x, p.y - b.y);
      if (d < reach && d < bestD) { bestD = d; best = p; }
    }
    if (best) {
      // El portero llega al balón pero no lo puede sujetar: lo despeja en
      // diagonal hacia la banda más despejada (o el córner) en vez de dejarlo
      // muerto delante de la portería, que es de donde salían los rebotes.
      if (best.isGK && this.phase === 'play' && b.speed > 14) {
        this.keeperParry(best);
        return;
      }
      b.owner = best;
      b.lastTouch = best;
      b.vx = 0; b.vy = 0; b.vz = 0; b.z = 0;
      if (best.isGK) {
        // keepers gather and then clear it
        best.gatherTimer = 0.5;
        this.testLog.saves += 1;
      }
    }
  }

  // La banda más despejada para tirar el balón fuera del embudo de la portería:
  // se mira a qué costado hay menos rivales en la zona a la que va el despeje.
  bandaMasLibre(p, dir, avance) {
    const rivales = this.teams[p.team === 'home' ? 'away' : 'home'];
    const costado = (y) => {
      let m = Infinity;
      for (const r of rivales) {
        if (r.isGK) continue;
        m = Math.min(m, Math.hypot(r.x - (p.x + dir * avance), r.y - y));
      }
      return m;
    };
    const arriba = costado(3.5);
    const abajo = costado(W - 3.5);
    return arriba >= abajo ? 3.5 : W - 3.5;   // un 3.5 es pegado a la banda
  }

  // Un rechace de portero: no la atrapa, la manda en diagonal hacia la banda con
  // un poco de altura. Nunca recta al centro, que es donde espera el delantero.
  keeperParry(gk) {
    const b = this.ball;
    const dir = gk.team === 'home' ? 1 : -1;
    const yBand = this.bandaMasLibre(gk, dir, 22);
    const fuerza = clamp(b.speed * 0.55, 9, 17);
    const dx = dir * 22;
    const dy = yBand - b.y;
    const len = Math.hypot(dx, dy) || 1;
    b.vx = (dx / len) * fuerza;
    b.vy = (dy / len) * fuerza;
    b.vz = 4.2;
    b.speed = fuerza;
    b.curva = 0;
    b.z = Math.max(b.z, 0.35);
    b.owner = null;
    b.lastTouch = gk;
    gk.kickCooldown = CFG.player.kickCooldown;
    this.audio.save();
    this.testLog.saves += 1;
  }

  // the ball is nudged along in front of the player carrying it
  stickBall(owner, dt) {
    const b = this.ball;
    if (owner.isGK && owner.gatherTimer > 0) {
      owner.gatherTimer -= dt;
      b.x = owner.x;
      b.y = owner.y;
      b.z = 0.6;
      b.vx = 0; b.vy = 0; b.vz = 0;
      if (owner.gatherTimer <= 0) {
        this.keeperClear(owner);
      }
      return;
    }
    const lead = CFG.ball.dribbleTouch;
    const tx = clamp(owner.x + owner.facing * lead, 0.2, L - 0.2);
    const k = 1 - Math.exp(-16 * dt);
    b.x = lerp(b.x, tx, k);
    b.y = lerp(b.y, owner.y + owner.facing * 0.06, k);
    b.z = 0;
    b.vx = owner.vx;
    b.vy = owner.vy;
    b.vz = 0;
    b.speed = Math.hypot(owner.vx, owner.vy);
    b.spin += b.speed * dt * 1.2;
  }

  keeperClear(gk) {
    const dir = gk.team === 'home' ? 1 : -1;
    const mate = this.bestPassTarget(gk, null);
    // Sólo se la deja a un compañero que esté abierto en la banda; si el pase
    // más cercano es por el medio, se despeja en diagonal a la banda más libre.
    // Así el balón nunca sale recto a los pies del delantero rival.
    if (mate && Math.abs(mate.y - HALF_W) > W * 0.22) {
      this.ball.owner = null;
      this.kickFrom(gk, mate.x, mate.y, 'pass', 0.85);
    } else {
      const yBand = this.bandaMasLibre(gk, dir, 34);
      this.ball.owner = null;
      this.kickFrom(gk, clamp(gk.x + dir * 34, 3, L - 3), yBand, 'cross', 0.85);
    }
  }

  ballSteady() {
    const owner = this.ball.owner;
    if (owner) {
      const b = this.ball;
      b.x = clamp(owner.x + owner.facing * CFG.ball.dribbleTouch, 0.2, L - 0.2);
      b.y = owner.y;
      b.z = 0;
    }
  }

  // ---------------------------------------------------------------- physics
  updateBall(dt) {
    const b = this.ball;
    if (b.owner) return;
    const P = CFG.pitch;

    // vertical
    if (b.z > 0 || b.vz > 0) {
      b.vz -= CFG.ball.gravity * dt;
      b.z += b.vz * dt;
      if (b.z <= 0) {
        b.z = 0;
        if (b.vz < -0.8) {
          b.vz = -b.vz * CFG.ball.restitution;
          b.vx *= 0.94;
          b.vy *= 0.94;
          if (Math.abs(b.vz) > 2) this.audio.kick(0.12);
        } else {
          b.vz = 0;
        }
      }
    }

    // efecto: mientras el balón va por el aire, el tiro se abre solo hacia el
    // palo que se buscaba (cuanto mejor es el tirador, más se nota)
    if (b.curva && b.z > 0.05) {
      const a = b.curva * dt;
      const c = Math.cos(a);
      const s = Math.sin(a);
      const nvx = b.vx * c - b.vy * s;
      b.vy = b.vx * s + b.vy * c;
      b.vx = nvx;
    }

    // horizontal
    const speed = Math.hypot(b.vx, b.vy);
    if (speed > 0.001) {
      const drag = b.z > 0.15 ? CFG.ball.airDrag : 0.6;
      const friction = b.z > 0.15 ? 0 : CFG.ball.rollFriction;
      const newSpeed = Math.max(0, speed - (friction + speed * drag) * dt);
      const k = newSpeed / speed;
      b.vx *= k;
      b.vy *= k;
      b.speed = newSpeed;
    } else {
      b.speed = 0;
    }
    let nx = b.x + b.vx * dt;
    let ny = b.y + b.vy * dt;

    // cap the speed
    const sp2 = Math.hypot(b.vx, b.vy);
    if (sp2 > CFG.ball.maxSpeed) {
      b.vx = (b.vx / sp2) * CFG.ball.maxSpeed;
      b.vy = (b.vy / sp2) * CFG.ball.maxSpeed;
    }

    // posts and crossbar
    const postR = P.postRadius + CFG.ball.radius;
    const mouth = { y0: MOUTH_Y0, y1: MOUTH_Y1 };
    const goalPlanes = [0, L];
    for (const gx of goalPlanes) {
      for (const py of [mouth.y0, mouth.y1]) {
        const dx = nx - gx;
        const dy = ny - py;
        if (dx * dx + dy * dy < postR * postR * 4 && b.z < P.goalHeight + postR) {
          // hit the woodwork
          const side = gx === 0 ? 1 : -1;
          b.vx = Math.abs(b.vx) * 0.72 * side;
          b.vy = (b.vy + (dy > 0 ? 1 : -1) * 3) * 0.7;
          nx = b.x;
          ny = b.y + b.vy * dt;
          this.audio.post();
        }
      }
      // crossbar
      if (Math.abs(nx - gx) < 0.5 && Math.abs(b.z - P.goalHeight) < 0.28 &&
        ny > mouth.y0 - 0.4 && ny < mouth.y1 + 0.4) {
        b.vz = -Math.abs(b.vz) * 0.6 - 1;
        b.vx *= -0.55;
        nx = b.x;
        this.audio.post();
      }
    }

    // inside a goal? the ball is dead and the net takes the pace out of it
    // (in a shoot-out the pens code counts its own goals, so it is skipped here)
    const inMouth = ny > mouth.y0 && ny < mouth.y1 && b.z < P.goalHeight;
    if (this.phase !== 'pens' && !b.inGoal && inMouth) {
      if (nx < 0) { this.scoreGoal('away', nx); nx = Math.max(nx, -P.netDepth * 0.9); }
      else if (nx > L) { this.scoreGoal('home', nx); nx = Math.min(nx, L + P.netDepth * 0.9); }
    }

    if (b.inGoal) {
      const backX = b.inGoal === 'right' ? L + CFG.pitch.netDepth * 0.92 : -CFG.pitch.netDepth * 0.92;
      if ((b.inGoal === 'right' && b.x > backX) || (b.inGoal === 'left' && b.x < backX)) {
        b.vx *= -0.18;
        b.vy *= -0.2;
        b.x = clamp(b.x, Math.min(backX, 0), Math.max(backX, L));
        this.stadium.addNetHit(b.inGoal, clamp((ny - mouth.y0) / (mouth.y1 - mouth.y0), 0, 1),
          clamp(b.z / CFG.pitch.goalHeight, 0, 1), clamp(b.speed / 16, 0.15, 1));
      } else {
        this.stadium.addNetHit(b.inGoal, clamp((ny - mouth.y0) / (mouth.y1 - mouth.y0), 0, 1),
          clamp(b.z / CFG.pitch.goalHeight, 0, 1), clamp(b.speed / 26, 0.05, 0.6) * 0.5);
      }
      b.vx *= 0.86;
      b.vy *= 0.86;
      b.x = nx;
      b.y = clamp(ny, mouth.y0 + 0.2, mouth.y1 - 0.2);
      return;
    }

    // touchlines and goal lines (out of play). A shoot-out ends its own kick,
    // so play is never restarted from here while the pens are running.
    if (this.phase !== 'pens') {
      if (ny < 0 || ny > W) {
        const side = ny < 0 ? 0 : W;
        const throwTeam = b.lastTouch ? (b.lastTouch.team === 'home' ? 'away' : 'home') : 'home';
        this.restartThrow(throwTeam, clamp(nx, 1, L - 1), side);
        return;
      }
      if (nx < 0 || nx > L) {
        // behind the goal line, outside the mouth: goal kick or corner
        const attacking = nx > L ? 'home' : 'away';
        const defending = attacking === 'home' ? 'away' : 'home';
        const last = b.lastTouch ? b.lastTouch.team : defending;
        if (last === defending) {
          // corner to the attacking side
          const cornerY = b.lastY !== undefined ? b.lastY : ny;
          this.setPiece(attacking, nx > L ? L - 0.6 : 0.6, cornerY > HALF_W ? W - 0.6 : 0.6);
        } else {
          // goal kick
          const gk = this.teams[defending].find((p) => p.isGK);
          this.setPiece(defending, defending === 'home' ? CFG.pitch.goalAreaDepth : L - CFG.pitch.goalAreaDepth, HALF_W);
          if (gk) { gk.x = defending === 'home' ? 3 : L - 3; gk.y = HALF_W; }
        }
        return;
      }
    }

    b.x = nx;
    b.y = ny;
    b.spin += Math.hypot(b.vx, b.vy) * dt * 2.2;
  }

  restartThrow(team, x, y) {
    this.setPiece(team, clamp(x, 1, L - 1), clamp(y, 0.8, W - 0.8));
  }

  scoreGoal(team, ballX) {
    if (this.phase === 'goal') return;
    this.score[team] += 1;
    this.stats.goals[team] += 1;
    this.testLog.goals += 1;
    this.scoringTeam = team;
    this.phase = 'goal';
    this.timer = CFG.match.goalCelebration;
    this.ball.inGoal = team === 'home' ? 'right' : 'left';
    const autor = this.ball.lastTouch && this.ball.lastTouch.team === team ? this.ball.lastTouch.name : '';
    // El autor de verdad del gol queda apuntado con su id de plantilla, que es
    // lo que suma en la tabla de goleadores de la liga o de la Champions.
    if (this.ball.lastTouch && this.ball.lastTouch.team === team) {
      if (!Array.isArray(this.anotadores)) this.anotadores = [];
      this.anotadores.push({
        team,
        id: this.ball.lastTouch.squadId || '',
        name: this.ball.lastTouch.name || ''
      });
    }
    this.hud.showGoal(team, autor);
    if (this.coach) this.coach.reaccionar(team === this.userTeam);
    this.audio.goalRoar();
    for (const p of this.teams[team]) p.celebrate = 1.6;
    this.stadium.addNetHit(this.ball.inGoal, 0.5, 0.5, 1);
    // the net keeps jiggling for a moment
    for (let i = 0; i < 4; i++) {
      this.stadium.addNetHit(this.ball.inGoal, 0.3 + Math.random() * 0.4, Math.random(), 0.6);
    }
  }

  // ------------------------------------------------------------- penalties
  startPens() {
    this.phase = 'pens';
    this.pens = {
      kicks: { home: [], away: [] }, turn: 'home', state: 'aim', timer: 0,
      done: false, aimY: 0, taken: 0
    };
    this.audio.whistle('short');
    this.setupPenKick();
  }

  setupPenKick() {
    const team = this.pens.turn;
    const dir = team === 'home' ? 1 : -1;
    const goalX = dir > 0 ? L : 0;
    const spotX = goalX - dir * CFG.match.penaltySpot;
    this.ball.reset(spotX, HALF_W);
    this.ball.owner = null;
    // only the taker and the keeper are on the pitch
    for (const p of this.players) {
      p.vx = 0; p.vy = 0;
      p.kickTimer = 0; p.diveTimer = 0; p.diveExtend = 0;
      if (p.team === team && !p.isGK) {
        p.x = spotX - dir * 1.6;
        p.y = HALF_W;
        p.facing = dir;
      } else if (p.team !== team && p.isGK) {
        p.x = goalX + dir * 0.5;
        p.y = HALF_W;
        p.facing = -dir;
      } else {
        p.x = -50 - Math.random() * 10;   // off the pitch, out of the way
        p.y = HALF_W;
      }
    }
    const taker = this.teams[team].find((p) => p.role === 'FWD') || this.teams[team][4];
    taker.x = spotX - dir * 1.8;
    taker.y = HALF_W;
    taker.facing = dir;
    this.pensTaker = taker;
    if (team === this.userTeam) this.setUserPlayer(taker);
    else {
      // lanza el rival: el mando pasa a tu portero, que lo llevas tú
      const mioGK = this.teams[this.userTeam].find((p) => p.isGK);
      if (mioGK) this.setUserPlayer(mioGK);
    }
    this.pens.state = 'aim';
    this.pens.timer = 0;
    this.pens.aimY = 0;
    this.pens.result = null;
    this.pens.idle = 0;
    this.charge = 0;
  }

  updatePens(dt) {
    this.stadium.update(dt, 0.8);
    for (const p of this.players) p.integrate(dt);
    this.updateBall(dt);

    const team = this.pens.turn;
    const isUser = team === this.userTeam;

    if (this.pens.state === 'aim') {
      // the keeper shuffles on his line; the taker waits
      const gk = this.teams[team === 'home' ? 'away' : 'home'].find((p) => p.isGK);
      const gkEsMio = !!gk && gk.team === this.userTeam;
      if (gk && !gkEsMio) {
        const goalX = team === 'home' ? L : 0;
        gk.seek(goalX + (team === 'home' ? -0.5 : 0.5), HALF_W + Math.sin(this.time * 2.2) * 1.1, dt, CFG.player.keeper.speed * 0.5);
      }
      if (isUser) {
        const aim = this.input.aim();
        this.pens.aimY = clamp(aim.y || 0, -1, 1);
        if (this.input.isDown('shoot')) this.charge = Math.min(1, this.charge + dt / CFG.ball.chargeFullTime);
        if (this.input.justReleased('shoot') && this.charge > 0.05) {
          this.takePen(this.pensTaker, this.charge, this.pens.aimY);
        }
      } else {
        // el rival lanza: aquí el que juega eres tú, de portero
        this.updateUserKeeper(dt);
        this.pens.timer += dt;
        if (this.pens.timer > 2.6) {
          const power = 0.55 + Math.random() * 0.45;
          const aim = (Math.random() - 0.5) * 1.5;
          this.takePen(this.pensTaker, power, aim);
        }
      }
      // a stuck shoot press must not hang the shoot-out
      this.pens.idle = (this.pens.idle || 0) + dt;
      if (isUser && this.pens.idle > 14) {
        this.takePen(this.pensTaker, 0.7, 0);
      }
      return;
    }

    if (this.pens.state === 'flight') {
      this.pens.timer += dt;
      const keeper = this.teams[team === 'home' ? 'away' : 'home'].find((p) => p.isGK);
      if (keeper) {
        const goalX = team === 'home' ? L : 0;
        const b = this.ball;
        // si el portero es el tuyo, la estirada la decides tú, no la IA
        const gkEsMio = keeper.team === this.userTeam;
        if (gkEsMio) this.updateUserKeeper(dt);
        // la media del portero también manda en la tanda: el de 50 reacciona
        // tarde y llega a menos, el de 90 vuela antes y cubre más
        const calidadGK = nivelFactor(keeper.nivel);
        const reaccionGK = CFG.player.keeper.reaction *
          (CFG.player.keeper.reactionSlow + (CFG.player.keeper.reactionFast - CFG.player.keeper.reactionSlow) * calidadGK);
        const manosGK = CFG.player.keeper.penHands * (0.78 + 0.30 * calidadGK);
        // he can only start moving once he has seen the ball struck
        const towards = team === 'home' ? b.vx > 2 : b.vx < -2;
        if (!gkEsMio && towards && keeper.diveTimer <= 0 && Math.abs(goalX - b.x) < 16) {
          keeper.reactTimer = (keeper.reactTimer || 0) + dt;
          if (keeper.reactTimer > reaccionGK) {
            const t = Math.abs((goalX - b.x) / Math.max(4, Math.abs(b.vx)));
            const crossing = b.y + b.vy * t;
            const dy = crossing - keeper.y;
            if (Math.abs(dy) > 0.35) keeper.startDive(dy > 0 ? 1 : -1, 0, 0);
            keeper.reactTimer = 0;
          }
        }
        // his body travels across the goal as he dives: this is what he can cover
        if (keeper.diveTimer > 0) {
          keeper.y = clamp(
            keeper.y + keeper.diveDir * CFG.player.keeper.penSlide * (0.82 + 0.22 * calidadGK) * dt,
            MOUTH_Y0 - 0.3,
            MOUTH_Y1 + 0.3
          );
        }
        keeper.x = goalX + (team === 'home' ? -0.5 : 0.5);
        // a save when the ball arrives within reach of his hands
        const nearLine = Math.abs(this.ball.x - goalX) < 1.1;
        if (nearLine && this.ball.speed > 2 && this.ball.z < CFG.pitch.goalHeight &&
          Math.abs(this.ball.y - keeper.y) < manosGK) {
          this.ball.vx = (team === 'home' ? -1 : 1) * Math.abs(this.ball.vx) * 0.45;
          this.ball.vy = (this.ball.y - keeper.y) * 3;
          this.ball.vz = 2.5;
          this.audio.save();
          this.testLog.saves += 1;
          this.pens.state = 'result';
          this.pens.timer = 0;
          this.pens.result = 'saved';
        }
      }
      const b2 = this.ball;
      const crossed = team === 'home' ? b2.x > L : b2.x < 0;
      const inMouth = Math.abs(b2.y - HALF_W) < CFG.pitch.goalWidth / 2 && b2.z < CFG.pitch.goalHeight;
      if (crossed && inMouth) {
        b2.inGoal = team === 'home' ? 'right' : 'left';
        this.audio.goalRoar();
        this.pens.state = 'result';
        this.pens.timer = 0;
        this.pens.result = 'goal';
      } else if (crossed || this.pens.timer > 3.4) {
        this.pens.state = 'result';
        this.pens.timer = 0;
        this.pens.result = this.pens.result || 'miss';
      }
      return;
    }

    if (this.pens.state === 'result') {
      this.pens.timer += dt;
      if (this.pens.timer > 1.3) this.finishPen();
    }
  }

  takePen(taker, power, aim) {
    const team = this.pens.turn;
    const dir = team === 'home' ? 1 : -1;
    const goalX = dir > 0 ? L : 0;
    const aimY = clamp(HALF_W + aim * 3.0, MOUTH_Y0 + 0.45, MOUTH_Y1 - 0.45);
    this.pens.result = null;
    this.kickFrom(taker, goalX, aimY, 'shot', clamp(power, 0.35, 1));
    this.pens.state = 'flight';
    this.pens.timer = 0;
    this.pens.idle = 0;
    // the keeper guesses a side before the ball is struck, and can be wrong —
    // but only the rival's: your keeper is the one you move yourself
    const keeper = this.teams[team === 'home' ? 'away' : 'home'].find((p) => p.isGK);
    if (keeper) {
      if (keeper.team !== this.userTeam && Math.random() < 0.4) {
        keeper.startDive(Math.random() < 0.5 ? -1 : 1, 0, 0);
      }
      keeper.reactTimer = 0;
    }
  }

  // Cuando lanza el rival, el portero que defiende es tuyo: te colocas a lo
  // largo de la línea con el joystick (o las flechas) y te estiras al lado que
  // quieras con CHUTAR o el botón rojo. Se puede seguir ajustando con el balón
  // ya en el aire, como en el fútbol de verdad.
  updateUserKeeper(dt) {
    const keeper = this.teams[this.userTeam].find((p) => p.isGK);
    if (!keeper) return;
    const team = this.pens.turn;
    const goalX = team === 'home' ? L : 0;
    keeper.x = goalX + (team === 'home' ? -0.5 : 0.5);
    if (keeper.diveTimer > 0) return;          // en el aire ya no se corrige
    const m = this.input.move();
    const lado = Math.abs(m.y) >= Math.abs(m.x) ? m.y : m.x;
    if (Math.abs(lado) > 0.15) {
      keeper.y = clamp(
        keeper.y + lado * CFG.player.keeper.speed * 0.8 * dt,
        MOUTH_Y0 - 0.3,
        MOUTH_Y1 + 0.3
      );
    }
    if (this.input.justPressed('shoot')) keeper.startDive(lado >= 0 ? 1 : -1, 0, 0);
  }

  finishPen() {
    const p = this.pens;
    const scored = p.result === 'goal';
    p.kicks[p.turn].push(scored);
    p.taken += 1;

    const h = p.kicks.home.length;
    const a = p.kicks.away.length;
    const hs = p.kicks.home.filter(Boolean).length;
    const as = p.kicks.away.filter(Boolean).length;
    const rounds = CFG.match.penaltyRounds;

    // A shoot-out is only ever decided between two sides that have taken the
    // same number of kicks, or when the side still to shoot can no longer
    // catch up during the first five.
    let finished = false;
    if (h === a) {
      if (h >= rounds) {
        if (hs !== as) finished = true;                 // sudden death pair
      } else {
        const remain = rounds - h;
        if (hs > as + remain || as > hs + remain) finished = true;
      }
    } else if (h < rounds && a < rounds) {
      const hLeft = rounds - h;
      const aLeft = rounds - a;
      if (hs > as + aLeft || as > hs + hLeft) finished = true;
    }

    if (finished) {
      this.pens.done = true;
      this.pens.winner = hs > as ? 'home' : 'away';
      this.endMatch(true);
      return;
    }
    p.turn = p.turn === 'home' ? 'away' : 'home';
    this.setupPenKick();
  }

  endMatch(onPens = false) {
    this.phase = 'ended';
    this.matchOver = true;
    if (onPens && this.pens.done) {
      const winner = this.pens.winner;
      this.resultText = `${winner === 'home' ? this.homeName : this.awayName} gana en penaltis`;
    } else if (this.score.home > this.score.away) {
      this.resultText = `¡Gana ${this.homeName}!`;
    } else if (this.score.away > this.score.home) {
      this.resultText = `¡Gana ${this.awayName}!`;
    } else {
      this.resultText = 'Empate';
    }
    this.audio.ambienteOff();    // el pitido final también apaga el estadio
    if (this.audio.enabled) this.audio.whistle('final');
  }

  // ------------------------------------------------------------------ draw
  draw(ctx) {
    const view = this.view;
    ctx.save();
    this.stadium.drawStands(ctx, view);
    this.stadium.drawGrass(ctx, view);
    this.stadium.drawLines(ctx, view);

    // the goal at each end: netting first, frame after the players
    this.stadium.drawNet(ctx, view, 'left');
    this.stadium.drawNet(ctx, view, 'right');

    // players and ball, far ones first (the menu draws the empty ground before
    // a match exists, so there may be no players yet)
    const list = this.players || [];
    const drawables = list.filter((p) => p.x > -20)
      .map((p) => ({ y: p.y, kind: 'p', p }));
    if (this.ball && !this.ball.inGoal) drawables.push({ y: this.ball.y, kind: 'b' });
    drawables.sort((a, b) => a.y - b.y);
    const dueno = this.ball ? this.ball.owner : null;
    for (const d of drawables) {
      if (d.kind === 'p') {
        // el que lleva el balón enseña su nombre encima de la cabeza
        d.p.conBalon = Boolean(dueno) && d.p === dueno;
        d.p.draw(ctx, view, this.time);
      } else this.ball.draw(ctx, view);
    }

    if (!this.coach) this.coach = new BenchCoach();
    this.coach.draw(ctx, view);

    this.stadium.drawFrame(ctx, view, 'left');
    this.stadium.drawFrame(ctx, view, 'right');

    // charge meter lives with the player, above the pitch
    if (this.charge > 0.01 && this.userPlayer) this.hud.drawCharge(ctx, view, this.userPlayer, this.charge);

    // broadcast furniture
    this.hud.drawScoreboard(ctx, view, this);
    this.hud.drawGoalBanner(ctx, view, this);
    this.drawPhaseMessages(ctx, view);
    ctx.restore();
  }

  drawPhaseMessages(ctx, view) {
    if (this.phase === 'kickoff') {
      this.hud.drawMessage(ctx, view, 'SAQUE INICIAL',
        `${this.homeName}  vs  ${this.awayName}`);
    } else if (this.phase === 'halftime') {
      this.hud.drawMessage(ctx, view, 'DESCANSO', `${this.score.home} - ${this.score.away}`);
    } else if (this.phase === 'fulltime') {
      this.hud.drawMessage(ctx, view, this.score.home === this.score.away ? 'EMPATE'
        : 'FINAL DEL PARTIDO', `${this.score.home} - ${this.score.away}`);
    } else if (this.phase === 'pens') {
      const p = this.pens;
      const who = p.turn === 'home' ? this.homeName : this.awayName;
      const label = p.state === 'result'
        ? (p.result === 'goal' ? '¡GOL!' : p.result === 'saved' ? '¡PARADA!' : '¡FUERA!')
        : `TANDA DE PENALTIS — ${who}`;
      const sub = p.state !== 'aim' ? ''
        : p.turn === this.userTeam
          ? 'Apunta con el joystick y mantén CHUTAR para chutar'
          : 'Eres el portero: muévete con el joystick y pulsa CHUTAR para estirarte';
      this.hud.drawMessage(ctx, view, label, sub, 'rgba(8,16,26,0.62)');
    } else if (this.phase === 'ended') {
      this.hud.drawMessage(ctx, view, this.resultText || 'FINAL',
        'Pulsa ENTER para volver al menú', 'rgba(8,16,26,0.80)');
    }
  }
}

