import test, { type TestContext } from 'node:test';
import assert from 'node:assert/strict';
import { parseHTML } from 'linkedom';
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { GearUpdate } from '../components/forge/gear-update';
import { applyStage } from '../data/index';
import { importWithVariants } from '../importers/variants';
import type { UpgradePlan } from '../filter/upgrade-plan';
import shield from './fixtures/requested-builds/maxroll-shield-of-retribution-paladin-guide.json';

async function openDialog(t: TestContext) {
  const { window } = parseHTML(
    '<html><body><div id="app"></div></body></html>',
  );
  const data = new Map<string, string>();
  const globals = {
    window,
    document: window.document,
    IS_REACT_ACT_ENVIRONMENT: true,
    localStorage: {
      getItem: (key: string) => data.get(key) ?? null,
      setItem: (key: string, value: string) => data.set(key, value),
      removeItem: (key: string) => data.delete(key),
    },
  };
  const previous = Object.keys(globals).map((key) => {
    const saved = Object.getOwnPropertyDescriptor(globalThis, key);
    return () =>
      saved
        ? Object.defineProperty(globalThis, key, saved)
        : Reflect.deleteProperty(globalThis, key);
  });
  Object.assign(globalThis, globals);
  const root = createRoot(document.getElementById('app')!);
  t.after(async () => {
    await act(async () => root.unmount());
    for (const restore of previous) restore();
  });
  const build = applyStage(
    importWithVariants(shield, 'https://maxroll.gg/d4/planner/test#1').build,
    'starter',
  );
  const applied: UpgradePlan[] = [];
  const show = async (current = build) => {
    await act(async () => root.render(null));
    await act(async () =>
      root.render(
        <GearUpdate
          build={current}
          previous={null}
          hasCopy={false}
          onClose={() => {}}
          apply={(plan) => applied.push(plan)}
        />,
      ),
    );
  };
  const button = (name: string) =>
    Array.from(document.querySelectorAll('button')).find(
      (el) =>
        (el.getAttribute('aria-label') ?? el.textContent?.trim()) === name,
    );
  const click = async (name: string) => {
    const el = button(name);
    assert.ok(el && !el.disabled, 'Missing action ' + name);
    await act(async () => {
      el.dispatchEvent(new window.Event('click', { bubbles: true }));
    });
  };
  await show();
  return { show, click, button, build, applied };
}

void test('standard profiles wait for explicit goals, retain mixed drafts and apply once', async (t) => {
  const { button, click, show, applied } = await openDialog(t);
  await click('Helm');
  assert.equal(button('Still looking')?.getAttribute('aria-pressed'), 'true');
  assert.ok(!button('Apply only'));
  await click('Final rolls');
  await click('Gloves');
  await click('Done for now');
  assert.equal(applied.length, 0);
  await show();
  assert.equal(
    document.querySelectorAll('.upgrade-tile[aria-pressed=true]').length,
    2,
  );
  await click('Gloves');
  assert.equal(button('Done for now')?.getAttribute('aria-pressed'), 'true');
  await click('Apply 2 & copy');
  assert.equal(applied.length, 1);
  const equipment = applied[0].next.equipment;
  assert.equal(
    equipment.find((s) => s.slot === 'Helm')?.stageOverride,
    'final',
  );
  assert.equal(equipment.find((s) => s.slot === 'Gloves')?.paused, true);
});

void test('the named goal can be found even after retiring temporary gear', async (t) => {
  const { build, show, click, button, applied } = await openDialog(t);
  build.equipment.find((s) => s.slot === 'Boots')!.watch = {
    typeIds: [446832],
    specificIds: [208264],
    rarity: 48,
  };
  await show();
  await click('Boots');
  await click('Done for now');
  assert.match(
    document.querySelector('.gear-delta')?.textContent ?? '',
    /including Penitent Greaves/,
  );
  await click('Still looking');
  assert.ok(!button('Apply only'));
  await click('Only chasing Penitent Greaves');
  await click('Apply only');
  await show(applied[0].next);
  await click('Boots');
  assert.match(
    document.querySelector('.slot-goal-heading')?.textContent ?? '',
    /Penitent Greaves/,
  );
  await click('Found Unique');
  assert.match(
    document.querySelector('.proposed-target')?.textContent ?? '',
    /1\+ Greater Affix/,
  );
  assert.match(
    document.querySelector('.upgrade-drop')?.textContent ?? '',
    /Mythic Penitent Greaves/,
  );
  assert.ok(!button('Only chasing Penitent Greaves'));
  await click('Apply only');
  assert.ok(
    applied[1].next.equipment.find((s) => s.slot === 'Boots')?.obtained,
  );
  await show(applied[1].next);
  await click('Boots');
  assert.ok(button('Require 2+ GA on Unique'));
  await click('Found Mythic');
  assert.doesNotMatch(
    document.querySelector('.proposed-target')?.textContent ?? '',
    /Any Mythic/,
  );
  await click('Apply only');
  const mythic = applied[2].next.equipment.find((s) => s.slot === 'Boots')!;
  assert.equal(mythic.rarity, 32);
  assert.equal(mythic.watch, undefined);
  await show(applied[2].next);
  await click('Boots');
  assert.ok(button('Require 2+ GA on Mythic'));
  assert.ok(!button('Found Mythic'));
});

void test('a direct dual-rarity item keeps its required stats on both rarities', async (t) => {
  const { build, show, click, button, applied } = await openDialog(t);
  const boots = build.equipment.find((s) => s.slot === 'Boots')!;
  Object.assign(boots, {
    rarity: 48,
    quality: 'either',
    specificIds: [208264],
  });
  await show();
  await click('Boots');
  assert.ok(!button('Found Unique'));
  await click('Require 1+ GA on either');
  assert.match(
    document.querySelector('.gear-delta')?.textContent ?? '',
    /Unique or Mythic Penitent Greaves/,
  );
  await click('Apply only');
  const target = applied[0].next.equipment.find((s) => s.slot === 'Boots')!;
  assert.equal(target.rarity, 48);
  assert.deepEqual(target.affixes, boots.affixes);
});

void test('Found for a Charm or Seal records the drop without a recopy prompt', async (t) => {
  const { click, button, show, applied } = await openDialog(t);
  await show(
    applyStage(
      importWithVariants(shield, 'https://maxroll.gg/d4/planner/test').build,
      'starter',
    ),
  );
  await click('Charm 6');
  await click('Found');
  assert.match(
    document.querySelector('.combined-updates')!.textContent!,
    /Filter unchanged/,
  );
  assert.ok(!button('Apply & copy'));
  assert.ok(!document.querySelector('.upgrade-drop'));
  await click('Apply');
  assert.equal(
    applied[0].next.equipment.find((s) => s.slot === 'Charm 6')?.obtained,
    true,
  );
  await show(applied[0].next);
  await click('Charm 6');
  assert.ok(!button('Found'));
  await click('Seal');
  await click('Found');
  await click('Gloves');
  await click('Done for now');
  await click('Apply 2 & copy');
  assert.equal(
    applied[1].next.equipment.find((s) => s.slot === 'Seal')?.obtained,
    true,
  );
});

void test('a Seal can be paused and restored with a matching simulation label', async (t) => {
  const { build, show, click, button, applied } = await openDialog(t);
  assert.ok(!button('Seal'));
  build.equipment.find((s) => s.slot === 'Seal')!.minPower = 750;
  await show();
  await click('Seal');
  assert.ok(!button('Good for now'));
  await click('Done for now');
  await click('Apply only');
  await show(applied[0].next);
  await click('Seal');
  assert.equal(button('Keep paused')?.getAttribute('aria-pressed'), 'true');
  await click('Resume looking');
  const sample = document.querySelector('.upgrade-drop')?.textContent ?? '';
  assert.match(sample, /Highlight restored/);
  assert.doesNotMatch(sample, /Loses its highlight/);
  await click('Apply only');
  assert.deepEqual(applied[1].next.equipment, build.equipment);
});
