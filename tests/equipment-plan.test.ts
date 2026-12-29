import test from 'node:test';
import assert from 'node:assert/strict';
import {
  blank,
  exportPlan,
  target,
  type Gear,
  type Plan,
} from '../components/workspace/model';
import { importWithVariants, switchVariant } from '../importers/variants';
import { decode } from '../filter/codec';
import { previewDrop, type Drop } from '../filter/preview';
import { pickupColors } from '../filter/pickup';
import type { Equipment } from '../types/index';
import source from './fixtures/requested-builds/maxroll-blood-wave-necromancer-guide.json';

function guide(): Plan {
  const { build } = importWithVariants(
    source,
    'https://maxroll.gg/d4/planner/test',
  );
  return { build, name: build.name, id: build.id, gear: {} };
}
function slot(plan: Plan, name: string) {
  return plan.build.equipment.find((e) => e.slot === name)!;
}
function track(plan: Plan, item: Equipment, gear: Partial<Gear>) {
  plan.gear[target(item)] = { ...blank(), ...gear };
}
function exported(plan: Plan) {
  const before = structuredClone(plan);
  const code = exportPlan(plan);
  assert.deepEqual(plan, before);
  const { rules } = decode(code);
  assert.ok(rules.length > 0 && rules.length <= 25);
  assert.ok(rules.every((r) => r.visibility === 0 || r.visibility === 2));
  return (item: Equipment, affixes: number[], extra: Partial<Drop> = {}) => {
    const { rule } = previewDrop(rules, {
      typeId: item.typeIds[0],
      rarity: item.specificIds.length ? 16 : 8,
      uniqueId: item.specificIds[0],
      affixes,
      greater: [],
      power: 900,
      ancestral: false,
      codex: false,
      ...extra,
    });
    return rule?.visibility === 2 ? rule.color : undefined;
  };
}

void test('missing gear accepts two listed stats, then advances only the tracked slot', () => {
  const plan = guide(),
    boots = slot(plan, 'Boots'),
    ring = slot(plan, 'Ring 2');
  const [a, b, c, d] = boots.affixes.map((x) => x.id),
    pair = ring.affixes.slice(0, 2).map((x) => x.id);
  const original = exportPlan(plan),
    first = exported(plan);
  assert.ok(first(boots, [a, b]));
  assert.equal(first(boots, [a]), undefined);
  assert.equal(
    first(boots, [a], { ancestral: true, greater: [a] }),
    pickupColors.preferred,
  );
  assert.equal(
    first(boots, [b, -1], { ancestral: true, greater: [-1] }),
    undefined,
  );
  track(plan, boots, { stats: [a, b], owned: true });
  const next = exported(plan);
  assert.equal(next(boots, [a, b]), undefined);
  assert.ok(next(boots, [a, c, d]));
  assert.equal(
    next(boots, [a, c], { ancestral: true, greater: [a] }),
    pickupColors.preferred,
  );
  assert.ok(next(ring, pair));
  assert.equal(next(ring, pair), first(ring, pair));
  track(plan, boots, { stats: [a, b, c], tier: 'ancestral', greater: [a] });
  const late = exported(plan);
  assert.equal(
    late(boots, [a, b, c], { ancestral: true, greater: [a] }),
    undefined,
  );
  assert.ok(late(boots, [a, b, c, d], { ancestral: true, greater: [a] }));
  assert.ok(late(boots, [a, b, d], { ancestral: true, greater: [d] }));
  track(plan, boots, {});
  assert.equal(exportPlan(plan), original);
});

void test('named drops use exact identity, higher quality and confirmed ownership', () => {
  const plan = guide(),
    chest = slot(plan, 'Chest Armor'),
    helm = slot(plan, 'Helm');
  assert.equal(exported(plan)(chest, []), undefined);
  chest.specificIds = [2549203];
  const first = exported(plan);
  for (const item of [chest, helm]) {
    assert.equal(first(item, []), pickupColors.named);
    assert.equal(first(item, [], { rarity: 32 }), pickupColors.named);
    assert.equal(first(item, [], { uniqueId: -1 }), undefined);
  }
  track(plan, chest, {
    tier: 'ancestral',
    stats: [chest.affixes[0].id],
    greater: [chest.affixes[0].id],
  });
  assert.equal(exported(plan)(chest, []), pickupColors.named);
  track(plan, chest, { owned: true });
  const next = exported(plan);
  assert.equal(next(chest, []), undefined);
  assert.equal(next(chest, [], { ancestral: true }), pickupColors.named);
  assert.equal(next(chest, [], { rarity: 32 }), pickupColors.named);
  track(plan, chest, { owned: true, tier: 'myth' });
  const final = exported(plan);
  assert.equal(
    final(
      chest,
      chest.affixes.map((x) => x.id),
      { ancestral: true },
    ),
    undefined,
  );
  assert.equal(final(chest, [], { rarity: 32 }), pickupColors.named);
  assert.equal(final(helm, []), pickupColors.named);
});

void test('set-only Charms work, empty and unresolved variants never yield reassuring junk codes', () => {
  const plan = guide(),
    charm = slot(plan, 'Charm 1');
  plan.build.equipment = [charm];
  charm.affixes = [];
  charm.minimum = 0;
  charm.minGreater = 0;
  const check = exported(plan);
  assert.ok(check(charm, [], { setId: charm.setId, rarity: 64 }));
  assert.equal(check(charm, [], { setId: -1, rarity: 64 }), undefined);
  charm.unresolved = ['Unknown'];
  assert.throws(() => exportPlan(plan), /unresolved/i);
  plan.build.equipment = [];
  assert.throws(() => exportPlan(plan), /target|variant/i);
});

void test('changing targets, switching variants and obsolete stat IDs cannot fabricate progress', () => {
  const plan = guide(),
    boots = slot(plan, 'Boots');
  const clean = exportPlan(plan);
  track(plan, boots, { stats: [-1, -1, -2], greater: [-2] });
  assert.equal(exportPlan(plan), clean);
  track(plan, boots, { stats: boots.affixes.slice(0, 3).map((a) => a.id) });
  const upgraded = exportPlan(plan);
  assert.notEqual(upgraded, clean);
  const id = plan.build.variants!.activeId;
  plan.build = switchVariant(
    plan.build,
    plan.build.variants!.entries.find((v) => v.id !== id)!.id,
  );
  plan.build = switchVariant(plan.build, id);
  assert.equal(exportPlan(plan), upgraded);
  const current = slot(plan, 'Boots');
  current.aspectId = 1234567;
  assert.equal(exportPlan(plan), exportPlan({ ...plan, gear: {} }));
});
