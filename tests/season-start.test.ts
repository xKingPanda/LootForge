import assert from 'node:assert/strict';
import test from 'node:test';
import { applyStage, hasTarget } from '../data/index';
import { decode, validatedCode } from '../filter/codec';
import { compile } from '../filter/compiler';
import { firstFilter } from '../filter/first-filter';
import { previewDrop } from '../filter/preview';
import { targetSample } from '../filter/sample';
import { disabledNames, unavailableItem } from '../filter/seasonal';
import { seasonStart, suggestSeasonStart } from '../filter/season-start';
import { importWithVariants, switchVariant } from '../importers/variants';
import { parseConfig } from '../storage/index';
import paladin from './fixtures/requested-builds/maxroll-shield-of-retribution-paladin-guide.json';
import necromancer from './fixtures/requested-builds/maxroll-blood-wave-necromancer-guide.json';
import warlock from './fixtures/requested-builds/maxroll-blazing-scream-warlock-guide.json';
import druid from './fixtures/requested-builds/maxroll-trampleslide-druid-guide.json';

function linked(payload: unknown = paladin) {
  return applyStage(
    importWithVariants(payload, 'https://maxroll.gg/d4/planner/test').build,
    'starter',
  );
}
void test('Starting fresh carries the linked destination and every active Starter match through the actual export', () => {
  for (const payload of [paladin, necromancer, warlock, druid]) {
    const original = linked(payload);
    const before = structuredClone(original);
    const plan = seasonStart(original);
    assert.ok(plan?.kind === 'guide', original.name);
    assert.deepEqual(original, before);
    const next = parseConfig(JSON.stringify(plan.next));
    assert.equal(next.variant, 'Starter');
    assert.equal(next.journey?.linked, 'Endgame');
    assert.equal(next.journey?.starter, 'Starter');
    assert.equal(next.unmatched, 'show');
    const result = compile(next);
    assert.deepEqual(result.errors, []);
    const { rules } = decode(validatedCode(result.filter));
    assert.ok(rules.length <= 25 && !rules.some((r) => r.visibility === 3));
    const starter = applyStage(
      original.variants!.entries.find((v) => v.name === 'Starter')!.build!,
      'starter',
    );
    for (const s of starter.equipment.filter(
      (t) => t.enabled && hasTarget(t) && !/Charm|Seal/.test(t.slot),
    )) {
      assert.equal(
        previewDrop(rules, { ...targetSample(s), greater: [] }).appearance,
        s.specificIds.some(unavailableItem) ? 'Show normally' : 'Highlighted',
        original.name + ' ' + s.slot,
      );
    }
    const back = switchVariant(next, original.variants!.activeId);
    assert.equal(back.id, original.id);
    assert.equal(
      validatedCode(compile(back).filter),
      validatedCode(compile(original).filter),
    );
    assert.deepEqual(
      switchVariant(back, next.variants!.activeId).equipment,
      next.equipment,
    );
    if (payload === druid) {
      assert.ok(plan.weaponChanges.includes('Staff → Polearm'));
      assert.ok(plan.watching.includes('The Basilisk'));
    }
    if (payload === necromancer) {
      assert.notEqual(next.weaponMode, original.weaponMode);
      assert.ok(disabledNames(original).includes('Insight'));
      assert.ok(
        ![...plan.skipped, ...plan.watching].some((item) =>
          item.includes('Insight'),
        ),
      );
    }
  }
});

void test('Paladin boots include both guide-named rarities without admitting other named items or Rares by default', () => {
  const plan = seasonStart(linked());
  assert.ok(plan?.kind === 'guide');
  const b = plan.next;
  const boots = b.equipment.find((s) => s.slot === 'Boots')!;
  assert.deepEqual(boots.watch, {
    specificIds: [208264],
    typeIds: [446832],
    rarity: 48,
  });
  const base = { ...targetSample(boots), affixes: [1829570], greater: [] };
  const rules = decode(validatedCode(compile(b).filter)).rules;
  assert.equal(
    previewDrop(rules, { ...base, rarity: 4 }).appearance,
    'Show normally',
  );
  assert.equal(
    previewDrop(rules, { ...base, rarity: 8 }).appearance,
    'Highlighted',
  );
  const full = previewDrop(rules, {
    ...base,
    affixes: boots.affixes.slice(0, 4).map((a) => a.id),
  }).rule;
  assert.equal(full?.visibility, 2);
  assert.notEqual(full?.color, previewDrop(rules, base).rule?.color);
  for (const rarity of [16, 32]) {
    assert.equal(
      previewDrop(rules, { ...base, rarity, uniqueId: 208264, affixes: [] })
        .appearance,
      'Highlighted',
    );
    assert.equal(
      previewDrop(rules, { ...base, rarity, uniqueId: -1, affixes: [] })
        .appearance,
      'Show normally',
    );
  }
  const leveling = compile(applyStage(b, 'leveling'));
  assert.deepEqual(leveling.errors, []);
  assert.equal(
    previewDrop(decode(validatedCode(leveling.filter)).rules, {
      ...base,
      rarity: 4,
    }).appearance,
    'Highlighted',
  );
});

void test('Starting fresh cannot promote an unrelated variant or overwrite a player profile', () => {
  for (const reason of ['class', 'edited', 'ambiguous', 'speedfarm', 'empty']) {
    const b = linked();
    const source = b.variants!.entries.find((v) => v.name === 'Starter')!;
    if (reason === 'class') source.build!.class = 'Barbarian';
    if (reason === 'edited') source.build = applyStage(source.build!, 'gaps');
    if (reason === 'ambiguous')
      b.variants!.entries.push({ ...source, id: 'other' });
    if (reason === 'speedfarm') source.name = 'Speedfarm';
    if (reason === 'empty')
      source.build!.equipment = source.build!.equipment.filter((s) =>
        /Charm|Seal/.test(s.slot),
      );
    assert.notEqual(seasonStart(b)?.kind, 'guide', reason);
  }
  assert.equal(seasonStart(applyStage(linked(), 'starter', 'hide')), null);
});

void test('Unresolved Starter requirements block a misleading combined setup', () => {
  const b = linked();
  const choice = b.variants!.entries.find((v) => v.name === 'Starter')!.build!;
  choice.equipment.find((s) => s.slot === 'Boots')!.unresolved = [
    'Unknown roll',
  ];
  const plan = seasonStart(b);
  assert.ok(plan?.kind === 'blocked');
  assert.match(plan.reason, /Boots/);
  assert.equal(b.variant, 'Endgame');
});

void test('Loot Forge suggestions require selected compatible bases and keep the original named gear', () => {
  const b = linked();
  delete b.variants;
  const original = structuredClone(b);
  const plan = seasonStart(b);
  assert.ok(plan?.kind === 'suggestions');
  assert.throws(() => suggestSeasonStart(b, []));
  assert.throws(() => suggestSeasonStart(b, ['Charm 1']));
  const next = suggestSeasonStart(b, ['Boots']);
  const preview = firstFilter(next);
  if ('error' in preview) assert.fail(preview.error);
  assert.ok(preview.named.some((item) => item.slot !== 'Boots'));
  for (const pick of preview.named)
    assert.equal(pick.source, next.journey!.linked, pick.name);
  assert.deepEqual(b, original);
  const boots = next.equipment.find((s) => s.slot === 'Boots')!;
  assert.deepEqual(boots.specificIds, []);
  assert.ok(boots.affixes.some((a) => a.id === 1829570));
  const helm = suggestSeasonStart(b, ['Helm']).equipment.find(
    (s) => s.slot === 'Helm',
  )!;
  assert.ok(
    helm.affixes.length <
      b.equipment.find((s) => s.slot === 'Helm')!.affixes.length,
  );
  assert.ok(helm.affixes.some((a) => a.id === 1829570));
  assert.deepEqual(boots.watch?.specificIds, [208264]);
  assert.equal(boots.watch?.rarity, 32);
  assert.deepEqual(
    next.equipment.filter((s) => s.slot !== 'Boots'),
    b.equipment.filter((s) => s.slot !== 'Boots'),
  );
  assert.deepEqual(compile(next).errors, []);
  const restored = parseConfig(JSON.stringify(next));
  const prior = restored.variants!.entries.find((v) => v.name === b.variant)!;
  assert.deepEqual(switchVariant(restored, prior.id).equipment, b.equipment);
  assert.equal(seasonStart(next), null);
});
