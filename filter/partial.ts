import { hasTarget } from '../data/index';
import type { Build } from '../types/index';
import { compile } from './compiler';
import { seasonalBuild } from './seasonal';

export function partialTargets(build: Build) {
  if (!build.stage) return null;
  const targets = build.equipment.filter((s) => s.enabled && hasTarget(s));
  const skipped = targets
    .filter((s) => s.unresolved.length > 0)
    .map((s) => s.slot);
  const equipment = targets.filter((s) => !s.unresolved.length);
  if (
    !skipped.length ||
    !equipment.length ||
    targets.some((s) => s.watch && s.unresolved.length)
  )
    return null;
  const preview: Build = {
    ...build,
    name: 'Partial - ' + Array.from(build.name).slice(0, 20).join(''),
    equipment,
    unmatched: 'show',
    categories: {},
  };
  return { preview, skipped };
}

export function partialHighlights(build: Build) {
  const selection = partialTargets(seasonalBuild(build));
  if (!selection) return null;
  const { preview, skipped } = selection;
  const { filter, errors, warnings } = compile(preview);
  if (
    errors.length ||
    filter.rules.some((r) => r.visibility === 3) ||
    !filter.rules.some((r) => r.visibility === 2)
  )
    return null;
  return { preview, skipped, filter, warnings };
}
