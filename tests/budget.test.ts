import assert from 'node:assert/strict';
import test from 'node:test';
import { applyStage, blankSlot } from '../data/index';
import { decode, validatedCode } from '../filter/codec';
import { colorFor } from '../filter/colors';
import { compile, compileBasicHighlights } from '../filter/compiler';
import { comparisonSamples } from '../filter/export-check';
import { pickupColors } from '../filter/pickup';
import { manualSetup } from '../filter/manual-setup';
import { previewDrop } from '../filter/preview';
import { targetSample } from '../filter/sample';
import { unavailableItem } from '../filter/seasonal';
import { importWithVariants } from '../importers/variants';
import { parseConfig } from '../storage/index';
import type { Build, Equipment } from '../types/index';
import paladin from './fixtures/requested-builds/maxroll-shield-of-retribution-paladin-guide.json';
import warlock from './fixtures/requested-builds/maxroll-blazing-scream-warlock-guide.json';

function starter() {
  const build = applyStage(
    importWithVariants(paladin, 'https://maxroll.gg/d4/planner/test#1').build,
    'starter',
  );
  build.journey = { linked: 'Endgame', starter: 'Starter' };
  const goal = build.variants!.entries.find(
    (e) => e.name === 'Endgame',
  )!.build!;
  for (const s of build.equipment) {
    if (!['Helm', 'Chest Armor', 'Pants', 'Boots'].includes(s.slot)) continue;
    const item = goal.equipment.find((g) => g.slot === s.slot)!;
    s.watch = {
      typeIds: item.typeIds,
      rarity: s.slot === 'Boots' ? 48 : item.rarity,
      specificIds: item.specificIds,
    };
  }
  return build;
}

const boots = (b: Build) => b.equipment.find((s) => s.slot === 'Boots')!;
const drop = {
  typeId: 446832,
  rarity: 16,
  uniqueId: 208264,
  affixes: [],
  greater: [],
  ancestral: false,
  power: 1,
  codex: false,
};
function exported(b: Build) {
  const result = compile(b);
  assert.deepEqual(result.errors, []);
  const rules = decode(validatedCode(result.filter)).rules;
  assert.ok(rules.length <= 25);
  return rules;
}

void test('Starter gains named watches and stronger boot highlights without weakening targets', () => {
  const b = starter();
  const rules = exported(b);
  const shoe = boots(b);
  const base = { ...targetSample(shoe), greater: [], ancestral: false };
  const ordinary = {
    ...base,
    affixes: shoe.affixes.slice(0, 1).map((a) => a.id),
  };
  const strong = {
    ...base,
    affixes: shoe.affixes.slice(0, 4).map((a) => a.id),
  };
  assert.equal(previewDrop(rules, ordinary).appearance, 'Highlighted');
  assert.equal(previewDrop(rules, strong).appearance, 'Highlighted');
  assert.equal(previewDrop(rules, strong).rule?.color, pickupColors.strong);
  assert.equal(previewDrop(rules, ordinary).rule?.color, pickupColors.possible);
  for (const s of b.equipment.filter((s) => s.watch)) {
    for (const rarity of [16, 32].filter((n) => n & s.watch!.rarity)) {
      const sample = {
        ...drop,
        typeId: s.watch!.typeIds[0],
        rarity,
        uniqueId: s.watch!.specificIds[0],
      };
      if (unavailableItem(sample.uniqueId)) {
        assert.equal(
          previewDrop(rules, sample).appearance,
          'Show normally',
          s.slot,
        );
        assert.equal(
          previewDrop(rules, targetSample(s)).appearance,
          'Highlighted',
          s.slot,
        );
        continue;
      }
      assert.equal(
        previewDrop(rules, sample).appearance,
        'Highlighted',
        s.slot,
      );
      assert.equal(previewDrop(rules, sample).rule?.color, pickupColors.named);
    }
  }
  const raw = compile(b, { optimize: false }).filter.rules;
  for (const sample of [
    ordinary,
    strong,
    drop,
    { ...drop, rarity: 32 },
    { ...drop, uniqueId: 1 },
    { ...drop, typeId: 446833 },
  ]) {
    assert.equal(
      previewDrop(rules, sample).rule?.color,
      previewDrop(raw, sample).rule?.visibility === 2
        ? previewDrop(raw, sample).rule?.color
        : undefined,
    );
  }
  assert.equal(
    previewDrop(rules, { ...drop, uniqueId: 1 }).appearance,
    'Show normally',
  );
  assert.equal(
    previewDrop(rules, { ...drop, typeId: 446833 }).appearance,
    'Show normally',
  );
  assert.equal(
    previewDrop(rules, { ...drop, rarity: 8 }).appearance,
    'Show normally',
  );
  const explicit = exported({ ...b, highlighting: { levels: [1] } });
  assert.equal(
    previewDrop(explicit, strong).rule?.color,
    previewDrop(explicit, ordinary).rule?.color,
  );
});

void test('a two-rule GA group cannot displace protection or block a one-rule pinned upgrade', () => {
  const b = starter();
  const chest = b
    .variants!.entries.find((e) => e.name === 'Push')!
    .build!.equipment.find((s) => s.slot === 'Chest Armor')!;
  assert.deepEqual(chest.specificIds, [2479144]);
  b.equipment.find((s) => s.slot === 'Chest Armor')!.watch = {
    specificIds: chest.specificIds,
    typeIds: chest.typeIds,
    rarity: chest.rarity,
  };
  b.unmatched = 'dim';
  // Distinct power thresholds prevent the optimizer combining different slots.
  b.equipment.forEach((s, i) => (s.minPower = 100 + i));
  const gloves = b.equipment.find((s) => s.slot === 'Gloves')!;
  const helm = b.equipment.find((s) => s.slot === 'Helm')!;
  gloves.priority = 99;
  gloves.minimum = 2;
  helm.behavior = 'highlight';
  boots(b).stageOverride = 'starter';
  const basic = compileBasicHighlights(b);
  assert.equal(basic.filter.rules.length, 24);
  const full = exported(b);
  assert.equal(full.length, 25);
  const starred = gloves.affixes.filter((a) => a.greater).map((a) => a.id);
  const plain = gloves.affixes.find((a) => !a.greater)!.id;
  // Both legitimate ways to satisfy the GA preference stay blue together.
  for (const second of [plain, starred[1]]) {
    const pair = [starred[0], second];
    const sample = {
      ...targetSample(gloves),
      affixes: pair,
      greater: pair.filter((id) => starred.includes(id)),
    };
    assert.equal(previewDrop(full, sample).rule?.color, pickupColors.strong);
  }
  const best = (s: Equipment) =>
    previewDrop(full, { ...targetSample(s), greater: [] }).rule?.color;
  assert.equal(best(boots(b)), pickupColors.strong);
  assert.equal(best(helm), pickupColors.possible);
  assert.equal(previewDrop(full, drop).rule?.color, pickupColors.named);
  const miss = { ...drop, rarity: 8, uniqueId: undefined };
  assert.equal(previewDrop(full, miss).rule?.color, pickupColors.dim);
  assert.equal(previewDrop(full, { ...miss, codex: true }).appearance, 'Shown');
  assert.equal(
    previewDrop(full, { ...miss, affixes: [1], greater: [1] }).appearance,
    'Shown',
  );
  assert.match(compile(b).warnings.join(' '), /25-rule.*Gloves/);
  // Once both alternatives fit, the high-priority GA preference wins.
  helm.behavior = undefined;
  const spare = exported(b);
  assert.equal(
    previewDrop(spare, targetSample(gloves)).rule?.color,
    pickupColors.preferred,
  );
});

void test('actual exports agree with raw budget choices and preserve baseline eligibility', () => {
  for (const visibility of ['show', 'dim', 'hide'] as const) {
    const b = applyStage(starter(), 'starter', visibility);
    const full = exported(b);
    const raw = compile(b, { optimize: false }).filter.rules;
    const basic = decode(
      validatedCode(
        compileBasicHighlights({ ...b, highlighting: { enabled: false } })
          .filter,
      ),
    ).rules;
    for (const slot of b.equipment.filter((s) => s.enabled))
      for (const type of slot.typeIds)
        for (const { label, drop } of comparisonSamples(slot, type)) {
          const where = [visibility, slot.slot, label].join(' / ');
          const visible = (rules: typeof full) => {
            const hit = previewDrop(rules, drop).rule;
            return hit?.visibility === 2 ? hit.color : (hit?.visibility ?? 0);
          };
          const result = visible(full);
          assert.equal(result, visible(raw), where);
          const category = (value: number | undefined) =>
            value && value > 3 && value !== pickupColors.dim
              ? 'highlight'
              : value;
          assert.equal(category(result), category(visible(basic)), where);
        }
  }
});

void test('A watch-only slot stays exact in manual and full filters through stage and visibility changes', () => {
  const b = starter();
  const watch = boots(b).watch;
  b.equipment = [{ ...blankSlot('Boots'), watch }];
  const saved = parseConfig(JSON.stringify(b));
  for (const stage of ['leveling', 'starter', 'ancestral', 'final']) {
    for (const visibility of ['show', 'dim', 'hide'] as const) {
      const staged = applyStage(saved, stage, visibility);
      const rules = exported(staged);
      for (const rarity of [16, 32])
        assert.equal(
          previewDrop(rules, { ...drop, rarity }).appearance,
          'Highlighted',
        );
      const other = previewDrop(rules, {
        ...drop,
        rarity: 8,
        uniqueId: undefined,
      });
      assert.equal(
        other.appearance,
        visibility === 'hide'
          ? 'Hidden'
          : visibility === 'dim'
            ? 'Highlighted'
            : 'Show normally',
      );
      if (visibility === 'dim') assert.equal(other.rule?.color, 0xff777777);
      assert.notEqual(
        previewDrop(rules, { ...drop, rarity: 8, greater: [7], affixes: [7] })
          .appearance,
        'Hidden',
      );
      const manual = manualSetup(staged, 'Boots');
      assert.equal(
        previewDrop(manual.filter.rules, drop).appearance,
        'Highlighted',
      );
    }
  }
  saved.equipment[0].enabled = false;
  assert.ok(!compile(saved).filter.rules.some((r) => r.visibility === 2));
});

void test('Reject invalid watched identities and profile metadata even on disabled slots', () => {
  for (const invalid of [
    { typeIds: [] },
    { typeIds: [446833] },
    { typeIds: [446832, 446832] },
    { rarity: 8 },
    { specificIds: [] },
    { specificIds: [208264, 7] },
    { specificIds: [208264, 208264] },
  ]) {
    const b = starter();
    const s = boots(b);
    s.enabled = false;
    s.watch = { ...s.watch!, ...invalid } as Equipment['watch'];
    assert.throws(() => parseConfig(JSON.stringify(b)));
    assert.ok(compile(b).errors.length);
  }
  const invalid = { ...starter(), journey: { linked: ' ' } };
  assert.throws(() => parseConfig(JSON.stringify(invalid)));
  assert.ok(compile(invalid).errors.length);
});

void test('A manual over-budget filter reports the conflict and retains the named items', () => {
  const b = starter();
  b.highlighting = { levels: [1, 2, 3, 4] };
  const result = compile(b);
  assert.ok(result.filter.rules.length > 25);
  assert.match(result.errors.join(' '), /25/);
  assert.equal(
    previewDrop(result.filter.rules, drop).appearance,
    'Highlighted',
  );
});

void test('Stronger ordinary matches leave a genuine preferred Greater Affix in front', () => {
  const b = starter();
  const gloves = b.equipment.find((s) => s.slot === 'Gloves')!;
  const all = gloves.affixes.slice(0, 4).map((a) => a.id);
  const sample = { ...targetSample(gloves), affixes: all, ancestral: true };
  const rules = exported(b);
  const preferred = colorFor(b, 'greater');
  const color = (greater: number[]) =>
    previewDrop(rules, { ...sample, greater }).rule?.color;
  assert.notEqual(color([]), preferred);
  assert.notEqual(color([1924627]), preferred);
  assert.equal(color([1829570]), preferred);
});

void test('A crowded Warlock filter retains preferred colors when the complete tier is too large', () => {
  const b = applyStage(
    importWithVariants(warlock, 'https://maxroll.gg/d4/planner/test#2').build,
    'gaps',
    'dim',
  );
  assert.equal(b.variant, 'Midgame');
  const forced = compile({ ...b, highlighting: { levels: [1] } });
  assert.ok(forced.filter.rules.length > 25);
  const rules = exported(b);
  const preferred = colorFor(b, 'greater');
  assert.ok(rules.some((r) => r.visibility === 2 && r.color === preferred));
  const chest = b.equipment.find((s) => s.slot === 'Chest Armor')!;
  for (const greater of [[], [-1]]) {
    const sample = { ...targetSample(chest), greater };
    assert.notEqual(previewDrop(rules, sample).rule?.color, preferred);
  }
});
