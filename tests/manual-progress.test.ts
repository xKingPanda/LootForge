import test, { type TestContext } from 'node:test';
import assert from 'node:assert/strict';
import { newBuild } from '../data/index';
import {
  enteredCount,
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
