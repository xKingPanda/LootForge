import { rollLimit } from '../filter/roll-limit';
import { hasBaseTarget } from '../data/index';
import type { Equipment } from '../types/index';
import type { Drop } from './preview';
// Samples represent one drop, rather than a rarity mask or an unlimited affix pool.
export function targetSample(slot: Equipment): Drop {
  if (slot.watch && !hasBaseTarget(slot)) slot = { ...slot, ...slot.watch };
  const active = slot.affixes
    .filter((a) => a.mode !== 'ignored')
    .sort(
      (a, b) =>
        Number(b.greater || b.mode === 'required') -
        Number(a.greater || a.mode === 'required'),
    )
    .slice(0, rollLimit(slot));
  const affixes = active.map((a) => a.id);
  const minimum = Math.min(slot.minGreater ?? 0, rollLimit(slot));
  for (let unrelated = -1; affixes.length < minimum; unrelated--)
    affixes.push(unrelated);
  return {
    typeId: slot.typeIds[0] || 0,
    rarity: [32, 64, 16, 8, 4, 2, 1].find((r) => !!(r & slot.rarity)) || 8,
    uniqueId: slot.specificIds[0],
    setId: slot.setId,
    affixes,
    greater: [...affixes],
    ancestral: slot.ancestral,
    power: Math.max(900, slot.minPower || 0),
    codex: false,
  };
}
