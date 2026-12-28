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
import { hasSealRequirements, validWatch } from './progression';
import { goalOptions } from './slot-goals';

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

function targetsFor(build: Build) {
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
      // A stricter "either" filter records no specific quality as found.
      const obtainedRarity =
        isBase &&
        base &&
        item.obtained &&
        (item.rarity === 16 || item.rarity === 32)
          ? item.rarity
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
        obtained: !!obtainedRarity,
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

function destination(build: Build) {
  const { journey, variants } = build;
  if (!journey || !variants) return;
  const matches = variants.entries.filter((e) => e.name === journey.linked);
  if (matches.length !== 1 || matches[0].id === variants.activeId) return;
  const linked = matches[0].build;
  if (
    linked &&
    linked.class === build.class &&
    linked.source === build.source &&
    linked.dataVersion === build.dataVersion &&
    linked.season === build.season
  )
    return matches[0];
}

export function seasonTargets(build: Build) {
  const { targets, skipped } = targetsFor(build);
  const next: SeasonTarget[] = [];
  const linked = destination(build);
  const destinationTargets = linked?.build && targetsFor(linked.build);
  if (destinationTargets) {
    for (const goal of destinationTargets.targets) {
      if (!goal.ids.length || goal.state === 'paused' || goal.obtained)
        continue;
      const current = targets.find(
        (t) =>
          t.slot === goal.slot && t.ids.some((id) => goal.ids.includes(id)),
      );
      if (current && current.obtainedRarity & goal.rarity) continue;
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
