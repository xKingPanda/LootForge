'use client';
import { ReleaseLabel } from '@/components/forge/release-label';
import { BehaviorBadge } from '@/components/forge/behavior-badge';
import { importWithVariants, switchVariant } from '@/importers/variants';
import { DropColors } from '@/components/forge/colors';
import { reviewBehavior } from '@/filter/review';
import { DropPreview } from '@/components/forge/drop-preview';
import { explain } from '@/filter/explain';
import { Armory } from '@/components/forge/equipment';
import { LootPolicy } from '@/components/forge/loot-policy';
import { useState, useEffect, useMemo, useRef } from 'react';
import {
  Shield,
  Plus,
  ArrowUpRight,
  Undo2,
  Redo2,
  RotateCcw,
  Save,
  Copy,
  Download,
  Trash2,
  WandSparkles,
  Check,
  Link2,
  ChevronRight,
  BookOpen,
  SlidersHorizontal,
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
  affixes,
  uniques,
  classes,
  newBuild,
  slotsFor,
  preset,
  version,
  hasTarget,
} from '@/data/index';
import { compile } from '@/filter/compiler';
import { validatedCode } from '@/filter/codec';
import { parseConfig, download, saveCurrent } from '@/storage/index';
import { parseImport } from '@/importers/index';
import { provider } from '@/importers/shared';
import type { Build, Rule } from '@/types/index';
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
    [result, setResult] = useState<{ code: string; rules: Rule[] } | null>(
      null,
    ),
    [review, setReview] = useState(false),
    [importData, setImportData] = useState<any>(null),
    [payload, setPayload] = useState<any>(null),
    [saving, setSaving] = useState('Saved on this device'),
    [storageConflict, setStorageConflict] = useState(false);
  const importRequest = useRef(0);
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
    },
    [],
  );
  const [loadedFile, setLoadedFile] = useState('');
  const [payloadUrl, setPayloadUrl] = useState('');
  const current = useRef(build);
  useEffect(() => {
    current.current = build;
  }, [build]);
  useEffect(() => {
    try {
      const c = localStorage.getItem('sanctum.current');
      if (c) {
        const parsed = JSON.parse(c);
        setBuild(parseConfig(JSON.stringify(parsed.build)));
        setBaseline(parseConfig(JSON.stringify(parsed.baseline)));
        setUrl(parsed.build.source || '');
      } else {
        const b = newBuild();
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
      const b = newBuild();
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
  }, []);
  useEffect(() => {
    if (!build || !baseline || storageConflict) return;
    try {
      saveCurrent(build, baseline);
      setSaving('Saved on this device');
    } catch {
      setSaving('Autosave unavailable');
      toast.error(
        'Browser storage is full or unavailable. Export your build configuration.',
      );
    }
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
  const undo = () => {
    if (!build || !past.length) return;
    setFuture((f) => [build, ...f]);
    setBuild(past.at(-1)!);
    setPast((p) => p.slice(0, -1));
    setResult(null);
  };
  const redo = () => {
    if (!build || !future.length) return;
    setPast((p) => [...p, build]);
    setBuild(future[0]);
    setFuture((f) => f.slice(1));
    setResult(null);
  };
  useEffect(() => {
    const fn = (e: KeyboardEvent) => {
      if (
        (e.ctrlKey || e.metaKey) &&
        e.key.toLowerCase() === 'z' &&
        !(e.target instanceof HTMLInputElement) &&
        !(e.target instanceof HTMLTextAreaElement)
      ) {
        e.preventDefault();
        e.shiftKey ? redo() : undo();
      }
    };
    window.addEventListener('keydown', fn);
    return () => window.removeEventListener('keydown', fn);
  }, [past, future, build]);
  const behavior = useMemo(
    () => (build ? reviewBehavior(build) : null),
    [build],
  );
  const compiled = useMemo(() => (build ? compile(build) : null), [build]);
  const generate = () => {
    if (!build || !compiled) return;
    if (compiled.errors.length) {
      setError(compiled.errors.join('\n'));
      const slot = build.equipment.find((s) =>
        compiled.errors.some((e) => e.startsWith(s.slot + ':')),
      );
      if (slot)
        window.dispatchEvent(
          new CustomEvent('forge:focus-slot', { detail: slot.slot }),
        );
      setTimeout(() => {
        const el = document.getElementById(
          slot ? 'equipment-editor' : 'validation-summary',
        );
        el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        el?.focus();
      }, 50);
      toast.error('Review the highlighted requirements.');
      return;
    }
    try {
      setResult({
        code: validatedCode(compiled.filter),
        rules: compiled.filter.rules,
      });
      setView('result');
      toast.success('Native code passed round-trip validation.');
    } catch (e) {
      setError((e as Error).message);
    }
  };
  useEffect(() => {
    const ctx = (document as any).modelContext;
    if (!ctx?.registerTool) return;
    const abort = new AbortController();
    Promise.resolve(
      ctx.registerTool(
        {
          name: 'generate_loot_filter',
          title: 'Generate native loot filter',
          description:
            'Compile the current visible build, validate it, and show its native import code.',
          inputSchema: {
            type: 'object',
            properties: {},
            additionalProperties: false,
          },
          annotations: { readOnlyHint: false },
          execute(input: any) {
            if (!input || Object.keys(input).length)
              throw Error('No parameters accepted');
            const b = current.current;
            if (!b) throw Error('Build is loading');
            const c = compile(b);
            if (c.errors.length) throw Error(c.errors.join('; '));
            const code = validatedCode(c.filter);
            setResult({ code, rules: c.filter.rules });
            setView('result');
            return { code, rules: c.filter.rules.length };
          },
        },
        { signal: abort.signal },
      ),
    ).catch(() => {});
    return () => abort.abort();
  }, []);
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
  const duplicate = () => {
    const b = {
      ...build,
      id: crypto.randomUUID(),
      name: [...build.name].slice(0, 23).join('') + ' (copy)',
    };
    edit(b);
    setBaseline(b);
    persist([...saved, b]);
    toast.success('Build duplicated.');
    setView('editor');
  };
  const resetImportContext = () => {
    importRequest.current++;
    setBusy(false);
    setDragging(false);
    setLoadedFile('');
    setPayload(null);
    setPayloadUrl('');
    setImportData(null);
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
    setReview(false);
    setImportData(null);
    setView('editor');
    setUrl(b.source || '');
    toast.success('Build loaded.');
  };
  const changeClass = (cls: string) => {
    edit({
      ...build,
      class: cls,
      equipment: slotsFor(cls, build.weaponMode),
      warnings: [],
    });
    toast('Equipment layout updated for ' + cls);
  };
  const clearImportedFile = () => {
    importRequest.current++;
    setLoadedFile('');
    setBusy(false);
    setError('');
  };
  const applyImport = (data: any, variant?: string, sourceUrl = url) => {
    const r = importWithVariants(data, sourceUrl, variant);
    setPayloadUrl(r.sourceUrl);
    edit(r.build);
    setBaseline(r.build);
    setImportData(r);
    setPayload(data);
    setMode('manual');
    setError('');
    setDragging(false);
    setReview(true);
    setView('editor');
    toast.success('Equipment extracted. Review before generating.');
  };
  const importBuild = async () => {
    const request = ++importRequest.current;
    setError('');
    try {
      provider(url);
      setBusy(true);
      const r = await fetch('/api/import', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url }),
        signal: AbortSignal.timeout(25000),
      });
      const d: any = await r.json();
      if (request !== importRequest.current) return;
      if (!r.ok) throw Error(d.error || 'Import failed.');
      setLoadedFile('');
      applyImport(d.payload);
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
  const configured = build.equipment.filter(
    (s) => s.enabled && hasTarget(s),
  ).length;
  const wanted = build.equipment
    .filter((s) => s.enabled)
    .reduce((n, s) => n + s.affixes.length, 0);
  return (
    <main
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
              onClick={() => setView(v)}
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
                  <div className="drop-overlay" role="status">
                    Drop HTML file here
                  </div>
                )}
                <label htmlFor="build-url">Paste build link</label>
                <div className="url-row">
                  <Link2 size={18} />
                  <input
                    id="build-url"
                    autoFocus
                    value={url}
                    onChange={(e) => setUrl(e.target.value)}
                    placeholder="Paste a build URL…"
                  />
                  <button
                    className="gold"
                    disabled={busy}
                    onClick={importBuild}
                  >
                    {busy ? 'Reading build…' : 'Import build'}{' '}
                    <ArrowUpRight size={16} />
                  </button>
                </div>
                <p className="fine">
                  Mobalytics · Maxroll · D4Builds · Icy Veins · InfinityBuilds —
                  availability depends on the provider. Always review extracted
                  gear.
                </p>
                <p className="fine">
                  URL not working? Drop the saved build page HTML here.
                </p>
                <input
                  type="file"
                  aria-label="Upload build HTML"
                  accept=".html,.htm"
                  disabled={busy}
                  onChange={(e) => {
                    void fileImport(e.target.files?.[0]);
                    e.target.value = '';
                  }}
                />
                {loadedFile && (
                  <div className="fine" role="status">
                    {loadedFile}{' '}
                    <button onClick={clearImportedFile}>Clear file</button>
                  </div>
                )}

                {busy && (
                  <div
                    className="import-skeleton"
                    aria-label="Importing equipment"
                  />
                )}
              </section>
            )}
            {error && (
              <div
                id="validation-summary"
                tabIndex={-1}
                role="alert"
                className="error"
              >
                {error}
              </div>
            )}
            {(build.source || importData) && (
              <details className="import-details">
                <summary>
                  Import details ·{' '}
                  {build.equipment.filter((s) => s.enabled).length} equipment
                  slots · {wanted} mapped affixes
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
                  Import mapping failed:{' '}
                  {build.equipment.reduce((n, s) => n + s.unresolved.length, 0)}
                </p>
              </details>
            )}
            <div className="editor-layout">
              <section>
                <div className="section-heading">
                  <div>
                    <small>BUILD EDITOR</small>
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
                  <div className="variant-controls" aria-label="Build variants">
                    {build.variants.entries.length <= 4 ? (
                      <div role="group" aria-label="Build variant">
                        {build.variants.entries.map((v) => (
                          <button
                            key={v.id}
                            aria-pressed={v.id === build.variants!.activeId}
                            title={v.error || v.name}
                            disabled={!v.build}
                            onClick={() => {
                              try {
                                edit(switchVariant(build, v.id));
                              } catch (e) {
                                setError((e as Error).message);
                              }
                            }}
                          >
                            {v.name}
                          </button>
                        ))}
                      </div>
                    ) : (
                      <Choice
                        label="Build variant"
                        value={build.variants.activeId}
                        options={build.variants.entries.map((v) => ({
                          value: v.id,
                          label: v.name,
                        }))}
                        onChange={(id) => {
                          try {
                            edit(switchVariant(build, id));
                          } catch (e) {
                            setError((e as Error).message);
                          }
                        }}
                      />
                    )}
                  </div>
                )}
                <div className="build-controls compact-header-controls">
                  <Choice
                    label="Character class"
                    value={build.class}
                    options={options(classes)}
                    onChange={changeClass}
                  />
                  <Choice
                    label="Filter strictness"
                    value={build.preset}
                    options={options([
                      'Loose',
                      'Upgrade Hunting',
                      'Endgame',
                      'Best-in-Slot',
                    ])}
                    onChange={(v) => {
                      edit(preset(build, v));
                      toast('Applied ' + v);
                    }}
                  />
                  <button
                    className="import-entry"
                    onClick={() => {
                      if (mode === 'import') {
                        importRequest.current++;
                        setBusy(false);
                        setDragging(false);
                        setError('');
                      }
                      setMode(mode === 'import' ? 'manual' : 'import');
                    }}
                    aria-expanded={mode === 'import'}
                  >
                    <Link2 size={15} />
                    {mode === 'import' ? 'Close import' : 'Import build'}
                  </button>
                  <details className="preset-help">
                    <summary aria-label="What presets change">
                      Preset behavior
                    </summary>
                    <div>
                      <p>
                        Loose: 1 matching affix; Rare or Legendary gear; other
                        drops shown.
                      </p>
                      <p>
                        Upgrade Hunting: 2 matching affixes; unmatched gear
                        dimmed.
                      </p>
                      <p>
                        Endgame: 3 matches and 1 Greater Affix; Ancestral
                        equipment.
                      </p>
                      <p>
                        Best-in-Slot: every chosen affix and 2 Greater Affixes;
                        Ancestral equipment.
                      </p>
                      <p>
                        Requirements scale down for shorter affix lists. Build
                        matches get priority; stricter presets hide more
                        unrelated gear. Filters cannot detect items you already
                        own.
                      </p>
                    </div>
                  </details>
                </div>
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
                  <details className="utility-panel">
                    <summary>Visibility & safety</summary>
                    <LootPolicy build={build} onChange={edit} />
                  </details>
                  <DropPreview build={build} rules={compiled.filter.rules} />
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
                          const b = newBuild(build.class || 'Necromancer');
                          setBuild(b);
                          setBaseline(b);
                          setPast([]);
                          setFuture([]);
                          setResult(null);
                          setUrl('');
                          setImportData(null);
                          setReview(false);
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
                <div className="generation-state">
                  <strong>
                    {compiled.filter.rules.length}
                    <small> / 25 rules</small>
                  </strong>
                  <span
                    className={compiled.errors.length ? 'red' : 'valid'}
                    role="status"
                  >
                    {compiled.errors.length
                      ? compiled.errors.length +
                        (compiled.errors.length === 1
                          ? ' fix needed'
                          : ' fixes needed')
                      : 'Ready to generate'}
                  </span>
                </div>
                {compiled.errors.length > 0 && (
                  <ul className="live-errors">
                    {compiled.errors.map((message) => (
                      <li key={message}>
                        <button
                          onClick={() => {
                            setError(message);
                            const slot = build.equipment.find((s) =>
                              message.startsWith(s.slot + ':'),
                            );
                            if (slot)
                              window.dispatchEvent(
                                new CustomEvent('forge:focus-slot', {
                                  detail: slot.slot,
                                }),
                              );
                            setTimeout(() => {
                              const el = document.getElementById(
                                slot
                                  ? 'equipment-editor'
                                  : 'validation-summary',
                              );
                              el?.scrollIntoView({
                                behavior: 'smooth',
                                block: 'center',
                              });
                              el?.focus();
                            }, 50);
                          }}
                        >
                          {message}
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
                <button className="primary" onClick={generate}>
                  <WandSparkles size={18} /> Generate filter{' '}
                  <ArrowUpRight size={17} />
                </button>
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
        {view === 'result' && result && (
          <section className="result">
            <small>NATIVE DIABLO IV FILTER</small>
            <h1>Filter ready.</h1>
            <p>
              {build.name} · {build.class} · {result.rules.length} / 25 rules
            </p>
            {build.name.length > 30 && (
              <p className="fine">
                In-game filter name: {[...build.name].slice(0, 30).join('')}.
                Your full build title stays saved here.
              </p>
            )}
            <div className="success">
              <Check size={18} /> Encoding verified by local decode-and-compare.
              Not tested inside the game client.
            </div>
            <textarea
              aria-label="Diablo IV native import code"
              readOnly
              value={result.code}
            />
            <div className="result-tools">
              <button
                className="gold"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(result.code);
                    toast.success('Copied');
                  } catch {
                    toast.error(
                      'Clipboard unavailable. Select and copy the code above.',
                    );
                  }
                }}
              >
                <Copy size={17} /> Copy import code
              </button>
              <button
                onClick={() => download(build.name + '.txt', result.code)}
              >
                <Download size={17} /> Export text
              </button>
              <button className="primary" onClick={() => setView('editor')}>
                Back to Build
              </button>
              <button onClick={save}>Save build</button>
            </div>
            <p className="fine">
              In Diablo IV: open Loot Filter → New Filter → Import. Review the
              rules in game, especially after a patch.
            </p>
            <DropPreview build={build} rules={result.rules} />
            <h2>Every rule, explained.</h2>
            <p className="muted">
              Evaluated in order. The first matching rule determines the
              appearance.
            </p>
            {compiled.warnings.map((w) => (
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
            <small>BUILT FOR THE NEXT DROP</small>
            <h1>Trust the rules.</h1>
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
              loot-filter codes. The editor, imports and saved configurations
              share one build model.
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
              unavailable. Classes and weapon types use the catalog's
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
                D4Guides · Season 14 item references and artwork ↗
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
              Confirm
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </main>
  );
}
