// Emberwing Arena — canvas renderer: sunset valley, chase-view plane, lit HUD.
import { WORLD, PLAYER, ENEMY_TYPES, KEYS_HELP } from "./config.js";
import { DEG, clamp, wrapDeg, relativeToPlayer, terrainHeight } from "./world.js";

const INK = "#eaf6ff";
const AMBER = "#ffd76a";
const CYAN = "#59e3ff";

function project(g, view, x, y, alt) {
  const rel = relativeToPlayer(g, x, y, alt);
  if (Math.abs(rel.bearing) > 78) return null;
  const sx = view.cx + Math.tan(rel.bearing * DEG) * view.focal;
  const sy = view.horizon - Math.tan((rel.elev - g.player.pitch * 13) * DEG) * view.focal;
  return { x: sx, y: sy, dist: rel.dist, bearing: rel.bearing, elev: rel.elev };
}

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = "rgba(6,18,32,0.62)";
  ctx.strokeStyle = "rgba(89,227,255,0.55)";
  ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 10); ctx.fill(); ctx.stroke();
}

function bar(ctx, x, y, w, ratio, color, label, value) {
  ctx.fillStyle = "rgba(255,255,255,0.16)";
  ctx.fillRect(x, y, w, 11);
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w * clamp(ratio, 0, 1), 11);
  ctx.fillStyle = INK; ctx.font = "bold 12px system-ui, sans-serif"; ctx.textAlign = "left";
  ctx.fillText(label, x, y - 4);
  ctx.textAlign = "right"; ctx.fillText(value, x + w, y - 4); ctx.textAlign = "left";
}

export function render(ctx, g, view) {
  const { w, h } = view;
  view.cx = w / 2;
  view.focal = w * 0.92;
  view.horizon = h * 0.455 + g.player.pitch * h * 0.16;
  ctx.clearRect(0, 0, w, h);

  // The world rolls around the pilot; the HUD stays level.
  ctx.save();
  ctx.translate(view.cx, h * 0.52);
  ctx.rotate(-g.player.roll * 0.30 - barrelAngle(g));
  ctx.translate(-view.cx, -h * 0.52);
  drawSky(ctx, g, view);
  drawMountains(ctx, g, view);
  drawGround(ctx, g, view);
  drawRunway(ctx, g, view);
  drawRings(ctx, g, view);
  drawClouds(ctx, g, view);
  drawTracers(ctx, g, view);
  drawEnemies(ctx, g, view);
  drawParticles(ctx, g, view);
  ctx.restore();

  drawPlayerPlane(ctx, g, view);
  if (g.player.hurtFlash > 0) {
    const grad = ctx.createRadialGradient(view.cx, h / 2, h * 0.32, view.cx, h / 2, h * 0.78);
    grad.addColorStop(0, "rgba(255,40,20,0)");
    grad.addColorStop(1, `rgba(255,40,20,${0.42 * g.player.hurtFlash})`);
    ctx.fillStyle = grad; ctx.fillRect(0, 0, w, h);
  }
  drawHud(ctx, g, view);
  if (g.mode === "menu") drawMenu(ctx, g, view);
  if (g.mode === "pause") drawOverlay(ctx, view, "PAUSED", "P to resume · R to restart the sortie");
  if (g.mode === "over") drawEnd(ctx, g, view, "SORTIE LOST");
  if (g.mode === "win") drawEnd(ctx, g, view, "ARENA CHAMPION");
}

function barrelAngle(g) {
  const p = g.player;
  if (p.rollT <= 0) return 0;
  const t = 1 - p.rollT / PLAYER.rollDuration;
  return p.rollDir * t * Math.PI * 2;
}

function drawSky(ctx, g, view) {
  const { w, h } = view;
  const grad = ctx.createLinearGradient(0, -h * 0.3, 0, view.horizon + 4);
  grad.addColorStop(0, "#1d2f63");
  grad.addColorStop(0.45, "#4a5fa8");
  grad.addColorStop(0.78, "#e88a52");
  grad.addColorStop(1, "#ffc978");
  ctx.fillStyle = grad;
  ctx.fillRect(-w * 0.4, -h * 0.4, w * 1.8, view.horizon + h * 0.4);
  // Stars fading in overhead.
  ctx.fillStyle = "rgba(255,255,255,0.75)";
  for (let i = 0; i < 70; i++) {
    const sx = ((i * 173.3 - g.player.heading * 2.2) % (w * 1.4) + w * 1.4) % (w * 1.4) - w * 0.2;
    const sy = (i * 97.7) % (h * 0.30);
    ctx.globalAlpha = 0.25 + (i % 5) * 0.13;
    ctx.fillRect(sx, sy, 2, 2);
  }
  ctx.globalAlpha = 1;
  // Low sun toward the west-northwest.
  const sunBearing = wrapDeg(305 - g.player.heading);
  if (Math.abs(sunBearing) < 80) {
    const sx = view.cx + Math.tan(sunBearing * DEG) * view.focal;
    const sy = view.horizon - h * 0.10;
    const glow = ctx.createRadialGradient(sx, sy, 4, sx, sy, h * 0.42);
    glow.addColorStop(0, "rgba(255,236,180,0.95)");
    glow.addColorStop(0.18, "rgba(255,190,100,0.55)");
    glow.addColorStop(1, "rgba(255,150,70,0)");
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(sx, sy, h * 0.42, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#fff3cf";
    ctx.beginPath(); ctx.arc(sx, sy, h * 0.045, 0, Math.PI * 2); ctx.fill();
  }
}

function ridgeHeight(phase, x, seed) {
  return Math.pow(Math.abs(Math.sin(x * 0.004 + phase + seed)), 1.6) * 0.66
       + Math.pow(Math.abs(Math.sin(x * 0.013 + phase * 1.7 + seed * 2)), 2.2) * 0.34;
}

function drawMountains(ctx, g, view) {
  const { w, h } = view;
  const layers = [
    { par: 0.55, amp: h * 0.20, color: "#5a6396", snow: "rgba(240,246,255,0.85)", seed: 1.3 },
    { par: 0.85, amp: h * 0.27, color: "#3d4a78", snow: "rgba(235,242,255,0.9)", seed: 4.1 },
    { par: 1.25, amp: h * 0.34, color: "#27355c", snow: "rgba(230,240,255,0.95)", seed: 8.7 },
  ];
  for (const layer of layers) {
    const phase = g.player.heading * DEG * layer.par * 3.2;
    ctx.fillStyle = layer.color;
    ctx.beginPath();
    ctx.moveTo(-w * 0.4, view.horizon + 6);
    const peaks = [];
    for (let x = -w * 0.4; x <= w * 1.4; x += 14) {
      const y = view.horizon - ridgeHeight(phase, x, layer.seed) * layer.amp + h * 0.015;
      peaks.push([x, y]);
      ctx.lineTo(x, y);
    }
    ctx.lineTo(w * 1.4, view.horizon + 6);
    ctx.closePath(); ctx.fill();
    // Snow caps on the tallest crests.
    ctx.fillStyle = layer.snow;
    for (let i = 2; i < peaks.length - 2; i++) {
      const [x, y] = peaks[i];
      if (y < peaks[i - 1][1] && y < peaks[i + 1][1] && y < view.horizon - layer.amp * 0.62) {
        ctx.beginPath();
        ctx.moveTo(x - 17, y + 15); ctx.lineTo(x, y); ctx.lineTo(x + 17, y + 15);
        ctx.lineTo(x + 6, y + 10); ctx.lineTo(x, y + 16); ctx.lineTo(x - 7, y + 9);
        ctx.closePath(); ctx.fill();
      }
    }
  }
}

function drawGround(ctx, g, view) {
  const { w, h } = view;
  const grad = ctx.createLinearGradient(0, view.horizon, 0, h * 1.25);
  grad.addColorStop(0, "#7d8f57");
  grad.addColorStop(0.25, "#5d7a44");
  grad.addColorStop(0.65, "#3f6338");
  grad.addColorStop(1, "#2c4f31");
  ctx.fillStyle = grad;
  ctx.fillRect(-w * 0.4, view.horizon, w * 1.8, h * 0.9);
  // Patchwork fields: perspective bands rushing under the plane.
  const speedBand = (g.player.y * 0.9 + g.player.x * 0.35) % 90;
  for (let i = 0; i < 15; i++) {
    const t = (i + (speedBand / 90)) / 15;
    const y = view.horizon + Math.pow(t, 2.1) * h * 0.72;
    ctx.fillStyle = i % 2 ? "rgba(214,178,92,0.11)" : "rgba(38,84,44,0.16)";
    const nextY = view.horizon + Math.pow((i + 1 + speedBand / 90) / 15, 2.1) * h * 0.72;
    ctx.fillRect(-w * 0.4, y, w * 1.8, Math.max(1, nextY - y));
  }
  // Converging field lines, swung by heading.
  ctx.strokeStyle = "rgba(20,44,26,0.35)"; ctx.lineWidth = 2;
  const swing = Math.sin(g.player.heading * DEG) * w * 0.5;
  for (let i = -7; i <= 7; i++) {
    ctx.beginPath();
    ctx.moveTo(view.cx + i * w * 0.045 + swing * 0.12, view.horizon + 2);
    ctx.lineTo(view.cx + i * w * 0.24 + swing, h * 1.2);
    ctx.stroke();
  }
  // The valley river, catching the sunset.
  ctx.strokeStyle = "rgba(120,205,240,0.75)";
  ctx.lineWidth = Math.max(3, h * 0.012);
  ctx.beginPath();
  const riverSwing = Math.sin(g.player.heading * DEG + 0.6) * w * 0.34;
  ctx.moveTo(view.cx - w * 0.16 + riverSwing * 0.2, view.horizon + 3);
  ctx.bezierCurveTo(view.cx - w * 0.30 + riverSwing * 0.5, h * 0.62,
                    view.cx + w * 0.05 + riverSwing * 0.8, h * 0.80,
                    view.cx - w * 0.22 + riverSwing, h * 1.18);
  ctx.stroke();
  // Scattered pine dots on the slopes.
  ctx.fillStyle = "rgba(18,52,30,0.8)";
  for (let i = 0; i < 90; i++) {
    const tx = ((i * 211.7 - g.player.heading * 6 - g.player.x * 0.4) % (w * 1.5) + w * 1.5) % (w * 1.5) - w * 0.25;
    const ty = view.horizon + 12 + ((i * 67.3 + g.player.y * 0.55) % (h * 0.5) + h * 0.5) % (h * 0.5);
    const s = 2 + (ty - view.horizon) / h * 9;
    ctx.beginPath();
    ctx.moveTo(tx, ty - s); ctx.lineTo(tx - s * 0.45, ty); ctx.lineTo(tx + s * 0.45, ty);
    ctx.closePath(); ctx.fill();
  }
}

function drawRunway(ctx, g, view) {
  const half = WORLD.runwayLength / 2;
  const corners = [[-46, -half], [46, -half], [46, half], [-46, half]]
    .map(([x, y]) => project(g, view, x, y, 4));
  if (corners.some((c) => !c)) return;
  const [a, b, c, d] = corners;
  ctx.fillStyle = "#39404d";
  ctx.beginPath();
  ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.lineTo(c.x, c.y); ctx.lineTo(d.x, d.y);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = "#f4f7fa"; ctx.lineWidth = 2; ctx.stroke();
  // Centreline dashes + threshold bars, projected along the strip.
  ctx.strokeStyle = "#ffd76a"; ctx.lineWidth = Math.max(1.5, view.h * 0.004);
  for (let y = -half + 90; y < half - 60; y += 150) {
    const p1 = project(g, view, 0, y, 5), p2 = project(g, view, 0, y + 75, 5);
    if (p1 && p2) { ctx.beginPath(); ctx.moveTo(p1.x, p1.y); ctx.lineTo(p2.x, p2.y); ctx.stroke(); }
  }
  ctx.fillStyle = "#f4f7fa";
  for (const endY of [-half + 45, half - 45]) {
    for (let i = -3; i <= 3; i++) {
      if (i === 0) continue;
      const p = project(g, view, i * 11, endY, 5);
      if (p) { const s = clamp(view.focal * 7 / p.dist, 1, 16); ctx.fillRect(p.x - s / 3, p.y - s / 2, s * 0.66, s); }
    }
  }
  // Edge lights glowing amber, green threshold at the near end.
  for (let y = -half; y <= half; y += 140) {
    for (const x of [-52, 52]) {
      const p = project(g, view, x, y, 8);
      if (!p) continue;
      const s = clamp(view.focal * 4.5 / p.dist, 1.2, 9);
      ctx.fillStyle = "rgba(255,190,80,0.35)";
      ctx.beginPath(); ctx.arc(p.x, p.y, s * 2.1, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#ffcf7a";
      ctx.beginPath(); ctx.arc(p.x, p.y, s, 0, Math.PI * 2); ctx.fill();
    }
  }
  const label = project(g, view, 0, 0, 30);
  if (label && label.dist < 4200) {
    ctx.fillStyle = "rgba(234,246,255,0.92)";
    ctx.font = `bold ${clamp(view.h * 0.02, 11, 17)}px system-ui, sans-serif`;
    ctx.textAlign = "center";
    ctx.fillText("RUNWAY 36 · HOME STRIP", label.x, label.y - 14);
  }
}

function drawRings(ctx, g, view) {
  for (const r of g.rings) {
    const p = project(g, view, r.x, r.y, r.alt);
    if (!p || p.dist > 6500) continue;
    const radius = clamp(r.r / Math.max(60, p.dist) * view.focal, 6, view.h * 0.40);
    const ready = r.taken <= 0;
    const pulse = 1 + Math.sin(g.time * 3.2) * 0.045;
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.scale(1, 0.92);
    ctx.strokeStyle = ready ? "rgba(80,255,170,0.30)" : "rgba(150,170,190,0.18)";
    ctx.lineWidth = radius * 0.20;
    ctx.beginPath(); ctx.arc(0, 0, radius * pulse, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = ready ? "#4dffab" : "#8fa5b8";
    ctx.lineWidth = Math.max(2.5, radius * 0.055);
    ctx.beginPath(); ctx.arc(0, 0, radius * pulse, 0, Math.PI * 2); ctx.stroke();
    // Orbiting chevrons point the way through.
    ctx.fillStyle = ready ? "#baffdc" : "#aebfd0";
    for (let i = 0; i < 4; i++) {
      const a = g.time * 1.4 + i * Math.PI / 2;
      const cxp = Math.cos(a) * radius * pulse, cyp = Math.sin(a) * radius * pulse;
      ctx.beginPath(); ctx.arc(cxp, cyp, Math.max(2, radius * 0.045), 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
    if (ready && p.dist < 3800) {
      ctx.fillStyle = "#baffdc";
      ctx.font = `bold ${clamp(view.h * 0.019, 11, 16)}px system-ui, sans-serif`;
      ctx.textAlign = "center";
      ctx.fillText(`SUPPLY RING ${Math.round(p.dist)}m`, p.x, p.y - radius - 10);
    }
  }
}

function drawClouds(ctx, g, view) {
  const sorted = [...g.clouds]
    .map((c) => ({ c, p: project(g, view, c.x, c.y, c.alt) }))
    .filter((o) => o.p && o.p.dist < 7000)
    .sort((a, b) => b.p.dist - a.p.dist);
  for (const { c, p } of sorted) {
    const s = clamp(view.focal * 130 * c.s / Math.max(180, p.dist), 14, view.w * 0.55);
    ctx.fillStyle = "rgba(255,225,205,0.34)";
    for (const [ox, oy, r] of [[0, 0, 0.5], [-0.42, 0.10, 0.36], [0.44, 0.08, 0.38], [0.1, -0.16, 0.34]]) {
      ctx.beginPath();
      ctx.ellipse(p.x + ox * s, p.y + oy * s, r * s, r * s * 0.42, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = "rgba(255,255,255,0.30)";
    ctx.beginPath();
    ctx.ellipse(p.x, p.y - s * 0.08, s * 0.38, s * 0.15, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawPlaneShape(ctx, s, body, wing, accent, canopy) {
  // Stylised fighter seen from front-chase: swept wings, twin tail, lit canopy.
  ctx.fillStyle = wing;
  ctx.beginPath(); // left wing
  ctx.moveTo(-s * 0.10, s * 0.02); ctx.lineTo(-s * 1.05, s * 0.42);
  ctx.lineTo(-s * 1.12, s * 0.58); ctx.lineTo(-s * 0.28, s * 0.34);
  ctx.closePath(); ctx.fill();
  ctx.beginPath(); // right wing
  ctx.moveTo(s * 0.10, s * 0.02); ctx.lineTo(s * 1.05, s * 0.42);
  ctx.lineTo(s * 1.12, s * 0.58); ctx.lineTo(s * 0.28, s * 0.34);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = accent; // wingtip lights
  ctx.beginPath(); ctx.arc(-s * 1.08, s * 0.52, s * 0.055, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(s * 1.08, s * 0.52, s * 0.055, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = wing; // tailplanes
  ctx.beginPath();
  ctx.moveTo(-s * 0.08, s * 0.52); ctx.lineTo(-s * 0.52, s * 0.78);
  ctx.lineTo(-s * 0.50, s * 0.90); ctx.lineTo(-s * 0.10, s * 0.72);
  ctx.closePath(); ctx.fill();
  ctx.beginPath();
  ctx.moveTo(s * 0.08, s * 0.52); ctx.lineTo(s * 0.52, s * 0.78);
  ctx.lineTo(s * 0.50, s * 0.90); ctx.lineTo(s * 0.10, s * 0.72);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = accent; // twin fins
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(side * s * 0.20, s * 0.55);
    ctx.lineTo(side * s * 0.34, s * 0.08);
    ctx.lineTo(side * s * 0.42, s * 0.10);
    ctx.lineTo(side * s * 0.30, s * 0.60);
    ctx.closePath(); ctx.fill();
  }
  const fus = ctx.createLinearGradient(0, -s * 0.55, 0, s * 0.85);
  fus.addColorStop(0, body); fus.addColorStop(1, wing);
  ctx.fillStyle = fus; // fuselage
  ctx.beginPath();
  ctx.moveTo(0, -s * 0.58);
  ctx.bezierCurveTo(s * 0.20, -s * 0.30, s * 0.24, s * 0.25, s * 0.17, s * 0.78);
  ctx.lineTo(-s * 0.17, s * 0.78);
  ctx.bezierCurveTo(-s * 0.24, s * 0.25, -s * 0.20, -s * 0.30, 0, -s * 0.58);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = canopy; // lit canopy with instrument glow
  ctx.beginPath();
  ctx.ellipse(0, -s * 0.16, s * 0.115, s * 0.27, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "rgba(140,255,220,0.95)";
  for (let i = 0; i < 3; i++) {
    ctx.beginPath(); ctx.arc((i - 1) * s * 0.055, -s * 0.02, s * 0.020, 0, Math.PI * 2); ctx.fill();
  }
  ctx.fillStyle = "rgba(255,255,255,0.35)";
  ctx.beginPath(); ctx.ellipse(-s * 0.04, -s * 0.28, s * 0.035, s * 0.12, -0.3, 0, Math.PI * 2); ctx.fill();
}

function drawEnemies(ctx, g, view) {
  const sorted = [...g.enemies]
    .map((e) => ({ e, p: project(g, view, e.x, e.y, e.alt) }))
    .filter((o) => o.p)
    .sort((a, b) => b.p.dist - a.p.dist);
  for (const { e, p } of sorted) {
    const spec = ENEMY_TYPES[e.type];
    const s = clamp(view.focal * 36 * spec.scale / Math.max(70, p.dist), 5, view.h * 0.34);
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(Math.sin(e.wobble) * 0.38);
    if (e.flash > 0) ctx.globalAlpha = 0.55;
    drawPlaneShape(ctx, s, e.flash > 0 ? "#ffffff" : spec.color, "#2b2f3a", AMBER, "#1c2b3a");
    ctx.restore();
    ctx.globalAlpha = 1;
    if (p.dist < 2400) {
      // Target bracket + hull bar + range readout.
      const r = s * 1.35 + 8;
      ctx.strokeStyle = "rgba(255,92,72,0.9)"; ctx.lineWidth = 2;
      for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
        ctx.beginPath();
        ctx.moveTo(p.x + sx * r, p.y + sy * r - sy * r * 0.45);
        ctx.lineTo(p.x + sx * r, p.y + sy * r);
        ctx.lineTo(p.x + sx * r - sx * r * 0.45, p.y + sy * r);
        ctx.stroke();
      }
      ctx.fillStyle = "rgba(0,0,0,0.45)"; ctx.fillRect(p.x - r, p.y - r - 14, r * 2, 6);
      ctx.fillStyle = e.hp / e.maxHp > 0.4 ? "#ff8a5c" : "#ff4040";
      ctx.fillRect(p.x - r, p.y - r - 14, r * 2 * clamp(e.hp / e.maxHp, 0, 1), 6);
      ctx.fillStyle = "#ffd9d2";
      ctx.font = `bold ${clamp(view.h * 0.018, 10, 15)}px system-ui, sans-serif`;
      ctx.textAlign = "center";
      ctx.fillText(`${e.type.toUpperCase()} ${Math.round(p.dist)}m`, p.x, p.y + r + 18);
    }
  }
}

function drawTracers(ctx, g, view) {
  for (const t of g.tracers) {
    const head = project(g, view, t.x, t.y, t.alt);
    const tailX = t.x - Math.sin(t.heading * DEG) * 85;
    const tailY = t.y - Math.cos(t.heading * DEG) * 85;
    const tail = project(g, view, tailX, tailY, t.alt - Math.sin(t.pitch * DEG) * 85);
    if (!head || !tail) continue;
    ctx.strokeStyle = t.friendly ? "rgba(255,224,120,0.95)" : "rgba(255,96,72,0.95)";
    ctx.lineWidth = clamp(view.focal * 1.6 / Math.max(90, head.dist), 1.2, 4.5);
    ctx.beginPath(); ctx.moveTo(tail.x, tail.y); ctx.lineTo(head.x, head.y); ctx.stroke();
    ctx.fillStyle = "#fff6da";
    ctx.beginPath(); ctx.arc(head.x, head.y, ctx.lineWidth * 0.9, 0, Math.PI * 2); ctx.fill();
  }
}

function drawParticles(ctx, g, view) {
  for (const pt of g.particles) {
    const p = project(g, view, pt.x, pt.y, pt.alt);
    if (!p) continue;
    const s = clamp(view.focal * pt.size / Math.max(80, p.dist), 1, 26);
    ctx.globalAlpha = clamp(pt.life / pt.maxLife, 0, 1);
    ctx.fillStyle = pt.color;
    ctx.beginPath(); ctx.arc(p.x, p.y, s, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
  for (const f of g.floaters) {
    const p = project(g, view, f.x, f.y, f.alt);
    if (!p) continue;
    ctx.globalAlpha = clamp(f.life, 0, 1);
    ctx.fillStyle = f.color;
    ctx.font = `900 ${clamp(view.h * 0.034, 16, 30)}px system-ui, sans-serif`;
    ctx.textAlign = "center";
    ctx.fillText(f.text, p.x, p.y);
  }
  ctx.globalAlpha = 1;
}

function drawPlayerPlane(ctx, g, view) {
  const { w, h } = view;
  const p = g.player;
  const s = h * 0.205;
  const cx = view.cx + p.roll * w * 0.035;
  const cy = h * 0.795 - p.pitch * h * 0.028;
  // Contrails streaming from the wingtips.
  ctx.strokeStyle = "rgba(255,255,255,0.4)";
  ctx.lineWidth = 3;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(cx + side * s * 1.08, cy + s * 0.52);
    ctx.quadraticCurveTo(cx + side * s * 1.25, cy + s * 1.25, cx + side * s * 0.95, cy + s * 2.0);
    ctx.stroke();
  }
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(p.roll * 0.42 + barrelAngle(g));
  // Engine glow, flaring on boost.
  const boost = p.speed > PLAYER.maxSpeed;
  const flame = ctx.createRadialGradient(0, s * 0.82, 2, 0, s * 0.82, s * (boost ? 0.85 : 0.5));
  flame.addColorStop(0, "rgba(255,240,190,0.95)");
  flame.addColorStop(0.4, boost ? "rgba(110,200,255,0.75)" : "rgba(255,150,70,0.65)");
  flame.addColorStop(1, "rgba(255,120,50,0)");
  ctx.fillStyle = flame;
  ctx.beginPath(); ctx.arc(0, s * 0.82, s * (boost ? 0.85 : 0.5), 0, Math.PI * 2); ctx.fill();
  drawPlaneShape(ctx, s, "#e8eef4", "#31506e", "#ff7a3c", "#123a4d");
  // Emberwing nose stripe + squadron roundel.
  ctx.fillStyle = "#ff7a3c";
  ctx.fillRect(-s * 0.045, -s * 0.56, s * 0.09, s * 0.30);
  ctx.fillStyle = AMBER;
  ctx.beginPath(); ctx.arc(0, s * 0.34, s * 0.075, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#31506e";
  ctx.beginPath(); ctx.arc(0, s * 0.34, s * 0.042, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

function compassLabel(deg) {
  const points = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"];
  return points[Math.round(((deg % 360) + 360) % 360 / 45) % 8];
}

function drawHud(ctx, g, view) {
  const { w, h } = view;
  const p = g.player;
  // Compass tape across the top.
  panel(ctx, w / 2 - 230, 14, 460, 46);
  ctx.fillStyle = INK; ctx.textAlign = "center";
  for (let d = -60; d <= 60; d += 15) {
    const heading = ((Math.round(p.heading / 15) * 15 + d) % 360 + 360) % 360;
    const x = w / 2 + (wrapDeg(heading - p.heading)) * 3.4;
    if (x < w / 2 - 218 || x > w / 2 + 218) continue;
    ctx.font = heading % 45 === 0 ? "900 17px system-ui, sans-serif" : "600 12px system-ui, sans-serif";
    ctx.fillStyle = heading % 45 === 0 ? AMBER : "rgba(234,246,255,0.75)";
    ctx.fillText(heading % 45 === 0 ? compassLabel(heading) : String(heading).padStart(3, "0"), x, 42);
    ctx.fillRect(x - 1, 46, 2, 8);
  }
  ctx.fillStyle = CYAN;
  ctx.beginPath();
  ctx.moveTo(w / 2 - 8, 62); ctx.lineTo(w / 2 + 8, 62); ctx.lineTo(w / 2, 72);
  ctx.closePath(); ctx.fill();
  ctx.font = "900 15px system-ui, sans-serif"; ctx.fillStyle = INK;
  ctx.fillText(`HDG ${String(Math.round(p.heading)).padStart(3, "0")}°`, w / 2, 92);

  // Altitude tape (left) and speed tape (right) — the lit instruments.
  tape(ctx, 18, h * 0.30, "ALT", `${Math.round(p.alt)} m`, p.alt, 55, "#59e3ff");
  tape(ctx, w - 118, h * 0.30, "SPD", `${Math.round(p.speed)} kt`, p.speed, 11, "#ffd76a");

  // Crosshair with lead pipper.
  ctx.strokeStyle = "rgba(120,255,205,0.95)"; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(view.cx, h * 0.47, 26, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(view.cx - 44, h * 0.47); ctx.lineTo(view.cx - 30, h * 0.47);
  ctx.moveTo(view.cx + 30, h * 0.47); ctx.lineTo(view.cx + 44, h * 0.47);
  ctx.moveTo(view.cx, h * 0.47 - 44); ctx.lineTo(view.cx, h * 0.47 - 30);
  ctx.moveTo(view.cx, h * 0.47 + 30); ctx.lineTo(view.cx, h * 0.47 + 44);
  ctx.stroke();
  ctx.fillStyle = "#baffdc";
  ctx.beginPath(); ctx.arc(view.cx, h * 0.47, 2.6, 0, Math.PI * 2); ctx.fill();

  // Score / wave block, top right.
  panel(ctx, w - 238, 14, 220, 92);
  ctx.textAlign = "right"; ctx.fillStyle = INK;
  ctx.font = "900 26px system-ui, sans-serif";
  ctx.fillText(`${g.score.toLocaleString("en-US")}`, w - 36, 50);
  ctx.font = "bold 14px system-ui, sans-serif"; ctx.fillStyle = AMBER;
  ctx.fillText(`SCORE · WAVE ${Math.max(1, g.wave)}/${WORLD.winWave}`, w - 36, 74);
  ctx.fillStyle = "rgba(234,246,255,0.85)";
  ctx.fillText(`HOSTILES ${g.enemies.length} · KILLS ${g.kills}`, w - 36, 94);
  ctx.textAlign = "left";

  // Hull / fuel / ammo, bottom left.
  panel(ctx, 18, h - 148, 252, 130);
  bar(ctx, 36, h - 104, 216, p.health / PLAYER.maxHealth, p.health > 35 ? "#4dffab" : "#ff5040", "HULL", `${Math.ceil(p.health)}%`);
  bar(ctx, 36, h - 72, 216, p.fuel / PLAYER.maxFuel, "#ffb84d", "FUEL", `${Math.ceil(p.fuel)}%`);
  bar(ctx, 36, h - 40, 216, p.ammo / PLAYER.maxAmmo, "#59e3ff", "CANNON", `${p.ammo} rds`);
  if (p.rollCd <= 0 && g.mode === "play") {
    ctx.fillStyle = "#baffdc"; ctx.font = "bold 12px system-ui, sans-serif";
    ctx.fillText("BARREL ROLL READY [Q/E]", 36, h - 124);
  }

  drawRadar(ctx, g, view);

  if (g.bannerT > 0 && g.mode === "play") {
    ctx.globalAlpha = clamp(g.bannerT, 0, 1);
    ctx.fillStyle = AMBER; ctx.textAlign = "center";
    ctx.font = `900 ${clamp(h * 0.045, 24, 42)}px system-ui, sans-serif`;
    ctx.shadowColor = "rgba(0,0,0,0.55)"; ctx.shadowBlur = 10;
    ctx.fillText(g.banner, view.cx, h * 0.20);
    ctx.shadowBlur = 0; ctx.globalAlpha = 1;
  }
  if (g.messageT > 0 && g.mode === "play") {
    ctx.fillStyle = INK; ctx.textAlign = "center";
    ctx.font = "bold 16px system-ui, sans-serif";
    ctx.fillText(g.message, view.cx, h * 0.885);
  }
  // Terrain warning when the valley floor gets close.
  const agl = p.alt - terrainHeight(p.x, p.y);
  if (g.mode === "play" && agl < 150) {
    ctx.fillStyle = Math.floor(g.time * 3) % 2 ? "#ff5040" : AMBER;
    ctx.font = "900 19px system-ui, sans-serif"; ctx.textAlign = "center";
    ctx.fillText(`⚠ TERRAIN ${Math.round(agl)} m`, view.cx, h * 0.30);
  }
}

function tape(ctx, x, y, label, value, current, step, color) {
  panel(ctx, x, y, 100, 190);
  ctx.fillStyle = color; ctx.textAlign = "center";
  ctx.font = "900 15px system-ui, sans-serif";
  ctx.fillText(label, x + 50, y + 24);
  ctx.font = "900 19px system-ui, sans-serif"; ctx.fillStyle = INK;
  ctx.fillText(value, x + 50, y + 50);
  ctx.font = "600 12px system-ui, sans-serif";
  for (let i = -3; i <= 3; i++) {
    const v = Math.round((current + i * step) / step) * step;
    const ty = y + 118 - (v - current) / step * 24;
    if (ty < y + 62 || ty > y + 178) continue;
    ctx.fillStyle = i === 0 ? color : "rgba(234,246,255,0.6)";
    ctx.fillText(String(v), x + 50, ty + 4);
    ctx.fillRect(x + 12, ty, 12, 2); ctx.fillRect(x + 76, ty, 12, 2);
  }
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x + 2, y + 118); ctx.lineTo(x + 14, y + 110); ctx.lineTo(x + 14, y + 126);
  ctx.closePath(); ctx.fill();
  ctx.textAlign = "left";
}

function drawRadar(ctx, g, view) {
  const { w, h } = view;
  const cx = w - 108, cy = h - 108, r = 82;
  ctx.fillStyle = "rgba(6,24,20,0.66)";
  ctx.strokeStyle = "rgba(80,255,170,0.6)"; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.strokeStyle = "rgba(80,255,170,0.25)";
  for (const rr of [r * 0.45, r * 0.75]) {
    ctx.beginPath(); ctx.arc(cx, cy, rr, 0, Math.PI * 2); ctx.stroke();
  }
  const sweep = g.time * 1.6;
  ctx.strokeStyle = "rgba(80,255,170,0.8)";
  ctx.beginPath(); ctx.moveTo(cx, cy);
  ctx.lineTo(cx + Math.sin(sweep) * r, cy - Math.cos(sweep) * r); ctx.stroke();
  const plot = (x, y, color, size) => {
    const dx = (x - g.player.x) / 5200, dy = (y - g.player.y) / 5200;
    const rot = -g.player.heading * DEG;
    const rx = dx * Math.cos(rot) - dy * Math.sin(rot);
    const ry = dx * Math.sin(rot) + dy * Math.cos(rot);
    const px = cx + clamp(rx, -1, 1) * r * 0.92;
    const py = cy - clamp(ry, -1, 1) * r * 0.92;
    ctx.fillStyle = color;
    ctx.beginPath(); ctx.arc(px, py, size, 0, Math.PI * 2); ctx.fill();
  };
  plot(0, 0, "#ffd76a", 4);                       // home strip
  for (const ring of g.rings) if (ring.taken <= 0) plot(ring.x, ring.y, "#4dffab", 3.5);
  for (const e of g.enemies) plot(e.x, e.y, "#ff5040", e.type === "bomber" ? 5 : 3.5);
  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.moveTo(cx, cy - 8); ctx.lineTo(cx - 5, cy + 6); ctx.lineTo(cx + 5, cy + 6);
  ctx.closePath(); ctx.fill();
  ctx.font = "bold 11px system-ui, sans-serif"; ctx.textAlign = "center";
  ctx.fillStyle = "rgba(186,255,220,0.9)";
  ctx.fillText("RADAR", cx, cy + r + 15);
  ctx.textAlign = "left";
}

function drawMenu(ctx, g, view) {
  const { w, h } = view;
  ctx.fillStyle = "rgba(8,14,30,0.42)";
  ctx.fillRect(0, 0, w, h);
  ctx.textAlign = "center";
  ctx.shadowColor = "rgba(0,0,0,0.6)"; ctx.shadowBlur = 14;
  ctx.fillStyle = AMBER;
  ctx.font = `900 ${clamp(h * 0.085, 40, 78)}px system-ui, sans-serif`;
  ctx.fillText("EMBERWING ARENA", view.cx, h * 0.235);
  ctx.shadowBlur = 0;
  ctx.fillStyle = INK;
  ctx.font = `600 ${clamp(h * 0.026, 15, 22)}px system-ui, sans-serif`;
  ctx.fillText("Dogfight over Ember Valley — six waves, one home strip, no second chances.", view.cx, h * 0.285);
  ctx.fillText("Shoot the hostiles, thread the supply rings, barrel-roll out of their fire.", view.cx, h * 0.322);
  // Controls card.
  const cardW = Math.min(560, w * 0.86), cardX = view.cx - cardW / 2, cardY = h * 0.365;
  panel(ctx, cardX, cardY, cardW, KEYS_HELP.length * 24 + 58);
  ctx.font = "bold 15px system-ui, sans-serif";
  KEYS_HELP.forEach(([key, what], i) => {
    const y = cardY + 36 + i * 24;
    ctx.textAlign = "right"; ctx.fillStyle = CYAN;
    ctx.fillText(key, view.cx - 14, y);
    ctx.textAlign = "left"; ctx.fillStyle = INK;
    ctx.fillText(what, view.cx + 14, y);
  });
  const pulse = 0.72 + Math.sin(g.time * 4) * 0.28;
  ctx.globalAlpha = pulse;
  ctx.textAlign = "center"; ctx.fillStyle = "#baffdc";
  ctx.font = `900 ${clamp(h * 0.034, 19, 30)}px system-ui, sans-serif`;
  ctx.fillText("PRESS ENTER OR CLICK TO FLY", view.cx, cardY + KEYS_HELP.length * 24 + 96);
  ctx.globalAlpha = 1;
  ctx.textAlign = "left";
}

function drawOverlay(ctx, view, title, sub) {
  ctx.fillStyle = "rgba(8,14,30,0.55)";
  ctx.fillRect(0, 0, view.w, view.h);
  ctx.textAlign = "center"; ctx.fillStyle = AMBER;
  ctx.font = `900 ${clamp(view.h * 0.07, 36, 64)}px system-ui, sans-serif`;
  ctx.fillText(title, view.cx, view.h * 0.44);
  ctx.fillStyle = INK; ctx.font = "600 19px system-ui, sans-serif";
  ctx.fillText(sub, view.cx, view.h * 0.51);
  ctx.textAlign = "left";
}

function drawEnd(ctx, g, view, title) {
  const { h } = view;
  ctx.fillStyle = "rgba(8,14,30,0.52)";
  ctx.fillRect(0, 0, view.w, h);
  ctx.textAlign = "center";
  ctx.fillStyle = title.includes("CHAMPION") ? "#4dffab" : "#ff7a5c";
  ctx.font = `900 ${clamp(h * 0.072, 38, 68)}px system-ui, sans-serif`;
  ctx.fillText(title, view.cx, h * 0.34);
  ctx.fillStyle = INK; ctx.font = "600 20px system-ui, sans-serif";
  ctx.fillText(g.endReason, view.cx, h * 0.395);
  const accuracy = g.shotsFired ? Math.round(g.shotsHit / g.shotsFired * 100) : 0;
  const lines = [
    `FINAL SCORE   ${g.score.toLocaleString("en-US")}`,
    `WAVE REACHED   ${g.wave} / ${WORLD.winWave}      KILLS   ${g.kills}`,
    `CANNON ACCURACY   ${accuracy}%  (${g.shotsHit}/${g.shotsFired})`,
  ];
  ctx.font = "bold 21px system-ui, sans-serif"; ctx.fillStyle = AMBER;
  lines.forEach((line, i) => ctx.fillText(line, view.cx, h * (0.48 + i * 0.055)));
  ctx.fillStyle = "#baffdc";
  ctx.font = "900 24px system-ui, sans-serif";
  ctx.fillText("PRESS ENTER TO FLY AGAIN", view.cx, h * 0.70);
  ctx.textAlign = "left";
}
