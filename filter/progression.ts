import { rollLimit } from '../filter/roll-limit';
import {
  itemTypeException,
  slotsFor,
  talismanSets,
  typeByName,
  uniques,
} from '../data/index';
import type { Build, Equipment, Rule } from '../types/index';
export function validJourney(journey: Build['journey']) {
  const label = (v: unknown) =>
    typeof v === 'string' && v.trim().length > 0 && v.length <= 200;
  return (
    journey === undefined ||
    (!!journey &&
      typeof journey === 'object' &&
      Object.keys(journey).every((k) => k === 'linked' || k === 'starter') &&
      label(journey.linked) &&
      (journey.starter === undefined || label(journey.starter)))
  );
}

export function validWatch(b: Build, s: Equipment, layout?: Equipment[]) {
  const w = s.watch;
  if (w === undefined) return true;
  if (
    !w ||
    typeof w !== 'object' ||
    /Charm|Seal/.test(s.slot) ||
    !Object.keys(w).every(
      (k) => k === 'typeIds' || k === 'specificIds' || k === 'rarity',
    ) ||
    ![16, 32, 48].includes(w.rarity) ||
    !Array.isArray(w.typeIds) ||
    w.typeIds.length !== 1 ||
    !Array.isArray(w.specificIds) ||
    !w.specificIds.length ||
    !w.specificIds.every(Number.isInteger) ||
    new Set(w.specificIds).size !== w.specificIds.length
  )
    return false;
  const [id] = w.typeIds;
  const slot = (layout ?? slotsFor(b.class, b.weaponMode)).find(
    (x) => x.slot === s.slot,
  );
  return (
    !!slot &&
    (slot.typeIds.includes(id) ||
      itemTypeException({ ...s, ...w }, b.class, id)) &&
    uniques.some(
      (u) => u.typeId === id && w.specificIds.every((n) => u.ids.includes(n)),
    )
  );
}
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
    (p!.style === undefined || p!.style === 'classic') &&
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

export function trackableTalisman(item: Equipment) {
  const charm = /^Charm [1-6]$/.test(item.slot);
  if (
    (!charm && item.slot !== 'Seal') ||
    item.typeIds.length !== 1 ||
    item.typeIds[0] !== typeByName(charm ? 'Charm' : 'Horadric Seal')?.id ||
    item.unresolved.length
  )
    return false;
  if (item.setId !== undefined)
    return (
      charm &&
      item.rarity === 64 &&
      !item.specificIds.length &&
      talismanSets.some((s) => s.id === item.setId)
    );
  if (!item.specificIds.length)
    return item.affixes.some((a) => a.mode !== 'ignored');
  return (
    (item.rarity === 16 || item.rarity === 32) &&
    uniques.some(
      (u) =>
        u.typeId === item.typeIds[0] &&
        item.specificIds.every((id) => u.ids.includes(id)),
    )
  );
}

export type SlotBonuses = Map<string, { levels: number[]; preferred: boolean }>;
export function expandHighlights(
  b: Build,
  targets: { rule: Rule; slot: Equipment; preferred: boolean }[],
  levels: number[],
  extra?: SlotBonuses,
) {
  if (b.highlighting?.enabled === false) return targets.map((t) => t.rule);
  const output: {
    rule: Rule;
    priority: number;
    count: number;
    bonus: number;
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
    const bonus = extra?.get(slot.slot)?.levels ?? [];
    const counts = progressive
      ? [
          ...new Set([
            base,
            ...levels
              .concat(bonus)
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
      // Added tiers refine the ordinary match, after its preferred GA rules.
      const added = bonus.includes(count) && count > base;
      output.push({
        rule: next,
        priority: slot.priority || 0,
        count: added ? base : count,
        bonus: added ? count : 0,
        preferred,
      });
    }
  }
  return output
    .sort(
      (a, z) =>
        z.priority - a.priority ||
        z.count - a.count ||
        Number(z.preferred) - Number(a.preferred) ||
        z.bonus - a.bonus,
    )
    .map((x) => x.rule);
}
