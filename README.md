# SPANSMITH v4 — Stress, Wind, Slow-Mo & Medals

[![Competition](https://make.fun/badge/best-physics-sandbox-game-20261129-0300.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300)
[![Rank](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/diboyy/best-physics-sandbox-game-20261129-0300-entry/rank.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300)
[![Reward](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/diboyy/best-physics-sandbox-game-20261129-0300-entry/reward.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300)

A 2D physics sandbox game for the [best-physics-sandbox-game-20261129-0300](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300) competition. Build bridges and towers from beams, planks, ropes and steel with your mouse, then drive motor carts, hovercraft and thruster rockets across them — and pour sand and water, light fires, chain gunpowder through oil, and flip gravity itself. Over-stressed parts snap, wood burns, powder explodes, oil floats on water, acid eats metal. Rebuild stronger.

## What's new in v4

- **Stress heatmap (H):** every beam is coloured live by its strain — green safe, amber loaded, red about to snap — with a safe/loaded/hot counter in the side panel. You can SEE which beam will break before it does.
- **Wind:** a global wind you set from the side panel (or `,` / `.`), with visible streamers in the sky, gusts in Chaos mode, and placeable FAN parts that blow a local cone. Wind bends smoke and sand and shoves the hovercraft around.
- **0.25x slow-mo (X):** the world advances one frame in four, so a collapse plays out frame by frame while the render stays smooth.
- **Medals per trial:** every trial now awards gold / silver / bronze by how fast or how big the result is (gap time, chain count, dock time), shown in the toolbar next to your stars.
- **Hovercraft:** a second vehicle type — lift pads hover it over gaps and water, a rear fan drives it, and wind is its enemy. It stars in the new **Sky Dock** trial.
- **8 trials:** Sky Dock joins the seven v3 scenes — land the hovercraft on a floating dock pad while gusts rock it.
- **20 tools:** FAN joins the kit (place a wind fan), plus HOVER for the hovercraft.
- **8 presets:** SKY DOCK and CRANE join Tower / Bridge / Catapult / Rocket / Domino / Sky Bridge.

## What's in the box

- **Two physics layers, both from scratch (no library):** a verlet particle/constraint engine with a gravity vector (beams, planks, ropes, wheels, motor wheels, thrusters, hover pads, balls, weights, wrecking balls, bombs, fans) and a falling-sand cellular layer with 8 interacting materials — sand, water, fire, oil, gunpowder, wood, metal, acid, plus smoke, ember and steam.
- **20 tools:** Beam, Steel, Plank, Rope, Wheel, Motor, Rocket, Hover, Ball, Weight, Wrecker, Bomb, Fan, Fire, Water, Sand, Oil, Powder, Gust, Eraser.
- **8 scenes, each with its own terrain and trial:** Bridge Gap (drive the motor cart to the flag), Tower Siege (survive dropped weights), Dam & Flood (hold the water back), Castle Burn (burn the wooden castle down), Volcano (protect the hut from meteors), Chain Lab (chain a cascade to x8), Sky Dock (land the hovercraft on a dock in the wind), Free Sandbox (no goal, make a mess).
- **3 modes:** Free Play, Trials (one goal per scene, stars + medals), Chaos (random quakes, floods, meteor showers and hurricane gusts every few seconds).
- **Polish:** stress heatmap, wind streamers, slow-mo, medals, particles, debris, thruster flames, screen shake, synthesized WebAudio (booms, splashes, sizzles, snaps, chain chimes, engine hum), undo / clear / pause, keyboard + mouse.

## Play

Serve `game/` with any static server, e.g. `node serve.ts`, then open http://localhost:8080.

- **Drag** with Beam / Steel / Plank / Rope selected to build (snaps to nearby joints and golden anchors)
- **Click** with Wheel / Motor / Rocket / Hover / Ball / Weight / Wrecker / Bomb / Fan to drop parts
- **Drag** with Fire / Water / Sand / Oil / Powder to paint materials; **drag** with Gust to shove the world
- **Click** a preset (Tower / Bridge / Catapult / Rocket / Domino / Sky Bridge / Sky Dock / Crane) to drop a whole structure
- **Click** a gravity chip (Earth / Moon / Zero-G / Reverse) or press **G** to change gravity
- **↑ / ↓** — throttle a vehicle · **T** — start the scene trial · **N** — next scene · **G** — next gravity · **M** — next mode (Free / Trials / Chaos)
- **H** — stress heatmap on/off · **X** — slow-mo 0.25x on/off · **,** / **.** — wind down / up
- **C** — clear, **U** — undo, **Space** — pause, **1–9, 0, B, F, V, E, X** — pick a tool

## How it works

Original verlet engine + cellular materials engine written from scratch (no library): `game/src/engine.js` integrates points under a gravity vector and a wind value, solves distance constraints (snapping anything strained past its material limit) and reports live strain per strut; `game/src/sand.js` steps the sand/water/fire grid with its chain reactions and follows the same gravity and wind; `game/src/stress.js` turns strain into the heatmap, `game/src/wind.js` owns the wind model, `game/src/vehicles.js` builds the cart, rover, hovercraft and rocket, and parts, tools, scenes, trials, medals, rendering and synthesized WebAudio sounds each live in their own file with one clear job.

## Screenshots

Staged with `?shot=cover`, `?shot=collapse`, `?shot=chain` and `?shot=stress` — real renders of the game's own code, physics stepped before capture.
