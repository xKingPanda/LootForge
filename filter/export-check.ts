import { hasBaseTarget, hasTarget, itemTypes, uniques } from '../data/index';
import type { Build, Equipment, Rule, NativeFilter } from '../types/index';
import { decode, validatedCode } from './codec';
import { compile } from './compiler';
import { previewDrop, type Drop } from './preview';
import { targetSample } from './sample';
import { seasonalBuild } from './seasonal';
import { ordinaryFallbackIndex, ordinaryTargetIds } from './target-policy';
import type { Focus } from './equipment-plan';
import { hasSealRequirements } from './progression';

export function validatedEquipmentExport(
  build: Build,
  filter: NativeFilter,
  focus: ReadonlyMap<string, Focus>,
) {
  const code = validatedExport(build, filter);
  const { rules } = decode(code);
  let targets = 0;
  for (const item of build.equipment) {
    if (
      !item.enabled ||
      !hasTarget(item) ||
      (item.slot === 'Seal' && !hasSealRequirements(item))
    )
      continue;
    const mode = focus.get(item.slot)?.kind;
    const sample = targetSample(item);
    const check = (drop: Drop) => {
      const { rule } = previewDrop(rules, drop);
      if (
        rule?.visibility !== 2 ||
        rule.color === 0xff777777 ||
        (drop.uniqueId &&
          !rule.conditions.some(
            (c) => c.type === 8 && c.ids.includes(drop.uniqueId!),
          ))
      )
        throw Error(
          item.slot +
            ' lost a target in the exported filter. Check the variant before copying.',
        );
      targets++;
    };
    const base = {
      ...sample,
      affixes: mode === 'identity' ? [] : sample.affixes.slice(0, item.minimum),
      greater: [],
      codex: mode === 'codex',
    };
    for (const typeId of item.typeIds) {
      if (!item.specificIds.length) check({ ...base, typeId });
      for (const uniqueId of item.specificIds) {
        for (const rarity of [16, 32])
          if (item.rarity & rarity)
            check({
              ...base,
              typeId,
              uniqueId,
              rarity,
              ancestral: item.ancestral || rarity === 32,
            });
      }
    }
    if (item.watch)
      for (const uniqueId of item.watch.specificIds)
        check({
          ...base,
          typeId: item.watch.typeIds[0],
          uniqueId,
          rarity: 32,
          ancestral: true,
          affixes: [],
        });
  }
  if (!targets)
    throw Error(
      'No usable targets in this variant. Choose another variant or guide.',
    );
  return code;
}

export function validatedExport(build: Build, filter: NativeFilter) {
  const code = validatedCode(filter);
  const ids = ordinaryTargetIds(seasonalBuild(build));
  if (!ids.length) return code;
  const { rules } = decode(code);
  for (const uniqueId of ids) {
    const item = uniques.find((u) => u.ids.includes(uniqueId));
    if (ordinaryFallbackIndex(rules, uniqueId) !== undefined)
      throw Error(
        'Export blocked. The ordinary Unique highlight for ' +
          (item?.name ?? uniqueId) +
          ' is missing or blocked by another rule. Review the target and its colors, then regenerate.',
      );
  }
  return code;
}

function sampleSlots(build: Build) {
  const slots = seasonalBuild(build)
    .equipment.map((s) =>
      s.watch && !hasBaseTarget(s) ? { ...s, typeIds: s.watch.typeIds } : s,
    )
    .filter((s) => s.enabled && s.typeIds.length);
  return [...slots.filter(hasTarget), ...slots.filter((s) => !hasTarget(s))];
}

function listedStats(count: number) {
  return count + (count === 1 ? ' listed stat' : ' listed stats');
}

function slotLabel(slot: Equipment, typeId: number) {
  const name = itemTypes.find((t) => t.id === typeId)?.name;
  return slot.slot + (slot.typeIds.length > 1 ? ' · ' + (name ?? typeId) : '');
}

function examples(slot: Equipment, typeId: number) {
  const target = { ...targetSample(slot), typeId };
  const other: Drop = {
    typeId,
    rarity: /Charm|Seal/.test(slot.slot) ? 4 : 8,
    ancestral: false,
    power: 800,
    affixes: [],
    greater: [],
    codex: false,
  };
  const samples: { label: string; drop: Drop }[] = [];
  if (hasTarget(slot)) {
    samples.push({
      label: 'Target sample · ' + target.greater.length + ' GA',
      drop: target,
    });
    const listed = target.affixes.filter((id) => id > 0);
    if (listed.length && !/Charm|Seal/.test(slot.slot)) {
      const count = Math.min(listed.length, Math.max(slot.minimum, 1));
      const affixes = listed.slice(0, count);
      samples.push({
        label: listedStats(count) + ' · no GA',
        drop: { ...target, affixes, greater: [] },
      });
      if (count > 1)
        samples.push({
          label: listedStats(count - 1) + ' · no GA',
          drop: { ...target, affixes: affixes.slice(0, -1), greater: [] },
        });
    }
  }
  samples.push({
    label: (other.rarity === 4 ? 'Rare' : 'Legendary') + ' · no listed stats',
    drop: other,
  });
  if (other.rarity === 8) {
    samples.push(
      {
        label: 'Horadric Legendary · no listed stats',
        drop: { ...other, horadric: true },
      },
      { label: 'Rare · no listed stats', drop: { ...other, rarity: 4 } },
      {
        label: 'One unrelated Greater Affix',
        drop: {
          ...other,
          ancestral: true,
          greater: [-1],
          affixes: [-1],
        },
      },
      { label: 'Codex upgrade', drop: { ...other, codex: true } },
    );
  }
  samples.push(
    { label: 'Other Unique', drop: { ...other, rarity: 16 } },
    { label: 'Other Mythic', drop: { ...other, rarity: 32 } },
  );
  return samples;
}

export function outcome(rules: Rule[], drop: Drop) {
  const result = previewDrop(rules, drop);
  const appearance =
    result.rule?.visibility === 2 && result.rule.color === 0xff777777
      ? 'Dimmed'
      : result.appearance;
  return {
    appearance,
    color: result.rule?.color,
    first: result.rule
      ? '#' + (result.index + 1) + ' · ' + result.rule.name
      : 'No matching rule',
    explanation:
      appearance === 'Dimmed'
        ? result.explanation.replace(/^Highlighted/, 'Dimmed')
        : result.explanation,
  };
}

export function exportSamples(build: Build, code: string) {
  const { rules } = decode(code);
  return sampleSlots(build).flatMap((slot) =>
    slot.typeIds.map((typeId) => {
      return {
        slot: slot.slot,
        label: slotLabel(slot, typeId),
        key: slot.slot + ':' + typeId,
        samples: examples(slot, typeId).map(({ label, drop }) => ({
          label,
          ...outcome(rules, drop),
        })),
      };
    }),
  );
}

export function comparisonSamples(slot: Equipment, typeId: number) {
  // A lost keep-visible exception should show an ordinary miss first.
  const candidates = examples(slot, typeId).sort(
    (a, b) => a.drop.affixes.length - b.drop.affixes.length,
  );
  if (hasTarget(slot) && !/Charm|Seal/.test(slot.slot)) {
    const target = targetSample(slot);
    const listed = target.affixes.filter((id) => id > 0);
    // Probe alternatives beyond the leading stats. A guide can replace a
    // secondary affix while the first threshold sample still passes.
    const count = Math.max(slot.minimum, 1);
    if (listed.length >= count) {
      const leading = listed.slice(0, count - 1);
      for (const stat of slot.affixes) {
        if (stat.mode === 'ignored' || leading.includes(stat.id)) continue;
        const affixes = [...leading, stat.id];
        candidates.push({
          label: listedStats(count) + ' · no GA',
          drop: { ...target, typeId, affixes, greater: [] },
        });
      }
    }
    // A perfect all-GA target would mask a change from one GA to two.
    if (target.ancestral && target.greater.length > 1) {
      candidates.push({
        label: 'Ancestral · 1 GA',
        drop: { ...target, typeId, greater: target.greater.slice(0, 1) },
      });
    }
    for (const rarity of [8, 4]) {
      for (let n = listed.length; n >= 0; n--) {
        candidates.push({
          label:
            (rarity === 8 ? 'Legendary' : 'Rare') +
            ' · ' +
            listedStats(n) +
            ' · no GA' +
            (target.ancestral ? ' · Ancestral' : ''),
          drop: {
            ...target,
            typeId,
            rarity,
            uniqueId: undefined,
            setId: undefined,
            affixes: listed.slice(0, n),
            greater: [],
          },
        });
      }
    }
  }
  return candidates;
}

export type Change = {
  slot: string;
  example: string;
  before: string;
  first: string;
};

// Compare the same drops on both sides. A stage can raise the threshold
// within an item type even when the list of hidden types is unchanged.
export function newlyHidden(before: Build, after: Build): Change[] | null {
  try {
    const old = compile(before);
    const next = compile(after);
    if (old.errors.length || next.errors.length) return null;
    const left = decode(validatedCode(old.filter)).rules;
    const right = decode(validatedCode(next.filter)).rules;
    if (!right.some((rule) => rule.enabled && rule.visibility === 3)) return [];
    const changes: Change[] = [];
    for (const slot of sampleSlots(before)) {
      for (const typeId of slot.typeIds) {
        const candidates = comparisonSamples(slot, typeId);
        for (const { label, drop } of candidates) {
          const current = outcome(right, drop);
          if (current.appearance !== 'Hidden') continue;
          const previous = outcome(left, drop);
          if (previous.appearance === 'Hidden') continue;
          changes.push({
            slot: slotLabel(slot, typeId),
            example: label,
            before: previous.appearance,
            first: current.first,
          });
          break;
        }
      }
    }
    return changes;
  } catch {
    return null;
  }
}
