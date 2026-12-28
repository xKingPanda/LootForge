import { rollLimit } from '../filter/roll-limit';
import type { Build, Equipment, Rule } from '../types/index';
export const progressionColors = {
  1: '#65b7b0',
  2: '#58bfff',
  3: '#ff79b0',
  4: '#f5ff8a',
};
export function validProgression(value: unknown): boolean {
  if (value === undefined) return true;
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const p = value as Build['highlighting'];
  return (
    (p!.enabled === undefined || typeof p!.enabled === 'boolean') &&
    (p!.levels === undefined ||
      (Array.isArray(p!.levels) &&
        p!.levels.length > 0 &&
        p!.levels.length <= 4 &&
        new Set(p!.levels).size === p!.levels.length &&
        p!.levels.every((n) => [1, 2, 3, 4].includes(n)))) &&
    (p!.colors === undefined ||
      (!!p!.colors &&
        typeof p!.colors === 'object' &&
        !Array.isArray(p!.colors) &&
        Object.entries(p!.colors).every(
          ([k, v]) =>
            ['1', '2', '3', '4'].includes(k) &&
            typeof v === 'string' &&
            /^#[0-9a-f]{6}$/i.test(v),
        )))
  );
}
export function progressionColor(b: Build, count: number, total: number) {
  const key = Math.min(count === Math.min(total, 4) ? 4 : count, 4) as
    | 1
    | 2
    | 3
    | 4;
  return (
    (0xff000000 +
      parseInt(
        (b.highlighting?.colors?.[key] || progressionColors[key]).slice(1),
        16,
      )) >>>
    0
  );
}
export function hasSealRequirements(s: Equipment) {
  return (
    s.affixes.some((a) => a.mode !== 'ignored') ||
    s.specificIds.length > 0 ||
    !!s.minPower ||
    !!s.minGreater ||
    !!s.greater ||
    s.ancestral
  );
}
export function expandHighlights(
  b: Build,
  targets: { rule: Rule; slot: Equipment; preferred: boolean }[],
  levels: number[],
) {
  if (b.highlighting?.enabled === false) return targets.map((t) => t.rule);
  const output: {
    rule: Rule;
    priority: number;
    count: number;
    preferred: boolean;
  }[] = [];
  for (const { rule, slot, preferred } of targets) {
    const active = slot.affixes
      .filter((a) => a.mode !== 'ignored')
      .map((a) => a.id);
    const conditions = rule.conditions.filter(
      (c) => c.type === 6 || c.type === 7,
    );
    const base = conditions.reduce((n, c) => n + (c.value1 || 0), 0);
    const progressive =
      rule.visibility === 2 && active.length > 0 && !preferred;
    const counts = progressive
      ? [
          ...new Set([
            base,
            ...levels
              .map((n) => Math.min(n, active.length, rollLimit(slot)))
              .filter((n) => n > base),
          ]),
        ]
      : [base];
    for (const count of counts) {
      let next = rule;
      if (progressive) {
        const flexible = conditions.find(
          (c) => c.greater.length && c.ids.length > (c.value1 || 0),
        );
        const fixed = flexible
          ? undefined
          : conditions.find((c) => c.type === 7)
            ? conditions.find((c) => c.type === 6)
            : conditions.find(
                (c) =>
                  c.greater.length > 0 ||
                  c.ids.every(
                    (id) =>
                      slot.affixes.find((a) => a.id === id)?.mode ===
                      'required',
                  ),
              );
        const required = fixed ? fixed.value1 || 0 : 0;
        const rest = active.filter((id) => !fixed?.ids.includes(id));
        next = {
          ...rule,
          name: `${count} ${count === 1 ? 'affix' : 'affixes'} - ${slot.slot}`.slice(
            0,
            24,
          ),
          color: progressionColor(b, count, active.length),
          conditions: [
            ...rule.conditions.filter((c) => c.type !== 6 && c.type !== 7),
            ...(fixed ? [fixed] : []),
            ...(count > required
              ? [
                  {
                    type: fixed ? 7 : 6,
                    ids: fixed ? rest : active,
                    greater: flexible?.greater || [],
                    value1: count - required,
                  },
                ]
              : []),
          ],
        };
      }
      output.push({
        rule: next,
        priority: slot.priority || 0,
        count,
        preferred,
      });
    }
  }
  return output
    .sort(
      (a, z) =>
        z.priority - a.priority ||
        z.count - a.count ||
        Number(z.preferred) - Number(a.preferred),
    )
    .map((x) => x.rule);
}
