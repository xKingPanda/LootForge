import { slotsFor } from '../data/index';
import type { Build, SlotGoals } from '../types/index';
import { manualSetup } from './manual-setup';
import { planUpgrades, validGoals, type UpgradePlan } from './upgrade-plan';

type Held = Exclude<ReturnType<typeof planUpgrades>, UpgradePlan>;
export type FarmingPlan = {
  offer: UpgradePlan | null;
  held: Held[];
  reason?: string;
};

function blocked(reason: string): FarmingPlan {
  return { offer: null, held: [], reason };
}

export function farmingPlan(
  build: Build,
  slots: string[],
  chasing: string[] = [],
  goals: SlotGoals = {},
): FarmingPlan {
  if (!build?.stage) return blocked('Choose a gear stage first.');
  if (
    !['show', 'dim'].includes(build.unmatched) ||
    build.hideLowRarity ||
    Object.values(build.categories ?? {}).includes('hide')
  )
    return blocked('Switch to Show or Dim before tightening items.');

  try {
    const names = new Set(
      slotsFor(build.class, build.weaponMode).map((s) => s.slot),
    );
    if (
      !Array.isArray(slots) ||
      !slots.length ||
      !Array.isArray(chasing) ||
      !validGoals(slots, chasing, goals) ||
      new Set(chasing).size !== chasing.length ||
      chasing.some((s) => !slots.includes(s)) ||
      !Array.isArray(build.equipment) ||
      slots.length > build.equipment.length ||
      build.equipment.length > names.size ||
      !build.equipment.every((s) => names.delete(s.slot))
    )
      return blocked('Select each gear slot once.');
    const selected = build.equipment.filter((s) => slots.includes(s.slot));
    if (selected.length !== slots.length)
      return blocked('Select each gear slot once.');

    // A broken starting filter cannot be repaired by omitting a selection.
    manualSetup(build, null);
    const result: FarmingPlan = { offer: null, held: [] };
    const accepted: string[] = [];
    const pending = [selected];
    // Each attempt accepts, holds or partitions a group, at most 2n - 1
    // attempts. Always prove the combined change against the original build.
    while (pending.length) {
      const group = pending.pop()!;
      const additions = group.map((s) => s.slot);
      const all = [...accepted, ...additions];
      const trial = planUpgrades(
        build,
        all,
        chasing.filter((s) => all.includes(s)),
        Object.fromEntries(
          Object.entries(goals).filter(([slot]) => all.includes(slot)),
        ),
      );
      if ('next' in trial) {
        result.offer = trial;
        accepted.push(...additions);
      } else if (additions.includes(trial.slot)) {
        result.held.push(trial);
        if (group.length > 1)
          pending.push(group.filter((s) => s.slot !== trial.slot));
      } else if (group.length === 1) {
        result.held.push({
          slot: group[0].slot,
          reason: trial.slot
            ? 'Adding this item would block ' + trial.slot + '. ' + trial.reason
            : trial.reason,
        });
      } else {
        // A combined limit (e.g. 26 rules) can have no single culprit.
        // Keep shared types together where possible, including both rings.
        const [first, ...rest] = group;
        const peers = rest.filter((s) =>
          s.typeIds.some((id) => first.typeIds.includes(id)),
        );
        if (peers.length === rest.length) pending.push(rest, [first]);
        else
          pending.push(
            rest.filter((s) => !peers.includes(s)),
            [first, ...peers],
          );
      }
    }
    // Other upgrades can renumber the winning rule. Verify any overlap in
    // the proposed build before quoting that rule or suggesting another slot.
    if (result.offer) {
      for (const h of result.held) {
        if (!h.overlap) continue;
        const check = planUpgrades(
          result.offer.next,
          [h.slot],
          chasing.includes(h.slot) ? [h.slot] : [],
          goals[h.slot] ? { [h.slot]: goals[h.slot] } : {},
        );
        if ('reason' in check) {
          h.reason = check.reason;
          h.overlap = check.overlap;
        } else {
          delete h.overlap;
          h.reason = 'Review this item separately after the other upgrades.';
        }
      }
    }
    for (const h of result.held) {
      const limit = /^Your filter needs (\d+) rules/.exec(h.reason);
      if (limit)
        h.reason = `Including this item required ${limit[1]} rules during review. Diablo IV allows 25.`;
    }
    return result;
  } catch (error) {
    return blocked(
      error instanceof Error && !(error instanceof TypeError)
        ? error.message
        : 'Review this build in the editor before tightening items.',
    );
  }
}
