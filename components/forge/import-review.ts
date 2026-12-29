import {
  affixes,
  affixesForSlot,
  canonicalStatId,
  selectedAffix,
} from '../../data';
import type { Equipment } from '../../types';

export const overflowPrefix =
  'Source lists more than four base affixes — review: ';
export function reviewedAffix(slot: Equipment, text: string) {
  if (!text.startsWith(overflowPrefix)) return undefined;
  const label = text.slice(overflowPrefix.length);
  const greater = label.endsWith(' (Greater Affix)');
  const name = label.replace(/ \(Greater Affix\)$/, '');
  const ids = affixes
    .filter((a) => a.name === name)
    .map((a) => canonicalStatId(slot.slot, a.id, slot.typeIds));
  const candidates = affixesForSlot(
    slot.slot,
    slot.specificIds,
    slot.rarity,
    slot.typeIds,
  ).filter((a) => ids.includes(a.id));
  return candidates.length === 1
    ? { id: candidates[0].id, greater, mode: 'preferred' as const }
    : undefined;
}
export function classifyReviewedStat(
  slot: Equipment,
  index: number,
  crafted: boolean,
): Partial<Equipment> {
  const text = slot.unresolved[index];
  if (!text?.startsWith(overflowPrefix))
    throw Error('Choose an imported stat to review.');
  if (crafted)
    return {
      unresolved: slot.unresolved.filter((_, i) => i !== index),
      notes: [
        ...(slot.notes || []),
        'Crafted stat (reviewed): ' + text.slice(overflowPrefix.length),
      ],
    };
  const stat = reviewedAffix(slot, text);
  if (!stat) throw Error('This stat cannot be mapped to the selected item.');
  const existing = selectedAffix(slot, stat.id);
  if (existing)
    return {
      unresolved: slot.unresolved.filter((_, i) => i !== index),
      affixes: slot.affixes.map((a) =>
        a === existing ? { ...a, greater: a.greater || stat.greater } : a,
      ),
    };
  if (slot.affixes.length >= 4)
    throw Error('Move or remove a stat before selecting another drop affix.');
  return {
    unresolved: slot.unresolved.filter((_, i) => i !== index),
    affixes: [...slot.affixes, stat],
    minimum: Math.min(slot.minimum || 1, slot.affixes.length + 1),
  };
}
export function moveToCrafted(slot: Equipment, id: number): Partial<Equipment> {
  const selected = slot.affixes.find((a) => a.id === id);
  if (!selected) throw Error('Choose an affix first.');
  const next = slot.affixes.filter((a) => a.id !== id);
  return {
    affixes: next,
    minimum: Math.min(slot.minimum, next.length),
    greater: Math.min(slot.greater, next.length),
    notes: [
      ...(slot.notes || []),
      'Crafted stat (reviewed): ' +
        (affixes.find((a) => a.id === id)?.name || id) +
        (selected.greater ? ' (Greater Affix)' : ''),
    ],
  };
}
