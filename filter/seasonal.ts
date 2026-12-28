import { itemTypes } from '../data/index';
import type { Rule } from '../types/index';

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
