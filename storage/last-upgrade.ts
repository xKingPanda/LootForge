import type { Build, Equipment } from '../types/index';
import { planUpgrades, type UpgradePlan } from '../filter/upgrade-plan';
import { manualSetup } from '../filter/manual-setup';
import { draftKey, revision } from './upgrade-draft';
import { parseConfig } from './index';

function key(build: Build) {
  return draftKey(build) + '.last';
}

export function saveLastUpgrade(before: Build, plan: UpgradePlan) {
  try {
    const items = plan.changes.map((c) => c.item);
    const names = items.map((s) => s.slot);
    localStorage.setItem(
      key(before),
      JSON.stringify({
        items,
        revision: revision(plan.next, names),
        name: before.name,
        code: manualSetup(before, null).code,
      }),
    );
    return true;
  } catch {
    return false;
  }
}

export function lastUpgrade(build: Build) {
  try {
    const raw = localStorage.getItem(key(build));
    if (!raw || raw.length > 500000) return null;
    const saved = JSON.parse(raw) as {
      items: Equipment[];
      revision: string;
      code: string;
      name: string;
    };
    if (saved.name !== build.name) return null;
    const names = saved.items.map((s) => s.slot);
    if (
      !names.length ||
      names.length > build.equipment.length ||
      !names.every(
        (name) =>
          typeof name === 'string' &&
          build.equipment.some((s) => s.slot === name && s.stageOverride),
      ) ||
      saved.revision !== revision(build, names)
    )
      return null;
    return {
      names,
      restore() {
        try {
          if (localStorage.getItem(key(build)) !== raw) return null;
          const equipment = build.equipment.map(
            (current) =>
              saved.items.find((s) => s.slot === current.slot) ?? current,
          );
          const prior = parseConfig(
            JSON.stringify({ ...build, variants: undefined, equipment }),
          );
          // The saved code alone cannot prove the previous item requirements.
          const chasing = saved.items
            .filter(
              (s) =>
                s.watch &&
                !build.equipment.find((current) => current.slot === s.slot)
                  ?.watch,
            )
            .map((s) => s.slot);
          const replay = planUpgrades(prior, names, chasing);
          if (
            !('next' in replay) ||
            JSON.stringify(replay.next.equipment) !==
              JSON.stringify(build.equipment) ||
            saved.code !== manualSetup(prior, null).code
          )
            return null;
          return { ...build, equipment: prior.equipment };
        } catch {
          return null;
        }
      },
    };
  } catch {
    return null;
  }
}
