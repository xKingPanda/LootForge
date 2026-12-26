import nativeItems from '@/data/native-items.json';
import { equipItem } from './equipment-model';
import {
  allowedTypes,
  stageTarget,
  itemTypes,
  uniques,
  slotsFor,
  talismanSets,
} from '@/data/index';
import { aspects } from '@/data/aspect-catalog';
import uniqueCharms from '@/data/unique-charms.json';
import mythicSeals from '@/data/mythic-seals.json';
import seasonalUniques from '@/data/seasonal-uniques.json';
import itemSubtypes from '@/data/item-subtypes.json';
import type { Build, Equipment } from '@/types/index';
import { score, relevantMatches } from './search';
export type TargetResult = {
  key: string;
  name: string;
  kind: 'unique' | 'base' | 'aspect' | 'charm' | 'seal';
  typeId: number;
  rarity: number;
  ids?: number[];
  aspectId?: number;
  setId?: number;
  slot?: string;
  subtitle: string;
  rank: number;
};
export function aspectFits(category: string, slot: string) {
  if (category === 'Offensive')
    return /Gloves|Amulet|Ring|Weapon|weapon|Melee|hand/.test(slot);
  if (category === 'Defensive')
    return /Helm|Chest|Pants|Amulet|Off-hand/.test(slot);
  if (category === 'Mobility') return /Boots|Amulet/.test(slot);
  if (category === 'Resource') return /Ring|Amulet/.test(slot);
  return /Helm|Chest|Gloves|Boots|Amulet|Off-hand/.test(slot);
}
export function targetResults(
  build: Build,
  slot: Equipment,
  query: string,
): TargetResult[] {
  const result: TargetResult[] = [];
  if (slot.slot.startsWith('Charm ')) {
    const typeId = itemTypes.find((t) => t.name === 'Charm')!.id;
    for (const [rarity, name] of [
      [2, 'Magic Charm'],
      [4, 'Rare Charm'],
      [8, 'Legendary Charm'],
    ] as const)
      if (build.preset !== 'Best-in-Slot')
        result.push({
          key: 'charm-' + rarity,
          name,
          kind: 'charm',
          typeId,
          rarity,
          subtitle: 'Charm · choose affixes',
          rank: score(query, name),
        });
    for (const u of uniqueCharms.filter((u) => u.classes.includes(build.class)))
      result.push({
        key: 'charm-unique-' + u.ids[0],
        name: u.name,
        kind: 'charm',
        typeId,
        rarity: 16,
        ids: u.ids,
        subtitle: 'Unique charm · choose affixes',
        rank: score(
          query,
          u.name,
          u.name === "Locran's Talisman" ? ["Locran's Amulet"] : [],
        ),
      });
    for (const set of talismanSets.filter(
      (s) =>
        !s.classes.length ||
        s.classes.includes('All') ||
        s.classes.includes(build.class),
    ))
      result.push({
        key: 'set-' + set.id,
        name: set.name + ' Charms',
        kind: 'charm',
        typeId,
        rarity: 64,
        setId: set.id,
        subtitle: 'Set charms · matches all pieces in this set',
        rank: score(query, set.name, ['charm', ...set.aliases]),
      });
  } else if (slot.slot === 'Seal') {
    const typeId = itemTypes.find((t) => t.name === 'Horadric Seal')!.id;
    for (const seal of mythicSeals.filter((s) =>
      s.classes.includes(build.class),
    ))
      result.push({
        key: 'mythic-seal-' + seal.ids[0],
        name: seal.name,
        kind: 'seal',
        typeId,
        rarity: 32,
        ids: seal.ids,
        subtitle: 'Mythic Seal',
        rank: score(query, seal.name),
      });
    result.push({
      key: 'seal',
      name: 'Horadric Seal',
      kind: 'seal',
      typeId,
      rarity: 12,
      subtitle: 'Rare or Legendary · choose affixes',
      rank: score(query, 'Horadric Seal', ['seal', 'rare', 'legendary']),
    });
  } else {
    const allowed = new Set(allowedTypes(build.class).map((t) => t.id));
    for (const u of uniques.filter(
      (u) =>
        allowed.has(u.typeId!) &&
        u.ids.some((id) => {
          const classes = (
            nativeItems as Record<string, { classes: string[] }>
          )[String(id)]?.classes;
          return !classes?.length || classes.includes(build.class);
        }) &&
        !uniqueCharms.some((c) => c.typeId === u.typeId) &&
        !mythicSeals.some((c) => c.typeId === u.typeId),
    ))
      for (const rarity of u.mythic ? [32] : [16, 32])
        result.push({
          key: 'unique-' + u.name + '-' + u.typeId + '-' + rarity,
          name: (rarity === 32 ? 'Mythic ' : '') + u.name,
          kind: 'unique',
          typeId: u.typeId!,
          rarity,
          ids: u.ids,
          subtitle:
            (seasonalUniques.some(
              (item) =>
                item.sourceKind === 'runeword' &&
                u.ids.includes(Number(item.snoId)),
            )
              ? rarity === 32
                ? 'Mythic Runeword'
                : 'Runeword'
              : rarity === 32
                ? 'Mythic Unique'
                : 'Unique') +
            ' · ' +
            itemTypes.find((t) => t.id === u.typeId)?.name,
          rank: Math.max(
            score(
              query,
              u.name,
              u.name === "Locran's Talisman" ? ["Locran's Amulet"] : [],
            ),
            score(query, (rarity === 32 ? 'Mythic ' : '') + u.name),
          ),
        });
    for (const type of itemTypes.filter(
      (t) =>
        !itemSubtypes.some((subtype) => subtype.id === t.id) &&
        allowed.has(t.id) &&
        ['Armor', 'Weapons', 'Accessories'].includes(t.category),
    ))
      result.push({
        key: 'base-' + type.id,
        name: 'Legendary ' + type.name,
        kind: 'base',
        typeId: type.id,
        rarity: build.preset === 'Loose' ? 12 : 8,
        subtitle: type.name,
        rank: score(query, 'Legendary ' + type.name),
      });
    for (const a of aspects.filter(
      (a) =>
        (a.classes === 'All' || a.classes.includes(build.class)) &&
        !/REDESIGN|Deprecated|Unused/i.test(a.name),
    )) {
      const destination = aspectFits(a.category, slot.slot)
        ? slot
        : slotsFor(build.class, build.weaponMode).find((s) =>
            aspectFits(a.category, s.slot),
          );
      if (destination)
        result.push({
          key: 'aspect-' + a.id,
          name: a.name,
          kind: 'aspect',
          typeId: destination.typeIds[0],
          rarity: 8,
          aspectId: a.id,
          slot: destination.slot,
          subtitle: a.category + ' aspect · ' + destination.slot,
          rank: score(query, a.name, [a.category, a.description]),
        });
    }
  }
  return relevantMatches(result).sort(
    (a, b) => b.rank - a.rank || a.name.localeCompare(b.name),
  );
}

export function applyTarget(
  build: Build,
  row: TargetResult,
  preferredSlot: string,
) {
  const destination = row.slot || preferredSlot;
  const result = equipItem(
    build,
    row.typeId,
    row.ids ? { ids: row.ids, mythic: row.rarity === 32 } : undefined,
    destination,
  );
  const typeIds = build.equipment.find((s) => s.slot === destination)?.typeIds;
  return {
    ...result,
    build: {
      ...result.build,
      equipment: result.build.equipment.map((s) => {
        if (s.slot !== result.slot) return s;
        const target = {
          ...s,
          rarity: row.rarity,
          aspectId: row.aspectId,
          setId: row.setId,
          ...(row.kind === 'aspect' && typeIds?.length ? { typeIds } : {}),
          ancestral: row.rarity === 32 || s.ancestral,
        };
        return build.stage ? stageTarget(target, build.stage) : target;
      }),
    },
  };
}
