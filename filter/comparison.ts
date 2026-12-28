import { aspectById } from '../data/aspect-catalog';
import {
  affixes,
  hasTarget,
  itemTypes,
  stages,
  talismanSets,
  uniques,
} from '../data/index';
import type { Build, Equipment, NativeFilter, Rule } from '../types/index';
import { decode, validatedCode } from './codec';
import { compile } from './compiler';
import { comparisonSamples, outcome } from './export-check';
import { partialHighlights } from './partial';
import { seasonalBuild, unavailableItem } from './seasonal';

type PreviousCopy = { code: string; skipped: string[] };
function snapshot(build: Build, copy?: PreviousCopy) {
  try {
    if (copy) return { rules: decode(copy.code).rules, skipped: copy.skipped };
    const full = compile(build);
    const partial = full.errors.length ? partialHighlights(build) : null;
    if (full.errors.length && !partial) return { error: full.errors[0] };
    const rules = decode(validatedCode(partial?.filter ?? full.filter)).rules;
    return { rules, skipped: partial?.skipped ?? [] };
  } catch (error) {
    return { error: (error as Error).message };
  }
}

const stats = new Map(affixes.map((a) => [a.id, a.name]));
const statName = (id: number) => stats.get(id) ?? String(id);
const typeName = (id: number) =>
  itemTypes.find((t) => t.id === id)?.name ?? String(id);

function describe(slot?: Equipment) {
  if (!slot?.enabled || !hasTarget(slot)) return 'No active target';
  const items = slot.specificIds.map(
    (id) => uniques.find((u) => u.ids.includes(id))?.name ?? id,
  );
  return [
    slot.typeIds.map(typeName).join(', '),
    [...new Set(items)].join(', '),
    slot.aspectId && (aspectById(slot.aspectId)?.name ?? slot.aspectId),
    slot.setId &&
      (talismanSets.find((s) => s.id === slot.setId)?.name ?? slot.setId),
    slot.stageOverride &&
      'Pinned to ' + stages.find((s) => s.id === slot.stageOverride)?.label,
    slot.ancestral && 'Ancestral',
    slot.minPower && 'Power ' + slot.minPower + '+',
    slot.minGreater && slot.minGreater + '+ GA',
    slot.minimum && 'Match ' + slot.minimum,
    slot.affixes
      .map(
        (a) =>
          (a.greater ? '★ ' : '') +
          statName(a.id) +
          (a.mode && a.mode !== 'preferred' ? ' (' + a.mode + ')' : ''),
      )
      .join(', '),
    slot.behavior === 'highlight' && 'Keep others visible',
    slot.behavior === 'only' && 'Keep matches only (paused)',
    slot.unresolved.length && 'Review ' + slot.unresolved.join(', '),
  ]
    .filter(Boolean)
    .join(' · ');
}

function describeResult(result: ReturnType<typeof outcome>) {
  if (result.appearance === 'Show normally' || result.appearance === 'Shown')
    return 'Visible';
  if (result.appearance !== 'Highlighted' || result.color === undefined)
    return result.appearance;
  return (
    'Highlighted #' + (result.color & 0xffffff).toString(16).padStart(6, '0')
  );
}

type Row = { sample: string; before: string; after: string; hidden: boolean };

// Compare the same drop against each decoded export. A removed target and a
// newly added one can have different item types and different preferred stats.
function changes(
  slots: (Equipment | undefined)[],
  left: Rule[],
  right: Rule[],
) {
  const rows: Row[] = [];
  const seen = new Set<string>();
  for (const slot of slots) {
    if (!slot?.enabled) continue;
    for (const id of slot.typeIds) {
      for (const { label, drop } of comparisonSamples(slot, id)) {
        const a = outcome(left, drop);
        const b = outcome(right, drop);
        const from = describeResult(a);
        const to = describeResult(b);
        const key = [id, from, to].join('/');
        if (from === to || seen.has(key)) continue;
        seen.add(key);
        const names = drop.affixes.filter((n) => n > 0).map(statName);
        if (drop.uniqueId)
          names.unshift(
            uniques.find((u) => u.ids.includes(drop.uniqueId!))?.name ??
              String(drop.uniqueId),
          );
        rows.push({
          sample: [typeName(id), label, names.join(', ')]
            .filter(Boolean)
            .join(' · '),
          before: from + ' · ' + a.first,
          after: to + ' · ' + b.first,
          hidden: to === 'Hidden',
        });
      }
    }
  }
  return rows.sort((a, b) => Number(b.hidden) - Number(a.hidden));
}

export function firstSetupChange(
  previousCode: string,
  next: { preview: Build; filter: NativeFilter },
) {
  let prior: NativeFilter;
  try {
    prior = decode(previousCode);
  } catch {
    return;
  }
  if (prior.rules.length > 25 || prior.rules.some((r) => r.visibility === 3))
    return;
  for (const item of next.preview.equipment) {
    const [row] = changes([item], prior.rules, next.filter.rules);
    if (row) return row;
  }
}

export function compareBuilds(
  before: Build,
  after: Build,
  copy?: PreviousCopy,
) {
  const left = snapshot(before, copy);
  const right = snapshot(after);
  if (
    !copy ||
    !left.rules?.some((rule) =>
      rule.conditions.some((c) => c.type === 8 && c.ids.some(unavailableItem)),
    )
  )
    before = seasonalBuild(before);
  after = seasonalBuild(after);
  const names = new Set(
    [...before.equipment, ...after.equipment].map((s) => s.slot),
  );
  const slots = [...names]
    .map((slot) => {
      const old = before.equipment.find((s) => s.slot === slot);
      const next = after.equipment.find((s) => s.slot === slot);
      const rows =
        left.rules && right.rules
          ? changes([old, next], left.rules, right.rules)
          : [];
      return {
        slot,
        before: describe(old),
        after: describe(next),
        rows,
        hidden: rows.some((r) => r.hidden),
      };
    })
    .filter((s) => s.before !== s.after || s.rows.length)
    .sort((a, b) => Number(b.hidden) - Number(a.hidden));
  return { left, right, slots };
}
