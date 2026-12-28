'use client';
import { guideSlug } from '@/importers/guide-link';
import { companionReady, readGuide } from '@/importers/browser-guide';
import { BuildCheck } from '@/components/forge/build-check';
import { ReleaseLabel } from '@/components/forge/release-label';
import { BehaviorBadge } from '@/components/forge/behavior-badge';
import { importWithVariants, switchVariant } from '@/importers/variants';
import { DropColors } from '@/components/forge/colors';
import { reviewBehavior } from '@/filter/review';
import { DropPreview } from '@/components/forge/drop-preview';
import { archivedGuide, examples } from '@/data/examples';
import { manualRules } from '@/filter/manual';
import { explain } from '@/filter/explain';
import { Armory } from '@/components/forge/equipment';
import { LootPolicy } from '@/components/forge/loot-policy';
import { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import {
  Shield,
  ArrowUpRight,
  Undo2,
  Redo2,
  Save,
  Copy,
  Download,
  Trash2,
  Check,
  Link2,
  BookOpen,
} from 'lucide-react';
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
} from '@/components/ui/select';
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogCancel,
  AlertDialogAction,
} from '@/components/ui/alert-dialog';
import { Toaster, toast } from 'sonner';
import {
  stages,
  applyStage,
  affixes,
  uniques,
  classes,
  newBuild,
  slotsFor,
  version,
  hasTarget,
} from '@/data/index';
import { targetSample } from '@/filter/sample';
import { previewDrop } from '@/filter/preview';
import { partialHighlights } from '@/filter/partial';
import { compile } from '@/filter/compiler';
import { validatedCode } from '@/filter/codec';
import { parseConfig, download, saveCurrent } from '@/storage/index';
import { Insignia } from '@/components/forge/insignia';
import { provider } from '@/importers/shared';
import type { Build, Rule } from '@/types/index';
async function copyCode(code: string) {
  try {
    await navigator.clipboard.writeText(code);
    toast.success('Filter copied', { id: 'copy', duration: 1450 });
  } catch {
    toast.error('Clipboard unavailable. Select and copy the code manually.');
  }
}
function Choice({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string;
  options: { value: string; label: string }[];
  onChange: (v: string) => void;
}) {
  return (
    <Select value={value} onValueChange={(v) => v !== null && onChange(v)}>
      <SelectTrigger aria-label={label} className="choice">
        <SelectValue>
          {options.find((o) => o.value === value)?.label ||
            value ||
            'Choose class'}
        </SelectValue>
      </SelectTrigger>
      <SelectContent className="popup">
        {options.map((o) => (
          <SelectItem key={o.value} value={o.value}>
            {o.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
function BuildTitle({
  value,
  onChange,
  label = 'Build name',
}: {
  value: string;
  onChange: (value: string) => void;
  label?: string;
}) {
  const ref = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const fit = () => {
      el.style.height = 'auto';
      el.style.height = el.scrollHeight + 'px';
    };
    fit();
    let width = el.clientWidth;
    let frame = 0;
    const observer = new ResizeObserver(() => {
      if (el.clientWidth !== width) {
        width = el.clientWidth;
        // Defer layout writes until after ResizeObserver delivery completes.
        cancelAnimationFrame(frame);
        frame = requestAnimationFrame(fit);
      }
    });
    observer.observe(el);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
    };
  }, [value]);
  return (
    <textarea
      ref={ref}
      rows={1}
      className={'build-name ' + (value.length > 65 ? 'long-name' : '')}
      aria-label={label}
      value={value}
      maxLength={200}
      onChange={(e) => onChange(e.target.value.replace(/\n/g, ' '))}
    />
  );
}
const options = (xs: string[]) => xs.map((x) => ({ value: x, label: x }));
export default function Home() {
  const [build, setBuild] = useState<Build | null>(null),
    [baseline, setBaseline] = useState<Build | null>(null),
    [past, setPast] = useState<Build[]>([]),
    [future, setFuture] = useState<Build[]>([]),
    [saved, setSaved] = useState<Build[]>([]),
    [view, setView] = useState('editor'),
    [mode, setMode] = useState('manual'),
    [url, setUrl] = useState(''),
    [busy, setBusy] = useState(false),
    [dragging, setDragging] = useState(false),
    [error, setError] = useState(''),
    [confirm, setConfirm] = useState<{
      title: string;
      body: string;
      action: () => void;
    } | null>(null),
    [result, setResult] = useState<{
      code: string;
      rules: Rule[];
      partial?: NonNullable<ReturnType<typeof partialHighlights>>;
    } | null>(null),
    [saving, setSaving] = useState('Saved on this device'),
    [storageConflict, setStorageConflict] = useState(false);
  const importRequest = useRef(0);
  const companionAbort = useRef<AbortController | null>(null);
  const [connected, setConnected] = useState(false);
  useEffect(() => {
    const check = () => setConnected(companionReady());
    check();
    window.addEventListener('focus', check);
    return () => window.removeEventListener('focus', check);
  }, []);
  const slug = guideSlug(url);
  const mainRef = useRef<HTMLElement>(null);
  const previousView = useRef(view);
  useEffect(() => {
    if (previousView.current === view) return;
    previousView.current = view;
    mainRef.current?.focus({ preventScroll: true });
    mainRef.current?.scrollIntoView?.({ block: 'start' });
  }, [view]);
  useEffect(
    () => () => {
      importRequest.current++;
      companionAbort.current?.abort();
    },
    [],
  );
  const [loadedFile, setLoadedFile] = useState('');
  useEffect(() => {
    let active = true;
    queueMicrotask(() => {
      if (!active) return;
      try {
        const c = localStorage.getItem('sanctum.current');
        if (c) {
          const parsed = JSON.parse(c);
          const restored = parseConfig(JSON.stringify(parsed.build));
          setBuild(restored);
          if (!restored.source && !restored.equipment.some(hasTarget))
            setMode('import');
          setBaseline(parseConfig(JSON.stringify(parsed.baseline)));
          setUrl(parsed.build.source || '');
        } else {
          const b = applyStage(newBuild(), 'starter');
          setMode('import');
          setBuild(b);
          setBaseline(b);
        }
      } catch {
        try {
          localStorage.setItem(
            'sanctum.recovery.current',
            localStorage.getItem('sanctum.current') || '',
          );
        } catch {}
        const b = applyStage(newBuild(), 'starter');
        setMode('import');
        setBuild(b);
        setBaseline(b);
        toast.error(
          'Current build could not be read. A recovery copy is available in Saved builds.',
        );
      }
      try {
        const raw = localStorage.getItem('sanctum.saved') || '[]';
        const candidates = JSON.parse(raw);
        if (!Array.isArray(candidates)) throw Error('Invalid saved collection');
        const good: Build[] = [];
        let rejected = 0;
        for (const value of candidates) {
          try {
            good.push(parseConfig(JSON.stringify(value)));
          } catch {
            rejected++;
          }
        }
        setSaved(good);
        if (rejected) {
          localStorage.setItem('sanctum.recovery.saved', raw);
          toast.error(
            rejected +
              ' unreadable saved builds retained in recovery. Other builds are available.',
          );
        }
      } catch {
        try {
          localStorage.setItem(
            'sanctum.recovery.saved',
            localStorage.getItem('sanctum.saved') || '',
          );
        } catch {}
        toast.error(
          'Saved collection could not be read. Your current build is preserved.',
        );
      }
    });
    return () => {
      active = false;
    };
  }, []);
  useEffect(() => {
    if (!build || !baseline || storageConflict) return;
    queueMicrotask(() => {
      try {
        saveCurrent(build, baseline);
        setSaving('Saved on this device');
      } catch {
        setSaving('Autosave unavailable');
        toast.error(
          'Browser storage is full or unavailable. Export your build configuration.',
        );
      }
    });
  }, [build, baseline, storageConflict]);
  useEffect(() => {
    const fn = (e: StorageEvent) => {
      if (e.key === 'sanctum.current') setStorageConflict(true);
    };
    window.addEventListener('storage', fn);
    return () => window.removeEventListener('storage', fn);
  }, []);
  const edit = (next: Build) => {
    if (!build) return;
    setPast((p) => [...p.slice(-79), build]);
    setFuture([]);
    setBuild(next);
    setResult(null);
    setError('');
  };
  const undo = useCallback(() => {
    if (!build || !past.length) return;
    setFuture((f) => [build, ...f]);
    setBuild(past.at(-1)!);
    setPast((p) => p.slice(0, -1));
    setResult(null);
  }, [build, past]);
  const redo = useCallback(() => {
    if (!build || !future.length) return;
    setPast((p) => [...p, build]);
    setBuild(future[0]);
    setFuture((f) => f.slice(1));
    setResult(null);
  }, [build, future]);
  useEffect(() => {
    const fn = (e: KeyboardEvent) => {
      if (
        (e.ctrlKey || e.metaKey) &&
        view === 'editor' &&
        mode !== 'import' &&
        !confirm &&
        e.key.toLowerCase() === 'z' &&
        !(e.target instanceof HTMLInputElement) &&
        !(e.target instanceof HTMLTextAreaElement)
      ) {
        e.preventDefault();
        if (e.shiftKey) redo();
        else undo();
      }
    };
    window.addEventListener('keydown', fn);
    return () => window.removeEventListener('keydown', fn);
  }, [undo, redo, view, confirm, mode]);
  const behavior = useMemo(
    () => (build ? reviewBehavior(build) : null),
    [build],
  );
  const compiled = useMemo(() => (build ? compile(build) : null), [build]);
  const partial = useMemo(
    () => (build && compiled?.errors.length ? partialHighlights(build) : null),
    [build, compiled],
  );
  const reviewIssue = (message: string) => {
    const slot = build?.equipment.find((s) => message.startsWith(s.slot + ':'));
    if (slot)
      window.dispatchEvent(
        new CustomEvent('forge:focus-slot', { detail: slot.slot }),
      );
    else setError(message);
    setTimeout(() => {
      const el = slot
        ? document.querySelector<HTMLElement>(
            '#equipment-editor .unresolved',
          ) || document.getElementById('equipment-editor')
        : document.getElementById('validation-summary');
      el?.focus({ preventScroll: true });
      el?.scrollIntoView({ block: 'center' });
    }, 50);
  };
  const generate = (confirmed = false) => {
    if (!build || !compiled) return;
    if (compiled.errors.length) return reviewIssue(compiled.errors[0]);
    try {
      const rules = compiled.filter.rules;
      const code = validatedCode(compiled.filter);
      const hides = rules.filter((r) => r.visibility === 3);
      if (hides.length && !confirmed) {
        const slot = build.equipment.find(
          (s) =>
            s.enabled &&
            s.minimum > 0 &&
            !s.specificIds.length &&
            !/Charm|Seal/.test(s.slot),
        );
        let example = '';
        if (slot) {
          const sample = targetSample(slot);
          const miss = {
            ...sample,
            affixes: sample.affixes.slice(0, slot.minimum - 1),
            greater: [],
          };
          const outcome = previewDrop(rules, miss);
          example =
            'Sample ' +
            slot.slot +
            ' with ' +
            miss.affixes.length +
            ' matching stats and no Greater Affixes · ' +
            outcome.appearance +
            '. ';
        }
        setConfirm({
          title: 'Copy a filter that hides loot?',
          body:
            example +
            'Hide rules · ' +
            hides.map((r) => r.name).join(', ') +
            '. Import into a separate filter in Diablo IV.',
          action: () => generate(true),
        });
        return;
      }
      setResult({ code, rules });
      setView('result');
      void copyCode(code);
    } catch (e) {
      setError((e as Error).message);
    }
  };
  if (!build || !compiled)
    return (
      <div className="loading">
        <Shield /> Loading your forge…
      </div>
    );
  const persist = (list: Build[]) => {
    try {
      localStorage.setItem('sanctum.saved', JSON.stringify(list));
      setSaved(list);
      return true;
    } catch {
      toast.error('Could not save. Export a configuration backup.');
      return false;
    }
  };
  const save = () => {
    try {
      const originals = JSON.parse(
        localStorage.getItem('sanctum.baselines') || '{}',
      );
      originals[build.id] = build.source ? baseline : build;
      localStorage.setItem('sanctum.baselines', JSON.stringify(originals));
    } catch {
      toast.error('Original reset snapshot could not be saved.');
      return;
    }
    if (persist([...saved.filter((s) => s.id !== build.id), build])) {
      if (!build.source) setBaseline(build);
      toast.success('Build saved.');
    }
  };
  const resetImportContext = () => {
    importRequest.current++;
    companionAbort.current?.abort();
    setBusy(false);
    setDragging(false);
    setLoadedFile('');
    setMode('manual');
    setError('');
  };
  const load = (b: Build) => {
    resetImportContext();
    edit(b);
    let original = b;
    try {
      const stored = JSON.parse(
        localStorage.getItem('sanctum.baselines') || '{}',
      )[b.id];
      if (stored) original = parseConfig(JSON.stringify(stored));
    } catch {
      toast('Original snapshot unavailable; reset will use this saved build.');
    }
    setBaseline(original);
    setView('editor');
    setUrl(b.source || '');
  };
  const changeClass = (cls: string) => {
    if (cls === build.class) return;
    const next = {
      ...build,
      class: cls,
      equipment: slotsFor(cls, build.weaponMode),
      warnings: [],
      variants: undefined,
      source: '',
      variant: '',
    };
    edit(build.stage ? applyStage(next, build.stage) : next);
    setLoadedFile('');
    setUrl('');
    toast('Equipment layout updated for ' + cls);
  };
  const clearImportedFile = () => {
    importRequest.current++;
    companionAbort.current?.abort();
    setLoadedFile('');
    setBusy(false);
    setError('');
  };
  const applyImport = (
    data: unknown,
    variant?: string,
    sourceUrl = url,
    archive = false,
  ) => {
    const r = importWithVariants(data, sourceUrl, variant);
    if (archive) {
      for (const item of [
        r.build,
        ...(r.build.variants?.entries.map((e) => e.build) || []),
      ])
        if (item) {
          item.source = undefined;
          item.season =
            'Archived example' +
            (item.season && item.season !== 'Season unknown'
              ? ' · ' + item.season
              : '');
        }
    }
    const imported = applyStage(r.build, 'starter');
    edit(imported);
    setBaseline(imported);
    setUrl(imported.source || '');
    setTimeout(() =>
      document
        .querySelector<HTMLElement>('.stage-picker input:checked')
        ?.focus(),
    );
    setMode('manual');
    setError('');
    setDragging(false);
    setView('editor');
  };
  const importBuild = async (example?: (typeof examples)[number]) => {
    const request = ++importRequest.current;
    setError('');
    try {
      if (!example && provider(url) === 'mobalytics') {
        if (!slug)
          throw Error(
            'Paste a Mobalytics Diablo IV guide link with /diablo-4/builds/ in the address.',
          );
        if (!companionReady())
          throw Error(
            'Connect your browser below or open the saved HTML page.',
          );
        setBusy(true);
        const controller = new AbortController();
        companionAbort.current = controller;
        const payload = await readGuide(url, slug, controller.signal);
        if (request !== importRequest.current) return;
        setLoadedFile('');
        applyImport(payload, undefined, url);
        return;
      }
      setBusy(true);
      const r = example
        ? await fetch('/api/examples?id=' + encodeURIComponent(example.id))
        : await fetch('/api/import', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ url }),
            signal: AbortSignal.timeout(25000),
          });
      const d: { payload?: unknown; variant?: string; error?: string } =
        await r.json();
      if (request !== importRequest.current) return;
      if (!r.ok) throw Error(d.error || 'Import failed.');
      setLoadedFile('');
      applyImport(
        d.payload,
        d.variant,
        example ? 'https://' + example.provider.toLowerCase() + '.gg/' : url,
        !!example,
      );
    } catch (e) {
      if (request !== importRequest.current) return;
      setError(
        (e as Error).name === 'TimeoutError'
          ? 'The provider took too long. Try importing a saved planner page.'
          : (e as Error).message,
      );
    } finally {
      if (request === importRequest.current) setBusy(false);
    }
  };
  const fileImport = async (file: File | undefined, config = false) => {
    if (!file) return;
    const request = ++importRequest.current;
    setBusy(true);
    try {
      setError('');
      if (!config && !/\.html?$/i.test(file.name))
        throw Error('Choose a saved HTML planner page.');
      if (file.size > 5000000) throw Error('Choose a file smaller than 5 MB.');
      const text = await file.text();
      if (request !== importRequest.current) return;
      if (config) {
        load(parseConfig(text));
        toast.success('Build configuration imported.');
      } else {
        setLoadedFile(file.name);
        applyImport(text, undefined, '');
      }
    } catch (e) {
      if (request === importRequest.current) setError((e as Error).message);
    } finally {
      if (request === importRequest.current) setBusy(false);
    }
  };
  const changeVariant = (id: string) => {
    try {
      const next = switchVariant(build, id);
      edit(
        build.stage && !next.stage
          ? applyStage(next, build.stage, build.unmatched)
          : next,
      );
    } catch (e) {
      setError((e as Error).message);
    }
  };
  const archive = error && mode === 'import' ? archivedGuide(url) : undefined;
  const hideCount = compiled.filter.rules.filter(
    (r) => r.visibility === 3,
  ).length;
  const configured = build.equipment.filter(
    (s) => s.enabled && hasTarget(s),
  ).length;
  const wanted = build.equipment
    .filter((s) => s.enabled)
    .reduce((n, s) => n + s.affixes.length, 0);
  return (
    <main
      className={view === 'editor' && mode === 'import' ? 'landing' : ''}
      ref={mainRef}
      tabIndex={-1}
      aria-label={
        view === 'result'
          ? 'Generated filter'
          : view === 'editor'
            ? 'Build editor'
            : view === 'saved'
              ? 'Saved builds'
              : 'About Loot Forge'
      }
    >
      <Toaster theme="dark" richColors />
      <header>
        <button className="brand bare" onClick={() => setView('editor')}>
          <Shield /> SANCTUM <small>LOOT FORGE</small>
        </button>
        <nav>
          {[
            ['editor', 'Build editor'],
            ['saved', 'Saved builds'],
            ['about', 'About'],
          ].map(([v, label]) => (
            <button
              className={'nav-button ' + (view === v ? 'active' : '')}
              key={v}
              onClick={() => {
                if (busy) clearImportedFile();
                setView(v);
              }}
            >
              {label}
              {v === 'saved' && saved.length > 0 && (
                <span className="count">{saved.length}</span>
              )}
            </button>
          ))}
        </nav>
      </header>
      <div className="workspace">
        {storageConflict && (
          <div className="warning conflict-banner" role="alert">
            Another tab changed this workspace. Autosave is paused to protect
            both versions.{' '}
            <button onClick={() => window.location.reload()}>
              Load other tab’s changes
            </button>
            <button
              onClick={() => {
                setStorageConflict(false);
                toast('This tab will become the current saved workspace.');
              }}
            >
              Keep this tab’s version
            </button>
          </div>
        )}
        {view === 'editor' && (
          <>
            {mode === 'import' && (
              <div className="import-layout">
                {' '}
                <section
                  className={'import-panel ' + (dragging ? 'drag-active' : '')}
                  onDragOver={(e) => {
                    if (Array.from(e.dataTransfer.types).includes('Files')) {
                      e.preventDefault();
                      e.dataTransfer.dropEffect = busy ? 'none' : 'copy';
                      setDragging(!busy);
                    }
                  }}
                  onDragLeave={(e) => {
                    if (!e.currentTarget.contains(e.relatedTarget as Node))
                      setDragging(false);
                  }}
                  onDrop={(e) => {
                    e.preventDefault();
                    setDragging(false);
                    if (!busy) {
                      if (e.dataTransfer.files.length !== 1)
                        setError('Drop one HTML planner page.');
                      else void fileImport(e.dataTransfer.files[0]);
                    }
                  }}
                >
                  {dragging && (
                    <output className="drop-overlay">
                      Drop HTML file here
                    </output>
                  )}
                  <Insignia />
                  <div className="season-line">Season 16 · Tyrael’s Gambit</div>
                  <h1>Diablo IV loot filter</h1>
                  <label htmlFor="build-url">
                    Paste a build link to highlight upgrades for your gear.
                  </label>
                  <div className="url-row">
                    <Link2 size={18} />
                    <input
                      id="build-url"
                      disabled={busy}
                      type="url"
                      autoComplete="off"
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' && !busy) void importBuild();
                      }}
                      value={url}
                      onChange={(e) => {
                        setError('');
                        setUrl(e.target.value.trim());
                      }}
                      placeholder="https://maxroll.gg/d4/planner/…"
                    />
                    <button
                      className="gold"
                      disabled={busy}
                      onClick={() => void importBuild()}
                    >
                      {busy ? 'Reading build…' : 'Import build'}{' '}
                      <ArrowUpRight size={16} />
                    </button>
                  </div>
                  {error && (
                    <p
                      className="error"
                      id="validation-summary"
                      tabIndex={-1}
                      role="alert"
                    >
                      {error}
                      {archive && (
                        <button
                          className="archive-link"
                          disabled={busy}
                          onClick={() => void importBuild(archive)}
                        >
                          Open archived {archive.name} · {archive.variants}{' '}
                          variants
                        </button>
                      )}
                    </p>
                  )}
                  {slug && (
                    <div className="guide-help">
                      {!connected ? (
                        <details open>
                          <summary>Connect Mobalytics once</summary>
                          <p>
                            Use Start with Mobalytics.cmd for a dedicated Brave
                            window. To connect this browser manually, open
                            Extensions → Manage extensions. Turn on Developer
                            mode, choose Load unpacked and select the{' '}
                            <strong>Mobalytics</strong> folder beside Start Loot
                            Forge.cmd. Reload this page.
                          </p>
                          <p>
                            The companion reads the public guide you request and
                            returns its build details to this editor. You can
                            also use Open saved HTML.
                          </p>
                        </details>
                      ) : busy ? (
                        <div>
                          <output>
                            Waiting for the guide tab. Complete any browser
                            verification there.
                          </output>{' '}
                          <button onClick={clearImportedFile}>Cancel</button>
                        </div>
                      ) : (
                        <p>Connected · Import opens the guide in a new tab.</p>
                      )}
                    </div>
                  )}
                  <p className="providers">
                    Maxroll · D4Builds · Mobalytics · Icy Veins · InfinityBuilds
                  </p>
                  <div className="alternate">
                    <button
                      disabled={busy}
                      onClick={() =>
                        document.getElementById('html-file')?.click()
                      }
                    >
                      Open saved HTML
                    </button>
                    <button
                      onClick={() => {
                        resetImportContext();
                        setTimeout(() =>
                          document
                            .querySelector<HTMLElement>(
                              '.stage-picker input:checked',
                            )
                            ?.focus(),
                        );
                      }}
                    >
                      {configured || build.source
                        ? 'Close import'
                        : 'Build manually'}
                    </button>
                  </div>
                  <input
                    hidden
                    id="html-file"
                    type="file"
                    aria-label="Upload build HTML"
                    accept=".html,.htm"
                    disabled={busy}
                    onChange={(e) => {
                      void fileImport(e.target.files?.[0]);
                      e.target.value = '';
                    }}
                  />

                  {busy && (
                    <div
                      className="import-skeleton"
                      aria-label="Importing equipment"
                    />
                  )}
                </section>
                <section className="library" aria-label="Example builds">
                  <h2>Example builds</h2>
                  <p>33 archived variants · Available offline</p>
                  {examples.map((e) => (
                    <button
                      key={e.id}
                      disabled={busy}
                      onClick={() => void importBuild(e)}
                    >
                      <span>
                        <strong>{e.name}</strong>
                        <small>
                          {e.hero} · {e.provider}
                        </small>
                      </span>
                      <span>{e.variants} variants</span>
                      <ArrowUpRight size={16} />
                    </button>
                  ))}
                </section>
              </div>
            )}
            {mode !== 'import' && error && (
              <div
                id="validation-summary"
                tabIndex={-1}
                role="alert"
                className="error"
              >
                {error}
              </div>
            )}
            {mode !== 'import' && (
              <>
                {(build.source ||
                  loadedFile ||
                  build.variants ||
                  build.warnings.length > 0) && (
                  <details className="import-details">
                    <summary>
                      Source · {build.season || 'Season unknown'} ·{' '}
                      {build.warnings.length}{' '}
                      {build.warnings.length === 1 ? 'note' : 'notes'}
                    </summary>
                    {loadedFile && (
                      <p className="fine">
                        {loadedFile}{' '}
                        <button onClick={clearImportedFile}>Clear file</button>
                      </p>
                    )}
                    {build.source && (
                      <p>
                        Source:{' '}
                        <a href={build.source} target="_blank" rel="noreferrer">
                          Open original build ↗
                        </a>
                      </p>
                    )}
                    {build.warnings.map((w, i) => (
                      <p className="warning" key={i}>
                        {w}
                      </p>
                    ))}
                    <p>
                      Unresolved stats ·{' '}
                      {build.equipment.reduce(
                        (n, s) => n + s.unresolved.length,
                        0,
                      )}
                    </p>
                  </details>
                )}

                {build.variants && <BuildCheck build={build} />}
                {build.warnings
                  .filter((w) => w.startsWith('Hellfire Torch ·'))
                  .map((w) => (
                    <p className="catalog" key={w}>
                      {w}
                    </p>
                  ))}
                <div className="editor-layout">
                  <section>
                    <div className="section-heading">
                      <div>
                        <small>
                          {configured} TARGET SLOTS · {wanted} STATS
                        </small>
                        <BuildTitle
                          value={build.name}
                          onChange={(name) => edit({ ...build, name })}
                        />
                      </div>
                      <div className="history">
                        <button
                          aria-label="Undo"
                          title="Undo · Ctrl/Cmd Z"
                          disabled={!past.length}
                          onClick={undo}
                        >
                          <Undo2 size={17} />
                        </button>
                        <button
                          aria-label="Redo"
                          title="Redo · Ctrl/Cmd Shift Z"
                          disabled={!future.length}
                          onClick={redo}
                        >
                          <Redo2 size={17} />
                        </button>
                      </div>
                    </div>
                    {build.variants && build.variants.entries.length > 1 && (
                      <div
                        className="variant-controls"
                        aria-label="Build variants"
                      >
                        {build.variants.entries.length <= 6 ? (
                          <fieldset aria-label="Build variant">
                            {build.variants.entries.map((v) => (
                              <button
                                key={v.id}
                                aria-pressed={v.id === build.variants!.activeId}
                                title={v.error || v.name}
                                disabled={!v.build}
                                onClick={() => changeVariant(v.id)}
                              >
                                {v.name}
                              </button>
                            ))}
                          </fieldset>
                        ) : (
                          <Choice
                            label="Build variant"
                            value={build.variants.activeId}
                            options={build.variants.entries.map((v) => ({
                              value: v.id,
                              label: v.name,
                            }))}
                            onChange={changeVariant}
                          />
                        )}
                      </div>
                    )}
                    <div className="build-controls compact-header-controls">
                      <Choice
                        label="Character class"
                        value={build.class}
                        options={options(classes)}
                        onChange={(cls) =>
                          configured && cls !== build.class
                            ? setConfirm({
                                title: 'Replace this loadout?',
                                body: 'Changing class clears the current equipment and build variants. Saved builds stay available.',
                                action: () => changeClass(cls),
                              })
                            : changeClass(cls)
                        }
                      />
                      <button
                        className="import-entry"
                        onClick={() => {
                          setMode('import');
                          setUrl('');
                          setTimeout(() =>
                            document.getElementById('build-url')?.focus(),
                          );
                        }}
                      >
                        <Link2 size={15} />
                        Import build
                      </button>
                    </div>
                    <fieldset className="stage-picker">
                      <legend>Gear progression</legend>
                      <div className="stage-row">
                        {stages.map((stage) => (
                          <label key={stage.id}>
                            <input
                              type="radio"
                              name="stage"
                              value={stage.id}
                              checked={build.stage === stage.id}
                              onChange={() =>
                                edit(
                                  applyStage(
                                    build,
                                    stage.id,
                                    build.stage ? build.unmatched : 'show',
                                  ),
                                )
                              }
                            />

                            {stage.label}
                          </label>
                        ))}
                      </div>
                      <p aria-live="polite">
                        {stages.find((s) => s.id === build.stage)
                          ?.description || 'Legacy preset · ' + build.preset}
                      </p>
                      <small>
                        Changing stages resets slot rules.{' '}
                        {build.equipment.some(
                          (s) => s.enabled && s.alternatives,
                        ) &&
                          'Long stat lists are alternatives. Match up to four stats per item. Charm limits vary by rarity.'}
                      </small>
                    </fieldset>
                    {build.stage && (
                      <div className="misses">
                        <span>Other gear</span>
                        {(['show', 'dim', 'hide'] as const).map((v) => (
                          <button
                            key={v}
                            aria-pressed={build.unmatched === v}
                            onClick={() => edit({ ...build, unmatched: v })}
                          >
                            {v[0].toUpperCase() + v.slice(1)}
                          </button>
                        ))}
                      </div>
                    )}
                    {partial && (
                      <div className="partial">
                        <p>
                          <strong>
                            {partial.preview.equipment.length} targets ready
                          </strong>{' '}
                          · {partial.skipped.length} slots need review
                        </p>
                        <button
                          onClick={() =>
                            setConfirm({
                              title: 'Copy partial highlights?',
                              body:
                                'No drops hidden or dimmed. Skipped slots · ' +
                                partial.skipped.join(', ') +
                                '. Your full build stays editable.',
                              action: () => {
                                try {
                                  const code = validatedCode(partial.filter);
                                  setResult({
                                    code,
                                    rules: partial.filter.rules,
                                    partial,
                                  });
                                  setView('result');
                                  void copyCode(code);
                                } catch (e) {
                                  setError((e as Error).message);
                                }
                              },
                            })
                          }
                        >
                          Use ready slots only
                        </button>
                      </div>
                    )}
                    <Armory
                      key={`${build.id}:${build.variants?.activeId || ''}`}
                      build={build}
                      onChange={edit}
                      errors={compiled.errors}
                    />
                    <div className="editor-utilities">
                      <DropColors
                        build={build}
                        onChange={edit}
                        levels={compiled?.highlightLevels}
                      />
                      {!build.stage && (
                        <details className="utility-panel">
                          <summary>Visibility & safety</summary>
                          <LootPolicy build={build} onChange={edit} />
                        </details>
                      )}
                      <DropPreview
                        build={build}
                        rules={compiled.filter.rules}
                      />
                    </div>
                    <div className="bottom-tools">
                      <button onClick={save}>
                        <Save size={16} /> Save build
                      </button>

                      <button
                        className="danger-quiet"
                        onClick={() =>
                          setConfirm({
                            title: 'Clear build?',
                            body: 'This cannot be undone. All selected items, affixes, source data and generated code will be cleared. Saved builds remain available.',
                            action: () => {
                              resetImportContext();
                              const b = applyStage(
                                newBuild(build.class || 'Necromancer'),
                                'starter',
                              );
                              setMode('import');
                              setBuild(b);
                              setBaseline(b);
                              setPast([]);
                              setFuture([]);
                              setResult(null);
                              setUrl('');
                              setError('');
                            },
                          })
                        }
                      >
                        <Trash2 size={16} /> Clear build
                      </button>
                    </div>
                  </section>
                  <aside className="compact-summary">
                    <div className="action-strip">
                      <div className="generation-state">
                        <strong>
                          {compiled.filter.rules.length}
                          <small> / 25 rules</small>
                        </strong>
                        <output
                          className={
                            compiled.errors.length || hideCount
                              ? 'red'
                              : 'valid'
                          }
                        >
                          {compiled.errors.length
                            ? compiled.errors.length +
                              (compiled.errors.length === 1
                                ? ' fix needed'
                                : ' fixes needed')
                            : hideCount
                              ? hideCount +
                                (hideCount === 1 ? ' hide rule' : ' hide rules')
                              : 'No hide rules'}
                        </output>
                      </div>
                      <button
                        className="primary"
                        disabled={!configured && !compiled.errors.length}
                        onClick={() => generate()}
                      >
                        <Copy size={17} />{' '}
                        {compiled.errors.length
                          ? 'Review issues'
                          : !configured
                            ? 'Add a target'
                            : hideCount
                              ? 'Review & copy'
                              : 'Copy filter'}
                      </button>
                    </div>
                    {build.stage && (
                      <p className="guard">
                        <Shield size={16} />
                        Uniques, Mythics, Greater Affixes and Codex upgrades
                        stay visible.
                      </p>
                    )}
                    {compiled.errors.length > 0 && (
                      <ul className="live-errors">
                        {compiled.errors.map((message) => (
                          <li key={message}>
                            <button onClick={() => reviewIssue(message)}>
                              {message}
                            </button>
                          </li>
                        ))}
                      </ul>
                    )}

                    <small className="save-status">{saving}</small>

                    {(compiled.warnings.length > 0 ||
                      (behavior?.overlaps.length || 0) > 0) && (
                      <details>
                        <summary>Warnings</summary>
                        {compiled.warnings.map((w) => (
                          <p className="fine" key={w}>
                            {w}
                          </p>
                        ))}
                        {behavior?.overlaps.map((w) => (
                          <p className="warning" key={w}>
                            {w}
                          </p>
                        ))}
                      </details>
                    )}
                  </aside>
                </div>
              </>
            )}
          </>
        )}
        {view === 'result' && result && (
          <section className="result">
            <small>NATIVE DIABLO IV FILTER</small>
            <h1>{result.partial ? 'Partial highlights' : 'Filter ready'}</h1>
            {result.partial && (
              <p className="warning">
                No hide rules. Skipped slots ·{' '}
                {result.partial.skipped.join(', ')}
              </p>
            )}
            <p>
              {build.name} · {build.class} · {build.preset} ·{' '}
              {result.rules.length} / 25 rules
            </p>
            {!result.partial && build.name.length > 30 && (
              <p className="fine">
                In-game filter name:{' '}
                {Array.from(build.name).slice(0, 30).join('')}. Your full build
                title stays saved here.
              </p>
            )}
            <div className="success">
              <Check size={18} /> Code verified locally. Test in a separate
              in-game filter.
            </div>
            <textarea
              aria-label="Diablo IV native import code"
              onFocus={(e) => e.target.select()}
              readOnly
              value={result.code}
            />
            <div className="result-tools">
              <button className="gold" onClick={() => copyCode(result.code)}>
                <Copy size={17} /> Copy import code
              </button>
              <button
                onClick={() => download(build.name + '.txt', result.code)}
              >
                <Download size={17} /> Save code
              </button>
              <button
                onClick={() =>
                  download(
                    build.name + '-rules.txt',
                    manualRules(build.name, result.rules, !!result.partial),
                  )
                }
              >
                Save rule list
              </button>
              <button onClick={() => setView('editor')}>Back to build</button>
              <button onClick={save}>Save build</button>
            </div>
            <p className="fine">
              In Diablo IV, choose Loot Filter → New Filter → Import. If Season
              16 rejects the code, save the rule list and enter each rule in
              order. Check the result in game before hiding gear.
            </p>
            <DropPreview
              build={result.partial?.preview || build}
              rules={result.rules}
            />
            <h2>Rule order</h2>
            <p className="muted">
              Evaluated in order. The first matching rule determines the
              appearance.
            </p>
            {(result.partial?.warnings || compiled.warnings).map((w) => (
              <p className="fine" key={w}>
                {w}
              </p>
            ))}
            {result.rules.map((r, i) => (
              <details className="rule" key={i}>
                <summary>
                  <span className="rule-number">
                    {String(i + 1).padStart(2, '0')}
                  </span>
                  <BehaviorBadge rule={r} label="Loot label" />
                  {r.name}
                </summary>
                <div className="rule-body">
                  {r.conditions.map((c, i) => (
                    <p key={i}>{explain(c)}</p>
                  ))}
                  <p className="fine">
                    {r.visibility === 3
                      ? 'Only reached after earlier keep and upgrade rules fail.'
                      : r.name.startsWith('Keep')
                        ? 'A safety rule keeps this drop visible.'
                        : 'Matches the target requirements shown above.'}
                  </p>
                </div>
              </details>
            ))}
          </section>
        )}
        {view === 'saved' && (
          <section className="saved-view">
            <small>YOUR PERSONAL ARMORY</small>
            <h1>My builds.</h1>
            <details>
              <summary>Storage recovery</summary>
              <p className="fine">
                If a saved file cannot be read, its original text is retained
                here for recovery instead of being discarded.
              </p>
              <button
                onClick={() => {
                  const c = localStorage.getItem('sanctum.recovery.current'),
                    s = localStorage.getItem('sanctum.recovery.saved');
                  if (!c && !s) {
                    toast('No recovery copies are needed.');
                    return;
                  }
                  download(
                    'sanctum-recovery.json',
                    JSON.stringify({ current: c, saved: s }, null, 2),
                    'application/json',
                  );
                }}
              >
                Download recovery copies
              </button>
            </details>
            <p className="muted">
              Saved locally, on this browser. No account required.
            </p>
            <div className="result-tools">
              <button onClick={save}>
                <Save size={16} /> Save current build
              </button>
              <button
                onClick={() =>
                  download(
                    build.name + '.sanctum.json',
                    JSON.stringify(build, null, 2),
                    'application/json',
                  )
                }
              >
                <Download size={16} /> Export build configuration
              </button>
              <label className="file-button">
                Import configuration
                <input
                  type="file"
                  accept=".json"
                  onChange={(e) => {
                    void fileImport(e.target.files?.[0], true);
                    e.target.value = '';
                  }}
                />
              </label>
            </div>
            {error && (
              <div role="alert" className="error">
                {error}
              </div>
            )}
            <p className="fine">
              Build configurations are editable backups. They are not Diablo IV
              import codes.
            </p>
            {!saved.length ? (
              <div className="saved-empty">
                <BookOpen size={32} />
                <h2>Your armory is waiting.</h2>
                <p>Save your first build to return to it whenever you play.</p>
              </div>
            ) : (
              <div className="saved-grid">
                {saved.map((b) => (
                  <article className="gear" key={b.id}>
                    <small>{b.class}</small>
                    <BuildTitle
                      value={b.name}
                      label={'Rename ' + b.name}
                      onChange={(name) =>
                        persist(
                          saved.map((x) =>
                            x.id === b.id ? { ...x, name } : x,
                          ),
                        )
                      }
                    />

                    <p className="fine">
                      {
                        b.equipment.filter((s) => s.enabled && hasTarget(s))
                          .length
                      }{' '}
                      targets · {b.preset}
                    </p>
                    <div className="saved-actions">
                      <button onClick={() => load(b)}>
                        Load build <ArrowUpRight size={15} />
                      </button>
                      <button
                        aria-label={'Export ' + b.name}
                        onClick={() =>
                          download(
                            b.name + '.sanctum.json',
                            JSON.stringify(b, null, 2),
                            'application/json',
                          )
                        }
                      >
                        <Download size={15} />
                      </button>
                      <button
                        aria-label={'Duplicate ' + b.name}
                        onClick={() =>
                          persist([
                            ...saved,
                            {
                              ...b,
                              id: crypto.randomUUID(),
                              name: b.name.slice(0, 193) + ' (copy)',
                            },
                          ])
                        }
                      >
                        <Copy size={15} />
                      </button>
                      <button
                        aria-label={'Delete ' + b.name}
                        onClick={() =>
                          setConfirm({
                            title: 'Delete saved build?',
                            body:
                              'Delete ' +
                              b.name +
                              ' from this browser. Export a configuration backup first if you need it.',
                            action: () =>
                              persist(saved.filter((x) => x.id !== b.id)),
                          })
                        }
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>
        )}
        {view === 'about' && (
          <section className="about">
            <small>SANCTUM LOOT FORGE</small>
            <h1>About this version</h1>
            <p>
              <a
                className="gold"
                href="https://github.com/xKingPanda/LootForge/issues"
                target="_blank"
                rel="noreferrer"
              >
                View open issues and report a problem
              </a>
            </p>
            <p>
              Sanctum turns equipment requirements into native Diablo IV
              loot-filter codes. Saved builds stay in this browser.
            </p>
            <h2>What is verified</h2>
            <p>
              Base64-encoded protobuf, real SNO identifiers, ordered conditions,
              a 25-rule ceiling, and an encode → decode → compare check. Native
              schema compatibility is checked locally; this application has not
              been validated inside a running Diablo IV client.
            </p>
            <h2>Data and limitations</h2>
            <p>
              {version}. {affixes.length} bundled affixes and {uniques.length}{' '}
              searchable item entries. This is a pinned community dataset, not a
              live Blizzard API. Slot-specific affix restrictions are
              unavailable. Classes and weapon types use the catalog&apos;s
              compatibility table.
            </p>
            <p>
              Provider imports can be blocked or change. Saved planner HTML uses
              the same adapters. Unknown fields remain visible and block
              affected slot generation. Charms and seals have dedicated affix
              and GA targets. Item reference coverage includes 302 indexed
              entries and 238 bundled tooltips. Missing tooltips and numeric
              ranges are clearly marked. Per-affix roll thresholds and weighted
              scores are not native conditions; crafting targets are reference
              notes.
            </p>
            <h2>Community references</h2>
            <p>
              <a
                href="https://d4guides.gg/en/database/items"
                target="_blank"
                rel="noreferrer"
              >
                D4Guides · Archived Season 14 item references and artwork ↗
              </a>
            </p>
            <p>
              <a
                href="https://github.com/fnuecke/diablo4-loot-filter-viewer"
                target="_blank"
                rel="noreferrer"
              >
                fnuecke · native schema and decoder ↗
              </a>
            </p>
            <p>
              <a
                href="https://github.com/ThunderEagle/D4LootBench"
                target="_blank"
                rel="noreferrer"
              >
                ThunderEagle / D4LootBench · game catalog and exported fixtures
                (MIT) ↗
              </a>
            </p>
            <p>
              <a
                href="https://github.com/Freitag47/diablo4-lootfilter-generator"
                target="_blank"
                rel="noreferrer"
              >
                Freitag47 · importer and encoding references, affix aliases
                (MIT) ↗
              </a>
            </p>
            <p className="fine">
              Unofficial community companion. Diablo IV is a trademark of
              Blizzard Entertainment. Item artwork and game text belong to their
              respective owners; item references are sourced from D4Guides.
            </p>
          </section>
        )}

        <div className="site-footer">
          <span>
            SANCTUM <span className="muted">/ LOOT FORGE</span>
          </span>
          <ReleaseLabel />
          <span title={version}>Unofficial companion · Game data</span>
        </div>
      </div>

      <AlertDialog
        open={!!confirm}
        onOpenChange={(o) => !o && setConfirm(null)}
      >
        <AlertDialogContent className="popup">
          <AlertDialogHeader>
            <AlertDialogTitle>{confirm?.title}</AlertDialogTitle>
            <AlertDialogDescription>{confirm?.body}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                confirm?.action();
                setConfirm(null);
              }}
            >
              {confirm?.title.startsWith('Copy') ? 'Copy filter' : 'Confirm'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </main>
  );
}
