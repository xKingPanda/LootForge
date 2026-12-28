import {
  affixes,
  hasBaseTarget,
  hasTarget,
  itemTypes,
  setSlotStage,
  stages,
  uniques,
} from '../data/index';
import type { Build, Equipment, Rule, SlotGoal } from '../types/index';
import { comparisonSamples, outcome } from './export-check';
import { manualSetup } from './manual-setup';
import { matches, type Drop } from './preview';
import { trackableTalisman } from './progression';
import { rollLimit } from './roll-limit';
import { targetSample } from './sample';
import { seasonalBuild, seasonalSlot } from './seasonal';

export type Upgrade = {
  goal: SlotGoal;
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
  2: 'Magic',
  4: 'Rare',
  8: 'Legendary',
  16: 'Unique',
  32: 'Mythic',
  64: 'Set',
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

function chaseTarget(item: Equipment): Equipment {
  const watch = item.watch!;
  return {
    linkedTarget: true,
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
}

export function obtainedTarget(
  build: Build,
  item: Equipment,
  mythic: boolean,
): Equipment {
  const base =
    item.watch && (!item.obtained || mythic) ? chaseTarget(item) : item;
  const next = {
    ...base,
    stageOverride: base.stageOverride ?? build.stage,
    obtained: true as const,
    minGreater: (base.minGreater ?? 0) + 1,
  };
  if (mythic) {
    return {
      ...next,
      rarity: 32,
      quality: 'mythic',
      ...(namedOnly(base) && build.journey ? { linkedTarget: true } : {}),
    };
  }
  if (namedOnly(base)) {
    if (base.linkedTarget || build.journey) next.linkedTarget = true;
    if (base.rarity === 48) {
      next.rarity = 16;
      next.quality = 'unique';
      next.watch = {
        typeIds: base.typeIds,
        specificIds: base.specificIds,
        rarity: 32,
      };
    }
  }
  return next;
}

function replace(build: Build, item: Equipment, target: Equipment): Build {
  return {
    ...build,
    equipment: build.equipment.map((s) => (s === item ? target : s)),
  };
}

function watchDrops(item: Equipment) {
  const w = item.watch;
  if (!w) return [];
  return w.specificIds.flatMap((uniqueId) =>
    [16, 32]
      .filter((q) => w.rarity & q)
      .map((rarity) => ({
        ...targetSample(item),
        typeId: w.typeIds[0],
        uniqueId,
        rarity,
        affixes: [],
        greater: [],
        ancestral: rarity === 32,
      })),
  );
}

export function previewActivity(
  build: Build,
  source: Equipment,
  goal: 'pause' | 'resume',
  combined?: Build,
): Upgrade | { reason: string; overlap?: Overlap } {
  const item = seasonalSlot(source);
  const resume = goal === 'resume';
  if (
    !hasTarget(item) ||
    (resume ? !item.paused || item.enabled : !item.enabled)
  )
    return {
      reason: resume ? 'Choose a paused target.' : 'Choose an active target.',
    };
  const target = { ...source, enabled: resume };
  if (resume) delete target.paused;
  else target.paused = true;
  const next = combined ?? replace(build, source, target);
  if (
    !seasonalBuild(next).equipment.some(
      (s) => s.enabled && hasTarget(s) && !s.unresolved.length,
    )
  )
    return { reason: 'Keep at least one active target in your filter.' };
  const left = manualSetup(build, null);
  const right = manualSetup(next, null);
  if (JSON.stringify(left.skipped) !== JSON.stringify(right.skipped))
    return { reason: 'Resolve the skipped slots before changing this item.' };
  const active = resume ? right : left;
  const inactive = resume ? left : right;
  const current = resume ? seasonalSlot(target) : item;
  const isolated = manualSetup(active.preview, item.slot).filter.rules;
  let overlap: Overlap | undefined;
  const drops = [
    ...probes(current, active.preview.equipment),
    ...watchDrops(current),
  ];
  for (const drop of drops) {
    if (
      highlight(isolated, drop) === undefined ||
      highlight(active.filter.rules, drop) === undefined
    )
      continue;
    const other = outcome(inactive.filter.rules, drop);
    if (other.appearance === 'Highlighted') {
      overlap ??= diagnoseOverlap(
        inactive.preview,
        item,
        drop,
        other.first,
        resume ? 'Resume' : 'Pause',
      );
      continue;
    }
    let keep: { item: Equipment; drop: Drop } | undefined;
    if (resume) keep = { item: current, drop };
    else
      for (const peer of right.preview.equipment) {
        if (!peer.enabled || !hasTarget(peer)) continue;
        const survivor = [targetSample(peer), ...watchDrops(peer)].find(
          (d) =>
            highlight(left.filter.rules, d) !== undefined &&
            highlight(right.filter.rules, d) !== undefined,
        );
        if (survivor) {
          keep = { item: peer, drop: survivor };
          break;
        }
      }
    if (!keep)
      return { reason: 'Keep an active highlight for another target.' };
    return {
      next,
      goal,
      exportPlan: right,
      sample: describeDrop(drop, current),
      missDrop: drop,
      hitDrop: keep.drop,
      before: outcome(left.filter.rules, drop),
      after: outcome(right.filter.rules, drop),
      hit: {
        sample: describeDrop(keep.drop, keep.item),
        result: outcome(right.filter.rules, keep.drop),
      },
      previousCount: left.filter.rules.length,
      recolored: recoloredSlots(left, right, [item.slot]),
    };
  }
  return overlap
    ? { reason: overlap.slot + ' still highlights this drop.', overlap }
    : {
        reason: item.slot.startsWith('Charm')
          ? 'Other Charm targets still cover these drops. Keep them open unless you have finished those Charms too.'
          : 'Other rules already cover these drops. This change would leave their highlights unchanged.',
      };
}

function recordTalisman(
  build: Build,
  item: Equipment,
): Upgrade | { reason: string } {
  const next = replace(build, item, { ...item, obtained: true });
  const exportPlan = manualSetup(next, null);
  const drop = targetSample(item);
  const after = outcome(exportPlan.filter.rules, drop);
  if (
    after.appearance !== 'Highlighted' ||
    exportPlan.code !== manualSetup(build, null).code
  )
    return { reason: 'Review this target in the editor.' };
  const sample = describeDrop(drop, item);
  return {
    next,
    goal: 'found',
    exportPlan,
    sample,
    missDrop: drop,
    hitDrop: drop,
    before: after,
    after,
    hit: { sample, result: after },
    previousCount: exportPlan.filter.rules.length,
    recolored: [],
  };
}

export function nextUpgrade(
  build: Build,
  slot: string,
  goal: SlotGoal = 'improve',
): Upgrade | { reason: string; overlap?: Overlap } {
  // Prove the live target while keeping the saved item intact for edits and Undo.
  const source = build.equipment.find((s) => s.slot === slot);
  if (!build.stage) return { reason: 'Choose a gear stage first.' };
  if (build.unmatched === 'hide')
    return { reason: 'Switch to Show or Dim before tightening an item.' };
  if (!source) return { reason: 'Choose an active gear target.' };
  const item = seasonalSlot(source);
  if (!hasTarget(item) || item.action !== 2)
    return { reason: 'Choose an active gear target.' };
  if (item.unresolved.length)
    return { reason: 'Review the missing guide stats for this item first.' };
  try {
    if (goal === 'pause' || goal === 'resume')
      return previewActivity(build, source, goal);
    if (
      goal === 'found' &&
      item.enabled &&
      !item.obtained &&
      item.behavior !== 'only' &&
      trackableTalisman(item)
    )
      return recordTalisman(build, source);
  } catch (error) {
    return { reason: (error as Error).message };
  }
  if (!item.enabled || /Charm|Seal/.test(slot))
    return { reason: 'Choose an active gear target.' };
  const index = stages.findIndex(
    (s) => s.id === (item.stageOverride ?? build.stage),
  );
  if (index < 0) return { reason: 'Choose a valid item stage first.' };
  const chase = goal === 'chase';
  const mythic = goal === 'mythic';
  const found = goal === 'found' || mythic;
  if (!found && !hasBaseTarget(item))
    return { reason: 'Choose an active gear target.' };
  if (
    mythic &&
    (item.watch?.rarity ?? item.rarity) !== 48 &&
    !(item.obtained && item.rarity === 16 && item.watch?.rarity === 32)
  )
    return { reason: 'Choose a target with both Unique and Mythic versions.' };
  if (found && !item.watch && (!item.specificIds.length || !(item.rarity & 48)))
    return { reason: 'Choose a named Unique or Mythic target.' };
  if (
    found &&
    (!item.watch || (item.obtained && !mythic)) &&
    (item.minGreater ?? 0) >= rollLimit(item)
  )
    return {
      reason:
        'This item already requires the maximum number of Greater Affixes.',
    };
  if (chase && (!item.watch || item.obtained))
    return { reason: 'Choose an item with a linked named goal.' };
  if (!chase && !found && index === stages.length - 1)
    return { reason: 'This item is already at Final rolls.' };
  try {
    const left = manualSetup(build, null);
    const original = left.filter.rules;
    const isolated = manualSetup(build, slot).filter.rules;
    const drops = [
      ...(found ? watchDrops(item) : []),
      ...probes(item, left.preview.equipment),
    ]
      .flatMap((drop) =>
        item.rarity === 48 && drop.uniqueId && drop.rarity === 32
          ? [{ ...drop, rarity: 16 }, drop]
          : [drop],
      )
      .filter((d) => highlight(isolated, d) !== undefined)
      .sort(
        (a, b) =>
          a.greater.length - b.greater.length ||
          a.affixes.length - b.affixes.length,
      );
    let overlap: Overlap | undefined;
    const candidates = chase
      ? [{ id: 'named', label: 'Named item only' }]
      : found
        ? [{ id: 'found', label: 'Better named rolls' }]
        : goal === 'final'
          ? stages.slice(-1)
          : stages.slice(index + 1);
    for (const stage of candidates) {
      const next = chase
        ? replace(build, source, chaseTarget(item))
        : found
          ? replace(build, source, obtainedTarget(build, item, mythic))
          : setSlotStage(build, slot, stage.id);
      const target = seasonalSlot(next.equipment.find((s) => s.slot === slot)!);
      if (
        item.obtained &&
        goal === 'improve' &&
        (target.minGreater ?? 0) < (item.minGreater ?? 0)
      )
        continue;
      if (
        target.action !== item.action ||
        (!chase &&
          !found &&
          ((target.rarity & item.rarity) !== target.rarity ||
            target.minimum < item.minimum ||
            target.greater < item.greater ||
            (target.minGreater ?? 0) < (item.minGreater ?? 0) ||
            (!target.ancestral && item.ancestral))) ||
        ((!found || (item.watch && !item.obtained)) &&
          item.affixes.some((a) => a.mode === 'required'))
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
      if (
        (!found || (item.obtained && !mythic)) &&
        watchDrops(item).some((drop) =>
          [isolated, original, stricter, proposed].some(
            (rules) => highlight(rules, drop) === undefined,
          ),
        )
      )
        return {
          reason:
            'The linked item would lose its highlight. Keep this slot unchanged.',
        };
      if (
        found &&
        watchDrops(target).some((d) => highlight(proposed, d) === undefined)
      )
        return { reason: 'The Mythic version would lose its highlight.' };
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
        const example =
          chase || found
            ? hit
            : (nearbyHits(drop, target).find(
                (candidate) =>
                  highlight(stricter, candidate) !== undefined &&
                  outcome(proposed, candidate).appearance === 'Highlighted',
              ) ?? hit);
        return {
          next,
          goal,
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
