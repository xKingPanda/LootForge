import { mobaSeasonSeals } from '../data/moba-season';
import verifiedPowers from '../data/verified-item-powers.json';
import { type Adapter, isRecord, jsonSlice } from './shared';
import nativeItems from '../data/native-items.json';
import nativeAffixes from '../data/native-affixes.json';
import { aspectById, legacyAspectById } from '../data/aspect-catalog';
import sealBonuses from '../data/seal-bonuses.json';
import { charmVariants } from '../data/current-season.json';
import {
  norm,
  itemTypes,
  uniqueRecords,
  isTwoHandedType,
  talismanSets,
} from '../data/index';

const typeKeys = itemTypes.map((t) => ({
  internal: norm(t.internal),
  name: norm(t.name),
}));
const setCharmNames = new Set(
  talismanSets.flatMap((set) =>
    set.aliases.map((alias) => alias.replace(/^Item_/, '')),
  ),
);
const regularCharmAffixes = new Map(
  charmVariants.map((pair) => [pair.magic, pair.regular]),
);
const magicCharmAffixes = new Map(
  charmVariants.map((pair) => [pair.regular, pair.magic]),
);

type Modifier = {
  nid?: number | string;
  id?: number | string;
  name?: string;
  greater?: boolean;
};
type PlannerItem = {
  id: string;
  mythic?: boolean;
  rarity?: string;
  sockets?: (string | null)[];
  aspects?: Modifier[];
  explicits?: Modifier[];
  tempered?: Modifier[];
  implicits?: Modifier[];
  transfigured?: Modifier[];
  horadric?: Modifier;
};
type PlannerData = {
  profiles: {
    name?: string;
    class: number;
    items?: Record<string, string | number>;
  }[];
  items?: Record<string, PlannerItem>;
  activeProfile?: number;
  season?: number | string;
};

function isPlanner(value: unknown): value is PlannerData {
  return (
    isRecord(value) &&
    Array.isArray(value.profiles) &&
    value.profiles.every(isRecord)
  );
}

function plannerPayload(payload: unknown): Record<string, unknown> {
  if (typeof payload !== 'string') return isRecord(payload) ? payload : {};
  // Saved pages can embed a planner object in JSON or an assignment.
  const candidates: unknown[] = [];
  for (const match of payload.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/gi)) {
    const text = match[1].trim();
    try {
      candidates.push(JSON.parse(text));
    } catch {
      const start = text.indexOf('{');
      if (start >= 0)
        try {
          candidates.push(JSON.parse(jsonSlice(text, start)));
        } catch {}
    }
  }
  const found: Record<string, unknown>[] = [];
  function walk(o: unknown) {
    if (Array.isArray(o)) return o.forEach(walk);
    if (!isRecord(o)) return;
    if (o.profiles && o.items) {
      found.push({ data: o });
      return;
    }
    let data: unknown = o.data;
    if (typeof data === 'string') {
      try {
        data = JSON.parse(data);
      } catch {}
    }
    if (isPlanner(data) && data.items) {
      found.push({ ...o, data });
      for (const [key, value] of Object.entries(o))
        if (key !== 'data') walk(value);
      return;
    }
    for (const v of Object.values(o)) walk(v);
  }
  candidates.forEach(walk);
  if (found.length === 1) return found[0];
  throw Error(
    found.length > 1
      ? 'This saved guide contains multiple planners. Save the specific planner page you want to import.'
      : 'This HTML does not contain Maxroll planner equipment. Open its embedded planner and import the planner URL or save that loaded page.',
  );
}
export const maxroll: Adapter = {
  parse(input, url, requested) {
    const payload = plannerPayload(input);
    const data: unknown =
      typeof payload.data === 'string'
        ? JSON.parse(payload.data)
        : payload.data;
    if (!isPlanner(data) || !data.profiles.length)
      throw Error('No Maxroll planner profiles were found.');
    const { profiles } = data;
    const linkedProfile =
      /\/d4\/planner\/[a-z0-9]+\/?(?:\?[^#]*)?#(\d+)$/i.exec(url)?.[1];
    const index =
      requested !== undefined
        ? /^(0|[1-9]\d*)$/.test(requested)
          ? Number(requested)
          : profiles.findIndex((p) => p.name === requested)
        : linkedProfile
          ? Number(linkedProfile) - 1
          : (data.activeProfile ?? 0);
    const profile = profiles[index];
    if (!profile)
      throw Error('The requested Maxroll variant could not be found.');
    const className =
      [
        'Sorcerer',
        'Druid',
        'Barbarian',
        'Rogue',
        'Necromancer',
        'Spiritborn',
        'Paladin',
        'Warlock',
      ][profile.class] ||
      (typeof payload.class === 'string' ? payload.class : '');
    let ring = 0,
      weapon = 0,
      charm = 0;
    const warnings = new Set<string>();
    const rows = Object.entries(profile.items || {}).map(([position, id]) => {
      const it = data.items?.[String(id)];
      if (!it)
        return {
          slot: 'Missing planner item ' + position,
          stats: [{ name: String(id), greater: false }],
        };
      const unique = uniqueRecords.find((u) => u.internalName === it.id);
      const native = unique
        ? (nativeItems as Record<string, { typeId: number }>)[
            String(parseInt(unique.snoId))
          ]
        : undefined;
      if (typeof it.id !== 'string')
        throw Error('Invalid Maxroll item at ' + position);
      const prefix = it.id
        .replace(/^(?:S\d+_|BSK_|x\d+_)+/gi, '')
        .split('_')[0];
      const weaponBase = prefix.replace(/^[12]H/, '');
      const weaponName =
        prefix.startsWith('2H') &&
        itemTypes.some((t) => t.name === 'Two-Handed ' + weaponBase)
          ? 'Two-Handed ' + weaponBase
          : weaponBase;
      const prefixKey = norm(prefix);
      const weaponKey = norm(weaponName);
      const type =
        itemTypes.find((t) => t.id === native?.typeId) ||
        itemTypes.find(
          (_, i) =>
            typeKeys[i].internal === prefixKey ||
            typeKeys[i].name === prefixKey ||
            typeKeys[i].name === weaponKey,
        ) ||
        itemTypes.find(
          (t) =>
            t.name ===
            (
              {
                '2HMace': 'Two-Handed Mace',
                '2HStaff': 'Staff',
                '1HSword': 'Sword',
                '1HTotem': 'Totem',
                '2HPolearm': 'Polearm',
              } as Record<string, string>
            )[prefix],
        );
      let slot = type?.name || prefix;
      if (
        /Talisman_Seal/i.test(it.id) ||
        mobaSeasonSeals.some((x) => x.internal === it.id)
      )
        slot = 'Seal';
      else if (type?.name === 'Charm' || /Talisman_Charm/i.test(it.id))
        slot = 'Charm ' + ++charm;
      else if (slot === 'Ring') slot = 'Ring ' + ++ring;
      else if (/Focus|Totem|Shield/.test(slot)) slot = 'Off-hand';
      else if (className === 'Barbarian' && type && isTwoHandedType(type))
        slot =
          type.name === 'Two-Handed Mace'
            ? 'Two-handed bludgeoning'
            : 'Two-handed slashing';
      else if (type?.category === 'Weapons')
        slot = /Focus|Totem|Shield/.test(slot)
          ? 'Off-hand'
          : /Bow|Crossbow/.test(slot)
            ? 'Ranged weapon'
            : /Barbarian|Rogue/.test(className)
              ? 'Melee ' + ++weapon
              : 'Weapon';
      const notes: string[] = [];
      if (it.horadric) {
        const id = it.horadric.nid ?? it.horadric.id;
        const name = sealBonuses.find((bonus) => bonus.id === Number(id))?.name;
        notes.push(
          'Horadric property: ' +
            (name ? name + ' ' : '') +
            (id ?? it.horadric.name ?? 'Unknown'),
        );
        warnings.add(
          'The filter skips Horadric properties. See item notes for those targets.',
        );
      }
      // The quest Seal stores its fixed properties in the planner's aspect list.
      // See arForcedAffixes in DiabloTools/d4data 889e094f, Item/Talisman_Seal_QST_Skovos_Atanos_Mephisto.itm.json.
      for (const a of it.aspects || []) {
        const id = Number(a.nid ?? a.id);
        const fixed =
          it.id === 'Talisman_Seal_QST_Skovos_Atanos_Mephisto' &&
          (id === 2620512 || id === 2620503) &&
          sealBonuses.find((bonus) => bonus.id === id);
        if (fixed) {
          notes.push('Fixed seal bonus: ' + fixed.keys[0]);
          continue;
        }
        const aspect = aspectById(id);
        const retired = legacyAspectById(id);
        notes.push(
          aspect
            ? 'Aspect: ' + aspect.name
            : retired?.legacy
              ? 'Legacy: ' + retired.name
              : 'Unmapped aspect ID: ' + String(a.nid),
        );
      }
      for (const socket of it.sockets || []) notes.push('Socket: ' + socket);
      for (const key of ['tempered', 'implicits', 'transfigured'] as const)
        for (const a of it[key] || [])
          notes.push(
            key +
              ': ' +
              ((nativeAffixes as Record<string, { internal: string }>)[
                String(a.nid)
              ]?.internal || a.nid),
          );
      const charmAffixes =
        it.id === 'Talisman_Charm_Magic'
          ? magicCharmAffixes
          : it.id === 'Talisman_Charm_Rare' || setCharmNames.has(it.id)
            ? regularCharmAffixes
            : undefined;
      const stats = (it.explicits || []).map((a) => {
        const raw = a.nid ?? a.id ?? a.name ?? 'Unrecognized source affix';
        const match = charmAffixes?.get(Number(raw));
        if (match) {
          notes.push(
            'Maxroll listed affix ' +
              raw +
              '. Matching ' +
              match +
              ' for this charm rarity.',
          );
          warnings.add(
            'Some stats use different IDs on Magic Charms. The filter matches each charm’s rarity. Item notes show both IDs.',
          );
        }
        const power = (verifiedPowers as Record<string, string[]>)[
          String(raw)
        ]?.includes(it.id);
        return {
          name: String(match ?? raw),
          greater: a.greater === true,
          kind: power ? 'Item power' : undefined,
        };
      });
      return {
        slot,
        type: type?.id,
        itemName: it.id,
        aspectId: (it.aspects || [])
          .map((a) => Number(a.nid))
          .find((id: number) => !!aspectById(id)),
        unique:
          unique?.internalName || (/unique/i.test(it.id) ? it.id : undefined),
        mythic: it.mythic === true || it.rarity === 'Mythic',
        notes,
        stats,
      };
    });
    const season = payload.season ?? data.season;
    return {
      emptyProfile:
        !!className &&
        !!profile.items &&
        isRecord(profile.items) &&
        !rows.length &&
        profiles.some((p) => p.items && Object.keys(p.items).length > 0),
      candidatePool: true,
      name:
        (typeof payload.name === 'string' && payload.name) || 'Maxroll build',
      season:
        (typeof season === 'string' || typeof season === 'number') &&
        /^[1-9]\d{0,2}$/.test(String(season))
          ? 'Season ' + season
          : undefined,
      className,
      activeVariantId: String(index),
      variant: profile.name || 'Profile ' + index,
      variants: profiles.map((p, i) => ({
        id: String(i),
        name: p.name || 'Profile ' + i,
      })),
      rows,
      warnings: Array.from(warnings),
    };
  },
};
