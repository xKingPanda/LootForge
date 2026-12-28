import { hasTarget } from '../data/index';
import type { Build, Rule } from '../types/index';
import { decode, validatedCode } from './codec';
import { compile, compileBasicHighlights } from './compiler';
import { comparisonSamples } from './export-check';
import { isPickupMode } from './pickup';
import { partialHighlights } from './partial';
import { matches, type Drop } from './preview';
import { hasSealRequirements } from './progression';
import { targetSample } from './sample';
import { seasonalBuild } from './seasonal';

export function setupTargets(build: Build) {
  return seasonalBuild(build).equipment.filter(
    (item) =>
      item.enabled &&
      hasTarget(item) &&
      !item.unresolved.length &&
      (item.slot !== 'Seal' || hasSealRequirements(item)),
  );
}

export function manualSetup(build: Build, slot: string | null) {
  const full = compile(build);
  const partial = full.errors.length ? partialHighlights(build) : null;
  if (full.errors.length && !partial) throw Error(full.errors[0]);
  let preview = partial?.preview ?? seasonalBuild(build);
  let source = partial?.filter ?? full.filter;
  const targets = setupTargets(preview);
  if (!targets.length) throw Error('Choose an item or stat first.');
  if (slot !== null) {
    const item = targets.find((target) => target.slot === slot);
    if (!preview.stage || !item)
      throw Error('Choose a ready item and a gear stage.');
    preview = {
      ...preview,
      name: Array.from(slot + ' - ' + build.name)
        .slice(0, 30)
        .join(''),
      equipment: [{ ...item, action: 2 }],
      unmatched: 'show',
      categories: {},
      colors: undefined,
      highlighting: isPickupMode(preview) ? undefined : { enabled: false },
    };
    const basic = compileBasicHighlights(preview);
    if (basic.errors.length) throw Error(basic.errors[0]);
    source = basic.filter;
  }
  const code = validatedCode(source);
  const filter = decode(code);
  if (filter.rules.some((rule) => rule.visibility === 3))
    throw Error(
      'This filter contains Hide rules. Choose Show before using all rules.',
    );
  if (!filter.rules.length) throw Error('There are no rules to enter.');
  return {
    preview,
    code,
    filter,
    skipped: partial?.skipped ?? [],
    partial: slot === null ? partial : null,
  };
}

function appearance(rules: Rule[], drop: Drop) {
  const first = rules.find(
    (r) => r.enabled && r.conditions.every((c) => matches(c, drop)),
  );
  if (first?.visibility !== 2) return 'show';
  return first.color === 0xff777777 ? 'dim' : 'highlight';
}

// Compact setup is a separate checklist. Always start from the ready preview
// so missing guide stats cannot add, remove or silently replace a target.
export function compactManualSetup(full: ReturnType<typeof manualSetup>) {
  const { preview: original, filter } = full;
  const targets = setupTargets(original);
  if (
    !original.stage ||
    original.unmatched === 'hide' ||
    filter.rules.some((r) => r.visibility === 3) ||
    !targets.length ||
    // Preferred GA rules can be the only highlight on a Show target.
    targets.some((s) => s.action !== 2 || s.behavior === 'only') ||
    // This exact color represents Dim in the decoded preview.
    [
      ...Object.values(original.colors ?? {}),
      ...Object.values(original.highlighting?.colors ?? {}),
    ].some((color) => color === '#777777')
  )
    return null;
  const preview = isPickupMode(original)
    ? original
    : { ...original, highlighting: { enabled: false } };
  const basic = compileBasicHighlights(preview);
  if (
    basic.errors.length ||
    !basic.filter.rules.length ||
    basic.filter.rules.length >= filter.rules.length ||
    basic.filter.rules.some((r) => r.visibility === 3)
  )
    return null;
  let code, compact;
  try {
    code = validatedCode(basic.filter);
    compact = decode(code);
  } catch {
    return null;
  }
  // Check the decoded first match, including overlaps between shared types.
  for (const item of targets) {
    for (const typeId of item.typeIds) {
      const hit = { ...targetSample(item), typeId };
      if (
        appearance(filter.rules, hit) !== 'highlight' ||
        appearance(compact.rules, hit) !== 'highlight' ||
        comparisonSamples(item, typeId).some(
          ({ drop }) =>
            appearance(filter.rules, drop) !== appearance(compact.rules, drop),
        )
      )
        return null;
    }
  }
  return {
    compact: true as const,
    preview,
    code,
    filter: compact,
    skipped: full.skipped,
    partial: full.partial
      ? {
          preview,
          filter: compact,
          skipped: full.skipped,
          warnings: basic.warnings,
        }
      : null,
  };
}
