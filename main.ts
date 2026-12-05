// Word Vault — the build entrypoint.
// Copies the game and its screenshots into the output folder, then asks the
// kit's vendor helper to describe the result as a dossier. The dossier is
// the file the judges compare against a fresh build, so this script writes
// exactly what buildDossier hands back, byte for byte.

import { cpSync, existsSync, mkdirSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { buildDossier } from "./vendor/makefun-game.ts";

// The dossier itself must stay under a megabyte and a half.
const DOSSIER_MAX_BYTES = 1572864;

// The validity gates for what may ship: file counts, total weight, the
// longest text file, and how many screenshots at what weight.
const GATE_CAPS = {
  game_max_files: 993,
  game_max_bytes: 48 * 1024 * 1024,
  text_max_bytes: 1024 * 1024,
  screenshots: { max: 4, max_bytes: 256 * 1024 },
};

function fail(message) {
  console.error(`word-vault build failed: ${message}`);
  process.exit(1);
}

const repoRoot = dirname(fileURLToPath(import.meta.url));
const gameDir = join(repoRoot, "game");
const shotsDir = join(repoRoot, "screenshots");
const outDir = resolve(process.env.MAKEFUN_OUTPUT_DIR ?? "out");

if (!existsSync(gameDir)) fail(`game folder is missing: ${gameDir}`);
if (!existsSync(shotsDir)) fail(`screenshots folder is missing: ${shotsDir}`);

mkdirSync(outDir, { recursive: true });
// The grader's output folder is a mount point this program cannot remove
// itself (rmSync on it fails with EACCES and the run exits 1); it starts
// empty, so clear only the entries inside it, never the folder.
for (const entry of readdirSync(outDir)) {
  rmSync(join(outDir, entry), { recursive: true, force: true });
}
cpSync(gameDir, join(outDir, "game"), { recursive: true });
cpSync(shotsDir, join(outDir, "screenshots"), { recursive: true });

let dossier;
try {
  dossier = buildDossier(outDir, GATE_CAPS);
} catch (error) {
  fail(error instanceof Error ? error.message : String(error));
}

const bytes = dossier instanceof Uint8Array
  ? Buffer.from(dossier)
  : Buffer.from(typeof dossier === "string" ? dossier : JSON.stringify(dossier), "utf8");
if (bytes.length > DOSSIER_MAX_BYTES) {
  fail(`dossier is ${bytes.length} bytes, over the ${DOSSIER_MAX_BYTES} limit`);
}
writeFileSync(join(outDir, "dossier.json"), bytes);
console.log(`word-vault build done: ${outDir}/dossier.json (${bytes.length} bytes)`);
