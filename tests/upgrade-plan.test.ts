import test from 'node:test';
import assert from 'node:assert/strict';
import { affixes, applyStage, newBuild, setSlotStage } from '../data/index';
import { planUpgrades } from '../filter/upgrade-plan';
import { nextUpgrade } from '../filter/upgrade';
import { outcome } from '../filter/export-check';
import { manualSetup } from '../filter/manual-setup';
import { decode } from '../filter/codec';
import { parseConfig } from '../storage/index';
import type { Build } from '../types/index';

const slot = (b: Build, name: string) =>
  b.equipment.find((s) => s.slot === name)!;
function kit() {
  const b = newBuild('Necromancer');
  for (const name of ['Ring 1', 'Ring 2', 'Helm', 'Boots']) {
    slot(b, name).affixes = ['Maximum Life', 'Armor', 'Intelligence'].map(
      (stat) => ({
        id: affixes.find((a) => a.name === stat && a.scope === 'gear')!.id,
        greater: false,
      }),
    );
  }
  return applyStage(b, 'starter');
}
function verify(b: Build, slots: string[]) {
  const old = structuredClone(b);
  const plan = planUpgrades(b, slots);
  assert.deepEqual(b, old);
  if ('reason' in plan) assert.fail(plan.slot + ' ' + plan.reason);
  const { next, exportPlan, changes } = plan;
  const { rules } = decode(exportPlan.code);
  const before = manualSetup(b, null);
  assert.equal(plan.previousCount, before.filter.rules.length);
  assert.equal(
    manualSetup(parseConfig(JSON.stringify(next)), null).code,
    exportPlan.code,
  );
  assert.notEqual(before.code, exportPlan.code);
  assert.equal(
    rules.some((r) => r.visibility === 3),
    false,
  );
  assert.ok(rules.length <= 25);
  assert.deepEqual(changes.map((c) => c.item.slot).sort(), [...slots].sort());
  for (const c of changes) {
    assert.deepEqual(c.before, outcome(before.filter.rules, c.missDrop));
    assert.deepEqual(c.after, outcome(rules, c.missDrop));
    assert.equal(c.before.appearance, 'Highlighted');
    assert.notEqual(c.after.appearance, 'Highlighted');
    assert.deepEqual(c.hit.result, outcome(rules, c.hitDrop));
    assert.equal(c.hit.result.appearance, 'Highlighted');
    assert.equal(c.target.stageOverride, slot(next, c.item.slot).stageOverride);
  }
  for (const item of b.equipment)
    if (!slots.includes(item.slot))
      assert.deepEqual(item, slot(next, item.slot));
  return plan;
}
void test('both matching rings can advance together only with explicit selection', () => {
  const b = kit();
  const one = nextUpgrade(b, 'Ring 1');
  assert.ok('reason' in one);
  const joint = verify(b, ['Ring 1', 'Ring 2']);
  const swapped = verify(b, ['Ring 2', 'Ring 1']);
  assert.equal(joint.exportPlan.code, swapped.exportPlan.code);
  assert.deepEqual(
    joint.changes.map((c) => c.target.minimum),
    [2, 2],
  );
});
void test('several upgrades explain the final combined code and retain skipped slots and keep-visible choices', () => {
  const b = kit();
  b.unmatched = 'dim';
  slot(b, 'Ring 2').unresolved = ['Unknown'];
  slot(b, 'Helm').behavior = 'highlight';
  const plan = verify(b, ['Boots', 'Helm', 'Ring 1']);
  assert.equal(slot(plan.next, 'Helm').behavior, 'highlight');
  assert.deepEqual(plan.exportPlan.skipped, ['Ring 2']);
  assert.deepEqual(plan.exportPlan.partial?.skipped, ['Ring 2']);
});
void test('unsupported choices block the whole group, with no partial commit', () => {
  const b = kit();
  for (const names of [
    [],
    ['Boots', 'Boots'],
    ['Boots', 'Bad slot'],
    ['Boots', 'Seal'],
  ])
    assert.ok('reason' in planUpgrades(b, names));
  const both = ['Boots', 'Helm'];
  for (const bad of [
    setSlotStage(b, 'Helm', 'final'),
    applyStage(b, 'starter', 'hide'),
  ])
    assert.ok('reason' in planUpgrades(bad, both));
  slot(b, 'Helm').affixes[0].mode = 'required';
  const old = structuredClone(b);
  const blocked = planUpgrades(b, both);
  assert.ok('reason' in blocked);
  assert.equal(blocked.slot, 'Helm');
  assert.deepEqual(b, old);
});
