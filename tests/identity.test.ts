import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { applyStage, preset, stages } from '../data/index';
import { decode, validatedCode } from '../filter/codec';
import { compile, compileBasicHighlights } from '../filter/compiler';
import { pickupColors } from '../filter/pickup';
import { previewDrop, type Drop } from '../filter/preview';
import { parseImport } from '../importers/index';
import { normalize } from '../importers/shared';
import type { Build, Rule } from '../types/index';

// The older full planner fixtures have Legendary gloves. Use the Endgame row
// recorded in the December 28 Shield Charge audit.
function shieldCharge() {
  return normalize(
    {
      name: 'Shield Charge',
      variant: 'Endgame',
      className: 'Paladin',
      warnings: [],
      rows: [
        {
          slot: 'Gloves',
          unique: 'Fists of Fate',
          mythic: true,
          stats: [1834112, 1829586, 1829582, 1829570].map((id) => ({
            name: String(id),
            greater: false,
          })),
        },
      ],
    },
    'https://maxroll.gg/d4/build-guides/shield-charge-paladin-guide',
  );
}

const fists: Drop = {
  typeId: 446833,
  uniqueId: 186283,
  rarity: 16,
  ancestral: true,
  affixes: [1834112, 1829586, 1829582],
  greater: [1834112],
  power: 800,
  codex: false,
};

function assertIdentity(rules: Rule[], drop: Drop) {
  const hit = previewDrop(rules, drop);
  assert.equal(hit.appearance, 'Highlighted', hit.explanation);
  assert.notEqual(hit.rule?.color, pickupColors.dim);
  assert.ok(
    rules.some(
      (r) =>
        r.enabled &&
        r.visibility === 2 &&
        r.conditions.some(
          (c) => c.type === 8 && c.ids.includes(drop.uniqueId!),
        ) &&
        r.conditions.every((c) =>
          c.type === 1
            ? !!(c.value1! & drop.rarity)
            : c.type === 5
              ? c.ids.includes(drop.typeId)
              : c.type === 8,
        ),
    ),
    'The named item needs an independent highlight without roll requirements',
  );
}

function exported(build: Build) {
  const result = compile(build);
  assert.deepEqual(result.errors, []);
  return decode(validatedCode(result.filter)).rules;
}

void test('Shield Charge preserves the Mythic preference and highlights ordinary Fists of Fate', () => {
  const build = shieldCharge();
  const gloves = build.equipment.find((s) => s.slot === 'Gloves')!;
  assert.equal(gloves.rarity, 32);
  assert.deepEqual(gloves.specificIds, [186283]);
  assert.equal(gloves.affixes.length, 4);
  for (const b of [
    ...stages.map(({ id }) => applyStage(build, id)),
    preset(build, 'Endgame'),
    preset(build, 'Best-in-Slot'),
  ]) {
    const rules = exported(b);
    for (const list of [
      rules,
      compile(b, { optimize: false }).filter.rules,
      decode(validatedCode(compileBasicHighlights(b).filter)).rules,
    ]) {
      assertIdentity(list, fists);
      assertIdentity(list, { ...fists, greater: [], affixes: [] });
      const full = {
        ...fists,
        affixes: [...fists.affixes, 1829570],
        greater: [1834112, 1829586],
      };
      assertIdentity(list, full);
      assert.equal(
        previewDrop(list, { ...full, rarity: 32 }).appearance,
        'Highlighted',
      );
      for (const rarity of [16, 32]) {
        const other = previewDrop(list, { ...full, rarity, uniqueId: 2587890 });
        assert.ok(['Shown', 'Show normally'].includes(other.appearance));
      }
    }
  }
  const rules = exported(applyStage(build, 'starter'));
  const preferred = previewDrop(rules, { ...fists, rarity: 32 });
  const other = previewDrop(rules, fists);
  assert.equal(preferred.rule?.color, pickupColors.named);
  assert.ok(preferred.index < other.index);
  assert.notEqual(preferred.rule?.color, other.rule?.color);
  assert.equal(gloves.rarity, 32);
});

void test('Lazy Shadow Reapers keeps Deathgrip with three stats and only one starred GA', () => {
  const { build } = parseImport(
    readFileSync('tests/mobalytics-talisman.html', 'utf8'),
    'https://mobalytics.gg/diablo-4/builds/lazy-shadow-reapers-ancestral-mythic#ca42cba6-c1b3-4cb4-9cce-70b15a4a5d94-equipment-0',
  );
  const gloves = build.equipment.find((s) => s.slot === 'Gloves')!;
  assert.deepEqual(gloves.specificIds, [2587890]);
  assert.deepEqual(
    gloves.affixes.filter((a) => a.greater).map((a) => a.id),
    [1829586, 1928783],
  );
  const deathgrip = {
    ...fists,
    uniqueId: 2587890,
    affixes: [1829586, 1928783, 1829566],
    greater: [1829586],
  };
  const only = preset(build, 'Loose');
  only.equipment.find((s) => s.slot === 'Gloves')!.behavior = 'only';
  for (const b of [
    build,
    preset(build, 'Best-in-Slot'),
    preset(build, 'Endgame'),
    only,
    applyStage(build, 'final', 'hide'),
  ]) {
    const rules = exported(b);
    assert.ok(!rules.some((r) => r.visibility === 3));
    assert.notEqual(previewDrop(rules, deathgrip).appearance, 'Hidden');
    assert.notEqual(
      previewDrop(rules, { ...deathgrip, greater: [] }).appearance,
      'Hidden',
    );
    const exact = {
      ...deathgrip,
      affixes: [...deathgrip.affixes, 1834112],
      greater: [1829586, 1928783],
    };
    assert.equal(previewDrop(rules, exact).appearance, 'Highlighted');
  }
  assert.equal(
    previewDrop(exported(preset(build, 'Endgame')), deathgrip).appearance,
    'Highlighted',
  );
});

void test('a hypothetical superior Unique power cannot affect visibility', () => {
  const rules = exported(shieldCharge());
  const superior = { ...fists, hypotheticalPowerRoll: 'superior' };
  assertIdentity(rules, superior);
  assert.deepEqual(previewDrop(rules, superior), previewDrop(rules, fists));
});

void test('linked Mythic goals cover only verified ordinary IDs, respecting Show and pause', () => {
  const build = applyStage(shieldCharge(), 'starter');
  const s = build.equipment.find((i) => i.slot === 'Gloves')!;
  s.action = 0;
  assert.notEqual(
    previewDrop(exported(build), fists).appearance,
    'Highlighted',
  );
  s.watch = { specificIds: s.specificIds, typeIds: s.typeIds, rarity: 32 };
  s.specificIds = [];
  s.rarity = 8;
  assertIdentity(exported(build), fists);
  s.enabled = false;
  assert.notEqual(
    previewDrop(exported(build), fists).appearance,
    'Highlighted',
  );
  const helm = build.equipment.find((i) => i.slot === 'Helm')!;
  helm.enabled = true;
  helm.watch = {
    specificIds: [609820, 2646291],
    typeIds: [446830],
    rarity: 32,
  };
  const rules = exported(build);
  const sample = { ...fists, typeId: 446830 };
  assertIdentity(rules, { ...sample, uniqueId: 2646291 });
  assert.notEqual(
    previewDrop(rules, { ...sample, uniqueId: 609820 }).appearance,
    'Highlighted',
  );
});
