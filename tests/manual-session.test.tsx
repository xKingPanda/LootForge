import assert from 'node:assert/strict';
import test, { type TestContext } from 'node:test';
import { parseHTML } from 'linkedom';
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { ManualSetup } from '../components/forge/manual-setup';
import { applyStage } from '../data/index';
import { decode, validatedCode } from '../filter/codec';
import { manualSetup } from '../filter/manual-setup';
import { importWithVariants } from '../importers/variants';
import {
  readManualProgress,
  saveManualProgress,
} from '../storage/manual-progress';
import shield from './fixtures/requested-builds/maxroll-shield-of-retribution-paladin-guide.json';

async function openSetup(
  t: TestContext,
  preferCompact = false,
  reserveTail = false,
) {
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
  if (reserveTail) build.highlighting = { levels: [1] };
  const { code, skipped, filter } = manualSetup(build, null);
  if (reserveTail)
    assert.ok(
      filter.rules.length <= 23,
      'The previous checklist needs room for two extra rules',
    );
  let session = 0;
  const reopen = () =>
    act(async () =>
      root.render(
        <ManualSetup
          key={++session}
          build={build}
          source={filter}
          partial={false}
          preferFull
          preferCompact={preferCompact}
          onClose={() => {}}
        />,
      ),
    );
  await reopen();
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
    reopen,
    block: (value: boolean) => {
      blocked = value;
    },
  };
}

for (const append of [true, false]) {
  void test(
    (append ? 'adding' : 'removing') +
      ' tail rules requires explicit confirmation and resumes the intermediate list',
    async (t) => {
      const { build, other, click, reopen } = await openSetup(
        t,
        false,
        !append,
      );
      const old = decode(other.code);
      old.rules[0].name = 'Old first rule';
      if (append) old.rules.splice(-2);
      else
        old.rules.push(
          { ...old.rules[0], name: 'Old next to last' },
          { ...old.rules[0], name: 'Old last' },
        );
      const previous = {
        ...other,
        code: validatedCode(old),
        entered: old.rules.length,
      };
      assert.ok(saveManualProgress(build, previous));
      await reopen();
      const text = (selector: string) =>
        document.querySelector(selector)?.textContent || '';
      assert.match(text('.manual-footer'), /Confirm same filter/);
      assert.match(text('.manual-update'), /Replace 1 in place/);
      assert.match(
        text('.manual-update'),
        append ? /Add 2 at the end/ : /Remove 2 at the end/,
      );
      assert.equal(readManualProgress(build)?.pending, undefined);
      await click('Confirm same filter');
      assert.match(text('.manual-replace'), /Replace rule 1 .*Old first rule/);
      await click('Mark replaced');
      const heading = append ? 'Add rule ' : 'Remove last rule ';
      const mark = append ? 'Mark added' : 'Mark removed';
      assert.ok(
        text('.manual-replace').startsWith(
          heading + (append ? old.rules.length + 1 : old.rules.length),
        ),
      );
      assert.equal(document.querySelector('.manual-finished'), null);
      await click(mark);
      await reopen();
      assert.match(text('.manual-footer'), /2 of 3 edits done/);
      assert.match(text('.manual-footer'), /Confirm same filter/);
      assert.doesNotMatch(text('.manual-update'), /Replace 1 in place/);
      assert.match(
        text('.manual-update'),
        append ? /Add 1 at the end/ : /Remove 1 at the end/,
      );
      assert.equal(readManualProgress(build)?.code, previous.code);
      const names = [
        ...document.querySelectorAll('.manual-update .manual-rule h3'),
      ].map((h) => h.textContent);
      const expected = decode(other.code).rules.map((r) => r.name);
      if (append) expected.pop();
      else expected.push('Old next to last');
      assert.deepEqual(names, expected);
      await click('Confirm same filter');
      assert.ok(
        text('.manual-replace').startsWith(
          heading + (append ? other.entered : other.entered + 1),
        ),
      );
      await click(mark);
      assert.match(text('.manual-finished'), /Checklist complete/);
      assert.deepEqual(readManualProgress(build), other);
      await reopen();
      assert.match(text('.manual-finished'), /Checklist complete/);
    },
  );
}

void test('a stale tail removal keeps the newer checklist intact', async (t) => {
  const { build, other, click, reopen } = await openSetup(t, false, true);
  const old = decode(other.code);
  old.rules.push({ ...old.rules[0], name: 'Old final rule' });
  assert.ok(
    saveManualProgress(build, {
      ...other,
      code: validatedCode(old),
      entered: old.rules.length,
    }),
  );
  await reopen();
  await click('Confirm same filter');
  assert.ok(saveManualProgress(build, other));
  await click('Mark removed');
  assert.match(
    document.querySelector('.manual-footer [role="alert"]')?.textContent ?? '',
    /reopen setup/i,
  );
  assert.deepEqual(readManualProgress(build), other);
});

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
