import {
  affixes,
  hasTarget,
  itemTypes,
  setSlotStage,
  stages,
  uniques,
} from '../data/index';
import type { Build, Equipment, Rule } from '../types/index';
import { comparisonSamples, outcome } from './export-check';
import { manualSetup } from './manual-setup';
import { matches, type Drop } from './preview';
import { rollLimit } from './roll-limit';
import { targetSample } from './sample';

export type Upgrade = {
  next: Build;
  exportPlan: ReturnType<typeof manualSetup>;
  sample: string;
  missDrop: Drop;
  hitDrop: Drop;
  before: ReturnType<typeof outcome>;
  after: ReturnType<typeof outcome>;
  hit: { sample: string; result: ReturnType<typeof outcome> };
  previousCount: number;
  recolored: string[];
};

type Overlap = {
  slot: string;
  sample: string;
  rule: string;
  stage: string;
};

const rarities: Record<number, string> = {
  4: 'Rare',
  8: 'Legendary',
  16: 'Unique',
  32: 'Mythic',
};

function describeDrop(drop: Drop, target: Equipment, peer?: Equipment) {
  const type = itemTypes.find((t) => t.id === drop.typeId)?.name;
  const { uniqueId } = drop;
  const unique = uniqueId && uniques.find((u) => u.ids.includes(uniqueId));
  const quality = drop.ancestral
    ? 'Ancestral'
    : target.ancestral && 'Non-Ancestral';
  const stats = drop.affixes
    .filter((id) => id > 0)
    .map(
      (id) =>
        (drop.greater.includes(id) ? '★ ' : '') +
        affixes.find((a) => a.id === id)!.name,
    );
  return [
    [quality, rarities[drop.rarity], type].filter(Boolean).join(' '),
    unique && unique.name,
    (target.minPower || peer?.minPower) && 'Power ' + drop.power,
    stats.join(', ') || 'No listed stats',
    drop.greater.length ? drop.greater.length + ' GA' : 'No GA',
  ]
    .filter(Boolean)
    .join(' · ');
}

function highlight(rules: Rule[], drop: Drop) {
  const rule = rules.find(
    (r) => r.enabled && r.conditions.every((c) => matches(c, drop)),
  );
  return rule?.visibility === 2 && rule.color !== 0xff777777
    ? rule.color
    : undefined;
}

function nearbyHits(miss: Drop, target: Equipment): Drop[] {
  const options: Drop[] = [];
  if (target.ancestral && !miss.ancestral)
    options.push({ ...miss, ancestral: true });
  if (miss.affixes.length < rollLimit(target)) {
    for (const stat of target.affixes)
      if (stat.mode !== 'ignored' && !miss.affixes.includes(stat.id))
        options.push({ ...miss, affixes: [...miss.affixes, stat.id] });
  }
  if (miss.ancestral)
    for (const id of miss.affixes)
      if (!miss.greater.includes(id))
        options.push({ ...miss, greater: [...miss.greater, id] });
  return options;
}

function probes(item: Equipment, equipment: Equipment[]) {
  const target = targetSample(item);
  return item.typeIds.flatMap((typeId) => {
    const shared = new Set(
      equipment
        .filter(
          (s) =>
            s.enabled && s.slot !== item.slot && s.typeIds.includes(typeId),
        )
        .flatMap((s) =>
          s.affixes.filter((a) => a.mode !== 'ignored').map((a) => a.id),
        ),
    );
    const rolls = shared.size
      ? item.affixes
          .filter((a) => a.mode !== 'ignored')
          .sort((a, b) => Number(shared.has(a.id)) - Number(shared.has(b.id)))
          .slice(0, Math.max(item.minimum, 1))
          .map((a) => a.id)
      : target.affixes;
    return [
      {
        ...target,
        typeId,
        affixes: rolls,
        greater: rolls.slice(0, item.minGreater ?? 0),
      },
      ...comparisonSamples(item, typeId).map(({ drop }) => drop),
    ];
  });
}

export function recoloredSlots(
  before: ReturnType<typeof manualSetup>,
  after: ReturnType<typeof manualSetup>,
  exclude: string[],
): string[] {
  return before.preview.equipment
    .filter(
      (s) =>
        !exclude.includes(s.slot) &&
        s.enabled &&
        hasTarget(s) &&
        probes(s, before.preview.equipment).some((drop) => {
          const a = highlight(before.filter.rules, drop);
          const b = highlight(after.filter.rules, drop);
          return a !== undefined && b !== undefined && a !== b;
        }),
    )
    .map((s) => s.slot);
}

function diagnoseOverlap(
  preview: Build,
  target: Equipment,
  drop: Drop,
  rule: string,
  stage: string,
): Overlap | undefined {
  try {
    const peers = preview.equipment.filter(
      (s) =>
        s.slot !== target.slot &&
        s.enabled &&
        hasTarget(s) &&
        s.typeIds.includes(drop.typeId) &&
        highlight(manualSetup(preview, s.slot).filter.rules, drop) !==
          undefined,
    );
    if (peers.length !== 1) return;
    const [peer] = peers;
    const without = manualSetup(
      {
        ...preview,
        equipment: preview.equipment.filter((s) => s !== peer),
      },
      null,
    );
    if (highlight(without.filter.rules, drop) !== undefined) return;
    return {
      slot: peer.slot,
      sample: describeDrop(drop, target, peer),
      rule,
      stage,
    };
  } catch {
    return;
  }
}

export function namedOnly(item: Equipment) {
  return (
    !!item.specificIds.length &&
    !item.watch &&
    !item.affixes.length &&
    !item.ancestral &&
    !item.minPower &&
    item.action === 2 &&
    !item.minGreater &&
    item.stageOverride === 'starter'
  );
}

function chaseTarget(build: Build, item: Equipment): Build {
  const watch = item.watch!;
  const named: Equipment = {
    slot: item.slot,
    enabled: true,
    stageOverride: 'starter',
    typeIds: watch.typeIds,
    specificIds: watch.specificIds,
    rarity: watch.rarity,
    quality:
      watch.rarity === 48
        ? 'either'
        : watch.rarity === 32
          ? 'mythic'
          : 'unique',
    affixes: [],
    minimum: 0,
    greater: 0,
    ancestral: false,
    unresolved: [],
    action: 2,
    ...(item.priority === undefined ? {} : { priority: item.priority }),
    ...(item.behavior ? { behavior: item.behavior } : {}),
  };
  return {
    ...build,
    equipment: build.equipment.map((s) => (s === item ? named : s)),
  };
}

export function nextUpgrade(
  build: Build,
  slot: string,
  goal: 'improve' | 'chase' = 'improve',
): Upgrade | { reason: string; overlap?: Overlap } {
  const item = build.equipment.find((s) => s.slot === slot);
  if (!build.stage) return { reason: 'Choose a gear stage first.' };
  if (build.unmatched === 'hide')
    return { reason: 'Switch to Show or Dim before tightening an item.' };
  if (!item?.enabled || !hasTarget(item) || /Charm|Seal/.test(slot))
    return { reason: 'Choose an active gear target.' };
  if (item.unresolved.length)
    return { reason: 'Review the missing guide stats for this item first.' };
  const index = stages.findIndex(
    (s) => s.id === (item.stageOverride ?? build.stage),
  );
  if (index < 0) return { reason: 'Choose a valid item stage first.' };
  const chase = goal === 'chase';
  if (chase && !item.watch)
    return { reason: 'Choose an item with a linked named goal.' };
  if (!chase && index === stages.length - 1)
    return { reason: 'This item is already at Final rolls.' };
  try {
    const left = manualSetup(build, null);
    const original = left.filter.rules;
    const isolated = manualSetup(build, slot).filter.rules;
    const drops = probes(item, left.preview.equipment)
      .filter((d) => highlight(isolated, d) !== undefined)
      .sort(
        (a, b) =>
          a.greater.length - b.greater.length ||
          a.affixes.length - b.affixes.length,
      );
    let overlap: Overlap | undefined;
    const candidates = chase
      ? [{ id: 'named', label: 'Named item only' }]
      : stages.slice(index + 1);
    for (const stage of candidates) {
      const next = chase
        ? chaseTarget(build, item)
        : setSlotStage(build, slot, stage.id);
      const target = next.equipment.find((s) => s.slot === slot)!;
      if (
        target.action !== item.action ||
        (!chase &&
          ((target.rarity & item.rarity) !== target.rarity ||
            target.minimum < item.minimum ||
            target.greater < item.greater ||
            (target.minGreater ?? 0) < (item.minGreater ?? 0) ||
            (!target.ancestral && item.ancestral))) ||
        item.affixes.some((a) => a.mode === 'required')
      )
        return {
          reason:
            'This item has custom requirements. Adjust its advanced rules in the editor.',
        };
      const right = manualSetup(next, null);
      if (JSON.stringify(left.skipped) !== JSON.stringify(right.skipped))
        return {
          reason: 'Resolve the skipped slots before tightening this item.',
        };
      const unchanged = left.code === right.code;
      if (unchanged && overlap) continue;
      const proposed = right.filter.rules;
      const stricter = manualSetup(next, slot).filter.rules;
      const hit = targetSample(target);
      const result = outcome(proposed, hit);
      if (item.watch) {
        for (const rarity of [16, 32].filter((q) => item.watch!.rarity & q)) {
          for (const typeId of item.watch.typeIds) {
            for (const uniqueId of item.watch.specificIds) {
              const goalDrop = {
                ...hit,
                typeId,
                uniqueId,
                rarity,
                ancestral: rarity === 32,
                affixes: [],
                greater: [],
              };
              if (
                [isolated, original, stricter, proposed].some(
                  (rules) => highlight(rules, goalDrop) === undefined,
                )
              )
                return {
                  reason:
                    'The linked item would lose its highlight. Keep this slot unchanged.',
                };
            }
          }
        }
      }
      if (
        !unchanged &&
        (highlight(stricter, hit) === undefined ||
          result.appearance !== 'Highlighted')
      )
        return {
          reason:
            'Check this item in the editor. Its target sample no longer highlights.',
        };
      for (const drop of drops) {
        if (highlight(stricter, drop) !== undefined) continue;
        const before = outcome(original, drop);
        const after = outcome(proposed, drop);
        if (before.appearance !== 'Highlighted') continue;
        if (after.appearance === 'Highlighted') {
          overlap ??= diagnoseOverlap(
            right.preview,
            target,
            drop,
            after.first,
            stage.label,
          );
          continue;
        }
        const example = chase
          ? hit
          : (nearbyHits(drop, target).find(
              (candidate) =>
                highlight(stricter, candidate) !== undefined &&
                outcome(proposed, candidate).appearance === 'Highlighted',
            ) ?? hit);
        return {
          next,
          exportPlan: right,
          sample: describeDrop(drop, target),
          missDrop: drop,
          hitDrop: example,
          before,
          after,
          hit: {
            sample: describeDrop(example, target),
            result: outcome(proposed, example),
          },
          previousCount: original.length,
          recolored: recoloredSlots(left, right, [slot]),
        };
      }
    }
    return overlap
      ? { reason: overlap.slot + ' still highlights this drop.', overlap }
      : {
          reason:
            'Keep playing. Your current filter already covers these drops. No new code needed.',
        };
  } catch (error) {
    return { reason: (error as Error).message };
  }
}
