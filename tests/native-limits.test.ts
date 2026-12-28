import assert from 'node:assert/strict';
import test from 'node:test';
import { decode, validatedCode } from '../filter/codec';
import { newBuild, uniques, uniqueRecords } from '../data/index';
import { unavailableItem } from '../filter/seasonal';
import { compile } from '../filter/compiler';
import { validatedExport } from '../filter/export-check';
import { optimize } from '../filter/optimizer';
import { manualRules } from '../filter/manual';
import type { NativeFilter, Rule } from '../types/index';

void test('a visibility-only selection keeps one explicit Show guard', () => {
  const { filter, errors } = compile(newBuild());
  assert.deepEqual(errors, []);
  const { rules } = decode(validatedCode(filter));
  assert.equal(rules.length, 1);
  assert.equal(rules[0].visibility, 0);
  assert.equal(rules[0].conditions[0].value1, 48);
});

void test('ordinary counterpart groups preserve eleven distinct catalog IDs', () => {
  const build = newBuild('Barbarian');
  const ordinary = new Set(
    uniqueRecords
      .filter((u) => u.isMythic === false)
      .map((u) => Number(u.snoId))
      .filter((id) => !unavailableItem(id)),
  );
  const ids: number[] = [];
  for (const slot of build.equipment) {
    if (/Charm|Seal/.test(slot.slot) || ids.length === 11) continue;
    const item = uniques.find(
      (u) =>
        u.typeId &&
        slot.typeIds.includes(u.typeId) &&
        u.ids.some((id) => ordinary.has(id) && !ids.includes(id)),
    );
    if (!item) continue;
    const id = item.ids.find((id) => ordinary.has(id) && !ids.includes(id))!;
    ids.push(id);
    Object.assign(slot, {
      enabled: true,
      rarity: 32,
      specificIds: [id],
      typeIds: [item.typeId],
      action: 2,
    });
  }
  assert.equal(ids.length, 11);
  const { filter, errors } = compile(build);
  assert.deepEqual(errors, []);
  const result = decode(validatedExport(build, filter)).rules;
  const groups = result
    .filter((r) => r.conditions.some((c) => c.type === 1 && !!(c.value1! & 16)))
    .flatMap((r) => r.conditions.filter((c) => c.type === 8));
  assert.deepEqual(
    groups.map((c) => c.ids.length),
    [10, 1],
  );
  assert.deepEqual(new Set(groups.flatMap((c) => c.ids)), new Set(ids));
});

const filter = (rules: Rule[]): NativeFilter => ({
  name: 'Boundary',
  rules,
  unknown1: 3,
  unknown2: 3,
});
function list(type: number, start: number, size: number): Rule {
  return {
    name: 'Targets',
    enabled: true,
    visibility: 2,
    color: 0xff123456,
    conditions: [
      {
        type,
        ids: Array.from({ length: size }, (_, i) => start + i),
        greater: [],
        ...([6, 7].includes(type) ? { value1: 1 } : {}),
      },
    ],
  };
}
for (const [type, limit] of [
  [6, 15],
  [7, 15],
  [8, 10],
  [9, 5],
]) {
  void test('native list boundary for condition ' + type, () => {
    const half = Math.ceil(limit / 2);
    const a = list(type, 1, half);
    const fits = optimize([a, list(type, half + 1, limit - half)]);
    assert.equal(fits.length, 1);
    assert.equal(
      decode(validatedCode(filter(fits))).rules[0].conditions[0].ids.length,
      limit,
    );
    const split = optimize([a, list(type, half + 1, limit + 1 - half)]);
    assert.equal(split.length, 2);
    assert.deepEqual(
      decode(validatedCode(filter(split))).rules.flatMap(
        (r) => r.conditions[0].ids,
      ),
      list(type, 1, limit + 1).conditions[0].ids,
    );
    const bad = [list(type, 1, limit + 1)];
    assert.throws(() => validatedCode(filter(bad)), /Targets.*limit/i);
    assert.throws(() => manualRules('test', bad, []), /Targets.*limit/i);
  });
}
void test('invalid conditions and empty filters cannot be exported', () => {
  assert.throws(() => validatedCode(filter([])), /at least one rule/i);
  for (const rule of [list(8, 1, 0), list(9, 0, 1), list(10, 1, 1)]) {
    assert.throws(() => validatedCode(filter([rule])));
  }
  const repeated = list(6, 1, 5);
  repeated.conditions.push(...list(6, 6, 5).conditions);
  assert.throws(() => validatedCode(filter([repeated])), /duplicate/i);
  const threshold = list(6, 1, 16);
  threshold.conditions[0].value1 = 2;
  assert.throws(() => validatedCode(filter(optimize([threshold]))), /limit/i);
});
