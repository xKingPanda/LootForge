import { explain } from './explain';
import type { Rule } from '../types/index';
export function manualRules(name: string, rules: Rule[], partial: boolean) {
  return (
    [
      name + ' | Season 16' + (partial ? ' | Partial highlights' : ''),
      'Create a new filter. Enter rules in order. First match wins. Check highlights before enabling Hide.',
      ...rules.map((r, i) => {
        const action =
          r.visibility === 3
            ? 'Hide'
            : r.visibility === 2
              ? 'Highlight' +
                (r.color === undefined
                  ? ''
                  : ' #' + (r.color & 0xffffff).toString(16).padStart(6, '0'))
              : 'Show';
        return [
          i + 1 + '. ' + r.name + ' | ' + action,
          ...r.conditions.map((c) => '  ' + explain(c)),
        ].join('\n');
      }),
    ].join('\n\n') + '\n'
  );
}
