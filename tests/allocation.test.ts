import assert from 'node:assert/strict';
import test from 'node:test';
import { affixes, applyStage, newBuild, uniques } from '../data/index';
import { decode, validatedCode } from '../filter/codec';
import { compile, compileBasicHighlights } from '../filter/compiler';
import { isPickupMode, pickupColors } from '../filter/pickup';
import { previewDrop, type Drop } from '../filter/preview';
import { targetSample } from '../filter/sample';
import type { Build, Equipment, Rule } from '../types/index';

const stats = [
  'Maximum Life',
  'Critical Strike Chance',
  'Critical Strike Damage',
  'Attack Speed',
].map((name) => affixes.find((a) => a.scope === 'gear' && a.name === name)!.id);
const [life, chance, damage, speed] = stats;

function rings() {
  const base = newBuild('Necromancer');
  base.equipment = base.equipment.filter((s) => s.slot.startsWith('Ring'));
  const first = base.equipment[0];
  first.affixes = stats.map((id) => ({ id, greater: id === chance }));
  return applyStage(base, 'starter');
}
function exported(build: Build, basic = false) {
  const result = basic ? compileBasicHighlights(build) : compile(build);
  assert.deepEqual(result.errors, []);
  return decode(validatedCode(result.filter)).rules;
}
function color(rules: Rule[], drop: Drop) {
  const hit = previewDrop(rules, drop).rule;
  return hit?.visibility === 2 ? hit.color : undefined;
}
function roll(
  slot: Equipment,
  affixes: number[],
  greater: number[] = [],
): Drop {
  return {
    ...targetSample(slot),
    affixes,
    greater,
    ancestral: !!greater.length || slot.ancestral,
  };
}

void test('decoded colors distinguish one stat, two or more stats and actual preferred GAs', () => {
  const b = rings();
  const ring = b.equipment[0];
  const rules = exported(b);
  assert.equal(rules.length, 3);
  assert.equal(color(rules, roll(ring, [chance])), pickupColors.possible);
  for (const count of [2, 3, 4]) {
    const found = stats.slice(0, count);
    assert.equal(color(rules, roll(ring, found)), pickupColors.strong);
    assert.equal(color(rules, roll(ring, found, [life])), pickupColors.strong);
    assert.equal(
      color(rules, roll(ring, found, [chance])),
      pickupColors.preferred,
    );
  }
  const basic = exported(b, true);
  assert.equal(basic.length, 1);
  assert.equal(
    color(basic, roll(ring, stats, [chance])),
    pickupColors.possible,
  );
  const gaps = exported(applyStage(b, 'gaps'), true);
  assert.equal(gaps.length, 1);
  assert.equal(color(gaps, roll(ring, stats)), pickupColors.strong);
  assert.equal(color(gaps, roll(ring, [chance])), undefined);
});

void test('a two-stat bonus preserves required stats, ignored stats, power and protection', () => {
  const b = rings();
  b.unmatched = 'dim';
  const ring = b.equipment[0];
  ring.minPower = 800;
  ring.affixes[0].mode = 'required';
  ring.affixes[3].mode = 'ignored';
  const rules = exported(b);
  assert.equal(color(rules, roll(ring, [life, speed])), pickupColors.possible);
  assert.equal(color(rules, roll(ring, [life, damage])), pickupColors.strong);
  assert.equal(
    color(rules, roll(ring, [life, chance], [chance])),
    pickupColors.preferred,
  );
  for (const miss of [
    roll(ring, [chance, damage]),
    { ...roll(ring, stats), power: 799 },
    { ...roll(ring, stats), rarity: 4 },
  ]) {
    assert.equal(previewDrop(rules, miss).rule?.color, pickupColors.dim);
    for (const protectedDrop of [
      { ...miss, codex: true },
      { ...miss, greater: [damage] },
    ])
      assert.equal(previewDrop(rules, protectedDrop).appearance, 'Shown');
  }
});

void test('named rings stay gold on either accepted rarity and retain their stat requirements', () => {
  const b = rings();
  const [named, other] = b.equipment;
  named.specificIds = uniques.find(
    (u) => u.name === "Mother's Embrace" && u.typeId === named.typeIds[0],
  )!.ids;
  named.rarity = 48;
  const exact = exported(b);
  assert.equal(exact.length, 1);
  for (const rarity of [16, 32]) {
    const good = { ...roll(named, [chance], [chance]), rarity };
    assert.equal(color(exact, good), pickupColors.named);
    assert.equal(color(exact, { ...good, greater: [] }), pickupColors.named);
    assert.equal(
      color(exact, { ...good, affixes: [], greater: [] }),
      undefined,
    );
    assert.equal(color(exact, { ...good, uniqueId: 1 }), undefined);
    assert.equal(color(exact, { ...good, rarity: 8 }), undefined);
  }
  Object.assign(other, {
    ...named,
    slot: other.slot,
    priority: 10,
    specificIds: [],
  });
  const rules = exported(b);
  const hit = roll(named, stats, [chance]);
  assert.equal(color(rules, hit), pickupColors.named);
  assert.equal(color(rules, { ...hit, uniqueId: 1 }), pickupColors.preferred);
});

void test('overlapping rings cannot mask stronger equal-priority rolls or mint with ordinary matches', () => {
  const b = rings();
  const [first, other] = b.equipment;
  other.baseSelected = true;
  const sample = roll(first, [life, damage]);
  b.equipment.reverse();
  assert.equal(color(exported(b), sample), pickupColors.strong);
  other.priority = 9;
  const prioritized = exported(b);
  assert.equal(color(prioritized, sample), pickupColors.possible);
  assert.equal(
    color(prioritized, roll(first, [chance], [chance])),
    pickupColors.preferred,
  );
  other.enabled = false;
  assert.equal(color(exported(b), sample), pickupColors.strong);
});

void test('one required GA is blue and a mandatory starred stat is never just a preference', () => {
  const b = rings();
  const ring = b.equipment[0];
  ring.affixes = [ring.affixes[1]];
  const final = applyStage(b, 'final');
  const rules = exported(final);
  assert.equal(rules.length, 1);
  assert.equal(
    color(rules, roll(ring, [chance, life], [chance, life])),
    pickupColors.strong,
  );
  assert.equal(
    color(rules, roll(ring, [chance, life, damage], [life, damage])),
    undefined,
  );
  ring.affixes[0].greater = false;
  ring.minGreater = 1;
  const mandatory = exported(b);
  assert.equal(
    color(mandatory, roll(ring, [chance, life], [life])),
    pickupColors.strong,
  );
  assert.equal(color(mandatory, roll(ring, [chance])), undefined);
});

void test('explicit classic, custom colors, levels and disabled progression opt out of pickup', () => {
  const b = rings();
  const sample = roll(b.equipment[0], stats);
  assert.ok(isPickupMode(b));
  const classic = { ...b, highlighting: { style: 'classic' as const } };
  assert.equal(color(exported(classic), sample), 0xfff5ff8a);
  for (const manual of [
    { ...b, highlighting: { levels: [1, 2, 3, 4] } },
    { ...b, colors: { legendary: '#aa4400' } },
    { ...b, highlighting: { enabled: false } },
    { ...b, highlighting: { colors: { 4: '#123456' } } },
  ])
    assert.equal(isPickupMode(manual), false);
  assert.equal(
    color(
      exported({ ...b, highlighting: { colors: { 4: '#123456' } } }),
      sample,
    ),
    0xff123456,
  );
  assert.ok(
    compile({
      ...b,
      highlighting: {
        style: 'unsupported',
      } as unknown as Build['highlighting'],
    }).errors.length,
  );
});
