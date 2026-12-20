// Emberwing Arena — shared tuning constants for the dogfight flight game.
export const WORLD = {
  size: 9000,            // square arena, metres
  ceiling: 3200,         // soft altitude ceiling, metres
  runwayHeading: 0,      // runway 36 points north
  runwayLength: 1400,
  winWave: 6,            // clear this wave to win the arena
};

export const PLAYER = {
  cruiseSpeed: 210,      // knots
  minSpeed: 95,
  maxSpeed: 340,
  boostSpeed: 430,
  turnRate: 42,          // degrees per second at full roll
  climbRate: 95,         // metres per second at full pitch
  maxHealth: 100,
  maxFuel: 100,
  maxAmmo: 240,
  fireInterval: 0.09,    // seconds between cannon rounds
  rollDuration: 0.85,    // barrel-roll seconds (invulnerable)
  rollCooldown: 2.2,
};

export const ENEMY_TYPES = {
  scout:  { hp: 3,  speed: 185, turn: 34, fireRange: 950,  damage: 4,  score: 150, color: "#e2543e", scale: 1.0 },
  ace:    { hp: 6,  speed: 245, turn: 52, fireRange: 1150, damage: 6,  score: 350, color: "#b04df0", scale: 1.08 },
  bomber: { hp: 14, speed: 150, turn: 22, fireRange: 800,  damage: 9,  score: 600, color: "#3e7de2", scale: 1.55 },
};

export const RING_REWARD = { fuel: 45, health: 22, ammo: 90, score: 200 };

export const KEYS_HELP = [
  ["Mouse", "steer (move to bank & climb)"],
  ["A / D or ← / →", "roll left / right"],
  ["W / S or ↑ / ↓", "climb / dive"],
  ["Shift", "boost (burns fuel)"],
  ["Ctrl or C", "air brake"],
  ["Space or Click", "fire cannon"],
  ["Q / E", "barrel roll (evade)"],
  ["P", "pause"],
  ["R", "restart sortie"],
  ["M", "mute"],
];
