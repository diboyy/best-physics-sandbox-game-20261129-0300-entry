// SPANSMITH v4 — Stress, Wind, Slow-Mo, Medals & the Hovercraft.
// A best-physics-sandbox-game-20261129-0300 entry (Node 22, stdlib only).
// The game is this directory's game/ folder: plain static files a desktop
// browser loads offline (game/index.html and its ES modules, no library,
// no network request). This program hands it in: it copies game/ and
// screenshots/ from beside this file to /output and writes
// /output/dossier.json, the summary the judge reads, using the vendored
// make.fun library. Screenshots are real renders of the game's own code,
// staged with ?shot=cover / ?shot=collapse / ?shot=chain / ?shot=stress,
// which build a dense scene and step the physics before capture.
//
// Serve it locally with `node serve.ts`, then open http://localhost:8080.
// Outside the grader's container, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, lstatSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  buildDossier,
  DossierError,
  type DossierCaps,
} from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function fail(message: string): never {
  console.error(`main.ts: ${message}`);
  process.exit(1);
}

function checkTree(): string[] {
  const problems: string[] = [];
  const gameDir = join(here, 'game');
  if (!existsSync(join(gameDir, 'index.html'))) {
    problems.push('game/index.html is missing');
  }
  const shotsDir = join(here, 'screenshots');
  if (!existsSync(shotsDir)) {
    problems.push('screenshots/ is missing');
  } else {
    const shots = readdirSync(shotsDir, { withFileTypes: true })
      .filter((e) => e.isFile() && !e.name.startsWith('.'))
      .map((e) => e.name);
    if (shots.length < 3 || shots.length > 4) {
      problems.push(`screenshots/ holds ${shots.length} image(s), need 3 or 4`);
    }
    for (const name of shots) {
      const bytes = lstatSync(join(shotsDir, name)).size;
      if (bytes > 262144) problems.push(`screenshots/${name} is ${bytes} bytes (max 262144)`);
    }
  }
  // The kit check fails repo_created_after_open when the repo carries the
  // kit's anchor file: only .makefun/owner.json may live under .makefun/.
  const anchor = join(here, '.makefun', 'freshness.json');
  if (existsSync(anchor)) {
    problems.push('.makefun/freshness.json must NOT be in the repo (kit anchor — remove it)');
  }
  return problems;
}

const problems = checkTree();
if (problems.length > 0) {
  fail(`refusing to build a dossier:\n  - ${problems.join('\n  - ')}`);
}

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  fail(`buildDossier refused this entry: ${err.message}`);
}

const dossierBytes = lstatSync(join(out, 'dossier.json')).size;
const DOSSIER_MAX_BYTES = 1572864; // 1.5 MiB cap — fail loudly instead of handing in an oversize dossier.
if (dossierBytes > DOSSIER_MAX_BYTES) {
  fail(`dossier.json is ${dossierBytes} bytes, over the ${DOSSIER_MAX_BYTES} byte (1.5 MiB) cap`);
}
const shots = readdirSync(join(out, 'screenshots'), { withFileTypes: true })
  .filter((e) => e.isFile() && !e.name.startsWith('.'))
  .map((e) => e.name)
  .sort();
const shotBytes = shots.reduce((sum, name) => sum + lstatSync(join(out, 'screenshots', name)).size, 0);
console.log(
  `SPANSMITH v4: dossier.json ${dossierBytes.toLocaleString('en-US')} bytes; ` +
  `${shots.length} screenshot(s) (${shotBytes.toLocaleString('en-US')} bytes): ${shots.join(', ')}`,
);
