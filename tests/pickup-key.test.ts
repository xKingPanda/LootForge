import assert from 'node:assert/strict';
import test from 'node:test';
import { applyStage, blankSlot, newBuild } from '../data/index';
import { decode, validatedCode } from '../filter/codec';
import { compile, condition } from '../filter/compiler';
import { pickupColors } from '../filter/pickup';
import { pickupCue, pickupKey } from '../filter/pickup-key';
import { importWithVariants } from '../importers/variants';
import type { Build, Rule } from '../types/index';
import paladin from './fixtures/requested-builds/maxroll-shield-of-retribution-paladin-guide.json';

function example(): Build {
  const slot = blankSlot('Ring 1', [100]);
  slot.affixes = [10, 20, 30].map((id) => ({ id, greater: false }));
  return {
    ...newBuild(),
    stage: 'starter',
    preset: 'Season start',
    equipment: [slot],
  };
}

function highlight(color: number, ...conditions: Rule['conditions']): Rule {
  return {
    name: 'Matching equipment',
    enabled: true,
    visibility: 2,
    color,
    conditions: [condition(5, [100]), ...conditions],
  };
}
const possible = highlight(
  pickupColors.possible,
  condition(6, [10, 20, 30], 1),
);
const strong = highlight(pickupColors.strong, condition(6, [10, 20, 30], 2));

void test('Drop colors reflect active highlights and ignore merged or misleading rule names', () => {
  const build = example();
  const rules = [
    { ...possible, name: 'Preferred GA' },
    { ...strong, enabled: false },
    { ...strong, visibility: 0 },
    { ...strong, visibility: 3 },
    highlight(pickupColors.named),
    highlight(pickupColors.preferred),
    highlight(pickupColors.strong, condition(6, [10, 20], 1)),
  ];
  assert.deepEqual(pickupKey(build, rules).cues, ['Possible']);
  assert.equal(
    pickupCue(build, highlight(pickupColors.strong, condition(4, [], 1))),
    'Strong',
  );
  assert.equal(
    pickupCue(
      build,
      highlight(pickupColors.preferred, condition(6, [10], 1, [10])),
    ),
    'Preferred',
  );
  assert.equal(
    pickupCue(build, highlight(pickupColors.named, condition(8, [42]))),
    'Named',
  );
  assert.equal(pickupCue(build, highlight(pickupColors.dim)), 'Dim');
});

void test('A familiar color alone never labels custom or classic highlights', () => {
  const build = example();
  for (const settings of [
    { stage: undefined },
    { colors: { legendary: '#65b7b0' } },
    { highlighting: { style: 'classic' as const } },
    { highlighting: { enabled: false } },
    { highlighting: { levels: [1, 2] } },
    { highlighting: { colors: { 1: '#65b7b0' } } },
  ]) {
    assert.deepEqual(
      pickupKey({ ...build, ...settings }, [strong, possible]).cues,
      [],
    );
  }
});

void test('Shared ring rules respect first match and partial two-stat coverage', () => {
  const build = example();
  const pair = highlight(pickupColors.strong, condition(6, [10, 20], 2));
  assert.deepEqual(pickupKey(build, [strong, possible]).strong, ['Ring 1']);
  assert.deepEqual(pickupKey(build, [pair, possible]).mixed, ['Ring 1']);
  assert.deepEqual(pickupKey(build, [possible, strong]).same, ['Ring 1']);
  assert.deepEqual(pickupKey(build, [possible]).same, ['Ring 1']);
  assert.deepEqual(pickupKey(build, [strong]).same, []);
  build.equipment[0].affixes[2].mode = 'ignored';
  assert.deepEqual(pickupKey(build, [pair, possible]).strong, ['Ring 1']);
  build.equipment[0].minimum = 2;
  assert.deepEqual(pickupKey(build, [pair, possible]).strong, []);
});

void test('Strong explains only the kinds of blue rules in the export', () => {
  const build = example();
  const required = highlight(pickupColors.strong, condition(4, [], 1));
  const listed = highlight(pickupColors.strong, condition(6, [10], 1, [10]));
  assert.equal(pickupKey(build, [strong]).strongReason, 'stats');
  assert.equal(pickupKey(build, [required, listed]).strongReason, 'greater');
  assert.equal(pickupKey(build, [strong, listed]).strongReason, 'either');
  assert.equal(pickupKey(build, [possible]).strongReason, undefined);
});

void test('A required stat and an extra one turn blue only for valid pairs', () => {
  const build = example();
  build.equipment[0].affixes[0].mode = 'required';
  const pair = highlight(
    pickupColors.strong,
    condition(6, [10], 1),
    condition(7, [20, 30], 1),
  );
  assert.deepEqual(pickupKey(build, [pair, possible]).strong, ['Ring 1']);
});

void test('A starred example can lose its dedicated color without dropping its target', () => {
  const build = example();
  build.equipment[0].affixes[0].greater = true;
  const preferred = highlight(
    pickupColors.preferred,
    condition(6, [10], 1, [10]),
  );
  assert.deepEqual(
    pickupKey(build, [preferred, strong, possible]).sharedStars,
    [],
  );
  assert.deepEqual(pickupKey(build, [strong, possible]).sharedStars, [
    'Ring 1',
  ]);
  assert.deepEqual(pickupKey(build, [possible]).sharedStars, ['Ring 1']);
  build.stage = 'final';
  assert.deepEqual(pickupKey(build, [strong, possible]).sharedStars, []);
});

void test('The key follows a decoded starter filter, including slots that share a color', () => {
  const build = applyStage(
    importWithVariants(paladin, 'https://maxroll.gg/d4/planner/test#1').build,
    'starter',
  );
  const { filter, errors } = compile(build);
  assert.deepEqual(errors, []);
  const rules = decode(validatedCode(filter)).rules;
  const key = pickupKey(build, rules);
  assert.ok(key.cues.includes('Possible'));
  assert.ok(key.strong.length > 0);
  for (const rule of rules.filter((r) => r.enabled && r.visibility === 2)) {
    assert.ok(pickupCue(build, rule), rule.name);
  }
  const capped = pickupKey(
    build,
    rules.filter((r) => r.color !== pickupColors.strong),
  );
  assert.equal(capped.cues.includes('Strong'), false);
  assert.equal(capped.strong.length, 0);
  for (const slot of key.strong) assert.ok(capped.same.includes(slot), slot);
});
