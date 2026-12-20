import { itemTypes } from '../data/index';
import type { Condition, Rule } from '../types/index';
const membership = new Set([5, 8, 9]);
const key = (c: Condition) => JSON.stringify(c);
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
        return [key(n), n];
      }),
    ).values(),
  ];
  return {
    ...rule,
    conditions: conditions
      .filter(
        (c, i) =>
          !conditions.some((d, j) => {
            if (i === j) return false;
            const weaker = covers(
              { ...rule, enabled: true, conditions: [c] },
              { ...rule, enabled: true, conditions: [d] },
            );
            if (!weaker) return false;
            // Equivalent predicates retain one stable representative.
            return (
              j < i ||
              !covers(
                { ...rule, enabled: true, conditions: [d] },
                { ...rule, enabled: true, conditions: [c] },
              )
            );
          }),
      )
      .sort((a, b) => key(a).localeCompare(key(b))),
  };
}
function sameShape(a: Condition, b: Condition) {
  return (
    a.type === b.type &&
    key({ ...a, ids: [], ...(a.type === 1 ? { value1: 0 } : {}) }) ===
      key({ ...b, ids: [], ...(b.type === 1 ? { value1: 0 } : {}) })
  );
}
// A prior predicate covers a later one only when every later match necessarily satisfies it.
function covers(a: Rule, b: Rule) {
  return (
    a.enabled &&
    a.conditions.every((c) =>
      b.conditions.some((d) => {
        if (key(c) === key(d)) return true;
        // Numeric gates are monotone: a weaker minimum covers a stronger one.
        if (
          c.type === d.type &&
          [0, 4].includes(c.type) &&
          key({ ...c, value1: 0, value2: 0 }) ===
            key({ ...d, value1: 0, value2: 0 }) &&
          (c.value1 ?? 0) <= (d.value1 ?? 0) &&
          (c.type === 4
            ? c.value2 === d.value2
            : (c.value2 ?? 9999) >= (d.value2 ?? 9999))
        )
          return true;
        if (
          [6, 7].includes(c.type) &&
          c.type === d.type &&
          (JSON.stringify(c.ids) === JSON.stringify(d.ids) ||
            (c.value1 === 1 &&
              !c.greater.length &&
              !d.greater.length &&
              d.ids.every((id) => c.ids.includes(id)))) &&
          JSON.stringify(c.greater) === JSON.stringify(d.greater) &&
          c.value2 === d.value2 &&
          c.value3 === d.value3 &&
          (c.value1 || 0) <= (d.value1 || 0)
        )
          return true;
        if (!sameShape(c, d)) return false;
        if (membership.has(c.type))
          return d.ids.every((id) => c.ids.includes(id));
        return (
          c.type === 1 &&
          ((c.value1 || 0) & (d.value1 || 0)) === (d.value1 || 0)
        );
      }),
    )
  );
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
      const minimumGA =
        c.type === 4 &&
        d.type === 4 &&
        key({ ...c, value1: 0 }) === key({ ...d, value1: 0 });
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
      if (
        JSON.stringify(a.conditions.filter((_, n) => n !== i)) !==
        JSON.stringify(b.conditions.filter((_, n) => n !== j))
      )
        continue;
      const merged = minimumGA
        ? { ...c, value1: Math.min(c.value1 ?? 0, d.value1 ?? 0) }
        : membership.has(c.type) || anyAffix
          ? { ...c, ids: [...new Set([...c.ids, ...d.ids])] }
          : { ...c, value1: (c.value1 || 0) | (d.value1 || 0) };
      const result = normalize({
        ...a,
        conditions: [...a.conditions.filter((_, n) => n !== i), merged],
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
  const stats = {
    rulesBefore: rules.length,
    rulesAfter: rules.length,
    duplicateRulesRemoved: 0,
    unreachableRulesRemoved: 0,
    redundantVisibilityRemoved: 0,
    conditionsMerged: 0,
    redundantConditionsRemoved: rules.reduce(
      (n, r) => n + r.conditions.length - normalize(r).conditions.length,
      0,
    ),
  };
  let input = rules;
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
    for (const original of necessary) {
      const r = normalize(original);
      // An earlier covering rule makes this rule unreachable, regardless of its presentation.
      const covering = output.find((prev) => covers(prev, r));
      if (covering) {
        if (
          covering.visibility === r.visibility &&
          covering.color === r.color &&
          JSON.stringify(covering.conditions) === JSON.stringify(r.conditions)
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
