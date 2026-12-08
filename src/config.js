// ---------------------------------------------------------------------------
//  CFG: every number that shapes how the game plays.
//  Mirrored in app/MECHANICS.md and app/mechanics.json.
//  The person's brief is the only source; values it does not state are
//  marked "estimated" there (and here with a comment).
// ---------------------------------------------------------------------------

export const CFG = {
  // --- how the side-on "TV" camera lays the 105 x 68 m pitch on the canvas ---
  view: {
    marginX: 0.055,      // share of the canvas width kept free left and right (estimated)
    standsHeight: 0.255, // share of the canvas height given to the stands (estimated)
    farLineY: 0.30,      // where the far touchline sits, share of height (estimated)
    nearLineY: 0.745,    // where the near touchline sits, share of height (estimated)
    playerHeight: 0.062, // a drawn player is this share of the canvas height (estimated)
    minPlayerHeight: 34, // px floor so phones still show a readable player (estimated)
    maxPlayerHeight: 84  // px ceiling so big screens keep the pitch dominant (estimated)
  },

  // --- the pitch itself (IFAB standard markings, 105 x 68 m) ---
  pitch: {
    length: 105,
    width: 68,
    goalWidth: 7.32,
    goalHeight: 2.44,
    penaltyAreaDepth: 16.5,
    penaltyAreaWidth: 40.32,
    goalAreaDepth: 5.5,
    goalAreaWidth: 18.32,
    penaltySpot: 11,
    circleRadius: 9.15,
    cornerRadius: 1,
    netDepth: 2.2,       // how deep the net bag is behind the goal line (estimated)
    stripeWidth: 5.25,   // mowing band width: 20 bands down the length (estimated)
    postRadius: 0.06
  },

  // --- the ball ---
  ball: {
    radius: 0.11,        // IFAB size 5 ball, 22 cm across
    gravity: 9.81,       // m/s^2, real
    restitution: 0.55,   // bounce off the turf (estimated)
    rollFriction: 2.6,   // m/s^2 while rolling on the grass (estimated)
    airDrag: 0.055,      // share of speed lost per second in the air (estimated)
    maxSpeed: 34,        // m/s speed cap (estimated)
    chargeFullTime: 0.7, // hold the shot button this long for maximum power (estimated)
    trapRadius: 1.15,    // a player this close to a low ball controls it (estimated)
    dribbleTouch: 0.72,  // the ball is nudged this far ahead when dribbling (estimated)
    pass:  { minSpeed: 11, maxSpeed: 22, lift: 1.6, spread: 0.05 },
    cross: { speed: 17.5, lift: 9.6, spread: 0.10 },   // high ball into the box
    shot:  { minSpeed: 15, maxSpeed: 31, lift: 2.7, spread: 0.055, aimAssist: 0.85 } // aimAssist: metres pulled toward the goal mouth (estimated)
  },

  // --- the players ---
  player: {
    meterHeight: 1.8,     // only used to turn the drawn height into metres (estimated)
    walkSpeed: 5.4,       // m/s (estimated: arcade pace, real players peak near 8)
    sprintSpeed: 6.9,     // m/s when chasing a loose ball (estimated)
    aiSpeedFactor: 0.94,  // AI players are a touch slower than the person (estimated)
    accel: 26,            // m/s^2, how quickly a player reaches top speed (estimated)
    decel: 30,            // m/s^2, how quickly a player stops (estimated)
    keepBallRadius: 1.05, // the ball sticks to a player this close (estimated)
    tackleRadius: 0.9,    // an opponent this close can challenge for the ball (estimated)
    pressureRadius: 6,    // a carrier this close to an opponent will pass or shoot (estimated)
    shotRange: 26,        // AI shoots from this far out (estimated)
    crossRange: 26,       // AI crosses from this far out, wide (estimated)
    kickCooldown: 0.32,   // seconds before the same player can kick again (estimated)
    keeper: {
      speed: 6.0,         // m/s along the goal line (estimated)
      diveReach: 3.1,     // how far a dive carries a keeper sideways (estimated)
      diveTime: 0.42,     // a dive lasts this long (estimated)
      reaction: 0.12,     // seconds of reaction delay before a dive starts (estimated)
      parryGap: 0.55,     // a saved shot is pushed this far out (estimated)
      penSlide: 4.6,      // m/s a keeper's body travels across goal in a shoot-out (estimated)
      penHands: 0.95,     // his hands cover this far either side of his body (estimated)
      // --- lo que cambia con la media del portero (50, 75, 90, 100) ---
      reach: 1.30,        // a media 50 his hands cover this far either side (estimated)
      reachLevel: 0.85,   // ... and this much more for a media 100 (estimated)
      reactionSlow: 1.45, // a media 50 takes this many times the reaction below (estimated)
      reactionFast: 0.70, // a media 100 takes this much (estimated)
      diveBase: 0.62,     // a media 50 stretches this share of diveReach (estimated)
      diveLevel: 0.55,    // ... plus this much for a media 100 (estimated)
      highBase: 1.15,     // a media 50 can only hold a ball this high off the grass (estimated)
      highLevel: 1.30     // ... a media 100 reaches this much higher (estimated)
    }
  },

  // --- the match ---
  match: {
    playersPerSide: 7,          // brief: "7 contra 7"
    formation: [                // 1 keeper, 2 defenders, 2 midfielders, 2 forwards
      { role: 'GK',  x: 0.035, y: 0.50 },
      { role: 'DEF', x: 0.235, y: 0.30 },
      { role: 'DEF', x: 0.235, y: 0.70 },
      { role: 'MID', x: 0.455, y: 0.36 },
      { role: 'MID', x: 0.455, y: 0.64 },
      { role: 'FWD', x: 0.680, y: 0.38 },
      { role: 'FWD', x: 0.680, y: 0.62 }
    ],
    halfSeconds: 75,            // real seconds per half = 1 min 15 s, 2 min 30 s in all (asked by the person)
    clockMinutesPerHalf: 45,    // displayed match minutes in one half (estimated)
    halftimeSeconds: 4.0,       // the break between halves (estimated)
    goalCelebration: 2.6,       // seconds the ball sits in the net before the restart (estimated)
    restartDelay: 0.9,          // seconds before play resumes after a whistle (estimated)
    foulChance: 0.30,           // share of tackles given as a foul (estimated)
    penaltyRounds: 4,           // cuatro penaltis por equipo y luego muerte súbita (asked by the person)
    penaltySpot: 11             // metres from the goal line (standard)
  },

  // --- the crowd ---
  crowd: {
    rows: 7,             // rows of spectators above the far touchline (estimated)
    aChance: 150,        // spectators per row across the canvas (estimated)
    exciteDecay: 0.42,   // how fast excitement falls after a chance (estimated)
    chanceRadius: 26     // the ball this close to a goal counts as a chance (estimated)
  },

  // --- presentation ---
  ui: {
    hintFade: 14,        // seconds the control hints stay on screen (estimated)
    goalBannerTime: 3.0  // seconds the GOOOL banner stays up (estimated)
  }
};

// Neutral club identities: nothing here is a real club's badge or name.
export const TEAM_PRESETS = [
  {
    name: 'ROJO FC', abbr: 'ROJ',
    kit: { shirt: '#e23b3b', shirtDark: '#b42626', trim: '#ffffff', shorts: '#f2f2f2', socks: '#e23b3b', keeper: '#39d98a' },
    crest: { bg: '#e23b3b', fg: '#ffffff', shape: 'stripe' }
  },
  {
    name: 'AZUL FC', abbr: 'AZU',
    kit: { shirt: '#2f6fe0', shirtDark: '#1f4fa8', trim: '#ffffff', shorts: '#122a55', socks: '#2f6fe0', keeper: '#ffca3a' },
    crest: { bg: '#2f6fe0', fg: '#ffffff', shape: 'ring' }
  }
];

// Shirt colours offered on the pre-match screen.
export const KIT_COLORS = [
  { name: 'Rojo',     value: '#e23b3b' },
  { name: 'Azul',     value: '#2f6fe0' },
  { name: 'Verde',    value: '#2fa84f' },
  { name: 'Amarillo', value: '#f2c231' },
  { name: 'Blanco',   value: '#f4f4f4' },
  { name: 'Negro',    value: '#25262b' },
  { name: 'Violeta',  value: '#8b4ee0' },
  { name: 'Naranja',  value: '#f27a2b' },
  { name: 'Cian',     value: '#28c6d8' },
  { name: 'Granate',  value: '#7d2231' }
];

// Skin and hair tones for the drawn players (neutral variety).
export const SKIN_TONES = ['#f0c9a5', '#e0aa7f', '#c98a5c', '#9a5f3c', '#6f4228', '#f7d9bd'];
export const HAIR_TONES = ['#2a2119', '#4a3324', '#7a5230', '#c9a15c', '#171512', '#8d8d8d'];

export const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
export const lerp = (a, b, t) => a + (b - a) * t;
// La media de un jugador (50, 75, 90 o 100) llevada a 0..1: 0 es un 50 y 1 un
// 100. De aquí salen la potencia del tiro, el ajuste y lo que llega un portero.
export const nivelFactor = (nivel) => clamp((((nivel || 75) - 50) / 50), 0, 1);
export const dist2 = (ax, ay, bx, by) => {
  const dx = ax - bx, dy = ay - by;
  return dx * dx + dy * dy;
};
export const rnd = (a, b) => a + Math.random() * (b - a);
