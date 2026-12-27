import type { Build } from '../types/index';

export type ManualProgress = {
  slot: string | null;
  code: string;
  skipped: string[];
  entered: number;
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

export function readManualProgress(build: Build): ManualProgress | null {
  try {
    const raw = localStorage.getItem(progressKey(build));
    if (!raw) return null;
    const { slot, code, skipped, entered } = JSON.parse(raw);
    if (
      (slot !== null && typeof slot !== 'string') ||
      typeof code !== 'string' ||
      !code ||
      !Array.isArray(skipped) ||
      !skipped.every((name) => typeof name === 'string') ||
      !validCount(entered)
    )
      return null;
    return { slot, code, skipped, entered };
  } catch {
    return null;
  }
}

export function saveManualProgress(
  build: Build,
  value: ManualProgress,
): boolean {
  const { slot, code, skipped, entered } = value;
  if (!validCount(entered)) return false;
  try {
    localStorage.setItem(
      progressKey(build),
      JSON.stringify({ slot, code, skipped, entered }),
    );
    return true;
  } catch {
    return false;
  }
}

export function enteredCount(
  saved: ManualProgress | null,
  plan: Omit<ManualProgress, 'entered'>,
  total: number,
): number {
  if (
    !saved ||
    !validCount(total) ||
    !validCount(saved.entered) ||
    saved.entered > total ||
    saved.slot !== plan.slot ||
    saved.code !== plan.code ||
    saved.skipped.length !== plan.skipped.length ||
    saved.skipped.some((name, i) => name !== plan.skipped[i])
  )
    return 0;
  return saved.entered;
}
