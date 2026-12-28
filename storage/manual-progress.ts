import { decode, validatedCode } from '../filter/codec';
import { compactManualSetup, manualSetup } from '../filter/manual-setup';
import { matchingRefreshProfiles } from '../importers/refresh';
import type { Build } from '../types/index';

type ManualPlan = {
  slot: string | null;
  compact?: true;
  code: string;
  skipped: string[];
};

export type ManualProgress = ManualPlan & {
  entered: number;
  // RC7/8 stored this as "replaced". It counts completed edits in order,
  // including any additions or removals at the tail of the checklist.
  pending?: { code: string; replaced: number };
};

function progressKey(build: Build) {
  return (
    'sanctum.manual.v1.' +
    JSON.stringify([
      build.id,
      build.dataVersion,
      build.variants?.activeId,
      build.variant,
    ])
  );
}

function validCount(entered: number) {
  return Number.isInteger(entered) && entered >= 0 && entered <= 25;
}

function sameScope(saved: ManualProgress, plan: ManualPlan) {
  return (
    saved.slot === plan.slot &&
    saved.compact === plan.compact &&
    saved.skipped.length === plan.skipped.length &&
    saved.skipped.every((name, i) => name === plan.skipped[i])
  );
}

function checkedFilter(code: string) {
  const filter = decode(code);
  if (
    filter.unknown1 !== 3 ||
    filter.unknown2 !== 3 ||
    !filter.rules.length ||
    filter.rules.some(
      (r) => !r.enabled || (r.visibility !== 0 && r.visibility !== 2),
    ) ||
    validatedCode(filter) !== code
  )
    throw Error('Unrecognized manual checklist');
  return filter;
}

export function manualUpdate(saved: ManualProgress | null, plan: ManualPlan) {
  if (
    !saved ||
    !sameScope(saved, plan) ||
    saved.code === plan.code ||
    (saved.pending && saved.pending.code !== plan.code)
  )
    return null;
  try {
    const prior = checkedFilter(saved.code);
    const next = checkedFilter(plan.code);
    const previous = prior.rules.length;
    const total = next.rules.length;
    if (saved.entered !== previous || prior.name !== next.name) return null;
    // First match wins. Replace at the same position, then append in order
    // or remove from the end. No step shifts another rule's index.
    const indices = next.rules.flatMap((rule, i) =>
      JSON.stringify(rule) === JSON.stringify(prior.rules[i]) ? [] : [i],
    );
    for (let i = previous - 1; i >= total; i--) indices.push(i);
    const unchanged = Math.max(previous, total) - indices.length;
    if (previous !== total && !unchanged) return null;
    const replaced = saved.pending?.replaced ?? 0;
    if (!validCount(replaced) || replaced >= indices.length) return null;
    // A returning player confirms the exact intermediate list, including
    // completed tail edits. The original and intended codes remain intact.
    const expected = prior.rules.slice();
    for (const index of indices.slice(0, replaced)) {
      if (index >= total) expected.pop();
      else expected[index] = next.rules[index];
    }
    const index = indices[replaced];
    const step =
      index >= total ? 'remove' : index >= previous ? 'add' : 'replace';
    return {
      prior,
      indices,
      replaced,
      total,
      unchanged,
      expected,
      step,
    } as const;
  } catch {
    return null;
  }
}

function pendingUpdate(saved: ManualProgress) {
  if (
    !saved.pending ||
    typeof saved.pending.code !== 'string' ||
    !validCount(saved.pending.replaced)
  )
    return null;
  return manualUpdate(saved, { ...saved, code: saved.pending.code });
}

export function markReplacement(saved: ManualProgress): ManualProgress | null {
  const edit = pendingUpdate(saved);
  if (!edit || !saved.pending) return null;
  const { pending, ...baseline } = saved;
  const replaced = edit.replaced + 1;
  return replaced === edit.indices.length
    ? { ...baseline, code: pending.code, entered: edit.total }
    : { ...baseline, pending: { code: pending.code, replaced } };
}

export function readManualProgress(build: Build): ManualProgress | null {
  try {
    const raw = localStorage.getItem(progressKey(build));
    if (!raw) return null;
    const { slot, code, skipped, entered, pending, compact } = JSON.parse(raw);
    if (
      (slot !== null && typeof slot !== 'string') ||
      (compact !== undefined && (compact !== true || slot !== null)) ||
      typeof code !== 'string' ||
      !code ||
      !Array.isArray(skipped) ||
      !skipped.every((name) => typeof name === 'string') ||
      !validCount(entered)
    )
      return null;
    const saved: ManualProgress = {
      slot,
      code,
      skipped,
      entered,
      ...(compact && { compact: true as const }),
    };
    if (pending === undefined) return saved;
    if (!pendingUpdate({ ...saved, pending })) return null;
    return {
      ...saved,
      pending: { code: pending.code, replaced: pending.replaced },
    };
  } catch {
    return null;
  }
}

export function saveManualProgress(
  build: Build,
  value: ManualProgress,
): boolean {
  const { slot, code, skipped, entered, pending, compact } = value;
  if (
    (compact !== undefined && (compact !== true || slot !== null)) ||
    !validCount(entered) ||
    (pending !== undefined && !pendingUpdate(value))
  )
    return false;
  try {
    localStorage.setItem(
      progressKey(build),
      JSON.stringify({ slot, code, skipped, entered, compact, pending }),
    );
    return true;
  } catch {
    return false;
  }
}

export function enteredCount(
  saved: ManualProgress | null,
  plan: ManualPlan,
  total: number,
): number {
  if (
    !saved ||
    saved.pending ||
    !validCount(total) ||
    !validCount(saved.entered) ||
    saved.entered > total ||
    !sameScope(saved, plan) ||
    saved.code !== plan.code
  )
    return 0;
  return saved.entered;
}

export function checklistStatus(
  build: Build,
  full: ReturnType<typeof manualSetup>,
) {
  const saved = readManualProgress(build);
  if (!saved?.entered) return null;
  const { slot } = saved;
  const scope = slot
    ? slot + ' only'
    : saved.compact
      ? 'Fewer rules'
      : saved.skipped.length
        ? 'Ready rules'
        : 'All rules';
  try {
    const selected =
      slot !== null
        ? manualSetup(build, slot)
        : saved.compact
          ? compactManualSetup(full)
          : full;
    if (selected) {
      const current = { ...selected, slot };
      const total = current.filter.rules.length;
      const entered = enteredCount(saved, current, total);
      if (entered)
        return {
          state: entered === total ? 'complete' : 'started',
          scope,
          entered,
          total,
        } as const;
      const edit = manualUpdate(saved, current);
      if (edit)
        return {
          state: 'replace',
          scope,
          remaining: edit.indices.length - edit.replaced,
        } as const;
    }
  } catch {
    // The previously selected item may no longer be available.
  }
  return { state: 'changed', scope } as const;
}

// Inactive snapshots omit variants. Restore the key used when that profile
// was selected, including its position in its own version of the guide.
function selectedProfile(workspace: Build, profile: Build) {
  if (workspace === profile || !workspace.variants) return profile;
  const { entries } = workspace.variants;
  const entry = entries.find((v) => v.build === profile);
  if (!entry) return null;
  return { ...profile, variants: { entries, activeId: entry.id } };
}

export function carryManualProgress(current: Build, refreshed: Build): boolean {
  let stored = true;
  for (const { prior, next } of matchingRefreshProfiles(current, refreshed)) {
    const from = selectedProfile(current, prior);
    const to = selectedProfile(refreshed, next);
    if (!from || !to) continue;
    const saved = readManualProgress(from);
    if (!saved?.entered || saved.pending) continue;
    try {
      const full = manualSetup(to, saved.slot);
      const selected = saved.compact ? compactManualSetup(full) : full;
      if (!selected) continue;
      const plan = { ...selected, slot: saved.slot };
      if (
        !enteredCount(saved, plan, plan.filter.rules.length) &&
        !manualUpdate(saved, plan)
      )
        continue;
    } catch {
      // A removed target or a Hide plan cannot resume this checklist.
      continue;
    }
    try {
      if (localStorage.getItem(progressKey(to)) !== null) continue;
      if (!saveManualProgress(to, saved)) stored = false;
    } catch {
      stored = false;
    }
  }
  return stored;
}
