import { affixes, itemTypes, slotsFor, uniques } from '../data/index';
import type { Build, Equipment } from '../types/index';
import { comparisonSamples, outcome } from './export-check';
import { manualSetup, setupTargets } from './manual-setup';
import type { Drop } from './preview';

type Plan = ReturnType<typeof manualSetup>;
type Example = { label: string; result: ReturnType<typeof outcome> };
type FirstFilter = {
  plan: Plan;
  gear: string[];
  missing: string[];
  talismans: string[];
  example?: { slot: string; hit: Example; miss: Example };
};

const rarities: Record<number, string> = {
  4: 'Rare',
  8: 'Legendary',
  16: 'Unique',
  32: 'Mythic',
};

function label(drop: Drop, item: Equipment) {
  const type = itemTypes.find((t) => t.id === drop.typeId)?.name;
  const { uniqueId } = drop;
  const unique = uniqueId && uniques.find((u) => u.ids.includes(uniqueId));
  if (!type || !rarities[drop.rarity] || (uniqueId && !unique)) return;
  const stats = [];
  for (const id of drop.affixes) {
    const stat = affixes.find((a) => a.id === id);
    if (!stat) return;
    stats.push((drop.greater.includes(id) ? 'Greater ' : '') + stat.name);
  }
  return [
    [drop.ancestral && 'Ancestral', rarities[drop.rarity], type]
      .filter(Boolean)
      .join(' '),
    unique && unique.name,
    item.minPower && 'Power ' + drop.power,
    stats.join(', ') || 'No listed stats',
  ]
    .filter(Boolean)
    .join(' · ');
}

function exampleFor(plan: Plan, targets: Equipment[], recent: string[]) {
  const candidates = targets.flatMap((item) =>
    item.typeIds.flatMap((id) =>
      comparisonSamples(item, id)
        .filter(
          ({ drop }) =>
            drop.affixes.length &&
            drop.affixes.every((id) => id > 0) &&
            (!drop.greater.length || drop.ancestral),
        )
        .map(({ drop }) => ({ item, drop })),
    ),
  );
  candidates.sort(
    (a, b) =>
      Number(recent.includes(b.item.slot)) -
        Number(recent.includes(a.item.slot)) ||
      Number(!!b.item.stageOverride) - Number(!!a.item.stageOverride) ||
      Number(b.drop.rarity === 8) - Number(a.drop.rarity === 8) ||
      a.drop.greater.length - b.drop.greater.length ||
      a.drop.affixes.length - b.drop.affixes.length,
  );
  for (const { item, drop } of candidates) {
    if (
      !(item.rarity & drop.rarity) ||
      (item.specificIds.length && !drop.uniqueId)
    )
      continue;
    const hit = outcome(plan.filter.rules, drop);
    if (hit.appearance !== 'Highlighted') continue;
    for (const id of drop.affixes) {
      const near = {
        ...drop,
        affixes: drop.affixes.filter((n) => n !== id),
        greater: drop.greater.filter((n) => n !== id),
      };
      const miss = outcome(plan.filter.rules, near);
      if (!['Shown', 'Show normally'].includes(miss.appearance)) continue;
      const hitLabel = label(drop, item);
      const missLabel = label(near, item);
      if (!hitLabel || !missLabel) continue;
      try {
        const isolated = manualSetup(plan.preview, item.slot).filter.rules;
        if (
          outcome(isolated, drop).appearance !== 'Highlighted' ||
          outcome(isolated, near).appearance === 'Highlighted'
        )
          continue;
      } catch {
        continue;
      }
      return {
        slot: item.slot,
        hit: { label: hitLabel, result: hit },
        miss: { label: missLabel, result: miss },
      };
    }
  }
}

export function firstFilter(
  build: Build,
  recent: string[] = [],
): FirstFilter | { error: string } {
  if (!build.stage || build.unmatched !== 'show')
    return { error: 'Choose a gear stage and set other gear to Show first.' };
  try {
    const plan = manualSetup(build, null);
    const ready = setupTargets(plan.preview);
    const regular = ready.filter(
      (s) =>
        !/Charm|Seal/.test(s.slot) &&
        s.behavior !== 'only' &&
        (s.action === 2 || s.behavior === 'highlight'),
    );
    if (!regular.length)
      return {
        error: 'No gear targets are ready. Review this profile in the editor.',
      };
    const gear = regular.map((s) => s.slot);
    const talismans = ready
      .filter((s) => /Charm|Seal/.test(s.slot))
      .map((s) => s.slot);
    const missing = slotsFor(build.class, build.weaponMode)
      .map((s) => s.slot)
      .filter(
        (slot) =>
          !/Charm|Seal/.test(slot) &&
          !gear.includes(slot) &&
          !plan.skipped.includes(slot),
      );
    const example = exampleFor(plan, regular, recent);
    return { plan, gear, talismans, missing, ...(example && { example }) };
  } catch (error) {
    return { error: (error as Error).message };
  }
}
