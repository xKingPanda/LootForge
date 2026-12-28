import type { Equipment, Rule } from '../types/index';
import { optimize } from './optimizer';
import { pickupColors } from './pickup';
import { rollLimit } from './roll-limit';

type Target = { rule: Rule; slot: Equipment; preferred: boolean };
type Bonus = { slot: Equipment; kind: 'strong' | 'preferred' };
export type PickupBonuses = Map<Rule, Bonus>;

// Greater flags constrain only the affixes they mark. An ordinary alternative
// can satisfy a one-of group without a GA.
export function isStrongMatch(rule: Rule) {
  let count = 0;
  for (const c of rule.conditions) {
    if (c.type === 4 && c.value1) return true;
    if (c.type !== 6 && c.type !== 7) continue;
    const minimum = c.value1 ?? 0;
    if (minimum > c.ids.length - c.greater.length) return true;
    count += minimum;
  }
  return count >= 2;
}

// A blue refinement must still satisfy every original condition, including a
// required first stat, set identity and alternative Seal stat mappings.
function twoStatRule(rule: Rule, slot: Equipment): Rule | undefined {
  const active = slot.affixes.filter((a) => a.mode !== 'ignored');
  if (active.length < 2 || rollLimit(slot) < 2) return;
  const first = rule.conditions.find((c) => c.type === 6);
  if (!first || first.value1 !== 1) return;
  const conditions =
    first.ids.length > 1
      ? rule.conditions.map((c) => (c === first ? { ...first, value1: 2 } : c))
      : [
          ...rule.conditions,
          {
            type: 7,
            ids: active
              .map((a) => a.id)
              .filter((id) => !first.ids.includes(id)),
            greater: [],
            value1: 1,
          },
        ];
  return {
    ...rule,
    name: ('2 affixes - ' + slot.slot).slice(0, 24),
    color: pickupColors.strong,
    conditions,
  };
}

export function pickupHighlights(targets: Target[], bonuses?: PickupBonuses) {
  const named: Rule[] = [],
    starred: Rule[] = [];
  const ordinary: { rule: Rule; priority: number; count: number }[] = [];
  const add = (rule: Rule, slot: Equipment) => {
    const count = rule.conditions.reduce(
      (sum, c) => sum + (c.type === 6 || c.type === 7 ? (c.value1 ?? 0) : 0),
      0,
    );
    const blue = rule.visibility === 2 && rule.color === pickupColors.strong;
    ordinary.push({
      rule,
      priority: slot.priority ?? 0,
      count: blue ? Math.max(2, count) : count,
    });
  };
  for (const { rule, slot, preferred } of targets) {
    if (rule.visibility !== 2) {
      add(rule, slot);
    } else if (slot.specificIds.length) {
      named.push({ ...rule, color: pickupColors.named });
    } else if (preferred) {
      const mint = { ...rule, color: pickupColors.preferred };
      starred.push(mint);
      // A preferred rule can be the only highlight on a Show target.
      if (slot.action === 2 || slot.behavior === 'highlight')
        bonuses?.set(mint, { slot, kind: 'preferred' });
    } else if (isStrongMatch(rule)) {
      add({ ...rule, color: pickupColors.strong }, slot);
    } else {
      add({ ...rule, color: pickupColors.possible }, slot);
      const strong = bonuses && twoStatRule(rule, slot);
      if (strong) {
        add(strong, slot);
        bonuses.set(strong, { slot, kind: 'strong' });
      }
    }
  }
  // Exact identities and preferred GAs win first. Honor explicit player
  // priorities, then resolve shared item types by the stronger match.
  ordinary.sort((a, b) => b.priority - a.priority || b.count - a.count);
  return [...named, ...starred, ...ordinary.map((row) => row.rule)];
}

function rankedBonuses(bonuses: PickupBonuses) {
  const groups = new Map<string, Bonus>();
  // All native alternatives for a slot and color must fit together.
  for (const [rule, bonus] of bonuses) {
    const key = bonus.slot.slot + '/' + bonus.kind;
    const group = groups.get(key);
    if (group) bonuses.set(rule, group);
    else groups.set(key, bonus);
  }
  // Give each gear target one useful distinction before adding its second.
  // For a temporary piece favor the two-stat upgrade while its watch is active.
  const secondary = ({ slot, kind }: Bonus) =>
    groups.has(slot.slot + '/strong') &&
    groups.has(slot.slot + '/preferred') &&
    kind === (slot.watch ? 'preferred' : 'strong');
  return [...groups.values()].sort(
    (a, b) =>
      (b.slot.priority ?? 0) - (a.slot.priority ?? 0) ||
      Number(!!b.slot.stageOverride) - Number(!!a.slot.stageOverride) ||
      Number(/Charm|Seal/.test(a.slot.slot)) -
        Number(/Charm|Seal/.test(b.slot.slot)) ||
      Number(secondary(a)) - Number(secondary(b)) ||
      Number(!!b.slot.watch) - Number(!!a.slot.watch) ||
      Number(b.kind === 'preferred') - Number(a.kind === 'preferred'),
  );
}

export function allocatePickups(
  rules: Rule[],
  bonuses: PickupBonuses,
  raw: boolean,
) {
  let selected = rules;
  let optimized = optimize(rules);
  const warnings: string[] = [];
  if (optimized.length > 25 && bonuses.size) {
    const ranked = rankedBonuses(bonuses);
    selected = rules.filter((r) => !bonuses.has(r));
    optimized = optimize(selected);
    if (optimized.length <= 25) {
      const chosen = new Set<Bonus>();
      for (const group of ranked) {
        chosen.add(group);
        const trial = rules.filter(
          (r) => !bonuses.has(r) || chosen.has(bonuses.get(r)!),
        );
        // Even at 25, another slot may merge for free. An expensive group
        // that doesn't fit must never block the cheaper groups after it.
        const result = optimize(trial);
        if (result.length <= 25) {
          selected = trial;
          optimized = result;
        } else chosen.delete(group);
      }
      const missing = ranked.filter((group) => !chosen.has(group));
      if (missing.length)
        warnings.push(
          'The 25-rule limit leaves fewer bonus colors for ' +
            [...new Set(missing.map((group) => group.slot.slot))].join(', ') +
            '. Target and protection rules are unchanged.',
        );
    }
  }
  // The diagnostic raw filter must make exactly the same budget choices.
  return {
    rules: raw ? selected : optimized,
    merged: raw ? 0 : selected.length - optimized.length,
    warnings,
  };
}
