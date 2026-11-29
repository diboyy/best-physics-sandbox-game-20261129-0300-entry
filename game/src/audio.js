// audio.js — synthesized WebAudio sounds for SPANSMITH v3, no audio
// assets. Every effect is an oscillator or filtered noise burst built on
// first use: thunks, snaps, crashes, booms, splashes, sizzles, pops,
// gusts, a rising chain chime (one note per chain step) and a short
// engine hum for motor vehicles.

let ac = null;

export function ensureAudio() {
  if (!ac) {
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) ac = new AC();
    } catch { ac = null; }
  }
  if (ac && ac.state === 'suspended') ac.resume().catch(() => {});
  return ac;
}

function tone(freq, dur, type = 'sine', vol = 0.12, slide = 0) {
  const ctx = ensureAudio();
  if (!ctx) return;
  try {
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, ctx.currentTime);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), ctx.currentTime + dur);
    g.gain.setValueAtTime(vol, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
    o.connect(g).connect(ctx.destination);
    o.start();
    o.stop(ctx.currentTime + dur);
  } catch { /* sound is garnish, never fatal */ }
}

function noise(dur, vol = 0.2, low = 400) {
  const ctx = ensureAudio();
  if (!ctx) return;
  try {
    const len = Math.floor(ctx.sampleRate * dur);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = low;
    const g = ctx.createGain();
    g.gain.value = vol;
    src.connect(f).connect(g).connect(ctx.destination);
    src.start();
  } catch { /* ignore */ }
}

export function playThunk() { tone(140, 0.09, 'triangle', 0.14, -60); }
export function playSnap() { tone(520, 0.07, 'square', 0.07, 180); noise(0.05, 0.06, 2000); }
export function playCrash() { noise(0.25, 0.2, 900); tone(90, 0.25, 'sawtooth', 0.1, -40); }
export function playBoom() { noise(0.6, 0.35, 300); tone(55, 0.5, 'sine', 0.25, -25); }
export function playSplash() { noise(0.3, 0.12, 1200); tone(300, 0.2, 'sine', 0.05, -150); }
export function playSizzle() { noise(0.2, 0.08, 4000); }
export function playPop() { tone(660, 0.06, 'sine', 0.1, 220); }
export function playGust() { noise(0.4, 0.1, 800); }
// One chime note per chain step — the pitch climbs with the chain.
export function playChain(step) {
  const base = 440 * Math.pow(1.12, Math.min(step, 12));
  tone(base, 0.12, 'triangle', 0.14);
  setTimeout(() => tone(base * 1.5, 0.1, 'triangle', 0.1), 60);
}
// Short engine hum while a vehicle drives.
export function playEngine() { tone(90, 0.12, 'sawtooth', 0.05, 40); }
export function playWin() {
  tone(523, 0.14, 'triangle', 0.14);
  setTimeout(() => tone(659, 0.14, 'triangle', 0.14), 120);
  setTimeout(() => tone(784, 0.28, 'triangle', 0.16), 240);
}
