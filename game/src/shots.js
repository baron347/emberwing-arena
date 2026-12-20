// Emberwing Arena — deterministic screenshot scenes (?shot=cover|dogfight|ring|wave).
// Each scene is the real game state posed mid-action, rendered by the normal renderer.
import { banner, message } from "./world.js";

function enemy(type, x, y, alt, heading, hp) {
  return { type, x, y, alt, heading, hp, maxHp: hp, speed: 210, fireCd: 9, wobble: x * 0.01, flash: 0 };
}

function tracer(g, x, y, alt, heading, friendly) {
  g.tracers.push({ x, y, alt, heading, pitch: 2, speed: 900, life: 9, friendly });
}

function burst(g, x, y, alt) {
  for (let i = 0; i < 34; i++) {
    const a = i * 2.39996, v = 60 + (i % 7) * 34;
    g.particles.push({
      x: x + Math.cos(a) * (i % 5) * 9, y: y + Math.sin(a) * (i % 5) * 9,
      alt: alt + (i % 6) * 11 - 24,
      vx: Math.cos(a) * v, vy: Math.sin(a) * v, vz: 30,
      life: 1.4, maxLife: 1.6, size: 3 + (i % 5) * 1.6,
      color: ["#ffd76a", "#ff9a3c", "#ff5a3c", "#9aa2ad"][i % 4],
    });
  }
}

export function applyShot(g, name) {
  const p = g.player;
  g.mode = "play";
  g.time = 12.4;
  if (name === "cover") {
    Object.assign(p, { x: -120, y: -1500, alt: 430, heading: 4, speed: 248, pitch: -0.04, roll: -0.22, health: 92, fuel: 84, ammo: 196 });
    g.rings[0] = { x: 60, y: 250, alt: 470, r: 130, taken: 0 };
    g.wave = 2; g.score = 2450; g.kills = 5;
    g.enemies = [
      enemy("scout", 230, -520, 500, 185, 3),
      enemy("ace", -560, -80, 580, 168, 6),
      enemy("scout", 720, 420, 460, 205, 2),
      enemy("bomber", -180, 1150, 660, 178, 14),
    ];
    tracer(g, 60, -950, 445, 5, true); tracer(g, -40, -760, 440, 3, true);
    tracer(g, 215, -620, 492, 184, false);
    banner(g, "WAVE 2 — HOSTILES OVER THE STRIP");
    message(g, "Supply ring ahead — thread it for fuel, hull & ammo");
  } else if (name === "dogfight") {
    Object.assign(p, { x: 420, y: 300, alt: 660, heading: 338, speed: 286, pitch: 0.08, roll: 0.55, health: 64, fuel: 57, ammo: 121 });
    g.wave = 3; g.score = 6120; g.kills = 11;
    g.enemies = [
      enemy("ace", 90, 1080, 720, 160, 4),
      enemy("scout", -260, 900, 620, 150, 1),
      enemy("scout", 820, 1250, 760, 196, 3),
      enemy("ace", -820, 1500, 840, 172, 6),
      enemy("bomber", 200, 2050, 900, 181, 11),
    ];
    burst(g, -260, 900, 630);
    g.floaters.push({ x: -260, y: 900, alt: 730, text: "+350", color: "#ffd76a", life: 1.5 });
    tracer(g, 380, 700, 685, 340, true); tracer(g, 300, 900, 705, 337, true);
    tracer(g, 120, 980, 712, 158, false); tracer(g, -220, 830, 625, 152, false);
    banner(g, "WAVE 3 — ACES INBOUND");
    message(g, "Barrel roll [Q/E] to shake their fire");
  } else if (name === "ring") {
    Object.assign(p, { x: -1050, y: -1750, alt: 420, heading: 28, speed: 232, pitch: -0.02, roll: 0.3, health: 38, fuel: 24, ammo: 44 });
    g.rings[4] = { x: -520, y: -620, alt: 450, r: 130, taken: 0 };
    g.wave = 4; g.score = 9840; g.kills = 17;
    g.enemies = [
      enemy("scout", 120, -150, 540, 210, 3),
      enemy("ace", -260, 500, 640, 188, 5),
      enemy("bomber", 700, 1050, 760, 196, 14),
    ];
    tracer(g, 90, -240, 528, 208, false);
    banner(g, "HULL CRITICAL — TAKE THE RING");
    message(g, "Supply ring ahead — fuel, hull & ammo inside");
  } else if (name === "wave") {
    Object.assign(p, { x: 150, y: -1850, alt: 760, heading: 356, speed: 398, pitch: 0.04, roll: -0.4, health: 81, fuel: 46, ammo: 168 });
    g.rings[0] = { x: 80, y: 500, alt: 820, r: 130, taken: 0 };
    g.wave = 5; g.score = 15750; g.kills = 26;
    g.enemies = [
      enemy("bomber", -60, -350, 840, 182, 14),
      enemy("ace", -680, -80, 900, 164, 6),
      enemy("ace", 620, 60, 820, 198, 6),
      enemy("scout", -1180, 520, 760, 171, 3),
      enemy("scout", 1120, 680, 940, 190, 3),
      enemy("scout", 40, 1150, 980, 179, 2),
      enemy("ace", -420, 1600, 1040, 186, 6),
    ];
    burst(g, 620, 60, 830);
    tracer(g, 130, -1150, 775, 357, true); tracer(g, 60, -800, 790, 354, true);
    tracer(g, -80, -470, 832, 181, false); tracer(g, 580, -30, 818, 197, false);
    banner(g, "WAVE 5 — THE BOMBER ESCORT");
    message(g, "Boost burning — break the escort, drop the bomber");
  }
  return g;
}
