// Token Radar entry (Node 22+, standard library only).
//
// Reads the sealed snapshot from /input/snapshot.json (or --input <file|dir>),
// scores every pre-token protocol with the model in lib/model.ts, writes the
// ranked board to /output/board.json and /output/data.js, copies dashboard/
// and screenshots/ into /output, and writes /output/dossier.json last.
// Outside the grader container, MAKEFUN_OUTPUT_DIR (or --output) selects out/:
//   node main.ts --input ../input/snapshot.json --output out
//
// Revision notes for this run:
// - Arguments are parsed once into a small options object so the resolved
//   input and output paths are easy to audit from the final summary line.
// - The board is validated before anything is written, and the dossier is
//   still written last because the scorer rebuilds it byte for byte from
//   the finished output directory.
// - Screenshot names are checked after copying so a bad name fails loudly
//   instead of producing a dossier the gate would refuse.
// - Second revision: dashboard/ and screenshots/ are copied exactly once
//   in the main flow, and writeOutputs only writes board.json, data.js and
//   dossier.json, so a re-run cannot leave stale asset copies behind.

import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { boardIssue, buildRadar, dataScript, parseSnapshot } from './lib/model.ts';
import { buildDossier } from './vendor/makefun-board.ts';

const here = fileURLToPath(new URL('.', import.meta.url));

const TEXT_MAX_BYTES = 65_536;
const DASHBOARD_MAX_BYTES = 4_194_304;
const DASHBOARD_MAX_FILES = 400;
const SCREENSHOT_MIN_COUNT = 3;
const SCREENSHOT_CAPS = { max: 4, max_bytes: 524_288 };
const IMAGE_NAME = /^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/;

interface EntryOptions {
  inputArg: string;
  inputFile: string;
  outputDir: string;
}

/** Return the value of --name <value> or --name=<value>, else the fallback. */
function readArg(name: string, fallback: string): string {
  const at = process.argv.indexOf(`--${name}`);
  if (at >= 0 && at + 1 < process.argv.length) return process.argv[at + 1]!;
  const withEquals = process.argv.find((a) => a.startsWith(`--${name}=`));
  return withEquals === undefined ? fallback : withEquals.slice(name.length + 3);
}

/** Resolve the snapshot path and the output directory from argv and env. */
function resolveOptions(): EntryOptions {
  const inputArg = readArg('input', '/input');
  const inputFile = inputArg.endsWith('.json') ? inputArg : join(inputArg, 'snapshot.json');
  const outputDir = readArg('output', process.env.MAKEFUN_OUTPUT_DIR ?? '/output');
  return { inputArg, inputFile, outputDir };
}

/** Fail with exit 2 when the sealed snapshot is not where the entry expects it. */
function requireSnapshotFile(inputFile: string): void {
  if (!existsSync(inputFile)) {
    process.stderr.write(`token radar: no snapshot at ${inputFile}: pass --input <snapshot.json|directory> or mount the sealed /input\n`);
    process.exit(2);
  }
}

/** Copy every regular non-dot file from `from` into `to`; return the names copied. */
function copyFiles(from: string, to: string): string[] {
  if (!existsSync(from)) return [];
  mkdirSync(to, { recursive: true });
  const copied: string[] = [];
  for (const name of readdirSync(from)) {
    if (name.startsWith('.')) continue;
    const path = join(from, name);
    if (!statSync(path).isFile()) continue;
    copyFileSync(path, join(to, name));
    copied.push(name);
  }
  return copied;
}

/** Refuse a screenshot set the dossier caps would reject. */
function requireUsableScreenshots(outDir: string, shots: string[]): void {
  if (shots.length < SCREENSHOT_MIN_COUNT) {
    process.stderr.write(`token radar: screenshots/ holds ${shots.length} image${shots.length === 1 ? '' : 's'}: hand in 3, the board, a detail view and a filtered view\n`);
    process.exit(1);
  }
  for (const name of shots) {
    if (!IMAGE_NAME.test(name)) {
      process.stderr.write(`token radar: screenshots/${name}: a name is letters, digits and . _ -, 1 to 128 characters\n`);
      process.exit(1);
    }
  }
  void outDir;
}

/** Write board.json, data.js, then the dossier; assets were copied by the caller. */
function writeOutputs(outDir: string, board: unknown[], radar: Parameters<typeof dataScript>[0]): void {
  mkdirSync(outDir, { recursive: true });
  writeFileSync(join(outDir, 'board.json'), `${JSON.stringify({ rows: board })}\n`);
  writeFileSync(join(outDir, 'data.js'), dataScript(radar));
  writeFileSync(
    join(outDir, 'dossier.json'),
    buildDossier(outDir, {
      text_max_bytes: TEXT_MAX_BYTES,
      screenshots: SCREENSHOT_CAPS,
      dashboard: { max_files: DASHBOARD_MAX_FILES, max_bytes: DASHBOARD_MAX_BYTES },
    }),
  );
}

const options = resolveOptions();
requireSnapshotFile(options.inputFile);

const snapshot = parseSnapshot(readFileSync(options.inputFile, 'utf8'));
const { board, radar } = buildRadar(snapshot);
const issue = boardIssue(board, snapshot);
if (issue !== null) {
  process.stderr.write(`token radar: the model wrote a board the gate refuses: ${issue}\n`);
  process.exit(1);
}

const dashboardCount = copyFiles(join(here, 'dashboard'), join(options.outputDir, 'dashboard')).length;
const shots = copyFiles(join(here, 'screenshots'), join(options.outputDir, 'screenshots'));
requireUsableScreenshots(options.outputDir, shots);
writeOutputs(options.outputDir, board, radar);

process.stdout.write(
  `token radar: ${snapshot.protocols.length} protocols, ${snapshot.watchlist.length} on the watchlist, ${board.length} rows scored (${radar.early_size} early, ${radar.live_size} live set aside)\n` +
    `token radar: wrote ${join(options.outputDir, 'board.json')}, ${join(options.outputDir, 'data.js')}, ${join(options.outputDir, 'dashboard')} (${dashboardCount} files), ${join(options.outputDir, 'screenshots')} (${shots.length} images) and ${join(options.outputDir, 'dossier.json')}\n`,
);
