import assert from 'node:assert/strict';
import test from 'node:test';
import { affixes, applyStage, newBuild, setSlotStage } from '../data/index';
import { decode } from '../filter/codec';
import { outcome } from '../filter/export-check';
import { farmingPlan } from '../filter/farming-plan';
import { manualSetup } from '../filter/manual-setup';
import { planUpgrades } from '../filter/upgrade-plan';
import type { Build } from '../types/index';

const item = (b: Build, name: string) =>
  b.equipment.find((s) => s.slot === name)!;

function gear() {
  const b = newBuild('Necromancer');
  const stats = [
    'Maximum Life',
    'Armor',
    'Intelligence',
    'Critical Strike Chance',
  ];
  for (const s of b.equipment.filter((s) => !/Charm|Seal/.test(s.slot)))
    s.affixes = stats.map((name) => ({
      id: affixes.find((a) => a.name === name && a.scope === 'gear')!.id,
      greater: false,
    }));
  return applyStage(b, 'starter');
}

function verify(build: Build, slots: string[], ready: string[]) {
  const original = structuredClone(build);
  const selected = [...slots];
  const result = farmingPlan(build, slots);
  assert.deepEqual(build, original);
  assert.deepEqual(slots, selected);
  const { offer, held } = result;
  assert.equal(result.reason, undefined);
  assert.deepEqual(
    held.map((h) => h.slot).sort(),
    selected.filter((name) => !ready.includes(name)).sort(),
  );
  assert.ok(held.every((h) => h.reason.length > 0));
  if (!ready.length) {
    assert.equal(offer, null);
    return result;
  }
  assert.ok(offer);
  assert.deepEqual(offer, planUpgrades(original, ready));
  assert.deepEqual(
    offer.changes.map((c) => c.item.slot).sort(),
    [...ready].sort(),
  );
  const before = manualSetup(original, null);
  const oldRules = decode(before.code).rules;
  const rules = decode(offer.exportPlan.code).rules;
  assert.deepEqual(offer.exportPlan.skipped, before.skipped);
  assert.equal(offer.exportPlan.code, manualSetup(offer.next, null).code);
  assert.ok([...rules, ...oldRules].every((r) => r.visibility !== 3));
  for (const change of offer.changes) {
    assert.deepEqual(change.before, outcome(oldRules, change.missDrop));
    assert.equal(change.before.appearance, 'Highlighted');
    assert.deepEqual(change.after, outcome(rules, change.missDrop));
    assert.ok(
      ['Shown', 'Show normally', 'Dimmed'].includes(change.after.appearance),
    );
    assert.deepEqual(change.hit.result, outcome(rules, change.hitDrop));
    assert.equal(change.hit.result.appearance, 'Highlighted');
  }
  for (const s of original.equipment)
    if (!ready.includes(s.slot)) assert.deepEqual(item(offer.next, s.slot), s);
  return result;
}

void test('a masked ring stays put until the other ring is selected too', () => {
  const b = gear();
  b.unmatched = 'dim';
  Object.assign(item(b, 'Boots'), { minPower: 800, priority: 1 });
  const partial = verify(b, ['Ring 1', 'Boots'], ['Boots']);
  const [held] = partial.held;
  assert.equal(held.overlap?.slot, 'Ring 2');
  assert.deepEqual(held, planUpgrades(partial.offer!.next, ['Ring 1']));
  assert.notDeepEqual(held, planUpgrades(b, ['Ring 1']));
  assert.equal(partial.offer!.changes[0].after.appearance, 'Dimmed');
  const both = ['Ring 1', 'Boots', 'Ring 2'];
  verify(b, both, both);
  const pinned = setSlotStage(b, 'Helm', 'final');
  verify(pinned, ['Helm', ...both], both);
});

void test('custom, skipped and final items keep their rules and their reasons', () => {
  const b = setSlotStage(gear(), 'Helm', 'final');
  item(b, 'Pants').unresolved = ['Unmapped stat'];
  item(b, 'Gloves').affixes[0].mode = 'required';
  const boots = item(b, 'Boots');
  boots.behavior = 'highlight';
  boots.minPower = 810;
  boots.priority = 2;
  boots.affixes[0].mode = 'ignored';
  boots.affixes[1].greater = true;
  const blocked = ['Pants', 'Gloves', 'Helm'];
  const { offer, held } = verify(b, [...blocked, 'Boots'], ['Boots']);
  assert.deepEqual(offer!.exportPlan.skipped, ['Pants']);
  assert.deepEqual(item(offer!.next, 'Boots'), {
    ...boots,
    minimum: 2,
    stageOverride: 'gaps',
  });
  for (const h of held) assert.deepEqual(h, planUpgrades(b, [h.slot]));
  verify(b, blocked, []);
});

void test('a combined rule limit holds a deterministic item even when each fits alone', () => {
  const b = applyStage(gear(), 'gaps');
  b.highlighting = { enabled: true, levels: [1, 2, 3, 4] };
  // Two matched pairs share their initial rules. Each upgrade splits a pair.
  b.equipment.forEach((s, i) => {
    if (!/Charm|Seal/.test(s.slot))
      s.minPower = 600 + (i === 1 || i === 3 ? i - 1 : i);
  });
  const names = ['Helm', 'Gloves'];
  for (const slot of names) assert.ok('next' in planUpgrades(b, [slot]));
  const full = planUpgrades(b, names);
  assert.ok('reason' in full && !full.slot);
  assert.match(full.reason, /rules.*25/);
  const reduced = verify(b, names, ['Helm']);
  assert.match(reduced.held[0].reason, /Including this item.*27 rules.*25/);
  assert.deepEqual(farmingPlan(b, [...names].reverse()), reduced);
});

void test('malformed selections and unsafe original builds block the entire review', () => {
  const b = gear();
  const valid = ['Helm', 'Boots'];
  for (const names of [[], ['Helm', 'Helm'], ['Helm', 'Unknown'], ['']]) {
    const result = farmingPlan(b, names);
    assert.ok(!result.offer && result.reason && !result.held.length);
  }
  const partial = structuredClone(b);
  item(partial, 'Pants').unresolved = ['Unmapped stat'];
  for (const build of [
    newBuild(),
    applyStage(b, 'starter', 'hide'),
    { ...b, protectGA: false },
    { ...partial, categories: { Boots: 'hide' as const } },
    { ...b, equipment: [...b.equipment, item(b, 'Helm')] },
  ]) {
    const result = farmingPlan(build, valid);
    assert.ok(!result.offer && result.reason && !result.held.length);
  }
});
