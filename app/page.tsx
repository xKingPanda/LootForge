'use client';
import {
  cachedGuide,
  rememberGuide,
  guideList,
  matchesGuide,
  type GuideInfo,
} from '@/importers/recent-guide';
import { browserBuildKey } from '@/importers/guide-link';
import { companionReady, readGuide } from '@/importers/browser-guide';
import { FirstFilter, BrowserHelp } from '@/components/forge/first-filter';
import { GearPlan } from '@/components/forge/gear-plan';
import { GearUpdate, UpgradeBar } from '@/components/forge/gear-update';
import { readUpgradeDraft, saveUpgradeDraft } from '@/storage/upgrade-draft';
import { lastUpgrade, saveLastUpgrade } from '@/storage/last-upgrade';
import {
  carryCopiedFilters,
  type CopiedFilter,
  copyKey,
  parseCopy,
  storedCopy,
  saveCopiedFilter,
} from '@/storage/copied-filter';
import { Comparison } from '@/components/forge/comparison';
import { refreshBuild } from '@/importers/refresh';
import { matchingBuilds } from '@/importers/resume-guide';
import { parseBuildLink } from '@/importers/paste-link';
import { FarmPanel } from '@/components/forge/farm-panel';
import { carryFarmAccess } from '@/storage/farm-access';
import { Generator, Crest } from '@/components/forge/generator';
import { QuickFilter } from '@/components/forge/quick-filter';
import {
  copyLabel,
  guideTitle,
  strictness,
} from '@/components/forge/guide-labels';
import { BuildCheck } from '@/components/forge/build-check';
import { ReleaseLabel } from '@/components/forge/release-label';
import { BehaviorBadge } from '@/components/forge/behavior-badge';
import {
  importWithVariants,
  resumeProfile,
  savedVariant,
  switchVariant,
} from '@/importers/variants';
import { starterForProfile } from '@/filter/season-start';
import { localProfile, shareGear } from '@/filter/shared-gear';
import { DropColors } from '@/components/forge/colors';
import { reviewBehavior } from '@/filter/review';
import {
  ExportCheck,
  HideSamples,
  StageChanges,
} from '@/components/forge/export-check';
import { newlyHidden } from '@/filter/export-check';
import { stageResets } from '@/filter/stage-changes';
import { archivedGuide, examples } from '@/data/examples';
import { manualRules } from '@/filter/manual';
import { ManualSetup } from '@/components/forge/manual-setup';
import {
  carryManualProgress,
  type checklistStatus,
} from '@/storage/manual-progress';
import { explain } from '@/filter/explain';
import { Armory } from '@/components/forge/equipment';
import { LootPolicy } from '@/components/forge/loot-policy';
import {
  useState,
  useEffect,
  useMemo,
  useRef,
  useCallback,
  useSyncExternalStore,
} from 'react';
import {
  Search,
  Compass,
  RefreshCw,
  ArrowRight,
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
  ClipboardPaste,
  FolderOpen,
  Info,
  SquarePen,
  LoaderCircle,
  X,
  Ellipsis,
  ArrowLeft,
  BookOpen,
  ListChecks,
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
import { partialHighlights } from '@/filter/partial';
import {
  VariantReview,
  variantLabel,
  needsChoice,
} from '@/components/forge/variant-review';
import { compile, hasGearTarget } from '@/filter/compiler';
import { seasonalBuild, seasonalSlot } from '@/filter/seasonal';
import { validatedCode, decode } from '@/filter/codec';
import { parseConfig, download, saveCurrent } from '@/storage/index';
import {
  copyBuild,
  parseSavedBuild,
  serializeSavedBuilds,
  type SavedBuild,
} from '@/storage/saved-builds';
import { PickupKey } from '@/components/forge/pickup-key';
import { provider } from '@/importers/shared';
import type { Build, Rule } from '@/types/index';
function ImportNotes({ notes }: { notes: string[] }) {
  const prefix = 'Seasonal power outside drop rules · ';
  const missing = notes.filter((n) =>
    /^Charm \d+: Missing from source/.test(n),
  );
  notes = [...new Set(notes)].filter(
    (n) =>
      !missing.includes(n) &&
      n !==
        'Multiple variants found. Review the selected variant before continuing.',
  );
  if (missing.length)
    notes.push(
      'No affixes for ' +
        missing
          .map((n) => n.split(':')[0])
          .sort()
          .join(', ') +
        '.',
    );
  const powers = notes.filter((n) => n.startsWith(prefix));
  const other = notes.filter((n) => !n.startsWith(prefix));
  if (!notes.length) return null;
  return (
    <div className="source-notes">
      {other.length > 0 && (
        <ul>
          {other.map((note, i) => (
            <li key={i}>
              {note
                .replace(
                  'Talisman affixes are imported where mapped. Review charm and seal set identities against your planner.',
                  'Check charm and seal sets.',
                )
                .replace('Set contribution: ', '')
                .replace(
                  '. Check this bonus on the item. Only the item identity is filterable.',
                  ' (item only)',
                )}
            </li>
          ))}
        </ul>
      )}
      {powers.length > 0 && (
        <details>
          <summary>Excluded powers · {powers.length}</summary>
          <ul>
            {powers.map((line, i) => {
              const raw = line.slice(prefix.length);
              return (
                <li key={i} title={raw}>
                  {raw.split(' · ').at(-1)}
                </li>
              );
            })}
          </ul>
        </details>
      )}
    </div>
  );
}
function Choice({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string;
  options: {
    value: string;
    label: string;
    disabled?: boolean;
    reason?: string;
  }[];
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
      <SelectContent
        className="popup"
        align="start"
        alignItemWithTrigger={false}
      >
        {options.map((o) => (
          <SelectItem
            key={o.value}
            value={o.value}
            disabled={o.disabled}
            title={o.reason}
          >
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
type HistoryEntry = { build: Build; baseline: Build | null };
function watchCopies(notify: () => void) {
  window.addEventListener('storage', notify);
  window.addEventListener('forge:copied', notify);
  return () => {
    window.removeEventListener('storage', notify);
    window.removeEventListener('forge:copied', notify);
  };
}

function quickCompatible(b: Build) {
  return (
    !!b.stage &&
    b.unmatched !== 'hide' &&
    !compile(b).filter.rules.some((rule) => rule.visibility === 3)
  );
}

export default function Home() {
  const [build, setBuild] = useState<Build | null>(null),
    [baseline, setBaseline] = useState<Build | null>(null),
    [past, setPast] = useState<HistoryEntry[]>([]),
    [future, setFuture] = useState<HistoryEntry[]>([]),
    [library, setLibrary] = useState<SavedBuild[]>([]),
    [view, setView] = useState('editor'),
    [mode, setMode] = useState('manual'),
    [url, setUrl] = useState(''),
    [busy, setBusy] = useState(false),
    [dragging, setDragging] = useState(false),
    [error, setError] = useState(''),
    [confirm, setConfirm] = useState<{
      title: string;
      label: string;
      body: React.ReactNode;
      action: () => void;
      comparison?: { before: Build; after: Build; copy?: CopiedFilter };
      collapseComparison?: boolean;
    } | null>(null),
    [result, setResult] = useState<{
      code: string;
      rules: Rule[];
      partial?: NonNullable<ReturnType<typeof partialHighlights>>;
    } | null>(null),
    [saving, setSaving] = useState('Saved on this device'),
    [storageConflict, setStorageConflict] = useState(false);
  const [copyState, setCopyState] = useState<'idle' | 'copied' | 'failed'>(
    'idle',
  );
  const [savedVersion, setSavedVersion] = useState<Build | null>(null);
  const saved = library.map(({ snapshot, draft }) => draft ?? snapshot);
  const libraryVersion = useRef<string | null>(null);
  const savedNow =
    !!build && savedVersion === build && saved.some((x) => x.id === build.id);
  const [startChoice, setStartChoice] = useState<string | null>(null);
  const copySequence = useRef(0);
  const successfulCopies = useRef(new Map<string, number>());
  const saveTimer = useRef<ReturnType<typeof setTimeout> | undefined>(
    undefined,
  );
  useEffect(
    () => () => {
      clearTimeout(saveTimer.current);
      copySequence.current++;
    },
    [],
  );
  const profileKey = build && copyKey(build);
  const rollback = useMemo(() => build && lastUpgrade(build), [build]);
  const rawCopy = useSyncExternalStore(
    watchCopies,
    () => storedCopy(profileKey),
    () => null,
  );
  const lastCopy = useMemo(
    () => parseCopy(profileKey, rawCopy),
    [profileKey, rawCopy],
  );
  async function copyCode(
    snapshot: Build,
    code: string,
    skipped: string[] = [],
  ) {
    const request = ++copySequence.current;
    setCopyState('idle');
    try {
      await navigator.clipboard.writeText(code);
      const key = copyKey(snapshot);
      if (request <= (successfulCopies.current.get(key) ?? 0)) return;
      successfulCopies.current.set(key, request);
      if (!saveCopiedFilter(snapshot, code, skipped))
        toast.error('Copied, but this device could not remember the filter.');
      window.dispatchEvent(new CustomEvent('forge:copied'));
      if (request !== copySequence.current) return;
      setCopyState('copied');
    } catch {
      if (request === copySequence.current) setCopyState('failed');
    }
  }
  const [guidance, setGuidance] = useState(false);
  const [setupOpen, setSetupOpen] = useState(false);
  const [gearDialog, setGearDialog] = useState<
    'farm' | { slot?: string } | null
  >(null);
  const dismissGuide = () => {
    setGuidance(false);
    try {
      localStorage.setItem('sanctum.firstFilter.v1', 'done');
    } catch {
      /* Keep editing without storage. */
    }
  };
  const importRequest = useRef(0);
  const latest = useRef({ build, view, mode, storageConflict });
  useEffect(() => {
    latest.current = { build, view, mode, storageConflict };
  }, [build, view, mode, storageConflict]);
  const companionAbort = useRef<AbortController | null>(null);
  const [guideTicket, setGuideTicket] = useState('');
  const [delayedTicket, setDelayedTicket] = useState('');
  const canShowGuide = delayedTicket === guideTicket;
  useEffect(() => {
    if (!busy || !guideTicket) return;
    const timeout = setTimeout(() => setDelayedTicket(guideTicket), 8000);
    return () => clearTimeout(timeout);
  }, [busy, guideTicket]);
  const [connected, setConnected] = useState(false);
  useEffect(() => {
    const check = () => setConnected(companionReady());
    check();
    window.addEventListener('focus', check);
    return () => window.removeEventListener('focus', check);
  }, []);
  const slug = browserBuildKey(url);
  const [localGuides, setLocalGuides] = useState<GuideInfo[]>([]);
  const quick =
    mode === 'quick' || mode === 'quickImport' || mode === 'settings';
  const importing = mode === 'import' || mode === 'quickImport';
  useEffect(() => {
    if (
      importing &&
      view === 'editor' &&
      document.activeElement === document.body &&
      window.matchMedia?.('(pointer: fine)').matches
    )
      document.getElementById('build-url')?.focus({ preventScroll: true });
  }, [importing, view]);
  useEffect(() => {
    if (importing && view === 'editor' && error && !busy)
      document.getElementById('build-url')?.focus();
  }, [importing, view, error, busy]);
  useEffect(() => {
    if (!importing) return;
    let active = true;
    const update = () =>
      void guideList()
        .then((items) => {
          if (active) setLocalGuides(items);
        })
        .catch(() => {});
    update();
    window.addEventListener('focus', update);
    return () => {
      active = false;
      window.removeEventListener('focus', update);
    };
  }, [importing]);
  const recentGuide = useMemo(
    () => localGuides.find((g) => matchesGuide(g, url)),
    [url, localGuides],
  );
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
        setGuidance(
          !c &&
            !localStorage.getItem('sanctum.firstFilter.v1') &&
            !localStorage.getItem('sanctum.saved'),
        );
        if (c) {
          const parsed = JSON.parse(c);
          const restored = shareGear(parseConfig(JSON.stringify(parsed.build)));
          setBuild(restored);
          if (!restored.source && !restored.equipment.some(hasTarget))
            setMode('import');
          else if (parsed.quick === true && quickCompatible(restored)) {
            setMode('quick');
            if (parsed.choosing === true) setStartChoice(restored.id);
          }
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
        libraryVersion.current = localStorage.getItem('sanctum.saved');
        const raw = libraryVersion.current || '[]';
        const candidates = JSON.parse(raw);
        if (!Array.isArray(candidates)) throw Error('Invalid saved collection');
        const good: SavedBuild[] = [];
        let rejected = 0;
        for (const value of candidates) {
          try {
            good.push(parseSavedBuild(value));
          } catch {
            rejected++;
          }
        }
        setLibrary(good);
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
        saveCurrent(build, baseline, quick, startChoice === build.id);
        setSaving('Saved on this device');
      } catch {
        setSaving('Autosave unavailable');
        toast.error(
          'Browser storage is full or unavailable. Export your build configuration.',
        );
      }
    });
  }, [build, baseline, storageConflict, quick, startChoice]);
  useEffect(() => {
    const fn = (e: StorageEvent) => {
      if (e.key === 'sanctum.current') setStorageConflict(true);
    };
    window.addEventListener('storage', fn);
    return () => window.removeEventListener('storage', fn);
  }, []);
  const edit = (next: Build) => {
    if (!build) return;
    setStartChoice(null);
    setPast((p) => [...p.slice(-79), { build, baseline }]);
    setFuture([]);
    setBuild(
      next.stage && next.unmatched === 'hide' && !hasGearTarget(next)
        ? { ...next, unmatched: 'show' }
        : next,
    );
    setResult(null);
    setError('');
  };
  const undo = useCallback(() => {
    if (!build || !past.length) return;
    setFuture((f) => [{ build, baseline }, ...f]);
    const previous = past.at(-1)!;
    setBuild(previous.build);
    setBaseline(previous.baseline);
    setUrl(previous.build.source || '');
    setPast((p) => p.slice(0, -1));
    setResult(null);
  }, [build, baseline, past]);
  const redo = useCallback(() => {
    if (!build || !future.length) return;
    setPast((p) => [...p, { build, baseline }]);
    setBuild(future[0].build);
    setBaseline(future[0].baseline);
    setUrl(future[0].build.source || '');
    setFuture((f) => f.slice(1));
    setResult(null);
  }, [build, baseline, future]);
  useEffect(() => {
    const fn = (e: KeyboardEvent) => {
      if (
        (e.ctrlKey || e.metaKey) &&
        view === 'editor' &&
        mode === 'manual' &&
        !confirm &&
        !setupOpen &&
        !gearDialog &&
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
  }, [undo, redo, view, confirm, mode, setupOpen, gearDialog]);
  const behavior = useMemo(
    () => (build ? reviewBehavior(build) : null),
    [build],
  );
  const compiled = useMemo(() => (build ? compile(build) : null), [build]);
  const partial = useMemo(
    () => (build && compiled?.errors.length ? partialHighlights(build) : null),
    [build, compiled],
  );
  const matchesCopy = useMemo(() => {
    if (!lastCopy || !compiled || (compiled.errors.length && !partial))
      return false;
    try {
      return (
        lastCopy.code === validatedCode(partial?.filter ?? compiled.filter) &&
        JSON.stringify(lastCopy.skipped) ===
          JSON.stringify(partial?.skipped ?? [])
      );
    } catch {
      return false;
    }
  }, [compiled, partial, lastCopy]);
  const presentExport = (source: Build, output: NonNullable<typeof result>) => {
    if (guidance) dismissGuide();
    setError('');
    setStartChoice(null);
    setResult(output);
    if (mode !== 'quick') setView('result');
    void copyCode(source, output.code, output.partial?.skipped);
  };
  const reviewIssue = (message: string) => {
    const slot = build?.equipment.find((s) => message.startsWith(s.slot + ':'));
    if (slot?.unresolved.some(needsChoice)) {
      const panel = document.querySelector<HTMLElement>('.variant-review');
      if (panel) {
        (panel.querySelector<HTMLElement>('select,button') || panel).focus();
        panel.scrollIntoView({ block: 'center' });
        return;
      }
    }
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
        setConfirm({
          title: 'Copy a filter that hides loot?',
          label: 'Copy filter',
          body: (
            <>
              <span className="hide-names">
                {hides.map((r) => r.name).join(', ')}
              </span>
              <HideSamples build={build} code={code} />
              Hide is experimental. Keep Show active during play.
            </>
          ),
          action: () => generate(true),
        });
        return;
      }
      presentExport(build, { code, rules });
    } catch (e) {
      setError((e as Error).message);
    }
  };
  if (!build || !compiled)
    return (
      <div className="loading">
        <Shield /> Loading Loot Forge…
      </div>
    );
  const persist = (list: SavedBuild[]) => {
    try {
      if (
        latest.current.storageConflict ||
        localStorage.getItem('sanctum.saved') !== libraryVersion.current
      ) {
        toast.error(
          'Another tab changed your builds. Export your changes before reloading.',
        );
        return false;
      }
      const raw = serializeSavedBuilds(list);
      localStorage.setItem('sanctum.saved', raw);
      libraryVersion.current = raw;
      setLibrary(list);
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
    if (
      persist([
        ...library.filter((s) => s.snapshot.id !== build.id),
        { snapshot: build },
      ])
    ) {
      if (!build.source) setBaseline(build);
      clearTimeout(saveTimer.current);
      setSavedVersion(build);
      saveTimer.current = setTimeout(() => setSavedVersion(null), 2200);
      return true;
    }
  };
  const preserveCurrent = (savedOnly = false) => {
    if (latest.current.storageConflict || latest.current.build !== build)
      return false;
    const entry = library.find((s) => s.snapshot.id === build.id);
    if (!entry)
      return (
        savedOnly || !(originalSlots || build.source || loadedFile) || save()
      );
    const current = JSON.stringify(build);
    if (current === JSON.stringify(entry.draft ?? entry.snapshot)) return true;
    const draft =
      current === JSON.stringify(entry.snapshot) ? undefined : build;
    return persist(library.map((s) => (s === entry ? { ...s, draft } : s)));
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
  const load = (b: Build, preferQuick = false) => {
    if (latest.current.storageConflict || latest.current.build !== build)
      return false;
    if (b.id === build.id) {
      cancelImport();
      setView('editor');
      return true;
    }
    if (!preserveCurrent()) {
      setError(
        'Could not save your changes. Export a backup before switching.',
      );
      return false;
    }
    resetImportContext();
    b = resumeProfile(b, [build, ...saved]);
    if (preferQuick && quickCompatible(b)) setMode('quick');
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
    return true;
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
      journey: undefined,
    };
    edit(build.stage ? applyStage(next, build.stage) : next);
    setLoadedFile('');
    setUrl('');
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
    storeCopy = false,
    updating = false,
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
    if (updating) {
      const unchanged = () =>
        latest.current.build === build &&
        latest.current.mode === mode &&
        latest.current.view === view &&
        !latest.current.storageConflict;
      if (!unchanged())
        throw Error(
          'This build changed during refresh. Try again from the current version.',
        );
      const { build: next, notes } = refreshBuild(
        build,
        r.build,
        baseline ?? undefined,
      );
      const checked = parseConfig(JSON.stringify(next));
      if (compiled.errors.length === 0 && compile(checked).errors.length)
        notes.unshift(
          'This update blocks full export. Review the flagged slots before copying.',
        );
      setConfirm({
        title: 'Review guide update',
        label: 'Apply update',
        comparison: { before: build, after: checked },
        body: (
          <>
            <span>
              The current build will be saved separately before applying this
              update.
            </span>
            {notes.map((n, i) => (
              <span className="refresh-note" key={i}>
                {n}
              </span>
            ))}
          </>
        ),
        action: () => {
          if (!unchanged()) {
            setError('This build changed. Refresh again.');
            return;
          }
          const backup = {
            ...copyBuild(build),
            name: 'Before refresh · ' + build.name.slice(0, 180),
          };
          try {
            const originals = JSON.parse(
              localStorage.getItem('sanctum.baselines') || '{}',
            );
            originals[backup.id] = baseline ?? build;
            localStorage.setItem(
              'sanctum.baselines',
              JSON.stringify(originals),
            );
          } catch {
            setError(
              'Could not back up the original guide. Your build has not changed.',
            );
            return;
          }
          if (!persist([...library, { snapshot: backup }])) return;
          const transfers = [checked, backup].flatMap((destination) => [
            carryCopiedFilters(build, destination),
            carryManualProgress(build, destination),
            carryFarmAccess(build, destination),
          ]);
          if (transfers.includes(false))
            toast.error(
              'Some copies, checklists or farming settings could not be saved.',
            );
          edit(checked);
          setBaseline(applyStage(r.build, 'starter'));
          setUrl(checked.source || '');
          setLoadedFile('');
          setMode(quick && quickCompatible(checked) ? 'quick' : 'manual');
          setView('editor');
          void rememberGuide(sourceUrl, checked.name, data, variant).catch(() =>
            toast.error(
              'Your build was updated, but the guide cache could not be saved.',
            ),
          );
          toast.success(
            'Guide updated. The previous version is in Saved builds.',
          );
        },
      });
      return;
    }
    const imported = applyStage(r.build, 'starter');
    if (!preserveCurrent())
      throw Error(
        'Could not save your current build. Export a backup before switching.',
      );
    if (storeCopy)
      void rememberGuide(sourceUrl, imported.name, data, variant).catch(() =>
        toast.error(
          'Imported, but the local copy could not be saved. Check browser storage.',
        ),
      );
    edit(imported);
    setBaseline(imported);
    setUrl(imported.source || '');
    const startQuick = !!sourceUrl || guidance;
    if (!startQuick)
      setTimeout(() =>
        document.querySelector<HTMLElement>('.stage-options summary')?.focus(),
      );
    if (startQuick) setStartChoice(imported.id);
    setMode(startQuick ? 'quick' : 'manual');
    if (startQuick && guidance) dismissGuide();
    setError('');
    setDragging(false);
    setView('editor');
  };
  const importBuild = async (
    example?: (typeof examples)[number],
    intent: 'local' | 'fresh' | 'refresh' = 'local',
    originalUrl = url,
  ) => {
    const url = originalUrl;
    const slug = browserBuildKey(url);
    const updating =
      intent === 'refresh' && !!build.source && url === build.source;
    const request = ++importRequest.current;
    setError('');
    try {
      setBusy(true);
      const local =
        !example &&
        intent === 'local' &&
        (await cachedGuide(url).catch(() => undefined));
      if (request !== importRequest.current) return;
      if (local) {
        applyImport(local.payload, local.variant, url);
        setLoadedFile('');
        return;
      }
      if (
        !example &&
        slug &&
        (companionReady() || location.hostname === '127.0.0.1')
      ) {
        setBusy(true);
        const controller = new AbortController();
        companionAbort.current = controller;
        const payload = companionReady()
          ? await readGuide(url, slug, controller.signal)
          : await (async () => {
              const ticket = crypto.randomUUID();
              setGuideTicket(ticket);
              const response = await fetch('/api/guide', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ url, ticket }),
                signal: controller.signal,
              }).finally(() =>
                setGuideTicket((current) =>
                  current === ticket ? '' : current,
                ),
              );
              if (response.status === 503 || response.status === 404)
                return null;
              const result = await response.json();
              if (!response.ok || result.payload?.guideSlug !== slug)
                throw Error(
                  result.error || 'The guide did not match your link.',
                );
              return result.payload;
            })();
        if (payload) {
          if (request !== importRequest.current) return;
          applyImport(
            provider(url) === 'mobalytics'
              ? payload
              : provider(url) === 'infinitybuilds'
                ? (payload as { gear: unknown }).gear
                : (payload as { html: string }).html,
            undefined,
            url,
            false,
            true,
            updating,
          );
          if (!updating) setLoadedFile('');
          return;
        }
        if (request !== importRequest.current) return;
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
      applyImport(
        d.payload,
        d.variant,
        example ? 'https://' + example.provider.toLowerCase() + '.gg/' : url,
        !!example,
        !example,
        updating,
      );
      if (!updating) setLoadedFile('');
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
        const backup = parseConfig(text);
        const exists =
          build.id === backup.id || saved.some((s) => s.id === backup.id);
        if (load(exists ? copyBuild(backup) : backup))
          toast.success('Build configuration imported.');
      } else {
        applyImport(text, undefined, '');
        setLoadedFile(file.name);
      }
    } catch (e) {
      if (request === importRequest.current) setError((e as Error).message);
    } finally {
      if (request === importRequest.current) setBusy(false);
    }
  };
  const variantBuild = (
    v: NonNullable<Build['variants']>['entries'][number],
  ) => (v.id === build.variants?.activeId ? build : v.build);
  const variantTitle = (
    v: NonNullable<Build['variants']>['entries'][number],
  ) => {
    const target = variantBuild(v);
    const label =
      target &&
      !hasGearTarget(target) &&
      seasonalBuild(target).equipment.some((s) => s.enabled && hasTarget(s))
        ? v.name + ' · Talismans only'
        : variantLabel(target, v.name);
    return target &&
      build.variants?.entries.some(
        (e) => e.build && e.build.class !== target.class,
      )
      ? label + ' · ' + target.class
      : label;
  };
  const changeVariant = (id: string, prepared?: Build) => {
    try {
      const selected = switchVariant(build, id);
      if (selected === build) return;
      const savedProfile = savedVariant(build, id, saved);
      const starter =
        !savedProfile && build.stage
          ? (prepared ?? starterForProfile(baseline, selected))
          : undefined;
      const profile = {
        ...(savedProfile ? localProfile(savedProfile) : (starter ?? selected)),
        variants: selected.variants,
      };
      const next = shareGear(
        build.stage && (!profile.stage || starter)
          ? applyStage(
              profile,
              build.stage,
              build.unmatched === 'dim' ? 'dim' : 'show',
            )
          : profile,
      );
      const hides =
        next.unmatched === 'hide' ||
        compile(next).filter.rules.some((r) => r.enabled && r.visibility === 3);
      const apply = () => {
        if (!preserveCurrent(true)) return;
        if (quick && hides) setMode('manual');
        edit(next);
        if (starter) setBaseline(starter);
        setView('editor');
        if (!hides && build.unmatched === 'hide' && next.unmatched === 'show')
          toast(
            'Other gear stays visible in this profile. Your previous profile keeps its Hide settings.',
          );
      };
      if (hides) {
        setConfirm({
          title: 'Switch to a profile that hides loot?',
          label: 'Switch profile',
          body: (
            <>
              <span>
                {next.variant || next.name} has its own Hide settings. Review
                them before copying.
              </span>
              <StageChanges changes={newlyHidden(build, next)} />
            </>
          ),
          comparison: { before: build, after: next },
          collapseComparison: true,
          action: apply,
        });
        return;
      }
      apply();
    } catch (e) {
      setError((e as Error).message);
    }
  };
  const archive = error && importing ? archivedGuide(url) : undefined;
  const hideCount = compiled.filter.rules.filter(
    (r) => r.visibility === 3,
  ).length;
  const originalSlots = build.equipment.filter(
    (s) => s.enabled && hasTarget(s),
  ).length;
  const active = seasonalBuild(build);
  const configured = active.equipment.filter(
    (s) => s.enabled && hasTarget(s),
  ).length;
  const setupFilter = partial?.filter ?? compiled.filter;
  const draft = readUpgradeDraft(build);
  const reviewUndo = () => {
    const before = rollback?.restore();
    if (!rollback || !before)
      return toast.error('The previous upgrade no longer matches this build.');
    setConfirm({
      title: 'Undo the last upgrade?',
      body:
        'Restore the previous targets for ' +
        rollback.names.join(', ') +
        '. This changes Loot Forge only. Copy the restored filter or update your manual rules separately.',
      label: 'Restore targets',
      comparison: { before: build, after: before },
      collapseComparison: true,
      action: () => {
        if (!rollback.restore())
          return toast.error('The saved upgrade changed. Reopen your build.');
        edit(before);
        setView('editor');
      },
    });
  };
  const upgradeBar = (manual?: ReturnType<typeof checklistStatus>) =>
    build.stage &&
    configured > 0 && (
      <UpgradeBar
        manual={manual}
        recent={rollback?.names}
        draft={draft}
        onRevert={rollback ? reviewUndo : undefined}
        build={build}
        saved={lastCopy}
        matches={matchesCopy}
        blocked={!!compiled.errors.length && !partial}
        disabled={busy || storageConflict}
        onOpen={() => setGearDialog({})}
        onCompare={() =>
          lastCopy &&
          setConfirm({
            title: 'Changes since copy',
            body: 'Last successful copy → current filter',
            label: 'Done',
            comparison: {
              before: lastCopy.build,
              after: build,
              copy: lastCopy,
            },
            action: () => {},
          })
        }
      />
    );
  const cleanCopy =
    copyState === 'copied' &&
    matchesCopy &&
    !rollback &&
    !draft.length &&
    !lastCopy?.skipped.length;
  const setupButton =
    configured && (!compiled.errors.length || partial) ? (
      <button
        className="manual-trigger"
        aria-haspopup="dialog"
        onClick={() => setSetupOpen(true)}
        disabled={busy || storageConflict}
      >
        <ListChecks size={18} aria-hidden="true" /> Set up by hand
      </button>
    ) : null;

  const keepSlots = build.equipment
    .filter((s) => s.behavior === 'highlight')
    .map((s) => s.slot);
  const reviewChange = (next: Build, reset = false) => {
    const changes = newlyHidden(build, next);
    const replaced = stageResets(build, next);
    if (
      !reset &&
      !replaced.length &&
      (changes?.length === 0 ||
        (!changes && next.unmatched !== 'hide' && !hideCount))
    ) {
      edit(next);
      return;
    }
    setConfirm({
      title: reset
        ? 'Remove keep-visible exceptions?'
        : replaced.length
          ? 'Replace custom settings?'
          : 'Review what could disappear',
      label: reset ? 'Remove exceptions' : 'Apply change',
      comparison: { before: build, after: next },
      collapseComparison:
        !!replaced.length &&
        changes?.length === 0 &&
        !hideCount &&
        next.unmatched === 'show',
      body: (
        <>
          {reset && (
            <span>
              Use the normal filter rules for {keepSlots.join(', ')}. Other
              settings stay the same.
            </span>
          )}
          {!!replaced.length && (
            <span>
              Switching to{' '}
              {quick ? strictness(next.stage, next.preset) : next.preset} will
              replace your settings for {replaced.join(', ')}. Cancel to keep
              them.
            </span>
          )}
          <StageChanges changes={changes} />
        </>
      ),
      action: () => edit(next),
    });
  };
  const cancelImport = () => {
    importRequest.current++;
    companionAbort.current?.abort();
    setBusy(false);
    setDragging(false);
    setError('');
    setUrl(build.source || '');
    setMode(quick ? 'quick' : 'manual');
  };
  const switching = !!(originalSlots || build.source || loadedFile);
  const resumes = importing && url ? matchingBuilds(url, build, saved) : [];
  const resumeBuild = (candidate: Build) => {
    if (storageConflict || busy) return;
    if (candidate === build) return cancelImport();
    load(candidate, quick || !switching);
  };
  const openLink = (text = url, pasted = false) => {
    if (busy || storageConflict) return;
    const parsed = parseBuildLink(text);
    if ('error' in parsed) {
      if (pasted) setUrl('');
      setError(parsed.error);
      return;
    }
    const link = parsed.url;
    setUrl(link);
    setError('');
    const existing = matchingBuilds(link, build, saved);
    if (!existing.length) return void importBuild(undefined, 'local', link);
    if (existing.length === 1) return resumeBuild(existing[0]);
    setTimeout(() =>
      document
        .querySelector<HTMLButtonElement>('.resume-choices button')
        ?.focus(),
    );
  };
  const pasteLink = async () => {
    const input = document.querySelector<HTMLInputElement>('#build-url');
    try {
      const text = await navigator.clipboard.readText();
      if (input?.isConnected && !input.value && !input.disabled)
        openLink(text, true);
    } catch {
      if (input?.isConnected && !input.value && !input.disabled) {
        setError('Paste the link directly into the field.');
        input.focus();
      }
    }
  };
  const changeBuild = () => {
    setResult(null);
    setError('');
    setMode('quickImport');
    setUrl('');
    setTimeout(() => document.getElementById('build-url')?.focus());
  };
  const stopImport = () => {
    importRequest.current++;
    companionAbort.current?.abort();
    setBusy(false);
  };
  const openEditor = (issue?: string) => {
    setMode('manual');
    setView('editor');
    if (issue) setTimeout(() => reviewIssue(issue));
    else
      setTimeout(() => {
        mainRef.current?.focus({ preventScroll: true });
        mainRef.current?.scrollIntoView?.({ block: 'start' });
      });
  };
  const confirmPartial = () => {
    if (!partial) return;
    setConfirm({
      title: 'Copy partial highlights?',
      label: 'Copy partial filter',
      body:
        'No drops hidden or dimmed. Skipped slots · ' +
        partial.skipped.join(', ') +
        '. Your full build stays editable.',
      action: () => {
        try {
          presentExport(build, {
            code: validatedCode(partial.filter),
            rules: partial.filter.rules,
            partial,
          });
        } catch (e) {
          setError((e as Error).message);
        }
      },
    });
  };
  const linkAction = busy
    ? 'Stop import'
    : url
      ? 'Import build'
      : 'Paste build link';
  const home =
    view === 'editor' && importing && (!switching || mode === 'quickImport');
  const flow = home || (view === 'editor' && mode === 'quick');
  const quickReady =
    !!configured && !!build.stage && build.unmatched !== 'hide' && !hideCount;
  const openCurrent = () => {
    if (busy) return;
    setResult(null);
    if (!switching) setMode('import');
    else if (quickReady || mode === 'settings') setMode('quick');
    setView('editor');
  };
  const refreshGuide =
    build.stage &&
    build.source?.startsWith('https://') &&
    (busy ? (
      <span aria-live="polite">
        Fetching guide…{' '}
        {canShowGuide && guideTicket && (
          <button
            onClick={() =>
              void fetch('/api/show-guide', {
                method: 'POST',
                headers: {
                  'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                  ticket: guideTicket,
                }),
              }).catch(() => toast.error('Open Brave from your taskbar.'))
            }
          >
            Show guide
          </button>
        )}{' '}
        <button onClick={cancelImport}>Cancel refresh</button>
      </span>
    ) : (
      <button
        disabled={storageConflict}
        onClick={() => {
          setGearDialog(null);
          void importBuild(undefined, 'refresh', build.source);
        }}
      >
        <RefreshCw size={14} aria-hidden="true" /> Refresh guide
      </button>
    ));
  const farmButton =
    build.stage &&
    (configured > 0 ||
      active.equipment.some((s) => s.paused && hasTarget(s))) ? (
      <button
        type="button"
        className="farm-trigger"
        disabled={busy || storageConflict}
        aria-haspopup="dialog"
        onClick={() => setGearDialog('farm')}
      >
        <Compass size={17} aria-hidden="true" /> Where to farm
      </button>
    ) : null;
  const ImportContainer = switching && !home ? 'dialog' : 'div';
  return (
    <main
      className={
        flow ? 'forge-flow' : quick && view === 'editor' ? 'forge-quick' : ''
      }
      ref={mainRef}
      tabIndex={-1}
      aria-label={
        view === 'result'
          ? 'Generated filter'
          : view === 'editor'
            ? flow
              ? 'Loot filter generator'
              : quick
                ? 'Quick start'
                : 'Build editor'
            : view === 'saved'
              ? 'Saved builds'
              : 'About Loot Forge'
      }
    >
      <header>
        {flow ? (
          switching && (
            <button
              className="flow-icon"
              aria-label={home ? 'Cancel' : 'Change build'}
              title={home ? 'Cancel' : 'Change build'}
              onClick={home ? cancelImport : changeBuild}
            >
              <ArrowLeft size={21} />
            </button>
          )
        ) : (
          <button
            className="brand bare"
            onClick={openCurrent}
            disabled={busy}
            aria-label="Loot Forge"
          >
            <span className="forge-sigil" aria-hidden="true" /> Loot Forge
          </button>
        )}
        <nav aria-label="Main">
          {[
            ['editor', 'Build editor'],
            ['saved', 'Saved builds'],
            ['about', 'About'],
          ].map(([v, label]) => (
            <button
              aria-current={
                view === v && !((quick || home) && v === 'editor')
                  ? 'page'
                  : undefined
              }
              className={
                'nav-button ' +
                (view === v && !((quick || home) && v === 'editor')
                  ? 'active'
                  : '')
              }
              key={v}
              title={flow ? label : undefined}
              aria-label={flow ? label : undefined}
              onClick={() => {
                if (busy) stopImport();
                if (v === 'editor' && (quick || home)) setMode('manual');
                setView(v);
              }}
            >
              {flow ? (
                <>
                  {v === 'editor' ? (
                    <SquarePen size={19} />
                  ) : v === 'saved' ? (
                    <FolderOpen size={21} />
                  ) : (
                    <Info size={19} />
                  )}
                  <span className="sr-only">{label}</span>
                </>
              ) : (
                label
              )}
              {!flow && v === 'saved' && saved.length > 0 && (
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
            {importing && (
              <ImportContainer
                className={home ? 'flow-input' : 'import-layout landing'}
                aria-label="Import a build"
                ref={(node: HTMLDialogElement | HTMLDivElement | null) => {
                  if (node && 'showModal' in node && !node.open)
                    node.showModal();
                }}
                onKeyDown={(e) => {
                  if (home && e.key === 'Escape') {
                    if (busy) stopImport();
                    else if (switching) cancelImport();
                  }
                }}
                onCancel={() => {
                  cancelImport();
                }}
              >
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
                    <output className="drop-overlay">Drop saved HTML</output>
                  )}
                  {home ? (
                    <>
                      <Crest />
                      <h1>Loot Forge</h1>
                    </>
                  ) : (
                    <h1>Import another build</h1>
                  )}
                  <div className="link-field" aria-busy={busy}>
                    {busy ? (
                      <LoaderCircle
                        className="flow-spin"
                        size={20}
                        aria-label="Reading build"
                      />
                    ) : (
                      <Link2 size={20} />
                    )}
                    <input
                      id="build-url"
                      aria-label="Build link"
                      aria-describedby={
                        error ? 'validation-summary' : 'build-providers'
                      }
                      disabled={busy}
                      type="url"
                      spellCheck={false}
                      autoCapitalize="none"
                      enterKeyHint="go"
                      autoComplete="off"
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
                          e.preventDefault();
                          if (!e.repeat) openLink();
                        }
                      }}
                      onPaste={(e) => {
                        e.preventDefault();
                        openLink(e.clipboardData.getData('text/plain'), true);
                      }}
                      value={url}
                      onChange={(e) => {
                        setError('');
                        setUrl(e.target.value.trim());
                      }}
                      placeholder="Paste a build link"
                    />
                    <button
                      className={busy ? 'flow-icon' : 'gold'}
                      disabled={!busy && storageConflict}
                      onClick={
                        busy ? stopImport : url ? () => openLink() : pasteLink
                      }
                      aria-label={linkAction}
                      title={linkAction}
                    >
                      {busy ? (
                        <X size={20} />
                      ) : url ? (
                        <ArrowRight size={20} />
                      ) : (
                        <ClipboardPaste size={20} />
                      )}
                    </button>
                  </div>
                  {resumes.length > 0 && !busy && (
                    <section
                      className="resume-guide"
                      aria-label="Continue a build"
                    >
                      <div className="resume-choices">
                        {resumes.map((candidate) => {
                          const pins = candidate.equipment.filter(
                            (s) => s.enabled && s.stageOverride,
                          );
                          const label = (
                            <>
                              <strong>
                                {candidate.name}
                                {candidate === build && ' · Current'}
                              </strong>
                              <span>
                                {[
                                  candidate.variant,
                                  candidate.preset,
                                  candidate.season,
                                  pins.length ? pins.length + ' pinned' : '',
                                  candidate.unmatched === 'hide'
                                    ? 'Hide active'
                                    : '',
                                ]
                                  .filter(Boolean)
                                  .join(' · ')}
                              </span>
                            </>
                          );
                          return resumes.length === 1 ? (
                            <div key={candidate.id}>{label}</div>
                          ) : (
                            <button
                              key={candidate.id}
                              disabled={storageConflict}
                              onClick={() => resumeBuild(candidate)}
                            >
                              {label}
                            </button>
                          );
                        })}
                      </div>
                      <button
                        disabled={storageConflict}
                        onClick={() => void importBuild(undefined, 'fresh')}
                      >
                        Start fresh from site
                      </button>
                    </section>
                  )}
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
                          Open archived {archive.name}
                        </button>
                      )}
                    </p>
                  )}
                  {(slug || recentGuide) && (busy || !resumes.length) && (
                    <div className="guide-help">
                      {recentGuide && !busy ? (
                        <div className="guide-ready">
                          Local copy from{' '}
                          {new Date(recentGuide.time).toLocaleString(
                            undefined,
                            { dateStyle: 'short', timeStyle: 'short' },
                          )}{' '}
                          <button
                            onClick={() => void importBuild(undefined, 'fresh')}
                          >
                            Get latest from site
                          </button>
                        </div>
                      ) : busy ? (
                        <div>
                          {canShowGuide && guideTicket && (
                            <button
                              onClick={() =>
                                void fetch('/api/show-guide', {
                                  method: 'POST',
                                  headers: {
                                    'Content-Type': 'application/json',
                                  },
                                  body: JSON.stringify({ ticket: guideTicket }),
                                }).catch(() =>
                                  toast.error(
                                    'Open the minimized Brave window from your taskbar.',
                                  ),
                                )
                              }
                            >
                              Show guide
                            </button>
                          )}
                        </div>
                      ) : error ? (
                        <BrowserHelp connected={connected} />
                      ) : null}
                    </div>
                  )}
                  <span id="build-providers" className="sr-only">
                    Maxroll, D4Builds, Mobalytics, Icy Veins, InfinityBuilds
                  </span>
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
                </section>
                <details className="more-imports">
                  <summary
                    aria-label="More import options"
                    title="More import options"
                  >
                    <Ellipsis size={24} />
                  </summary>
                  <div className="import-options">
                    <button
                      disabled={busy}
                      onClick={() =>
                        document.getElementById('html-file')?.click()
                      }
                    >
                      Open saved HTML
                    </button>
                    <button onClick={cancelImport}>
                      {switching ? 'Cancel' : 'Build manually'}
                    </button>
                  </div>
                  {localGuides.length > 0 && (
                    <details className="library">
                      <summary>
                        Local imports <span>{localGuides.length} saved</span>
                      </summary>
                      <p className="fine">
                        Original guides. For your edits, open Saved builds.
                      </p>
                      <div className="examples-list">
                        {localGuides.map((g) => (
                          <button
                            key={g.key}
                            disabled={busy}
                            onClick={(e) => {
                              setError('');
                              setUrl(g.url);
                              e.currentTarget
                                .closest('details')
                                ?.removeAttribute('open');
                              document.getElementById('build-url')?.focus();
                            }}
                          >
                            <strong>{g.name}</strong>
                            <small>{new URL(g.url).hostname}</small>
                            <span>{new Date(g.time).toLocaleDateString()}</span>
                          </button>
                        ))}
                      </div>
                    </details>
                  )}
                  <details className="library">
                    <summary>
                      Offline examples <span>{examples.length}</span>
                    </summary>
                    <div className="examples-list">
                      {examples.map((e) => (
                        <button
                          key={e.id}
                          disabled={busy}
                          onClick={() => void importBuild(e)}
                        >
                          <strong>{e.name}</strong>
                          <small>{e.hero}</small>
                          <small>{e.provider}</small>
                          <span>{e.variants} variants</span>
                        </button>
                      ))}
                    </div>
                  </details>
                </details>
              </ImportContainer>
            )}
            {!importing && error && (
              <div
                id="validation-summary"
                tabIndex={-1}
                role="alert"
                className="error"
              >
                {error}
              </div>
            )}
            {quick && busy && !importing && (
              <div className="quick-refresh">{refreshGuide}</div>
            )}
            {mode === 'quick' && (
              <Generator
                build={build}
                disabled={busy || storageConflict}
                saving={saving}
                state={result ? copyState : 'ready'}
                code={result?.code}
                profileName={variantTitle}
                onProfile={changeVariant}
                onGenerate={partial ? confirmPartial : () => generate()}
                onSettings={() => {
                  setResult(null);
                  setMode('settings');
                }}
                onReview={() => openEditor(compiled.errors[0])}
                onDetails={() => setView('result')}
                onSetup={() => setSetupOpen(true)}
              />
            )}
            {mode === 'settings' && (
              <>
                <button className="back-generator" onClick={openCurrent}>
                  <ArrowLeft size={16} /> Generator
                </button>
                <QuickFilter
                  farmButton={farmButton}
                  build={build}
                  disabled={busy || storageConflict}
                  saving={saving}
                  profileName={variantTitle}
                  progress={upgradeBar}
                  onPersonalize={() => setGearDialog({})}
                  returning={!!lastCopy || !!draft.length || !!rollback}
                  recent={rollback?.names}
                  onProfile={changeVariant}
                  offerStart={startChoice === build.id && !lastCopy}
                  onChoose={(next) => {
                    if (next.journey?.starter && next.variants) {
                      changeVariant(next.variants.activeId, next);
                      return;
                    }
                    if (next !== build) {
                      if (!preserveCurrent(true)) return;
                      edit(next);
                      setBaseline(next);
                    }
                    setStartChoice(null);
                  }}
                  onVisibility={(unmatched) =>
                    reviewChange({ ...build, unmatched })
                  }
                  onStage={(id) =>
                    reviewChange(applyStage(build, id, build.unmatched))
                  }
                  onEditor={() => openEditor()}
                  onReview={() => openEditor(compiled.errors[0])}
                  onCopy={partial ? confirmPartial : () => generate()}
                  onSetup={() => setSetupOpen(true)}
                  onImport={changeBuild}
                  notes={
                    <ImportNotes
                      notes={[...build.warnings, ...compiled.warnings]}
                    />
                  }
                />
              </>
            )}
            {!quick && (mode !== 'import' || switching) && (
              <>
                <div className="editor-layout">
                  <section>
                    <div
                      className="section-heading"
                      data-wide-title={build.name.length > 20}
                    >
                      <div>
                        <BuildTitle
                          value={build.name}
                          onChange={(name) => edit({ ...build, name })}
                        />
                      </div>
                      <div className="history">
                        <button
                          aria-label="Save build"
                          title="Save build"
                          data-saved={savedNow}
                          onClick={save}
                        >
                          {savedNow ? <Check size={16} /> : <Save size={16} />}
                          <span aria-live="polite">
                            {savedNow ? 'Saved' : 'Save'}
                          </span>
                        </button>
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
                      <section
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
                                {v.id === build.variants!.activeId && (
                                  <Check size={14} aria-hidden="true" />
                                )}
                                {variantTitle(v)}
                                {variantBuild(v)?.equipment.some(
                                  (s) =>
                                    s.enabled &&
                                    seasonalSlot(s).unresolved.length > 0,
                                ) && (
                                  <span
                                    className="review-mark"
                                    aria-label="Needs review"
                                  >
                                    !
                                  </span>
                                )}
                              </button>
                            ))}
                          </fieldset>
                        ) : (
                          <Choice
                            label="Build variant"
                            value={build.variants.activeId}
                            options={build.variants.entries.map((v) => ({
                              value: v.id,
                              label: variantTitle(v),
                              disabled: !v.build,
                              reason: v.error,
                            }))}
                            onChange={changeVariant}
                          />
                        )}
                      </section>
                    )}
                    {guidance && !!configured && build.stage && (
                      <FirstFilter
                        key={build.id}
                        blocked={!!compiled.errors.length}
                        partial={!!partial}
                        hidden={hideCount > 0}
                        review={() => reviewIssue(compiled.errors[0])}
                        dismiss={dismissGuide}
                      />
                    )}
                    {(lastCopy || draft.length > 0 || rollback) && upgradeBar()}
                    <VariantReview build={build} onChange={reviewChange} />
                    {build.variants && !configured && (
                      <div className="empty-profile">
                        No gear in this variant.{' '}
                        <button
                          onClick={() =>
                            document
                              .querySelector<HTMLInputElement>(
                                '.unified-search input',
                              )
                              ?.focus()
                          }
                        >
                          Add gear
                        </button>
                      </div>
                    )}
                    <div className="build-controls compact-header-controls">
                      <Choice
                        label="Character class"
                        value={build.class}
                        options={options(classes)}
                        onChange={(cls) =>
                          originalSlots && cls !== build.class
                            ? setConfirm({
                                title: 'Replace this loadout?',
                                label: 'Replace loadout',
                                body: 'Changing class clears the current equipment and build variants. Saved builds stay available.',
                                action: () => changeClass(cls),
                              })
                            : changeClass(cls)
                        }
                      />
                      <details className="stage-options">
                        <summary title="Gear progression">
                          Gear stage{' '}
                          <strong>
                            {stages.find((x) => x.id === build.stage)?.label ||
                              build.preset}
                          </strong>
                        </summary>
                        <fieldset className="stage-picker">
                          <legend>
                            Custom item stages and keep-visible choices stay in
                            this variant. Other targets follow the build stage.
                          </legend>
                          <div className="stage-row">
                            {stages.map((stage) => (
                              <label key={stage.id}>
                                <input
                                  type="radio"
                                  name="stage"
                                  value={stage.id}
                                  checked={build.stage === stage.id}
                                  onChange={() =>
                                    reviewChange(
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
                              ?.description ||
                              'Legacy preset · ' + build.preset}
                          </p>
                        </fieldset>
                        {keepSlots.length > 0 && (
                          <div className="kept-slots">
                            <span>Keep visible · {keepSlots.join(', ')}</span>
                            <button
                              type="button"
                              onClick={() =>
                                reviewChange(
                                  {
                                    ...build,
                                    equipment: build.equipment.map((s) => {
                                      if (s.behavior !== 'highlight') return s;
                                      const { behavior: _behavior, ...slot } =
                                        s;
                                      return slot;
                                    }),
                                  },
                                  true,
                                )
                              }
                            >
                              Reset exceptions
                            </button>
                          </div>
                        )}
                      </details>
                      {build.stage && (
                        <div className="misses">
                          <span>Other gear</span>
                          {(['show', 'dim', 'hide'] as const).map((v) => (
                            <button
                              key={v}
                              disabled={v === 'hide' && !hasGearTarget(build)}
                              title={
                                v === 'hide' && !hasGearTarget(build)
                                  ? 'Add equipment to enable Hide'
                                  : undefined
                              }
                              aria-pressed={build.unmatched === v}
                              onClick={() =>
                                reviewChange({ ...build, unmatched: v })
                              }
                            >
                              {v[0].toUpperCase() + v.slice(1)}
                            </button>
                          ))}
                        </div>
                      )}
                      <button
                        className="import-entry"
                        disabled={busy}
                        title="Import another build"
                        onClick={() => {
                          setMode('import');
                          setUrl('');
                          setTimeout(() =>
                            document.getElementById('build-url')?.focus(),
                          );
                        }}
                      >
                        <Link2 size={15} />
                        {switching ? 'Import another build' : 'Import build'}
                      </button>
                    </div>
                    <div className="build-meta">
                      {build.variants && (
                        <BuildCheck build={build} onSelect={changeVariant} />
                      )}
                    </div>
                    <div className="plan-tools">
                      {quickReady && (
                        <button disabled={busy} onClick={openCurrent}>
                          Generator
                        </button>
                      )}
                      {farmButton}
                      {build.stage && <GearPlan build={active} />}
                      {!lastCopy &&
                        !draft.length &&
                        !rollback &&
                        !!configured &&
                        build.stage && (
                          <button
                            aria-haspopup="dialog"
                            disabled={busy || storageConflict}
                            onClick={() => setGearDialog({})}
                          >
                            Found an upgrade?
                          </button>
                        )}
                      {refreshGuide}
                      {past.length > 0 && (
                        <button
                          onClick={() =>
                            setConfirm({
                              title: 'Compare last change',
                              label: 'Done',
                              body: 'Previous filter → current filter',
                              comparison: {
                                before: past.at(-1)!.build,
                                after: build,
                              },
                              action: () => {},
                            })
                          }
                        >
                          Compare last change
                        </button>
                      )}
                    </div>
                    {partial && (
                      <div className="partial">
                        <p>
                          <strong>
                            {partial.preview.equipment.length} targets ready
                          </strong>{' '}
                          · {partial.skipped.length} slots need review
                        </p>
                        <button onClick={confirmPartial}>
                          Use ready slots only
                        </button>
                      </div>
                    )}
                    <Armory
                      key={`${build.id}:${build.variants?.activeId || ''}`}
                      build={build}
                      onChange={(next) =>
                        next.equipment.some(
                          (s, i) =>
                            s.stageOverride !==
                              build.equipment[i]?.stageOverride ||
                            s.behavior !== build.equipment[i]?.behavior,
                        )
                          ? reviewChange(next)
                          : edit(next)
                      }
                      errors={compiled.errors}
                    />
                    <div className="editor-utilities">
                      <DropColors
                        build={build}
                        onChange={reviewChange}
                        levels={compiled?.highlightLevels}
                      />
                      {!build.stage && (
                        <details className="utility-panel">
                          <summary>Visibility & safety</summary>
                          <LootPolicy build={build} onChange={edit} />
                        </details>
                      )}
                      {partial ? (
                        <ExportCheck
                          build={partial.preview}
                          filter={partial.filter}
                          skipped={partial.skipped}
                        />
                      ) : (
                        !compiled.errors.length && (
                          <ExportCheck build={build} filter={compiled.filter} />
                        )
                      )}
                    </div>
                    <div className="build-meta source-footer">
                      {(build.source ||
                        loadedFile ||
                        build.variants ||
                        build.warnings.length > 0) && (
                        <details className="import-details">
                          <summary>
                            {build.season === 'Archived example'
                              ? build.season
                              : build.season &&
                                  build.season !== 'Season unknown'
                                ? 'Source · ' + build.season
                                : 'Source'}
                          </summary>
                          {loadedFile && (
                            <p className="fine">
                              {loadedFile}{' '}
                              <button onClick={clearImportedFile}>
                                Clear file
                              </button>
                            </p>
                          )}
                          {build.source && (
                            <p>
                              <a
                                href={build.source}
                                target="_blank"
                                rel="noreferrer"
                              >
                                Original build ↗
                              </a>
                            </p>
                          )}
                          <p className="source-stats">
                            <span>{originalSlots} slots</span>
                            <span>
                              {build.equipment.reduce(
                                (count, slot) =>
                                  count +
                                  (slot.enabled ? slot.affixes.length : 0),
                                0,
                              )}{' '}
                              stats
                            </span>
                            <span>
                              {build.equipment.reduce(
                                (n, s) => n + s.unresolved.length,
                                0,
                              )}{' '}
                              unresolved
                            </span>
                          </p>
                          <ImportNotes notes={build.warnings} />
                        </details>
                      )}
                    </div>
                    <div className="bottom-tools reset-tools">
                      <button
                        className="danger-quiet"
                        onClick={() =>
                          setConfirm({
                            title: 'Clear build?',
                            label: 'Clear build',
                            body: 'This cannot be undone. All selected items, affixes, source data and generated code will be cleared. Saved builds and local imports remain available.',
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
                        <span aria-hidden="true" className="rule-meter">
                          <span
                            style={{
                              width:
                                Math.min(
                                  100,
                                  compiled.filter.rules.length * 4,
                                ) + '%',
                            }}
                          />
                        </span>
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
                        onClick={() => {
                          if (!configured && !compiled.errors.length) {
                            const input =
                              document.querySelector<HTMLInputElement>(
                                '.unified-search input',
                              );
                            input?.focus();
                            input?.scrollIntoView({ block: 'center' });
                          } else generate();
                        }}
                      >
                        {!configured && !compiled.errors.length ? (
                          <Search size={17} />
                        ) : (
                          <Copy size={17} />
                        )}{' '}
                        {compiled.errors.length
                          ? 'Review issues'
                          : !configured
                            ? 'Choose an item'
                            : hideCount
                              ? 'Review & copy'
                              : copyLabel(build)}
                      </button>
                      {setupButton}
                    </div>
                    {build.stage && (
                      <details className="protection">
                        <summary>
                          <Shield size={15} /> Protected drops
                        </summary>
                        <p>
                          Uniques, Mythics, Greater Affixes and Codex upgrades
                          stay visible.
                        </p>
                      </details>
                    )}
                    {compiled.errors.length > 0 && (
                      <ul className="live-errors">
                        {compiled.errors.map((message) => (
                          <li key={message}>
                            <button
                              aria-label={message}
                              onClick={() => reviewIssue(message)}
                            >
                              {message.replace(
                                ': review unresolved imported requirements before generating.',
                                ' ›',
                              )}
                            </button>
                          </li>
                        ))}
                      </ul>
                    )}

                    {saving !== 'Saved on this device' && (
                      <small className="red" role="alert">
                        {saving}
                      </small>
                    )}

                    {(compiled.warnings.length > 0 ||
                      (behavior?.overlaps.length || 0) > 0) && (
                      <details>
                        <summary>Warnings</summary>
                        {compiled.warnings.map((w) => (
                          <p className="fine" key={w}>
                            {w}
                          </p>
                        ))}
                        {behavior && behavior.overlaps.length > 0 && (
                          <details className="overlaps">
                            <summary>
                              {behavior.overlaps.length} overlapping{' '}
                              {behavior.overlaps.length === 1
                                ? 'pair'
                                : 'pairs'}
                            </summary>
                            <p>
                              One drop can match both slots. Higher priority
                              wins. Ties follow equipment order.
                            </p>
                            <ul>
                              {behavior.overlaps.map(([a, b]) => (
                                <li key={a + b}>
                                  {a} · {b}
                                </li>
                              ))}
                            </ul>
                          </details>
                        )}
                      </details>
                    )}
                  </aside>
                </div>
              </>
            )}
          </>
        )}
        {view === 'result' && result && (
          <section className="result" data-copy={copyState}>
            <div className="result-nav">
              <button onClick={() => setView('editor')}>
                <span aria-hidden="true">←</span> Back to build
              </button>
              {farmButton}
              <button
                onClick={save}
                aria-live="polite"
                className="result-save"
                aria-label={savedNow ? 'Saved' : 'Save build'}
                title={savedNow ? 'Saved' : 'Save build'}
              >
                {savedNow ? <Check size={16} /> : <Save size={16} />}{' '}
                <span>{savedNow ? 'Saved' : 'Save build'}</span>
              </button>
            </div>
            <div className="result-title">
              {copyState === 'copied' && <Check size={26} aria-hidden="true" />}
              <h1 aria-live="polite">
                {copyState === 'copied'
                  ? result.partial
                    ? 'Partial code copied'
                    : 'Code copied'
                  : copyState === 'failed'
                    ? 'Copy the code manually'
                    : 'Copying code…'}
              </h1>
            </div>
            <p className="result-build">
              {quick ? guideTitle(build) : build.name}
              {build.variant && ' · ' + build.variant} ·{' '}
              {quick ? strictness(build.stage, build.preset) : build.preset}
            </p>
            {(result.partial ||
              compiled.filter.name.trimEnd() !==
                (quick ? guideTitle(build) : build.name)) && (
              <p className="game-name">
                In-game name ·{' '}
                <strong>
                  {(result.partial?.filter || compiled.filter).name}
                </strong>
              </p>
            )}
            {result.partial && (
              <p className="warning" aria-live="polite">
                <strong>No hide rules.</strong> Skipped slots ·{' '}
                {result.partial.skipped.join(', ')}
              </p>
            )}
            <div className="import-path">
              <h2>In Diablo IV</h2>
              <ol aria-label="Import in Diablo IV">
                <li>Loot Filter</li>
                <li>New Filter</li>
                <li>Import Loot Filter</li>
                <li>Paste code</li>
              </ol>
            </div>
            <p className="game-advice">Keep your original filter.</p>
            <div className="result-tools">
              <button
                className="gold"
                aria-label="Copy import code"
                title="Copy import code"
                data-copied={copyState === 'copied'}
                onClick={() =>
                  copyCode(build, result.code, result.partial?.skipped)
                }
              >
                {copyState === 'copied' ? (
                  <Check size={18} />
                ) : (
                  <Copy size={17} />
                )}
                <span aria-live="polite">
                  {copyState === 'copied' ? 'Copy again' : 'Copy import code'}
                </span>
              </button>
              {setupButton}
              {cleanCopy && build.stage && configured > 0 && (
                <button
                  aria-haspopup="dialog"
                  disabled={busy || storageConflict}
                  onClick={() => setGearDialog({})}
                >
                  Found an upgrade?
                </button>
              )}
            </div>
            {copyState === 'copied' && (
              <div className="result-key">
                <PickupKey
                  build={result.partial?.preview ?? build}
                  rules={decode(result.code).rules}
                />
              </div>
            )}
            <details
              className="raw-code"
              key={copyState === 'failed' ? 'manual' : 'auto'}
              open={mode === 'quick' || copyState === 'failed'}
            >
              <summary>View code and downloads</summary>
              {copyState === 'failed' && (
                <p role="alert">
                  Clipboard unavailable. Select the code below and copy it
                  manually.
                </p>
              )}
              <textarea
                aria-label="Diablo IV native import code"
                onFocus={(e) => e.target.select()}
                readOnly
                spellCheck={false}
                value={result.code}
              />
              <div className="code-downloads">
                <button
                  onClick={() =>
                    download(
                      build.name + '-rules.txt',
                      manualRules(
                        build.name,
                        result.rules,
                        result.partial?.skipped ?? [],
                      ),
                    )
                  }
                >
                  <Download size={17} /> Save rule list
                </button>
                <button
                  onClick={() => download(build.name + '.txt', result.code)}
                >
                  <Download size={17} /> Save code
                </button>
              </div>
            </details>
            {!cleanCopy && upgradeBar()}
            <ExportCheck
              build={result.partial?.preview ?? build}
              code={result.code}
              skipped={result.partial?.skipped}
            />
            {(result.partial?.warnings || compiled.warnings).length > 0 && (
              <details className="result-notes">
                <summary>
                  Filter notes{' '}
                  <span>
                    {(result.partial?.warnings || compiled.warnings).length}
                  </span>
                </summary>
                <ul>
                  {(result.partial?.warnings || compiled.warnings).map((w) => (
                    <li key={w}>{w}</li>
                  ))}
                </ul>
              </details>
            )}
            <details
              className="rule-order"
              open={!result.partial && hideCount > 0}
            >
              <summary>
                Rule order <span>{result.rules.length} / 25</span>
                {!result.partial && hideCount > 0 && (
                  <strong className="red">
                    {hideCount} hide {hideCount === 1 ? 'rule' : 'rules'}
                  </strong>
                )}
              </summary>
              <p className="muted">First match wins.</p>
              {result.rules.map((r, i) => (
                <details className="rule" key={i}>
                  <summary>
                    <span className="rule-number">
                      {String(i + 1).padStart(2, '0')}
                    </span>
                    <span>{r.name}</span>
                    <BehaviorBadge rule={r} />
                  </summary>
                  <div className="rule-body">
                    {r.conditions.map((c, i) => (
                      <p key={i}>{explain(c)}</p>
                    ))}
                    {r.visibility === 3 ? (
                      <p className="fine">
                        Hidden only if no earlier rule matches.
                      </p>
                    ) : r.name.startsWith('Keep') ? (
                      <p className="fine">Protected by a safety rule.</p>
                    ) : null}
                  </div>
                </details>
              ))}
            </details>
          </section>
        )}
        {view === 'saved' && (
          <section className="saved-view">
            <h1>Saved builds</h1>
            <div className="saved-toolbar">
              <button
                className="current-build bare"
                onClick={() => setView('editor')}
                title="Back to editor"
              >
                <ArrowUpRight size={16} aria-hidden="true" />
                <span>{build.name || 'Untitled build'}</span>
              </button>
              <div className="result-tools">
                <button
                  className="gold"
                  onClick={save}
                  title="Save current build in this browser"
                >
                  {savedNow ? <Check size={16} /> : <Save size={16} />}
                  {savedNow ? 'Saved' : 'Save current build'}
                </button>
                <button
                  title="Download the current build as JSON"
                  onClick={() =>
                    download(
                      build.name + '.sanctum.json',
                      JSON.stringify(build, null, 2),
                      'application/json',
                    )
                  }
                >
                  <Download size={16} /> Export backup
                </button>
                <label
                  className="file-button"
                  title="Open a JSON backup in the editor"
                >
                  <Download
                    className="backup-import"
                    size={16}
                    aria-hidden="true"
                  />
                  {busy ? 'Opening…' : 'Import backup'}
                  <input
                    type="file"
                    className="sr-only"
                    accept=".json"
                    disabled={busy}
                    aria-label="Import backup"
                    onChange={(e) => {
                      void fileImport(e.target.files?.[0], true);
                      e.target.value = '';
                    }}
                  />
                </label>
              </div>
            </div>
            {error && (
              <div role="alert" className="error">
                {error}
              </div>
            )}
            {!saved.length ? (
              <div className="saved-empty">
                <BookOpen size={32} aria-hidden="true" />
                <h2>No builds saved in this browser</h2>
                <button onClick={() => setView('editor')}>Open editor</button>
              </div>
            ) : (
              <div
                className="saved-grid"
                aria-label="Builds saved in this browser"
              >
                {library.map((entry) => {
                  const { snapshot, draft } = entry;
                  const b = draft ?? snapshot;
                  const targets = b.equipment.filter(
                    (s) => s.enabled && hasTarget(s),
                  ).length;
                  return (
                    <article className="gear" key={b.id}>
                      <BuildTitle
                        value={b.name}
                        label={'Rename ' + b.name}
                        onChange={(name) => {
                          const renamed = {
                            snapshot: { ...snapshot, name },
                            draft: draft && { ...draft, name },
                          };
                          if (
                            persist(
                              library.map((x) => (x === entry ? renamed : x)),
                            ) &&
                            build.id === b.id
                          )
                            setBuild({ ...build, name });
                        }}
                      />

                      <p className="fine">
                        {b.class}
                        {b.variant && ' · ' + b.variant} ·{' '}
                        {strictness(b.stage, b.preset)} · {targets}{' '}
                        {targets === 1 ? 'target' : 'targets'}
                        {b.unmatched === 'hide' && ' · Hide active'}
                        {draft && (
                          <>
                            {' · Latest edits · '}
                            <button
                              className="bare"
                              disabled={storageConflict}
                              onClick={() => load(copyBuild(snapshot))}
                            >
                              Open last save as a copy
                            </button>
                          </>
                        )}
                      </p>
                      <div className="saved-actions">
                        <button
                          onClick={() =>
                            load(
                              b,
                              (quick || (mode === 'import' && !switching)) &&
                                !!b.source,
                            )
                          }
                          disabled={storageConflict}
                          aria-label={'Load build ' + b.name}
                        >
                          Load build
                        </button>
                        <button
                          aria-label={'Export ' + b.name}
                          title="Export backup"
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
                          title="Duplicate build"
                          onClick={() => {
                            if (
                              persist([
                                ...library,
                                {
                                  snapshot: {
                                    ...copyBuild(b),
                                    name: b.name.slice(0, 193) + ' (copy)',
                                  },
                                },
                              ])
                            )
                              toast.success('Build duplicated');
                          }}
                        >
                          <Copy size={15} />
                        </button>
                        <button
                          aria-label={'Delete ' + b.name}
                          title="Delete build"
                          onClick={() =>
                            setConfirm({
                              title: 'Delete saved build?',
                              label: 'Delete build',
                              body:
                                'Remove “' +
                                (b.name || 'Untitled build') +
                                '” from this browser? This cannot be undone.',
                              action: () => {
                                if (persist(library.filter((x) => x !== entry)))
                                  toast.success('Build deleted');
                              },
                            })
                          }
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
            <details className="storage-recovery">
              <summary>Storage recovery</summary>
              <p className="fine">
                Recover original data from unreadable builds in this browser.
              </p>
              <button
                onClick={() => {
                  const c = localStorage.getItem('sanctum.recovery.current'),
                    s = localStorage.getItem('sanctum.recovery.saved');
                  if (!c && !s) {
                    toast('No recovery copies found.');
                    return;
                  }
                  download(
                    'sanctum-recovery.json',
                    JSON.stringify({ current: c, saved: s }, null, 2),
                    'application/json',
                  );
                }}
              >
                <Download size={16} /> Download recovery copies
              </button>
            </details>
          </section>
        )}
        {view === 'about' && (
          <section className="about">
            <h1>About Loot Forge</h1>
            <div className="about-release">
              <button
                onClick={() => {
                  setGuidance(true);
                  setMode('manual');
                  setView('editor');
                }}
              >
                Show first filter help
              </button>
              <ReleaseLabel />
              <a
                href="https://github.com/xKingPanda/LootForge/issues"
                target="_blank"
                rel="noreferrer"
              >
                Report a problem <ArrowUpRight size={16} aria-hidden="true" />
              </a>
            </div>
            <p className="verification-note">
              Loot Forge checks the 25-rule limit and decodes each filter
              locally. Test in Diablo IV before hiding drops.
            </p>
            <details>
              <summary>Builds and backups</summary>
              <p>
                Builds stay in this browser. Use JSON backups to move them
                between devices. Use Copy filter for Diablo IV.
              </p>
              <p>
                If Brave asks for verification, complete it in the guide tab.
                Resolve unknown stats before including those slots.
              </p>
            </details>
            <details>
              <summary>Game data and limits</summary>
              <p>
                {version} · {affixes.length} affixes · {uniques.length} items
              </p>
              <p>
                The bundled community catalog covers class and weapon
                restrictions. Slot-specific affix limits are unavailable.
              </p>
              <p>
                Filters exclude crafting notes, roll thresholds and weighted
                scores.
              </p>
            </details>
            <details className="about-credits">
              <summary>Community credits</summary>
              <a
                href="https://d4guides.gg/en/database/items"
                target="_blank"
                rel="noreferrer"
              >
                <strong>D4Guides</strong>
                <span>Season 14 item references and artwork</span>
                <ArrowUpRight size={16} aria-hidden="true" />
              </a>
              <a
                href="https://github.com/fnuecke/diablo4-loot-filter-viewer"
                target="_blank"
                rel="noreferrer"
              >
                <strong>fnuecke</strong>
                <span>Filter schema and decoder</span>
                <ArrowUpRight size={16} aria-hidden="true" />
              </a>
              <a
                href="https://github.com/ThunderEagle/D4LootBench"
                target="_blank"
                rel="noreferrer"
              >
                <strong>ThunderEagle / D4LootBench</strong>
                <span>Game catalog and exported fixtures · MIT</span>
                <ArrowUpRight size={16} aria-hidden="true" />
              </a>
              <a
                href="https://github.com/Freitag47/diablo4-lootfilter-generator"
                target="_blank"
                rel="noreferrer"
              >
                <strong>Freitag47</strong>
                <span>Import, encoding and affix aliases · MIT</span>
                <ArrowUpRight size={16} aria-hidden="true" />
              </a>
            </details>
            <p className="fine">
              Unofficial companion. Diablo IV is a trademark of Blizzard
              Entertainment. Artwork and game text belong to their respective
              owners. Item references by D4Guides.
            </p>
          </section>
        )}

        {!flow && (view !== 'editor' || importing) && (
          <div className="site-footer">
            {view !== 'about' && <ReleaseLabel />}
            <span title={version}>Season 16 · Tyrael’s Gambit</span>
          </div>
        )}
      </div>

      {(gearDialog === 'farm' || gearDialog?.slot) && !storageConflict && (
        <FarmPanel
          build={build}
          onClose={() => setGearDialog(null)}
          onSlot={(slot) => setGearDialog({ slot })}
          onProfile={changeVariant}
          refresh={view === 'editor' && quick && refreshGuide}
        />
      )}
      {gearDialog && gearDialog !== 'farm' && !storageConflict && (
        <GearUpdate
          initialSlot={gearDialog.slot}
          build={build}
          previous={!matchesCopy ? lastCopy : null}
          hasCopy={!!lastCopy}
          onClose={() => setGearDialog(gearDialog.slot ? 'farm' : null)}
          apply={(plan, action, remaining, chasing, goals) => {
            const { next, exportPlan } = plan;
            if (
              !saveUpgradeDraft(next, remaining, chasing, goals) &&
              remaining.length
            )
              toast.error('Could not save the items left for review.');
            if (!saveLastUpgrade(build, plan))
              toast.error(
                'The upgrade could not be saved for undo after closing.',
              );
            setGearDialog(null);
            edit(next);
            if (action === 'copy') {
              presentExport(next, {
                code: exportPlan.code,
                rules: exportPlan.filter.rules,
                partial: exportPlan.partial ?? undefined,
              });
            } else {
              setView('editor');
              if (action === 'manual') setSetupOpen(true);
              else toast.success('Gear updated');
            }
          }}
        />
      )}
      {setupOpen && (
        <ManualSetup
          build={build}
          source={setupFilter}
          partial={!!partial}
          preferFull={view === 'result'}
          preferCompact={quick}
          onClose={() => setSetupOpen(false)}
        />
      )}
      <AlertDialog
        open={!!confirm}
        onOpenChange={(o) => !o && setConfirm(null)}
      >
        <AlertDialogContent
          className={confirm?.comparison ? 'popup compare-popup' : 'popup'}
        >
          <AlertDialogHeader>
            <AlertDialogTitle>{confirm?.title}</AlertDialogTitle>
            <AlertDialogDescription>{confirm?.body}</AlertDialogDescription>
          </AlertDialogHeader>
          {confirm?.comparison &&
            (confirm.collapseComparison ? (
              <details className="comparison-slot">
                <summary>Compare simulated drops</summary>
                <Comparison {...confirm.comparison} />
              </details>
            ) : (
              <Comparison {...confirm.comparison} />
            ))}
          <AlertDialogFooter>
            {confirm?.label !== 'Done' && (
              <AlertDialogCancel>Cancel</AlertDialogCancel>
            )}
            <AlertDialogAction
              data-destructive={
                confirm?.label === 'Delete build' ||
                confirm?.label === 'Clear build'
              }
              onClick={() => {
                confirm?.action();
                setConfirm(null);
              }}
            >
              {confirm?.label}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      <Toaster theme="dark" richColors />
    </main>
  );
}
