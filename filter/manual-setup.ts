import { hasTarget } from '../data/index';
import type { Build } from '../types/index';
import { decode, validatedCode } from './codec';
import { compile, compileBasicHighlights } from './compiler';
import { partialHighlights } from './partial';
import { hasSealRequirements } from './progression';

export function setupTargets(build: Build) {
  return build.equipment.filter(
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
  let preview = partial?.preview ?? build;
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
      highlighting: { enabled: false },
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
