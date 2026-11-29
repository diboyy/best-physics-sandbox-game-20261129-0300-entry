// audio.js — synthesized WebAudio bleeps, no audio assets.

let ctx = null;

export function ensureAudio() {
  if (!ctx) {
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) ctx = new AC();
    } catch { ctx = null; }
  }
  if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
  return ctx;
}

function beep(freq, dur, type = 'sine', vol = 0.12, slide = 0) {
  const ac = ensureAudio();
  if (!ac) return;
  try {
    const o = ac.createOscillator();
    const g = ac.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, ac.currentTime);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), ac.currentTime + dur);
    g.gain.setValueAtTime(vol, ac.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + dur);
    o.connect(g).connect(ac.destination);
    o.start();
    o.stop(ac.currentTime + dur);
  } catch { /* audio is garnish, never fatal */ }
}

export function playThunk() { beep(140, 0.12, 'triangle', 0.16, -60); }
export function playSnap() { beep(320, 0.08, 'square', 0.1, -140); }
export function playCrash() {
  beep(90, 0.35, 'sawtooth', 0.2, -50);
  beep(55, 0.4, 'triangle', 0.18, -20);
}
export function playWin() {
  beep(523, 0.14, 'sine', 0.14);
  setTimeout(() => beep(659, 0.14, 'sine', 0.14), 120);
  setTimeout(() => beep(784, 0.22, 'sine', 0.16), 240);
}
export function playPop() { beep(600, 0.06, 'sine', 0.08, 200); }
