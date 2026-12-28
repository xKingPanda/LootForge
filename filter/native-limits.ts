import type { Condition, Rule } from '../types/index';

// Provisional editor bounds, not measured client maxima. See docs/FILTERING.md.
export const uniqueLimit = 10;
function listBound(type: number) {
  switch (type) {
    case 6:
    case 7:
      return { name: 'affixes', max: 15 };
    case 8:
      return { name: 'specific Uniques', max: uniqueLimit };
    case 9:
      return { name: 'Talisman sets', max: 5 };
  }
}

export function listOverflow(c: Condition) {
  const bound = listBound(c.type);
  if (bound && c.ids.length > bound.max)
    return `${c.ids.length} ${bound.name} exceed the export limit of ${bound.max}. Reduce alternatives or use separate filters. No targets were removed`;
}
function validIds(ids: number[]) {
  return (
    new Set(ids).size === ids.length &&
    ids.every((id) => Number.isInteger(id) && id > 0 && id <= 0xffffffff)
  );
}
function conditionError(c: Condition) {
  const overflow = listOverflow(c);
  if (overflow) return overflow;
  const { type, ids, greater, value1: a, value2: b, value3: d } = c;
  if (!validIds(ids) || !validIds(greater))
    return 'invalid or duplicate identifiers';
  if (type !== 6 && type !== 7 && greater.length)
    return 'unexpected Greater Affix list';
  if (type < 5 && ids.length) return 'unexpected identifier list';
  const positive = a !== undefined && Number.isInteger(a) && a > 0;
  const scalar = b === undefined && d === undefined;
  switch (type) {
    case 0:
      if (
        a !== undefined &&
        Number.isInteger(a) &&
        a >= 0 &&
        b !== undefined &&
        Number.isInteger(b) &&
        b >= a &&
        b <= 0x7fffffff &&
        d === undefined
      )
        return;
      break;
    case 1:
      if (scalar && positive && a <= 127) return;
      break;
    case 2:
      if (scalar && (a === 1 || a === 4 || a === 5)) return;
      break;
    case 3:
      if (a === undefined && b === undefined && d === 1) return;
      break;
    case 4:
      if (positive && a <= 4 && b === undefined && d === 1) return;
      break;
    case 5:
    case 8:
    case 9:
      if (ids.length && scalar && a === undefined) return;
      break;
    case 6:
    case 7:
      if (
        scalar &&
        positive &&
        a <= ids.length &&
        greater.every((id) => ids.includes(id))
      )
        return;
      return 'impossible affix requirements';
  }
  return 'unsupported or incomplete condition ' + type;
}

export function nativeRuleError(rules: readonly Rule[]) {
  if (!rules.length) return 'Choose a highlight to generate at least one rule.';
  if (rules.length > 25)
    return 'Diablo IV allows at most 25 rules. Simplify the filter before exporting.';
  for (const rule of rules) {
    const seen = new Set<number>();
    for (const c of rule.conditions) {
      const error = seen.has(c.type)
        ? 'duplicate condition type'
        : conditionError(c);
      if (error)
        return (
          rule.name +
          ': ' +
          error +
          '. Review the build and regenerate the filter.'
        );
      seen.add(c.type);
    }
  }
}

export function validateNativeRules(rules: readonly Rule[]) {
  const error = nativeRuleError(rules);
  if (error) throw Error(error);
}
