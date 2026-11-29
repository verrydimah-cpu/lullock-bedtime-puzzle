// Lullock's hand-in program (Node 22, standard library only). The game is the
// static bundle in game/ beside this file — a bedtime puzzle a desktop browser
// opens offline — and this program delivers it: it copies game/ and
// screenshots/ into the output directory and writes dossier.json there with
// the vendored make.fun library, exactly as the grader will rebuild it.
//
// Play it locally first with `node serve.ts`, then open http://localhost:8080.
// Away from the grader, MAKEFUN_OUTPUT_DIR names the output directory:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { lstatSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError } from './vendor/makefun-game.ts';
import type { DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The gate's own caps, passed whole so a local run refuses anything the
// scorer would refuse: at most four screenshots of 256 KiB each, at most 993
// entries and 48 MiB under game/, no game/ path longer than 1000 bytes.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

mkdirSync(outDir, { recursive: true });
cpSync(join(here, 'game'), join(outDir, 'game'), { recursive: true });
mkdirSync(join(outDir, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(outDir, 'screenshots'), { recursive: true });
}

/** A short human list of what is wrong with the screenshots, if anything is. */
function screenshotProblems(dir: string): string[] {
  const problems: string[] = [];
  let names: string[];
  try {
    names = readdirSync(join(dir, 'screenshots')).filter((n) => !n.startsWith('.')).sort();
  } catch {
    return ['screenshots/ cannot be read'];
  }
  if (names.length < 3) problems.push(`screenshots/ holds ${names.length} image(s); the gate wants 3 or 4`);
  if (names.length > caps.screenshots.max) problems.push(`screenshots/ holds ${names.length} images (max ${caps.screenshots.max})`);
  for (const name of names) {
    const size = lstatSync(join(dir, 'screenshots', name)).size;
    if (size > caps.screenshots.max_bytes) {
      problems.push(`screenshots/${name} is ${size} bytes (max ${caps.screenshots.max_bytes})`);
    }
  }
  return problems;
}

try {
  const dossier = buildDossier(outDir, caps);
  writeFileSync(join(outDir, 'dossier.json'), dossier);
  console.log(`main.ts: handed in game/ and screenshots/ with a ${dossier.length}-byte dossier.json`);
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error(`main.ts: no dossier.json written: ${err.message}`);
  for (const problem of screenshotProblems(outDir)) console.error(`  ${problem}`);
  process.exitCode = 1;
}
