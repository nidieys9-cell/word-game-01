// Letterfall entry point (Node 22, standard library only).
//
// The game is plain static files under game/ (game/index.html opens in
// desktop Chrome, no build step, no network). This program hands it in: it
// copies game/ and screenshots/ from beside this file into the output
// directory and writes output/dossier.json, the summary the judge reads,
// using the vendored make.fun dossier library.
//
// Run it locally to check the hand-in:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// Outside the grader, MAKEFUN_OUTPUT_DIR stands in for /output.

import * as fs from 'node:fs';
import * as path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';
import type { DossierCaps } from './vendor/makefun-game.ts';

const repoRoot = fileURLToPath(new URL('.', import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

function handIn() {
  fs.mkdirSync(outputDir, { recursive: true });

  // The game itself.
  fs.cpSync(path.join(repoRoot, 'game'), path.join(outputDir, 'game'), { recursive: true });

  // The screenshots (first by name is the cover).
  const shotsOut = path.join(outputDir, 'screenshots');
  fs.mkdirSync(shotsOut, { recursive: true });
  const shotsIn = path.join(repoRoot, 'screenshots');
  if (fs.existsSync(shotsIn)) fs.cpSync(shotsIn, shotsOut, { recursive: true });

  // The caps the scorer's gate enforces (reference/gate.json): a dossier
  // over the text cap is refused, and so is an entry with more than 4
  // screenshots, one over 256 KiB, more than 993 files or 48 MiB under
  // game/, or a game path over 1000 bytes.
  const caps: DossierCaps = {
    text_max_bytes: 163840,
    screenshots: { max: 4, max_bytes: 262144 },
    game_max_files: 993,
    game_max_bytes: 50331648,
    game_path_max_bytes: 1000,
  };

  let dossier: string;
  try {
    dossier = buildDossier(outputDir, caps);
  } catch (err) {
    // buildDossier stops at its first refusal; print it and fail so a
    // local run shows the problem before anything is submitted.
    console.error(`main.ts: no dossier.json written: ${(err as Error).message}`);
    process.exitCode = 1;
    return;
  }
  fs.writeFileSync(path.join(outputDir, 'dossier.json'), dossier);
}

handIn();
