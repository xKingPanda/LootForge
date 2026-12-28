import { blankSlot, itemTypes, slotsFor, isTwoHandedType } from '@/data/index';
import { disabledBase, liveIds, seasonalSlot } from '@/filter/seasonal';
import type { Build } from '@/types/index';
export function equipItem(
  build: Build,
  typeId: number,
  unique: { ids: number[]; mythic: boolean } | undefined,
  preferredSlot: string,
) {
  const type = itemTypes.find((t) => t.id === typeId);
  if (!type) throw Error('Unknown equipment type');
  const specificIds = unique ? [...liveIds(unique.ids)] : [];
  if (unique && !specificIds.length) throw Error('Item disabled this season.');
  let mode = build.weaponMode;
  if (
    (type.category === 'Weapons' || type.name === 'Shield') &&
    !['Barbarian', 'Rogue', 'Spiritborn'].includes(build.class)
  )
    mode = isTwoHandedType(type) ? 'two-handed' : 'one-handed';
  const layout = slotsFor(build.class, mode);
  const existing = layout.map(
    (x) => build.equipment.find((o) => o.slot === x.slot) || x,
  );
  const target =
    existing.find(
      (x) =>
        x.slot === preferredSlot &&
        layout.find((l) => l.slot === x.slot)?.typeIds.includes(typeId),
    ) ||
    existing.find((x) =>
      layout.find((l) => l.slot === x.slot)?.typeIds.includes(typeId),
    );
  if (!target) throw Error('This item type is not compatible with this class');
  const linked = disabledBase(target) && seasonalSlot(target).watch;
  const next = {
    ...blankSlot(target.slot, [typeId]),
    ...(linked ? { watch: linked } : {}),
    baseSelected: true,
    rarity: unique
      ? unique.mythic
        ? 32
        : 16
      : build.preset === 'Loose'
        ? 12
        : 8,
    specificIds,
    ancestral:
      !/Charm|Seal/.test(target.slot) &&
      (build.preset === 'Best-in-Slot' || build.preset === 'Endgame'),
  };
  return {
    slot: target.slot,
    build: {
      ...build,
      weaponMode: mode,
      equipment: existing.map((x) => (x.slot === target.slot ? next : x)),
    },
  };
}

export function clearTarget(build: Build, slot: string): Build {
  const empty = slotsFor(build.class, build.weaponMode).find(
    (s) => s.slot === slot,
  );
  if (!empty) return build;
  return {
    ...build,
    equipment: build.equipment.map((s) => {
      if (s.slot !== slot) return s;
      const linked = disabledBase(s) && seasonalSlot(s).watch;
      return linked ? { ...empty, ...linked, linkedTarget: true } : empty;
    }),
  };
}
