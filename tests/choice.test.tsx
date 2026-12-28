import assert from 'node:assert/strict';
import test from 'node:test';
import { parseHTML } from 'linkedom';
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { renderToStaticMarkup } from 'react-dom/server';
import { SeasonStart } from '../components/forge/season-start';
import { applyStage } from '../data/index';
import { importWithVariants } from '../importers/variants';
import type { Build } from '../types/index';
import shield from './fixtures/requested-builds/maxroll-shield-of-retribution-paladin-guide.json';

function linked() {
  return applyStage(
    importWithVariants(shield, 'https://maxroll.gg/d4/planner/test').build,
    'starter',
  );
}

void test('the first choice identifies the early and linked gear and explains a blocked switch', () => {
  const build = linked();
  const show = () =>
    parseHTML(
      renderToStaticMarkup(
        <SeasonStart build={build} disabled onChoose={() => assert.fail()} />,
      ),
    ).document;
  const screen = show();
  const start = screen.querySelector('button[aria-label="Starting fresh"]');
  assert.ok(start && start.hasAttribute('disabled'));
  assert.match(start.textContent!, /Starter gear/);
  assert.match(start.textContent!, /Leoric's Crown/);
  assert.match(
    screen.querySelector('button[aria-label="Use linked setup"]')!.textContent!,
    /Endgame/,
  );
  const early = build.variants!.entries.find(
    (v) => v.name === 'Starter',
  )!.build!;
  early.equipment.find((s) => s.slot === 'Boots')!.unresolved = [
    'Unknown roll',
  ];
  const blocked = show();
  assert.match(blocked.querySelector('section')!.textContent!, /Boots/);
  assert.deepEqual(
    Array.from(blocked.querySelectorAll('button'), (b) => b.textContent),
    ['Use linked setup'],
  );
});

void test('suggestion review is reversible and requires a confirmed slot before applying', async (t) => {
  const { window } = parseHTML('<html><body><main></main></body></html>');
  const globals = {
    window,
    document: window.document,
    IS_REACT_ACT_ENVIRONMENT: true,
  };
  const previous = Object.keys(globals).map(
    (key) => [key, Object.getOwnPropertyDescriptor(globalThis, key)] as const,
  );
  Object.assign(globalThis, globals);
  const root = createRoot(document.querySelector('main')!);
  t.after(async () => {
    await act(async () => root.unmount());
    for (const [key, descriptor] of previous) {
      if (descriptor) Object.defineProperty(globalThis, key, descriptor);
      else Reflect.deleteProperty(globalThis, key);
    }
  });
  const build = linked();
  delete build.variants;
  const original = structuredClone(build);
  const reviews: boolean[] = [];
  const chosen: Build[] = [];
  await act(async () =>
    root.render(
      <SeasonStart
        build={build}
        disabled={false}
        onReviewing={(open) => reviews.push(open)}
        onChoose={(next) => chosen.push(next)}
      />,
    ),
  );
  const button = (name: string) => {
    const el = Array.from(document.querySelectorAll('button')).find(
      (el) =>
        (el.getAttribute('aria-label') ?? el.textContent?.trim()) === name,
    );
    assert.ok(el, name);
    return el;
  };
  const click = async (name: string) =>
    act(async () => {
      assert.ok(!button(name).disabled);
      button(name).click();
    });
  await click('Starting fresh');
  assert.deepEqual(reviews, [true]);
  assert.ok(button('Use selected gear').disabled);
  const input = document.querySelector(
    'input[type=checkbox]',
  )! as HTMLInputElement;
  await act(async () => {
    input.checked = true;
    input.click();
  });
  assert.ok(!button('Use selected gear').disabled);
  await act(async () => {
    input.dispatchEvent(
      Object.assign(new window.Event('keydown', { bubbles: true }), {
        key: 'Escape',
      }),
    );
  });
  assert.deepEqual(reviews, [true, false]);
  assert.equal(chosen.length, 0);
  await click('Starting fresh');
  await click('Back');
  await click('Starting fresh');
  await click('Use selected gear');
  assert.equal(chosen.length, 1);
  assert.equal(chosen[0].equipment.filter((s) => s.watch).length, 1);
  assert.deepEqual(build, original);
  await act(async () => root.render(null));
  assert.deepEqual(reviews, [true, false, true, false, true, false]);
});
