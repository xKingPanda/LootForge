import type { Build, Equipment } from '../types/index';

// Keep the editor's GA wording aligned with the actual matching requirements.
export function requiresStarredGA(build: Build, slot: Equipment) {
  return (
    slot.behavior === 'only' ||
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
