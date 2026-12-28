import test from 'node:test';
import assert from 'node:assert/strict';
import { applyStage, newBuild, hasTarget } from '../data/index';
import { decode } from '../filter/codec';
import { outcome } from '../filter/export-check';
import { firstFilter } from '../filter/first-filter';
import { goalOptions } from '../filter/slot-goals';
import { parseConfig } from '../storage/index';
import { importWithVariants } from '../importers/variants';
import paladin from './fixtures/requested-builds/maxroll-shield-of-retribution-paladin-guide.json';

const setup = () =>
  applyStage(
    importWithVariants(paladin, 'https://maxroll.gg/d4/planner/test#1').build,
    'starter',
  );

void test('a reported find distinguishes unconditional Mythics from improved Unique rolls in the copied filter', () => {
  const b = setup();
  b.journey = { linked: 'Endgame', starter: 'Starter' };
  const s = b.equipment.find((x) => x.slot === 'Boots')!;
  Object.assign(s, {
    typeIds: [446832],
    specificIds: [208264],
    rarity: 16,
    quality: 'unique',
    affixes: [],
    minimum: 0,
    minGreater: 1,
    obtained: true,
    linkedTarget: true,
    stageOverride: 'starter',
    watch: { typeIds: [446832], specificIds: [208264], rarity: 32 },
  });
  const result = firstFilter(parseConfig(JSON.stringify(b)));
  if ('error' in result) assert.fail(result.error);
  const named = result.named.filter((p) => p.slot === 'Boots');
  assert.equal(named.length, 2);
  assert.ok(named.every((p) => p.source === 'Endgame'));
  assert.equal(
    named.find((p) => p.rarities === 'Mythic')?.condition,
    'Any roll',
  );
  assert.match(
    named.find((p) => p.rarities === 'Unique')?.sample ?? '',
    /1\+ Greater Affix/,
  );
  const { rules } = decode(result.plan.code);
  const highlights = (rarity: number, ga: number[]) =>
    outcome(rules, {
      typeId: 446832,
      uniqueId: 208264,
      rarity,
      affixes: [1829570],
      greater: ga,
      ancestral: true,
      power: 900,
      codex: false,
    }).appearance === 'Highlighted';
  assert.deepEqual(
    [highlights(16, []), highlights(16, [1829570]), highlights(32, [])],
    [false, true, true],
  );
  assert.deepEqual(goalOptions(b, s), ['found', 'mythic', 'pause']);
});
void test('a finished slot is neither missing nor targeted. Its exact thresholds survive stage changes', () => {
  const b = setup();
  const boots = b.equipment.find((x) => x.slot === 'Boots')!;
  boots.enabled = false;
  boots.paused = true;
  const after = applyStage(parseConfig(JSON.stringify(b)), 'final');
  assert.deepEqual(
    after.equipment.find((s) => s.slot === 'Boots'),
    boots,
  );
  const ready = firstFilter(b);
  if ('error' in ready) assert.fail(ready.error);
  assert.ok(!ready.missing.includes('Boots') && !ready.gear.includes('Boots'));
  assert.deepEqual(goalOptions(b, boots), ['resume']);
  const charm = b.equipment.find(
    (s) => s.enabled && hasTarget(s) && /Charm/.test(s.slot),
  )!;
  assert.deepEqual(goalOptions(b, charm), ['found', 'pause']);
});
void test('config rejects conflicting slot progress flags', () => {
  const b = newBuild('Paladin');
  for (const bad of [
    { paused: true },
    { obtained: true },
    { linkedTarget: true },
    { paused: 'yes' },
  ]) {
    const original = b.equipment[0];
    b.equipment[0] = { ...original, ...bad } as typeof original;
    assert.throws(() => parseConfig(JSON.stringify(b)), /equipment/);
    b.equipment[0] = original;
  }
});
