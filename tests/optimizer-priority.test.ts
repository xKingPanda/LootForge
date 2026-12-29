import assert from 'node:assert/strict';
import test from 'node:test';
import { affixes, applyStage, newBuild } from '../data/index';
import { decode } from '../filter/codec';
import { compile, condition } from '../filter/compiler';
import { validatedExport } from '../filter/export-check';
import { optimize } from '../filter/optimizer';
import { pickupColors } from '../filter/pickup';
import { previewDrop } from '../filter/preview';
import { targetSample } from '../filter/sample';
import { importWithVariants } from '../importers/variants';
import type { Build, Rule } from '../types/index';
import paladin from './fixtures/requested-builds/maxroll-shield-of-retribution-paladin-guide.json';

function exported(build: Build) {
  const { filter, errors } = compile(build);
  assert.deepEqual(errors, []);
  return decode(validatedExport(build, filter)).rules;
}

void test('a shared ring keeps its highlight at equal priority regardless of the Show slot order', () => {
  const build = applyStage(newBuild('Necromancer'), 'starter', 'dim');
  const [show, target] = build.equipment.filter((s) =>
    s.slot.startsWith('Ring'),
  );
  const [life, speed] = ['Maximum Life', 'Attack Speed'].map(
    (name) => affixes.find((a) => a.scope === 'gear' && a.name === name)!.id,
  );
  show.action = 0;
  show.affixes = [{ id: life, greater: false }];
  target.affixes = [{ id: speed, greater: false }];
  const hit = { ...targetSample(target), affixes: [life, speed], greater: [] };
  for (const order of [
    [show, target],
    [target, show],
  ]) {
    build.equipment = order;
    const rules = exported(build);
    assert.equal(previewDrop(rules, hit).rule?.color, pickupColors.possible);
    assert.equal(
      previewDrop(rules, { ...hit, affixes: [life] }).appearance,
      'Shown',
    );
    assert.equal(
      previewDrop(rules, { ...hit, affixes: [] }).rule?.color,
      pickupColors.dim,
    );
  }
  show.priority = 1;
  assert.equal(previewDrop(exported(build), hit).appearance, 'Shown');
});

void test('one listed GA per Paladin gear slot fits without dropping any alternative or accepting unrelated stars', () => {
  const build = applyStage(
    importWithVariants(paladin, 'https://maxroll.gg/d4/planner/test#1').build,
    'starter',
  );
  build.equipment = build.equipment.filter((s) => !/Charm|Seal/.test(s.slot));
  build.equipment.forEach((s, i) => {
    s.minPower = 700 + i;
    s.greater = 1;
    for (const a of s.affixes) a.greater = false;
  });
  const raw = compile(build, { optimize: false }).filter.rules;
  assert.ok(raw.filter((r) => r.visibility === 2).length > 25);
  const rules = exported(build);
  assert.ok(rules.length <= 25);
  for (const slot of build.equipment) {
    const sample = { ...targetSample(slot), ancestral: true };
    for (const { id } of slot.affixes) {
      const hit = { ...sample, affixes: [id], greater: [id] };
      assert.equal(
        previewDrop(rules, hit).rule?.color,
        pickupColors.strong,
        slot.slot,
      );
      for (const greater of [[], [-1]]) {
        const miss = { ...hit, affixes: [id, ...greater], greater };
        assert.notEqual(
          previewDrop(rules, miss).appearance,
          'Highlighted',
          slot.slot,
        );
      }
    }
  }
});

void test('starred alternative unions respect list bounds, mixed qualifiers and intervening colors', () => {
  function rule(ids: number[], minimum = 1, greater = ids): Rule {
    return {
      name: 'Starred',
      enabled: true,
      visibility: 2,
      color: pickupColors.strong,
      conditions: [condition(6, ids, minimum, greater)],
    };
  }
  const first = rule([1, 2]);
  const last = rule([2, 3]);
  const merged = optimize([first, last]);
  assert.deepEqual(merged[0].conditions, [
    condition(6, [1, 2, 3], 1, [1, 2, 3]),
  ]);
  assert.equal(merged.length, 1);
  const alternatives = [1, 2].map((id) => ({
    ...first,
    conditions: [condition(6, [4], 1), condition(7, [id], 1, [id])],
  }));
  assert.deepEqual(optimize(alternatives)[0].conditions, [
    condition(6, [4], 1),
    condition(7, [1, 2], 1, [1, 2]),
  ]);
  const blocker = { ...rule([3]), color: pickupColors.preferred };
  const sample = {
    ...targetSample(newBuild().equipment[0]),
    affixes: [3],
    greater: [3],
  };
  assert.equal(
    previewDrop(optimize([first, blocker, last]), sample).rule?.color,
    blocker.color,
  );
  assert.equal(optimize([first, rule([3, 4], 1, [3])]).length, 2);
  assert.equal(optimize([rule([1, 2], 2), rule([3, 4], 2)]).length, 2);
  const ids = Array.from({ length: 16 }, (_, i) => i + 1);
  assert.equal(
    optimize([rule(ids.slice(0, 8)), rule(ids.slice(8, 15))]).length,
    1,
  );
  assert.equal(optimize([rule(ids.slice(0, 8)), rule(ids.slice(8))]).length, 2);
});
