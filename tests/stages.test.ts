import { manualRules } from '../filter/manual';
import { archivedGuide } from '../data/examples';
import { readdirSync, readFileSync } from 'node:fs';
import { verifyBuild } from '../filter/verify-build';
import { importWithVariants, switchVariant } from '../importers/variants';
import { hasSealRequirements } from '../filter/progression';
import { rollLimit } from '../filter/roll-limit';
import { partialHighlights } from '../filter/partial';
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  affixes,
  applyStage,
  newBuild,
  legacyVersion,
  version,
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

void test('partial highlights preserve unresolved slots and never inherit Hide', () => {
  const build = applyStage(helm(), 'gaps', 'hide');
  const chest = build.equipment[1];
  chest.enabled = true;
  chest.unresolved = ['Unknown planner stat'];
  const original = structuredClone(build);
  assert.ok(compile(build).errors.length);
  const partial = partialHighlights(build);
  assert.ok(partial);
  assert.deepEqual(partial.skipped, [chest.slot]);
  const rules = decode(validatedCode(partial.filter)).rules;
  assert.ok(rules.every((r) => r.visibility !== 3));
  assert.equal(
    previewDrop(rules, targetSample(build.equipment[0])).rule?.visibility,
    2,
  );
  assert.equal(previewDrop(rules, targetSample(chest)).rule, undefined);
  assert.deepEqual(build, original);
  assert.equal(partialHighlights({ ...build, protectGA: false }), null);
  build.equipment[0].unresolved = ['Unknown'];
  assert.equal(partialHighlights(build), null);
});

void test('saved planner variants keep valuable drops visible at every stage and visibility setting', () => {
  const folder = 'tests/fixtures/requested-builds/';
  let completed = 0,
    highlights = 0,
    protectedDrops = 0;
  const extraRolls = ['Maximum Life', 'Armor', 'Movement Speed'].map(
    (name) => affixes.find((a) => a.name === name)!.id,
  );
  for (const file of readdirSync(folder).filter((name) =>
    name.endsWith('.json'),
  )) {
    const source = JSON.parse(readFileSync(folder + file, 'utf8'));
    const { build } = importWithVariants(
      source,
      'https://' + file.split('-')[0] + '.gg/diablo-4/builds/test',
    );
    assert.ok(build.variants);
    for (const entry of build.variants.entries) {
      const variant = switchVariant(build, entry.id);
      for (const stage of stages)
        for (const visibility of ['show', 'dim', 'hide'] as const) {
          const current = applyStage(variant, stage.id, visibility);
          const context = [file, entry.name, stage.id, visibility].join(' / ');
          const full = compile(current);
          assert.deepEqual(full.errors, [], context);
          assert.equal(partialHighlights(current), null, context);
          const rules = decode(validatedCode(full.filter)).rules;
          assert.ok(rules.length > 0 && rules.length <= 25, context);
          if (visibility !== 'hide')
            assert.ok(
              rules.every((r) => r.visibility !== 3),
              context,
            );
          completed++;
          for (const s of current.equipment.filter((s) => s.enabled)) {
            const where = context + ' / ' + s.slot;
            assert.ok(s.typeIds.length, where);
            const drop = targetSample(s);
            // The minimum GA count includes rolls outside the planner's short stat list.
            for (const id of extraRolls) {
              if (drop.greater.length >= (s.minGreater || 0)) break;
              if (!drop.affixes.includes(id)) {
                drop.affixes.push(id);
                drop.greater.push(id);
              }
            }
            assert.ok(drop.affixes.length <= rollLimit(s), where);
            const hit = previewDrop(rules, drop).rule;
            if (
              s.slot === 'Seal' &&
              (s.rarity === 32 || !hasSealRequirements(s))
            ) {
              assert.equal(hit?.visibility ?? 0, 0, where);
            } else {
              assert.equal(hit?.visibility, 2, where);
              assert.notEqual(hit?.color, 0xff777777, where);
              highlights++;
            }
            const sample = {
              ...drop,
              affixes: [],
              greater: [],
              uniqueId: undefined,
              setId: undefined,
              rarity: 8,
            };
            for (const valuable of [
              { rarity: 16 },
              { rarity: 32 },
              { codex: true },
              { greater: [1], affixes: [1] },
            ]) {
              assert.notEqual(
                previewDrop(rules, { ...sample, ...valuable }).rule?.visibility,
                3,
                where,
              );
              protectedDrops++;
            }
          }
        }
    }
  }
  assert.equal(completed, 594);
  assert.equal(highlights, 9378);
  assert.equal(protectedDrops, 38808);
});

void test('archive recovery requires a matching public guide and leaves other builds alone', () => {
  const link = 'https://mobalytics.gg/diablo-4/builds/zealspin-paladin-aoelena';
  assert.equal(archivedGuide(link + '/?variant=1')?.name, 'Zealspin');
  assert.equal(archivedGuide(link + '-other'), undefined);
  assert.equal(archivedGuide(link.replace('.gg', '.gg.invalid')), undefined);
  assert.equal(archivedGuide('bad'), undefined);
});
void test('manual setup preserves order, highlight colors, Greater stats and Hide', () => {
  const list = manualRules(
    'Build',
    [
      {
        name: 'Helmet',
        enabled: true,
        visibility: 2,
        color: 0xff001234,
        conditions: [
          {
            type: 6,
            ids: [affixes[0].id],
            greater: [affixes[0].id],
            value1: 1,
          },
        ],
      },
      { name: 'Other', enabled: true, visibility: 3, conditions: [] },
    ],
    false,
  );
  assert.ok(list.includes('1. Helmet | Highlight #001234'));
  assert.ok(list.includes('★ Greater ' + affixes[0].name));
  assert.ok(list.indexOf('2. Other | Hide') > list.indexOf('1. Helmet'));
});

void test('old Seal selections never silently adopt replacement effects', () => {
  const b = newBuild('Druid');
  b.dataVersion = legacyVersion;
  const slot = b.equipment.find((s) => s.slot === 'Seal')!;
  slot.enabled = true;
  slot.affixes = [2581780, 2581784, 2581776].map((id) => ({
    id,
    greater: true,
  }));
  const restored = parseConfig(JSON.stringify(b));
  assert.equal(restored.dataVersion, version);
  const seal = restored.equipment.find((s) => s.slot === 'Seal')!;
  assert.equal(seal.affixes.length, 0);
  assert.equal(seal.unresolved.length, 3);
  assert.ok(
    compile(applyStage(restored, 'starter')).errors.some((e) =>
      e.includes('unresolved'),
    ),
  );
  assert.deepEqual(parseConfig(JSON.stringify(restored)), restored);
});

void test('variant checks respect active edits and missing variants without changing the build', () => {
  const { build } = importWithVariants(
    JSON.parse(
      readFileSync(
        'tests/fixtures/requested-builds/mobalytics-sorcerer-firewall-endgame-tower-build-guide.json',
        'utf8',
      ),
    ),
    'https://mobalytics.gg/diablo-4/builds/test',
  );
  const before = structuredClone(build);
  const report = verifyBuild(build);
  assert.deepEqual(report.errors, []);
  assert.equal(report.total, 36);
  assert.equal(report.passed, 36);
  assert.ok(report.targets > 0);
  assert.equal(report.protections, report.targets * 4);
  assert.deepEqual(build, before);
  build.equipment.find((s) => s.enabled)!.unresolved.push('Unknown stat');
  const partial = verifyBuild(build);
  assert.equal(partial.passed, 18);
  assert.match(partial.errors.join(' '), /Unknown stat/);
  const other = build.variants!.entries.find(
    (v) => v.id !== build.variants!.activeId,
  )!;
  other.build = undefined;
  assert.equal(verifyBuild(build).passed, 0);
});
