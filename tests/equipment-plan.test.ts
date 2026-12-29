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
import { equipmentPlan } from '../filter/equipment-plan';
import { validatedEquipmentExport } from '../filter/export-check';
import { newBuild } from '../data/index';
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

void test('a mixed ID ring still accepts its real Ancestral version after the first copy', () => {
  const plan = guide(),
    ring = slot(plan, 'Ring 1');
  const [mythic, ordinary] = ring.specificIds;
  assert.deepEqual([mythic, ordinary], [1306338, 2629581]);
  const first = exported(plan);
  assert.ok(first(ring, [], { uniqueId: ordinary }));
  assert.equal(first(ring, [], { uniqueId: mythic }), undefined);
  track(plan, ring, { owned: true });
  const worn = exported(plan);
  assert.equal(worn(ring, [], { uniqueId: ordinary }), undefined);
  assert.ok(worn(ring, [], { uniqueId: ordinary, ancestral: true }));
  assert.equal(
    worn(ring, [], { uniqueId: mythic, ancestral: true }),
    undefined,
  );
  for (const uniqueId of ring.specificIds)
    assert.equal(worn(ring, [], { uniqueId, rarity: 32 }), pickupColors.named);
});

void test('Codex leads on the requested type end when the aspect is checked', () => {
  const plan = guide(),
    boots = slot(plan, 'Boots');
  plan.build.equipment = [boots];
  const pair = boots.affixes.slice(0, 2).map((a) => a.id);
  const unowned = exported(plan);
  assert.equal(unowned(boots, [], { codex: true }), pickupColors.possible);
  assert.equal(unowned(boots, [], { codex: true, typeId: 446830 }), undefined);
  assert.equal(unowned(boots, pair, { codex: true }), pickupColors.strong);
  track(plan, boots, { owned: true });
  const owned = exported(plan);
  assert.equal(owned(boots, [], { codex: true }), undefined);
  assert.equal(owned(boots, pair, { codex: true }), pickupColors.strong);
});

void test('a well-formed code missing a required highlight fails the workspace copy check', () => {
  const plan = guide();
  const { build, focus } = equipmentPlan(plan.build, plan.gear);
  const filter = decode(exportPlan(plan));
  const boots = slot(plan, 'Boots');
  const remove = filter.rules.find(
    (r) =>
      r.conditions.some(
        (c) => c.type === 5 && c.ids.includes(boots.typeIds[0]),
      ) && r.color === pickupColors.strong,
  )!;
  assert.ok(remove);
  filter.rules = filter.rules.filter((r) => r !== remove);
  assert.throws(
    () => validatedEquipmentExport(build, filter, focus),
    /Boots lost a target/,
  );
});

void test('under budget pressure every slot retains stat gains and every wanted GA alternative', () => {
  const plan = guide();
  plan.build = newBuild('Barbarian');
  plan.build.equipment = plan.build.equipment.slice(0, 12);
  const ids = [1829592, 1829586, 1834112, 1829570];
  for (const [i, s] of plan.build.equipment.entries()) {
    s.minPower = 700 + i;
    s.affixes = ids.map((id) => ({ id, greater: true }));
    track(plan, s, { stats: ids.slice(0, 2), greater: [], owned: true });
  }
  const check = exported(plan);
  for (const s of plan.build.equipment) {
    assert.ok(check(s, ids.slice(0, 3)));
    assert.equal(check(s, ids.slice(0, 2)), undefined);
    assert.equal(
      check(s, [ids[0], -1], { ancestral: true, greater: [-1] }),
      undefined,
    );
    for (const id of ids) {
      const pair = [id, ids.find((x) => x !== id)!];
      assert.equal(
        check(s, pair, { ancestral: true, greater: [id] }),
        pickupColors.preferred,
      );
      assert.equal(
        check(s, pair, { ancestral: true, greater: [id], power: 600 }),
        undefined,
      );
    }
  }
});

void test('a saved general ring stat and its jewelry alias count once without modifying the save', () => {
  const plan = guide(),
    ring = slot(plan, 'Ring 2');
  plan.build.equipment = [ring];
  ring.affixes = [1829582, 1829584, 1829592, 1829586, 1834112].map((id, i) => ({
    id,
    greater: i === 0,
  }));
  track(plan, ring, {
    stats: [1829582, 1829584, 1829592],
    greater: [1829582],
    tier: 'ancestral',
  });
  const check = exported(plan);
  assert.equal(
    check(ring, [1829584, 1829592], { ancestral: true, greater: [1829584] }),
    undefined,
  );
  assert.ok(check(ring, [1829584, 1829592, 1829586], { ancestral: true }));
  assert.equal(
    check(ring, [1829582, 1829592, 1829586], { ancestral: true }),
    undefined,
  );
});
