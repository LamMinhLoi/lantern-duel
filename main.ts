// Lantern Duel — hand-in program for make.fun's "Make the best card game"
// bounty. The game itself is the static site under game/ (open
// game/index.html in a desktop browser, or run `node serve.ts`); this
// program copies game/ and screenshots/ into the output directory and
// writes dossier.json there with the kit's vendored buildDossier, so the
// judge sees exactly the screenshots and source outline we shipped.
//
// Local check:  mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const repoRoot = fileURLToPath(new URL('.', import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The caps the bounty gate enforces: 3-4 screenshots of at most 256 KiB,
// game/ within 993 entries / 48 MiB / 1000-byte paths, dossier text 160 KiB.
const gateCaps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function copyEntryTree(): void {
  mkdirSync(outputDir, { recursive: true });
  cpSync(join(repoRoot, 'game'), join(outputDir, 'game'), { recursive: true });
  mkdirSync(join(outputDir, 'screenshots'), { recursive: true });
  const shots = join(repoRoot, 'screenshots');
  if (existsSync(shots)) {
    cpSync(shots, join(outputDir, 'screenshots'), { recursive: true });
  }
}

function writeDossier(): void {
  const dossier = buildDossier(outputDir, gateCaps);
  writeFileSync(join(outputDir, 'dossier.json'), dossier);
  console.log(`Lantern Duel: game/, screenshots/ and dossier.json (${dossier.length} bytes) written to ${outputDir}`);
}

try {
  copyEntryTree();
  writeDossier();
} catch (err) {
  if (err instanceof DossierError) {
    console.error(`Lantern Duel: dossier refused (${err.limit ?? 'rule'}): ${err.message}`);
    process.exitCode = 1;
  } else {
    throw err;
  }
}
