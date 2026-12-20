import { type Adapter, jsonSlice } from './shared';
import nativeItems from '../data/native-items.json';
import nativeAffixes from '../data/native-affixes.json';
import aspects from '../data/aspects.json';
import { norm, itemTypes, uniqueRecords, isTwoHandedType } from '../data/index';

function plannerPayload(payload: any): any {
  if (typeof payload !== 'string') return payload;
  // Saved pages can embed a planner object in JSON or an assignment.
  const candidates: any[] = [];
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
  const found: any[] = [];
  function walk(o: any) {
    if (!o || typeof o !== 'object') return;
    if (o.profiles && o.items) {
      found.push({ data: o });
      return;
    }
    if (
      o.data &&
      typeof o.data === 'object' &&
      o.data.profiles &&
      o.data.items
    ) {
      found.push(o);
      for (const [key, value] of Object.entries(o))
        if (key !== 'data') walk(value);
      return;
    }
    if (typeof o.data === 'string')
      try {
        const data = JSON.parse(o.data);
        if (data.profiles && data.items) {
          found.push({ ...o, data });
          for (const [key, value] of Object.entries(o))
            if (key !== 'data') walk(value);
          return;
        }
      } catch {}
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
    const data =
      typeof payload.data === 'string'
        ? JSON.parse(payload.data)
        : payload.data;
    const profiles = data?.profiles;
    if (!Array.isArray(profiles) || !profiles.length)
      throw Error('No Maxroll planner profiles were found.');
    const index =
      requested !== undefined
        ? /^(0|[1-9]\d*)$/.test(requested)
          ? Number(requested)
          : profiles.findIndex((p: any) => p.name === requested)
        : (data.activeProfile ?? 0);
    const profile = profiles[index];
    if (!profile)
      throw Error('The requested Maxroll variant could not be found.');
    const className =
      payload.class ||
      [
        'Sorcerer',
        'Druid',
        'Barbarian',
        'Rogue',
        'Necromancer',
        'Spiritborn',
        'Paladin',
        'Warlock',
      ][profile.class];
    let ring = 0,
      weapon = 0,
      charm = 0;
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
      const prefix = it.id
        .replace(/^(?:S\d+_|BSK_|x\d+_)+/gi, '')
        .split('_')[0];
      const weaponBase = prefix.replace(/^[12]H/, '');
      const weaponName =
        /^2H/.test(prefix) &&
        itemTypes.some((t) => t.name === 'Two-Handed ' + weaponBase)
          ? 'Two-Handed ' + weaponBase
          : weaponBase;
      const type =
        itemTypes.find((t) => t.id === native?.typeId) ||
        itemTypes.find(
          (t) =>
            norm(t.internal) === norm(prefix) ||
            norm(t.name) === norm(prefix) ||
            norm(t.name) === norm(weaponName),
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
      if (/Talisman_Seal/i.test(it.id)) slot = 'Seal';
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
      for (const a of it.aspects || []) {
        const aspect = aspects.find((x) => x.id === Number(a.nid));
        notes.push(
          aspect
            ? 'Aspect: ' + aspect.name
            : 'Unmapped aspect ID: ' + String(a.nid),
        );
      }
      for (const socket of it.sockets || []) notes.push('Socket: ' + socket);
      for (const key of ['tempered', 'implicits', 'transfigured'])
        for (const a of it[key] || [])
          notes.push(
            key +
              ': ' +
              ((nativeAffixes as Record<string, { internal: string }>)[
                String(a.nid)
              ]?.internal || a.nid),
          );
      return {
        slot,
        type: type?.id,
        itemName: it.id,
        aspectId: (it.aspects || [])
          .map((a: any) => Number(a.nid))
          .find((id: number) => aspects.some((a) => a.id === id)),
        unique:
          unique?.internalName || (/unique/i.test(it.id) ? it.id : undefined),
        mythic: it.mythic === true || it.rarity === 'Mythic',
        notes,
        stats: (it.explicits || []).map((a: any) => ({
          name: String(a.nid ?? a.id ?? a.name ?? 'Unrecognized source affix'),
          greater: a.greater === true,
        })),
      };
    });
    return {
      name: payload.name || 'Maxroll build',
      className,
      activeVariantId: String(index),
      variant: profile.name || 'Profile ' + index,
      variants: profiles.map((p: any, i: number) => ({
        id: String(i),
        name: p.name || 'Profile ' + i,
      })),
      rows,
      warnings: [],
    };
  },
};
