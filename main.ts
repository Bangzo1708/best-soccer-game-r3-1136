// Aurora Cup hand-in program (Node 22, standard library only).
// Copies the playable static game and its screenshots beside this file into
// the output directory, then asks the vendored make.fun library to build the
// dossier the judge reads. The output directory itself is never removed or
// re-permissioned: in the grader it is a mount owned by another user, so only
// files inside it are written. MAKEFUN_OUTPUT_DIR stands in for /output when
// running locally:  mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';
import type { DossierCaps } from './vendor/makefun-game.ts';

const repoRoot = fileURLToPath(new URL('.', import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

function copyTreeIntoOutput(name: string): void {
  const source = join(repoRoot, name);
  if (!existsSync(source)) {
    throw new Error(`Aurora Cup hand-in: ${name}/ is missing beside main.ts`);
  }
  mkdirSync(join(outputDir, name), { recursive: true });
  cpSync(source, join(outputDir, name), { recursive: true });
}

mkdirSync(outputDir, { recursive: true });
if (!existsSync(join(repoRoot, 'game', 'index.html'))) {
  throw new Error('Aurora Cup hand-in: game/index.html is missing, so the game cannot open');
}
copyTreeIntoOutput('game');
copyTreeIntoOutput('screenshots');

// The scorer's caps, mirrored so a local run refuses exactly what the gate
// would refuse instead of handing in an entry that scores zero.
const dossierCaps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

const dossierBytes = buildDossier(outputDir, dossierCaps);
writeFileSync(join(outputDir, 'dossier.json'), dossierBytes);
console.log(`Aurora Cup: game/, screenshots/ and dossier.json written to ${outputDir}`);
