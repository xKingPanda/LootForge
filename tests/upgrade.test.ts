import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import {
  affixes,
  applyStage,
  newBuild,
  setSlotStage,
  uniques,
} from '../data/index';
import { decode, validatedCode } from '../filter/codec';
import { compile } from '../filter/compiler';
import { outcome } from '../filter/export-check';
import { manualSetup } from '../filter/manual-setup';
import { partialHighlights } from '../filter/partial';
import { targetSample } from '../filter/sample';
import { goalName, goalOptions } from '../filter/slot-goals';
import { nextUpgrade, recoloredSlots } from '../filter/upgrade';
import { planUpgrades } from '../filter/upgrade-plan';
import { importWithVariants, switchVariant } from '../importers/variants';
import type { Build } from '../types/index';

const slot = (b: Build, name = 'Ring 1') =>
  b.equipment.find((s) => s.slot === name)!;

function ringBuild(count = 4) {
  const base = newBuild('Necromancer');
  slot(base).affixes = [
    'Maximum Life',
    'Critical Strike Chance',
    'Critical Strike Damage',
    'Attack Speed',
  ]
    .slice(0, count)
    .map((name) => ({
      id: affixes.find((a) => a.scope === 'gear' && a.name === name)!.id,
      greater: false,
    }));
  slot(base, 'Boots').baseSelected = true;
  return applyStage(base, 'starter', 'show');
}

function offer(b: Build, name = 'Ring 1') {
  const result = nextUpgrade(b, name);
  if ('reason' in result) assert.fail(result.reason);
  return result;
}

function rules(build: Build) {
  const compiled = compile(build);
  assert.deepEqual(compiled.errors, []);
  return decode(validatedCode(compiled.filter)).rules;
}

void test('a gear upgrade follows the item pin and shows a real near miss in the copied output', () => {
  const b = setSlotStage(
    applyStage(ringBuild(), 'greater', 'dim'),
    'Ring 1',
    'starter',
  );
  const item = slot(b);
  item.behavior = 'highlight';
  item.minPower = 800;
  item.priority = 2;
  item.affixes[2].mode = 'ignored';
  item.affixes[3].greater = true;
  const original = structuredClone(b);
  const { next, sample, before, after, hit, previousCount, missDrop, hitDrop } =
    offer(b);
  assert.deepEqual(b, original);
  assert.deepEqual(next, setSlotStage(original, 'Ring 1', 'gaps'));
  assert.equal(slot(next).minimum, 2);
  assert.match(sample, /Ring.*Power.*No GA/);
  assert.equal(previousCount, rules(b).length);
  assert.equal(before.appearance, 'Highlighted');
  assert.match(before.first, /^#\d+ · /);
  assert.equal(after.appearance, 'Shown');
  assert.match(after.first, /Show other target types/);
  assert.equal(hit.result.appearance, 'Highlighted');
  assert.deepEqual(outcome(rules(b), missDrop), before);
  assert.deepEqual(outcome(rules(next), missDrop), after);
  assert.deepEqual(outcome(rules(next), hitDrop), hit.result);
  assert.equal(
    hit.sample,
    sample.replace(' · No GA', ', Maximum Life · No GA'),
  );
  const drop = { ...targetSample(item), greater: [] };
  const miss = { ...drop, affixes: [item.affixes[0].id] };
  assert.equal(outcome(rules(b), miss).appearance, 'Highlighted');
  assert.equal(outcome(rules(next), miss).appearance, 'Shown');
  assert.equal(outcome(rules(next), drop).appearance, 'Highlighted');
});

void test('one-stat targets skip an unchanged minimum and can still advance through the two GA gates', () => {
  const b = ringBuild(1);
  const ancestral = offer(b);
  assert.equal(slot(ancestral.next).stageOverride, 'ancestral');
  assert.match(ancestral.sample, /Non-Ancestral/);
  const greater = offer(ancestral.next);
  assert.equal(slot(greater.next).stageOverride, 'greater');
  assert.match(greater.sample, /No GA/);
  const final = offer(greater.next);
  assert.equal(slot(final.next).stageOverride, 'final');
  assert.match(final.sample, /1 GA/);
  assert.doesNotMatch(final.sample, /-1/);
  assert.ok('reason' in nextUpgrade(final.next, 'Ring 1'));
  const dim = offer(applyStage(b, 'starter', 'dim'));
  assert.equal(dim.after.appearance, 'Dimmed');
});

void test('a second ring can mask all lost highlights despite a changed first ring threshold', () => {
  const b = ringBuild();
  slot(b, 'Ring 2').baseSelected = true;
  const proposed = setSlotStage(b, 'Ring 1', 'gaps');
  assert.notDeepEqual(rules(b), rules(proposed));
  const blocked = nextUpgrade(b, 'Ring 1');
  assert.ok('reason' in blocked);
  const drop = {
    ...targetSample(slot(b)),
    affixes: [slot(b).affixes[0].id],
    greater: [],
  };
  const actual = outcome(rules(proposed), drop);
  assert.equal(actual.appearance, 'Highlighted');
  assert.deepEqual(blocked.overlap, {
    slot: 'Ring 2',
    sample: 'Legendary Ring · Maximum Life · No GA',
    rule: actual.first,
    stage: 'Fill gaps',
  });
  const isolated = (name: string) =>
    outcome(manualSetup(proposed, name).filter.rules, drop).appearance;
  assert.equal(isolated('Ring 1'), 'Show normally');
  assert.equal(isolated('Ring 2'), 'Highlighted');
});

void test('a higher priority ring can make the entire proposed partial export identical', () => {
  const b = ringBuild();
  Object.assign(slot(b, 'Ring 2'), { baseSelected: true, priority: 10 });
  slot(b, 'Boots').unresolved = ['Unknown guide stat'];
  const proposed = setSlotStage(b, 'Ring 1', 'gaps');
  assert.equal(manualSetup(b, null).code, manualSetup(proposed, null).code);
  const blocked = nextUpgrade(b, 'Ring 1');
  assert.ok('reason' in blocked);
  assert.equal(blocked.overlap?.slot, 'Ring 2');
  assert.equal(blocked.overlap?.stage, 'Fill gaps');
  assert.match(blocked.overlap!.rule, /^#1 · /);
});

void test('a global Unique color that survives removing a matching peer is not attributed to the peer', () => {
  const b = ringBuild();
  const unique = uniques.find(
    (u) => u.name === "Mother's Embrace" && u.typeId === slot(b).typeIds[0],
  )!;
  for (const name of ['Ring 1', 'Ring 2']) {
    slot(b, name).specificIds = unique.ids;
    slot(b, name).rarity = 16;
  }
  const peer = nextUpgrade(b, 'Ring 1');
  assert.ok('reason' in peer && peer.overlap?.slot === 'Ring 2');
  b.colors = { unique: '#ff7700' };
  const ambiguous = nextUpgrade(b, 'Ring 1');
  assert.ok('reason' in ambiguous);
  assert.equal(ambiguous.overlap, undefined);
});

void test('a blocked rarity change does not suppress the next effective stat upgrade', () => {
  const b = applyStage(ringBuild(), 'leveling', 'show');
  Object.assign(slot(b, 'Ring 2'), { baseSelected: true, rarity: 4 });
  const proposal = offer(b);
  assert.equal(slot(proposal.next).stageOverride, 'gaps');
  assert.equal(proposal.missDrop.rarity, 8);
});

void test('a shared stat does not mask an upgrade for other combinations on the first ring', () => {
  const b = applyStage(ringBuild(), 'gaps', 'show');
  slot(b, 'Ring 2').affixes = [slot(b).affixes[0]];
  slot(b, 'Ring 2').minimum = 1;
  const { sample, next } = offer(b);
  assert.equal(slot(next).stageOverride, 'ancestral');
  assert.doesNotMatch(sample, /Maximum Life/);
  assert.match(sample, /Critical Strike Chance, Critical Strike Damage/);
  const shared = targetSample(slot(b, 'Ring 2'));
  assert.equal(outcome(rules(next), shared).appearance, 'Highlighted');
});

void test('partial plans only advance ready targets and keep the same skipped slots', () => {
  const b = ringBuild();
  slot(b, 'Boots').unresolved = ['Unknown guide stat'];
  assert.ok('reason' in nextUpgrade(b, 'Boots'));
  const next = offer(b).next;
  const partial = partialHighlights(next);
  assert.deepEqual(partial?.skipped, ['Boots']);
  assert.deepEqual(slot(next, 'Boots'), slot(b, 'Boots'));
  assert.equal(slot(next).stageOverride, 'gaps');
});

void test('gear upgrades never override Hide, manual requirements, missing targets or invalid builds', () => {
  const b = ringBuild();
  for (const name of ['Seal', 'Charm 1', 'Helm', 'Ring 3'])
    assert.ok('reason' in nextUpgrade(b, name));
  for (const change of [
    { enabled: false },
    { minimum: 3 },
    { greater: 1 },
    { ancestral: true },
    { minGreater: 1 },
  ]) {
    const custom = structuredClone(b);
    Object.assign(slot(custom), change);
    assert.ok('reason' in nextUpgrade(custom, 'Ring 1'));
  }
  slot(b).affixes[0].mode = 'required';
  assert.ok('reason' in nextUpgrade(b, 'Ring 1'));
  for (const build of [
    applyStage(b, 'starter', 'hide'),
    { ...ringBuild(), protectGA: false },
    newBuild(),
  ])
    assert.ok('reason' in nextUpgrade(build, 'Ring 1'));
});

function profile(slug: string, name: string) {
  const file =
    'tests/fixtures/requested-builds/maxroll-' + slug + '-guide.json';
  const { build } = importWithVariants(
    JSON.parse(readFileSync(file, 'utf8')),
    'https://maxroll.gg/diablo-4/builds/test',
  );
  const entry = build.variants!.entries.find((e) => e.name === name)!;
  return applyStage(switchVariant(build, entry.id), 'greater', 'show');
}

function enigmaGuide() {
  const build = applyStage(
    profile('shield-of-retribution-paladin', 'Endgame'),
    'starter',
  );
  const chest = slot(build, 'Chest Armor');
  assert.deepEqual(chest.specificIds, [2676290]);
  return { build, chest };
}

void test('disabled gear cannot be updated, resumed or counted as the last active target', () => {
  const { build, chest } = enigmaGuide();
  assert.deepEqual(goalOptions(build, chest), []);
  assert.equal(goalName(chest), undefined);
  assert.ok('reason' in nextUpgrade(build, chest.slot, 'found'));
  assert.deepEqual(slot(offer(build, 'Gloves').next, chest.slot), chest);
  build.equipment = [chest, slot(build, 'Gloves')];
  assert.deepEqual(nextUpgrade(build, 'Gloves', 'pause'), {
    reason: 'Keep at least one active target in your filter.',
  });
  Object.assign(chest, { enabled: false, paused: true });
  assert.deepEqual(goalOptions(build, chest), []);
  assert.ok('reason' in nextUpgrade(build, chest.slot, 'resume'));
});

void test('a disabled watch leaves ordinary upgrades and pause available on the base', () => {
  const { build, chest } = enigmaGuide();
  chest.watch = {
    specificIds: chest.specificIds,
    typeIds: chest.typeIds,
    rarity: 32,
  };
  chest.specificIds = [];
  chest.rarity = 8;
  assert.deepEqual(goalOptions(build, chest), ['improve', 'final', 'pause']);
  assert.ok('reason' in nextUpgrade(build, chest.slot, 'chase'));
  const { next, hitDrop, exportPlan } = offer(build, chest.slot);
  assert.deepEqual(slot(next, chest.slot).watch, chest.watch);
  assert.equal(slot(exportPlan.preview, chest.slot).watch, undefined);
  assert.equal(
    outcome(decode(exportPlan.code).rules, hitDrop).appearance,
    'Highlighted',
  );
});

void test('a surviving watch can be found without losing the original item for Undo', () => {
  const { build, chest } = enigmaGuide();
  const live = uniques.find(
    (u) => u.typeId === chest.typeIds[0] && u.name === "Tyrael's Might",
  )!;
  chest.watch = { specificIds: live.ids, typeIds: chest.typeIds, rarity: 32 };
  assert.equal(goalName(chest), live.name);
  assert.deepEqual(goalOptions(build, chest), ['found', 'pause']);
  assert.ok('reason' in nextUpgrade(build, chest.slot, 'improve'));
  const original = structuredClone(chest);
  const plan = planUpgrades(build, [chest.slot], [], { [chest.slot]: 'found' });
  if ('reason' in plan) assert.fail(plan.reason);
  const [change] = plan.changes;
  assert.deepEqual(change.item, original);
  assert.deepEqual(change.target.specificIds, live.ids);
  assert.equal(change.target.minGreater, 1);
  const copied = decode(plan.exportPlan.code).rules;
  assert.equal(outcome(copied, change.hitDrop).appearance, 'Highlighted');
  assert.notEqual(outcome(copied, change.missDrop).appearance, 'Highlighted');
});

void test('gear upgrades report automatic recolors and stop at a fixed 25-rule budget', () => {
  const guide = profile('blazing-scream-warlock', 'Endgame');
  guide.highlighting = { style: 'classic' };
  const proposal = offer(guide, 'Helm');
  const original = manualSetup(guide, null);
  const before = decode(original.code).rules;
  const after = decode(proposal.exportPlan.code).rules;
  const affected = guide.equipment.filter((s) => {
    if (!s.enabled || s.slot === 'Helm') return false;
    const drop = targetSample(s);
    const left = outcome(before, drop);
    const right = outcome(after, drop);
    return (
      left.appearance === 'Highlighted' &&
      right.appearance === 'Highlighted' &&
      left.color !== right.color
    );
  });
  assert.ok(
    affected.length,
    'The test guide must exercise a real color change.',
  );
  for (const item of affected) {
    assert.ok(proposal.recolored.includes(item.slot), item.slot);
    assert.deepEqual(slot(proposal.next, item.slot), item);
    assert.deepEqual(
      recoloredSlots(original, proposal.exportPlan, ['Helm', item.slot]),
      proposal.recolored.filter((name) => name !== item.slot),
    );
  }
  const b = profile('shield-of-retribution-paladin', 'Starter');
  b.highlighting = { enabled: true, levels: [1, 2, 3, 4] };
  assert.equal(rules(b).length, 25);
  const blocked = nextUpgrade(b, 'Chest Armor');
  assert.ok('reason' in blocked);
  assert.match(blocked.reason, /26 rules/);
});
