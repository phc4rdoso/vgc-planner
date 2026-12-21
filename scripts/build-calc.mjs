// Builds @smogon/calc from a pinned commit of github.com/smogon/damage-calc and packs it into vendor/, so the app can
// use calculator updates (a new Pokémon Champions regulation) before they reach npm. npm can't install the package
// straight from GitHub: it lives in the repository's calc/ folder.
//
// Usage: change COMMIT below, run `npm run build-calc` (needs network and tar), then point package.json's
// "@smogon/calc" at the file it prints and run `npm install`. Once npm has a release with the same data, go back to
// the npm version and delete vendor/.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

/** Regulation M-D (smogon/damage-calc#866, merged 2026-12-04) on master. */
const COMMIT = '91e207f2a7f646aa1f3d83053c48431aec062a2a';
const REPO = 'smogon/damage-calc';
const OUT_DIR = resolve('vendor');

const short = COMMIT.slice(0, 7);
const work = mkdtempSync(join(tmpdir(), 'smogon-calc-'));
const run = (cmd, args, cwd) => execFileSync(cmd, args, { cwd, stdio: 'inherit' });
// npm itself, run by Node (no shell, which Windows would need for npm.cmd). `npm run` sets npm_execpath.
const npmCli = process.env.npm_execpath;
if (!npmCli) throw new Error('Run this through npm: npm run build-calc');
const runNpm = (args, cwd) => run(process.execPath, [npmCli, ...args], cwd);

try {
  const url = `https://codeload.github.com/${REPO}/tar.gz/${COMMIT}`;
  console.log(`Downloading ${url}`);
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${url}: ${res.status}`);
  const archive = join(work, 'src.tar.gz');
  writeFileSync(archive, Buffer.from(await res.arrayBuffer()));
  run('tar', ['-xzf', 'src.tar.gz'], work);

  const root = join(work, readdirSync(work).find((d) => d.startsWith('damage-calc-')));
  const calc = join(root, 'calc');

  // Its own dependencies (TypeScript...) at the versions its lock file pins; no install scripts.
  runNpm(['ci', '--ignore-scripts', '--no-audit', '--no-fund'], calc);
  runNpm(['exec', '--', 'tsc', '-p', '.'], calc);

  // Ship the compiled code and its sources, as the npm release does (calc/.gitignore leaves dist/ out otherwise).
  writeFileSync(join(calc, '.npmignore'), ['node_modules/', '.tsbuildinfo', '.eslintcache', 'eslint-cache/', 'coverage/', ''].join('\n'));
  const pkg = JSON.parse(readFileSync(join(calc, 'package.json'), 'utf8'));
  pkg.version = `${pkg.version}-git.${short}`;
  delete pkg.scripts;
  delete pkg.devDependencies;
  writeFileSync(join(calc, 'package.json'), `${JSON.stringify(pkg, null, 2)}\n`);
  runNpm(['pack', '--ignore-scripts', '--pack-destination', work], calc);

  const packed = readdirSync(work).find((f) => f.endsWith('.tgz'));
  mkdirSync(OUT_DIR, { recursive: true });
  const name = `smogon-calc-${short}.tgz`;
  for (const old of readdirSync(OUT_DIR)) if (/^smogon-calc-.*\.tgz$/.test(old) && old !== name) rmSync(join(OUT_DIR, old));
  renameSync(join(work, packed), join(OUT_DIR, name));
  const sha = createHash('sha256').update(readFileSync(join(OUT_DIR, name))).digest('hex');
  console.log(`\nvendor/${name} (sha256 ${sha})`);
  console.log(`package.json: "@smogon/calc": "file:vendor/${name}", then npm install`);
} finally {
  rmSync(work, { recursive: true, force: true });
}
