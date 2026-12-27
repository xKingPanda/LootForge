import { hasTarget, slotsFor, stages } from '../data/index';
import type { Build } from '../types/index';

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
export function revision(build: Build, slots: string[]) {
  const { variants, name: _name, warnings: _warnings, ...active } = build;
  const text = JSON.stringify([variants?.activeId, active, slots]);
  let a = 0x811c9dc5;
  let b = 5381;
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i);
    a = Math.imul(a ^ c, 16777619);
    b = Math.imul(b, 33) ^ c;
  }
  return (a >>> 0).toString(36) + '.' + (b >>> 0).toString(36);
}

function validSlots(build: Build, slots: unknown): slots is string[] {
  if (
    !Array.isArray(slots) ||
    !slots.length ||
    slots.length > build.equipment.length ||
    new Set(slots).size !== slots.length ||
    !build.stage ||
    build.unmatched === 'hide'
  )
    return false;
  const allowed = slotsFor(build.class, build.weaponMode);
  return slots.every((slot) => {
    if (!allowed.some((s) => s.slot === slot) || /Charm|Seal/.test(slot))
      return false;
    const matches = build.equipment.filter((s) => s.slot === slot);
    const [item] = matches;
    return (
      matches.length === 1 &&
      item.enabled &&
      hasTarget(item) &&
      !item.unresolved.length &&
      stages.some(
        (s) => s.id === (item.stageOverride ?? build.stage) && s.id !== 'final',
      )
    );
  });
}

export function readUpgradeDraft(build: Build): string[] {
  try {
    const raw = localStorage.getItem(draftKey(build));
    if (!raw) return [];
    const saved = JSON.parse(raw);
    if (
      validSlots(build, saved.slots) &&
      saved.revision === revision(build, saved.slots)
    )
      return saved.slots;
  } catch {}
  return [];
}

export function saveUpgradeDraft(build: Build, slots: string[]): boolean {
  const key = draftKey(build);
  try {
    if (!slots.length) {
      localStorage.removeItem(key);
      return true;
    }
    if (validSlots(build, slots)) {
      localStorage.setItem(
        key,
        JSON.stringify({ slots, revision: revision(build, slots) }),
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
