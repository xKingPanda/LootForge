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
    fetch: async () => Response.json({ payload: source }),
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
    const original = saved;
    const example: Library = JSON.parse(saved);
    const slot = example.characters[0].plans[0].build.equipment[0];
    slot.specificIds = [];
    slot.aspectId = 616063;
    slot.unresolved = ['+1,250.5 Maximum Life'];
    saved = JSON.stringify(example);
    let root = await mount();
    const click = async (selector: string) => {
      await act(async () => {
        host.querySelector<HTMLButtonElement>(selector)!.click();
      });
    };
    await click('.tile');
    assert.deepEqual(
      Array.from(
        host.querySelectorAll('.effect .gt-value'),
        (el) => el.textContent,
      ),
      ['15', '20%[x]', '2', '4'],
    );
    assert.equal(
      host.querySelector('small .gt-value')?.textContent,
      '+1,250.5',
    );
    await act(async () => root.unmount());
    saved = original;
    root = await mount();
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
    await click('.brand');
    assert.equal(
      host.querySelector('.savedRow small')?.textContent,
      build.name,
    );
    assert.doesNotMatch(host.textContent!, /Classic editor/);
    await click('.newchar');
    const form = host.querySelector('form')!;
    Object.defineProperty(form, 'elements', {
      value: {
        namedItem: (name: string) => ({
          value:
            name === 'name'
              ? 'Three'
              : 'https://maxroll.gg/d4/build-guides/blood-wave-necromancer-guide',
        }),
      },
    });
    await act(async () => {
      form.dispatchEvent(
        new window.Event('submit', { bubbles: true, cancelable: true }),
      );
    });
    assert.equal(host.querySelector('.make')?.textContent, 'Generate filter');
    assert.equal(
      host.querySelector('.intro .link')?.textContent,
      'Have gear already?',
    );
    assert.ok(host.querySelector('select[aria-label="Variant"]'));
    assert.equal(host.querySelector('.board'), null);
    await click('.intro .link');
    assert.ok(host.querySelector('.board'));
    await click('.brand');
    await click('.savedRow');
    assert.ok(host.querySelector('.board'));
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
