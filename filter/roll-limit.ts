import type { Equipment } from '../types/index';
export function rollLimit(s: Equipment) {
  if (!s.slot.startsWith('Charm')) return 4;
  if (s.rarity === 2 || s.rarity === 4) return 1;
  return s.rarity === 64 ? 2 : 4;
}
