import { rollLimit } from '../filter/roll-limit';
import charmIdentifiers from '../data/charm-identifiers.json';
import mythicSeals from '../data/mythic-seals.json';
import { mobaSeasonSeals } from '../data/moba-season';
import nativeAffixes from '../data/native-affixes.json';
import { nativeAffix } from '../data/native-affix-lookup';
import affixVariants from '../data/affix-variants.json';
import affixAliases from '../data/affix-aliases.json';
import {
  affixes,
  affixesForSlot,
  canonicalStatId,
  affixFitsItem,
  uniques,
  norm,
  newBuild,
  slotsFor,
  itemTypes,
  classes,
  talismanSets,
  preset,
  uniqueRecords,
  isTwoHandedType,
} from '../data/index';
import {
  aspects,
  canonicalAspectId,
  legacyAspects,
  legacyAspectById,
  aspectClassAllowed,
  aspectById,
  aspectTypes,
} from '../data/aspect-catalog';
import { affixWording } from '../data/affix-wording';
import type { Build } from '../types/index';
export type ImportedRow = {
  slot: string;
  unique?: string;
  itemName?: string;
  mythic?: boolean;
  aspectId?: number;
  type?: number;
  stats: {
    name: string;
    greater: boolean;
    kind?: string;
    equivalent?: boolean;
  }[];
  notes?: string[];
};
export type Parsed = {
  emptyProfile?: boolean;
  candidatePool?: boolean;
  activeVariantId?: string;
  name: string;
  className?: string;
  season?: string;
  variant?: string;
  rows: ImportedRow[];
  warnings: string[];
  variants?: { id: string; name: string }[];
};
export { jsonSlice } from './json-slice';
// Normalize provider wording only inside skill-rank affixes; never fuzzy-match stats.
const rankKey = (name: string) =>
  norm(name.replace(/\([^)]*\)/g, ''))
    .replace(/^ranks?-to-/, '')
    .replace(/skeletal/g, 'skeleton')
    .replace(/-mastery$/, '')
    .replace(/-skills?$/, '')
    .replace(/darkness/g, 'shadow')
    .replace(/(^|-)bear(?=-|$)/g, '$1werebear')
    .replace(/(^|-)wolf(?=-|$)/g, '$1werewolf');
const affixKeys = new Map(
  affixes.map((a) => [
    a,
    {
      name: norm(a.name),
      internal: norm(a.internal),
      multiplier: [a.name, ...a.keys].map(norm),
      ranks: /SkillRank|ranks to/i.test(a.internal + ' ' + a.name)
        ? [a.name, ...a.keys].map(rankKey)
        : [],
    },
  ]),
);
const slotPools = new Map<string, typeof affixes>();
function affixPool(slot?: string, rarity?: number, typeIds?: number[]) {
  const key = JSON.stringify([slot, rarity, typeIds]);
  const cached = slotPools.get(key);
  if (cached) return cached;
  const pool = slot
    ? affixesForSlot(slot, undefined, rarity, typeIds)
    : affixes.filter((a) => a.scope === 'gear');
  if (slotPools.size >= 128) slotPools.clear();
  slotPools.set(key, pool);
  return pool;
}
export function findAffix(
  name: string,
  slot?: string,
  characterClass?: string,
  rarity?: number,
  typeIds?: number[],
) {
  name = affixWording(name);
  const pool = affixPool(slot, rarity, typeIds).filter(
    (a) =>
      !characterClass ||
      !a.classes.length ||
      a.classes.includes('All') ||
      a.classes.includes(characterClass),
  );
  const literalKey = norm(name);
  const literal = pool.filter((a) => affixKeys.get(a)!.name === literalKey);
  if (literal.length === 1) return literal[0];
  if (literalKey === 'talisman-charm-slot-count' && slot === 'Seal')
    return pool.find(
      (a) => a.internal === 'Talisman_SealAffix_AdditionalCharmSlot',
    );
  let key = norm(name.replace(/^\s*x\s*%\s*/i, ''))
    .replace(/critical-hit/g, 'critical-strike')
    .replace(/crit-dmg/g, 'critical-strike-damage')
    .replace(/res-gen/g, 'resource-generation')
    .replace(/-multipler$/, '-multiplier')
    .replace(/-evades(?=-|$)/g, '-evade')
    .replace(/^maximum-evade-charges$/, 'maximum-evade-charge')
    .replace(/^evade-movement-speed$/, 'evade-grants-movement-speed')
    .replace(/^1-charm-slot$/, 'additional-charm-slot')
    .replace(/-s\d+-corestat$/, '');
  if (/^\s*x\s*%/i.test(name) && !key.endsWith('-multiplier'))
    key += '-multiplier';
  if (key === 'primary-core-stat' && characterClass) {
    const primary: Record<string, string> = {
      Druid: 'willpower',
      Barbarian: 'strength',
      Rogue: 'dexterity',
      Sorcerer: 'intelligence',
      Necromancer: 'intelligence',
      Spiritborn: 'dexterity',
      Paladin: 'strength',
      Warlock: 'willpower',
    };
    key = primary[characterClass] || key;
  }
  const numeric = /^(?:0x[0-9a-f]+|[0-9]+)$/i.test(name)
    ? Number(name)
    : nativeAffix(name)?.id;
  if (numeric) {
    const canonical =
      (affixAliases as Record<string, number>)[String(numeric)] ||
      (affixVariants as Record<string, number>)[String(numeric)] ||
      numeric;
    const id = slot ? canonicalStatId(slot, canonical, typeIds) : canonical;
    return pool.find((a) => a.id === id);
  }
  // A multiplier alias is valid only when the native attribute is multiplicative.
  if (key.endsWith('-multiplier')) {
    const base = key.replace(/-multiplier$/, '');
    const candidates = pool.filter(
      (a) =>
        (nativeAffixes as Record<string, { multiplier: boolean }>)[String(a.id)]
          ?.multiplier &&
        affixKeys.get(a)!.multiplier.some((k) => k === base || k === key),
    );
    return candidates.length === 1 ? candidates[0] : undefined;
  }
  const named = pool.filter((a) => affixKeys.get(a)!.name === key);
  if (named.length === 1) return named[0];
  const internalKey = key.replace(/^affix-/, '').replace(/-aff$/, '');
  const exact = pool.filter(
    (a) =>
      affixKeys.get(a)!.name === key ||
      a.keys.includes(key) ||
      affixKeys.get(a)!.internal === internalKey,
  );
  if (exact.length === 1) return exact[0];
  if (exact.length > 1) return undefined;
  const rank = rankKey(name);
  const ranks = pool.filter((a) => affixKeys.get(a)!.ranks.includes(rank));
  return ranks.length === 1 ? ranks[0] : undefined;
}
const recordNames = uniqueRecords.map((entry) => norm(entry.internalName));
const displayNames = uniqueRecords.map((entry) => norm(entry.displayName));
const uniqueNames = uniques.map((entry) => norm(entry.name));
const charmNames = Object.entries(charmIdentifiers).map(
  ([key, id]) => [norm(key), id] as const,
);
export function findUnique(name: string, talisman = false) {
  const n = norm(name)
    .replace(/^item-/, '')
    .replace(/-itm$/, '');
  if (talisman) {
    const seal = [...mythicSeals, ...mobaSeasonSeals].find(
      (s) => norm(s.internal) === n || norm(s.name) === n,
    );
    if (seal) return uniques.find((u) => u.ids.includes(seal.ids[0]));
  }
  const charmId = talisman && charmNames.find(([key]) => key === n)?.[1];
  if (talisman && charmId) return uniques.find((u) => u.ids.includes(charmId));
  const entry = uniqueRecords[recordNames.indexOf(n)];
  if (entry && !talisman)
    return uniques.find((u) => u.ids.includes(parseInt(entry.snoId)));
  // Providers distinguish crafted weapon variants with a parenthesized base type.
  // Resolve only an exact, unique native Runeword variant; never take the first name match.
  const typed = name.match(/^(.+?)\s*\(([^)]+)\)$/);
  if (typed && !talisman) {
    const typeKey = (value: string) => norm(value).replace(/^(?:1h|2h)-?/, '');
    const requestedName = norm(typed[1]);
    const candidates = uniqueRecords.filter(
      (record, i) =>
        displayNames[i] === requestedName &&
        record.internalName.startsWith('Runeword_') &&
        typeKey(record.internalName.split('_').slice(2).join('_')) ===
          typeKey(typed[2]),
    );
    if (candidates.length === 1)
      return uniques.find((u) => u.ids.includes(parseInt(candidates[0].snoId)));
  }
  const displayName = norm(entry?.displayName || name).replace(
    /^locrans-amulet$/,
    'locrans-talisman',
  );
  return uniques.find(
    (u, i) =>
      uniqueNames[i] === displayName &&
      /Charm|Seal/.test(
        itemTypes.find((t) => t.id === u.typeId)?.name || '',
      ) === talisman,
  );
}
const aspectKey = (name: string) =>
  norm(name).replace(/^of-(.+)-aspect$/, 'aspect-of-$1');
const retiredNames = new Map(legacyAspects.map((a) => [aspectKey(a.name), a]));
const aspectNames = new Map(aspects.map((a) => [a, aspectKey(a.name)]));
export function findAspect(name: string, characterClass: string, id?: number) {
  const eligible = aspects.filter((a) => aspectClassAllowed(a, characterClass));
  if (id !== undefined)
    return eligible.find((a) => a.id === canonicalAspectId(id));
  const key = aspectKey(
    norm(name).replace(new RegExp('-' + norm(characterClass) + '$'), ''),
  );
  const matches = eligible.filter(
    (a) => aspectNames.get(a) === key || a.source.endsWith('/' + key),
  );
  return matches.length === 1 ? matches[0] : undefined;
}
const slotAliases: Record<string, string> = {
  'bludgeoning-weapon': 'Two-handed bludgeoning',
  'slashing-weapon': 'Two-handed slashing',
  helmet: 'Helm',
  chest: 'Chest Armor',
  'chest-armor': 'Chest Armor',
  ring1: 'Ring 1',
  ring2: 'Ring 2',
  mainhand: 'Weapon',
  'main-hand-weapon': 'Weapon',
  offhand: 'Off-hand',
  'off-hand-weapon': 'Off-hand',
  'dual-wield-weapon-1': 'Melee 1',
  'dual-wield-weapon-2': 'Melee 2',
  'ranged-weapon': 'Ranged weapon',
  'two-handed-bludgeoning-weapon': 'Two-handed bludgeoning',
  'two-handed-slashing-weapon': 'Two-handed slashing',
};
const aliasKey = (name: string) =>
  norm(name)
    .replace(/^item-/, '')
    .replace(/-itm$/, '');
const setNames = talismanSets.map((set) => ({
  id: set.id,
  name: norm(set.name),
  aliases: set.aliases.map(aliasKey),
}));
export function normalize(p: Parsed, url: string): Build {
  const cls = classes.find((c) => norm(c) === norm(p.className || ''));
  const b = newBuild(cls || 'Necromancer');
  b.name = Array.from(p.name || 'Imported build')
    .slice(0, 200)
    .join('');
  b.source = url;
  b.variant = p.variant;
  b.season = p.season || 'Season unknown';
  b.warnings = [...p.warnings];
  if (!cls) {
    b.class = '';
    b.warnings.push(
      'Could not confidently determine class. Choose your class before generating.',
    );
  }
  const two = p.rows.some((r) => {
    const u = r.unique
      ? findUnique(r.unique, /charm|seal/i.test(r.slot))
      : undefined;
    const t = itemTypes.find((t) => t.id === (r.type || u?.typeId));
    return norm(r.slot) === 'two-handed-weapon' || (!!t && isTwoHandedType(t));
  });
  b.weaponMode = two ? 'two-handed' : 'one-handed';
  b.equipment = slotsFor(cls || 'Necromancer', b.weaponMode).map((s) => ({
    ...s,
    enabled: false,
  }));
  const slots = new Map(b.equipment.map((s) => [norm(s.slot), s]));
  for (const r of p.rows) {
    const u = r.unique
      ? findUnique(r.unique, /charm|seal/i.test(r.slot))
      : undefined;
    const charm = /charm-?(\d+)/i.exec(r.slot);
    const target = charm
      ? 'Charm ' + charm[1]
      : /seal/i.test(r.slot)
        ? 'Seal'
        : slotAliases[norm(r.slot)] || r.slot;
    let s = slots.get(norm(target));
    if (!s && /weapon|mainhand/.test(norm(r.slot)))
      s = b.equipment.find(
        (s) => s.slot === 'Two-handed weapon' || s.slot === 'Weapon',
      );
    if (!s && u)
      s = b.equipment.find((s) => s.typeIds.includes(u.typeId!) && !s.enabled);
    if (
      !s &&
      /^season-(?:\d+-power-slot-|10-(?:unique-)?chaos-perk(?:-[123])?$)/.test(
        r.slot,
      ) &&
      !r.stats.length
    ) {
      b.warnings.push(
        'Seasonal power outside drop rules · ' +
          r.slot +
          ' · ' +
          (r.itemName || 'Unspecified'),
      );
      continue;
    }
    if (!s) {
      throw Error(
        'Unrecognized equipment slot · ' +
          r.slot +
          ': ' +
          [
            r.itemName || r.unique,
            ...r.stats.map((a) => a.name),
            ...(r.notes || []),
          ]
            .filter(Boolean)
            .join('; '),
      );
    }
    if (s.enabled)
      throw Error(
        'This source contains multiple equipment rows for ' +
          s.slot +
          '. Import a single build variant; equipment was not merged.',
      );
    s.enabled = true;
    s.baseSelected = true;
    s.notes = [...(r.notes || [])];
    const aspectName = s.notes.find((n) => n.startsWith('Aspect: '))?.slice(8);
    if ((aspectName || r.aspectId) && !/Charm|Seal/.test(s.slot)) {
      s.aspectId = findAspect(aspectName || '', b.class, r.aspectId)?.id;
      if (!s.aspectId) {
        const archived =
          r.aspectId !== undefined
            ? legacyAspectById(r.aspectId)
            : !aspects.some(
                (a) => aspectNames.get(a) === aspectKey(aspectName || ''),
              ) && retiredNames.get(aspectKey(aspectName || ''));
        if (archived && archived.legacy) {
          s.notes = s.notes.filter((n) => n !== 'Aspect: ' + aspectName);
          s.notes.push('Legacy: ' + archived.name);
        } else
          s.unresolved.push(
            'Aspect mapping needs review: ' + (aspectName || r.aspectId),
          );
      }
    }
    if (s.slot.startsWith('Charm ')) {
      const name =
        r.itemName ||
        r.unique ||
        r.notes?.find((n) => n.startsWith('Aspect: '))?.slice(8) ||
        '';
      const setName = norm(name);
      const alias = aliasKey(name);
      const set = setNames.find(
        (t) => t.name === setName || t.aliases.includes(alias),
      );
      if (set) {
        s.setId = set.id;
        s.rarity = 64;
      } else if (
        /^magic charm$|^(?:S\d+_)?Talisman_Charm_Magic(?:_|$)/i.test(name)
      )
        s.rarity = 2;
      else if (/^rare charm$|^(?:S\d+_)?Talisman_Charm_Rare(?:_|$)/i.test(name))
        s.rarity = 4;
    }
    if (r.unique && !s.setId) {
      if (u) {
        s.specificIds = u.ids;
        s.typeIds = [u.typeId!];
        s.rarity = u.mythic || r.mythic ? 32 : 16;
      } else {
        s.unresolved.push('Unknown Unique: ' + r.unique);
        s.rarity = 16;
      }
    } else {
      if (r.type) s.typeIds = [r.type];
    }
    if (s.aspectId) {
      const aspect = aspectById(s.aspectId)!;
      const allowed = aspectTypes(aspect.labels, s.typeIds);
      if (allowed.length) s.typeIds = allowed;
      else {
        s.notes = s.notes.filter((n) => n !== 'Aspect: ' + aspectName);
        s.notes.push(aspect.name + ' cannot roll on ' + s.slot + '.');
        s.aspectId = undefined;
      }
    }
    for (const a of r.stats) {
      const native = nativeAffix(a.name);
      // Forced Unique rolls can share a native flag with ordinary tempers.
      const itemRoll =
        native &&
        s.specificIds.length > 0 &&
        !affixFitsItem(native.id, []) &&
        affixFitsItem(native.id, s.specificIds);
      if (
        a.kind ||
        (!itemRoll && native?.secondary) ||
        native?.power ||
        (!itemRoll && native?.tempered) ||
        native?.attributes.some(([attribute]) =>
          String(attribute).startsWith('Weapon_Damage_'),
        )
      ) {
        s.notes.push(
          (a.kind ||
            native?.secondary ||
            (native?.power
              ? 'Item power'
              : native?.tempered
                ? 'Tempering'
                : 'Intrinsic weapon stat')) +
            ': ' +
            (native?.internal || a.name),
        );
        continue;
      }
      // Provider gearStats can include intrinsic weapon properties, which have no affix SNO.
      if (
        [
          'weapon-damage-min',
          'weapon-damage-max',
          'attacks-per-second',
          'damage-per-second',
        ].includes(norm(a.name))
      ) {
        s.notes.push(
          'Intrinsic weapon stat: ' + a.name + ' (not an affix requirement)',
        );
        continue;
      }
      const m = findAffix(a.name, s.slot, cls, s.rarity, s.typeIds);
      if (m && affixFitsItem(m.id, s.specificIds)) {
        const greater =
          a.greater ||
          !!(affixVariants as Record<string, number>)[
            String(native?.id ?? a.name)
          ];
        if (
          s.affixes.length >= (p.candidatePool ? 15 : 4) &&
          !s.affixes.some((x) => x.id === m.id)
        ) {
          s.unresolved.push(
            (p.candidatePool
              ? 'Exceeds the 15-stat filter limit: '
              : 'Source lists more than four base affixes — review: ') +
              m.name +
              (greater ? ' (Greater Affix)' : ''),
          );
          continue;
        }
        const existing = s.affixes.find((x) => x.id === m.id);
        if (existing) existing.greater ||= greater;
        else
          s.affixes.push({
            id: m.id,
            greater,
            ...(a.equivalent ? { equivalent: true } : {}),
          });
      } else s.unresolved.push(a.name);
    }
    if (p.candidatePool && s.affixes.length > rollLimit(s))
      s.alternatives = true;
    s.minimum = Math.min(3, s.affixes.length, rollLimit(s));
    if (!r.stats.length && !r.unique)
      b.warnings.push(
        s.slot + ': Missing from source — no desired affixes supplied.',
      );
  }
  if (!p.rows.length && !p.emptyProfile)
    throw Error(
      'No equipment could be extracted. The build may be private, deleted, or the provider page has changed.',
    );
  return preset(b, 'Best-in-Slot');
}
export interface Adapter {
  parse(payload: unknown, url: string, variant?: string): Parsed;
}
export function isRecord(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value);
}
export { provider } from './provider';
