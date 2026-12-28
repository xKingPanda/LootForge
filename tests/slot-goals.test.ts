import assert from 'node:assert/strict';
import test from 'node:test';
import { applyStage, uniques } from '../data/index';
import { decode } from '../filter/codec';
import { outcome } from '../filter/export-check';
import { farmingPlan } from '../filter/farming-plan';
import { manualSetup } from '../filter/manual-setup';
import { targetSample } from '../filter/sample';
import { seasonStart } from '../filter/season-start';
import { nextUpgrade } from '../filter/upgrade';
import { planUpgrades } from '../filter/upgrade-plan';
import { importWithVariants } from '../importers/variants';
import { parseConfig } from '../storage/index';
import { lastUpgrade, saveLastUpgrade } from '../storage/last-upgrade';
import {
  readUpgradeSelection,
  saveUpgradeDraft,
} from '../storage/upgrade-draft';
import type { Build } from '../types/index';
import shield from './fixtures/requested-builds/maxroll-shield-of-retribution-paladin-guide.json';

function item(b: Build, name = 'Boots') {
  return b.equipment.find((s) => s.slot === name)!;
}

function paladin() {
  const b = applyStage(
    importWithVariants(shield, 'https://maxroll.gg/d4/planner/test#1').build,
    'starter',
  );
  b.journey = { linked: 'Endgame', starter: 'Starter' };
  item(b).watch = { typeIds: [446832], specificIds: [208264], rarity: 48 };
  return b;
}

void test('Good for now keeps better boots and both named versions, Only chasing retires temporary boots', () => {
  const b = paladin();
  const good = nextUpgrade(b, 'Boots');
  if ('reason' in good) assert.fail(good.reason);
  const chase = nextUpgrade(good.next, 'Boots', 'chase');
  if ('reason' in chase) assert.fail(chase.reason);
  assert.equal(item(b).stageOverride, undefined);
  assert.equal(item(good.next).minimum, 2);
  assert.deepEqual(item(chase.next).specificIds, [208264]);
  assert.match(chase.hit.sample, /Penitent Greaves/);
  assert.equal(chase.after.appearance, 'Show normally');
  const base = { ...targetSample(item(b)), greater: [] };
  const single = { ...base, affixes: [1829570] };
  const pair = { ...base, affixes: [1829570, 1829598] };
  for (const [i, build] of [
    b,
    good.next,
    chase.next,
    applyStage(chase.next, 'final'),
  ].entries()) {
    const rules = decode(manualSetup(build, null).code).rules;
    assert.equal(outcome(rules, single).appearance === 'Highlighted', i === 0);
    assert.equal(outcome(rules, pair).appearance === 'Highlighted', i < 2);
    for (const rarity of [16, 32]) {
      const named = { ...base, affixes: [], rarity, uniqueId: 208264 };
      assert.equal(outcome(rules, named).appearance, 'Highlighted');
      assert.notEqual(
        outcome(rules, { ...named, uniqueId: -3 }).appearance,
        'Highlighted',
      );
    }
  }
  assert.ok('reason' in nextUpgrade(chase.next, 'Boots', 'chase'));
});

void test('named-only changes survive pending and undo round trips as part of a mixed batch', (t) => {
  const prior = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  const storage = new Map<string, string>();
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      setItem: (k: string, v: string) => storage.set(k, v),
      getItem: (k: string) => storage.get(k) ?? null,
      removeItem: (k: string) => storage.delete(k),
    },
  });
  t.after(() => {
    if (prior) Object.defineProperty(globalThis, 'localStorage', prior);
    else Reflect.deleteProperty(globalThis, 'localStorage');
  });
  const b = paladin();
  const slots = ['Boots', 'Helm'];
  const chasing = ['Boots'];
  assert.ok(saveUpgradeDraft(b, slots, chasing));
  assert.deepEqual(readUpgradeSelection(parseConfig(JSON.stringify(b))), {
    slots,
    chasing,
  });
  const [[key, raw]] = storage;
  storage.set(key, JSON.stringify({ ...JSON.parse(raw), chasing: [] }));
  assert.deepEqual(readUpgradeSelection(b), { slots: [], chasing: [] });
  assert.equal(saveUpgradeDraft(b, slots, ['Helm']), false);
  const plan = planUpgrades(b, slots, chasing);
  if ('reason' in plan) assert.fail(plan.reason);
  assert.deepEqual(item(plan.next).specificIds, [208264]);
  assert.equal(item(plan.next, 'Helm').stageOverride, 'gaps');
  const rules = decode(plan.exportPlan.code).rules;
  for (const c of plan.changes) {
    assert.equal(outcome(rules, c.hitDrop).appearance, 'Highlighted');
    assert.notEqual(outcome(rules, c.missDrop).appearance, 'Highlighted');
  }
  assert.ok(saveLastUpgrade(b, plan));
  const restored = lastUpgrade(
    parseConfig(JSON.stringify(plan.next)),
  )?.restore();
  assert.ok(restored);
  assert.deepEqual(item(restored).watch, item(b).watch);
  assert.equal(manualSetup(restored, null).code, manualSetup(b, null).code);
  const final = applyStage(b, 'final');
  assert.ok(saveUpgradeDraft(final, ['Boots'], chasing));
  const last = nextUpgrade(final, 'Boots', 'chase');
  if ('reason' in last) assert.fail(last.reason);
  assert.equal(last.hit.result.appearance, 'Highlighted');
});

void test('a real season-start plan can quiet Boots without losing linked goals or closing both rings', () => {
  const linked = applyStage(
    importWithVariants(shield, 'https://maxroll.gg/d4/planner/test').build,
    'starter',
  );
  const plan = seasonStart(linked);
  assert.ok(plan?.kind === 'guide');
  const b = { ...plan.next, unmatched: 'dim' as const };
  const batch = farmingPlan(
    b,
    ['Boots', 'Helm', 'Ring 1'],
    ['Boots', 'Ring 1'],
  );
  const { offer, held } = batch;
  assert.ok(offer);
  assert.equal(held.length, 1);
  assert.equal(held[0].slot, 'Ring 1');
  assert.equal(held[0].overlap?.slot, 'Ring 2');
  assert.deepEqual(offer.changes.map((c) => c.item.slot).sort(), [
    'Boots',
    'Helm',
  ]);
  const rules = decode(offer.exportPlan.code).rules;
  assert.ok(rules.length <= 25);
  const boots = offer.changes.find((c) => c.item.slot === 'Boots')!;
  assert.equal(boots.after.appearance, 'Dimmed');
  for (const s of b.equipment) {
    if (!['Helm', 'Boots'].includes(s.slot))
      assert.deepEqual(item(offer.next, s.slot), s);
    if (!s.watch) continue;
    const { typeIds, rarity: mask, specificIds } = s.watch;
    for (const rarity of [16, 32].filter((q) => mask & q)) {
      const drop = {
        ...targetSample(s),
        typeId: typeIds[0],
        rarity,
        uniqueId: specificIds[0],
        affixes: [],
        greater: [],
        ancestral: rarity === 32,
      };
      assert.equal(outcome(rules, drop).appearance, 'Highlighted', s.slot);
    }
  }
});
void test('a named-only request cannot affect another ring or bypass manual review', () => {
  const b = paladin();
  const ring = item(b, 'Ring 1');
  const unique = uniques.find(
    (u) => u.typeId === ring.typeIds[0] && u.name === "Mother's Embrace",
  )!;
  const other = item(b, 'Ring 2');
  Object.assign(ring, {
    specificIds: [],
    rarity: 8,
    minimum: 1,
    baseSelected: true,
    watch: { specificIds: unique.ids, rarity: 16, typeIds: ring.typeIds },
  });
  Object.assign(other, {
    specificIds: [],
    rarity: 8,
    minimum: 0,
    affixes: [],
    baseSelected: true,
  });
  const hold = farmingPlan(b, ['Boots', 'Ring 1'], ['Ring 1']);
  assert.equal(hold.held[0]?.overlap?.slot, 'Ring 2');
  assert.ok(hold.offer);
  assert.deepEqual(item(hold.offer.next, 'Ring 2'), other);
  assert.deepEqual(item(hold.offer.next, 'Ring 1'), ring);
  assert.ok('reason' in planUpgrades(b, ['Boots'], ['Helm']));
  assert.ok(
    'reason' in nextUpgrade({ ...b, unmatched: 'hide' }, 'Boots', 'chase'),
  );
  item(b).affixes[0].mode = 'required';
  assert.ok('reason' in nextUpgrade(b, 'Boots', 'chase'));
});
