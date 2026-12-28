import { slotsFor } from '../data/index';
import { goalOptions } from '../filter/slot-goals';
import { validGoals } from '../filter/upgrade-plan';
import type { Build, SlotGoals } from '../types/index';

export function draftKey(build: Build) {
  return (
    'sanctum.upgrade.v1.' +
    JSON.stringify([
      build.id,
      build.class,
      build.season,
      build.dataVersion,
      build.variants?.activeId,
      build.variant,
    ])
  );
}

// A different item can change which rule wins. Check the whole active
// profile without storing a second copy of its gear or private guide data.
export function revision(
  build: Build,
  slots: string[],
  chasing: string[] = [],
  goals: SlotGoals = {},
) {
  const { variants, name: _name, warnings: _warnings, ...active } = build;
  const text = JSON.stringify([
    variants?.activeId,
    active,
    slots,
    ...chasing,
    ...(Object.keys(goals).length ? [goals] : []),
  ]);
  let a = 0x811c9dc5;
  let b = 5381;
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i);
    a = Math.imul(a ^ c, 16777619);
    b = Math.imul(b, 33) ^ c;
  }
  return (a >>> 0).toString(36) + '.' + (b >>> 0).toString(36);
}

function validSlots(
  build: Build,
  slots: unknown,
  chasing: string[],
  goals: SlotGoals,
): slots is string[] {
  if (
    !Array.isArray(slots) ||
    !slots.length ||
    !Array.isArray(chasing) ||
    new Set(chasing).size !== chasing.length ||
    !chasing.every((slot) => slots.includes(slot)) ||
    !validGoals(slots, chasing, goals) ||
    slots.length > build.equipment.length ||
    new Set(slots).size !== slots.length ||
    !build.stage ||
    build.unmatched === 'hide'
  )
    return false;
  const allowed = slotsFor(build.class, build.weaponMode);
  return slots.every((slot) => {
    if (!allowed.some((s) => s.slot === slot)) return false;
    const matches = build.equipment.filter((s) => s.slot === slot);
    const goal = chasing.includes(slot) ? 'chase' : (goals[slot] ?? 'improve');
    return (
      matches.length === 1 && goalOptions(build, matches[0]).includes(goal)
    );
  });
}

export function readUpgradeSelection(build: Build): {
  slots: string[];
  chasing: string[];
  goals?: SlotGoals;
} {
  try {
    const raw = localStorage.getItem(draftKey(build));
    if (raw) {
      const {
        slots,
        chasing = [],
        goals = {},
        revision: stamp,
      } = JSON.parse(raw);
      if (
        validSlots(build, slots, chasing, goals) &&
        stamp === revision(build, slots, chasing, goals)
      )
        return Object.keys(goals).length
          ? { slots, chasing, goals }
          : { slots, chasing };
    }
  } catch {}
  return { slots: [], chasing: [] };
}

export function readUpgradeDraft(build: Build) {
  return readUpgradeSelection(build).slots;
}

export function saveUpgradeDraft(
  build: Build,
  slots: string[],
  chasing: string[] = [],
  goals: SlotGoals = {},
): boolean {
  const key = draftKey(build);
  try {
    if (!slots.length) {
      localStorage.removeItem(key);
      return true;
    }
    if (validSlots(build, slots, chasing, goals)) {
      localStorage.setItem(
        key,
        JSON.stringify({
          slots,
          chasing,
          goals: Object.keys(goals).length ? goals : undefined,
          revision: revision(build, slots, chasing, goals),
        }),
      );
      return true;
    }
  } catch {}
  // Don't leave an older selection looking current after a failed replacement.
  try {
    localStorage.removeItem(key);
  } catch {}
  return false;
}
