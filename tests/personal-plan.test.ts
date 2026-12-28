import assert from 'node:assert/strict';
import test from 'node:test';
import { applyStage } from '../data/index';
import { decode } from '../filter/codec';
import { outcome } from '../filter/export-check';
import { farmingPlan } from '../filter/farming-plan';
import { manualSetup } from '../filter/manual-setup';
import type { Drop } from '../filter/preview';
import { targetSample } from '../filter/sample';
import { nextUpgrade } from '../filter/upgrade';
import { planUpgrades } from '../filter/upgrade-plan';
import { importWithVariants } from '../importers/variants';
import type { Build, SlotGoals } from '../types/index';
import shield from './fixtures/requested-builds/maxroll-shield-of-retribution-paladin-guide.json';

const paladin = () =>
  applyStage(
    importWithVariants(shield, 'https://maxroll.gg/d4/planner/test#1').build,
    'starter',
  );
const item = (b: Build, slot: string) =>
  b.equipment.find((s) => s.slot === slot)!;
const watch = () => ({ typeIds: [446832], specificIds: [208264], rarity: 48 });

function verify(b: Build, goals: SlotGoals) {
  const before = structuredClone(b);
  const slots = Object.keys(goals);
  const plan = planUpgrades(b, slots, [], goals);
  if ('reason' in plan) assert.fail(plan.slot + ' ' + plan.reason);
  assert.deepEqual(b, before);
  const left = decode(manualSetup(b, null).code).rules;
  const { rules } = decode(plan.exportPlan.code);
  assert.ok(rules.length <= 25 && !rules.some((r) => r.visibility === 3));
  assert.equal(plan.changes.length, slots.length);
  for (const c of plan.changes) {
    assert.equal(c.goal, goals[c.item.slot]);
    assert.deepEqual(c.before, outcome(left, c.missDrop));
    assert.deepEqual(c.after, outcome(rules, c.missDrop));
    assert.equal(c.before.appearance === 'Highlighted', c.goal !== 'resume');
    assert.equal(c.after.appearance === 'Highlighted', c.goal === 'resume');
    assert.deepEqual(c.hit.result, outcome(rules, c.hitDrop));
    assert.equal(c.hit.result.appearance, 'Highlighted');
  }
  for (const s of b.equipment)
    if (!slots.includes(s.slot)) assert.deepEqual(item(plan.next, s.slot), s);
  return plan;
}

void test('finding a watched Unique retires temporary gear and keeps both a GA upgrade and a Mythic, even after chasing', () => {
  const b = paladin();
  item(b, 'Boots').watch = watch();
  const chase = nextUpgrade(b, 'Boots', 'chase');
  if ('reason' in chase) assert.fail(chase.reason);
  for (const previous of [b, chase.next]) {
    const offer = verify(previous, { Boots: 'found' });
    const target = item(offer.next, 'Boots');
    assert.ok(target.obtained && target.linkedTarget);
    const { rules } = decode(offer.exportPlan.code);
    const d = { ...targetSample(item(b, 'Boots')), greater: [] };
    const named = { ...d, uniqueId: 208264, rarity: 16, affixes: [] };
    const hit = (drop: Drop) =>
      outcome(rules, drop).appearance === 'Highlighted';
    assert.ok(!hit(d) && !hit(named));
    assert.ok(hit({ ...named, ancestral: true, greater: [-1], affixes: [-1] }));
    assert.ok(hit({ ...named, ancestral: true, rarity: 32 }));
    assert.ok(!hit({ ...named, ancestral: true, rarity: 32, uniqueId: -1 }));
    assert.ok('reason' in nextUpgrade(offer.next, 'Boots', 'chase'));
    let progression = offer.next;
    for (const count of [2, 3, 4]) {
      progression = verify(progression, { Boots: 'found' }).next;
      assert.equal(item(progression, 'Boots').minGreater, count);
      assert.equal(item(progression, 'Boots').watch?.rarity, 32);
    }
    assert.ok('reason' in nextUpgrade(progression, 'Boots', 'found'));
    const tighter = verify(offer.next, { Boots: 'final' });
    assert.equal(item(tighter.next, 'Boots').minGreater, 2);
    assert.equal(item(tighter.next, 'Boots').watch?.rarity, 32);
  }
});

void test('direct named gear keeps its exact stats and asks for one more GA, even on an already pinned slot', () => {
  const b = paladin();
  const s = item(b, 'Boots');
  Object.assign(s, {
    ...watch(),
    rarity: 16,
    quality: 'unique',
    stageOverride: 'greater',
    minimum: 2,
    minGreater: 1,
    ancestral: true,
  });
  const next = verify(b, { Boots: 'found' }).next;
  assert.deepEqual(item(next, 'Boots'), {
    ...s,
    obtained: true,
    minGreater: 2,
  });
  s.minGreater = 4;
  assert.ok('reason' in nextUpgrade(b, 'Boots', 'found'));
});

void test('pause and resume preserve exact settings and actual highlights on ordinary gear, a Charm and a Seal', () => {
  const b = paladin();
  item(b, 'Boots').watch = watch();
  item(b, 'Seal').minPower = 750;
  const charm = b.equipment.find(
    (s) => s.slot.startsWith('Charm') && s.enabled,
  )!;
  for (const slot of ['Boots', charm.slot, 'Seal']) {
    const paused = verify(b, { [slot]: 'pause' }).next;
    assert.deepEqual(item(paused, slot), {
      ...item(b, slot),
      enabled: false,
      paused: true,
    });
    const restored = verify(paused, { [slot]: 'resume' });
    assert.deepEqual(restored.next, b);
    assert.equal(restored.exportPlan.code, manualSetup(b, null).code);
  }
});

void test('mixed goals share one checked code, and invalid or conflicting choices never commit silently', () => {
  const b = paladin();
  item(b, 'Boots').watch = watch();
  const goals = { Boots: 'found', Helm: 'final', Gloves: 'pause' } as const;
  const batch = verify(b, goals);
  assert.equal(item(batch.next, 'Helm').stageOverride, 'final');
  const mixed = verify(batch.next, { Gloves: 'resume', Boots: 'pause' });
  assert.equal(item(mixed.next, 'Boots').obtained, true);
  assert.deepEqual(item(mixed.next, 'Gloves'), item(b, 'Gloves'));
  const reduced = farmingPlan(b, ['Helm', 'Boots'], [], {
    Helm: 'resume',
    Boots: 'found',
  });
  assert.equal(reduced.held[0]?.slot, 'Helm');
  assert.ok(item(reduced.offer!.next, 'Boots').obtained);
  assert.ok(
    'reason' in planUpgrades(b, ['Boots'], ['Boots'], { Boots: 'found' }),
  );
  assert.ok(!farmingPlan(b, ['Boots'], [], { Helm: 'final' }).offer);
  assert.ok(
    !farmingPlan(b, ['Boots'], [], { Boots: 'invalid' } as unknown as SlotGoals)
      .offer,
  );
  assert.ok(
    !farmingPlan({ ...b, unmatched: 'hide' }, ['Boots'], [], { Boots: 'pause' })
      .offer,
  );
  const only = { ...b, equipment: [item(b, 'Boots')] };
  assert.ok(!farmingPlan(only, ['Boots'], [], { Boots: 'pause' }).offer);
});
void test('a Mythic find ends the Unique hunt directly, after chasing or after finding a Unique', () => {
  const b = paladin();
  item(b, 'Boots').watch = watch();
  const chase = nextUpgrade(b, 'Boots', 'chase');
  if ('reason' in chase) assert.fail(chase.reason);
  const found = verify(b, { Boots: 'found' }).next;
  for (const previous of [b, chase.next, found]) {
    const next = verify(previous, { Boots: 'mythic' });
    const target = item(next.next, 'Boots');
    assert.ok(target.obtained && target.linkedTarget && !target.watch);
    assert.equal(target.rarity, 32);
    assert.equal(target.quality, 'mythic');
    assert.equal(target.minGreater, 1);
    const rules = decode(next.exportPlan.code).rules;
    const drop = { ...targetSample(target), ancestral: true };
    assert.equal(outcome(rules, drop).appearance, 'Highlighted');
    assert.notEqual(
      outcome(rules, { ...drop, greater: [] }).appearance,
      'Highlighted',
    );
    assert.notEqual(
      outcome(rules, { ...drop, rarity: 16 }).appearance,
      'Highlighted',
    );
    assert.ok('reason' in nextUpgrade(next.next, 'Boots', 'mythic'));
  }
});

void test('identical rings can pause and resume as one selection while a single change remains held', () => {
  const b = paladin();
  Object.assign(item(b, 'Ring 2'), { ...item(b, 'Ring 1'), slot: 'Ring 2' });
  assert.ok('reason' in nextUpgrade(b, 'Ring 1', 'pause'));
  const paused = verify(b, { 'Ring 1': 'pause', 'Ring 2': 'pause' }).next;
  assert.deepEqual(
    verify(paused, { 'Ring 1': 'resume', 'Ring 2': 'resume' }).next,
    b,
  );
});
void test('direct either-rarity targets never bypass the original stat requirements', () => {
  const b = paladin();
  const boots = item(b, 'Boots');
  Object.assign(boots, { ...watch(), quality: 'either', minimum: 2 });
  for (const goal of ['found', 'mythic'] as const) {
    const plan = verify(b, { Boots: goal });
    const target = item(plan.next, 'Boots');
    assert.equal(target.rarity, goal === 'found' ? 48 : 32);
    assert.equal(target.minGreater, 1);
    const rules = decode(plan.exportPlan.code).rules;
    const mythic = { ...targetSample(target), rarity: 32, ancestral: true };
    assert.equal(outcome(rules, mythic).appearance, 'Highlighted');
    assert.notEqual(
      outcome(rules, { ...mythic, affixes: [-1], greater: [-1] }).appearance,
      'Highlighted',
    );
    assert.notEqual(
      outcome(rules, { ...mythic, greater: [] }).appearance,
      'Highlighted',
    );
    assert.equal(
      outcome(rules, { ...mythic, rarity: 16 }).appearance === 'Highlighted',
      goal === 'found',
    );
  }
});
