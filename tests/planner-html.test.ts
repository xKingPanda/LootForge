import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DOMParser as TestDOMParser } from 'linkedom';
import { importWithVariants, switchVariant } from '../importers/variants';
import { applyStage } from '../data/index';
import { compile } from '../filter/compiler';
import type { Build } from '../types/index';

function checkSetup(
  build: Build,
  name: string,
  slot: string,
  unknown?: string,
) {
  assert.equal(build.class, 'Druid');
  assert.equal(build.variant, name);
  const active = build.equipment.filter((s) => s.enabled);
  assert.deepEqual(
    active.map((s) => s.slot),
    [slot],
  );
  assert.deepEqual(
    active[0].affixes.map((a) => a.id),
    [1829592],
  );
  assert.deepEqual(active[0].unresolved, unknown ? [unknown] : []);
  const result = compile(applyStage(build, 'starter', 'show'));
  if (unknown) {
    assert.match(result.errors.join(' '), /Boots: review unresolved/);
    assert.deepEqual(result.filter.rules, []);
  } else assert.deepEqual(result.errors, []);
}

function saved(file: string) {
  return importWithVariants(
    readFileSync('tests/fixtures/planners/' + file + '.html', 'utf8'),
  );
}

for (const [source, active, ids, unknown, missing] of [
  [
    'maxroll',
    '1',
    ['0', '1'],
    '99999999',
    /does not contain Maxroll planner equipment/,
  ],
  [
    'mobalytics',
    '7',
    ['7', '4', '2', '8'],
    'unmapped-stat',
    /did not include build data/,
  ],
  ['icy-veins', '0', ['0', '1'], 'Unmapped stat', /no supported gear/],
  [
    'infinitybuilds',
    'v-b',
    ['v-a', 'v-b'],
    'unmapped_stat',
    /supported gear payload/,
  ],
] as const) {
  void test(
    source + ' saved HTML keeps each setup and its unresolved stats separate',
    () => {
      Object.assign(globalThis, { DOMParser: TestDOMParser });
      const { provider, build, sourceUrl } = saved(source);
      assert.equal(provider, source);
      assert.equal(build.variants?.activeId, active);
      assert.deepEqual(
        build.variants?.entries.map((e) => e.id),
        ids,
      );
      const starter = switchVariant(build, ids[0]);
      checkSetup(starter, 'Starter', 'Helm');
      const endgame = switchVariant(starter, ids[1]);
      checkSetup(endgame, 'Endgame', 'Boots', unknown);
      checkSetup(switchVariant(endgame, ids[0]), 'Starter', 'Helm');
      if (source === 'mobalytics') {
        checkSetup(switchVariant(build, ids[2]), 'Bossing', 'Gloves');
        checkSetup(switchVariant(build, ids[3]), 'Farming', 'Pants');
      }
      assert.throws(
        () =>
          importWithVariants('<link rel="canonical" href="' + sourceUrl + '">'),
        missing,
      );
    },
  );
}

void test('D4Builds saved HTML keeps each rendered loadout independent', () => {
  Object.assign(globalThis, { DOMParser: TestDOMParser });
  const starter = saved('d4builds-starter');
  const endgame = saved('d4builds-endgame');
  assert.equal(starter.provider, 'd4builds');
  assert.equal(endgame.provider, 'd4builds');
  assert.equal(starter.build.variants, undefined);
  assert.equal(endgame.build.variants, undefined);
  checkSetup(starter.build, 'Starter', 'Helm');
  checkSetup(endgame.build, 'Endgame', 'Boots', 'Unmapped stat');
});

void test('a missing Maxroll item blocks only its own profile', () => {
  const planner = {
    class: 'Druid',
    data: {
      profiles: [
        { name: 'Starter', items: { helm: 'a' } },
        { name: 'Endgame', items: { boots: 'missing' } },
      ],
      items: {
        a: { id: 'Helm_Legendary_Generic_053', explicits: [{ nid: 1829592 }] },
      },
    },
  };
  const url = 'https://maxroll.gg/d4/planner/abc123';
  const { build } = importWithVariants(planner, url);
  assert.throws(() => switchVariant(build, '1'), /Missing planner item boots/);
  assert.throws(
    () => importWithVariants(planner, url + '#2'),
    /Missing planner item boots/,
  );
  checkSetup(build, 'Starter', 'Helm');
});
