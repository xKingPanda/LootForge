import { explain } from './explain';
import type { Rule, Condition } from '../types/index';
export type Drop = {
  typeId: number;
  rarity: number;
  uniqueId?: number;
  setId?: number;
  affixes: number[];
  greater: number[];
  ancestral: boolean;
  horadric?: boolean;
  power: number;
  codex: boolean;
};
export function matches(c: Condition, d: Drop) {
  switch (c.type) {
    case 0:
      return d.power >= (c.value1 || 0) && d.power <= (c.value2 ?? 9999);
    case 1:
      return !!(d.rarity & (c.value1 || 0));
    case 2:
      return c.value1 === 4 ? d.ancestral : true;
    case 3:
      return c.value3 === 1 ? d.codex : !d.codex;
    case 4:
      return d.greater.length >= (c.value1 || 0);
    case 5:
      return c.ids.includes(d.typeId);
    case 6:
    case 7:
      return (
        c.ids.filter(
          (id) =>
            d.affixes.includes(id) &&
            (!c.greater.includes(id) || d.greater.includes(id)),
        ).length >= (c.value1 || 0)
      );
    case 9:
      return !!d.setId && c.ids.includes(d.setId);
    case 8:
      return !!d.uniqueId && c.ids.includes(d.uniqueId);
    default:
      return false;
  }
}
export function previewDrop(rules: Rule[], drop: Drop) {
  const index = rules.findIndex(
    (r) => r.enabled && r.conditions.every((c) => matches(c, drop)),
  );
  const rule = index < 0 ? undefined : rules[index];
  const appearance = !rule
    ? 'Show normally'
    : rule.visibility === 3
      ? 'Hidden'
      : rule.visibility === 2
        ? 'Highlighted'
        : 'Shown';
  const explanation = rule
    ? appearance +
      ' because it matches ' +
      rule.conditions.map(explain).join(' and ') +
      '.'
    : 'No rule changes this drop; it remains visible.';
  return {
    index,
    rule,
    appearance,
    explanation: drop.horadric
      ? explanation +
        ' Loot Forge ignores the Horadric property when matching gear.'
      : explanation,
  };
}
