/** Regulations: what each allows, teams carrying theirs, and a gameplan never mixing two. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as calc from '@smogon/calc';
import { buildExport, mergeImport, readExport, readLibrary, readTeamFields } from '../src/domain/codec.ts';
import { copyTeamTo, newNode, newPlan, newTeam, opponentProblems, regulationChangeBlockers } from '../src/domain/model.ts';
import { currentRegulation, illegalIn, isPast, itemAllowed, REGULATIONS, regulationInFormat, regulationOf, speciesAllowed } from '../src/domain/regulation.ts';
import { parseShowdown } from '../src/domain/showdown.ts';
import { teamIssues } from '../src/domain/team-check.ts';
import type { CalcLib } from '../src/domain/simulation/calc-types.ts';
import { createEngine } from '../src/domain/simulation/engine.ts';
import type { Library } from '../src/domain/types.ts';

const MC = regulationOf('MC');
const MD = regulationOf('MD');
const HEATRAN = 'Heatran @ Heatranite\nAbility: Flash Fire\n- Protect\n\nIncineroar @ Sitrus Berry\nAbility: Intimidate\n- Fake Out';
const CLEAN = 'Incineroar @ Sitrus Berry\nAbility: Intimidate\n- Fake Out';

test('every species and item a regulation adds is in the calculator, by the name it uses', () => {
  const dex = createEngine(calc as unknown as CalcLib).dex();
  for (const r of REGULATIONS) {
    for (const s of r.added.species) assert.ok(dex.findSpecies(s)?.name === s, `${r.label}: ${s}`);
    for (const i of r.added.items) assert.ok(dex.findItem(i)?.name === i, `${r.label}: ${i}`);
  }
});

test('Reg M-C doesn\'t allow what M-D added; M-D allows both', () => {
  for (const s of ['Heatran', 'Heatran-Mega', 'Tatsugiri-Droopy', 'Greninja-Bond']) {
    assert.equal(speciesAllowed(MC, s), false, s);
    assert.equal(speciesAllowed(MD, s), true, s);
  }
  for (const s of ['Greninja', 'Greninja-Mega', 'Incineroar']) assert.equal(speciesAllowed(MC, s), true, s);
  assert.equal(itemAllowed(MC, 'Choice Specs'), false);
  assert.equal(itemAllowed(MD, 'Choice Specs'), true);
  assert.equal(itemAllowed(MC, 'Sitrus Berry'), true);
  assert.deepEqual(illegalIn(MC, { species: 'Heatran', item: 'Heatranite' }).map((x) => x.field), ['species', 'item']);
  assert.match(illegalIn(MC, { species: 'Heatran', item: '' })[0]!.text, /Heatran isn't allowed in Reg M-C \(from Reg M-D\)/);
});

test('the current regulation goes by date; a replay\'s format names its regulation', () => {
  assert.equal(currentRegulation(new Date('2026-11-20T12:00:00Z')).id, 'MC');
  assert.equal(currentRegulation(new Date('2026-12-21T12:00:00Z')).id, 'MD');
  assert.equal(regulationInFormat('[Gen 9 Champions] VGC 2026 Reg M-D'), 'MD');
  // The names shown follow the same format, so they read back as their own regulation.
  assert.equal(regulationOf('MD').label, '[Champions] VGC 2026 Reg M-D');
  for (const r of REGULATIONS) assert.equal(regulationInFormat(r.label), r.id);
  assert.equal(regulationInFormat('gen9championsvgc2026regmc'), 'MC');
  assert.equal(regulationInFormat('[Gen 9] VGC 2025 Reg H'), null);
});

test('team cards show what the team\'s regulation doesn\'t allow', () => {
  const mons = parseShowdown(HEATRAN);
  assert.deepEqual(teamIssues(mons, null, MC)[0]!.map((i) => i.field), ['species', 'item']);
  assert.deepEqual(teamIssues(mons, null, MD)[0], []);
  assert.deepEqual(teamIssues(mons, null)[0], [], 'no regulation, no check');
});

test('a gameplan\'s opponent must fit its team\'s regulation, and a team can\'t move to one its opponents break', () => {
  const team = newTeam('Rain', '', 'MC');
  assert.match(opponentProblems(team, parseShowdown(HEATRAN)).join(), /Heatran isn't allowed in Reg M-C/);
  assert.deepEqual(opponentProblems(team, parseShowdown(CLEAN)), []);

  const md = newTeam('Sun', '', 'MD');
  md.plans.push(newPlan('vs Heatran', HEATRAN), newPlan('vs Incineroar', CLEAN));
  const blockers = regulationChangeBlockers(md, 'MC');
  assert.equal(blockers.length, 1);
  assert.match(blockers[0]!, /^“vs Heatran”: Heatran isn't allowed/);
  assert.deepEqual(regulationChangeBlockers(newTeam('x', HEATRAN, 'MD'), 'MC'), [], 'its own Pokémon don\'t block (they show as issues)');
});

test('new teams get today\'s regulation; saved teams without one are Reg M-C', () => {
  assert.equal(newTeam().regulation, currentRegulation().id);
  const lib = readLibrary({ schemaVersion: 1, teams: [{ id: 't', name: 'Old', paste: '', plans: [] }, { id: 'u', name: 'New', paste: '', regulation: 'MD', plans: [] }] });
  assert.deepEqual(lib.teams.map((t) => t.regulation), ['MC', 'MD']);
  assert.equal(readTeamFields({ name: 'x', paste: '', regulation: 'MD' }).regulation, 'MD');
  assert.equal(readTeamFields({ name: 'x', paste: '', regulation: 'ZZ' }).regulation, 'MC');
});

test('exports carry each team\'s regulation; old files name one for all their teams', () => {
  const lib: Library = { teams: [newTeam('A', '', 'MD'), newTeam('B', '', 'MC')] };
  const file = buildExport(lib, { type: 'all' });
  assert.deepEqual(file.teams.map((t) => t.regulation), ['MD', 'MC']);
  assert.deepEqual(readExport(JSON.parse(JSON.stringify(file))).teams.map((t) => t.regulation), ['MD', 'MC']);

  const old = readExport({ format: file.format, version: 1, regulation: 'MD', teams: [{ name: 'Old', paste: '', plans: [] }] });
  assert.equal(old.teams[0]!.regulation, 'MD');
  assert.equal(old.regulationWarning, null);
  const unknown = readExport({ format: file.format, version: 1, teams: [{ name: 'Z', paste: '', regulation: 'MZ', plans: [] }] });
  assert.equal(unknown.teams[0]!.regulation, 'MC');
  assert.match(unknown.regulationWarning ?? '', /MZ isn't supported/);
});

test('importing gameplans into a team of the same name only when the regulation matches too', () => {
  const lib: Library = { teams: [newTeam('Rain', '', 'MC')] };
  const md = newTeam('Rain', '', 'MD');
  md.plans.push(newPlan('vs Heatran', HEATRAN));
  const summary = mergeImport(lib, { teams: [md], regulationWarning: null });
  assert.equal(summary.newTeams, 1, 'a new Reg M-D team, not the Reg M-C one');
  assert.equal(lib.teams[0]!.plans.length, 0);
  const mc = newTeam('rain', '', 'MC');
  mc.plans.push(newPlan('vs Incineroar', CLEAN));
  assert.equal(mergeImport(lib, { teams: [mc], regulationWarning: null }).newTeams, 0);
  assert.equal(lib.teams[0]!.plans.length, 1);
});

test('a regulation is past from the day after it ends', () => {
  assert.equal(isPast(MC, new Date('2026-12-01T23:00:00Z')), false);
  assert.equal(isPast(MC, new Date('2026-12-02T00:00:00Z')), true);
});

test('copying a team to another regulation keeps the original, and leaves out gameplans it doesn\'t allow', () => {
  const team = newTeam('Sun', HEATRAN, 'MD');
  const ok = newPlan('vs Fine', CLEAN);
  ok.tabs[0]!.children.push(newNode({ title: 'T1' }));
  team.plans.push(ok, newPlan('vs Heatran', HEATRAN));
  const before = structuredClone(team);

  const copy = copyTeamTo(team, 'MC');
  assert.deepEqual(team, before);
  assert.deepEqual([copy.name, copy.paste, copy.regulation], ['Sun', HEATRAN, 'MC'], 'its own Pokémon all stay');
  assert.deepEqual(copy.plans.map((p) => p.name), ['vs Fine']);
  assert.equal(copy.plans[0]!.tabs[0]!.children[0]!.title, 'T1');
  assert.notEqual(copy.id, team.id);
  assert.notEqual(copy.plans[0]!.id, ok.id);
  assert.notEqual(copy.plans[0]!.tabs[0]!.children[0]!.id, ok.tabs[0]!.children[0]!.id);

  assert.equal(copyTeamTo(copy, 'MD').plans.length, 1);
});
