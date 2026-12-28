import type { Build, Equipment, SlotGoals } from '../types/index';
import { outcome } from './export-check';
import { manualSetup } from './manual-setup';
import {
  nextUpgrade,
  previewActivity,
  recoloredSlots,
  type Upgrade,
} from './upgrade';

type Blocked = Exclude<ReturnType<typeof nextUpgrade>, Upgrade> & {
  slot: string;
};
export type ItemChange = Pick<
  Upgrade,
  'goal' | 'sample' | 'before' | 'after' | 'hit' | 'missDrop' | 'hitDrop'
> & {
  item: Equipment;
  target: Equipment;
};
export type UpgradePlan = Pick<
  Upgrade,
  'next' | 'previousCount' | 'exportPlan' | 'recolored'
> & {
  changes: ItemChange[];
};

function evidence(
  item: Equipment,
  target: Equipment,
  step: Upgrade,
  before = step.before,
): ItemChange {
  const { sample, after, hit, missDrop, hitDrop } = step;
  return {
    item,
    target,
    goal: step.goal,
    sample,
    before,
    after,
    hit,
    missDrop,
    hitDrop,
  };
}

export function validGoals(
  slots: string[],
  chasing: string[],
  goals: SlotGoals,
) {
  return (
    !!goals &&
    typeof goals === 'object' &&
    !Array.isArray(goals) &&
    Object.entries(goals).every(
      ([slot, goal]) =>
        slots.includes(slot) &&
        !chasing.includes(slot) &&
        (goal === 'pause' ||
          goal === 'resume' ||
          goal === 'found' ||
          goal === 'mythic' ||
          goal === 'final'),
    )
  );
}

export function planUpgrades(
  build: Build,
  slots: string[],
  chasing: string[] = [],
  goals: SlotGoals = {},
): UpgradePlan | Blocked {
  if (
    !Array.isArray(slots) ||
    !Array.isArray(chasing) ||
    !validGoals(slots, chasing, goals) ||
    new Set(chasing).size !== chasing.length ||
    chasing.some((s) => !slots.includes(s))
  )
    return { slot: '', reason: 'Choose a linked goal for each selected item.' };
  const stepFor = (base: Build, name: string) =>
    nextUpgrade(
      base,
      name,
      goals[name] ?? (chasing.includes(name) ? 'chase' : 'improve'),
    );
  const selected = build.equipment.filter((s) => slots.includes(s.slot));
  if (!slots.length || slots.length !== selected.length)
    return { slot: '', reason: 'Select each gear slot once.' };
  if (selected.length === 1) {
    const [item] = selected;
    const step = stepFor(build, item.slot);
    if ('reason' in step) return { slot: item.slot, ...step };
    const { next, previousCount, exportPlan, recolored } = step;
    const target = next.equipment.find((s) => s.slot === item.slot)!;
    return {
      next,
      previousCount,
      exportPlan,
      recolored,
      changes: [evidence(item, target, step)],
    };
  }
  if (build.unmatched === 'hide')
    return {
      slot: '',
      reason: 'Switch to Show or Dim before tightening items.',
    };
  try {
    const original = manualSetup(build, null);
    const targets = new Map<string, Equipment>();
    for (const item of selected) {
      const competitors = selected.filter(
        (other) =>
          other !== item &&
          other.typeIds.some((id) => item.typeIds.includes(id)),
      );
      const preview = competitors.length
        ? {
            ...build,
            equipment: build.equipment.filter((s) => !competitors.includes(s)),
          }
        : build;
      const step = stepFor(preview, item.slot);
      if ('reason' in step) return { slot: item.slot, ...step };
      targets.set(
        item.slot,
        step.next.equipment.find((s) => s.slot === item.slot)!,
      );
    }
    const next = {
      ...build,
      equipment: build.equipment.map((s) => targets.get(s.slot) ?? s),
    };
    const exportPlan = manualSetup(next, null);
    if (JSON.stringify(original.skipped) !== JSON.stringify(exportPlan.skipped))
      return {
        slot: '',
        reason: 'Review the skipped slots before updating these items.',
      };
    const changes: ItemChange[] = [];
    for (const item of selected) {
      const without = {
        ...next,
        equipment: next.equipment.map((s) => (s.slot === item.slot ? item : s)),
      };
      const goal = goals[item.slot];
      const proof =
        goal === 'resume' || goal === 'pause'
          ? previewActivity(build, item, goal, next)
          : stepFor(without, item.slot);
      if ('reason' in proof) return { slot: item.slot, ...proof };
      const before = outcome(original.filter.rules, proof.missDrop);
      if (
        proof.exportPlan.code !== exportPlan.code ||
        (before.appearance === 'Highlighted') === (proof.goal === 'resume')
      )
        return {
          slot: item.slot,
          reason:
            'These changes affect each other. Review this item separately.',
        };
      changes.push(evidence(item, targets.get(item.slot)!, proof, before));
    }
    return {
      next,
      exportPlan,
      changes,
      previousCount: original.filter.rules.length,
      recolored: recoloredSlots(original, exportPlan, slots),
    };
  } catch (error) {
    return { slot: '', reason: (error as Error).message };
  }
}
