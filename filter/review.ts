import type { Build } from '../types/index';
import { seasonalBuild } from './seasonal';
export function reviewBehavior(b: Build) {
  const targets = seasonalBuild(b).equipment.filter(
    (s) =>
      s.enabled && (s.affixes.length || s.specificIds.length || s.minPower),
  );
  const overlaps: [string, string][] = [];
  for (let i = 0; i < targets.length; i++)
    for (let j = i + 1; j < targets.length; j++) {
      const a = targets[i],
        z = targets[j];
      if (!(a.rarity & z.rarity)) continue;
      if (!a.typeIds.some((id) => z.typeIds.includes(id))) continue;
      if (
        a.specificIds.length &&
        z.specificIds.length &&
        !a.specificIds.some((id) => z.specificIds.includes(id))
      )
        continue;
      overlaps.push([a.slot, z.slot]);
    }
  const estimate =
    b.unmatched === 'show'
      ? 'Broad visibility'
      : b.unmatched === 'dim'
        ? 'Moderate filtering'
        : b.protectGA
          ? 'Strict, with a Greater Affix safety net'
          : 'Very strict equipment filtering';
  return { estimate, overlaps, targetCount: targets.length };
}
