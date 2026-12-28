import type { Build, Equipment, SlotGoals } from '../types/index';
import { planUpgrades, type UpgradePlan } from '../filter/upgrade-plan';
import { classicColors, isPickupMode } from '../filter/pickup';
import { manualSetup } from '../filter/manual-setup';
import { matchesPreviousCode } from '../filter/compiler';
import { partialTargets } from '../filter/partial';
import { draftKey, revision } from './upgrade-draft';
import { parseConfig } from './index';

function key(build: Build) {
  return draftKey(build) + '.last';
}

function matchesUndo(build: Build, code: string) {
  return (
    code === manualSetup(build, null).code ||
    matchesPreviousCode(build, code, partialTargets(build)?.preview)
  );
}

export function saveLastUpgrade(before: Build, plan: UpgradePlan) {
  try {
    const items = plan.changes.map((c) => c.item);
    const names = items.map((s) => s.slot);
    const goals: SlotGoals = {};
    const chasing: string[] = [];
    for (const { item, goal } of plan.changes) {
      if (goal === 'chase') chasing.push(item.slot);
      else if (goal && goal !== 'improve') goals[item.slot] = goal;
    }
    localStorage.setItem(
      key(before),
      JSON.stringify({
        items,
        chasing,
        goals,
        revision: revision(plan.next, names, chasing, goals),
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
      chasing?: string[];
      goals?: SlotGoals;
      revision: string;
      code: string;
      name: string;
    };
    if (saved.name !== build.name) return null;
    const names = saved.items.map((s) => s.slot);
    if (
      !names.length ||
      new Set(names).size !== names.length ||
      names.length > build.equipment.length ||
      !names.every(
        (name) =>
          typeof name === 'string' &&
          build.equipment.some((s) => s.slot === name),
      ) ||
      saved.revision !== revision(build, names, saved.chasing, saved.goals)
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
          const chasing =
            saved.chasing ??
            saved.items
              .filter(
                (s) =>
                  s.watch &&
                  !build.equipment.find((current) => current.slot === s.slot)
                    ?.watch,
              )
              .map((s) => s.slot);
          const replay = planUpgrades(prior, names, chasing, saved.goals);
          if (!('next' in replay)) return null;
          const expected = replay.next.equipment.map((item) => {
            if (saved.chasing || !chasing.includes(item.slot)) return item;
            const { linkedTarget: _linked, ...legacy } = item;
            return legacy;
          });
          if (
            JSON.stringify(expected) !== JSON.stringify(build.equipment) ||
            (!matchesUndo(prior, saved.code) &&
              (!isPickupMode(prior) ||
                !matchesUndo(classicColors(prior), saved.code)))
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
