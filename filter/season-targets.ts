import {
  hasBaseTarget,
  hasTarget,
  itemTypeException,
  itemTypes,
  slotsFor,
  stages,
  talismanSets,
  uniques,
} from '../data/index';
import type { Build, Equipment } from '../types/index';
import {
  hasSealRequirements,
  trackableTalisman,
  validWatch,
} from './progression';
import { goalOptions } from './slot-goals';
import { seasonalBuild } from './seasonal';

export type SeasonTarget = {
  slot: string;
  label: string;
  name: string;
  ids: number[];
  rarity: number;
  state: 'wanted' | 'improving' | 'paused';
  obtained: boolean;
  obtainedRarity: number;
  canUpdate: boolean;
  alsoNeededNext: boolean;
  nextRarity: number;
};

type Item = NonNullable<Equipment['watch']>;

function named(item: Item) {
  if (!item.specificIds.length || ![16, 32, 48].includes(item.rarity)) return;
  return uniques.find(
    (u) =>
      item.typeIds.includes(u.typeId!) &&
      item.specificIds.every((id) => u.ids.includes(id)),
  );
}

function slotLabel(slot: string, item: Item) {
  if (item.typeIds.length === 1 && /weapon|off-hand/i.test(slot)) {
    const type = itemTypes.find((t) => t.id === item.typeIds[0]);
    if (type) return type.name;
  }
  return slot;
}

export function targetsFor(build: Build) {
  const targets: SeasonTarget[] = [];
  const skipped: string[] = [];
  const layout = slotsFor(build.class, build.weaponMode);
  const stage = stages.findIndex((s) => s.id === build.stage);
  for (const item of build.equipment) {
    if ((!item.enabled && !item.paused) || !hasTarget(item)) continue;
    const slot = layout.find((s) => s.slot === item.slot);
    const base = named(item);
    const watch = item.watch && named(item.watch);
    if (
      !slot ||
      item.unresolved.length ||
      (hasBaseTarget(item) &&
        (!item.typeIds.length ||
          item.typeIds.some(
            (id) =>
              !slot.typeIds.includes(id) &&
              !itemTypeException(item, build.class, id),
          ))) ||
      (item.specificIds.length && !base) ||
      (item.watch && (!watch || !validWatch(build, item, layout)))
    ) {
      skipped.push(item.slot);
      continue;
    }
    if (item.slot === 'Seal' && !hasSealRequirements(item)) continue;
    const canUpdate = goalOptions(build, item).length > 0;
    const add = (target: Item, name: string, isBase: boolean) => {
      const obtainedRarity =
        isBase && base && item.obtained
          ? item.rarity === 48
            ? (build.variants?.shared?.find((s) => s.slot === item.slot)
                ?.rarity ?? 0)
            : item.rarity
          : 0;
      const improving =
        isBase &&
        (item.obtained ||
          (!base &&
            stage >= 0 &&
            item.stageOverride &&
            stages.findIndex((s) => s.id === item.stageOverride) > stage));
      targets.push({
        slot: item.slot,
        label: slotLabel(item.slot, target),
        name,
        ids: [...new Set(target.specificIds)],
        rarity: target.rarity,
        state: item.paused ? 'paused' : improving ? 'improving' : 'wanted',
        obtained:
          !!obtainedRarity ||
          (!base && !!item.obtained && trackableTalisman(item)),
        obtainedRarity,
        canUpdate: canUpdate && (!watch || !isBase || base === watch),
        alsoNeededNext: false,
        nextRarity: 0,
      });
    };
    if (watch && item.watch) {
      // A watch can coexist with a starter Unique in the same slot.
      if (watch === base) {
        add(
          {
            typeIds: item.watch.typeIds,
            specificIds: [...item.specificIds, ...item.watch.specificIds],
            rarity: item.rarity | item.watch.rarity,
          },
          watch.name,
          true,
        );
      } else {
        add(item.watch, watch.name, false);
        if (base) add(item, base.name, true);
      }
    } else {
      const set = item.setId && talismanSets.find((s) => s.id === item.setId);
      add(
        item,
        base?.name || (set && set.name) || slotLabel(item.slot, item),
        true,
      );
    }
  }
  return { targets, skipped };
}

function compatible(a: Build, b: Build) {
  return (
    a.class === b.class &&
    a.source === b.source &&
    a.dataVersion === b.dataVersion &&
    a.season === b.season
  );
}

function sameItem(a: SeasonTarget, b: SeasonTarget) {
  return (
    (a.slot === b.slot ||
      (/^Ring [12]$/.test(a.slot) && /^Ring [12]$/.test(b.slot)) ||
      (/^Charm [1-6]$/.test(a.slot) && /^Charm [1-6]$/.test(b.slot))) &&
    a.ids.some((id) => b.ids.includes(id))
  );
}

export function matchingFinds(
  build: Build,
  goals: SeasonTarget[],
  destinationId: string,
) {
  const matches = new Map<SeasonTarget, number>();
  const variants = build.variants;
  if (!variants) return matches;
  for (const entry of variants.entries) {
    if (entry.id === destinationId) continue;
    const source = entry.id === variants.activeId ? build : entry.build;
    if (
      !source ||
      !compatible(build, source) ||
      !source.equipment.some((s) => s.obtained)
    )
      continue;
    const finds = targetsFor(source).targets.filter((t) => t.obtainedRarity);
    if (!finds.length) continue;
    const used = new Set<SeasonTarget>();
    for (const find of finds.toSorted(
      (a, b) => b.obtainedRarity - a.obtainedRarity,
    )) {
      const accepts = (g: SeasonTarget) =>
        !used.has(g) && sameItem(g, find) && g.rarity & find.obtainedRarity;
      const candidates = goals.filter(accepts);
      const goal =
        candidates.find(
          (g) => (g.obtainedRarity || matches.get(g)) === find.obtainedRarity,
        ) ??
        candidates.find((g) => g.slot === find.slot) ??
        candidates[0];
      if (!goal) continue;
      used.add(goal);
      matches.set(goal, Math.max(matches.get(goal) ?? 0, find.obtainedRarity));
    }
  }
  return matches;
}

function destination(build: Build) {
  const { journey, variants } = build;
  if (!journey || !variants) return;
  const matches = variants.entries.filter((e) => e.name === journey.linked);
  if (matches.length !== 1 || matches[0].id === variants.activeId) return;
  const linked = matches[0].build;
  if (linked && compatible(build, linked)) return matches[0];
}

export function seasonTargets(build: Build) {
  const { targets, skipped } = targetsFor(seasonalBuild(build));
  const next: SeasonTarget[] = [];
  const linked = destination(build);
  const destinationTargets =
    linked?.build && targetsFor(seasonalBuild(linked.build));
  if (destinationTargets && linked) {
    const owned = matchingFinds(build, destinationTargets.targets, linked.id);
    for (const goal of destinationTargets.targets) {
      if (
        !goal.ids.length ||
        goal.state === 'paused' ||
        goal.obtained ||
        owned.has(goal)
      )
        continue;
      const current = targets.find(
        (t) =>
          !t.alsoNeededNext &&
          !(t.obtainedRarity & goal.rarity) &&
          sameItem(t, goal),
      );
      if (current && current.rarity & goal.rarity) {
        current.alsoNeededNext = true;
        current.nextRarity = goal.rarity;
      } else {
        next.push({ ...goal, canUpdate: false });
      }
    }
  }
  return {
    targets,
    next,
    skipped,
    linkedId: linked?.id,
    skippedNext: destinationTargets?.skipped ?? [],
  };
}
