# SPANSMITH v2 — Materials, Mayhem &amp; Bridges

[![make.fun · best-physics-sandbox-game-20261129-0300](https://make.fun/badge/best-physics-sandbox-game-20261129-0300.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)
[![rank](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/diboyy/best-physics-sandbox-game-20261129-0300-entry/rank.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)
[![reward](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/diboyy/best-physics-sandbox-game-20261129-0300-entry/reward.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)

A 2D physics sandbox game for the [best-physics-sandbox-game-20261129-0300](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300) competition. Build bridges and towers from beams, planks, ropes and steel with your mouse, then test them — and pour sand and water, light fires, set off gunpowder, and survive quakes, floods and meteor storms. Over-stressed parts snap, wood burns, powder explodes, oil floats on water, acid eats metal. Rebuild stronger.

## What's in the box

- **Two physics layers, both from scratch (no library):** a verlet particle/constraint engine (beams, planks, ropes, wheels, balls, weights, wrecking balls, bombs) and a falling-sand cellular layer with 8 interacting materials — sand, water, fire, oil, gunpowder, wood, metal, acid, plus smoke, ember and steam.
- **14 tools:** Beam, Steel, Plank, Rope, Wheel, Ball, Weight, Wrecker, Bomb, Fire, Water, Sand, Gust, Eraser.
- **6 scenes, each with its own terrain and trial:** Bridge Gap (cart crossing), Tower Siege (survive dropped weights), Dam &amp; Flood (hold the water back), Castle Burn (burn the wooden castle down), Volcano (protect the hut from meteors), Free Sandbox (no goal, make a mess).
- **3 modes:** Free Play, Trials (one goal per scene, stars), Chaos (random quakes, floods, meteor showers and gusts every few seconds).
- **Polish:** particles, debris, screen shake, synthesized WebAudio (booms, splashes, sizzles, snaps), undo / clear / pause, keyboard + mouse.

## Play

Serve `game/` with any static server, e.g. `node serve.ts`, then open http://localhost:8080.

- **Drag** with Beam / Steel / Plank / Rope selected to build (snaps to nearby joints and golden anchors)
- **Click** with Wheel / Ball / Weight / Wrecker / Bomb to drop parts
- **Drag** with Fire / Water / Sand to paint materials; **drag** with Gust to shove the world
- **T** — start the scene trial · **N** — next scene · **M** — next mode (Free / Trials / Chaos)
- **C** — clear, **U** — undo, **Space** — pause, **1–9, 0, W, S, G, E** — pick a tool

## How it works

Original verlet engine + cellular materials engine written from scratch (no library): `game/src/physics.js` integrates dots and solves distance constraints (snapping anything strained past its material limit) and steps the sand/water/fire grid with its chain reactions. Parts, tools, scenes, rendering and synthesized WebAudio sounds each live in their own file with one clear job.

## Screenshots

Staged with `?shot=cover`, `?shot=collapse` and `?shot=challenge` — real renders of the game's own code, physics stepped deterministically before capture.
