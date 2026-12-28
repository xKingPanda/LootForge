import { validatedCode } from '../filter/codec';
import { compile, matchesPreviousCode } from '../filter/compiler';
import { classicColors, isPickupMode } from '../filter/pickup';
import { partialHighlights, partialTargets } from '../filter/partial';
import { matchingRefreshProfiles } from '../importers/refresh';
import type { Build } from '../types/index';
import { parseConfig } from './index';

export type CopiedFilter = { build: Build; code: string; skipped: string[] };

function profile(build: Build) {
  return build.variant?.trim() || build.variants?.activeId;
}

export function copyKey(build: Build): string {
  return (
    'sanctum.copied.v1.' +
    JSON.stringify([
      build.id,
      build.class,
      build.dataVersion,
      profile(build)?.toLowerCase(),
    ])
  );
}

function compact(build: Build): Build {
  const { source: _source, variants: _variants, ...active } = build;
  return {
    ...active,
    variant: profile(build),
    warnings: [],
    equipment: build.equipment.map(
      ({ notes: _notes, unresolved, ...slot }) => ({
        ...slot,
        unresolved: unresolved.length ? ['unresolved stat'] : [],
      }),
    ),
  };
}

function verified(key: string, value: CopiedFilter): CopiedFilter | null {
  const { code, skipped } = value;
  if (copyKey(value.build) !== key || !Array.isArray(skipped)) return null;
  const build = parseConfig(JSON.stringify(value.build));
  return (
    matchesCopy(build, code, skipped) ??
    (isPickupMode(build)
      ? matchesCopy(classicColors(build), code, skipped)
      : null)
  );
}

function matchesCopy(
  build: Build,
  code: string,
  skipped: string[],
): CopiedFilter | null {
  const full = compile(build);
  const partial = full.errors.length ? partialHighlights(build) : null;
  const sameSlots = (expected: string[]) =>
    skipped.length === expected.length &&
    skipped.every((slot, i) => slot === expected[i]);
  if (
    (!full.errors.length || partial) &&
    sameSlots(partial?.skipped ?? []) &&
    code === validatedCode(partial?.filter ?? full.filter)
  )
    return { build, code, skipped };
  const previous = skipped.length ? partialTargets(build) : null;
  return sameSlots(previous?.skipped ?? []) &&
    matchesPreviousCode(build, code, previous?.preview)
    ? { build, code, skipped }
    : null;
}

export function storedCopy(key: string | null) {
  try {
    return key ? localStorage.getItem(key) : null;
  } catch {
    return null;
  }
}

export function parseCopy(
  key: string | null,
  raw: string | null,
): CopiedFilter | null {
  try {
    return key && raw ? verified(key, JSON.parse(raw)) : null;
  } catch {
    return null;
  }
}

export function readCopiedFilter(build: Build): CopiedFilter | null {
  const key = copyKey(build);
  return parseCopy(key, storedCopy(key));
}

export function saveCopiedFilter(
  build: Build,
  code: string,
  skipped: string[],
): boolean {
  const key = copyKey(build);
  try {
    const copy = verified(key, { build: compact(build), code, skipped });
    if (copy) {
      localStorage.setItem(key, JSON.stringify(copy));
      return true;
    }
  } catch {}
  try {
    localStorage.removeItem(key);
  } catch {}
  return false;
}

export function carryCopiedFilters(current: Build, refreshed: Build): boolean {
  let saved = true;
  for (const { prior, next } of matchingRefreshProfiles(current, refreshed)) {
    const copy = readCopiedFilter(prior);
    if (!copy || copy.build.season !== next.season || readCopiedFilter(next))
      continue;
    const build = { ...copy.build, id: next.id, variant: profile(next) };
    if (!saveCopiedFilter(build, copy.code, copy.skipped)) saved = false;
  }
  return saved;
}
