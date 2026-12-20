// Emberwing Arena — keyboard + mouse input, normalised to flight controls.
export const input = {
  roll: 0,        // -1 left .. 1 right (keys)
  pitch: 0,       // -1 dive .. 1 climb (keys)
  mouseRoll: 0,   // -1 .. 1 from pointer position
  mousePitch: 0,
  mouseActive: false,
  firing: false,
  boost: false,
  brake: false,
  pressed: new Set(), // one-shot keys consumed by the game loop
};

const held = new Set();

function recompute() {
  input.roll = (held.has("KeyD") || held.has("ArrowRight") ? 1 : 0)
             - (held.has("KeyA") || held.has("ArrowLeft") ? 1 : 0);
  input.pitch = (held.has("KeyW") || held.has("ArrowUp") ? 1 : 0)
              - (held.has("KeyS") || held.has("ArrowDown") ? 1 : 0);
  input.firing = held.has("Space") || held.has("Mouse0");
  input.boost = held.has("ShiftLeft") || held.has("ShiftRight");
  input.brake = held.has("ControlLeft") || held.has("ControlRight") || held.has("KeyC");
}

export function attachInput(canvas, onFirstGesture) {
  window.addEventListener("keydown", (e) => {
    if (["Space", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(e.code)) e.preventDefault();
    if (!e.repeat) input.pressed.add(e.code);
    held.add(e.code); recompute(); onFirstGesture();
  });
  window.addEventListener("keyup", (e) => { held.delete(e.code); recompute(); });
  window.addEventListener("blur", () => { held.clear(); recompute(); });
  canvas.addEventListener("pointermove", (e) => {
    const r = canvas.getBoundingClientRect();
    input.mouseRoll = Math.max(-1, Math.min(1, ((e.clientX - r.left) / r.width - 0.5) * 2.4));
    input.mousePitch = Math.max(-1, Math.min(1, (0.5 - (e.clientY - r.top) / r.height) * 2.4));
    input.mouseActive = true;
  });
  canvas.addEventListener("pointerdown", (e) => {
    if (e.button === 0) { held.add("Mouse0"); input.pressed.add("Mouse0"); recompute(); }
    onFirstGesture();
  });
  window.addEventListener("pointerup", () => { held.delete("Mouse0"); recompute(); });
  canvas.addEventListener("contextmenu", (e) => e.preventDefault());
}

export function consumePressed(code) {
  if (input.pressed.has(code)) { input.pressed.delete(code); return true; }
  return false;
}
export function clearPressed() { input.pressed.clear(); }
