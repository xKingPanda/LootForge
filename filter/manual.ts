import { currentSeason } from '../data/index';
import { explain } from './explain';
import { validateNativeRules } from './native-limits';
import { visibilityError } from './codec';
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
  const unsafe = visibilityError(rules);
  if (unsafe) throw Error(unsafe);
  validateNativeRules(rules);
  return (
    [
      name +
        ' | ' +
        currentSeason +
        (skipped.length ? ' | Partial highlights' : ''),
      ...(skipped.length ? ['Skipped slots · ' + skipped.join(', ')] : []),
      'Keep your original filter. Create a new filter and enter each rule in order with all its conditions. First match wins.',
      'No Hide rules. Keep unmatched items visible.',
      ...rules.map((r, i) => {
        return [
          i + 1 + '. ' + r.name + ' | ' + ruleAction(r),
          ...r.conditions.map((c) => '  ' + explain(c)),
        ].join('\n');
      }),
    ].join('\n\n') + '\n'
  );
}
