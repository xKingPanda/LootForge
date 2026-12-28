import { affixes, itemTypes, slotsFor, uniques } from '../data/index';
import type { Build, Equipment } from '../types/index';
import { comparisonSamples, outcome } from './export-check';
import { manualSetup, setupTargets } from './manual-setup';
import { previewDrop, type Drop } from './preview';
import { pickupCue } from './pickup-key';
import { targetSample } from './sample';
import { namedOnly } from './upgrade';
import { unavailableItem } from './seasonal';

type Plan = ReturnType<typeof manualSetup>;
type Example = {
  label: string;
  result: ReturnType<typeof outcome>;
  cue?: ReturnType<typeof pickupCue>;
};
type FirstFilter = {
  plan: Plan;
  named: NamedPick[];
  rareSlots: string[];
  gear: string[];
  missing: string[];
  talismans: string[];
  example?: { slot: string; hit: Example; miss: Example; stronger?: Example };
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

export type NamedPick = {
  itemId: number;
  slot: string;
  name: string;
  rarities: string;
  source: string;
  condition: string;
  sample: string;
  result: ReturnType<typeof outcome>;
};

function namedPicks(plan: Plan, targets: Equipment[]) {
  const picks: NamedPick[] = [];
  const seen = new Set<string>();
  const build = plan.preview;
  for (const item of targets.toSorted(
    (a, b) =>
      Number(!!a.obtained) - Number(!!b.obtained) ||
      (b.priority ?? 0) - (a.priority ?? 0),
  )) {
    for (const target of [item.watch, item]) {
      if (!target?.specificIds.length) continue;
      for (const uniqueId of target.specificIds) {
        const unique = uniques.find((u) => u.ids.includes(uniqueId));
        const name = unique?.name;
        const key = item.slot + ':' + name + ':' + target.rarity;
        if (!name || seen.has(key)) continue;
        const typeId =
          target.typeIds.find((id) => id === unique.typeId) ??
          target.typeIds[0];
        const watched = target === item.watch;
        const base = { ...targetSample(item), typeId, uniqueId };
        const probe = (rarity: number) => {
          const empty = {
            ...base,
            rarity,
            affixes: [],
            greater: [],
            ancestral: rarity === 32,
            codex: false,
            power: 1,
          };
          const plain = outcome(plan.filter.rules, empty);
          if (plain.appearance === 'Highlighted')
            return { result: plain, sample: 'Any roll', rarity };
          if (watched) return;
          if (
            item.minGreater &&
            !item.affixes.some((a) => a.mode !== 'ignored')
          ) {
            const result = outcome(plan.filter.rules, {
              ...base,
              rarity,
              ancestral: true,
            });
            if (result.appearance === 'Highlighted')
              return {
                result,
                rarity,
                sample:
                  item.minGreater +
                  '+ Greater Affix' +
                  (item.minGreater === 1 ? '' : 'es') +
                  (item.minPower ? ' · Power ' + item.minPower + '+' : ''),
              };
          }
          for (const drop of comparisonSamples(item, typeId).map((c) => ({
            ...c.drop,
            uniqueId,
            rarity,
          }))) {
            if (drop.affixes.some((id) => id < 0)) continue;
            const legal = {
              ...drop,
              ancestral:
                rarity === 32 || drop.ancestral || drop.greater.length > 0,
            };
            const result = outcome(plan.filter.rules, legal);
            const text = label(legal, item);
            if (text && result.appearance === 'Highlighted')
              return { result, sample: text, rarity };
          }
        };
        const hits = [16, 32]
          .filter((r) => target.rarity & r)
          .map(probe)
          .filter((h) => h !== undefined);
        const first = hits[0];
        if (!first) continue;
        seen.add(key);
        const source =
          build.journey &&
          (watched ||
            item.linkedTarget ||
            !build.journey.starter ||
            namedOnly(item))
            ? build.journey.linked
            : build.variant;
        picks.push({
          itemId: uniqueId,
          name,
          slot: item.slot,
          source: source || 'Guide',
          rarities: hits.map((h) => rarities[h.rarity]).join(' or '),
          condition:
            first.sample === 'Any roll' ? 'Any roll' : 'Matches guide stats',
          sample: first.sample,
          result: first.result,
        });
      }
    }
  }
  return picks;
}

function secondStat(
  plan: Plan,
  item: Equipment,
  drop: Drop,
): Example | undefined {
  if (drop.affixes.length !== 1 || drop.greater.length || drop.uniqueId) return;
  for (const id of targetSample(item).affixes) {
    if (id <= 0 || drop.affixes.includes(id)) continue;
    const pair = { ...drop, affixes: [...drop.affixes, id] };
    const cue = pickupCue(
      plan.preview,
      previewDrop(plan.filter.rules, pair).rule,
    );
    if (cue !== 'Strong') continue;
    const text = label(pair, item);
    if (text)
      return { label: text, result: outcome(plan.filter.rules, pair), cue };
  }
}

export function slotExamples({ plan, gear, example }: FirstFilter) {
  if (!example) return [];
  return plan.preview.equipment.flatMap((item) => {
    if (!gear.includes(item.slot)) return [];
    const pair =
      item.slot === example.slot ? example : exampleFor(plan, [item], []);
    return pair ? [pair] : [];
  });
}

function exampleFor(
  plan: Plan,
  targets: Equipment[],
  recent: string[],
): FirstFilter['example'] {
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
      Number(!!b.item.watch) - Number(!!a.item.watch) ||
      (b.item.priority ?? 0) - (a.item.priority ?? 0) ||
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
      if (!['Shown', 'Show normally', 'Dimmed'].includes(miss.appearance))
        continue;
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
      const cue = pickupCue(
        plan.preview,
        previewDrop(plan.filter.rules, drop).rule,
      );
      return {
        slot: item.slot,
        hit: { label: hitLabel, result: hit, cue },
        stronger: cue === 'Possible' ? secondStat(plan, item, drop) : undefined,
        miss: { label: missLabel, result: miss },
      };
    }
  }
}

export function firstFilter(
  build: Build,
  recent: string[] = [],
): FirstFilter | { error: string } {
  if (!build.stage || build.unmatched === 'hide')
    return {
      error: 'Choose a gear stage and set other gear to Show or Dim first.',
    };
  try {
    const plan = manualSetup(build, null);
    const ready = setupTargets(plan.preview);
    const regular = ready.filter(
      (s) =>
        !/Charm|Seal/.test(s.slot) &&
        s.behavior !== 'only' &&
        (s.action === 2 || s.behavior === 'highlight'),
    );
    const talismanOnly =
      !regular.length &&
      !plan.partial &&
      ready.some(
        (s) =>
          /Charm|Seal/.test(s.slot) &&
          (s.specificIds.length ||
            s.setId ||
            s.affixes.some((a) => a.mode !== 'ignored')),
      );
    if (!regular.length && !talismanOnly)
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
          !build.equipment.some(
            (s) =>
              s.slot === slot &&
              (s.paused ||
                (s.enabled &&
                  s.specificIds.length &&
                  s.specificIds.every(unavailableItem))),
          ) &&
          !plan.skipped.includes(slot),
      );
    const example = exampleFor(plan, regular, recent);
    const named = namedPicks(plan, regular);
    const rareSlots = regular
      .filter(
        (s) =>
          (s.rarity & 4) !== 0 &&
          !s.specificIds.length &&
          !s.ancestral &&
          !s.minGreater &&
          !s.greater,
      )
      .map((s) => s.slot);
    return {
      plan,
      gear,
      talismans,
      missing,
      named,
      rareSlots,
      ...(example && { example }),
    };
  } catch (error) {
    return { error: (error as Error).message };
  }
}
