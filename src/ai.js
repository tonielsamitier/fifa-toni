// ---------------------------------------------------------------------------
//  Team brains for both sides.
//
//  Attacking: the carrier dribbles, passes into space or shoots; the two
//  nearest teammates make support runs and pull away from their markers.
//  Defending: the nearest players press the carrier, the rest hold a shape and
//  mark. Keepers come off the line and dive when a shot is on target.
// ---------------------------------------------------------------------------

import { CFG, clamp, nivelFactor } from './config.js';

const L = CFG.pitch.length;
const W = CFG.pitch.width;
const HALF_W = W / 2;

// ---------------------------------------------------------------------------
//  El rival juega como un equipo grande (el Bayern de referencia): disputa
//  cada balón, no deja que te quedes parado con la pelota y siempre va hacia
//  tu portería. Lo que no hace es ser un imán: sólo entra cuando llega, y
//  corre lo mismo que tú, ni un paso más ni un paso menos (ver RITMO).
// ---------------------------------------------------------------------------
// La velocidad del partido: la misma punta para los dos equipos, la de tu
// jugador (los multiplicadores de VENTAJA en src/game.js). No depende del
// Potencial Total del rival ni del nivel de cada futbolista: todos corren igual.
const RITMO = {
  conBalon: 1.27,       // con el balón en los pies (× walkSpeed)
  sinBalon: 1.32,       // sin él, persiguiendo el balón del rival
  deApoyo: 1.36         // sin él y sin que el rival lo tenga
};

const CALMA = {
  marcaje: 1.25,        // metros que deja al que lleva el balón el que no va a por él
  marcajeCerca: 0.55,   // el que va al balón sí llega hasta aquí: disputa real
  entrada: 1.30,        // tiene que estar a este radio (× tackleRadius) para entrar
  punteria: 0.95,       // dispersión de su chut (más = menos puntería)
  pase: 0.88,           // dispersión de su pase con una media de 50 (×)
  paseNivel: 0.48,      // y cuánto la mejora cada punto de media (un 100 baja a 0.40)
  potencia: 1.02,       // pega casi tan fuerte como tú
  animoTiro: 0.92,      // y chuta casi siempre que puede
  estiradaPortero: 0.92,// su portero se estira un poco menos
  reaccionPortero: 1.05 // y tarda algo más en reaccionar
};

function attackDir(team) {
  return team === 'home' ? 1 : -1;
}

function goalCentre(team) {
  return { x: team === 'home' ? L : 0, y: HALF_W };
}

function nearestOf(players, x, y, skip) {
  let best = null;
  let bestD = Infinity;
  for (const p of players) {
    if (p === skip) continue;
    const d = (p.x - x) ** 2 + (p.y - y) ** 2;
    if (d < bestD) { bestD = d; best = p; }
  }
  return { player: best, dist: Math.sqrt(bestD) };
}

// Where the ball will be on the grass in `t` seconds (ignoring bounces).
function ballAt(game, t) {
  const b = game.ball;
  const decay = Math.max(0, 1 - CFG.ball.rollFriction * t * 0.25);
  return {
    x: clamp(b.x + b.vx * t * decay, 0, L),
    y: clamp(b.y + b.vy * t * decay, 0, W)
  };
}

function teamShape(game, team, dir, hasBall) {
  // how far up the pitch the team is set up: 0 at its own goal, 1 at the other
  const b = game.ball;
  const advance = dir > 0 ? b.x / L : 1 - b.x / L;
  return {
    advance,
    push: hasBall ? 0.10 : 0.0
  };
}

function slotTarget(game, p, team, dir, shape, ball) {
  const frac = clamp(p.slot.x + (shape.advance - 0.5) * 0.62 + shape.push, 0.045, 0.955);
  let tx = dir > 0 ? frac * L : L - frac * L;
  let ty = p.slot.y * W + (ball.y - HALF_W) * 0.34;
  return { x: clamp(tx, 1.2, L - 1.2), y: clamp(ty, 2.0, W - 2.0) };
}

function supportTarget(game, p, team, dir, opp, carrier) {
  const b = game.ball;
  const shape = teamShape(game, team, dir, true);
  const base = slotTarget(game, p, team, dir, shape, b);

  // pull away from the nearest marker (this is the "desmarque")
  const marker = nearestOf(opp, p.x, p.y);
  if (marker.player && marker.dist < 9) {
    const dx = p.x - marker.player.x;
    const dy = p.y - marker.player.y;
    const dl = Math.hypot(dx, dy) || 1;
    base.x += (dx / dl) * (9 - marker.dist) * 0.55;
    base.y += (dy / dl) * (9 - marker.dist) * 0.55;
  }

  // forwards run in behind when the ball is ahead of them
  const behindBall = dir > 0 ? p.x < b.x : p.x > b.x;
  if (p.role === 'FWD' && behindBall) {
    base.x += dir * 7;
    base.y += (p.slot.y - 0.5) * 10;
  }
  // midfielders offer a sideways outlet
  if (p.role === 'MID') {
    base.y += (p.slot.y > 0.5 ? 1 : -1) * 4;
  }
  // stay a useful distance from the carrier, never on top of him
  const dCar = Math.hypot(base.x - carrier.x, base.y - carrier.y);
  if (dCar < 6) {
    base.x += dir * (6 - dCar) * 0.8;
    base.y += (base.y > carrier.y ? 1 : -1) * (6 - dCar) * 0.5;
  }
  return { x: clamp(base.x, 1.5, L - 1.5), y: clamp(base.y, 2.2, W - 2.2) };
}

function chaseTarget(game, p, cerca) {
  const b = game.ball;
  const d = Math.hypot(b.x - p.x, b.y - p.y);
  // close in, and meet the ball where it is going, not where it was
  const t = clamp(d / Math.max(4, p.speed + 4), 0.05, 0.5);
  const target = ballAt(game, t);
  // Distancia de marcaje: el que va realmente al balón llega hasta el cuerpo
  // del que lo lleva (si no, no había manera de que te quitaran la pelota
  // estando parado); el que cubre el pase se queda a un paso largo.
  if (b.owner && b.owner.team !== p.team) {
    const cercaM = cerca ? CALMA.marcajeCerca : CALMA.marcaje;
    const dx = p.x - target.x;
    const dy = p.y - target.y;
    const dl = Math.hypot(dx, dy) || 1;
    if (dl > cercaM) {
      return { x: target.x + (dx / dl) * cercaM, y: target.y + (dy / dl) * cercaM };
    }
  }
  // approach from the goal side so the tackle goes forward
  return { x: target.x, y: target.y };
}

function keeperLogic(game, p, team, dir, dt) {
  const b = game.ball;
  const ownGoalX = dir > 0 ? 0 : L;
  const half = CFG.pitch.goalWidth / 2;
  const minY = HALF_W - half * 0.92;
  const maxY = HALF_W + half * 0.92;
  // La media del portero lo cambia todo: reacción, estirada y lo lejos que
  // llega. 0 es un 50 y 1 un 100.
  const calidad = nivelFactor(p.nivel);
  const K = CFG.player.keeper;
  // Un portero rival no es un muro: se estira menos y tarda más en reaccionar,
  // así un chut bien puesto de un 75, un 90 o un 100 entra.
  const escala = team === game.userTeam ? 1 : CALMA.estiradaPortero;
  const estirada = K.diveReach * (K.diveBase + K.diveLevel * calidad) * escala;
  const reaccion = K.reaction
    * (K.reactionSlow + (K.reactionFast - K.reactionSlow) * calidad)
    * (team === game.userTeam ? 1 : CALMA.reaccionPortero)
    / (p.decision || 1);        // el ±10 % del rival: reacciona antes o después

  if (p.diveTimer > 0) {
    // committed to the dive: slide the extra reach sideways
    const t = 1 - p.diveTimer / K.diveTime;
    const reach = estirada * Math.sin(t * Math.PI * 0.85);
    p.x += p.diveVecX * reach * dt * 2.4;
    p.y = clamp(p.y + p.diveVecY * reach * dt * 2.4, minY - 1.2, maxY + 1.2);
    return;
  }

  const ballDist = Math.abs(b.x - ownGoalX);
  const threat = (dir > 0 ? b.vx < -2 : b.vx > 2) && ballDist < 34;

  // a shot on target: react, then dive the way the ball is heading
  if (threat && b.speed > 9 && b.z < 2.9) {
    p.reactTimer = (p.reactTimer || 0) + dt;
    if (p.reactTimer > reaccion) {
      const t = (ballDist / Math.max(4, Math.abs(b.vx))) || 0.4;
      const crossingY = b.y + b.vy * t;
      const dy = crossingY - p.y;
      // solo se tira a por lo que cree que puede alcanzar: un 50 se queda
      // clavado en los tiros cruzados, un 90 llega a casi todos — pero un
      // portero rival llega a menos, que si no parece invencible
      const alcance = estirada * 0.62 + 0.40;
      if (Math.abs(dy) > 0.55 && Math.abs(dy) < alcance) {
        p.startDive(dy > 0 ? 1 : -1, 0.15 * dir, Math.sign(dy));
        p.reactTimer = 0;
      }
    }
  } else {
    p.reactTimer = Math.max(0, (p.reactTimer || 0) - dt);
  }

  // come off the line when the ball is close, otherwise hold the goal line
  let lineX = ownGoalX + dir * 0.55;
  if (ballDist < 22) lineX = ownGoalX + dir * clamp((22 - ballDist) * 0.28, 0.5, 5.5);
  const ty = clamp(b.y + (b.y - HALF_W) * 0.18, minY, maxY);
  if (p.diveTimer > 0) return;
  // el que tiene menos media también se mueve más lento bajo los palos
  p.seek(lineX, ty, dt, K.speed * (0.80 + 0.30 * calidad));
}

// Choose who passes where: team mates scored by how dangerous the pass is.
function pickPass(game, p, team, dir, opp) {
  let best = null;
  let bestScore = -Infinity;
  for (const mate of game.teams[team]) {
    if (mate === p || mate.isGK) continue;
    const d = Math.hypot(mate.x - p.x, mate.y - p.y);
    if (d < 4 || d > 42) continue;
    const marker = nearestOf(opp, mate.x, mate.y);
    const space = clamp(marker.dist, 0, 14);
    const progress = dir > 0 ? (mate.x - p.x) : (p.x - mate.x);
    let score = progress * 0.9 + space * 1.1 - d * 0.12;
    // Mentalidad ofensiva del rival: busca el pase vertical al delantero y en
    // campo rival no pasa hacia atrás. Si sólo tiene un pase retrasado, se
    // queda el balón y sigue conduciendo hacia tu portería.
    if (team !== game.userTeam) {
      if (mate.role === 'FWD') score += 2.5;
      const enCampoRival = dir > 0 ? p.x > L * 0.5 : p.x < L * 0.5;
      if (enCampoRival && progress < -2) score -= 40;
    }
    // avoid passing across the face of your own goal
    const ownGoalX = dir > 0 ? 0 : L;
    if (Math.abs(mate.x - ownGoalX) < 12 && Math.abs(p.x - ownGoalX) < 18) score -= 6;
    if (score > bestScore) { bestScore = score; best = mate; }
  }
  return { mate: best, score: bestScore };
}

function carrierDecision(game, p, team, dir, opp) {
  const b = game.ball;
  const goal = goalCentre(team);
  const dGoal = Math.hypot(goal.x - p.x, goal.y - p.y);
  const marker = nearestOf(opp, p.x, p.y);

  // thinking happens a few times a second so the play reads calmly
  if (p.think === undefined) p.think = 0;
  p.think -= game.dt;
  if (p.think > 0) return;
  p.think = (0.16 + Math.random() * 0.14) / (p.decision || 1);   // el ±10 % del rival: piensa antes o después

  if (p.kickCooldown > 0) return;

  const pressurised = marker.dist < CFG.player.pressureRadius;
  // El nivel se nota a la hora de chutar: un 90 o un 100 dispara desde más
  // lejos y no se lo piensa dos veces dentro del área. Y si el rival tiene más
  // Potencial Total que tú, todavía busca el gol antes.
  const calidadTiro = nivelFactor(p.nivel);
  const aprieta = game.ventaja === 'enContra' ? 1 : 0;
  const alcanceTiro = CFG.player.shotRange * (1 + 0.35 * calidadTiro + 0.15 * aprieta);
  const buenAngulo = Math.abs(goal.y - p.y) < 22;
  const enElArea = dGoal < 20;
  const animo = Math.min(0.97, (CALMA.animoTiro + 0.30 * calidadTiro + (enElArea ? 0.12 : 0) + 0.08 * aprieta) * (p.decision || 1));
  const clearShot = buenAngulo && dGoal < alcanceTiro;

  if (clearShot && (!pressurised || enElArea || marker.dist < 3.2) && Math.random() < animo) {
    // Pega más fuerte cuanto mejor es: la empalma un 100 de un rival grande.
    const fuerza = (0.86 + 0.30 * calidadTiro) * (1 + 0.06 * aprieta);
    const power = clamp(0.42 + (1 - dGoal / alcanceTiro) * 0.58, 0.35, 1) * CALMA.potencia * fuerza;
    // los delanteros también buscan el palo: cuanto mejor es su media, más
    // cerca de la escuadra chutan, y el portero tiene que estirarse pero con
    // más tembleque que tú, que no te marquen en cada llegada
    const calidad = nivelFactor(p.nivel);
    const lado = Math.random() < 0.5 ? -1 : 1;
    const boca = Math.max(1.2, CFG.pitch.goalWidth / 2 - 0.5);
    // 90 y 100 la ponen en la escuadra: el portero tiene que volar para llegar.
    const donde = HALF_W + lado * boca * (0.45 + 0.45 * calidad + Math.random() * 0.18);
    game.kickFrom(p, goal.x, donde, 'shot', power, {
      precision: Math.max(0.34, CALMA.punteria - 0.80 * calidad),
      lift: lado < 0 ? 1.6 : 0.7
    });
    return;
  }

  if (pressurised || Math.random() < 0.22) {
    const pass = pickPass(game, p, team, dir, opp);
    if (pass.mate && (pressurised || pass.score > 3)) {
      const mate = pass.mate;
      // lead the runner into space: aim a little ahead of him
      const lead = mate.speed * 0.35;
      const tx = mate.x + Math.sign(mate.x - p.x) * lead * 1.6;
      const ty = mate.y + mate.vy * 0.2;
      const kind = Math.abs(mate.y - p.y) > 18 ? 'cross' : 'pass';
      // El pase también se afina con la media: los equipos de más potencial
      // mueven el balón con más tino y llegan con peligro.
      const finoPase = Math.max(0.30, CALMA.pase - CALMA.paseNivel * nivelFactor(p.nivel));
      game.kickFrom(p, clamp(tx, 1, L - 1), clamp(ty, 1, W - 1), kind,
        clamp(pass.score / 14 + 0.4, 0.4, 1), { precision: finoPase });
      return;
    }
  }

  // Con el balón, siempre hacia tu portería: nunca se dribla hacia atrás ni se
  // mece en la banda. Si va abierto, cierra hacia el centro del marco, que es
  // donde está el gol.
  p.dribbleX = goal.x;
  const haciaDentro = HALF_W + (p.y - HALF_W) * 0.4;
  p.dribbleY = clamp(haciaDentro + (Math.random() - 0.5) * 2.4, HALF_W - 14, HALF_W + 14);
}

export function updateAI(game, dt) {
  const b = game.ball;
  const teams = game.teams;
  game.dt = dt;

  for (const team of ['home', 'away']) {
    const dir = attackDir(team);
    const opp = teams[team === 'home' ? 'away' : 'home'];
    const players = teams[team];
    const carrier = b.owner;
    const hasBall = carrier && carrier.team === team;
    const shape = teamShape(game, team, dir, hasBall);

    // who goes for the ball
    let chaser = null;
    let second = null;
    if (!hasBall) {
      const ranked = players
        .filter((p) => !p.isGK)
        .map((p) => ({ p, d: Math.hypot(p.x - b.x, p.y - b.y) }))
        .sort((a, c) => a.d - c.d);
      chaser = ranked[0] ? ranked[0].p : null;
      second = ranked[1] ? ranked[1].p : null;
      if (ranked[0] && ranked[0].d > 26) second = null;   // nobody chases from way out
      // Y con el balón en los pies del míster no le salen dos defensas encima:
      // el segundo sólo ayuda si la jugada llega cerca de su propia portería.
      if (second && carrier && carrier.esMio) {
        const suMeta = dir > 0 ? 0 : L;
        if (Math.abs(b.x - suMeta) > 34) second = null;
      }
    }

    for (const p of players) {
      if (p.isUser) continue;                    // the person steers this one
      if (p.isGK) { keeperLogic(game, p, team, dir, dt); continue; }

      // El mismo ritmo rápido para los dos equipos, tenga el rival el potencial
      // que tenga: sin el 0.94 que los frenaba, sin frenos por puesto y sin que
      // el nivel del futbolista los acelere o los frene (ver RITMO).
      const conBalon = CFG.player.walkSpeed * RITMO.conBalon;
      const sinBalon = CFG.player.walkSpeed * (b.owner && b.owner.team !== team ? RITMO.sinBalon : RITMO.deApoyo);

      if (hasBall && carrier === p) {
        carrierDecision(game, p, team, dir, opp);
        const tx = p.dribbleX !== undefined ? p.dribbleX : (dir > 0 ? L : 0);
        const ty = p.dribbleY !== undefined ? p.dribbleY : HALF_W;
        // Con el balón corre a la misma punta que tú; su nivel sólo le cambia
        // lo seco que gira, no la velocidad.
        const calidadMano = nivelFactor(p.nivel);
        p.seek(tx, ty, dt, conBalon,
          CFG.player.accel * (0.86 + 0.30 * calidadMano));
        continue;
      }

      if (hasBall) {
        const t = supportTarget(game, p, team, dir, opp, carrier);
        p.seek(t.x, t.y, dt, sinBalon);
        continue;
      }

      if (p === chaser) {
        const t = chaseTarget(game, p, true);
        // Corre exactamente lo mismo que tú: ni te alcanza por ser más rápido
        // ni te deja escapar por ir más blando cuando llevas el balón.
        p.seek(t.x, t.y, dt, sinBalon);
        // Mismo rasero que tú para robarte el balón: entra si llega (1,3 veces
        // tackleRadius) y si ya le pasó el enfriamiento, que es el mismo para
        // los dos equipos (lo pone game.tryTackle).
        if (b.owner && b.owner.team !== team) {
          const d = Math.hypot(b.owner.x - p.x, b.owner.y - p.y);
          if (d < CFG.player.tackleRadius * CALMA.entrada && p.kickCooldown <= 0) {
            game.tryTackle(p, b.owner);
          }
        }
        continue;
      }

      if (p === second) {
        // second man covers the pass, half a step goal-side of the carrier
        const t = chaseTarget(game, p);
        const ownGoalX = dir > 0 ? 0 : L;
        const gx = (t.x + ownGoalX) / 2;
        p.seek(gx, clamp(t.y, 2.5, W - 2.5), dt, sinBalon);
        continue;
      }

      // hold shape, and mark the nearest opponent when they are close by, pero
      // sin pegarse: se queda a un par de metros del que lleva el balón
      const t = slotTarget(game, p, team, dir, shape, b);
      const mark = nearestOf(opp, p.x, p.y);
      if (mark.player && mark.dist < 12 && Math.abs(mark.player.x - p.x) < 10) {
        t.x = (t.x + mark.player.x * 0.65) / 1.65;
        t.y = clamp((t.y + mark.player.y * 0.7) / 1.7, 2.5, W - 2.5);
      }
      if (carrier && carrier.team === game.userTeam) {
        const dx = t.x - carrier.x;
        const dy = t.y - carrier.y;
        const dl = Math.hypot(dx, dy) || 1;
        if (dl < 2.2) {
          t.x = carrier.x + (dx / dl) * 2.2;
          t.y = carrier.y + (dy / dl) * 2.2;
        }
      }
      p.seek(t.x, t.y, dt, sinBalon);
    }
  }
}
