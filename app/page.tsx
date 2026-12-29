'use client';
import { useEffect, useRef, useState, type SyntheticEvent } from 'react';
import {
  ArrowLeftRight,
  ChevronLeft,
  Ellipsis,
  Anvil,
  UserRound,
  Check,
} from 'lucide-react';
import Classic from './classic';
import { Board } from '@/components/workspace/board';
import {
  loadPlan,
  exportPlan,
  storageKey,
  type Library,
  type Plan,
  type Character,
} from '@/components/workspace/model';
import { switchVariant } from '@/importers/variants';

type Screen = 'home' | 'new' | 'builds' | 'gear';
function Generate({ plan }: { plan: Plan }) {
  const [message, set] = useState('');
  const [fallback, show] = useState('');
  const timer = useRef<number>(0);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  async function copy() {
    set('Generating…');
    show('');
    let code;
    try {
      code = exportPlan(plan);
    } catch (e) {
      set((e as Error).message);
      return;
    }
    try {
      await navigator.clipboard.writeText(code);
      set('Copied');
      timer.current = window.setTimeout(() => set(''), 2600);
    } catch {
      show(code);
      set('Clipboard blocked. Copy manually.');
    }
  }
  const success = message === 'Copied',
    busy = message === 'Generating…';
  return (
    <>
      <div className="dock">
        <button
          aria-live="polite"
          className={'go make ' + (success ? 'success' : '')}
          disabled={busy || success}
          onClick={copy}
        >
          {success ? (
            <>
              <Check size={18} /> Copied
            </>
          ) : busy ? (
            message
          ) : (
            'Generate filter'
          )}
        </button>
      </div>
      {message && !success && !busy && (
        <div role="alert" className="problem">
          {message}
          {fallback && (
            <textarea
              readOnly
              aria-label="Filter code"
              onFocus={(e) => e.target.select()}
              value={fallback}
            />
          )}
        </div>
      )}
    </>
  );
}

export default function Page() {
  const [screen, go] = useState<Screen>('home');
  const [library, setLibrary] = useState<Library | null>(null);
  const [classic, legacy] = useState(false);
  const [error, report] = useState('');
  const [adding, add] = useState(false);
  const [busy, wait] = useState(false);
  const [menu, options] = useState('');
  const [dialog, ask] = useState<{
    action: 'Delete' | 'Rename';
    item: Character | Plan;
  } | null>(null);
  const request = useRef<AbortController | null>(null);
  const raw = useRef<string | null>(null);
  useEffect(() => {
    queueMicrotask(() => {
      if (new URLSearchParams(location.search).has('editor')) {
        legacy(true);
        return;
      }
      try {
        raw.current = localStorage.getItem(storageKey);
        const saved: Library = JSON.parse(raw.current || '{"characters":[]}');
        if (
          !Array.isArray(saved.characters) ||
          saved.characters.some(
            (c) =>
              !Array.isArray(c.plans) ||
              c.plans.some((p) => !p.gear || !Array.isArray(p.build.equipment)),
          )
        )
          throw Error();
        setLibrary(saved);
        if (saved.characters.length)
          go(saved.characters[0].plans.length ? 'gear' : 'builds');
      } catch {
        report('Could not open saved gear. Your data was left untouched.');
      }
    });
    function dismiss(ev: KeyboardEvent) {
      if (ev.key === 'Escape') {
        options('');
        ask(null);
        add(false);
      }
    }
    function click(ev: MouseEvent) {
      if (ev.target instanceof Element && !ev.target.closest('.more'))
        options('');
    }
    document.addEventListener('keydown', dismiss);
    document.addEventListener('click', click);
    return () => {
      request.current?.abort();
      document.removeEventListener('keydown', dismiss);
      document.removeEventListener('click', click);
    };
  }, []);
  if (classic) return <Classic />;
  if (!library)
    return error ? (
      <div role="alert">
        {error}{' '}
        <button className="link" onClick={() => location.assign('?editor')}>
          Open editor
        </button>
      </div>
    ) : null;
  const { characters } = library;
  const character = characters[0],
    plan = character?.plans[0];
  function move(next: Screen) {
    request.current?.abort();
    wait(false);
    report('');
    options('');
    add(false);
    ask(null);
    go(next);
  }
  function save(list: Character[], next?: Screen) {
    try {
      if (localStorage.getItem(storageKey) !== raw.current) {
        report('Saved gear changed in another tab. Reload before editing.');
        return;
      }
      const data = { characters: list },
        text = JSON.stringify(data);
      localStorage.setItem(storageKey, text);
      raw.current = text;
      setLibrary(data);
      report('');
      if (next) move(next);
    } catch {
      report('Could not save. Check browser storage and try again.');
    }
  }
  function plans(list: Plan[], next?: Screen) {
    save([{ ...character, plans: list }, ...characters.slice(1)], next);
  }
  function update(p: Plan) {
    plans([p, ...character.plans.slice(1)]);
  }
  async function submit(ev: SyntheticEvent<HTMLFormElement>) {
    ev.preventDefault();
    const fields = ev.currentTarget.elements;
    const name =
      (fields.namedItem('name') as HTMLInputElement | null)?.value.trim() || '';
    if (
      screen === 'new' &&
      (!name ||
        characters.some((c) => c.name.toLowerCase() === name.toLowerCase()))
    ) {
      report('Choose a different character name.');
      return;
    }
    const controller = new AbortController();
    request.current = controller;
    wait(true);
    report('');
    try {
      const imported = await loadPlan(
        (fields.namedItem('url') as HTMLInputElement).value,
        controller.signal,
      );
      if (controller.signal.aborted) return;
      if (screen === 'new')
        save(
          [{ id: crypto.randomUUID(), name, plans: [imported] }, ...characters],
          'gear',
        );
      else {
        if (plan && plan.build.class !== imported.build.class)
          throw Error(
            'Choose a ' +
              plan.build.class +
              ' build for ' +
              character.name +
              '.',
          );
        plans([imported, ...character.plans], 'gear');
      }
    } catch (e) {
      if (!controller.signal.aborted) report((e as Error).message);
    } finally {
      if (!controller.signal.aborted) wait(false);
    }
  }
  const home = screen === 'home';
  function row(item: Character | Plan) {
    const person = 'plans' in item;
    const current = person ? item.plans[0] : item;
    const active = person ? character === item : plan === item;
    return (
      <div className="buildrow" key={item.id}>
        <button
          className="savedRow"
          onClick={() =>
            person
              ? save(
                  [item, ...characters.filter((x) => x !== item)],
                  current ? 'gear' : 'builds',
                )
              : plans(
                  [item, ...character.plans.filter((x) => x !== item)],
                  'gear',
                )
          }
        >
          {current?.build.class === 'Necromancer' ? (
            // oxlint-disable-next-line next/no-img-element -- Local portable asset
            <img src="/gear/necro-class.webp" alt="" />
          ) : (
            <UserRound />
          )}
          <span>
            {item.name}
            <small>
              {person && current?.name}
              {person && <br />}
              {current?.build.variant || current?.build.class}
            </small>
          </span>
          <strong>{active ? 'Active' : ''}</strong>
        </button>
        <button
          className="more"
          aria-label={'Options for ' + item.name}
          aria-expanded={menu === item.id}
          onClick={() => options(menu === item.id ? '' : item.id)}
        >
          <Ellipsis />
        </button>
        {menu === item.id && (
          <div className="popoverDelete">
            {(['Rename', 'Delete'] as const).map((action) => (
              <button
                key={action}
                className={action === 'Delete' ? 'danger' : ''}
                onClick={() => {
                  ask({ item, action });
                  options('');
                  report('');
                }}
              >
                {action}
              </button>
            ))}
          </div>
        )}
      </div>
    );
  }
  function confirm(ev: SyntheticEvent<HTMLFormElement>) {
    ev.preventDefault();
    if (!dialog) return;
    const { item, action } = dialog;
    const name =
      (
        ev.currentTarget.elements.namedItem('name') as HTMLInputElement | null
      )?.value.trim() || '';

    const list = 'plans' in item ? characters : character.plans;
    if (
      action === 'Rename' &&
      (!name ||
        list.some(
          (x) =>
            x.id !== item.id && x.name.toLowerCase() === name.toLowerCase(),
        ))
    ) {
      report('Choose a different name.');
      return;
    }
    function change<T extends Character | Plan>(items: T[]) {
      return action === 'Delete'
        ? items.filter((x) => x.id !== item.id)
        : items.map((x) => (x.id === item.id ? { ...x, name } : x));
    }
    if ('plans' in item) save(change(characters), 'home');
    else plans(change(character.plans), 'builds');
  }
  const back = () =>
    move(
      dialog || adding ? screen : screen === 'builds' && plan ? 'gear' : 'home',
    );
  const form = (
    <form onSubmit={submit}>
      {screen === 'new' && (
        <input
          name="name"
          required
          maxLength={18}
          placeholder="Character name"
          aria-label="Character name"
        />
      )}
      <input
        name="url"
        required
        placeholder="Paste build link"
        aria-label="Build link"
      />
      <button disabled={busy} className="primary">
        {busy ? 'Importing…' : 'Import build'}
      </button>
    </form>
  );
  return (
    <main id="armyforge">
      <div className="homebar">
        {(!home || dialog) && (
          <button className="navback" onClick={back}>
            <ChevronLeft size={17} />
            Back
          </button>
        )}
        <button className="brand" onClick={() => move('home')}>
          <Anvil size={22} />
          Loot Forge
        </button>
      </div>
      {error && (
        <div className="problem" role="alert">
          {error}
        </div>
      )}
      {screen === 'gear' && plan ? (
        <div className="editor">
          <div className="top">
            <div>
              <h2>{character.name}</h2>
              <small>{plan.name}</small>
            </div>
            <div className="tabs">
              <select
                aria-label="Variant"
                value={plan.build.variants?.activeId || ''}
                disabled={!plan.build.variants}
                onChange={(e) => {
                  try {
                    update({
                      ...plan,
                      build: switchVariant(plan.build, e.target.value),
                    });
                  } catch (err) {
                    report((err as Error).message);
                  }
                }}
              >
                {plan.build.variants ? (
                  plan.build.variants.entries.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.name}
                    </option>
                  ))
                ) : (
                  <option value="">{plan.build.variant || 'Default'}</option>
                )}
              </select>
            </div>
            <button className="switcher" onClick={() => move('builds')}>
              <ArrowLeftRight size={18} />
              Switch build
            </button>
          </div>
          <Board
            key={plan.id + plan.build.variants?.activeId}
            plan={plan}
            save={update}
          />
          <Generate
            key={
              plan.id +
              plan.build.variants?.activeId +
              JSON.stringify(plan.gear)
            }
            plan={plan}
          />
        </div>
      ) : (
        <div className="intro">
          {dialog ? (
            <form onSubmit={confirm}>
              <h2>
                {dialog.action} {dialog.item.name}
                {dialog.action === 'Delete' ? '?' : ''}
              </h2>
              {dialog.action === 'Rename' ? (
                <input
                  aria-label="Name"
                  name="name"
                  required
                  maxLength={'plans' in dialog.item ? 18 : 90}
                  defaultValue={dialog.item.name}
                />
              ) : (
                <small>
                  {'plans' in dialog.item
                    ? 'All builds and gear for this character will be deleted.'
                    : 'This build and its gear will be deleted.'}
                </small>
              )}
              <button
                className={dialog.action === 'Delete' ? 'removeNow' : 'primary'}
              >
                {dialog.action === 'Delete' ? 'Delete' : 'Save'}
              </button>
              <button type="button" className="link" onClick={back}>
                Cancel
              </button>
            </form>
          ) : home ? (
            <>
              {characters.length ? (
                <small className="eyebrow">Characters</small>
              ) : (
                <h2>Welcome to Loot Forge</h2>
              )}
              {characters.map(row)}
              <button className="newchar" onClick={() => move('new')}>
                New character
              </button>
              <button
                className="link"
                onClick={() => location.assign('?editor')}
              >
                Classic editor
              </button>
            </>
          ) : screen === 'new' ? (
            <>
              <h2>New character</h2>
              {form}
            </>
          ) : (
            <>
              <h2>{character.name}</h2>
              {character.plans.map(row)}
              <button
                className="addBuild"
                aria-expanded={adding}
                onClick={() => {
                  if (adding) back();
                  else add(true);
                }}
              >
                {adding ? 'Cancel' : 'Add build'}
              </button>
              {adding && form}
            </>
          )}
        </div>
      )}
    </main>
  );
}
