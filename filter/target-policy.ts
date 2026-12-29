import type { Build, Equipment, Rule } from '../types/index';
import { uniqueRecords, uniques } from '../data/index';

// The grouped catalog folds some ordinary and Mythic records together.
// Only an ordinary record for this exact ID establishes an eligible base.
const ordinary = new Set(
  uniqueRecords.filter((u) => u.isMythic === false).map((u) => Number(u.snoId)),
);
export const hasOrdinaryVersion = (id: number) => ordinary.has(id);

export function ordinaryTargetIds(build: Build) {
  const ids = new Set<number>();
  for (const item of build.equipment) {
    if (!item.enabled || item.obtained || /Charm|Seal/.test(item.slot))
      continue;
    for (const target of [item, item.watch]) {
      if (target?.rarity !== 32) continue;
      if (target === item && item.action === 0 && !item.behavior) continue;
      for (const id of target.specificIds)
        if (hasOrdinaryVersion(id)) ids.add(id);
    }
  }
  return [...ids];
}

// A conditional Show can intercept a better roll even when a zero-GA probe passes.
// Return the first possible blocker, or the end if the named highlight is absent.
export function ordinaryFallbackIndex(rules: Rule[], id: number) {
  const type = uniques.find((u) => u.ids.includes(id))?.typeId;
  if (!type) return rules.length;
  for (const [index, rule] of rules.entries()) {
    if (!rule.enabled) continue;
    const compatible = rule.conditions.every((c) => {
      if (c.type === 1) return !!((c.value1 ?? 0) & 16);
      if (c.type === 5) return c.ids.includes(type);
      if (c.type === 8) return c.ids.includes(id);
      return true;
    });
    if (!compatible) continue;
    if (rule.visibility !== 2 || rule.color === 0xff777777) return index;
    if (
      rule.conditions.some((c) => c.type === 8) &&
      rule.conditions.every((c) => [1, 5, 8].includes(c.type))
    )
      return;
  }
  return rules.length;
}

// Keep the editor's GA wording aligned with the actual matching requirements.
export function requiresStarredGA(build: Build, slot: Equipment) {
  return (
    ((slot.stageOverride ?? build.stage) === 'final' &&
      !/Charm|Seal/.test(slot.slot)) ||
    build.preset === 'Best-in-Slot' ||
    (build.preset === 'Endgame' &&
      !!slot.minGreater &&
      !(
        slot.specificIds.length > 0 &&
        (slot.rarity & 48) !== 0 &&
        !/Charm|Seal/.test(slot.slot)
      ))
  );
}
