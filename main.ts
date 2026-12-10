// When the Mountain Calls — hand-in program (Node 22, standard library only).
//
// The game is the game/ folder beside this file: static files a desktop
// browser opens offline. This program copies game/ and screenshots/ into the
// output directory and writes dossier.json there with make.fun's vendored
// game library, exactly as the gate will rebuild it.
//
// Local check:  mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// Play locally: node serve.ts   (then open http://localhost:8080)

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError } from './vendor/makefun-game.ts';

const root = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The gate's caps, mirrored so a refusal here is the refusal the gate gives:
// at most 4 screenshots of 256 KiB, game/ within its file and byte budgets.
const CAPS = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function handIn() {
  mkdirSync(out, { recursive: true });
  cpSync(join(root, 'game'), join(out, 'game'), { recursive: true });
  mkdirSync(join(out, 'screenshots'), { recursive: true });
  if (existsSync(join(root, 'screenshots'))) {
    cpSync(join(root, 'screenshots'), join(out, 'screenshots'), { recursive: true });
  }
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, CAPS));
  console.log(`dossier written to ${join(out, 'dossier.json')}`);
}

try {
  handIn();
} catch (err) {
  if (err instanceof DossierError) {
    console.error(`main.ts: the dossier library refused this entry: ${err.message}`);
    console.error('Fix the named file and run again; the gate refuses the same way.');
    process.exitCode = 1;
  } else {
    throw err;
  }
}
