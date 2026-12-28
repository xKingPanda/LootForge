import type { Build, Equipment } from '../types/index';
import { uniqueRecords } from '../data/index';

// The grouped catalog folds some ordinary and Mythic records together.
// Only an ordinary record for this exact ID establishes an eligible base.
const ordinary = new Set(
  uniqueRecords.filter((u) => u.isMythic === false).map((u) => Number(u.snoId)),
);

export function ordinaryTargetIds(build: Build) {
  const ids = new Set<number>();
  for (const item of build.equipment) {
    if (!item.enabled || item.obtained || /Charm|Seal/.test(item.slot))
      continue;
    for (const target of [item, item.watch]) {
      if (target?.rarity !== 32) continue;
      if (target === item && item.action === 0 && !item.behavior) continue;
      for (const id of target.specificIds) if (ordinary.has(id)) ids.add(id);
    }
  }
  return [...ids];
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
