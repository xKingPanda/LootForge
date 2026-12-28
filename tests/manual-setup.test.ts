import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { examples } from '../data/examples';
import {
  affixes,
  applyStage,
  newBuild,
  preset,
  setSlotStage,
  stages,
} from '../data/index';
import { decode, validatedCode } from '../filter/codec';
import { compile } from '../filter/compiler';
import { firstSetupChange } from '../filter/comparison';
import {
  compactManualSetup,
  manualSetup,
  setupTargets,
} from '../filter/manual-setup';
import { comparisonSamples, outcome } from '../filter/export-check';
import { pickupColors } from '../filter/pickup';
import { partialHighlights } from '../filter/partial';
import { previewDrop } from '../filter/preview';
import { targetSample } from '../filter/sample';
import { unavailableItem } from '../filter/seasonal';
import { importWithVariants, switchVariant } from '../importers/variants';
import type { Build } from '../types/index';

function slot(build: Build, name: string) {
  return build.equipment.find((s) => s.slot === name)!;
}

function rings() {
  const build = newBuild('Necromancer');
  build.name = 'Necromancer rings and boots for the next gear upgrade';
  slot(build, 'Ring 1').affixes = [
    'Maximum Life',
    'Critical Strike Chance',
    'Critical Strike Damage',
    'Attack Speed',
  ].map((name) => ({
    id: affixes.find((a) => a.scope === 'gear' && a.name === name)!.id,
    greater: false,
  }));
  slot(build, 'Ring 2').baseSelected = true;
  slot(build, 'Boots').baseSelected = true;
  return applyStage(build, 'gaps', 'hide');
}

void test('a single-slot checklist uses the color its minimum can guarantee', () => {
  const starter = applyStage(rings(), 'starter', 'show');
  const item = slot(starter, 'Ring 1');
  const sample = { ...targetSample(item), greater: [] };
  const basic = manualSetup(starter, item.slot);
  const full = manualSetup(starter, null);
  assert.equal(outcome(full.filter.rules, sample).color, pickupColors.strong);
  assert.equal(
    outcome(basic.filter.rules, sample).color,
    pickupColors.possible,
  );
  assert.equal(
    outcome(basic.filter.rules, { ...sample, affixes: [] }).appearance,
    'Show normally',
  );
  const strict = manualSetup(applyStage(starter, 'gaps', 'show'), item.slot);
  assert.equal(outcome(strict.filter.rules, sample).color, pickupColors.strong);
});

void test('full manual setup uses the exact optimized export, including its in-game name and colors', () => {
  for (const mode of ['show', 'dim'] as const) {
    const build = applyStage(rings(), 'starter', mode);
    build.colors = { unique: '#001234' };
    const original = structuredClone(build);
    const expected = validatedCode(compile(build).filter);
    const plan = manualSetup(build, null);
    assert.equal(plan.code, expected);
    assert.deepEqual(plan.filter, decode(expected));
    assert.notEqual(plan.filter.name, build.name);
    assert.deepEqual(plan.skipped, []);
    assert.deepEqual(build, original);
  }
});

void test('full manual setup uses safe rules for both legacy strict and saved Hide settings', () => {
  const legacy = {
    ...preset(rings(), 'Best-in-Slot'),
    unmatched: 'show' as const,
  };
  for (const build of [legacy, rings()]) {
    const result = compile(build);
    assert.deepEqual(result.errors, []);
    assert.ok(result.filter.rules.every((r) => r.visibility !== 3));
    assert.equal(manualSetup(build, null).code, validatedCode(result.filter));
  }
  assert.throws(() => manualSetup(preset(rings(), 'Loose'), 'Ring 1'));
});

void test('fewer rules keeps mandatory stats, Greater Affixes, power and the partial skip list while leaving the export alone', () => {
  const build = applyStage(rings(), 'starter', 'show');
  const first = slot(build, 'Ring 1');
  first.affixes[0].mode = 'required';
  first.affixes[1].greater = true;
  first.minimum = 2;
  first.ancestral = true;
  first.minGreater = 1;
  first.minPower = 800;
  slot(build, 'Ring 2').enabled = false;
  slot(build, 'Boots').unresolved = ['Unknown guide stat'];
  const saved = structuredClone(build);
  const full = manualSetup(build, null);
  const shorter = compactManualSetup(full);
  assert.ok(shorter);
  assert.equal(shorter.filter.rules.length, 1);
  assert.deepEqual(shorter.skipped, ['Boots']);
  assert.deepEqual(shorter.partial?.filter, decode(shorter.code));
  assert.deepEqual(shorter.preview.equipment, [first]);
  const hit = targetSample(first);
  const [life, chance, damage] = hit.affixes;
  const partial = { ...hit, affixes: [life, damage], greater: [damage] };
  for (const plan of [full, shorter]) {
    const appearance = (drop: typeof hit) =>
      outcome(plan.filter.rules, drop).appearance;
    assert.equal(appearance(hit), 'Highlighted');
    assert.equal(appearance(partial), 'Highlighted');
    for (const miss of [
      { ...partial, power: 799 },
      { ...partial, ancestral: false },
      { ...partial, affixes: [chance, damage] },
      { ...partial, greater: [] },
      { ...partial, affixes: [life], greater: [life] },
    ])
      assert.notEqual(appearance(miss), 'Highlighted');
  }
  assert.deepEqual(build, saved);
  assert.equal(manualSetup(build, null).code, full.code);
  assert.notEqual(shorter.code, full.code);
});

void test('compact colors preserve a pinned Final rolls target and its required starred stat', () => {
  const source = applyStage(rings(), 'starter', 'dim');
  const first = slot(source, 'Ring 1');
  first.affixes[0].greater = true;
  slot(source, 'Ring 2').enabled = false;
  const boots = slot(source, 'Boots');
  boots.affixes = structuredClone(first.affixes);
  boots.minimum = 1;
  const build = setSlotStage(source, 'Ring 1', 'final');
  const full = manualSetup(build, null);
  const short = compactManualSetup(full)!;
  assert.ok(short);
  const hit = targetSample(slot(build, 'Ring 1'));
  const [starred, second, third] = hit.affixes;
  for (const plan of [full, short]) {
    const status = (greater: number[]) =>
      outcome(plan.filter.rules, { ...hit, greater }).appearance;
    assert.equal(status([starred, second]), 'Highlighted');
    assert.notEqual(status([second, third]), 'Highlighted');
    assert.notEqual(status([starred]), 'Highlighted');
  }
});

void test('compact setup refuses Hide, Show-only targets, reserved gray, and plans that save no work', () => {
  const base = applyStage(rings(), 'starter', 'show');
  const full = manualSetup(base, null);
  assert.ok(compactManualSetup(full));
  for (const edit of [
    (b: Build) => (slot(b, 'Ring 1').action = 0),
    (b: Build) => (b.colors = { legendary: '#777777' }),
    (b: Build) => (b.highlighting = { colors: { 4: '#777777' } }),
    (b: Build) => (b.highlighting = { enabled: false }),
  ]) {
    const custom = structuredClone(base);
    edit(custom);
    assert.equal(compactManualSetup(manualSetup(custom, null)), null);
  }
  assert.equal(
    compactManualSetup({ ...full, filter: compile(rings()).filter }),
    null,
  );
});

void test('every archived starter profile offers fewer rules and preserves highlighted targets and near misses', () => {
  let count = 0,
    retired = 0,
    targets = 0;
  for (const example of examples) {
    const data: unknown = JSON.parse(
      readFileSync(
        'tests/fixtures/requested-builds/' + example.id + '.json',
        'utf8',
      ),
    );
    const { build } = importWithVariants(
      data,
      'https://' + example.provider.toLowerCase() + '.gg/diablo-4/builds/test',
    );
    for (const entry of build.variants!.entries) {
      const active = applyStage(
        switchVariant(build, entry.id),
        'starter',
        'show',
      );
      const full = manualSetup(active, null);
      const short = compactManualSetup(full);
      assert.ok(short, example.id + ' / ' + entry.name);
      assert.ok(short.filter.rules.length < full.filter.rules.length);
      const rules = decode(short.code).rules;
      assert.ok(!rules.some((r) => r.visibility === 3));
      for (const item of active.equipment.filter(
        (s) => s.enabled && s.specificIds.some(unavailableItem),
      )) {
        for (const list of [rules, full.filter.rules]) {
          assert.match(
            outcome(list, targetSample(item)).appearance,
            /^(Shown|Show normally)$/,
          );
        }
        retired++;
      }
      for (const item of setupTargets(active)) {
        assert.equal(
          outcome(rules, targetSample(item)).appearance,
          'Highlighted',
        );
        for (const id of item.typeIds) {
          for (const { drop } of comparisonSamples(item, id)) {
            const appearance = (rs: typeof rules) =>
              outcome(rs, drop).appearance.replace(
                /^(Shown|Show normally)$/,
                'Visible',
              );
            assert.equal(appearance(rules), appearance(full.filter.rules));
          }
        }
        targets++;
      }
      count++;
    }
  }
  assert.equal(count, 33);
  assert.equal(retired, 32);
  assert.equal(targets + retired, 535);
});

void test('a maximum-length build name still fits a single-item filter without splitting a character', () => {
  const build = rings();
  const name = '🛡'.repeat(200);
  build.name = name;
  const plan = manualSetup(build, 'Ring 1');
  const native = decode(plan.code);
  assert.ok(Array.from(native.name).length <= 30);
  assert.doesNotMatch(native.name, /\uFFFD/);
  assert.equal(build.name, name);
});

void test('one ring keeps mandatory stats and ignores the second ring, unrelated colors and Hide', () => {
  const build = rings();
  build.colors = { greater: '#aabbcc', unique: '#fedcba', charm: '#00ff00' };
  const ring = slot(build, 'Ring 1');
  ring.affixes[0].mode = 'required';
  ring.affixes[1].greater = true;
  ring.priority = 3;
  const original = structuredClone(build);
  const plan = manualSetup(build, ring.slot);
  assert.deepEqual(build, original);
  assert.equal(plan.preview.unmatched, 'show');
  assert.equal(slot(plan.preview, ring.slot).priority, 3);
  const { rules } = decode(plan.code);
  assert.deepEqual(plan.filter.rules, rules);
  assert.equal(rules.length, 1);
  const drop = { ...targetSample(ring), greater: [] };
  const [life, chance, damage] = drop.affixes;
  const pair = previewDrop(rules, { ...drop, affixes: [life, damage] });
  assert.equal(pair.appearance, 'Highlighted');
  assert.equal(previewDrop(rules, drop).rule?.color, pair.rule?.color);
  for (const miss of [
    { ...drop, affixes: [life] },
    { ...drop, affixes: [chance, damage] },
    { ...drop, rarity: 16 },
    targetSample(slot(build, 'Boots')),
    targetSample(slot(build, 'Ring 2')),
  ])
    assert.equal(previewDrop(rules, miss).appearance, 'Show normally');
});

void test('a pinned Final rolls target still needs its starred stat, two GAs, power and Ancestral', () => {
  const build = setSlotStage(rings(), 'Ring 1', 'final');
  const ring = slot(build, 'Ring 1');
  ring.affixes[0].greater = true;
  ring.minPower = 800;
  const { rules } = decode(manualSetup(build, ring.slot).code);
  const sample = targetSample(ring);
  const [life, chance, damage] = sample.affixes;
  const hit = { ...sample, power: 800, greater: [life, chance] };
  assert.equal(previewDrop(rules, hit).appearance, 'Highlighted');
  for (const miss of [
    { ...hit, greater: [chance, damage] },
    { ...hit, greater: [life] },
    { ...hit, affixes: hit.affixes.slice(0, 3) },
    { ...hit, ancestral: false },
    { ...hit, power: 799 },
  ])
    assert.equal(previewDrop(rules, miss).appearance, 'Show normally');
});

void test('a returning player sees the same ring lose its highlight after the match count increases', () => {
  const base = rings();
  const first = manualSetup(applyStage(base, 'starter'), 'Ring 1');
  const next = manualSetup(base, 'Ring 1');
  const change = firstSetupChange(first.code, next);
  assert.match(change!.sample, /Ring .*1 listed stat/);
  assert.match(change!.before, /^Highlighted/);
  assert.match(change!.after, /^Visible/);
  assert.equal(firstSetupChange(first.code, first), undefined);
  assert.equal(firstSetupChange('damaged', next), undefined);
});

void test('partial manual setup lists unresolved slots and can isolate a ready target without changing the build', () => {
  const build = rings();
  slot(build, 'Boots').unresolved = ['Unknown planner stat'];
  const original = structuredClone(build);
  const partial = partialHighlights(build);
  assert.ok(partial);
  const full = manualSetup(build, null);
  assert.equal(full.code, validatedCode(partial.filter));
  assert.deepEqual(full.filter, decode(full.code));
  const single = manualSetup(build, 'Ring 1');
  for (const plan of [full, single]) {
    assert.deepEqual(plan.skipped, ['Boots']);
    const { rules } = decode(plan.code);
    assert.ok(rules.every((r) => r.visibility !== 3));
    assert.equal(
      previewDrop(rules, targetSample(slot(build, 'Ring 1'))).appearance,
      'Highlighted',
    );
  }
  assert.throws(() => manualSetup(build, 'Boots'));
  assert.deepEqual(build, original);
});

void test('manual setup rejects empty exports, invalid builds and unavailable targets', () => {
  const build = rings();
  slot(build, 'Boots').enabled = false;
  for (const target of ['Boots', 'Helm', 'Ring 3', ''])
    assert.throws(() => manualSetup(build, target));
  const empty = applyStage(newBuild(), 'starter', 'show');
  const invalid = rings();
  slot(invalid, 'Boots').minPower = -1;
  for (const candidate of [empty, invalid, { ...build, protectCodex: false }]) {
    assert.throws(() => manualSetup(candidate, null));
    assert.throws(() => manualSetup(candidate, 'Ring 1'));
  }
});

void test('every active archived target at every stage can be set up alone without hiding loot', () => {
  let checked = 0,
    retired = 0;
  for (const example of examples) {
    const source: unknown = JSON.parse(
      readFileSync(
        'tests/fixtures/requested-builds/' + example.id + '.json',
        'utf8',
      ),
    );
    const { build } = importWithVariants(
      source,
      'https://' + example.provider.toLowerCase() + '.gg/diablo-4/builds/test',
    );
    assert.ok(build.variants);
    for (const entry of build.variants.entries) {
      const variant = switchVariant(build, entry.id);
      for (const stage of stages) {
        const current = applyStage(variant, stage.id, 'hide');
        for (const item of current.equipment.filter(
          (s) => s.enabled && s.specificIds.some(unavailableItem),
        )) {
          assert.throws(() => manualSetup(current, item.slot), /ready item/);
          retired++;
        }
        for (const item of setupTargets(current)) {
          const { rules } = decode(manualSetup(current, item.slot).code);
          const where = [example.id, entry.name, stage.id, item.slot].join(
            ' / ',
          );
          assert.ok(
            rules.every((r) => r.visibility !== 3),
            where,
          );
          const hit = previewDrop(rules, targetSample(item));
          assert.equal(hit.appearance, 'Highlighted', where);
          checked++;
        }
      }
    }
  }
  assert.equal(retired, 32 * stages.length);
  assert.equal(checked + retired, 3210);
});

void test('a single Seal accepts equivalent rolls but never counts both as two stats', () => {
  const base = newBuild('Spiritborn');
  const seal = slot(base, 'Seal');
  seal.enabled = true;
  seal.affixes = [
    { id: 2546422, greater: false },
    { id: 2560987, greater: false, equivalent: true },
  ];
  const build = applyStage(base, 'gaps', 'show');
  const { rules } = decode(manualSetup(build, 'Seal').code);
  const sample = targetSample(slot(build, 'Seal'));
  const match = (...affixes: number[]) =>
    previewDrop(rules, { ...sample, affixes, greater: [] }).appearance;
  assert.equal(match(2546422, 2560987), 'Highlighted');
  assert.equal(match(2546422, 2561250), 'Highlighted');
  assert.equal(match(2560987, 2561250), 'Show normally');
});
