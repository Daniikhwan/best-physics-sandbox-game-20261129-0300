// Tumbleworks' entrypoint (Node 22, standard library only): the game is
// the plain static files in game/ beside this file, and this program hands
// them in. It copies game/ and screenshots/ to /output and writes
// /output/dossier.json with the vendored make.fun library, which is the
// summary the judge reads. Outside the grader, MAKEFUN_OUTPUT_DIR stands
// in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
//
// Serve the game locally first with `node serve.ts`, then open
// http://localhost:8080 and play it in a desktop browser.
import { cpSync, existsSync, lstatSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, DOSSIER_MAX_BYTES, DOSSIER_MAX_IMAGES, GAME_PATH_MAX_BYTES, INDEX_HTML_MAX_BYTES } from './vendor/makefun-game.ts';
import type { DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

// The scorer's own caps: only text_max_bytes shapes the bytes; the rest
// refuse an entry the scorer would refuse, so a local run reports them
// here instead of failing silently in the grader.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function listProblems(): string[] {
  const problems: string[] = [];
  const gameDir = join(out, 'game');
  if (!existsSync(join(gameDir, 'index.html'))) {
    problems.push('dossier: game/index.html is missing (the page a browser opens)');
  } else if (lstatSync(join(gameDir, 'index.html')).size > INDEX_HTML_MAX_BYTES) {
    problems.push(`dossier cap: game/index.html is over ${INDEX_HTML_MAX_BYTES} bytes`);
  }
  let entries = 0;
  let bytes = 0;
  const walk = (dir: string): void => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      entries += 1;
      const path = join(dir, entry.name);
      if (entry.isDirectory()) walk(path);
      else if (entry.isFile()) bytes += lstatSync(path).size;
      else problems.push(`dossier: game/${path} is a symbolic link or special file`);
      if (Buffer.byteLength(entry.name) > GAME_PATH_MAX_BYTES) {
        problems.push(`dossier cap: a path under game/ is over ${GAME_PATH_MAX_BYTES} bytes`);
      }
    }
  };
  walk(gameDir);
  if (entries > 993) problems.push(`dossier cap: game/ has ${entries} files and directories (max 993)`);
  if (bytes > 50331648) problems.push(`dossier cap: game/ is ${bytes} bytes (max 50331648)`);
  const shotsDir = join(out, 'screenshots');
  const shots = existsSync(shotsDir)
    ? readdirSync(shotsDir).filter((name) => !name.startsWith('.')).sort()
    : [];
  if (shots.length === 0) problems.push('dossier: screenshots/ holds no image');
  if (shots.length > Math.min(4, DOSSIER_MAX_IMAGES)) {
    problems.push(`dossier cap: screenshots/ holds ${shots.length} images (max 4)`);
  }
  for (const shot of shots) {
    if (lstatSync(join(shotsDir, shot)).size > Math.min(262144, DOSSIER_MAX_BYTES)) {
      problems.push(`dossier cap: screenshots/${shot} is over 256 KiB`);
    }
  }
  return problems;
}

try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error(`dossier: ${err.message}`);
  for (const problem of listProblems()) console.error(problem);
  process.exitCode = 1;
}
