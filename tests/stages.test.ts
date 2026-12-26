import test from 'node:test';
import assert from 'node:assert/strict';
import {
  affixes,
  applyStage,
  newBuild,
  preset,
  stages,
  typeByName,
} from '../data/index';
import { applyTarget } from '../components/forge/target-search';
import { decode, validatedCode } from '../filter/codec';
import { compile } from '../filter/compiler';
import { previewDrop } from '../filter/preview';
import { targetSample } from '../filter/sample';
import { parseConfig } from '../storage/index';
import type { Build } from '../types/index';

function helm() {
  const build = newBuild('Necromancer');
  build.equipment[0].affixes = [
    'Maximum Life',
    'Armor',
    'Intelligence',
    'Thorns',
  ].map((name) => ({
    id: affixes.find((a) => a.name === name)!.id,
    greater: false,
  }));
  build.equipment[0].behavior = 'only';
  build.categories = { Charm: 'hide', 'Horadric Seal': 'hide' };
  return build;
}

function exported(build: Build) {
  const result = compile(build);
  assert.deepEqual(result.errors, []);
  return decode(validatedCode(result.filter)).rules;
}

for (const [stage, stats, ancestral, ga] of [
  ['leveling', 1, false, 0],
  ['starter', 1, false, 0],
  ['gaps', 2, false, 0],
  ['ancestral', 2, true, 0],
  ['greater', 3, true, 1],
  ['final', 4, true, 2],
] as const) {
  void test(
    stage +
      ' matches the stat, rarity, Ancestral and GA boundaries after export',
    () => {
      const original = helm();
      const b = applyStage(original, stage);
      assert.equal(original.equipment[0].behavior, 'only');
      const rules = exported(parseConfig(JSON.stringify(b)));
      const sample = targetSample(b.equipment[0]);
      const drop = {
        ...sample,
        affixes: sample.affixes.slice(0, stats),
        greater: sample.affixes.slice(0, ga),
        ancestral,
        rarity: 8,
      };
      const highlight = (patch = {}) =>
        previewDrop(rules, { ...drop, ...patch }).rule?.visibility === 2;
      assert.ok(highlight());
      assert.equal(highlight({ rarity: 4 }), stage === 'leveling');
      assert.equal(highlight({ affixes: drop.affixes.slice(0, -1) }), false);
      if (ancestral) assert.equal(highlight({ ancestral: false }), false);
      if (ga)
        assert.equal(highlight({ greater: drop.greater.slice(1) }), false);
    },
  );
}

void test('each stage protects valuable drops and both visible modes contain no hide rules', () => {
  for (const stage of stages) {
    for (const visibility of ['show', 'dim', 'hide'] as const) {
      const build = applyStage(helm(), stage.id, visibility);
      const rules = exported(build);
      assert.equal(
        rules.some((r) => r.visibility === 3),
        visibility === 'hide',
      );
      const miss = {
        ...targetSample(build.equipment[0]),
        affixes: [],
        greater: [],
      };
      const result = (changes = {}) =>
        previewDrop(rules, { ...miss, ...changes }).rule?.visibility;
      assert.equal(
        result(),
        visibility === 'show' ? undefined : visibility === 'dim' ? 2 : 3,
      );
      for (const valuable of [
        { rarity: 16 },
        { rarity: 32 },
        { codex: true },
        { greater: [1], affixes: [1] },
        { typeId: typeByName('Charm')!.id },
        { typeId: typeByName('Horadric Seal')!.id },
      ])
        assert.notEqual(result(valuable), 3);
    }
  }
});

void test('final rolls require starred stats to be Greater while an earlier stage accepts any GA', () => {
  const b = helm();
  b.equipment[0].affixes[0].greater = true;
  const sample = targetSample(b.equipment[0]);
  const drop = {
    ...sample,
    greater: sample.affixes.slice(1, 3),
    ancestral: true,
  };
  const final = exported(applyStage(b, 'final'));
  assert.equal(previewDrop(final, drop).rule?.visibility, undefined);
  assert.equal(
    previewDrop(final, { ...drop, greater: sample.affixes.slice(0, 2) }).rule
      ?.visibility,
    2,
  );
  assert.equal(
    previewDrop(exported(applyStage(b, 'greater')), drop).rule?.visibility,
    2,
  );
});

void test('manual targets follow the stage, short lists scale, special slots avoid ordinary gates', () => {
  const b = applyStage(helm(), 'final');
  const next = applyTarget(
    b,
    {
      kind: 'base',
      typeId: typeByName('Helm')!.id,
      name: 'Helm',
      rarity: 8,
      key: 'helm',
      rank: 1,
      subtitle: 'Helm',
    },
    'Helm',
  ).build;
  assert.equal(next.equipment[0].ancestral, true);
  assert.equal(next.equipment[0].minGreater, 2);
  next.equipment[0].affixes = b.equipment[0].affixes.slice(0, 1);
  const adjusted = preset(next, next.preset);
  assert.equal(adjusted.equipment[0].minimum, 1);
  for (const s of adjusted.equipment.filter((s) => /Charm|Seal/.test(s.slot))) {
    assert.equal(s.ancestral, false);
    assert.equal(s.minGreater, 0);
  }
  assert.equal(preset(adjusted, 'Loose').stage, undefined);
});

void test('stale or empty configurations cannot produce an unsafe stage filter', () => {
  const b = applyStage(helm(), 'starter');
  assert.throws(() => parseConfig(JSON.stringify({ ...b, stage: 'unknown' })));
  const { stage: _stage, ...broken } = b;
  assert.throws(() => parseConfig(JSON.stringify(broken)));
  assert.ok(compile(applyStage(newBuild(), 'starter', 'hide')).errors.length);
  for (const conflict of [
    { protectGA: false },
    { protectCodex: false },
    { hideLowRarity: true },
    { categories: { Charm: 'hide' as const } },
  ]) {
    assert.ok(compile({ ...b, ...conflict }).errors.length);
  }
  b.equipment[0].behavior = 'only';
  assert.ok(compile(b).errors.length);
});
