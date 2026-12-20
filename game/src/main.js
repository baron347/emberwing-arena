// Emberwing Arena — entry point: canvas, game loop, mode transitions.
import { newGame, startSortie, updateGame, tryBarrelRoll } from "./world.js";
import { render } from "./render.js";
import { input, attachInput, consumePressed, clearPressed } from "./input.js";
import { initAudio, toggleMute, setEngine, sfx } from "./audio.js";
import { applyShot } from "./shots.js";

const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
const status = document.getElementById("status");
const view = { w: 1280, h: 720, cx: 640, focal: 1100, horizon: 330 };

function resize() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  view.w = window.innerWidth; view.h = window.innerHeight;
  canvas.width = Math.round(view.w * dpr);
  canvas.height = Math.round(view.h * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
window.addEventListener("resize", resize);
resize();

const params = new URLSearchParams(location.search);
const shot = params.get("shot");
const g = newGame(7);
if (shot) applyShot(g, shot);

let audioReady = false;
attachInput(canvas, () => { if (!audioReady) { audioReady = true; initAudio(); } });

function announce(text) { if (status) status.textContent = text; }

function handleKeys() {
  if (consumePressed("KeyM")) { announce(toggleMute() ? "Sound muted" : "Sound on"); }
  if (g.mode === "menu" && (consumePressed("Enter") || consumePressed("Space") || consumePressed("Mouse0"))) {
    initAudio(); sfx.click(); startSortie(g);
    announce("Sortie started. Wave 1: clear the valley.");
    return;
  }
  if ((g.mode === "over" || g.mode === "win") && (consumePressed("Enter") || consumePressed("KeyR"))) {
    startSortie(g); announce("New sortie started.");
    return;
  }
  if (consumePressed("KeyP") || consumePressed("Escape")) {
    if (g.mode === "play") { g.mode = "pause"; announce("Paused"); }
    else if (g.mode === "pause") { g.mode = "play"; announce("Resumed"); }
  }
  if (consumePressed("KeyR") && (g.mode === "play" || g.mode === "pause")) {
    startSortie(g); announce("Sortie restarted.");
  }
  if (consumePressed("KeyQ")) tryBarrelRoll(g, -1);
  if (consumePressed("KeyE")) tryBarrelRoll(g, 1);
  clearPressed();
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  handleKeys();
  if (!shot) updateGame(g, dt, input);
  else { g.time += dt * 0.25; } // screenshot scenes breathe, but hold their pose
  const shakeX = g.shake ? (Math.random() - 0.5) * g.shake * 14 : 0;
  const shakeY = g.shake ? (Math.random() - 0.5) * g.shake * 10 : 0;
  ctx.save();
  ctx.translate(shakeX, shakeY);
  render(ctx, g, view);
  ctx.restore();
  setEngine(g.player.speed / 430, g.mode === "play");
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
announce("Emberwing Arena. Press Enter to fly.");
