// Emberwing Arena — simulation: player flight, enemy AI, cannon fire, waves, rings.
import { WORLD, PLAYER, ENEMY_TYPES, RING_REWARD } from "./config.js";
import { sfx } from "./audio.js";

export const DEG = Math.PI / 180;
export function wrapDeg(d) { return ((d % 360) + 540) % 360 - 180; }
export function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
export function dist2d(ax, ay, bx, by) { return Math.hypot(bx - ax, by - ay); }

// Deterministic RNG so screenshot scenes and playtests are reproducible.
export function makeRng(seed) {
  let s = seed >>> 0 || 1;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}

export function newGame(seed = 7) {
  const rng = makeRng(seed);
  const g = {
    mode: "menu",           // menu | play | pause | over | win
    time: 0, rng,
    player: {
      x: 0, y: -2600, alt: 780, heading: 0, speed: PLAYER.cruiseSpeed,
      pitch: 0, roll: 0, health: PLAYER.maxHealth, fuel: PLAYER.maxFuel,
      ammo: PLAYER.maxAmmo, rollT: 0, rollDir: 1, rollCd: 0, fireCd: 0,
      hurtFlash: 0, stallWarned: 0,
    },
    enemies: [], tracers: [], particles: [], floaters: [],
    rings: [
      { x: 0, y: 900, alt: 760, r: 130, taken: 0 },
      { x: -2100, y: 1500, alt: 1050, r: 130, taken: 0 },
      { x: 2300, y: 600, alt: 620, r: 130, taken: 0 },
      { x: 600, y: 3300, alt: 1250, r: 140, taken: 0 },
      { x: -1500, y: -900, alt: 540, r: 120, taken: 0 },
    ],
    clouds: Array.from({ length: 46 }, () => ({
      x: (rng() - 0.5) * WORLD.size, y: (rng() - 0.5) * WORLD.size,
      alt: 950 + rng() * 900, s: 0.7 + rng() * 1.6,
    })),
    wave: 0, score: 0, kills: 0, shotsFired: 0, shotsHit: 0,
    banner: "", bannerT: 0, message: "", messageT: 0,
    shake: 0, endReason: "",
  };
  return g;
}

export function startSortie(g) {
  const fresh = newGame(7 + g.wave);
  Object.assign(g, fresh, { mode: "play" });
  spawnWave(g, 1);
  banner(g, "WAVE 1 — CLEAR THE VALLEY");
}

export function banner(g, text) { g.banner = text; g.bannerT = 2.6; }
export function message(g, text) { g.message = text; g.messageT = 3.2; }

export function spawnWave(g, wave) {
  g.wave = wave;
  const count = 2 + wave;                       // wave 1: 3 … wave 6: 8
  for (let i = 0; i < count; i++) {
    const type = wave >= 4 && i === 0 ? "bomber"
      : wave >= 2 && i % 3 === 2 ? "ace" : "scout";
    const spec = ENEMY_TYPES[type];
    const ang = g.rng() * Math.PI * 2;
    const range = 2600 + g.rng() * 1400;
    g.enemies.push({
      type, hp: spec.hp, maxHp: spec.hp,
      x: clamp(g.player.x + Math.sin(ang) * range, -WORLD.size / 2, WORLD.size / 2),
      y: clamp(g.player.y + Math.cos(ang) * range, -WORLD.size / 2, WORLD.size / 2),
      alt: 620 + g.rng() * 700,
      heading: g.rng() * 360, speed: spec.speed,
      fireCd: 1 + g.rng() * 2, wobble: g.rng() * Math.PI * 2, flash: 0,
    });
  }
  sfx.waveHorn();
}

// Terrain height under a point: valley floor near the runway, ridges at the rim.
export function terrainHeight(x, y) {
  const rim = Math.max(Math.abs(x), Math.abs(y)) / (WORLD.size / 2);
  const ridge = Math.pow(clamp(rim - 0.45, 0, 1), 2) * 1500;
  const hills = 90 + 70 * Math.sin(x * 0.0011) * Math.cos(y * 0.0009);
  const valley = Math.exp(-(x * x) / (2 * 900 * 900)) * 0.85; // flat strip along runway
  return Math.max(0, (hills + ridge) * (1 - valley));
}

function explode(g, x, y, alt, big) {
  const n = big ? 46 : 26;
  for (let i = 0; i < n; i++) {
    const a = g.rng() * Math.PI * 2, v = 40 + g.rng() * (big ? 260 : 170);
    g.particles.push({
      x, y, alt, vx: Math.cos(a) * v, vy: Math.sin(a) * v,
      vz: (g.rng() - 0.35) * 130, life: 0.7 + g.rng() * 0.9, maxLife: 1.6,
      size: 2 + g.rng() * (big ? 7 : 5),
      color: ["#ffd76a", "#ff9a3c", "#ff5a3c", "#8a8f98"][Math.floor(g.rng() * 4)],
    });
  }
}

function floater(g, x, y, alt, text, color) {
  g.floaters.push({ x, y, alt, text, color, life: 1.6 });
}

export function updateGame(g, dt, input) {
  g.time += dt;
  if (g.bannerT > 0) g.bannerT -= dt;
  if (g.messageT > 0) g.messageT -= dt;
  updateParticles(g, dt);
  if (g.mode !== "play") { driftMenu(g, dt); return; }

  const p = g.player;
  // --- flight controls: keys override mouse, mouse steers when keys are idle
  const rollIn = input.roll !== 0 ? input.roll : (input.mouseActive ? input.mouseRoll * 0.85 : 0);
  const pitchIn = input.pitch !== 0 ? input.pitch : (input.mouseActive ? input.mousePitch * 0.8 : 0);
  p.roll += (clamp(rollIn, -1, 1) - p.roll) * Math.min(1, dt * 5);
  p.pitch += (clamp(pitchIn, -1, 1) - p.pitch) * Math.min(1, dt * 4);
  const authority = clamp(p.speed / PLAYER.cruiseSpeed, 0.45, 1.25);
  p.heading = (p.heading + p.roll * PLAYER.turnRate * authority * dt + 360) % 360;

  const boosting = input.boost && p.fuel > 0;
  const targetSpeed = boosting ? PLAYER.boostSpeed
    : input.brake ? PLAYER.minSpeed
    : PLAYER.cruiseSpeed - p.pitch * 55;         // climb bleeds speed, dive gains it
  p.speed += (targetSpeed - p.speed) * Math.min(1, dt * 0.9);
  p.fuel = Math.max(0, p.fuel - dt * (boosting ? 2.6 : 0.55));
  if (p.fuel <= 0) { p.speed += (PLAYER.minSpeed - p.speed) * dt * 0.5; }

  const v = p.speed * 0.514;                     // knots → m/s
  p.x += Math.sin(p.heading * DEG) * v * dt;
  p.y += Math.cos(p.heading * DEG) * v * dt;
  p.alt += p.pitch * PLAYER.climbRate * authority * dt;
  p.alt = clamp(p.alt, 0, WORLD.ceiling);
  const bound = WORLD.size / 2;
  if (Math.abs(p.x) > bound || Math.abs(p.y) > bound) {
    p.x = clamp(p.x, -bound, bound); p.y = clamp(p.y, -bound, bound);
    message(g, "⚠ ARENA EDGE — TURN BACK TO THE VALLEY");
  }
  if (p.speed < 115 && p.alt > terrainHeight(p.x, p.y) + 60) {
    if (g.time - p.stallWarned > 2.5) { p.stallWarned = g.time; sfx.warning(); }
    message(g, "⚠ STALL — NOSE DOWN OR BOOST");
    p.alt -= 55 * dt;
  }

  // --- barrel roll: brief invulnerability, the dogfight dodge
  p.rollCd = Math.max(0, p.rollCd - dt);
  if (p.rollT > 0) p.rollT -= dt;
  p.hurtFlash = Math.max(0, p.hurtFlash - dt * 2.4);
  g.shake = Math.max(0, g.shake - dt * 3);

  fireCannon(g, dt, input);
  updateEnemies(g, dt);
  updateRings(g);
  checkGround(g);

  if (g.enemies.length === 0 && g.mode === "play") {
    if (g.wave >= WORLD.winWave) { g.mode = "win"; g.endReason = "The valley is yours, Emberwing."; }
    else {
      g.score += 250 * g.wave;
      banner(g, `WAVE ${g.wave} CLEAR  +${250 * g.wave}`);
      spawnWave(g, g.wave + 1);
      setTimeout(() => {}, 0);
      message(g, `Wave ${g.wave} inbound — ${g.enemies.length} hostiles on radar`);
    }
  }
  if (p.health <= 0 && g.mode === "play") {
    g.mode = "over"; g.endReason = "Shot down over Ember Valley.";
    explode(g, p.x, p.y, p.alt, true); sfx.explosion(); g.shake = 1;
  }
}

export function tryBarrelRoll(g, dir) {
  const p = g.player;
  if (g.mode !== "play" || p.rollCd > 0 || p.rollT > 0) return;
  p.rollT = PLAYER.rollDuration; p.rollDir = dir; p.rollCd = PLAYER.rollCooldown;
  sfx.roll();
}

function fireCannon(g, dt, input) {
  const p = g.player;
  p.fireCd -= dt;
  if (!input.firing || p.fireCd > 0) return;
  if (p.ammo <= 0) { message(g, "CANNON EMPTY — FLY A SUPPLY RING"); p.fireCd = 0.35; return; }
  p.fireCd = PLAYER.fireInterval;
  p.ammo--; g.shotsFired++;
  sfx.cannon();
  // Twin tracers converge on the crosshair; a hit is an enemy near that line.
  const spread = (g.rng() - 0.5) * 2.2;
  let best = null, bestScore = 1e9;
  for (const e of g.enemies) {
    const rel = relativeToPlayer(g, e.x, e.y, e.alt);
    if (rel.dist < 60 || rel.dist > 2600) continue;
    const aimErr = Math.hypot(rel.bearing + spread, rel.elev);
    const tolerance = 2.4 + 260 / rel.dist;
    if (aimErr < tolerance && aimErr < bestScore) { best = e; bestScore = aimErr; }
  }
  const reach = best ? dist2d(p.x, p.y, best.x, best.y) : 1700;
  for (const side of [-1, 1]) {
    g.tracers.push({
      x: p.x, y: p.y, alt: p.alt - 4, heading: p.heading + spread + side * 0.7,
      pitch: p.pitch * 14, speed: 950, life: reach / 950, friendly: true,
    });
  }
  if (best) {
    g.shotsHit++;
    best.hp--; best.flash = 0.12; sfx.enemyHit();
    explode(g, best.x, best.y, best.alt, false);
    if (best.hp <= 0) killEnemy(g, best);
  }
}

function killEnemy(g, e) {
  const spec = ENEMY_TYPES[e.type];
  g.enemies = g.enemies.filter((o) => o !== e);
  g.kills++; g.score += spec.score;
  explode(g, e.x, e.y, e.alt, e.type === "bomber");
  floater(g, e.x, e.y, e.alt + 40, `+${spec.score}`, "#ffd76a");
  sfx.explosion(); g.shake = Math.max(g.shake, 0.25);
}

function updateEnemies(g, dt) {
  const p = g.player;
  for (const e of g.enemies) {
    const spec = ENEMY_TYPES[e.type];
    e.flash = Math.max(0, e.flash - dt);
    e.wobble += dt * 1.7;
    // Steer toward a point behind the player, then weave; bombers lumber straight.
    const tailX = p.x - Math.sin(p.heading * DEG) * 420;
    const tailY = p.y - Math.cos(p.heading * DEG) * 420;
    const want = Math.atan2(tailX - e.x, tailY - e.y) / DEG;
    const turn = clamp(wrapDeg(want - e.heading), -spec.turn * dt, spec.turn * dt);
    e.heading = (e.heading + turn + 360) % 360;
    const d = dist2d(e.x, e.y, p.x, p.y);
    const chase = d > 1500 ? 1.18 : d < 320 ? 0.82 : 1;
    e.speed += (spec.speed * chase - e.speed) * dt;
    const v = e.speed * 0.514;
    e.x += Math.sin(e.heading * DEG) * v * dt;
    e.y += Math.cos(e.heading * DEG) * v * dt;
    const wantAlt = clamp(p.alt + Math.sin(e.wobble) * 90, 320, 2400);
    e.alt += clamp(wantAlt - e.alt, -60 * dt, 60 * dt);
    e.alt = Math.max(e.alt, terrainHeight(e.x, e.y) + 120);

    // Fire when roughly behind/aligned with the player; barrel roll shakes it off.
    e.fireCd -= dt;
    const aimAtPlayer = Math.abs(wrapDeg(Math.atan2(p.x - e.x, p.y - e.y) / DEG - e.heading));
    if (e.fireCd <= 0 && d < spec.fireRange && aimAtPlayer < 16) {
      e.fireCd = 0.55 + g.rng() * 0.9 - Math.min(0.3, g.wave * 0.04);
      g.tracers.push({
        x: e.x, y: e.y, alt: e.alt, heading: Math.atan2(p.x - e.x, p.y - e.y) / DEG,
        pitch: clamp((p.alt - e.alt) / Math.max(1, d), -0.4, 0.4) * 40,
        speed: 880, life: d / 880, friendly: false,
      });
      const hitChance = p.rollT > 0 ? 0.03 : 0.30 - Math.abs(p.roll) * 0.12;
      if (g.rng() < hitChance) hurtPlayer(g, spec.damage);
    }
    if (d < 55 && Math.abs(e.alt - p.alt) < 45) { // mid-air collision
      hurtPlayer(g, 18); e.hp -= 4; e.flash = 0.15;
      if (e.hp <= 0) killEnemy(g, e);
    }
  }
  // Tracers fly straight and fade.
  for (const t of g.tracers) {
    t.life -= dt;
    t.x += Math.sin(t.heading * DEG) * t.speed * dt;
    t.y += Math.cos(t.heading * DEG) * t.speed * dt;
    t.alt += Math.sin(t.pitch * DEG) * t.speed * dt;
  }
  g.tracers = g.tracers.filter((t) => t.life > 0);
}

function hurtPlayer(g, dmg) {
  const p = g.player;
  if (p.rollT > 0) dmg = Math.ceil(dmg * 0.25);
  p.health -= dmg; p.hurtFlash = 1; g.shake = Math.max(g.shake, 0.55);
  sfx.playerHurt();
  if (p.health <= 35 && p.health > 0) message(g, "⚠ HULL CRITICAL — FIND A SUPPLY RING");
}

function updateRings(g) {
  const p = g.player;
  for (const r of g.rings) {
    r.taken = Math.max(0, r.taken - 1 / 60);
    if (r.taken > 0) continue;
    if (dist2d(p.x, p.y, r.x, r.y) < r.r && Math.abs(p.alt - r.alt) < r.r * 0.95) {
      r.taken = 18; // seconds before the ring re-arms
      p.fuel = clamp(p.fuel + RING_REWARD.fuel, 0, PLAYER.maxFuel);
      p.health = clamp(p.health + RING_REWARD.health, 0, PLAYER.maxHealth);
      p.ammo = clamp(p.ammo + RING_REWARD.ammo, 0, PLAYER.maxAmmo);
      g.score += RING_REWARD.score;
      floater(g, r.x, r.y, r.alt + 90, `SUPPLY +${RING_REWARD.score}`, "#7dffb0");
      message(g, "SUPPLY RING — FUEL, HULL & AMMO RESTORED");
      sfx.ring();
    }
  }
}

function checkGround(g) {
  const p = g.player;
  const ground = terrainHeight(p.x, p.y);
  const overRunway = Math.abs(p.x) < 60 && Math.abs(p.y) < WORLD.runwayLength / 2;
  if (p.alt <= ground + 6) {
    if (overRunway && p.speed < 170 && Math.abs(p.pitch) < 0.35) {
      // A rough touch-and-go on the home strip: refuel, repair, climb away.
      p.alt = ground + 40; p.pitch = 0.45;
      p.fuel = PLAYER.maxFuel; p.health = clamp(p.health + 35, 0, PLAYER.maxHealth);
      p.ammo = PLAYER.maxAmmo; g.score += 100;
      message(g, "TOUCH-AND-GO ON RUNWAY 36 — SERVICED +100");
      sfx.ring();
    } else {
      p.health = 0; g.endReason = "You met the mountain. The valley keeps its own.";
    }
  }
}

function updateParticles(g, dt) {
  for (const pt of g.particles) {
    pt.life -= dt;
    pt.x += pt.vx * dt; pt.y += pt.vy * dt; pt.alt += pt.vz * dt;
    pt.vz -= 60 * dt;
  }
  g.particles = g.particles.filter((pt) => pt.life > 0);
  for (const f of g.floaters) { f.life -= dt; f.alt += 34 * dt; }
  g.floaters = g.floaters.filter((f) => f.life > 0);
}

// Menu backdrop: the plane cruises the valley on autopilot behind the title.
function driftMenu(g, dt) {
  const p = g.player;
  p.heading = (p.heading + Math.sin(g.time * 0.14) * 9 * dt + 360) % 360;
  p.roll = Math.sin(g.time * 0.14) * 0.35;
  p.pitch = Math.sin(g.time * 0.23) * 0.16;
  const v = p.speed * 0.514;
  p.x += Math.sin(p.heading * DEG) * v * dt;
  p.y += Math.cos(p.heading * DEG) * v * dt;
  if (Math.abs(p.x) > 3200 || Math.abs(p.y) > 3200) p.heading = (Math.atan2(-p.x, -p.y) / DEG + 360) % 360;
  p.alt += (820 - p.alt) * dt * 0.4;
}

// Bearing/elevation of a world point relative to the player's nose, for rendering & aim.
export function relativeToPlayer(g, x, y, alt) {
  const p = g.player;
  const dx = x - p.x, dy = y - p.y;
  const dist = Math.hypot(dx, dy);
  const bearing = wrapDeg(Math.atan2(dx, dy) / DEG - p.heading);
  const elev = Math.atan2(alt - p.alt, Math.max(1, dist)) / DEG;
  return { dist, bearing, elev };
}
