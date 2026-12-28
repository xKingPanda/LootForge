import test, { type TestContext } from 'node:test';
import assert from 'node:assert/strict';
import { affixes, applyStage, newBuild, setSlotStage } from '../data/index';
import { validatedCode } from '../filter/codec';
import { compareBuilds } from '../filter/comparison';
import { compile } from '../filter/compiler';
import { classicColors, isPickupMode } from '../filter/pickup';
import { partialHighlights } from '../filter/partial';
import { refreshBuild } from '../importers/refresh';
import { importWithVariants, switchVariant } from '../importers/variants';
import {
  carryCopiedFilters,
  copyKey,
  readCopiedFilter,
  saveCopiedFilter,
} from '../storage/copied-filter';
import type { Build } from '../types/index';
import shield from './fixtures/requested-builds/maxroll-shield-of-retribution-paladin-guide.json';

function setup(t: TestContext) {
  const data = new Map<string, string>();
  const original = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  t.after(() => {
    if (original) Object.defineProperty(globalThis, 'localStorage', original);
    else Reflect.deleteProperty(globalThis, 'localStorage');
  });
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: (key: string) => data.get(key) ?? null,
      setItem: (key: string, value: string) => data.set(key, value),
      removeItem: (key: string) => data.delete(key),
    },
  });
  const b = newBuild('Necromancer');
  for (const s of b.equipment.filter((s) => /Ring|Helm|Chest/.test(s.slot))) {
    s.affixes = ['Maximum Life', 'Armor'].map((name) => ({
      id: affixes.find((a) => a.name === name)!.id,
      greater: false,
    }));
  }
  const build = applyStage(b, 'starter', 'hide');
  build.source = 'https://example.org/private';
  build.warnings = ['private warning'];
  build.variant = 'Starter';
  build.variants = {
    activeId: '1',
    entries: [
      { id: '1', name: 'Starter', build: b },
      { id: '2', name: 'Final', build: { ...b, name: 'private sibling' } },
    ],
  };
  build.equipment[0].notes = ['private note'];
  return { build, data };
}

function code(build: Build) {
  const result = compile(build);
  assert.deepEqual(result.errors, []);
  return validatedCode(result.filter);
}

void test('an earlier default copy is recognized only with its exact classic code', (t) => {
  const { build, data } = setup(t);
  const old = code(classicColors(build));
  assert.notEqual(code(build), old);
  const key = copyKey(build);
  const store = (code: string) =>
    data.set(key, JSON.stringify({ build, code, skipped: [] }));
  store(old);
  const prior = readCopiedFilter(build);
  assert.equal(prior?.code, old);
  assert.equal(prior?.build.highlighting?.style, 'classic');
  assert.ok(isPickupMode(build));
  store(old.slice(0, -4));
  assert.equal(readCopiedFilter(build), null);
});

void test('the last copy stays distinct from later edits and survives profile reordering', (t) => {
  const { build, data } = setup(t);
  const original = structuredClone(build);
  const first = code(build);
  assert.equal(readCopiedFilter(build), null);
  assert.ok(saveCopiedFilter(build, first, []));
  assert.deepEqual(build, original);
  assert.doesNotMatch(JSON.stringify([...data]), /private/);
  const changed = setSlotStage(build, 'Helm', 'gaps');
  const copy = readCopiedFilter(changed)!;
  assert.equal(copy.build.variants, undefined);
  assert.equal(copyKey(copy.build), copyKey(build));
  assert.equal(code(copy.build), first);
  assert.deepEqual(
    compareBuilds(copy.build, changed).slots.map((s) => s.slot),
    ['Helm'],
  );
  for (const patch of [
    { id: 'another' },
    { class: 'Barbarian' },
    { dataVersion: 'other' },
    { variant: 'Final' },
  ])
    assert.equal(readCopiedFilter({ ...build, ...patch }), null);
  const reordered = {
    ...changed,
    variant: ' STARTER ',
    variants: { ...build.variants!, activeId: '2' },
  };
  assert.equal(readCopiedFilter(reordered)?.code, first);
  assert.ok(saveCopiedFilter(changed, code(changed), []));
  assert.equal(data.size, 1);
  assert.equal(readCopiedFilter(build)?.code, code(changed));
  const refreshed = { ...reordered, id: 'new' };
  assert.ok(saveCopiedFilter({ ...copy.build, id: refreshed.id }, first, []));
  assert.equal(readCopiedFilter(refreshed)?.code, first);
});

void test('partial copies retain only the actual skipped slots and a safe comparison', (t) => {
  const { build, data } = setup(t);
  const full = structuredClone(build);
  const ring = build.equipment.find((s) => s.slot === 'Ring 1')!;
  ring.enabled = false;
  ring.unresolved = ['private disabled stat'];
  assert.ok(saveCopiedFilter(build, code(build), []));
  assert.deepEqual(readCopiedFilter(build)?.skipped, []);
  build.equipment[0].unresolved = ['private helmet stat'];
  build.equipment.find((s) => s.slot === 'Ring 2')!.unresolved = [
    'private ring stat',
  ];
  const partial = partialHighlights(build)!;
  const actual = validatedCode(partial.filter);
  assert.deepEqual(partial.skipped, ['Helm', 'Ring 2']);
  assert.equal(saveCopiedFilter(build, actual, []), false);
  assert.equal(
    saveCopiedFilter(build, actual, [...partial.skipped].reverse()),
    false,
  );
  assert.ok(saveCopiedFilter(build, actual, partial.skipped));
  assert.doesNotMatch(JSON.stringify([...data]), /private/);
  const saved = readCopiedFilter(full)!;
  assert.deepEqual(saved.skipped, partial.skipped);
  assert.equal(validatedCode(partialHighlights(saved.build)!.filter), actual);
  const { left, right } = compareBuilds(saved.build, full);
  assert.deepEqual(left.rules, partial.filter.rules);
  assert.deepEqual(left.skipped, partial.skipped);
  assert.deepEqual(right.skipped, []);
});

void test('mismatched, corrupted and unavailable checkpoints cannot stand in for a copy', (t) => {
  const { build, data } = setup(t);
  const first = code(build);
  const updated = setSlotStage(build, 'Helm', 'gaps');
  assert.equal(saveCopiedFilter(updated, first, []), false);
  assert.equal(saveCopiedFilter(build, first, ['Ring 1']), false);
  assert.ok(saveCopiedFilter(build, first, []));
  const key = copyKey(build);
  const raw = data.get(key)!;
  for (const bad of ['{', 'null', '{}', raw.replace(first, code(updated))]) {
    data.set(key, bad);
    assert.equal(readCopiedFilter(build), null);
  }
  data.set(copyKey({ ...build, id: 'other' }), raw);
  assert.equal(readCopiedFilter({ ...build, id: 'other' }), null);
  data.set(key, raw);
  localStorage.setItem = () => {
    throw Error('Quota exceeded');
  };
  assert.equal(saveCopiedFilter(updated, code(updated), []), false);
  assert.equal(readCopiedFilter(build), null);
  Object.defineProperty(globalThis, 'localStorage', {
    get() {
      throw Error('Access denied');
    },
  });
  assert.equal(readCopiedFilter(build), null);
  assert.equal(saveCopiedFilter(build, first, []), false);
});

const guide = () =>
  importWithVariants(shield, 'https://maxroll.gg/d4/planner/example').build;

void test('approved refresh carries the actual active and inactive copies after Maxroll profiles move', (t) => {
  setup(t);
  const initial = guide();
  const first = applyStage(initial, 'starter');
  const previous = setSlotStage(first, 'Ring 1', 'gaps');
  assert.ok(saveCopiedFilter(first, code(first), []));
  const current = applyStage(switchVariant(previous, '0'), 'starter');
  const incomplete = structuredClone(current);
  incomplete.equipment[0].unresolved = ['private'];
  const partial = partialHighlights(incomplete)!;
  const copied = validatedCode(partial.filter);
  assert.ok(saveCopiedFilter(incomplete, copied, partial.skipped));

  const fresh = guide();
  fresh.source = 'https://www.maxroll.gg/d4/planner/example/';
  const variants = fresh.variants!;
  variants.entries.reverse().forEach((entry, i) => {
    entry.id = String(i);
    if (entry.name === fresh.variant) variants.activeId = entry.id;
  });
  const updated = refreshBuild(current, fresh, initial).build;
  assert.notEqual(updated.variants!.activeId, current.variants!.activeId);
  assert.equal(readCopiedFilter(updated), null);
  assert.ok(carryCopiedFilters(current, updated));
  assert.equal(readCopiedFilter(updated)?.code, copied);
  assert.deepEqual(readCopiedFilter(updated)?.skipped, partial.skipped);
  const back = switchVariant(updated, variants.activeId);
  assert.notEqual(code(back), code(first));
  assert.equal(readCopiedFilter(back)?.code, code(first));
  assert.equal(readCopiedFilter(first)?.code, code(first));
  assert.equal(readCopiedFilter(current)?.code, copied);
  assert.ok(saveCopiedFilter(updated, code(updated), []));
  assert.ok(carryCopiedFilters(current, updated));
  assert.equal(readCopiedFilter(updated)?.code, code(updated));
});

void test('refresh ignores ambiguous, renamed and incompatible profiles and preserves the old copy on quota failure', (t) => {
  const { data } = setup(t);
  const old = applyStage(guide(), 'starter');
  const next = applyStage(guide(), 'starter');
  assert.ok(saveCopiedFilter(old, code(old), []));
  function collision(b: Build) {
    const duplicate = structuredClone(b);
    duplicate.variants!.entries[0].name = ' ENDGAME ';
    return duplicate;
  }
  assert.ok(carryCopiedFilters(collision(old), next));
  assert.ok(carryCopiedFilters(old, collision(next)));
  const renamed = structuredClone(next);
  renamed.variant = 'Other';
  renamed.variants!.entries.find(
    (v) => v.id === renamed.variants!.activeId,
  )!.name = 'Other';
  assert.ok(carryCopiedFilters(old, renamed));
  for (const patch of [
    { class: 'Druid' },
    { season: 'Next season' },
    { source: 'https://maxroll.gg/d4/planner/other' },
    { dataVersion: 'new' },
  ])
    assert.ok(carryCopiedFilters(old, { ...next, ...patch }));
  assert.equal(data.size, 1);
  localStorage.setItem = () => {
    throw Error('Quota exceeded');
  };
  assert.equal(carryCopiedFilters(old, next), false);
  assert.equal(readCopiedFilter(next), null);
  assert.equal(readCopiedFilter(old)?.code, code(old));
});
