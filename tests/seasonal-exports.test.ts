import assert from 'node:assert/strict';
import test from 'node:test';
import { applyStage, hasTarget, newBuild } from '../data/index';
import { clearTarget, equipItem } from '../components/forge/equipment-model';
import { parseConfig } from '../storage/index';
import { decode, validatedCode } from '../filter/codec';
import { compareBuilds } from '../filter/comparison';
import {
  compile,
  compileBasicHighlights,
  hasGearTarget,
} from '../filter/compiler';
import { firstFilter } from '../filter/first-filter';
import { manualSetup, setupTargets } from '../filter/manual-setup';
import { exportSamples, outcome } from '../filter/export-check';
import {
  seasonalBuild,
  disabledNames,
  unavailableItem,
} from '../filter/seasonal';
import { targetSample } from '../filter/sample';
import { importWithVariants } from '../importers/variants';
import { copyKey, parseCopy } from '../storage/copied-filter';
import type { Build, NativeFilter } from '../types/index';
import shield from './fixtures/requested-builds/maxroll-shield-of-retribution-paladin-guide.json';
import warlock from './fixtures/requested-builds/maxroll-blazing-scream-warlock-guide.json';
import { seasonStart } from '../filter/season-start';

function ids(filter: NativeFilter) {
  return decode(validatedCode(filter)).rules.flatMap((r) =>
    r.conditions.flatMap((c) => (c.type === 8 ? c.ids : [])),
  );
}

const spirit = 2678632,
  azurewrath = 359352;

void test('a live linked item survives clearing or replacing a disabled guide item in the same slot', () => {
  const plan = seasonStart(
    applyStage(
      importWithVariants(warlock, 'https://maxroll.gg/d4/planner/test').build,
      'starter',
    ),
  );
  assert.ok(plan?.kind === 'guide');
  const build = plan.next;
  const original = structuredClone(build);
  const slot = 'Off-hand';
  const setup = manualSetup(build, null);
  const samples = exportSamples(build, setup.code).find(
    (row) => row.slot === slot,
  );
  assert.equal(samples?.samples[0].appearance, 'Highlighted');
  for (const next of [
    clearTarget(build, slot),
    equipItem(build, 446826, undefined, slot).build,
  ]) {
    const saved = parseConfig(JSON.stringify(next));
    const output = manualSetup(saved, slot);
    assert.deepEqual(ids(output.filter), [2548638]);
  }
  assert.deepEqual(build, original);
});
function swords(...items: number[][]) {
  const b = newBuild('Barbarian');
  items.forEach((specificIds, i) =>
    Object.assign(
      b.equipment.find((s) => s.slot === 'Melee ' + (i + 1))!,
      {
        typeIds: [446796],
        rarity: 16,
        specificIds,
        baseSelected: true,
      },
    ),
  );
  return applyStage(b, 'starter');
}

void test('all new export paths omit disabled items and leave the imported guide intact', () => {
  const build = applyStage(
    importWithVariants(shield, 'https://maxroll.gg/d4/planner/test').build,
    'starter',
  );
  const saved = structuredClone(build);
  assert.ok(disabledNames(build).includes('Enigma'));
  const quick = firstFilter(build);
  if ('error' in quick) assert.fail(quick.error);
  assert.ok(!quick.named.some((n) => n.name === 'Enigma'));
  assert.ok(!quick.missing.includes('Chest Armor'));
  assert.throws(() => manualSetup(build, 'Chest Armor'), /ready item/);
  const ready = setupTargets(build);
  const active = ready.flatMap((s) => s.specificIds);
  assert.ok(active.length);
  const raw = compile(build, { optimize: false }).filter.rules;
  assert.ok(
    !raw.some((r) =>
      r.conditions.some((c) => c.type === 8 && c.ids.some(unavailableItem)),
    ),
  );
  for (const filter of [
    compile(build).filter,
    compileBasicHighlights(build).filter,
    quick.plan.filter,
  ]) {
    const exported = ids(filter);
    assert.ok(!exported.some(unavailableItem));
    assert.ok(active.every((id) => exported.includes(id)));
  }
  assert.deepEqual(build, saved);
  build.equipment.find((s) => s.slot === 'Helm')!.unresolved = ['review'];
  const partial = manualSetup(build, null);
  assert.deepEqual(partial.skipped, ['Helm']);
  assert.ok(!ids(partial.filter).some(unavailableItem));
  assert.ok(!partial.filter.rules.some((r) => r.visibility === 3));
});

void test('mixed targets keep the live sword in either order before rule merging', () => {
  for (const policy of ['show', 'dim', 'hide'] as const)
    for (const group of [
      [spirit, azurewrath],
      [azurewrath, spirit],
    ])
      for (const b of [swords(...group.map((id) => [id])), swords(group)]) {
        b.unmatched = policy;
        const result = compile(b);
        assert.deepEqual(result.errors, []);
        assert.deepEqual(ids(result.filter), [azurewrath]);
        const slot = setupTargets(b)[0];
        const drop = targetSample(slot);
        const rules = decode(validatedCode(result.filter)).rules;
        assert.equal(outcome(rules, drop).appearance, 'Highlighted');
        for (const uniqueId of [spirit, undefined]) {
          const miss = outcome(rules, { ...drop, uniqueId }).appearance;
          assert.ok(!['Hidden', 'Dimmed', 'Highlighted'].includes(miss));
        }
      }
});

void test('a retired base never broadens into a generic match or an orphan hide', () => {
  const b = swords([spirit]);
  const item = b.equipment.find((s) => hasTarget(s))!;
  assert.equal(hasGearTarget(b), false);
  assert.deepEqual(setupTargets(b), []);
  assert.throws(() => manualSetup(b, null), /Choose an item/);
  assert.deepEqual(
    compile({ ...b, unmatched: 'hide' }).filter,
    compile(b).filter,
  );
  item.behavior = 'only';
  assert.ok(!compile(b).filter.rules.some((r) => r.visibility === 3));
  item.behavior = 'highlight';
  b.unmatched = 'dim';
  const rules = decode(validatedCode(compile(b).filter)).rules;
  assert.equal(
    outcome(rules, { ...targetSample(item), uniqueId: undefined, rarity: 8 })
      .appearance,
    'Shown',
  );
  assert.deepEqual(seasonalBuild(b).equipment.filter(hasTarget), []);
});

void test('a verified RC18 full or partial copy remains readable and comparable, never reissued', () => {
  const b = swords([spirit]);
  function read(build: Build, code: string, skipped: string[]) {
    return parseCopy(copyKey(build), JSON.stringify({ build, code, skipped }));
  }
  const code =
    'CjMKEFRhcmdldCAtIE1lbGVlIDEQAh160v//IgQIASAQIgcIBRVM0QYAIgcICBVo3ygAKAESDlVudGl0bGVkIGJ1aWxkGAMgAw==';
  const prior = read(b, code, []);
  assert.ok(prior);
  assert.equal(read(b, code.slice(1), []), null);
  assert.equal(read(b, code, ['Helm']), null);
  const changes = compareBuilds(prior.build, b, prior);
  assert.deepEqual(
    changes.slots.map((s) => s.slot),
    ['Melee 1'],
  );
  assert.deepEqual(ids(compile(b).filter), []);
  b.equipment.find((s) => s.slot === 'Helm')!.unresolved = ['review'];
  const partial =
    'CjMKEFRhcmdldCAtIE1lbGVlIDEQAh160v//IgQIASAQIgcIBRVM0QYAIgcICBVo3ygAKAESGFBhcnRpYWwgLSBVbnRpdGxlZCBidWlsZBgDIAM=';
  assert.ok(read(b, partial, ['Helm']));
  assert.equal(read(b, partial, ['Boots']), null);
});
