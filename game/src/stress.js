// stress.js — SPANSMITH v4 stress heatmap, from scratch.
// Every strut reports live strain (engine.js measures it each step).
// This module turns strain into the heatmap colour and into the HUD's
// peak-stress meter, so the player can SEE which beam is about to snap
// before it does: green is safe, amber is loaded, red is about to break.

export function stressColor(strain) {
  if (strain < 0.45) return '#4caf50'; // safe green
  if (strain < 0.75) return '#ffc93d'; // loaded amber
  if (strain < 1.0) return '#ff7a2d'; // critical orange
  return '#ff2d2d'; // about to snap
}

export function stressLabel(strain) {
  if (strain < 0.45) return 'SAFE';
  if (strain < 0.75) return 'LOADED';
  if (strain < 1.0) return 'CRITICAL';
  return 'SNAPPING';
}

// Count how many struts are in each band — the heatmap legend numbers.
export function stressBands(world) {
  const bands = { safe: 0, loaded: 0, critical: 0, snapping: 0 };
  for (const s of world.struts) {
    if (s.strain < 0.45) bands.safe++;
    else if (s.strain < 0.75) bands.loaded++;
    else if (s.strain < 1.0) bands.critical++;
    else bands.snapping++;
  }
  return bands;
}
