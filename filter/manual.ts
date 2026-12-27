import { currentSeason } from '../data/index';
import { explain } from './explain';
import { horadricWarning } from './seasonal';
import type { Rule } from '../types/index';

export function highlightColor(rule: Rule) {
  return rule.visibility === 2 && rule.color !== undefined
    ? '#' + (rule.color & 0xffffff).toString(16).padStart(6, '0')
    : undefined;
}

export function ruleAction(rule: Rule) {
  if (rule.visibility === 3) return 'Hide';
  if (rule.visibility !== 2) return 'Show';
  const color = highlightColor(rule);
  return color ? 'Highlight ' + color : 'Highlight';
}

export function manualRules(
  name: string,
  rules: readonly Rule[],
  skipped: readonly string[],
) {
  const seasonal = horadricWarning(rules);
  return (
    [
      name +
        ' | ' +
        currentSeason +
        (skipped.length ? ' | Partial highlights' : ''),
      ...(skipped.length ? ['Skipped slots · ' + skipped.join(', ')] : []),
      'Keep your original filter. Create a new filter and enter each rule in order with all its conditions. First match wins.',
      rules.some((r) => r.visibility === 3)
        ? 'Hide is experimental. Leave Hide rules disabled during play.'
        : 'No Hide rules. Keep unmatched items visible.',
      ...(seasonal ? [seasonal] : []),
      ...rules.map((r, i) => {
        return [
          i + 1 + '. ' + r.name + ' | ' + ruleAction(r),
          ...r.conditions.map((c) => '  ' + explain(c)),
        ].join('\n');
      }),
    ].join('\n\n') + '\n'
  );
}
