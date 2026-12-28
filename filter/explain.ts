import { affixes, itemTypes, uniques, talismanSets } from '../data/index';
import type { Condition } from '../types/index';
export function explain(c: Condition): string {
  switch (c.type) {
    case 0:
      return `Item power: ${c.value1 || 0}–${c.value2 ?? 9999}`;
    case 1:
      return (
        'Rarity: ' +
        [
          [1, 'Common'],
          [2, 'Magic'],
          [4, 'Rare'],
          [8, 'Legendary'],
          [16, 'Unique'],
          [32, 'Mythic'],
          [64, 'Set'],
        ]
          .filter(([mask]) => (Number(mask) & c.value1!) > 0)
          .map((x) => x[1])
          .join(', ')
      );
    case 2:
      return 'Ancestral only';
    case 3:
      return 'An Aspect / Codex upgrade';
    case 4:
      return `At least ${c.value1} Greater Affix(es), on any affix`;
    case 5:
      return (
        'Equipment type: ' +
        c.ids
          .map((id) => itemTypes.find((t) => t.id === id)?.name || id)
          .join(', ')
      );
    case 9:
      return (
        'Charm set: ' +
        c.ids
          .map((id) => talismanSets.find((s) => s.id === id)?.name || id)
          .join(', ')
      );
    case 8:
      return (
        'Specific item: ' +
        [
          ...new Set(
            c.ids.map(
              (id) => uniques.find((u) => u.ids.includes(id))?.name || id,
            ),
          ),
        ].join(', ')
      );
    case 6:
    case 7:
      return (
        `Match at least ${c.value1} of: ` +
        c.ids
          .map(
            (id) =>
              (c.greater.includes(id) ? '★ Greater ' : '') +
              (affixes.find((a) => a.id === id)?.name || id),
          )
          .join(', ')
      );
    default:
      return 'Native condition ' + c.type;
  }
}
