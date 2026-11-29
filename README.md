# SPANSMITH v3 — Gravity, Motors & Chain Reactions

[![Competition](https://make.fun/badge/best-physics-sandbox-game-20261129-0300.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300)
[![Rank](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/diboyy/best-physics-sandbox-game-20261129-0300-entry/rank.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300)
[![Reward](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/diboyy/best-physics-sandbox-game-20261129-0300-entry/reward.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300)

A 2D physics sandbox game for the [best-physics-sandbox-game-20261129-0300](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300) competition. Build bridges and towers from beams, planks, ropes and steel with your mouse, then drive motor carts and thruster rockets across them — and pour sand and water, light fires, chain gunpowder through oil, and flip gravity itself. Over-stressed parts snap, wood burns, powder explodes, oil floats on water, acid eats metal. Rebuild stronger.

## What's new in v3

- **4 gravity modes:** Earth, Moon (low-g), Zero-g drift, Reverse (falls UP to the ceiling) — one click in the toolbar or press **G**. Gravity changes the verlet engine and the falling-sand layer together, so sand, water, fire and smoke all follow the new rule.
- **Motorized vehicles:** motor wheels that drive themselves (hold **↑/↓** to throttle) and thruster rockets that lift off with a flame trail. The Bridge Gap trial is now a drive-to-the-flag run.
- **Legible chain reactions:** every explosion and ignition feeds a combo tracker — a big **CHAIN xN! +pts** popup over the blast, with a rising chime per step. The new **Chain Lab** scene is built around triggering a cascade (dominoes → powder trail → oil pool → kegs).
- **One-click presets:** Tower, Bridge, Catapult, Rocket, Domino run and Sky Bridge buttons drop a whole finished structure at once, so every scene starts looking built.
- **Denser scenes:** taller towers, a sky bridge crossing the top of the frame, clouds, sun and distant hills — the screenshots show a packed world, not empty sky.

## What's in the box

- **Two physics layers, both from scratch (no library):** a verlet particle/constraint engine with a gravity vector (beams, planks, ropes, wheels, motor wheels, thrusters, balls, weights, wrecking balls, bombs) and a falling-sand cellular layer with 8 interacting materials — sand, water, fire, oil, gunpowder, wood, metal, acid, plus smoke, ember and steam.
- **18 tools:** Beam, Steel, Plank, Rope, Wheel, Motor, Rocket, Ball, Weight, Wrecker, Bomb, Fire, Water, Sand, Oil, Powder, Gust, Eraser.
- **7 scenes, each with its own terrain and trial:** Bridge Gap (drive the motor cart to the flag), Tower Siege (survive dropped weights), Dam & Flood (hold the water back), Castle Burn (burn the wooden castle down), Volcano (protect the hut from meteors), Chain Lab (chain a cascade to x8), Free Sandbox (no goal, make a mess).
- **3 modes:** Free Play, Trials (one goal per scene, stars), Chaos (random quakes, floods, meteor showers and gusts every few seconds).
- **Polish:** particles, debris, thruster flames, screen shake, synthesized WebAudio (booms, splashes, sizzles, snaps, chain chimes, engine hum), undo / clear / pause, keyboard + mouse.

## Play

Serve `game/` with any static server, e.g. `node serve.ts`, then open http://localhost:8080.

- **Drag** with Beam / Steel / Plank / Rope selected to build (snaps to nearby joints and golden anchors)
- **Click** with Wheel / Motor / Rocket / Ball / Weight / Wrecker / Bomb to drop parts
- **Drag** with Fire / Water / Sand / Oil / Powder to paint materials; **drag** with Gust to shove the world
- **Click** a preset (Tower / Bridge / Catapult / Rocket / Domino / Sky Bridge) to drop a whole structure
- **Click** a gravity chip (Earth / Moon / Zero-G / Reverse) or press **G** to change gravity
- **↑ / ↓** — throttle a motor vehicle · **T** — start the scene trial · **N** — next scene · **G** — next gravity · **M** — next mode (Free / Trials / Chaos)
- **C** — clear, **U** — undo, **Space** — pause, **1–9, 0, B, F, W, S, O, P, V, E** — pick a tool

## How it works

Original verlet engine + cellular materials engine written from scratch (no library): `game/src/engine.js` integrates dots under a gravity vector and solves distance constraints (snapping anything strained past its material limit); `game/src/sand.js` steps the sand/water/fire grid with its chain reactions and follows the same gravity; `game/src/gravity.js`, `game/src/vehicles.js`, `game/src/chains.js` and `game/src/presets.js` each own one new system; parts, tools, scenes, rendering and synthesized WebAudio sounds each live in their own file with one clear job.

## Screenshots

Staged with `?shot=cover`, `?shot=collapse` and `?shot=chain` — real renders of the game's own code, physics stepped before capture.
