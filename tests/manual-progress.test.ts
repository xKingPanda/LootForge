import test, { type TestContext } from 'node:test';
import assert from 'node:assert/strict';
import { applyStage, newBuild } from '../data/index';
import { encode, validatedCode } from '../filter/codec';
import { compactManualSetup, manualSetup } from '../filter/manual-setup';
import { refreshBuild } from '../importers/refresh';
import { importWithVariants, switchVariant } from '../importers/variants';
import type { Build, NativeFilter } from '../types/index';
import shield from './fixtures/requested-builds/maxroll-shield-of-retribution-paladin-guide.json';
import {
  carryManualProgress,
  checklistStatus,
  enteredCount,
  manualUpdate,
  markReplacement,
  readManualProgress,
  saveManualProgress,
} from '../storage/manual-progress';

const plan = { slot: 'Ring 1', code: 'ABC', skipped: ['Helm', 'Boots'] };
const progress = { ...plan, entered: 2 };

function mockStorage(t: TestContext) {
  const original = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  t.after(() => {
    if (original) Object.defineProperty(globalThis, 'localStorage', original);
    else Reflect.deleteProperty(globalThis, 'localStorage');
  });
  const data = new Map<string, string>();
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: (key: string) => data.get(key) ?? null,
      setItem: (key: string, value: string) => data.set(key, value),
    },
  });
  return data;
}

void test('manual setup keeps one checklist per build, catalog and variant', (t) => {
  const data = mockStorage(t);
  const build = newBuild();
  build.source = 'https://example.org/private';
  build.variant = 'Starter';
  build.variants = { activeId: '1', entries: [] };
  assert.equal(readManualProgress(build), null);
  assert.ok(saveManualProgress(build, progress));
  assert.deepEqual(readManualProgress(build), progress);
  for (const change of [
    { id: 'another' },
    { dataVersion: 'old' },
    { variant: 'Push' },
    { variants: { activeId: '2', entries: [] } },
  ])
    assert.equal(readManualProgress({ ...build, ...change }), null);

  const full = { ...progress, slot: null, entered: 0 };
  assert.ok(saveManualProgress(build, full));
  assert.deepEqual(readManualProgress(build), full);
  assert.equal(data.size, 1);
  assert.equal(JSON.stringify([...data]).includes(build.source), false);
});

void test('only the same ordered plan resumes with an in-range rule count', () => {
  assert.equal(enteredCount(progress, plan, 2), 2);
  assert.equal(enteredCount(progress, plan, 3), 2);
  assert.equal(enteredCount(null, plan, 3), 0);
  assert.equal(enteredCount(progress, plan, 1), 0);
  for (const entered of [-1, 1.5, NaN, 26])
    assert.equal(enteredCount({ ...progress, entered }, plan, 25), 0);
  for (const change of [
    { slot: null },
    { slot: 'Ring 2' },
    { code: 'ABD' },
    { skipped: ['Boots', 'Helm'] },
    { skipped: ['Helm', 'Pants'] },
    { skipped: ['Helm'] },
  ])
    assert.equal(enteredCount(progress, { ...plan, ...change }, 2), 0);
});

void test('unreadable progress and unavailable storage leave setup usable', (t) => {
  const data = mockStorage(t);
  const build = newBuild();
  assert.ok(saveManualProgress(build, progress));
  const [key] = data.keys();
  for (const raw of [
    '{',
    'null',
    JSON.stringify({ ...progress, skipped: [null] }),
    JSON.stringify({ ...progress, slot: 1 }),
    JSON.stringify({ ...progress, code: false }),
    JSON.stringify({ ...progress, entered: '2' }),
  ]) {
    data.set(key, raw);
    assert.equal(readManualProgress(build), null);
  }
  localStorage.setItem = () => {
    throw Error('Quota exceeded');
  };
  assert.equal(saveManualProgress(build, progress), false);
  Object.defineProperty(globalThis, 'localStorage', {
    get() {
      throw Error('Access denied');
    },
  });
  assert.equal(readManualProgress(build), null);
  assert.equal(saveManualProgress(build, progress), false);
});

function filters() {
  const before: NativeFilter = {
    name: 'Test gear',
    rules: [1, 2, 3, 4].map((id) => ({
      name: 'Target ' + id,
      enabled: true,
      visibility: 2,
      color: 0xffeeeeee,
      conditions: [{ type: 6, ids: [id, id + 10], greater: [], value1: 1 }],
    })),
    unknown1: 3,
    unknown2: 3,
  };
  const after = structuredClone(before);
  after.rules[1].conditions[0].value1 = 2;
  after.rules[3].color = 0xffccffcc;
  const saved = {
    ...plan,
    code: validatedCode(before),
    entered: before.rules.length,
  };
  const next = { ...plan, code: validatedCode(after) };
  return { before, after, saved, next };
}

void test('a complete checklist keeps only exact same-position rules and does not auto-complete', () => {
  const { before, after, saved, next } = filters();
  assert.deepEqual(manualUpdate(saved, next)?.indices, [1, 3]);
  assert.equal(enteredCount(saved, next, 4), 0);
  assert.equal(enteredCount(saved, saved, 4), 4);
  assert.equal(manualUpdate(saved, saved), null);
  assert.equal(markReplacement(saved), null);
  const moved = structuredClone(before);
  [moved.rules[0], moved.rules[2]] = [moved.rules[2], moved.rules[0]];
  assert.deepEqual(
    manualUpdate(saved, { ...next, code: validatedCode(moved) })?.indices,
    [0, 2],
  );
  after.rules[0].conditions[0].greater = [1];
  after.rules[2].name = 'New name';
  assert.deepEqual(
    manualUpdate(saved, { ...next, code: validatedCode(after) })?.indices,
    [0, 1, 2, 3],
  );
});

void test('manual edits require canonical, enabled, same-scope no-Hide filters', () => {
  const { before, saved, next } = filters();
  for (const change of [
    { entered: 3 },
    { entered: 5 },
    { slot: null },
    { slot: 'Ring 2' },
    { skipped: ['Boots', 'Helm'] },
    { skipped: [] },
  ])
    assert.equal(manualUpdate({ ...saved, ...change }, next), null);
  const unsafe = ['broken', saved.code + ' '];
  for (const change of [
    (f: NativeFilter) => (f.rules = []),
    (f: NativeFilter) => (f.rules = Array(26).fill(f.rules[0])),
    (f: NativeFilter) => (f.name = 'Other filter'),
    (f: NativeFilter) => (f.unknown2 = 9),
    (f: NativeFilter) => (f.rules[0].enabled = false),
    (f: NativeFilter) => (f.rules[2].visibility = 3),
    (f: NativeFilter) => (f.rules[0].conditions[0].value1 = 4),
  ]) {
    const filter = structuredClone(before);
    change(filter);
    unsafe.push(encode(filter));
  }
  for (const code of unsafe) {
    assert.equal(manualUpdate({ ...saved, code }, next), null);
    assert.equal(manualUpdate(saved, { ...next, code }), null);
  }
});

void test('unequal lists replace in place, append in order or remove last first, and resume at every step', (t) => {
  mockStorage(t);
  const build = newBuild();
  const { before, after } = filters();
  after.rules.push(...before.rules.slice(0, 2));
  for (const [source, destination, order] of [
    [before, after, [1, 3, 4, 5]],
    [after, before, [1, 3, 5, 4]],
  ] as const) {
    const working = structuredClone(source.rules);
    const next = { ...plan, code: validatedCode(destination) };
    const prior = {
      ...plan,
      code: validatedCode(source),
      entered: source.rules.length,
    };
    assert.ok(
      saveManualProgress(build, {
        ...prior,
        pending: { code: next.code, replaced: 0 },
      }),
    );
    for (const index of order) {
      const saved = readManualProgress(build)!;
      const edit = manualUpdate(saved, next)!;
      assert.equal(saved.code, prior.code);
      assert.equal(enteredCount(saved, next, destination.rules.length), 0);
      assert.equal(enteredCount(saved, prior, source.rules.length), 0);
      assert.deepEqual(edit.indices, order);
      assert.equal(edit.unchanged, 2);
      assert.deepEqual(edit.expected, working);
      assert.equal(edit.indices[edit.replaced], index);
      if (index >= destination.rules.length) {
        assert.equal(edit.step, 'remove');
        assert.equal(index, working.length - 1);
        working.pop();
      } else if (index >= working.length) {
        assert.equal(edit.step, 'add');
        assert.equal(index, working.length);
        working.push(destination.rules[index]);
      } else {
        assert.equal(edit.step, 'replace');
        working[index] = destination.rules[index];
      }
      assert.ok(saveManualProgress(build, markReplacement(saved)!));
    }
    assert.deepEqual(working, destination.rules);
    assert.deepEqual(readManualProgress(build), {
      ...next,
      entered: destination.rules.length,
    });
  }
});

void test('unequal plans require a shared exact position and reject incomplete, hidden or changed-scope tails', () => {
  const { before, saved } = filters();
  const shorter = { ...before, rules: before.rules.slice(0, 2) };
  const next = { ...plan, code: validatedCode(shorter) };
  assert.equal(manualUpdate({ ...saved, entered: 2 }, next), null);
  assert.equal(manualUpdate(saved, { ...next, skipped: [] }), null);
  assert.equal(manualUpdate(saved, { ...next, slot: 'Ring 2' }), null);
  assert.equal(
    manualUpdate(saved, {
      ...next,
      code: validatedCode({
        ...shorter,
        rules: shorter.rules.slice().reverse(),
      }),
    }),
    null,
  );
  const half = { ...saved, pending: { code: next.code, replaced: 1 } };
  assert.equal(manualUpdate(half, next)?.expected.length, 3);
  assert.equal(
    manualUpdate(half, {
      ...next,
      code: validatedCode({ ...shorter, rules: shorter.rules.slice(0, 1) }),
    }),
    null,
  );
  assert.equal(
    markReplacement({ ...saved, pending: { code: next.code, replaced: 2 } }),
    null,
  );
  const hidden = structuredClone(before);
  hidden.rules[3].visibility = 3;
  const withHide = { ...saved, code: validatedCode(hidden) };
  assert.equal(manualUpdate(withHide, next), null);
  assert.equal(manualUpdate({ ...next, entered: 2 }, withHide), null);
});

void test('maximum legal grow and shrink stay between one and 25 rules', () => {
  const { before } = filters();
  const one = {
    ...plan,
    code: validatedCode({ ...before, rules: [before.rules[0]] }),
    entered: 1,
  };
  const rules = Array.from({ length: 25 }, (_, i) => ({
    ...before.rules[0],
    name: 'Target ' + (i + 1),
  }));
  const max = {
    ...plan,
    code: validatedCode({ ...before, rules }),
    entered: 25,
  };
  for (const [source, target] of [
    [one, max],
    [max, one],
  ]) {
    const last = { ...source, pending: { code: target.code, replaced: 23 } };
    const edit = manualUpdate(last, target)!;
    assert.equal(edit.indices.length, 24);
    assert.equal(edit.expected.length, source.entered === 1 ? 24 : 2);
    assert.deepEqual(markReplacement(last), target);
  }
});

void test('an interrupted update keeps the old code and can only resume its exact replacements', (t) => {
  const storage = mockStorage(t);
  const { saved, next, after } = filters();
  const build = newBuild();
  const started = { ...saved, pending: { code: next.code, replaced: 0 } };
  assert.ok(saveManualProgress(build, started));
  assert.equal(enteredCount(started, saved, 4), 0);
  const first = markReplacement(started)!;
  assert.ok(saveManualProgress(build, first));
  const restored = readManualProgress(build)!;
  assert.equal(restored.code, saved.code);
  assert.equal(enteredCount(restored, next, 4), 0);
  assert.equal(enteredCount(restored, saved, 4), 0);
  const resume = manualUpdate(restored, next)!;
  assert.equal(resume.indices[resume.replaced], 3);
  after.rules[0].color = 0xffaa0000;
  assert.equal(
    manualUpdate(restored, { ...next, code: validatedCode(after) }),
    null,
  );
  const finished = markReplacement(restored)!;
  assert.ok(saveManualProgress(build, finished));
  assert.deepEqual(readManualProgress(build), { ...next, entered: 4 });
  assert.equal(enteredCount(finished, next, 4), 4);
  assert.equal(markReplacement(finished), null);
  const [key] = storage.keys();
  for (const pending of [
    null,
    {},
    { code: 'broken', replaced: 1 },
    ...[-1, 0.5, 2, 26].map((replaced) => ({ code: next.code, replaced })),
  ]) {
    storage.set(key, JSON.stringify({ ...saved, pending }));
    assert.equal(readManualProgress(build), null);
  }
});

const guide = () =>
  importWithVariants(shield, 'https://maxroll.gg/d4/planner/example').build;

void test('Fewer rules resumes in its own scope across refresh and never grants full checklist credit', (t) => {
  const storage = mockStorage(t);
  const original = applyStage(guide(), 'starter');
  const full = manualSetup(original, null);
  const compact = compactManualSetup(full)!;
  const { code, skipped, filter } = compact;
  const saved = {
    slot: null,
    code,
    skipped,
    entered: 1,
    compact: true as const,
  };
  assert.ok(saveManualProgress(original, saved));
  assert.deepEqual(checklistStatus(original, full), {
    scope: 'Fewer rules',
    state: 'started',
    entered: 1,
    total: filter.rules.length,
  });
  const tighter = applyStage(original, 'gaps');
  assert.deepEqual(checklistStatus(tighter, manualSetup(tighter, null)), {
    scope: 'Fewer rules',
    state: 'changed',
  });
  const refreshed = refreshBuild(original, guide()).build;
  assert.ok(carryManualProgress(original, refreshed));
  const copy = readManualProgress(refreshed);
  assert.deepEqual(copy, saved);
  assert.equal(
    enteredCount(copy, { ...compact, slot: null }, filter.rules.length),
    1,
  );
  assert.equal(
    enteredCount(copy, { slot: null, code, skipped }, filter.rules.length),
    0,
  );
  assert.equal(
    enteredCount(copy, { ...full, slot: null }, full.filter.rules.length),
    0,
  );
  assert.equal(
    saveManualProgress(original, { ...saved, slot: 'Ring 1' }),
    false,
  );
  const [key] = storage.keys();
  storage.set(key, JSON.stringify({ ...saved, compact: 'no' }));
  assert.equal(readManualProgress(original), null);
});

void test('completed fewer-rule plans only offer replacements against the same scope', (t) => {
  mockStorage(t);
  const build = applyStage(guide(), 'starter');
  const compact = compactManualSetup(manualSetup(build, null))!;
  const original = structuredClone(compact.filter);
  original.rules[0].color = 0xff112233;
  const saved = {
    slot: null,
    code: validatedCode(original),
    skipped: [],
    entered: original.rules.length,
    compact: true as const,
  };
  assert.equal(
    manualUpdate(saved, { slot: null, code: compact.code, skipped: [] }),
    null,
  );
  assert.deepEqual(
    manualUpdate(saved, { ...compact, slot: null })?.indices,
    [0],
  );
  const pending = { ...saved, pending: { code: compact.code, replaced: 0 } };
  assert.ok(saveManualProgress(build, pending));
  assert.deepEqual(checklistStatus(build, manualSetup(build, null)), {
    scope: 'Fewer rules',
    state: 'replace',
    remaining: 1,
  });
  const final = markReplacement(readManualProgress(build)!)!;
  assert.ok(saveManualProgress(build, final));
  assert.deepEqual(checklistStatus(build, manualSetup(build, null)), {
    scope: 'Fewer rules',
    state: 'complete',
    entered: original.rules.length,
    total: original.rules.length,
  });
  assert.equal(final.compact, true);
  assert.equal(final.code, compact.code);
  assert.equal(
    enteredCount(final, { ...compact, slot: null }, original.rules.length),
    original.rules.length,
  );
});

function checklist(build: Build, slot: string | null) {
  const { code, skipped, filter } = manualSetup(build, slot);
  return { code, skipped, slot, entered: filter.rules.length };
}

void test('refresh carries exact manual progress for active and inactive variants after profile reordering', (t) => {
  mockStorage(t);
  const source = guide();
  const first = applyStage(source, 'starter');
  const current = applyStage(switchVariant(first, '0'), 'starter');
  const complete = checklist(first, 'Ring 1');
  const partial = { ...checklist(current, null), entered: 1 };
  assert.ok(saveManualProgress(first, complete));
  assert.equal(
    checklistStatus(first, manualSetup(first, null))?.scope,
    'Ring 1 only',
  );
  assert.ok(saveManualProgress(current, partial));
  const fresh = guide();
  const variants = fresh.variants!;
  variants.entries.reverse().forEach((v, i) => {
    v.id = String(i);
    if (v.name === fresh.variant) variants.activeId = v.id;
  });
  const updated = refreshBuild(current, fresh, source).build;
  const other = switchVariant(updated, variants.activeId);
  assert.notEqual(updated.variants!.activeId, current.variants!.activeId);
  assert.ok(carryManualProgress(current, updated));
  assert.deepEqual(readManualProgress(updated), partial);
  assert.deepEqual(readManualProgress(other), complete);
  assert.deepEqual(readManualProgress(current), partial);
  assert.deepEqual(readManualProgress(first), complete);
  const changed = { ...partial, entered: 2 };
  assert.ok(saveManualProgress(updated, changed));
  assert.ok(carryManualProgress(current, updated));
  assert.deepEqual(readManualProgress(updated), changed);
});

void test('refresh skips damaged, interrupted and incompatible checklists and preserves the old one if storage fails', (t) => {
  const data = mockStorage(t);
  const current = applyStage(guide(), 'starter');
  const refreshed = applyStage(guide(), 'starter');
  const original = checklist(current, null);
  const target = manualSetup(current, null).filter;
  target.rules[0].color = 0xff123456;
  const saved = { ...original, code: validatedCode(target) };
  assert.ok(saveManualProgress(current, { ...saved, code: 'damaged' }));
  assert.ok(carryManualProgress(current, refreshed));
  assert.ok(
    saveManualProgress(current, {
      ...saved,
      pending: { code: original.code, replaced: 0 },
    }),
  );
  assert.ok(carryManualProgress(current, refreshed));
  assert.ok(saveManualProgress(current, saved));
  for (const patch of [
    { class: 'Druid' },
    { season: 'other' },
    { dataVersion: 'old' },
    { source: 'https://maxroll.gg/d4/planner/different' },
  ]) {
    assert.ok(carryManualProgress(current, { ...refreshed, ...patch }));
  }
  assert.equal(data.size, 1);
  assert.ok(carryManualProgress(current, refreshed));
  assert.deepEqual(readManualProgress(refreshed), saved);
  assert.equal(enteredCount(saved, original, original.entered), 0);
  assert.deepEqual(manualUpdate(saved, original)?.indices, [0]);
  localStorage.setItem = () => {
    throw Error('Quota exceeded');
  };
  assert.equal(
    carryManualProgress(current, applyStage(guide(), 'starter')),
    false,
  );
  assert.deepEqual(readManualProgress(current), saved);
});
