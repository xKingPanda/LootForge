import { type Adapter, findUnique } from './shared';
import { infinityGear, isInfinityGear } from './infinity-gear';
import { infinityAspects } from './infinity-aspects';
import { itemTypes, isTwoHandedType } from '../data/index';

function weapon(id: string) {
  const base =
    /(?:^|-)((?:1h|2h)?(?:wand|staff|mace|flail|sword|axe|bow|crossbow|scythe|dagger|shield|totem|focus|polearm|glaive|quarterstaff))-/i.exec(
      id,
    )?.[1];
  if (!base) return;
  const name = base
    .replace(/^1h/, '')
    .replace(/^2h(?=mace|sword|axe|scythe)/, 'twohanded')
    .replace(/^2h/, '');
  return itemTypes.find(
    (t) => t.name.toLowerCase().replace(/[- ]/g, '') === name,
  );
}
function slotName(slot: string, cls: string) {
  if (cls === 'barbarian') {
    if (slot === 'weapon') return 'Two-handed bludgeoning';
    if (slot === 'twoHander') return 'Two-handed slashing';
  }
  if (cls === 'barbarian' || cls === 'rogue') {
    if (slot === 'mainhand') return 'Melee 1';
    if (slot === 'offhandWeapon') return 'Melee 2';
    if (cls === 'rogue' && slot === 'weapon') return 'Ranged weapon';
  }
  return slot;
}
export const infinitybuilds: Adapter = {
  parse(html, url, requested) {
    const data =
      typeof html === 'string'
        ? infinityGear(new DOMParser().parseFromString(html, 'text/html'))
        : html;
    if (!isInfinityGear(data)) throw Error('Invalid InfinityBuilds gear.');
    const { variants, name, className } = data;
    const linked = new URL(url).searchParams.get('v');
    const v = requested
      ? variants.find((v) => v.id === requested || v.name === requested)
      : linked
        ? variants.find((v) => v.id === linked || v.id === 'v-' + linked)
        : variants[0];
    if (!v) throw Error('The requested variant could not be found.');
    const gear = v.gear || [];
    const main = gear.find((g) => g.slot === 'weapon');
    return {
      name,
      className,
      season: data.season ? 'Season ' + data.season : undefined,
      activeVariantId: v.id,
      variant: v.name || v.id,
      variants: variants.map((x) => ({ id: x.id, name: x.name || x.id })),
      rows: gear.flatMap((g) => {
        const id = g.itemId || '';
        const type = weapon(id);
        // Infinity mirrors the same two-handed weapon into both hands.
        if (
          g.slot === 'offhand' &&
          main &&
          type &&
          isTwoHandedType(type) &&
          main.itemId === id &&
          main.kind === g.kind &&
          main.aspectId === g.aspectId &&
          JSON.stringify(main.affixes) === JSON.stringify(g.affixes)
        )
          return [];
        const itemName = id.replace('mythicunique', 'mythic-unique');
        const unique = ['unique', 'mythic'].includes(g.kind);
        const aspectId = g.aspectId ? infinityAspects[g.aspectId] : undefined;
        return [
          {
            slot: slotName(g.slot, className || ''),
            itemName,
            type: type?.id,
            aspectId,
            notes:
              g.aspectId && !aspectId
                ? ['Aspect: ' + (g.itemName || g.aspectId)]
                : [],
            mythic: g.kind === 'mythic',
            unique: unique
              ? !findUnique(itemName, /charm|seal/i.test(g.slot)) &&
                g.itemName &&
                findUnique(g.itemName)
                ? g.itemName
                : itemName
              : undefined,
            stats: (g.affixes || []).map((a) => ({
              name:
                a.affixId?.replace(/^affix-/, '').replaceAll('-', '_') ||
                'Unrecognized source affix',
              greater: !!a.greater,
              kind: a.transfigured
                ? 'Transfiguration'
                : a.tempered
                  ? 'Tempering'
                  : undefined,
            })),
          },
        ];
      }),
      warnings: [],
    };
  },
};
