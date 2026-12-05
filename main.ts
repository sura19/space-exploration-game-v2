// PERIHELION's hand-in program (Node 22, standard library only). It copies
// this repository's game/ and screenshots/ to /output and writes
// /output/dossier.json with the vendored make.fun library, exactly as the
// gate rebuilds it. Outside the grader, MAKEFUN_OUTPUT_DIR stands in for
// /output:  mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
//
// The copy is a plain recursive walk — no symlinks, no hidden files — so
// the bytes in /output are the bytes in this repository, and two runs of
// this program write the same bytes twice.
import { copyFileSync, existsSync, lstatSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's own caps for this bounty: text is capped at 160 KiB, at most
// 4 screenshots of at most 256 KiB, game/ at most 993 entries / 48 MiB.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function copyTree(src: string, dst: string): void {
  mkdirSync(dst, { recursive: true });
  for (const entry of readdirSync(src, { withFileTypes: true })) {
    if (entry.name.startsWith('.')) continue;
    const from = join(src, entry.name);
    const to = join(dst, entry.name);
    if (entry.isDirectory()) {
      copyTree(from, to);
    } else if (entry.isFile()) {
      copyFileSync(from, to);
    } else {
      throw new Error(`main.ts: ${from} is not a plain file or directory`);
    }
  }
}

function checkTreeReadable(dir: string, label: string): void {
  if (!existsSync(dir) || !lstatSync(dir).isDirectory()) {
    throw new Error(`main.ts: ${label} is missing — the repository must hold ${label}/`);
  }
}

checkTreeReadable(join(here, 'game'), 'game');
checkTreeReadable(join(here, 'screenshots'), 'screenshots');

// The gate needs game/index.html and 3-4 screenshots; fail fast here with
// a plain sentence instead of a buildDossier refusal after the copy.
if (!existsSync(join(here, 'game', 'index.html'))) {
  throw new Error('main.ts: game/index.html is missing — the page a browser opens');
}
const shotCount = readdirSync(join(here, 'screenshots')).filter((n) => !n.startsWith('.')).length;
if (shotCount < 3 || shotCount > 4) {
  throw new Error(`main.ts: screenshots/ holds ${shotCount} images — the entry needs 3 or 4`);
}
mkdirSync(out, { recursive: true });
copyTree(join(here, 'game'), join(out, 'game'));
copyTree(join(here, 'screenshots'), join(out, 'screenshots'));

try {
  const dossier = buildDossier(out, caps);
  writeFileSync(join(out, 'dossier.json'), dossier);
  console.log(`main.ts: wrote ${join(out, 'dossier.json')} (${dossier.length} bytes) from ${shotCount} screenshots`);
} catch (err) {
  if (err instanceof DossierError) {
    console.error(`main.ts: no dossier.json written — buildDossier refuses: ${err.message}`);
    console.error('main.ts: check game/ (at most 993 files, 48 MiB, index.html present), screenshots/ (3-4 JPEG/PNG, at most 256 KiB each), then run again.');
    process.exitCode = 1;
  } else {
    throw err;
  }
}
