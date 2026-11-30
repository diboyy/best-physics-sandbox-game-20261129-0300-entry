// audio.js — SPANSMITH v4 synthesized sounds, from scratch.
// No audio files: every sound is a tiny WebAudio oscillator / noise
// burst built on the fly. All players are no-ops until the first user
// gesture creates the AudioContext (browsers block audio before that).

let ctx = null;
let muted = false;

export function ensureAudio() {
  try {
    if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === 'suspended') ctx.resume();
  } catch { /* audio is optional */ }
}

function tone(freq, dur, type = 'sine', vol = 0.15, slideTo = 0) {
  if (!ctx || muted) return;
  try {
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.value = freq;
    if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(1, slideTo), ctx.currentTime + dur);
    g.gain.value = vol;
    g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
    o.connect(g).connect(ctx.destination);
    o.start();
    o.stop(ctx.currentTime + dur);
  } catch { /* ignore */ }
}

function noise(dur, vol = 0.2, low = 400) {
  if (!ctx || muted) return;
  try {
    const len = Math.floor(ctx.sampleRate * dur);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass'; f.frequency.value = low;
    const g = ctx.createGain();
    g.gain.value = vol;
    src.connect(f).connect(g).connect(ctx.destination);
    src.start();
  } catch { /* ignore */ }
}

export function playThunk() { tone(120, 0.08, 'triangle', 0.2, 60); }
export function playSnap() { noise(0.12, 0.25, 3000); tone(900, 0.05, 'square', 0.08, 400); }
export function playCrash() { noise(0.25, 0.3, 800); tone(90, 0.2, 'sawtooth', 0.12, 40); }
export function playWin() { tone(523, 0.15, 'sine', 0.2); setTimeout(() => tone(659, 0.15, 'sine', 0.2), 120); setTimeout(() => tone(784, 0.3, 'sine', 0.22), 240); }
export function playPop() { tone(600, 0.06, 'sine', 0.15, 900); }
export function playBoom() { noise(0.5, 0.4, 500); tone(60, 0.4, 'sine', 0.3, 30); }
export function playSplash() { noise(0.3, 0.2, 1200); }
export function playSizzle() { noise(0.15, 0.1, 4000); }
export function playGust() { noise(0.4, 0.15, 900); }
export function playChain(step) { tone(400 + step * 90, 0.18, 'sine', 0.18, 800 + step * 90); }
export function playEngine() { tone(80 + Math.random() * 30, 0.1, 'sawtooth', 0.05, 120); }
export function toggleMute() { muted = !muted; return muted; }
