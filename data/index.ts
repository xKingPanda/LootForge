import { rollLimit } from '../filter/roll-limit';
import uniqueRollAffixes from './unique-roll-affixes.json';
import { mobaSeasonAffixes, mobaSeasonSeals } from './moba-season';
import uniqueItemAffixes from './unique-item-affixes.json';
import affixLabels from './affix-labels.json';
import extendedAffixes from './extended-affixes.json';
import currentUniques from './current-uniques.json';
import seasonalUniques from './seasonal-uniques.json';
import itemSubtypes from './item-subtypes.json';
import supplementalAffixes from './supplemental-affixes.json';
import nativeAffixes from './native-affixes.json';
import nativeItems from './native-items.json';
import sealBonuses from './seal-bonuses.json';
import raw from './game.json';
import season from './current-season.json';
import talismanAffixes from './talisman-affixes.json';
import uniqueCharms from './unique-charms.json';
import mythicSeals from './mythic-seals.json';
import aliases from './affixes.json';
import type { Build, Equipment } from '../types/index';
export const legacyVersion = raw.source;
export const currentSeason = 'Season 16';
export const previousVersion = currentSeason + ' · ' + season.build;
export const version = previousVersion + ' · 2';
export function itemTypeException(
  slot: Equipment,
  cls: string,
  typeId: number,
) {
  return (
    slot.slot === 'Off-hand' &&
    slot.specificIds.length > 0 &&
    slot.specificIds.every((id) =>
      season.runewords.some(
        (r) => r.id === id && r.typeId === typeId && r.classes.includes(cls),
      ),
    )
  );
}
export const classes = [
  'Barbarian',
  'Druid',
  'Necromancer',
  'Rogue',
  'Sorcerer',
  'Spiritborn',
  'Paladin',
  'Warlock',
];
export const norm = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
const combinedAffixes = [
  ...raw.affixes,
  ...raw.skills.filter((s) => !raw.affixes.some((a) => a.hash === s.hash)),
]
  .map((a) => ({
    scope: 'gear',
    internal:
      raw.affixes.find((r) => r.hash === a.hash)?.snoName ||
      (nativeAffixes as Record<string, { internal: string }>)[parseInt(a.hash)]
        ?.internal ||
      '',
    id: parseInt(a.hash),
    name: a.displayName.replace(/^[+%]+/, ''),
    classes:
      parseInt(a.hash) === 1829590
        ? classes.filter((c) => c !== 'Paladin')
        : a.classes,
    keys: [
      ...(aliases.affixes.find((x) => parseInt(x.hash) === parseInt(a.hash))
        ?.keys || []),
      ...(raw.skills.some((s) => s.hash === a.hash)
        ? [norm('Ranks to ' + a.displayName.replace(/\([^)]*\)/g, ''))]
        : []),
    ],
  }))
  .concat(
    [
      ...talismanAffixes,
      ...sealBonuses,
      ...season.affixes,
      ...mobaSeasonAffixes,
      ...uniqueRollAffixes,
      ...uniqueItemAffixes,
      ...supplementalAffixes,
      ...extendedAffixes,
    ].map((a) => ({
      ...a,
      keys: a.keys.map(norm),
    })),
  );
// One canonical entry per native SNO; enrichment retains all previous aliases.
export const affixes = [
  ...combinedAffixes
    .reduce((map, a) => {
      const previous = map.get(a.id);
      map.set(
        a.id,
        previous
          ? {
              ...a,
              keys: [
                ...new Set([...previous.keys, ...a.keys, norm(previous.name)]),
              ],
            }
          : a,
      );
      return map;
    }, new Map<number, (typeof combinedAffixes)[number]>())
    .values(),
].map((a) => {
  const label = (affixLabels as Record<string, string>)[a.id];
  return label ? { ...a, name: label, keys: [...a.keys, norm(a.name)] } : a;
});
export const affixFitsItem = (id: number, itemIds: number[]) => {
  if (itemIds.includes(2684354) && [2684206, 2684209].includes(id)) return true;
  const restricted =
    mobaSeasonAffixes.find((a) => a.id === id) ||
    uniqueItemAffixes.find((a) => a.id === id);
  return !restricted || restricted.itemIds.some((id) => itemIds.includes(id));
};
const affixById = new Map(affixes.map((a) => [a.id, a]));
export function canonicalStatId(
  slot: string,
  id: number,
  typeIds?: readonly number[],
): number {
  if (slot === 'Ring 1' || slot === 'Ring 2') {
    if (id === 1829582) return 1829584;
    if (id === 1829596) return 1829675;
  }
  if (
    slot === 'Off-hand' &&
    id === 1829666 &&
    typeIds?.length === 1 &&
    typeIds[0] === 446834
  )
    return 1829668;
  return id;
}
export function selectedAffix(slot: Equipment, id: number) {
  const canonical = canonicalStatId(slot.slot, id, slot.typeIds);
  return slot.affixes.find(
    (a) => canonicalStatId(slot.slot, a.id, slot.typeIds) === canonical,
  );
}
const affixFitsSlot = (
  a: (typeof affixes)[number],
  slot: string,
  specificIds?: number[],
  rarity?: number,
) =>
  (specificIds === undefined || affixFitsItem(a.id, specificIds)) &&
  !(a.id === 1829596 && /^Ring [12]$/.test(slot) && !specificIds?.length) &&
  (a.scope ===
    (/Charm/.test(slot) ? 'charm' : slot === 'Seal' ? 'seal' : 'gear') ||
    (slot === 'Seal' &&
      [2684206, 2684209].includes(a.id) &&
      (specificIds === undefined || specificIds.includes(2684354)))) &&
  !supplementalAffixes.some((x) => x.id === a.id && !x.slots.includes(slot)) &&
  (rarity === undefined ||
    !extendedAffixes.some(
      (x) => x.id === a.id && x.rarities.length && !x.rarities.includes(rarity),
    )) &&
  (rarity !== 2 ||
    !slot.startsWith('Charm') ||
    extendedAffixes.some((x) => x.id === a.id && x.rarities.includes(2)) ||
    season.charmEligibility.some(
      (x) =>
        x.id === a.id &&
        x.labels.includes(71) &&
        (x.qualityMask & 2) !== 0 &&
        x.weight > 0,
    )) &&
  (specificIds === undefined ||
    specificIds.length > 0 ||
    !uniqueRollAffixes.some((x) => x.id === a.id));
export const affixesForSlot = (
  slot: string,
  specificIds?: number[],
  rarity?: number,
  typeIds?: number[],
) =>
  affixes.filter(
    (a) =>
      canonicalStatId(slot, a.id, typeIds) === a.id &&
      !(
        slot === 'Off-hand' &&
        typeIds?.length &&
        (a.id === 1829666 || (a.id === 1829668 && !typeIds.includes(446834)))
      ) &&
      affixFitsSlot(a, slot, specificIds, rarity),
  );
export function validTargetAffix(id: number, slot: Equipment, cls: string) {
  const a = affixById.get(id);
  return (
    !!a &&
    (!a.classes.length ||
      a.classes.includes('All') ||
      a.classes.includes(cls)) &&
    (![2684206, 2684209].includes(id) ||
      (slot.slot === 'Seal'
        ? slot.specificIds.includes(2684354)
        : slot.specificIds.includes(2684195))) &&
    affixFitsItem(id, slot.specificIds) &&
    affixFitsSlot(a, slot.slot, undefined, slot.rarity)
  );
}
export const itemTypes = raw.itemTypes.map((a) => ({
  id: parseInt(a.hash),
  name: a.displayName,
  internal: a.internalName,
  category: a.category,
  classes:
    season.itemTypes.find((t) => t.id === parseInt(a.hash))?.classes ??
    a.classes,
}));
itemTypes.push(
  ...itemSubtypes,
  {
    id: 1462897,
    name: 'Glaive',
    internal: 'Glaive',
    category: 'Weapons',
    classes: ['Spiritborn'],
  },
  {
    id: 1495597,
    name: 'Quarterstaff',
    internal: 'Quarterstaff',
    category: 'Weapons',
    classes: ['Spiritborn'],
  },
  {
    id: 2312856,
    name: 'Flail',
    internal: 'Flail',
    category: 'Weapons',
    classes: season.itemTypes.find((t) => t.id === 2312856)!.classes,
  },
);
const typePrefixes: Record<string, string> = {
  '1HFlail': 'Flail',
  '2HGlaive': 'Glaive',
  '2HQuarterstaff': 'Quarterstaff',
  Flail: 'Flail',
  Charm: 'Charm',
  HoradricSeal: 'Horadric Seal',
  Helm: 'Helm',
  Chest: 'Chest Armor',
  Gloves: 'Gloves',
  Pants: 'Pants',
  Boots: 'Boots',
  Amulet: 'Amulet',
  Ring: 'Ring',
  '1HSword': 'Sword',
  '2HSword': 'Two-Handed Sword',
  '1HAxe': 'Axe',
  '2HAxe': 'Two-Handed Axe',
  '1HMace': 'Mace',
  '2HMace': 'Two-Handed Mace',
  Staff: 'Staff',
  Wand: 'Wand',
  Dagger: 'Dagger',
  '1HDagger': 'Dagger',
  '1HShield': 'Shield',
  '1HFocus': 'Focus',
  '1HWand': 'Wand',
  '1HTotem': 'Totem',
  '1HScythe': 'Scythe',
  '2HStaff': 'Staff',
  '2HBow': 'Bow',
  '2HCrossbow': 'Crossbow',
  '2HPolearm': 'Polearm',
  Glove: 'Gloves',
  Scythe: 'Scythe',
  '2HScythe': 'Two-Handed Scythe',
  Bow: 'Bow',
  Crossbow: 'Crossbow',
  Shield: 'Shield',
  Focus: 'Focus',
  Totem: 'Totem',
  Polearm: 'Polearm',
  Glaive: 'Glaive',
  Quarterstaff: 'Quarterstaff',
};
const grouped = new Map<
  string,
  { name: string; ids: number[]; mythic: boolean; typeId: number | undefined }
>();
export const uniqueRecords = [
  ...raw.uniques,
  ...currentUniques,
  ...seasonalUniques,
];
for (const u of uniqueRecords) {
  const typeName =
    typePrefixes[u.internalName.replace(/^(S14|x1|X1|X2)_/, '').split('_')[0]];
  const typeId =
    (nativeItems as Record<string, { typeId: number }>)[
      String(parseInt(u.snoId))
    ]?.typeId ||
    itemTypes.find((t) => norm(t.name) === norm(typeName || ''))?.id;
  const key = u.displayName + '|' + typeId;
  const g = grouped.get(key) || {
    name: u.displayName,
    ids: [],
    mythic: u.isMythic,
    typeId,
  };
  g.ids.push(parseInt(u.snoId));
  g.mythic ||= u.isMythic;
  grouped.set(key, g);
}
export const uniques = [
  ...grouped.values(),
  ...uniqueCharms,
  ...mythicSeals,
  ...mobaSeasonSeals,
]
  .filter((u) => u.typeId)
  .sort((a, b) => a.name.localeCompare(b.name));
export const allowedTypes = (cls: string) =>
  itemTypes.filter(
    (t) =>
      (cls === 'Spiritborn' && ['Staff', 'Polearm'].includes(t.name)) ||
      !t.classes?.length ||
      t.classes.includes('All') ||
      t.classes.includes(cls),
  );
const typesByName = new Map<string, (typeof itemTypes)[number]>();
for (const type of itemTypes) {
  const key = norm(type.name);
  if (!typesByName.has(key)) typesByName.set(key, type);
}
export const typeByName = (name: string) => typesByName.get(norm(name));
export function blankSlot(slot: string, typeIds: number[] = []): Equipment {
  return {
    slot,
    enabled: true,
    typeIds,
    rarity: 8,
    specificIds: [],
    affixes: [],
    minimum: 0,
    greater: 0,
    ancestral: false,
    action: 2,
    unresolved: [],
  };
}
export const isTwoHandedType = (type: { name: string }) =>
  /Two-Handed|Staff|Polearm|Glaive|Quarterstaff/.test(type.name);

function coreSlotsFor(cls: string, mode = 'one-handed'): Equipment[] {
  const armor = [
    'Helm',
    'Chest Armor',
    'Gloves',
    'Pants',
    'Boots',
    'Amulet',
    'Ring',
    'Ring',
  ].map((name, i) => {
    const type = typeByName(name);
    return blankSlot(
      i === 6 ? 'Ring 1' : i === 7 ? 'Ring 2' : name,
      type ? [type.id] : [],
    );
  });
  const weapons = allowedTypes(cls).filter(
    (t) => t.category === 'Weapons' || t.name === 'Shield',
  );
  const ids = (f: (t: (typeof itemTypes)[number]) => boolean) =>
    weapons.filter(f).map((t) => t.id);
  const two = isTwoHandedType;
  const off = (t: (typeof itemTypes)[number]) =>
    /Shield|Focus|Totem/.test(t.name);
  const ranged = (t: (typeof itemTypes)[number]) =>
    /^(Bow|Crossbow)$/.test(t.name);
  const one = ids((t) => !two(t) && !off(t) && !ranged(t));
  if (cls === 'Barbarian')
    return [
      ...armor,
      blankSlot('Melee 1', one),
      blankSlot('Melee 2', one),
      blankSlot(
        'Two-handed bludgeoning',
        ids((t) => t.name === 'Two-Handed Mace'),
      ),
      blankSlot(
        'Two-handed slashing',
        ids((t) => two(t) && t.name !== 'Two-Handed Mace'),
      ),
    ];
  if (cls === 'Rogue')
    return [
      ...armor,
      blankSlot('Melee 1', one),
      blankSlot('Melee 2', one),
      blankSlot('Ranged weapon', ids(ranged)),
    ];
  if (cls === 'Spiritborn' || mode === 'two-handed')
    return [...armor, blankSlot('Two-handed weapon', ids(two))];
  return [...armor, blankSlot('Weapon', one), blankSlot('Off-hand', ids(off))];
}
export function slotsFor(cls: string, mode = 'one-handed'): Equipment[] {
  return [
    ...coreSlotsFor(cls, mode),
    ...['Charm 1', 'Charm 2', 'Charm 3', 'Charm 4', 'Charm 5', 'Charm 6'].map(
      (slot) => blankSlot(slot, [typeByName('Charm')!.id]),
    ),
    blankSlot('Seal', [typeByName('Horadric Seal')!.id]),
  ];
}
export function newBuild(cls = 'Barbarian'): Build {
  return preset(
    {
      format: 1,
      dataVersion: version,
      id: crypto.randomUUID(),
      name: 'Untitled build',
      class: cls,
      season: currentSeason,
      weaponMode: 'one-handed',
      preset: 'Best-in-Slot',
      unmatched: 'show',
      equipment: slotsFor(cls),
      warnings: [],
    },
    'Best-in-Slot',
  );
}
export const stages = [
  {
    id: 'leveling',
    label: 'Leveling',
    description: 'Rare or Legendary · 1 matching stat',
    stats: 1,
    ancestral: false,
    ga: 0,
  },
  {
    id: 'starter',
    label: 'Season start',
    description: 'Legendary · 1 matching stat',
    stats: 1,
    ancestral: false,
    ga: 0,
  },
  {
    id: 'gaps',
    label: 'Fill gaps',
    description: 'Legendary · 2 matching stats',
    stats: 2,
    ancestral: false,
    ga: 0,
  },
  {
    id: 'ancestral',
    label: 'Ancestral',
    description: 'Ancestral · 2 matching stats',
    stats: 2,
    ancestral: true,
    ga: 0,
  },
  {
    id: 'greater',
    label: 'Greater affixes',
    description: 'Ancestral · 3 matching stats · 1 GA anywhere',
    stats: 3,
    ancestral: true,
    ga: 1,
  },
  {
    id: 'final',
    label: 'Final rolls',
    description: 'Ancestral · 4 matching stats · 2 GAs including starred stats',
    stats: 4,
    ancestral: true,
    ga: 2,
  },
];

export function stageTarget(s: Equipment, id: string): Equipment {
  const stage = stages.find((x) => x.id === id);
  if (!stage) throw Error('Choose a valid progression stage.');
  const special = /Charm|Seal/.test(s.slot);
  const { behavior: _behavior, stageOverride: _override, ...slot } = s;
  const affixes = slot.affixes.map((a) =>
    a.mode === 'ignored' ? a : { ...a, mode: 'preferred' as const },
  );
  const count = affixes.filter((a) => a.mode !== 'ignored').length;
  return {
    ...slot,
    action: 2,
    rarity:
      special || s.specificIds.length || s.setId
        ? s.rarity
        : id === 'leveling'
          ? 12
          : 8,
    affixes,
    minimum: Math.min(stage.stats, count, rollLimit(s)),
    ancestral: !special && stage.ancestral,
    greater: 0,
    minGreater: special ? 0 : stage.ga,
  };
}

export function validSlotStage(build: Build, slot: Equipment) {
  return (
    slot.stageOverride === undefined ||
    (!!build.stage &&
      !/Charm|Seal/.test(slot.slot) &&
      stages.some((stage) => stage.id === slot.stageOverride))
  );
}

function stagedSlot(
  slot: Equipment,
  global: string,
  override?: string,
): Equipment {
  const target = stageTarget(slot, override ?? global);
  if (override) target.stageOverride = override;
  if (slot.behavior === 'highlight') target.behavior = 'highlight';
  return target;
}

export function setSlotStage(
  build: Build,
  slot: string,
  stage?: string,
): Build {
  const current = build.equipment.find((s) => s.slot === slot);
  const global = build.stage;
  if (
    !global ||
    !current?.enabled ||
    !hasTarget(current) ||
    /Charm|Seal/.test(slot)
  )
    throw Error('Choose an active gear target and a build stage first.');
  return {
    ...build,
    equipment: build.equipment.map((s) =>
      s === current ? stagedSlot(s, global, stage) : s,
    ),
  };
}

export function applyStage(
  b: Build,
  id: string,
  visibility: Build['unmatched'] = 'show',
  { resetExceptions = false }: { resetExceptions?: boolean } = {},
): Build {
  const stage = stages.find((x) => x.id === id);
  if (!stage) throw Error('Choose a valid progression stage.');
  return {
    ...b,
    stage: id,
    preset: stage.label,
    unmatched: visibility,
    protectGA: true,
    protectCodex: true,
    hideLowRarity: false,
    categories: {},
    equipment: b.equipment.map((s) => {
      if (resetExceptions) return stageTarget(s, id);
      if (s.paused || (b.stage && s.stageOverride)) return structuredClone(s);
      return stagedSlot(s, id, s.stageOverride);
    }),
  };
}

export function preset(b: Build, p: string): Build {
  if (b.stage && p === b.preset) return applyStage(b, b.stage, b.unmatched);
  const { stage: _stage, ...legacy } = b;
  return {
    ...legacy,
    preset: p,
    unmatched:
      p === 'Loose' ? 'show' : p === 'Upgrade Hunting' ? 'dim' : 'hide',
    categories: {
      ...b.categories,
      Charm: p === 'Best-in-Slot' || p === 'Endgame' ? 'hide' : 'show',
    },
    protectCodex: true,
    protectGA: p === 'Loose' || p === 'Upgrade Hunting',
    hideLowRarity: p !== 'Loose',
    equipment: b.equipment.map(({ stageOverride: _override, ...s }) => ({
      ...s,
      rarity:
        s.slot === 'Seal' && !s.specificIds.length
          ? p === 'Endgame' || p === 'Best-in-Slot'
            ? 8
            : 12
          : !s.specificIds.length && !s.setId && !/Charm|Seal/.test(s.slot)
            ? p === 'Loose'
              ? 12
              : 8
            : s.rarity,
      affixes: s.affixes.map((a) => ({
        ...a,
        ...(a.mode !== 'ignored'
          ? {
              mode:
                p === 'Best-in-Slot' && !s.alternatives
                  ? ('required' as const)
                  : ('preferred' as const),
            }
          : {}),
      })),
      minimum: Math.min(
        rollLimit(s),
        p === 'Loose'
          ? 1
          : p === 'Upgrade Hunting'
            ? 2
            : p === 'Endgame'
              ? 3
              : 4,
        s.affixes.filter((a) => a.mode !== 'ignored').length,
      ),
      ancestral:
        !/Charm|Seal/.test(s.slot) && (p === 'Endgame' || p === 'Best-in-Slot'),
      greater: 0,
      minGreater:
        p === 'Best-in-Slot'
          ? Math.min(2, s.affixes.filter((a) => a.mode !== 'ignored').length)
          : p === 'Endgame'
            ? Math.min(1, s.affixes.filter((a) => a.mode !== 'ignored').length)
            : 0,
    })),
  };
}

export const talismanSets = raw.talismanSets.map((s) => ({
  id: parseInt(s.hash),
  name: s.displayName,
  classes: s.classes,
  aliases: [
    ...s.items.flatMap((i) => [i.displayName, i.internalName]),
    ...season.setItems
      .filter((i) => i.setId === parseInt(s.hash))
      .map((i) => i.internal),
  ],
}));
export const hasTarget = (s: Equipment) => !!s.watch || hasBaseTarget(s);

export const hasBaseTarget = (s: Equipment) =>
  !!(
    s.baseSelected ||
    s.aspectId ||
    s.setId ||
    s.specificIds.length ||
    s.affixes.length ||
    s.minPower ||
    s.unresolved.length
  );
