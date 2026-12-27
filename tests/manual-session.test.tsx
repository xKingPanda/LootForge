import assert from 'node:assert/strict';
import test, { type TestContext } from 'node:test';
import { parseHTML } from 'linkedom';
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { ManualSetup } from '../components/forge/manual-setup';
import { applyStage } from '../data/index';
import { manualSetup } from '../filter/manual-setup';
import { importWithVariants } from '../importers/variants';
import {
  readManualProgress,
  saveManualProgress,
} from '../storage/manual-progress';
import shield from './fixtures/requested-builds/maxroll-shield-of-retribution-paladin-guide.json';

async function openSetup(t: TestContext, preferCompact = false) {
  const { window } = parseHTML(
    '<html><body><div id="app"></div></body></html>',
  );
  const data = new Map<string, string>();
  let blocked = false;
  const globals = {
    window,
    document: window.document,
    IS_REACT_ACT_ENVIRONMENT: true,
    localStorage: {
      getItem: (key: string) => data.get(key) ?? null,
      setItem(key: string, value: string) {
        if (blocked) throw Error('Quota exceeded');
        data.set(key, value);
      },
    },
  };
  const restore = Object.keys(globals).map((key) => {
    const old = Object.getOwnPropertyDescriptor(globalThis, key);
    return () =>
      old
        ? Object.defineProperty(globalThis, key, old)
        : Reflect.deleteProperty(globalThis, key);
  });
  Object.assign(globalThis, globals);
  const root = createRoot(document.getElementById('app')!);
  t.after(async () => {
    await act(async () => root.unmount());
    for (const reset of restore) reset();
  });
  const build = applyStage(
    importWithVariants(shield, 'https://maxroll.gg/d4/planner/example').build,
    'starter',
  );
  const { code, skipped, filter } = manualSetup(build, null);
  await act(async () =>
    root.render(
      <ManualSetup
        build={build}
        source={filter}
        partial={false}
        preferFull
        preferCompact={preferCompact}
        onClose={() => {}}
      />,
    ),
  );
  async function click(label: string) {
    const button = [...document.querySelectorAll('.manual-footer button')].find(
      (b) => b.textContent?.trim() === label,
    );
    assert.ok(button instanceof window.HTMLButtonElement, label);
    await act(async () => button.click());
  }
  const other = { slot: null, code, skipped, entered: filter.rules.length };
  return {
    build,
    other,
    click,
    block: (value: boolean) => {
      blocked = value;
    },
  };
}

for (const action of ['Mark entered', 'Undo last']) {
  void test(
    action + ' preserves newer checklist progress from another tab',
    async (t) => {
      const { build, other, click } = await openSetup(t, true);
      if (action === 'Undo last') await click('Mark entered');
      assert.ok(saveManualProgress(build, other));
      await click(action);
      assert.deepEqual(readManualProgress(build), other);
      assert.match(
        document.querySelector('.manual-footer [role="alert"]')?.textContent ??
          '',
        /reopen setup/i,
      );
    },
  );
}

void test('temporary storage failure keeps local steps usable until the next successful save', async (t) => {
  const { build, click, block } = await openSetup(t);
  await click('Mark entered');
  block(true);
  await click('Mark entered');
  assert.match(
    document.querySelector('.manual-footer')?.textContent ?? '',
    /Progress only lasts/,
  );
  assert.equal(readManualProgress(build)?.entered, 1);
  await click('Undo last');
  await click('Mark entered');
  block(false);
  await click('Mark entered');
  assert.equal(readManualProgress(build)?.entered, 3);
  assert.equal(document.querySelector('.manual-footer [role="alert"]'), null);
});
