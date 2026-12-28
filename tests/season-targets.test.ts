import assert from 'node:assert/strict';
import test from 'node:test';
import { applyStage, newBuild, setSlotStage } from '../data/index';
import { seasonStart } from '../filter/season-start';
import { seasonTargets } from '../filter/season-targets';
import { nextUpgrade } from '../filter/upgrade';
import { importWithVariants, switchVariant } from '../importers/variants';
import type { Build, SlotGoal } from '../types/index';
import paladin from './fixtures/requested-builds/maxroll-shield-of-retribution-paladin-guide.json';
import necromancer from './fixtures/requested-builds/maxroll-blood-wave-necromancer-guide.json';
import warlock from './fixtures/requested-builds/maxroll-blazing-scream-warlock-guide.json';

function start(payload: unknown = paladin) {
  const plan = seasonStart(
    applyStage(
      importWithVariants(payload, 'https://maxroll.gg/d4/planner/test').build,
      'starter',
    ),
  );
  assert.ok(plan?.kind === 'guide');
  return plan.next;
}

function change(build: Build, goal: SlotGoal) {
  const update = nextUpgrade(build, 'Boots', goal);
  if ('reason' in update) assert.fail(update.reason);
  return update.next;
}

const boots = (build: Build) =>
  seasonTargets(build).targets.find((row) => row.slot === 'Boots')!;

void test('the same item stays one goal across a temporary roll, a Unique, and a linked Mythic', () => {
  const first = start();
  const before = structuredClone(first);
  assert.deepEqual(boots(first).ids, [208264]);
  assert.equal(boots(first).name, 'Penitent Greaves');
  assert.equal(boots(first).rarity, 48);
  assert.equal(boots(first).nextRarity, 32);
  assert.equal(boots(first).alsoNeededNext, true);
  assert.deepEqual(first, before);
  const good = change(first, 'improve');
  const chase = change(good, 'chase');
  for (const build of [first, good, chase]) {
    assert.equal(boots(build).state, 'wanted');
    assert.equal(boots(build).obtained, false);
    assert.equal(boots(build).obtainedRarity, 0);
  }
  const unique = change(chase, 'found');
  const current = seasonTargets(unique);
  assert.equal(current.targets.filter((row) => row.slot === 'Boots').length, 1);
  assert.equal(
    current.next.some((row) => row.slot === 'Boots'),
    false,
  );
  assert.equal(boots(unique).state, 'improving');
  assert.equal(boots(unique).obtained, true);
  assert.equal(boots(unique).obtainedRarity, 16);
  assert.equal(boots(unique).rarity, 48);
  assert.equal(boots(unique).nextRarity, 32);
  const mythic = change(unique, 'mythic');
  assert.equal(boots(mythic).obtainedRarity, 32);
  assert.equal(boots(mythic).alsoNeededNext, false);
  assert.ok(!seasonTargets(mythic).next.some((row) => row.slot === 'Boots'));
});

void test('a confirmed ring follows its item to the other finger and counts only once', () => {
  const first = start();
  const earned = nextUpgrade(first, 'Ring 1', 'mythic');
  if ('reason' in earned) assert.fail(earned.reason);
  const linked = earned.next.variants!.entries.find(
    (v) => v.name === 'Endgame',
  )!.build!;
  const rings = linked.equipment.filter((s) => s.slot.startsWith('Ring'));
  [rings[0].slot, rings[1].slot] = [rings[1].slot, rings[0].slot];
  const remaining = () => {
    const { targets, next } = seasonTargets(earned.next);
    return [...targets.filter((t) => t.alsoNeededNext), ...next].filter(
      (t) => t.name === 'Stone of Jordan',
    );
  };
  assert.equal(remaining().length, 0, 'Ring moved to the other finger');
  Object.assign(rings[1], { ...rings[0], slot: 'Ring 1' });
  assert.equal(remaining().length, 1, 'A second ring still needs a drop');
});

void test('Done for now preserves ownership and never awards a drop', () => {
  const first = start();
  for (const build of [first, change(first, 'mythic')]) {
    const paused = change(build, 'pause');
    assert.equal(boots(paused).state, 'paused');
    assert.equal(boots(paused).obtained, boots(build).obtained);
    assert.equal(boots(paused).canUpdate, true);
    assert.deepEqual(boots(change(paused, 'resume')), boots(build));
  }
});

void test('a changed weapon layout shows the linked item without offering an update to the wrong slot', () => {
  const build = start(necromancer);
  const linked = build.variants!.entries.find(
    (e) => e.name === build.journey!.linked,
  )!;
  const weapon = linked.build!.equipment.find(
    (s) => s.slot === 'Two-handed weapon',
  )!;
  assert.ok(!seasonTargets(build).next.some((row) => row.name === 'Insight'));
  assert.deepEqual(weapon.specificIds, [2686149]);
  weapon.specificIds = [1220208];
  const plan = seasonTargets(build);
  const scythe = plan.next.find((row) => row.name === 'Bloodless Scream');
  assert.equal(scythe?.slot, 'Two-handed weapon');
  assert.equal(scythe.canUpdate, false);
  assert.ok(scythe.ids.length);
  assert.equal(
    plan.targets.filter((row) => row.name === "Kessime's Legacy").length,
    1,
  );
  const switched = seasonTargets(switchVariant(build, linked.id));
  assert.equal(switched.next.length, 0);
  assert.ok(switched.targets.some((t) => t.name === 'Bloodless Scream'));
  build.variants!.entries.push({ ...linked, id: 'other' });
  assert.deepEqual(seasonTargets(build).next, []);
  assert.ok(!seasonTargets(build).targets.some((t) => t.alsoNeededNext));
});

void test('a starter and a linked off-hand can be different items in one slot', () => {
  const build = start(warlock);
  const item = build.equipment.find((s) => s.slot === 'Off-hand')!;
  assert.deepEqual(
    seasonTargets(build)
      .targets.filter((t) => t.slot === 'Off-hand')
      .map((t) => t.name),
    ['Infernal Homunculus'],
  );
  assert.deepEqual(item.specificIds, [2685416]);
  item.typeIds = [446826];
  item.specificIds = [2549232];
  const plan = seasonTargets(build);
  const offHand = plan.targets.filter((row) => row.slot === 'Off-hand');
  assert.equal(offHand.length, 2);
  assert.equal(
    offHand.find((row) => row.alsoNeededNext)?.name,
    'Infernal Homunculus',
  );
  assert.equal(offHand.find((row) => !row.alsoNeededNext)?.name, 'Eye of Baal');
  assert.ok(!plan.next.some((row) => row.slot === 'Off-hand'));
  assert.equal(
    offHand.find((row) => row.canUpdate)?.name,
    'Infernal Homunculus',
  );
  assert.equal(offHand.find((row) => !row.alsoNeededNext)?.canUpdate, false);
});

void test('a tighter affix filter or either-quality threshold is not a confirmed find', () => {
  const first = start();
  const improved = setSlotStage(first, 'Gloves', 'greater');
  const gloves = seasonTargets(improved).targets.find(
    (row) => row.slot === 'Gloves',
  );
  assert.equal(gloves?.state, 'improving');
  assert.equal(gloves.obtained, false);
  const slot = first.equipment.find((s) => s.slot === 'Boots')!;
  slot.specificIds = [208264];
  slot.rarity = 48;
  slot.minGreater = 1;
  slot.obtained = true;
  delete slot.watch;
  assert.equal(boots(first).state, 'improving');
  assert.equal(boots(first).obtained, false);
  assert.equal(boots(first).nextRarity, 32);
  slot.typeIds = [first.equipment.find((s) => s.slot === 'Gloves')!.typeIds[0]];
  assert.equal(boots(first), undefined);
  assert.ok(seasonTargets(first).skipped.includes('Boots'));
});

void test('ordinary targets remain available and unsupported or disabled targets earn no progress', () => {
  assert.deepEqual(seasonTargets(newBuild()).targets, []);
  const build = start();
  build.equipment = build.equipment.filter((s) =>
    ['Gloves', 'Helm', 'Pants', 'Ring 1', 'Seal'].includes(s.slot),
  );
  delete build.journey;
  const get = (name: string) => build.equipment.find((s) => s.slot === name)!;
  get('Pants').enabled = false;
  get('Helm').unresolved = ['Unknown roll'];
  get('Ring 1').watch!.specificIds = [208264];
  get('Seal').specificIds = [2622265, 2684354];
  get('Seal').rarity = 48;
  const plan = seasonTargets(build);
  assert.deepEqual(plan.skipped, ['Helm', 'Ring 1', 'Seal']);
  assert.deepEqual(
    plan.targets.map((t) => t.label),
    ['Gloves'],
  );
  assert.equal(plan.targets[0].canUpdate, true);
  assert.deepEqual(plan.targets[0].ids, []);
  assert.equal(plan.targets[0].obtained, false);
  build.unmatched = 'hide';
  assert.equal(seasonTargets(build).targets[0].canUpdate, false);
});
