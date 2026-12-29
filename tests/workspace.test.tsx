import test from 'node:test';
import assert from 'node:assert/strict';
import { parseHTML } from 'linkedom';
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import Page from '../app/page';
import {
  blank,
  storageKey,
  target,
  toggleStat,
  exportPlan,
  type Library,
} from '../components/workspace/model';
import { importWithVariants } from '../importers/variants';
import source from './fixtures/requested-builds/maxroll-blood-wave-necromancer-guide.json';
import { decode } from '../filter/codec';

void test('a new target starts empty and Greater Affixes stay tied to their stat', () => {
  const e = importWithVariants(
    source,
    'https://maxroll.gg/d4/build-guides/blood-wave-necromancer-guide',
  ).build.equipment[0];
  assert.notEqual(target(e), target({ ...e, specificIds: [111] }));
  assert.notEqual(target(e), target({ ...e, slot: 'Ring 1' }));
  const g = toggleStat({ ...blank(), owned: true }, 123, true);
  assert.deepEqual(g, {
    owned: true,
    tier: 'ancestral',
    stats: [123],
    greater: [123],
  });
  assert.deepEqual(toggleStat(g, 123, false).greater, []);
  assert.deepEqual(toggleStat(g, 123, true).stats, [123]);
});
void test('workspace restores active gear and keeps the other character independent', async () => {
  const build = importWithVariants(
    source,
    'https://maxroll.gg/d4/build-guides/blood-wave-necromancer-guide',
  ).build;
  const library: Library = {
    characters: ['One', 'Two'].map((id) => ({
      id,
      name: id,
      plans: [{ id, name: build.name, build, gear: {} }],
    })),
  };
  let saved = JSON.stringify(library);
  const { window } = parseHTML(
    '<html><body><div id="workspace"></div></body></html>',
  );
  const previous = Object.getOwnPropertyDescriptors(globalThis);
  const overrides = {
    window,
    document: window.document,
    Element: window.Element,
    location: { search: '' },
    localStorage: {
      getItem: (key: string) => (key === storageKey ? saved : null),
      setItem: (key: string, value: string) => {
        assert.equal(key, storageKey);
        saved = value;
      },
    },
    IS_REACT_ACT_ENVIRONMENT: true,
  };
  Object.assign(globalThis, overrides);
  try {
    const host = document.getElementById('workspace')!;
    const mount = async () => {
      const root = createRoot(host);
      await act(async () => {
        root.render(<Page />);
      });
      return root;
    };
    let root = await mount();
    const click = async (selector: string) => {
      await act(async () => {
        host.querySelector<HTMLButtonElement>(selector)!.click();
      });
    };
    await click('.tile');
    await click('[data-tier=myth]');
    await click('.star');
    await act(async () => {
      root.unmount();
    });
    root = await mount();
    assert.ok(host.querySelector('.tile.myth b svg'));
    assert.ok(host.querySelector('.tile.myth .gaStrip img'));
    const result: Library = JSON.parse(saved);
    assert.deepEqual(
      result.characters[1],
      JSON.parse(JSON.stringify(library.characters[1])),
    );
    assert.ok(decode(exportPlan(result.characters[0].plans[0])).rules.length);
    await act(async () => {
      root.unmount();
    });
  } finally {
    for (const k of Object.keys(overrides)) {
      if (previous[k]) Object.defineProperty(globalThis, k, previous[k]);
      else Reflect.deleteProperty(globalThis, k);
    }
  }
});
