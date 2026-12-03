// Word Vault — the hand-in program.
//
// Running `node main.ts` gathers the entry and writes it out: game/ and
// screenshots/ are copied from this repository into the output directory, and
// dossier.json is written there with buildDossier from vendor/makefun-game.ts,
// the dossier house's own library. The grader runs this in a fresh container
// with no network, a read-only repository and a writable /output, inside ten
// seconds; outside the grader, MAKEFUN_OUTPUT_DIR stands in for /output.
//
//   MAKEFUN_OUTPUT_DIR=out node main.ts
//
// The dossier is the entry the judge reads: the screenshots, and the text of
// the game's sources (index.html first, then the scripts in load order, then
// the rest), capped at 160 KiB. It must come out byte for byte as buildDossier
// writes it, and under 1.5 MiB — the gate rebuilds it and compares.

import { cpSync, existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

/** The most bytes a dossier may hold (the gate's dossier_matches cap). */
const DOSSIER_MAX_BYTES = 1536 * 1024;

/** The caps the house gate scores this bounty under (its gate.json). */
const GATE_CAPS = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
};

// The repository is the directory this file lives in; the output directory is
// MAKEFUN_OUTPUT_DIR, or /output where the grader puts it.
const repoRoot = dirname(fileURLToPath(import.meta.url));
const outDir = resolve(process.env.MAKEFUN_OUTPUT_DIR ?? '/output');

function fail(message) {
  throw new Error(`main.ts: ${message}`);
}

const gameDir = join(repoRoot, 'game');
const shotsDir = join(repoRoot, 'screenshots');
if (!existsSync(gameDir)) fail('game/: no such directory in the repository');
if (!existsSync(shotsDir)) fail('screenshots/: no such directory in the repository');

// A clean output directory, so nothing stale from an earlier run rides along.
rmSync(outDir, { recursive: true, force: true });
mkdirSync(outDir, { recursive: true });
cpSync(gameDir, join(outDir, 'game'), { recursive: true });
cpSync(shotsDir, join(outDir, 'screenshots'), { recursive: true });

// The dossier, written from the copied game/ and screenshots/ exactly as the
// house library writes it — the gate rebuilds the same bytes and compares.
const dossier = buildDossier(outDir, GATE_CAPS);
if (dossier.length > DOSSIER_MAX_BYTES) {
  fail(`dossier.json is ${dossier.length} bytes, over the ${DOSSIER_MAX_BYTES} allowed`);
}
writeFileSync(join(outDir, 'dossier.json'), dossier);

console.log(`Word Vault handed in to ${outDir}`);
console.log(`dossier.json: ${dossier.length} bytes`);
