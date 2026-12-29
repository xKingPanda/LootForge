import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { DOMParser as TestDOMParser } from 'linkedom';
import {
  classifyReviewedStat,
  overflowPrefix,
} from '../components/forge/import-review';
import { affixesForSlot, applyStage, newBuild } from '../data/index';
import { decode } from '../filter/codec';
import { compile } from '../filter/compiler';
import { validatedExport } from '../filter/export-check';
import { previewDrop } from '../filter/preview';
import { parseImport } from '../importers/index';
import { findAffix, normalize } from '../importers/shared';
import { parseConfig } from '../storage/index';
import type { Build } from '../types/index';

function planner(file: string) {
  return readFileSync('tests/fixtures/planners/' + file + '.html', 'utf8');
}

function checkRing(build: Build) {
  const gaps = applyStage(build, 'gaps');
  const ring = gaps.equipment.find((s) => s.slot === 'Ring 1')!;
  assert.deepEqual(ring.unresolved, []);
  assert.deepEqual(
    ring.affixes.map((a) => a.id),
    [1829592, 1829584],
  );
  const result = compile(gaps);
  assert.deepEqual(result.errors, []);
  const { rules } = decode(validatedExport(gaps, result.filter));
  const drop = {
    typeId: 446836,
    rarity: 8,
    ancestral: false,
    power: 800,
    greater: [],
    codex: false,
  };
  const hit = previewDrop(rules, { ...drop, affixes: [1829592, 1829584] });
  assert.equal(hit.appearance, 'Highlighted');
  assert.ok(
    hit.rule?.conditions.some((c) => c.type === 6 && c.ids.includes(1829584)),
  );
  for (const affixes of [[1829592], [1829584], [1829592, 1829582]]) {
    assert.equal(
      previewDrop(rules, { ...drop, affixes }).appearance,
      'Show normally',
    );
  }
}

for (const [name, page] of [
  [
    'd4builds',
    planner('d4builds-endgame')
      .replace('Boots', 'Ring 1')
      .replace('Unmapped stat', 'Critical Strike Chance'),
  ],
  [
    'icy-veins',
    planner('icy-veins')
      .replace('Helm', 'Ring 1')
      .replace('Maximum Life', 'Maximum Life<br>Critical Strike Chance'),
  ],
  [
    'mobalytics',
    planner('mobalytics-single')
      .replace('"helm"', '"ring-1"')
      .replace(
        '"maximum-life"}',
        '"maximum-life"}, {"id":"critical-strike-chance"}',
      ),
  ],
  [
    'maxroll',
    planner('maxroll')
      .replace('Boots_Legendary', 'Ring_Legendary')
      .replace('99999999', '1829584'),
  ],
  [
    'infinitybuilds',
    planner('infinitybuilds')
      .replace('boots', 'ring1')
      .replace('affix-unmapped-stat', 'affix-s04-critchancejewelry'),
  ],
]) {
  void test(
    name +
      ' resolves ring Critical Strike Chance in the decoded Fill gaps filter',
    () => {
      Object.assign(globalThis, { DOMParser: TestDOMParser });
      const { build, provider } = parseImport(page);
      assert.equal(provider, name);
      checkRing(build);
    },
  );
}

void test('manual ring choices and guide aliases select the same two native stat families', () => {
  const build = newBuild('Druid');
  for (const ring of build.equipment.filter((s) => s.slot.startsWith('Ring'))) {
    const choices = affixesForSlot(ring.slot, [], 8);
    assert.deepEqual(
      choices
        .filter((a) => /^Critical Strike Chance( \(Rings\))?$/.test(a.name))
        .map((a) => a.id),
      [1829584],
    );
    for (const alias of [
      'Critical Hit Chance',
      'crit-chance',
      'S04_CritChance',
      '0x001BEACE',
      '1829584',
    ])
      assert.equal(findAffix(alias, ring.slot)?.id, 1829584, alias);
    for (const alias of ['Lucky Hit Chance', 'S04_Luck', '1829675'])
      assert.equal(findAffix(alias, ring.slot)?.id, 1829675, alias);
    if (ring.slot === 'Ring 1') {
      ring.affixes = ['Maximum Life', 'Critical Strike Chance'].map(
        (label) => ({
          id: choices.find((a) => a.name.startsWith(label))!.id,
          greater: false,
        }),
      );
    }
  }
  checkRing(build);
  assert.equal(findAffix('Critical Strike Chance', 'Amulet')?.id, 1829582);
  assert.equal(findAffix('Critical Strike Chance', 'Gloves')?.id, 1829582);
  assert.equal(findAffix('S04_CritChanceJewelry', 'Amulet'), undefined);
  assert.equal(
    findAffix('Unrecognized Critical Strike Chance', 'Ring 1'),
    undefined,
  );
});

void test('mixed ring aliases count once and preserve the star, shield Thorns stays distinct from armor', () => {
  const stat = (name: string, greater = false) => ({ name, greater });
  const build = normalize(
    {
      name: 'Slot-specific stats',
      className: 'Paladin',
      warnings: [],
      rows: [
        {
          slot: 'Ring 2',
          stats: [stat('1829584'), stat('Critical Strike Chance', true)],
        },
        {
          slot: 'Off-hand',
          unique: 'Ward of the White Dove',
          stats: [stat('Thorns')],
        },
        { slot: 'Chest Armor', stats: [stat('Thorns')] },
      ],
    },
    '',
  );
  const stats = (slot: string) =>
    build.equipment.find((s) => s.slot === slot)!.affixes;
  assert.deepEqual(stats('Ring 2'), [
    { id: 1829584, greater: true, mode: 'required' },
  ]);
  assert.equal(stats('Off-hand')[0].id, 1829668);
  assert.equal(stats('Chest Armor')[0].id, 1829666);
});

void test('saved ring aliases survive review without duplicating or weakening a required stat', () => {
  const build = newBuild('Paladin');
  const ring = build.equipment.find((s) => s.slot === 'Ring 1')!;
  ring.affixes = [{ id: 1829582, greater: false, mode: 'required' }];
  ring.unresolved = [overflowPrefix + 'Critical Strike Chance (Greater Affix)'];
  const saved = parseConfig(JSON.stringify(build)).equipment.find(
    (s) => s.slot === 'Ring 1',
  )!;
  assert.deepEqual(saved.affixes, ring.affixes);
  const updated = classifyReviewedStat(saved, 0, false);
  assert.deepEqual(updated.affixes, [
    { id: 1829582, greater: true, mode: 'required' },
  ]);
  assert.deepEqual(updated.unresolved, []);
  assert.equal(saved.affixes[0].greater, false);
  saved.affixes = [];
  assert.equal(classifyReviewedStat(saved, 0, false).affixes![0].id, 1829584);
});

void test('a Focus cannot acquire shield Thorns from a guide or manual search', () => {
  for (const id of ['Thorns', '1829666', '1829668'])
    assert.equal(
      findAffix(id, 'Off-hand', 'Necromancer', 8, [446826]),
      undefined,
    );
  for (const type of [446826, 446834, 446827]) {
    const ids = affixesForSlot('Off-hand', [], 8, [type])
      .filter((a) => [1829666, 1829668].includes(a.id))
      .map((a) => a.id);
    assert.deepEqual(ids, type === 446834 ? [1829668] : []);
  }
});
