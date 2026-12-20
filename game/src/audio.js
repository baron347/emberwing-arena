// Emberwing Arena — all sound is synthesised live with WebAudio; no audio files.
let ctx = null;
let master = null;
let engineNodes = null;
let muted = false;

export function initAudio() {
  if (ctx) { if (ctx.state === "suspended") ctx.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = muted ? 0 : 0.5;
  master.connect(ctx.destination);
}

export function toggleMute() {
  muted = !muted;
  if (master) master.gain.value = muted ? 0 : 0.5;
  return muted;
}

function tone(freqA, freqB, dur, type, vol) {
  if (!ctx) return;
  const t = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freqA, t);
  osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqB), t + dur);
  gain.gain.setValueAtTime(vol, t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
  osc.connect(gain).connect(master);
  osc.start(t); osc.stop(t + dur + 0.02);
}

function noiseBurst(dur, vol, lowpass) {
  if (!ctx) return;
  const t = ctx.currentTime;
  const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource(); src.buffer = buffer;
  const filter = ctx.createBiquadFilter(); filter.type = "lowpass"; filter.frequency.value = lowpass;
  const gain = ctx.createGain(); gain.gain.value = vol;
  src.connect(filter).connect(gain).connect(master);
  src.start(t);
}

export const sfx = {
  cannon() { noiseBurst(0.07, 0.16, 2600); tone(190, 70, 0.06, "square", 0.05); },
  enemyHit() { tone(880, 1320, 0.08, "triangle", 0.10); },
  explosion() { noiseBurst(0.7, 0.5, 420); tone(120, 32, 0.65, "sine", 0.4); },
  playerHurt() { noiseBurst(0.18, 0.3, 900); tone(220, 110, 0.18, "sawtooth", 0.12); },
  ring() { tone(660, 660, 0.12, "sine", 0.14); setTimeout(() => tone(990, 990, 0.18, "sine", 0.14), 110); },
  warning() { tone(520, 520, 0.11, "square", 0.07); },
  waveHorn() { tone(196, 196, 0.35, "sawtooth", 0.10); setTimeout(() => tone(294, 294, 0.45, "sawtooth", 0.10), 180); },
  click() { tone(740, 740, 0.05, "triangle", 0.08); },
  roll() { noiseBurst(0.45, 0.14, 1400); },
};

// A soft two-oscillator engine hum whose pitch follows airspeed.
export function setEngine(speedRatio, playing) {
  if (!ctx) return;
  if (!engineNodes) {
    const oscA = ctx.createOscillator(); oscA.type = "sawtooth";
    const oscB = ctx.createOscillator(); oscB.type = "triangle";
    const filter = ctx.createBiquadFilter(); filter.type = "lowpass"; filter.frequency.value = 520;
    const gain = ctx.createGain(); gain.gain.value = 0;
    oscA.connect(filter); oscB.connect(filter); filter.connect(gain).connect(master);
    oscA.start(); oscB.start();
    engineNodes = { oscA, oscB, gain };
  }
  const base = 52 + speedRatio * 68;
  engineNodes.oscA.frequency.setTargetAtTime(base, ctx.currentTime, 0.08);
  engineNodes.oscB.frequency.setTargetAtTime(base * 1.5 + 3, ctx.currentTime, 0.08);
  engineNodes.gain.gain.setTargetAtTime(playing ? 0.045 : 0, ctx.currentTime, 0.15);
}
