import { blankSlot, itemTypes } from '../data/index';
import seasonal from '../data/seasonal-uniques.json';
import type { Build, Equipment, Rule } from '../types/index';

const disabled = new Map(
  seasonal
    .filter((s) => s.sourceKind === 'runeword')
    .map((s) => [Number(s.snoId), s.displayName]),
);

export function unavailableItem(id: number) {
  return disabled.has(id);
}

export function disabledBase(item: Equipment) {
  return item.specificIds.length > 0 && item.specificIds.every(unavailableItem);
}

export function liveIds(ids: number[]) {
  return ids.some(unavailableItem)
    ? ids.filter((id) => !unavailableItem(id))
    : ids;
}

export function seasonalSlot(item: Equipment): Equipment {
  const specificIds = liveIds(item.specificIds);
  let watch = item.watch;
  if (watch && Array.isArray(watch.specificIds)) {
    const ids = liveIds(watch.specificIds);
    if (ids !== watch.specificIds)
      watch = ids.length ? { ...watch, specificIds: ids } : undefined;
  }
  if (specificIds === item.specificIds && watch === item.watch) return item;
  if (item.specificIds.length && !specificIds.length) {
    // An empty ID list on the old base would match every item of that type.
    return {
      ...blankSlot(item.slot, item.typeIds),
      enabled: item.enabled,
      paused: item.paused,
      behavior: item.behavior === 'highlight' ? 'highlight' : undefined,
      watch,
    };
  }
  return { ...item, specificIds, watch };
}

export function seasonalBuild(build: Build): Build {
  const equipment = build.equipment.map(seasonalSlot);
  return equipment.some((s, i) => s !== build.equipment[i])
    ? { ...build, equipment }
    : build;
}

export function disabledNames(build: Build) {
  const names = new Set<string>();
  for (const item of build.equipment) {
    if (!item.enabled) continue;
    for (const id of [
      ...item.specificIds,
      ...(item.watch?.specificIds ?? []),
    ]) {
      const name = disabled.get(id);
      if (name) names.add(name);
    }
  }
  return [...names];
}

const equipment = new Set(
  itemTypes
    .filter((t) => ['Armor', 'Weapons', 'Accessories'].includes(t.category))
    .map((t) => t.id),
);

export function horadricWarning(rules: readonly Rule[]): string | undefined {
  const canHideLegendaryGear = rules.some(
    (rule) =>
      rule.enabled &&
      rule.visibility === 3 &&
      rule.conditions.every((c) => {
        if (c.type === 1) return !!((c.value1 ?? 0) & 8);
        if (c.type === 5) return c.ids.some((id) => equipment.has(id));
        return true;
      }),
  );
  if (canHideLegendaryGear)
    return 'Horadric gear may be hidden. Use Show. For custom gear rules, turn off "Keep matches only".';
}
