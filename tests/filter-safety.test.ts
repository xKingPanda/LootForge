import assert from 'node:assert/strict';
import test from 'node:test';
import { applyStage, newBuild, preset, stages } from '../data/index';
import { decode, validatedCode } from '../filter/codec';
import { compile, compileBasicHighlights } from '../filter/compiler';
import { validatedExport } from '../filter/export-check';
import { manualRules } from '../filter/manual';
import { previewDrop } from '../filter/preview';
import { targetSample } from '../filter/sample';
import { verifyBuild } from '../filter/verify-build';
import type { Build, Rule } from '../types/index';

function partialGuide() {
  const b = newBuild('Necromancer');
  b.equipment = [b.equipment[0]];
  b.equipment[0].baseSelected = true;
  return b;
}

function check(build: Build) {
  const original = structuredClone(build);
  for (const result of [
    compile(build, { optimize: false }),
    compile(build),
    compileBasicHighlights(build),
  ]) {
    assert.deepEqual(result.errors, []);
    assert.ok(result.filter.rules.length);
    const rules = decode(validatedCode(result.filter)).rules;
    assert.deepEqual(rules, result.filter.rules);
    assert.ok(
      rules.every((r) => [0, 2].includes(r.visibility)),
      build.preset,
    );
    const boots = newBuild('Necromancer').equipment.find(
      (s) => s.slot === 'Boots',
    )!;
    for (const rarity of [1, 2, 4, 8, 16, 32]) {
      const miss = {
        ...targetSample(boots),
        rarity,
        affixes: [],
        greater: [],
        horadric: rarity === 8,
      };
      assert.notEqual(previewDrop(rules, miss).appearance, 'Hidden');
    }
  }
  assert.deepEqual(build, original);
}

for (const name of ['Endgame', 'Best-in-Slot'] as const) {
  void test(
    name + ' with Show cannot hide a missed Unique or uncovered type',
    () => {
      const build = preset(partialGuide(), name);
      build.unmatched = 'show';
      check(build);
    },
  );
}

void test('category, low rarity and Keep matches only preferences stay dormant', () => {
  const build = preset(partialGuide(), 'Loose');
  build.equipment[0].behavior = 'only';
  build.hideLowRarity = true;
  build.categories = { Charm: 'hide', 'Horadric Seal': 'hide' };
  assert.deepEqual(verifyBuild(build).errors, []);
  check(build);
});

void test('missing slots and Horadric equipment survive every stage and visibility preference', () => {
  for (const stage of stages)
    for (const mode of ['show', 'dim', 'hide'] as const)
      check(applyStage(partialGuide(), stage.id, mode));
});

void test('a destructive fallback blocks code and manual export in either order', () => {
  const filter = compile(applyStage(partialGuide(), 'starter')).filter;
  const hide: Rule = {
    name: 'Unsafe fallback',
    enabled: true,
    visibility: 3,
    conditions: [],
  };
  for (const rules of [
    [hide, ...filter.rules],
    [...filter.rules, hide],
  ]) {
    assert.throws(
      () => validatedCode({ ...filter, rules }),
      /Hide.*regenerate/i,
    );
    assert.throws(
      () => manualRules(filter.name, rules, []),
      /Hide.*regenerate/i,
    );
  }
});

void test('an earlier Show cannot silently swallow an ordinary counterpart highlight', () => {
  const b = partialGuide();
  const item = newBuild('Necromancer').equipment.find(
    (s) => s.slot === 'Gloves',
  )!;
  Object.assign(item, {
    specificIds: [186283],
    rarity: 32,
    enabled: true,
    action: 2,
  });
  b.equipment = [item];
  const { filter, errors } = compile(b);
  assert.deepEqual(errors, []);
  const show: Rule = {
    name: 'Broad Show',
    enabled: true,
    visibility: 0,
    conditions: [],
  };
  assert.doesNotThrow(() => validatedExport(b, filter));
  assert.throws(
    () => validatedExport(b, { ...filter, rules: [show, ...filter.rules] }),
    /ordinary Unique.*Fists of Fate/,
  );
  assert.throws(
    () => validatedExport(b, { ...filter, rules: [show] }),
    /ordinary Unique/,
  );
});
