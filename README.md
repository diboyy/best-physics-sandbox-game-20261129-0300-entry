# SPANSMITH — Bridge & Break Sandbox

[![make.fun · best-physics-sandbox-game-20261129-0300](https://make.fun/badge/best-physics-sandbox-game-20261129-0300.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)
[![rank](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/diboyy/best-physics-sandbox-game-20261129-0300-entry/rank.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)
[![reward](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/diboyy/best-physics-sandbox-game-20261129-0300-entry/reward.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)

A 2D physics sandbox game for the [best-physics-sandbox-game-20261129-0300](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300) competition. Build bridges and towers from beams, planks, ropes and wheels with your mouse, then test them: send a cart across the gap, stack dead weights on your tower, or shake the whole world in a quake test. Over-stressed parts snap — rebuild stronger.

## Play

Serve `game/` with any static server, e.g. `node serve.ts`, then open http://localhost:8080.

- **Drag** with Beam / Plank / Rope selected to build (snaps to nearby joints and golden anchors)
- **Click** with Wheel / Ball / Weight / Wrecker to drop parts
- **T** — test the current challenge (cart crossing, load test, quake)
- **Q** — next challenge (Free Play / Span the Gap / Hold the Load / Quake Test)
- **C** — clear, **U** — undo, **Space** — pause, **1–8** — pick a tool

## How it works

Original verlet particle/constraint engine written from scratch (no library): `game/src/physics.js` integrates points and solves distance constraints, snapping anything strained past its material limit. Parts, tools, challenges, rendering and synthesized WebAudio sounds each live in their own file with one clear job.

## Screenshots

Staged with `?shot=bridge`, `?shot=collapse` and `?shot=quake` — real renders of the game's own code, physics stepped deterministically before capture.
