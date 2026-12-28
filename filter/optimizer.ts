import { listOverflow } from './native-limits';
import { itemTypes } from '../data/index';
import type { Condition, Rule } from '../types/index';
const membership = new Set([5, 8, 9]);
function sameIds(a: number[], b: number[]) {
  return a.length === b.length && a.every((id, i) => id === b[i]);
}
function equal(a: Condition, b: Condition) {
  return (
    a.type === b.type &&
    a.value1 === b.value1 &&
    a.value2 === b.value2 &&
    a.value3 === b.value3 &&
    sameIds(a.ids, b.ids) &&
    sameIds(a.greater, b.greater)
  );
}
function canonical(c: Condition): Condition {
  return {
    type: c.type,
    ids: membership.has(c.type)
      ? [...new Set(c.ids)].sort((a, b) => a - b)
      : [...c.ids].sort((a, b) => a - b),
    greater: [...c.greater].sort((a, b) => a - b),
    ...(c.value1 === undefined ? {} : { value1: c.value1 }),
    ...(c.value2 === undefined ? {} : { value2: c.value2 }),
    ...(c.value3 === undefined ? {} : { value3: c.value3 }),
  };
}
function normalize(rule: Rule): Rule {
  const conditions = [
    ...new Map(
      rule.conditions.map((c) => {
        const n = canonical(c);
        return [JSON.stringify(n), n];
      }),
    ).entries(),
  ]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([, value]) => value);
  return {
    ...rule,
    conditions: conditions.filter(
      (c, i) =>
        !conditions.some((d, j) => {
          if (i === j) return false;
          if (!coversCondition(c, d)) return false;
          return j < i || !coversCondition(d, c);
        }),
    ),
  };
}
function sameShape(a: Condition, b: Condition) {
  return (
    a.type === b.type &&
    (a.type === 1 || a.value1 === b.value1) &&
    a.value2 === b.value2 &&
    a.value3 === b.value3 &&
    sameIds(a.greater, b.greater)
  );
}
// A prior predicate covers a later one only when every later match necessarily satisfies it.
function covers(a: Rule, b: Rule) {
  return (
    a.enabled &&
    a.conditions.every((c) => b.conditions.some((d) => coversCondition(c, d)))
  );
}
function coversCondition(c: Condition, d: Condition) {
  if (
    c.type !== d.type ||
    c.value3 !== d.value3 ||
    !sameIds(c.greater, d.greater)
  )
    return false;
  if (c.type === 0 || c.type === 4)
    return (
      sameIds(c.ids, d.ids) &&
      (c.value1 ?? 0) <= (d.value1 ?? 0) &&
      (c.type === 4
        ? c.value2 === d.value2
        : (c.value2 ?? 9999) >= (d.value2 ?? 9999))
    );
  if (c.value2 !== d.value2) return false;
  if (c.type === 6 || c.type === 7)
    return (
      (c.value1 || 0) <= (d.value1 || 0) &&
      (sameIds(c.ids, d.ids) ||
        (c.value1 === 1 &&
          !c.greater.length &&
          d.ids.every((id) => c.ids.includes(id))))
    );
  if (c.type === 1)
    return ((c.value1 || 0) & (d.value1 || 0)) === (d.value1 || 0);
  if (c.value1 !== d.value1) return false;
  return membership.has(c.type)
    ? d.ids.every((id) => c.ids.includes(id))
    : sameIds(c.ids, d.ids);
}
function disjoint(a: Rule, b: Rule) {
  return (
    !a.enabled ||
    !b.enabled ||
    a.conditions.some((c) =>
      b.conditions.some(
        (d) =>
          c.type === d.type &&
          (membership.has(c.type)
            ? !c.ids.some((id) => d.ids.includes(id))
            : c.type === 1 && !((c.value1 || 0) & (d.value1 || 0))),
      ),
    )
  );
}
function union(a: Rule, b: Rule): Rule | undefined {
  if (
    a.enabled !== b.enabled ||
    a.visibility !== b.visibility ||
    a.color !== b.color ||
    a.conditions.length !== b.conditions.length
  )
    return;
  for (let i = 0; i < a.conditions.length; i++)
    for (let j = 0; j < b.conditions.length; j++) {
      const c = a.conditions[i],
        d = b.conditions[j];
      if (c.type !== d.type) continue;
      const minimumGA =
        c.type === 4 &&
        c.value2 === d.value2 &&
        c.value3 === d.value3 &&
        sameIds(c.ids, d.ids) &&
        sameIds(c.greater, d.greater);
      const anyAffix =
        [6, 7].includes(c.type) &&
        c.value1 === 1 &&
        d.value1 === 1 &&
        !c.greater.length &&
        !d.greater.length;
      if (
        (!sameShape(c, d) && !minimumGA) ||
        (!membership.has(c.type) && c.type !== 1 && !anyAffix && !minimumGA)
      )
        continue;
      const left = a.conditions.filter((_, n) => n !== i);
      const right = b.conditions.filter((_, n) => n !== j);
      if (!left.every((x, index) => equal(x, right[index]))) continue;
      const merged = minimumGA
        ? { ...c, value1: Math.min(c.value1 ?? 0, d.value1 ?? 0) }
        : membership.has(c.type) || anyAffix
          ? { ...c, ids: [...new Set([...c.ids, ...d.ids])] }
          : { ...c, value1: (c.value1 || 0) | (d.value1 || 0) };
      if (listOverflow(merged)) continue;
      const result = normalize({
        ...a,
        conditions: [...left, merged],
      });
      const types = result.conditions.find((c) => c.type === 5)?.ids;
      result.name = types?.every(
        (id) => itemTypes.find((t) => t.id === id)?.name === 'Charm',
      )
        ? 'Matching charms'
        : types?.every(
              (id) =>
                itemTypes.find((t) => t.id === id)?.name === 'Horadric Seal',
            )
          ? 'Matching seals'
          : 'Matching equipment';
      return result;
    }
}
export function optimizeWithStats(rules: Rule[]) {
  let input = rules.map(normalize);
  const stats = {
    rulesBefore: rules.length,
    rulesAfter: rules.length,
    duplicateRulesRemoved: 0,
    unreachableRulesRemoved: 0,
    redundantVisibilityRemoved: 0,
    conditionsMerged: 0,
    redundantConditionsRemoved: rules.reduce(
      (n, r, i) => n + r.conditions.length - input[i].conditions.length,
      0,
    ),
  };
  while (true) {
    // With no later overlapping hide/recolor, Show is identical to falling through.
    const necessary = input.filter((r, i) => {
      if (
        r.visibility !== 0 ||
        input
          .slice(i + 1)
          .some(
            (later) =>
              later.enabled && later.visibility !== 0 && !disjoint(r, later),
          )
      )
        return true;
      stats.redundantVisibilityRemoved++;
      return false;
    });
    const output: Rule[] = [];
    for (const r of necessary) {
      // An earlier covering rule makes this rule unreachable, regardless of its presentation.
      const covering = output.find((prev) => covers(prev, r));
      if (covering) {
        if (
          covering.visibility === r.visibility &&
          covering.color === r.color &&
          covering.conditions.length === r.conditions.length &&
          covering.conditions.every((c, i) => equal(c, r.conditions[i]))
        )
          stats.duplicateRulesRemoved++;
        else stats.unreachableRulesRemoved++;
        const combined = union(covering, r);
        if (combined) Object.assign(covering, combined);
        continue;
      }
      let merged = false;
      for (let i = output.length - 1; i >= 0; i--) {
        const combined = union(output[i], r);
        if (combined) {
          stats.conditionsMerged++;
          output[i] = combined;
          merged = true;
          break;
        }
        // Moving a rule earlier is safe only across rules that cannot match the same drop.
        if (!disjoint(output[i], r)) break;
      }
      if (!merged) output.push(r);
    }
    if (output.length === input.length) {
      stats.rulesAfter = output.length;
      return { rules: output, stats };
    }
    input = output;
  }
}
export function optimize(rules: Rule[]): Rule[] {
  return optimizeWithStats(rules).rules;
}
