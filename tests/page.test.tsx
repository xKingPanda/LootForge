import './personal-dialog.test';
import {
  resolveImported,
  VariantReview,
} from '../components/forge/variant-review';
import { compile } from '../filter/compiler';
import { decode, encode, validatedCode } from '../filter/codec';
import { readCopiedFilter } from '../storage/copied-filter';
import { importWithVariants, switchVariant } from '../importers/variants';
import { planUpgrades } from '../filter/upgrade-plan';
import { seasonStart } from '../filter/season-start';
import { targetSample } from '../filter/sample';
import { previewDrop } from '../filter/preview';
import type { Build } from '../types/index';
import { lastUpgrade, saveLastUpgrade } from '../storage/last-upgrade';
import { companionReady, readGuide } from '../importers/browser-guide';
import mobalyticsFixture from './fixtures/mobalytics-lightning.json';
import shield from './fixtures/requested-builds/maxroll-shield-of-retribution-paladin-guide.json';
import test from 'node:test';
import assert from 'node:assert/strict';
import { parseHTML } from 'linkedom';
import { act, useState } from 'react';
import { DropColors } from '../components/forge/colors';
import { selectedTheme } from '../filter/colors';
import { BehaviorBadge } from '../components/forge/behavior-badge';
import { createRoot } from 'react-dom/client';
import Home from '../app/classic';
import { applyStage, newBuild, preset, setSlotStage } from '../data/index';
import { ReleaseLabel } from '../components/forge/release-label';
import { release } from '../lib/release';
import { TargetBehavior } from '../components/forge/target-behavior';
import { AspectIdentity } from '../components/forge/aspects';
import aspectIcons from '../data/aspect-icons.json';
import './manual-session.test';
import './choice.test';
import './return-strip.test';

void test('Aspect artwork uses verified URLs and recovers from missing or failed images', async () => {
  const { window } = parseHTML(
    '<html><body><div id="art-test"></div></body></html>',
  );
  Object.assign(globalThis, {
    window,
    document: window.document,
    IS_REACT_ACT_ENVIRONMENT: true,
  });
  const root = createRoot(document.getElementById('art-test')!);
  const missing = Number(
    Object.entries(aspectIcons).find(([, url]) => !url)![0],
  );
  const available = Number(
    Object.entries(aspectIcons).find(([, url]) => url)![0],
  );
  try {
    await act(async () =>
      root.render(<AspectIdentity id={missing} iconOnly />),
    );
    assert.equal(document.querySelector('img'), null);
    assert.ok(
      document
        .querySelector('.aspect-art.fallback svg')
        ?.getAttribute('aria-label')
        ?.includes('fallback icon'),
    );
    await act(async () =>
      root.render(<AspectIdentity id={available} iconOnly />),
    );
    assert.ok(document.querySelector('img'));
    await act(async () =>
      document.querySelector('img')!.dispatchEvent(new window.Event('error')),
    );
    assert.equal(document.querySelector('img'), null);
    assert.ok(document.querySelector('.aspect-art.fallback svg'));
  } finally {
    await act(async () => root.unmount());
  }
});

void test('Release label detects changed builds on focus and tolerates offline checks', async () => {
  const { window } = parseHTML(
    '<html><body><div id="version-test"></div></body></html>',
  );
  Object.assign(globalThis, {
    window,
    document: window.document,
    IS_REACT_ACT_ENVIRONMENT: true,
  });
  const originalFetch = globalThis.fetch;
  let latest = { ...release };
  globalThis.fetch = async () => Response.json(latest);
  const root = createRoot(document.getElementById('version-test')!);
  try {
    await act(async () => {
      root.render(<ReleaseLabel />);
    });
    assert.ok(document.body.textContent?.includes('v' + release.version));
    assert.equal(document.querySelector('button'), null);
    latest = { ...latest, source: 'changed-source' };
    await act(async () => {
      window.dispatchEvent(new window.Event('focus'));
    });
    assert.equal(
      document.querySelector('button')?.textContent,
      'Update available · Reload',
    );
    globalThis.fetch = async () => {
      throw Error('offline');
    };
    await act(async () => {
      window.dispatchEvent(new window.Event('focus'));
    });
    assert.ok(document.querySelector('button'));
  } finally {
    await act(async () => root.unmount());
    globalThis.fetch = originalFetch;
  }
});

function homeFixture() {
  const { window } = parseHTML(
    '<html><body><div id="root"></div></body></html>',
  );
  const storage = new Map<string, string>();
  Object.assign(globalThis, {
    window,
    document: window.document,
    HTMLElement: window.HTMLElement,
    Element: window.Element,
    Node: window.Node,
    HTMLInputElement: window.HTMLInputElement,
    HTMLTextAreaElement: window.HTMLTextAreaElement,
    MutationObserver: window.MutationObserver,
    CustomEvent: window.CustomEvent,
    IS_REACT_ACT_ENVIRONMENT: true,
    localStorage: {
      getItem: (key: string) => storage.get(key) ?? null,
      setItem: (key: string, value: string) => storage.set(key, value),
      removeItem: (key: string) => storage.delete(key),
    },
    ResizeObserver: class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
    requestAnimationFrame: (fn: FrameRequestCallback) =>
      setTimeout(() => fn(0), 0),
    cancelAnimationFrame: clearTimeout,
  });
  Object.assign(window, {
    matchMedia: () => ({
      matches: false,
      addEventListener() {},
      removeEventListener() {},
      addListener() {},
      removeListener() {},
    }),
  });
  window.getComputedStyle = (element: Element) =>
    (element as HTMLElement).style;
  return { window, storage };
}

void test('Generator copies only on request, offers a manual fallback and clears success on variant change', async () => {
  const { storage } = homeFixture();
  const build = applyStage(
    importWithVariants(shield, 'https://maxroll.gg/d4/planner/test').build,
    'starter',
  );
  storage.set(
    'sanctum.current',
    JSON.stringify({ build, baseline: build, quick: true }),
  );
  const clipboard = Object.getOwnPropertyDescriptor(navigator, 'clipboard');
  const writes: string[] = [];
  let blocked = true;
  Object.defineProperty(navigator, 'clipboard', {
    configurable: true,
    value: {
      writeText: async (value: string) => {
        if (blocked) throw Error('Blocked');
        writes.push(value);
      },
    },
  });
  const root = createRoot(document.getElementById('root')!);
  const generate = () =>
    document.querySelector<HTMLButtonElement>('.flow-generate')!;
  try {
    await act(async () => root.render(<Home />));
    assert.deepEqual(writes, []);
    const expected = validatedCode(compile(build).filter);
    await act(async () => generate().click());
    const fallback =
      document.querySelector<HTMLTextAreaElement>('#manual-copy');
    assert.ok(fallback);
    assert.equal(fallback.value || fallback.defaultValue, expected);
    assert.equal(generate().textContent?.trim(), 'Retry copy');
    assert.deepEqual(writes, []);
    blocked = false;
    await act(async () => generate().click());
    assert.deepEqual(writes, [expected]);
    assert.equal(generate().textContent?.trim(), 'Copied');
    assert.equal(document.querySelector('#manual-copy'), null);
    await act(async () =>
      document
        .querySelector<HTMLButtonElement>(
          '.flow-variants [aria-pressed=false]',
        )!
        .click(),
    );
    assert.equal(generate().textContent?.trim(), 'Generate filter');
    assert.deepEqual(writes, [expected]);
    await act(async () => generate().click());
    const selected = JSON.parse(storage.get('sanctum.current')!).build;
    assert.notEqual(selected.variant, build.variant);
    assert.deepEqual(writes, [
      expected,
      validatedCode(compile(selected).filter),
    ]);
  } finally {
    await act(async () => root.unmount());
    if (clipboard) Object.defineProperty(navigator, 'clipboard', clipboard);
    else Reflect.deleteProperty(navigator, 'clipboard');
  }
});

void test('A failed round trip blocks a restored profile from reusing its previous successful copy', async (t) => {
  const { storage } = homeFixture();
  const build = applyStage(
    importWithVariants(shield, 'https://maxroll.gg/d4/planner/test').build,
    'starter',
    'hide',
  );
  storage.set(
    'sanctum.current',
    JSON.stringify({ build, baseline: build, quick: true }),
  );
  const clipboard = Object.getOwnPropertyDescriptor(navigator, 'clipboard');
  const writes: string[] = [];
  Object.defineProperty(navigator, 'clipboard', {
    configurable: true,
    value: {
      writeText: async (code: string) => {
        writes.push(code);
      },
    },
  });
  const root = createRoot(document.getElementById('root')!);
  const generate = () =>
    document.querySelector<HTMLButtonElement>('.flow-generate')!;
  try {
    await act(async () => root.render(<Home />));
    assert.ok(document.body.textContent?.includes('Hide is paused'));
    await act(async () => generate().click());
    assert.equal(generate().textContent?.trim(), 'Copied');
    assert.equal(writes.length, 1);
    const tampered = decode(writes[0]);
    assert.ok(!tampered.rules.some((r) => r.visibility === 3));
    tampered.rules.at(-1)!.visibility = 3;
    const unsafe = encode(tampered);
    t.mock.method(globalThis, 'btoa', () => unsafe, { times: 1 });
    await act(async () => generate().click());
    assert.equal(writes.length, 1);
    assert.match(
      document.querySelector('#validation-summary')!.textContent!,
      /Hide/i,
    );
    assert.equal(generate().textContent?.trim(), 'Generate filter');
    assert.equal(
      document.querySelectorAll(
        '#manual-copy, [aria-label="View code and downloads"]',
      ).length,
      0,
    );
    await act(async () => generate().click());
    assert.deepEqual(writes, [writes[0], writes[0]]);
    assert.equal(document.querySelectorAll('#validation-summary').length, 0);
  } finally {
    await act(async () => root.unmount());
    if (clipboard) Object.defineProperty(navigator, 'clipboard', clipboard);
    else Reflect.deleteProperty(navigator, 'clipboard');
  }
});

void test('Starter keeps the same linked drops through quick setup, Profile and the editor', async () => {
  const original = applyStage(
    importWithVariants(shield, 'https://maxroll.gg/d4/planner/test').build,
    'starter',
  );
  const routes = ['Generator', 'Starting fresh', 'Profile', 'Editor'];
  const exports = [];
  for (const route of routes) {
    const { window, storage } = homeFixture();
    storage.set(
      'sanctum.current',
      JSON.stringify({
        build: original,
        baseline: original,
        quick: route !== 'Editor',
        choosing: true,
      }),
    );
    const root = createRoot(document.getElementById('root')!);
    try {
      await act(async () => root.render(<Home />));
      if (route === 'Starting fresh' || route === 'Profile') {
        await act(async () => {
          document
            .querySelector<HTMLButtonElement>('[aria-label="Filter settings"]')!
            .click();
        });
      }
      if (route === 'Generator') {
        await act(async () => {
          Array.from(
            document.querySelectorAll<HTMLButtonElement>(
              '.flow-variants button',
            ),
          )
            .find((b) => b.textContent?.trim() === 'Starter')!
            .click();
        });
      } else if (route === 'Starting fresh') {
        await act(async () => {
          document
            .querySelector<HTMLButtonElement>('[aria-label="Starting fresh"]')!
            .click();
        });
      } else if (route === 'Profile') {
        const select =
          document.querySelector<HTMLSelectElement>('#quick-profile')!;
        await act(async () => {
          Array.from(select.options).find(
            (o) => o.textContent === 'Starter',
          )!.selected = true;
          select.dispatchEvent(new window.Event('change', { bubbles: true }));
        });
      } else {
        for (const name of ['Midgame', 'Starter']) {
          await act(async () => {
            Array.from(
              document.querySelectorAll<HTMLButtonElement>(
                '.variant-controls button',
              ),
            )
              .find((b) => b.textContent?.trim() === name)!
              .click();
          });
        }
      }
      const current = JSON.parse(storage.get('sanctum.current')!).build;
      assert.equal(current.variant, 'Starter', route);
      assert.equal(current.journey?.linked, 'Endgame', route);
      assert.equal(
        document
          .querySelector(
            '.flow-generate, .quick-actions .gold, .compact-summary .primary',
          )
          ?.textContent?.trim(),
        route === 'Generator' ? 'Generate filter' : 'Copy Starter filter',
      );
      const result = compile(current);
      assert.deepEqual(result.errors, []);
      exports.push(validatedCode(result.filter));
    } finally {
      await act(async () => root.unmount());
    }
  }
  assert.equal(new Set(exports).size, 1);
});

void test('Found Mythic survives profile switches and reload without promoting a duplicate after Undo', async () => {
  const { window, storage } = homeFixture();
  const end = applyStage(
    importWithVariants(shield, 'https://maxroll.gg/d4/planner/test').build,
    'starter',
  );
  const start = seasonStart(end);
  assert.ok(start?.kind === 'guide');
  const upgrade = planUpgrades(start.next, ['Boots'], [], { Boots: 'mythic' });
  if ('reason' in upgrade) assert.fail(upgrade.reason);
  assert.ok(saveLastUpgrade(start.next, upgrade));
  const boots = (b: Build) => b.equipment.find((s) => s.slot === 'Boots')!;
  const sample = targetSample(boots(end));
  const switchTo = async (build: Build, name: string) => {
    storage.set(
      'sanctum.current',
      JSON.stringify({ build, baseline: start.next, quick: true }),
    );
    const root = createRoot(document.getElementById('root')!);
    try {
      await act(async () => root.render(<Home />));
      await act(async () => {
        document
          .querySelector<HTMLButtonElement>('[aria-label="Filter settings"]')!
          .click();
      });
      const select =
        document.querySelector<HTMLSelectElement>('#quick-profile')!;
      await act(async () => {
        Array.from(select.options).find(
          (o) => o.textContent === name,
        )!.selected = true;
        select.dispatchEvent(new window.Event('change', { bubbles: true }));
      });
      const next: Build = JSON.parse(storage.get('sanctum.current')!).build;
      assert.equal(next.variant, name);
      return next;
    } finally {
      await act(async () => root.unmount());
    }
  };
  const active = await switchTo(upgrade.next, 'Endgame');
  assert.equal(boots(active).obtained, true, 'Endgame forgot the Mythic boots');
  assert.equal(boots(active).minGreater, 1);
  assert.deepEqual(boots(active).affixes, boots(end).affixes);
  const rules = decode(validatedCode(compile(active).filter)).rules;
  assert.equal(
    previewDrop(rules, { ...sample, greater: [] }).appearance,
    'Show normally',
  );
  assert.equal(
    previewDrop(rules, { ...sample, greater: sample.affixes.slice(0, 1) })
      .appearance,
    'Highlighted',
  );
  const returned = await switchTo(active, 'Starter');
  assert.equal(boots(returned).minGreater, 1);
  const undone = lastUpgrade(returned)?.restore();
  assert.ok(undone);
  const reset = await switchTo(undone, 'Endgame');
  assert.equal(boots(reset).obtained, undefined);
  assert.equal(
    validatedCode(compile(reset).filter),
    validatedCode(compile(end).filter),
  );
});

void test('Saved builds resumes the upgraded filter and its undo after switching and restarting', async () => {
  const { window, storage } = homeFixture();
  const original = applyStage(
    importWithVariants(shield, 'https://maxroll.gg/d4/planner/test#1').build,
    'starter',
  );
  const other = { ...newBuild('Druid'), name: 'Other save' };
  const plan = planUpgrades(original, ['Helm']);
  if ('reason' in plan) assert.fail(plan.reason);
  assert.ok(saveLastUpgrade(original, plan));
  storage.set('sanctum.saved', JSON.stringify([original, other]));
  storage.set(
    'sanctum.current',
    JSON.stringify({ build: plan.next, baseline: original }),
  );
  const current = () => JSON.parse(storage.get('sanctum.current')!).build;
  const click = async (selector: string) => {
    const button = document.querySelector(selector);
    assert.ok(button, selector);
    await act(async () => {
      button.dispatchEvent(new window.Event('click', { bubbles: true }));
    });
  };
  const open = async (name: string) => {
    const root = createRoot(document.getElementById('root')!);
    try {
      await act(async () => root.render(<Home />));
      await click('nav button:nth-child(2)');
      await click('button[aria-label="Load build ' + name + '"]');
    } finally {
      await act(async () => root.unmount());
    }
  };
  const write = localStorage.setItem.bind(localStorage);
  try {
    localStorage.setItem = (key: string, value: string) => {
      if (key === 'sanctum.saved') throw Error('Out of space');
      write(key, value);
    };
    await open(other.name);
    assert.equal(
      current().id,
      original.id,
      'Failed saves must block switching',
    );
    assert.equal(
      validatedCode(compile(current()).filter),
      plan.exportPlan.code,
    );
  } finally {
    localStorage.setItem = write;
  }
  await open(original.name);
  assert.equal(validatedCode(compile(current()).filter), plan.exportPlan.code);
  await open(other.name);
  assert.equal(current().id, other.id);
  await open(original.name);
  assert.equal(current().id, original.id);
  assert.equal(
    current().equipment[0].stageOverride,
    'gaps',
    'A previously saved version must not replace the helm upgrade',
  );
  assert.equal(validatedCode(compile(current()).filter), plan.exportPlan.code);
  const undo = lastUpgrade(current())?.restore();
  assert.ok(undo);
  assert.equal(
    validatedCode(compile(undo).filter),
    validatedCode(compile(original).filter),
  );
  const root = createRoot(document.getElementById('root')!);
  try {
    await act(async () => root.render(<Home />));
    await click('nav button:nth-child(2)');
    await click('.saved-grid .fine button');
    assert.notEqual(current().id, original.id);
    assert.notEqual(
      current().variants.entries[1].build.id,
      original.variants!.entries[1].build!.id,
    );
    assert.equal(
      validatedCode(compile(current()).filter),
      validatedCode(compile(original).filter),
      'Opening the saved snapshot should not include the newer edits',
    );
  } finally {
    await act(async () => root.unmount());
  }
  await open(original.name);
  assert.equal(validatedCode(compile(current()).filter), plan.exportPlan.code);
});

void test('Saved builds preserves independent upgrades when leaving through another profile', async () => {
  const { window, storage } = homeFixture();
  const original = applyStage(
    importWithVariants(shield, 'https://maxroll.gg/d4/planner/test#1').build,
    'starter',
  );
  const second = applyStage(switchVariant(original, '1'), 'starter');
  const alternate = setSlotStage(second, 'Boots', 'ancestral');
  const other = newBuild('Druid');
  const edited = setSlotStage(original, 'Helm', 'gaps');
  storage.set('sanctum.saved', JSON.stringify([original, alternate, other]));
  storage.set(
    'sanctum.current',
    JSON.stringify({ build: edited, baseline: original }),
  );
  const current = () => JSON.parse(storage.get('sanctum.current')!).build;
  const click = async (button: Element | null | undefined) => {
    assert.ok(button);
    await act(async () => {
      button.dispatchEvent(new window.Event('click', { bubbles: true }));
    });
  };
  const choose = async (name: string) =>
    click(
      [
        ...document.querySelectorAll(
          '.variant-controls button, .flow-variants button',
        ),
      ].find((b) => b.textContent?.trim().startsWith(name)),
    );
  const openSaved = async (name: string) => {
    await click(document.querySelector('nav button:nth-child(2)'));
    await click(
      document.querySelector('button[aria-label="Load build ' + name + '"]'),
    );
  };
  let root = createRoot(document.getElementById('root')!);
  try {
    await act(async () => root.render(<Home />));
    await choose('Midgame');
    assert.equal(current().id, alternate.id);
    assert.equal(
      validatedCode(compile(current()).filter),
      validatedCode(compile(alternate).filter),
      'The sibling profile must keep its own boots',
    );
    await openSaved(other.name);
    assert.equal(current().id, other.id);
    await act(async () => root.unmount());
    root = createRoot(document.getElementById('root')!);
    await act(async () => root.render(<Home />));
    await openSaved(original.name);
    assert.equal(current().id, original.id);
    assert.equal(
      validatedCode(compile(current()).filter),
      validatedCode(compile(edited).filter),
    );
    await choose('Midgame');
    assert.equal(
      validatedCode(compile(current()).filter),
      validatedCode(compile(alternate).filter),
    );
  } finally {
    await act(async () => root.unmount());
  }
});

void test('Home initializes and handles HTML imports, cancellation, and saved-build switching', async () => {
  const { window, storage } = homeFixture();
  for (const saved of [false, true]) {
    storage.clear();
    if (saved) {
      const build = newBuild('Druid');
      build.name = 'Saved hook regression';
      storage.set(
        'sanctum.current',
        JSON.stringify({ build, baseline: build }),
      );
    }
    const errors: unknown[] = [];
    const root = createRoot(document.getElementById('root')!, {
      onUncaughtError: (error) => errors.push(error),
    });
    await act(async () => {
      root.render(<Home />);
    });
    try {
      assert.deepEqual(errors, []);
      assert.ok(
        document.querySelector('main'),
        'The loading screen must transition to the editor',
      );
      assert.ok(
        document.querySelector('#build-url, textarea[aria-label="Build name"]'),
      );
      assert.equal(document.querySelector('.variant-controls'), null);
      if (saved) {
        assert.equal(
          JSON.parse(storage.get('sanctum.current')!).build.name,
          'Saved hook regression',
        );
      } else {
        const input = document.querySelector<HTMLInputElement>('#build-url')!;
        const paste = async (text: string) => {
          const event = new window.Event('paste', {
            bubbles: true,
            cancelable: true,
          });
          Object.assign(event, {
            clipboardData: {
              getData: (type: string) => (type === 'text/plain' ? text : ''),
            },
          });
          await act(async () => {
            input.dispatchEvent(event);
          });
          assert.ok(event.defaultPrevented);
        };
        const requests: unknown[] = [];
        const originalFetch = globalThis.fetch;
        globalThis.fetch = async (path, init) => {
          if (path !== '/api/import') return Response.json(release);
          requests.push({ method: init?.method, body: init?.body });
          return Response.json({ payload: shield });
        };
        try {
          const url = 'https://maxroll.gg/d4/planner/abc123#2';
          await paste(url + ' or https://maxroll.gg/d4/planner/xyz456');
          assert.deepEqual(requests, []);
          assert.equal(input.value, '');
          assert.match(
            document.querySelector('#validation-summary')?.textContent ?? '',
            /one public HTTPS build link/i,
          );
          await paste('Try my Paladin build ' + url + '. Good luck!');
          assert.deepEqual(requests, [
            { method: 'POST', body: JSON.stringify({ url }) },
          ]);
          assert.deepEqual(errors, []);
          assert.equal(document.querySelector('#validation-summary'), null);
          assert.equal(document.querySelector('.quick-filter'), null);
          assert.equal(
            document
              .querySelector('.flow-variants [aria-pressed=true]')
              ?.textContent?.trim(),
            'Midgame',
          );
          assert.equal(
            document.querySelector('.flow-generate')?.textContent?.trim(),
            'Generate filter',
          );
          await act(async () => {
            document
              .querySelector<HTMLButtonElement>(
                '[aria-label="Filter settings"]',
              )!
              .click();
          });
          const quick = document.querySelector('.quick-filter');
          assert.ok(quick);
          assert.equal(
            quick.querySelector('#quick-profile option:checked')?.textContent,
            'Midgame',
          );
          assert.deepEqual(
            [...quick.querySelectorAll('.quick-drop strong')].map((el) =>
              el.textContent?.trim(),
            ),
            ['Strong', 'Possible', 'Visible'],
          );
          const actions = [...quick.querySelectorAll('button:enabled')];
          assert.ok(
            actions.some(
              (b) => b.textContent?.trim() === 'Copy Midgame filter',
            ),
          );
          const edit = actions.find(
            (b) => b.textContent?.trim() === 'Open editor',
          );
          assert.ok(edit);
          await act(async () => {
            edit.dispatchEvent(new window.Event('click', { bubbles: true }));
          });
          assert.ok(
            document.querySelector('textarea[aria-label="Build name"]'),
          );
          assert.equal(document.querySelector('.quick-filter'), null);
        } finally {
          globalThis.fetch = originalFetch;
        }
      }
    } finally {
      await act(async () => root.unmount());
    }
  }
  storage.clear();
  const other = newBuild('Barbarian');
  other.name = 'Other saved build';
  storage.set('sanctum.saved', JSON.stringify([other]));
  const root = createRoot(document.getElementById('root')!);
  const click = async (text: string) => {
    const button = [...document.querySelectorAll('button')].find(
      (b) =>
        !b.closest('.gear-plan:not([open])') &&
        b.textContent?.trim().startsWith(text),
    );
    assert.ok(button, 'Missing button: ' + text);
    await act(async () => {
      button.dispatchEvent(new window.Event('click', { bubbles: true }));
    });
  };
  const html =
    '<script>window.__PRELOADED_STATE__ = ' +
    JSON.stringify(mobalyticsFixture) +
    '</script>';
  const drop = async (read: () => Promise<string>) => {
    const panel = document.querySelector('.import-panel');
    assert.ok(panel);
    const event = new window.Event('drop', { bubbles: true, cancelable: true });
    Object.assign(event, {
      dataTransfer: {
        files: [{ name: 'lightning.html', size: html.length, text: read }],
      },
    });
    await act(async () => {
      panel.dispatchEvent(event);
    });
  };
  try {
    await act(async () => {
      root.render(<Home />);
    });
    const original = JSON.parse(storage.get('sanctum.current')!).build.id;
    assert.ok(document.querySelector('#build-url'));
    assert.ok(
      document
        .querySelector('.library summary')
        ?.textContent?.includes('Offline examples'),
    );
    assert.ok(document.querySelector('.library .examples-list button'));
    let resolve!: (text: string) => void;
    const pending = new Promise<string>((r) => {
      resolve = r;
    });
    await drop(() => pending);
    await click('Build manually');
    const manual = storage.get('sanctum.current');
    assert.equal(document.querySelectorAll('.armor-slots button').length, 5);
    assert.equal(document.querySelectorAll('.jewelry-slots button').length, 3);
    assert.equal(document.querySelectorAll('.weapon-slots button').length, 4);
    assert.ok(document.querySelector('.gear-plan'));
    await click('Ring 2');
    await click('Talisman');
    assert.equal(document.querySelectorAll('.equipment-slot').length, 7);
    await click('Equipment');
    assert.equal(
      document
        .querySelector('.equipment-slot[aria-pressed="true"]')
        ?.textContent?.trim(),
      'Ring 2',
    );
    assert.equal(storage.get('sanctum.current'), manual);
    await act(async () => {
      resolve(html);
      await pending;
    });
    assert.equal(
      JSON.parse(storage.get('sanctum.current')!).build.id,
      original,
      'Closed imports cannot overwrite the editor',
    );
    await click('Import build');
    await drop(() => Promise.resolve(html));
    assert.equal(
      document.querySelector('.import-panel'),
      null,
      'Successful HTML import closes the panel',
    );
    assert.equal(
      JSON.parse(storage.get('sanctum.current')!).build.class,
      'Druid',
    );
    assert.ok(document.body.textContent?.includes('lightning.html'));
    const imported = JSON.parse(storage.get('sanctum.current')!).build;
    assert.equal(imported.stage, 'starter');
    assert.equal(
      document.querySelector('.first-filter'),
      null,
      'Existing saves skip onboarding',
    );
    await click('About');
    await click('Show first filter help');
    assert.ok(document.querySelector('.first-filter'));
    await click('Preview drops');
    assert.ok(
      document.querySelector<HTMLDetailsElement>(
        '.editor-utilities .export-check',
      )?.open,
    );
    await click('Dismiss');
    assert.equal(document.querySelector('.first-filter'), null);
    assert.equal(storage.get('sanctum.firstFilter.v1'), 'done');
    assert.equal(imported.unmatched, 'show');
    assert.equal(document.querySelectorAll('input[name=stage]').length, 6);
    assert.match(
      document.querySelector('.export-check summary')?.textContent || '',
      /Preview exact/,
    );
    assert.ok(document.querySelector('.export-sample'));
    const beforeSetup = storage.get('sanctum.current');
    await click('Set up by hand');
    const setup = () => document.querySelector('.manual-setup');
    assert.ok(setup()?.textContent?.includes('No Hide rules'));
    await click('All rules');
    await click('Mark entered');
    assert.match(setup()?.textContent || '', /1 of \d+ entered/);
    await click('Close setup');
    assert.equal(setup(), null);
    await click('Set up by hand');
    assert.match(setup()?.textContent || '', /1 of \d+ entered/);
    await click('Undo last');
    assert.match(setup()?.textContent || '', /0 of \d+ entered/);
    await click('Close setup');
    assert.equal(storage.get('sanctum.current'), beforeSetup);
    await click('Found an upgrade?');
    const update = document.querySelector('.gear-update');
    assert.ok(update);
    const pick = async (index: number) => {
      const item = document.querySelectorAll('.upgrade-tile:not(:disabled)')[
        index
      ];
      assert.ok(item);
      await act(async () => {
        item.dispatchEvent(new window.Event('click', { bubbles: true }));
      });
      await click('Good for now');
    };
    assert.equal(update.querySelector('.upgrade-drop'), null);
    assert.equal(update.querySelector('.gold'), null);
    await pick(0);
    assert.ok(update.querySelector('.upgrade-drop'));
    assert.ok(update.textContent?.includes('No Hide rules'));
    await pick(1);
    assert.equal(
      update.querySelectorAll('.combined-updates > details').length,
      2,
    );
    assert.equal(storage.get('sanctum.current'), beforeSetup);
    await act(async () => {
      update
        .querySelector('[aria-label="Close upgrades"]')!
        .dispatchEvent(new window.Event('click', { bubbles: true }));
    });
    assert.equal(document.querySelector('.gear-update'), null);
    assert.equal(storage.get('sanctum.current'), beforeSetup);
    await click('Resume upgrades');
    assert.equal(
      document.querySelectorAll('.upgrade-tile[aria-pressed=true]').length,
      2,
    );
    await click('Clear all');
    await click('Close');
    const writes: string[] = [];
    let denied = false;
    let delay: Promise<void> | undefined;
    const clipboard = Object.getOwnPropertyDescriptor(navigator, 'clipboard');
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: {
        writeText: async (code: string) => {
          if (denied) throw Error('Clipboard denied');
          if (delay) await delay;
          writes.push(code);
        },
      },
    });
    try {
      await click('Copy 🔰 Balanced filter');
      const first = validatedCode(compile(imported).filter);
      assert.deepEqual(writes, [first]);
      assert.equal(readCopiedFilter(imported)?.code, first);
      assert.ok(
        document
          .querySelector('.result-tools')
          ?.textContent?.includes('Found an upgrade?'),
      );
      assert.equal(document.querySelector('.result .upgrade-bar'), null);
      await click('Found an upgrade?');
      await pick(0);
      denied = true;
      await click('Apply & copy');
      const updated = JSON.parse(storage.get('sanctum.current')!).build;
      const second = validatedCode(compile(updated).filter);
      assert.notEqual(second, first);
      assert.deepEqual(writes, [first]);
      assert.equal(readCopiedFilter(updated)?.code, first);
      assert.match(
        document.querySelector('.upgrade-bar')?.textContent || '',
        /Changed since copy/,
      );
      denied = false;
      const pending = Promise.withResolvers<void>();
      delay = pending.promise;
      await click('Copy import code');
      denied = true;
      await click('Copy import code');
      assert.equal(readCopiedFilter(updated)?.code, first);
      await act(async () => {
        pending.resolve();
        await pending.promise;
      });
      assert.deepEqual(writes, [first, second]);
      assert.equal(readCopiedFilter(updated)?.code, second);
      assert.match(
        document.querySelector('.upgrade-bar')?.textContent || '',
        /Matches last copy/,
      );
      await click('← Back to build');
    } finally {
      if (clipboard) Object.defineProperty(navigator, 'clipboard', clipboard);
      else Reflect.deleteProperty(navigator, 'clipboard');
    }
    await click('Dim');
    assert.equal(
      JSON.parse(storage.get('sanctum.current')!).build.unmatched,
      'dim',
    );
    const variants = document.querySelector('.variant-controls');
    assert.ok(variants, 'Imported variants appear beside build controls');
    const buttons = [...variants.querySelectorAll('button')];
    assert.equal(buttons.length, 4);
    assert.ok(buttons.some((b) => b.textContent?.includes('Balanced')));
    const previous = JSON.parse(storage.get('sanctum.current')!).build.variants
      .activeId;
    const alternate = buttons.find(
      (b) => b.getAttribute('aria-pressed') === 'false' && !b.disabled,
    )!;
    assert.ok(alternate);
    await act(async () => {
      alternate.dispatchEvent(new window.Event('click', { bubbles: true }));
    });
    const current = JSON.parse(storage.get('sanctum.current')!).build.variants
      .activeId;
    assert.notEqual(current, previous);
    assert.equal(
      JSON.parse(storage.get('sanctum.current')!).build.stage,
      'starter',
    );
    assert.equal(
      JSON.parse(storage.get('sanctum.current')!).build.unmatched,
      'dim',
    );
    assert.equal(
      document.querySelectorAll('.variant-controls [aria-pressed="true"]')
        .length,
      1,
    );
    await click('Saved builds');
    await click('Load build');
    assert.equal(
      JSON.parse(storage.get('sanctum.current')!).build.id,
      other.id,
    );
    assert.ok(
      !document.body.textContent?.includes('lightning.html'),
      'A different build must not retain the previous file label',
    );
    assert.equal(document.querySelector('.import-details'), null);
    await click('Import build');
    let finish!: (text: string) => void;
    const superseded = new Promise<string>((r) => {
      finish = r;
    });
    await drop(() => superseded);
    await click('Saved builds');
    await click('Load build');
    await act(async () => {
      finish(html);
      await superseded;
    });
    assert.equal(
      JSON.parse(storage.get('sanctum.current')!).build.id,
      other.id,
      'A pending import cannot replace the saved build just loaded',
    );
  } finally {
    await act(async () => root.unmount());
  }
});

void test('Loot themes update live label samples and restore colors without changing build behavior', async () => {
  let current = newBuild('Druid');
  const initial = JSON.stringify({ ...current, colors: undefined });
  function Harness() {
    const [build, setBuild] = useState(current);
    return (
      <DropColors
        build={build}
        onChange={(next) => {
          current = next;
          setBuild(next);
        }}
      />
    );
  }
  const root = createRoot(document.getElementById('root')!);
  try {
    await act(async () => {
      root.render(<Harness />);
    });
    assert.equal(document.querySelectorAll('input[type="color"]').length, 10);
    assert.equal(document.querySelectorAll('.loot-label-sample').length, 10);
    assert.ok(!document.body.textContent?.includes('Sanctuary'));
    const select = document.querySelector(
      'select[aria-label="Loot color theme"]',
    )!;
    async function choose(value: string) {
      Object.defineProperty(select, 'value', { value, configurable: true });
      await act(async () => {
        select.dispatchEvent(new window.Event('change', { bubbles: true }));
      });
    }
    await choose('contrast');
    assert.equal(selectedTheme(current.colors), 'contrast');
    assert.equal(
      document
        .querySelector('input[aria-label="Mythic Uniques color"]')
        ?.closest('.loot-color-card')
        ?.querySelector('.loot-label-sample')
        ?.getAttribute('style'),
      'color:#e7a6ff',
    );
    assert.equal(JSON.stringify({ ...current, colors: undefined }), initial);
    const swatch = document.querySelector(
      'input[aria-label="Mythic Uniques color"]',
    )!;
    await act(async () => {
      (swatch as HTMLInputElement).value = '#78aaff';
      swatch.dispatchEvent(new window.Event('input', { bubbles: true }));
    });
    assert.equal(selectedTheme(current.colors), 'custom');
    assert.equal(
      document
        .querySelector('input[aria-label="Mythic Uniques color"]')
        ?.closest('.loot-color-card')
        ?.querySelector('.loot-label-sample')
        ?.getAttribute('style'),
      'color:#78aaff',
    );
    assert.equal(JSON.stringify({ ...current, colors: undefined }), initial);
    await choose('distinct');
    assert.equal(selectedTheme(current.colors), 'distinct');
    assert.equal(
      document
        .querySelector('input[aria-label="Mythic Uniques color"]')
        ?.closest('.loot-color-card')
        ?.querySelector('.loot-label-sample')
        ?.getAttribute('style'),
      'color:#cc79a7',
    );
    await choose('game');
    assert.equal(current.colors, undefined);
    assert.equal(JSON.stringify({ ...current, colors: undefined }), initial);
    assert.equal(selectedTheme({ mythic: '#123456' }), 'custom');
    const progression = document.querySelector(
      'input[aria-label="2-affix highlight color"]',
    )!;
    await act(async () => {
      (progression as HTMLInputElement).value = '#abcdef';
      progression.dispatchEvent(new window.Event('input', { bubbles: true }));
    });
    assert.equal(current.highlighting?.colors?.[2], '#abcdef');
    assert.equal(
      progression
        .closest('.loot-color-card')
        ?.querySelector('.loot-label-sample')
        ?.getAttribute('style'),
      'color:#abcdef',
    );
    assert.equal(
      JSON.stringify({
        ...current,
        colors: undefined,
        highlighting: undefined,
      }),
      initial,
    );
    const restore = [...document.querySelectorAll('button')].find(
      (b) => b.textContent === 'Restore progression defaults',
    )!;
    await act(async () => restore.click());
    assert.equal(current.highlighting, undefined);
  } finally {
    await act(async () => root.unmount());
  }
});

void test('Automatic loot behavior describes actual show/highlight policy and protects Mythic Seals', async () => {
  const root = createRoot(document.getElementById('root')!);
  const b = newBuild('Necromancer');
  const slot = b.equipment[0];
  try {
    for (const [action, label] of [
      [2, 'Highlight upgrades'],
      [0, 'Show normally'],
    ] as const) {
      slot.action = action;
      await act(async () =>
        root.render(
          <TargetBehavior build={b} slot={slot} onChange={() => {}} />,
        ),
      );
      assert.equal(
        document.querySelector('option[value="preset"]')?.textContent,
        label + ' (preset)',
      );
      assert.ok(
        !document.body.textContent?.includes('Use Best-in-Slot preset'),
      );
    }
    slot.behavior = 'only';
    slot.baseSelected = true;
    b.equipment[1] = {
      ...structuredClone(slot),
      slot: b.equipment[1].slot,
      behavior: 'highlight',
    };
    await act(async () =>
      root.render(<TargetBehavior build={b} slot={slot} onChange={() => {}} />),
    );
    assert.equal(document.querySelectorAll('option[value="only"]').length, 0);
    assert.match(document.body.textContent!, /Keep matches only is paused/);
    assert.match(document.body.textContent!, /Other drops stay visible/);
    const seal = {
      ...slot,
      slot: 'Seal',
      rarity: 32,
      behavior: 'highlight' as const,
    };
    await act(async () =>
      root.render(<TargetBehavior build={b} slot={seal} onChange={() => {}} />),
    );
    assert.ok(document.body.textContent?.includes('Always visible'));
    assert.equal(document.querySelector('select'), null);
  } finally {
    await act(async () => root.unmount());
  }
});

void test('Behavior badges provide text outcomes alongside color and icons', async () => {
  const root = createRoot(document.getElementById('root')!);
  try {
    for (const [visibility, text] of [
      [0, 'Visible as usual'],
      [2, 'Highlighted loot label'],
      [3, 'Hidden from view'],
    ] as const) {
      await act(async () => {
        root.render(
          <BehaviorBadge
            label="Build match"
            rule={{
              name: 'test',
              enabled: true,
              visibility,
              color: 0xff123456,
              conditions: [],
            }}
          />,
        );
      });
      assert.ok(document.body.textContent?.includes(text));
      assert.equal(
        document.querySelectorAll('.loot-behavior-swatch').length,
        visibility === 2 ? 1 : 0,
      );
    }
  } finally {
    await act(async () => root.unmount());
  }
});

void test('browser companion binds guide identity, ignores stale transfers and honors cancellation', async () => {
  const { window } = parseHTML('<html><body></body></html>');
  Object.assign(globalThis, { window, document: window.document });
  assert.equal(companionReady(), false);
  document.addEventListener('loot-guide-probe', () =>
    document.dispatchEvent(new window.Event('loot-guide-ready')),
  );
  assert.equal(companionReady(), true);
  let token = '';
  document.addEventListener('loot-guide-request', (e) => {
    token = (e as CustomEvent).detail.id;
  });
  const respond = (id: string, slug: string) =>
    document.dispatchEvent(
      new window.CustomEvent('loot-guide-result', {
        detail: { id, payload: { guideSlug: slug } },
      }),
    );
  const controller = new AbortController();
  const request = () =>
    readGuide(
      'https://mobalytics.gg/diablo-4/builds/example',
      'example',
      controller.signal,
    );
  const first = request();
  const stale = token;
  respond(token, 'wrong');
  await assert.rejects(first, /Wrong guide/);
  const second = request();
  assert.notEqual(token, stale);
  respond(stale, 'wrong');
  respond(token, 'example');
  assert.deepEqual(await second, { guideSlug: 'example' });
  const cancelled = request();
  controller.abort();
  respond(token, 'example');
  await assert.rejects(cancelled, /stopped/);
});

void test('reviewing an obsolete guide field preserves the original and requires a valid choice', () => {
  const b = newBuild('Spiritborn');
  const slot = b.equipment.find((x) => x.slot === 'Amulet')!;
  slot.enabled = true;
  slot.baseSelected = true;
  slot.unresolved = ['ranks-oppressive'];
  slot.affixes = [{ id: 1829592, greater: false }];
  const reviewed = resolveImported(b, 'ranks-oppressive');
  const amulet = reviewed.equipment.find((x) => x.slot === 'Amulet')!;
  assert.deepEqual(amulet.affixes, slot.affixes);
  assert.deepEqual(amulet.unresolved, []);
  assert.ok(amulet.notes?.includes('Ranks to Oppressive (note only)'));
  assert.throws(() => resolveImported(b, 'ranks-oppressive', -1), /compatible/);
  const replaced = resolveImported(b, 'ranks-oppressive', 1829560);
  assert.deepEqual(
    replaced.equipment
      .find((x) => x.slot === 'Amulet')
      ?.affixes.map((x) => x.id),
    [1829592, 1829560],
  );
  assert.deepEqual(slot.unresolved, ['ranks-oppressive']);
});

function unmatchedAmulet() {
  const b = newBuild('Spiritborn');
  const slot = b.equipment.find((x) => x.slot === 'Amulet')!;
  slot.enabled = true;
  slot.baseSelected = true;
  slot.unresolved = ['ranks-oppressive'];
  slot.affixes = [{ id: 1829592, greater: false }];
  return applyStage(b, 'gaps');
}

void test('matching a guide stat respects a pinned item stage', () => {
  const b = setSlotStage(unmatchedAmulet(), 'Amulet', 'starter');
  const resolved = resolveImported(b, 'ranks-oppressive', 1829560);
  const slot = resolved.equipment.find((s) => s.slot === 'Amulet')!;
  assert.equal(slot.minimum, 1);
  assert.equal(slot.affixes.length, 2);
  assert.equal(slot.stageOverride, 'starter');
  assert.deepEqual(compile(resolved).errors, []);
});

void test('previewing an imported stat leaves the full export blocked until a choice is confirmed', async () => {
  const { window } = parseHTML(
    '<html><body><div id="review"></div></body></html>',
  );
  Object.assign(globalThis, {
    window,
    document: window.document,
    IS_REACT_ACT_ENVIRONMENT: true,
  });
  const b = unmatchedAmulet();
  const applied: (typeof b)[] = [];
  const root = createRoot(document.getElementById('review')!);
  try {
    await act(async () =>
      root.render(
        <VariantReview build={b} onChange={(next) => applied.push(next)} />,
      ),
    );
    const select = document.querySelector('select')!;
    Object.defineProperty(select, 'value', {
      value: '1829560',
      configurable: true,
    });
    await act(async () =>
      select.dispatchEvent(new window.Event('change', { bubbles: true })),
    );
    assert.equal(applied.length, 0);
    assert.match(compile(b).errors.join(' '), /unresolved/);
    const text = document.body.textContent!;
    assert.match(text, /ranks-oppressive/);
    assert.match(text, /Amulet/);
    assert.match(text, /1 to 2 matching stats/);
    assert.match(text, /Simulated/);
    assert.match(text, /Highlighted/);
    assert.match(text, /Visible/);
    const button = [...document.querySelectorAll('button')].find(
      (b) => b.textContent === 'Use on drops',
    );
    assert.ok(button);
    await act(async () => button.click());
    assert.equal(applied.length, 1);
    assert.doesNotMatch(document.body.textContent!, /Simulated drop/);
    assert.deepEqual(compile(applied[0]).errors, []);
    assert.equal(
      applied[0].equipment.find((s) => s.slot === 'Amulet')!.minimum,
      2,
    );
  } finally {
    await act(async () => root.unmount());
  }
});

void test('A restored legacy filter copies visible loot and keeps the saved Hide preferences', async () => {
  const { storage } = homeFixture();
  const build = preset(
    importWithVariants(shield, 'https://maxroll.gg/d4/planner/test').build,
    'Endgame',
  );
  const slot = build.equipment.find((s) => s.enabled && s.affixes.length)!;
  slot.behavior = 'only';
  build.unmatched = 'show';
  storage.set('sanctum.current', JSON.stringify({ build, baseline: build }));
  const clipboard = Object.getOwnPropertyDescriptor(navigator, 'clipboard');
  const writes: string[] = [];
  Object.defineProperty(navigator, 'clipboard', {
    configurable: true,
    value: {
      writeText: async (code: string) => {
        writes.push(code);
      },
    },
  });
  const root = createRoot(document.getElementById('root')!);
  try {
    await act(async () => root.render(<Home />));
    assert.ok(document.body.textContent?.includes('Hide is paused'));
    assert.equal(
      document.querySelectorAll(
        'option[value="hide"], option[value="only"], [aria-label^="Hide Common"]',
      ).length,
      0,
    );
    const copy = document.querySelector<HTMLButtonElement>(
      '.action-strip .primary',
    )!;
    await act(async () => copy.click());
    assert.equal(writes.length, 1);
    assert.ok(!decode(writes[0]).rules.some((r) => r.visibility === 3));
    const saved: Build = JSON.parse(storage.get('sanctum.current')!).build;
    assert.equal(
      saved.equipment.find((s) => s.slot === slot.slot)?.behavior,
      'only',
    );
    assert.equal(saved.categories?.Charm, 'hide');
    assert.equal(saved.hideLowRarity, true);
  } finally {
    await act(async () => root.unmount());
    if (clipboard) Object.defineProperty(navigator, 'clipboard', clipboard);
    else Reflect.deleteProperty(navigator, 'clipboard');
  }
});

void test('Changing profiles keeps Hide dormant and shows the effective visibility', async () => {
  const { window, storage } = homeFixture();
  const initial = applyStage(
    importWithVariants(shield, 'https://maxroll.gg/d4/planner/test#1').build,
    'starter',
    'hide',
  );
  const original = validatedCode(compile(initial).filter);
  storage.set(
    'sanctum.current',
    JSON.stringify({ build: initial, baseline: initial }),
  );
  const root = createRoot(document.getElementById('root')!);
  const current = () => JSON.parse(storage.get('sanctum.current')!).build;
  const select = async (name: string) => {
    const button = [
      ...document.querySelectorAll('.variant-controls button'),
    ].find((b) => b.textContent?.trim().startsWith(name));
    assert.ok(button, 'Missing profile ' + name);
    await act(async () => {
      button.dispatchEvent(new window.Event('click', { bubbles: true }));
    });
  };
  try {
    await act(async () => root.render(<Home />));
    assert.equal(current().unmatched, 'hide');
    await select('Endgame');
    assert.equal(current().variant, 'Endgame');
    assert.equal(
      current().unmatched,
      'show',
      'New profiles must start with Show when leaving Hide',
    );
    assert.ok(!compile(current()).filter.rules.some((r) => r.visibility === 3));
    await select('Starter');
    assert.equal(current().unmatched, 'hide');
    assert.ok(document.body.textContent?.includes('Hide is paused'));
    assert.equal(
      document.querySelector('.misses [aria-pressed="true"]')?.textContent,
      'Show',
    );
    assert.equal(document.querySelectorAll('.misses button').length, 2);
    assert.equal(validatedCode(compile(current()).filter), original);
    assert.ok(!decode(original).rules.some((r) => r.visibility === 3));
  } finally {
    await act(async () => root.unmount());
  }
});
import './workspace.test';
