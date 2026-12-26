import { mobalyticsStat } from './mobalytics-mapping';
import seasonalUniques from '../data/seasonal-uniques.json';
import { isRecord, jsonSlice, type ImportedRow, type Adapter } from './shared';

type Stat = {
  id?: string | number;
  title?: string;
  slug?: string;
  name?: string;
  type?: string;
  isGreater?: boolean;
  isGreaterAffix?: boolean;
};
const noteFields = [
  ['implicitStats', 'Intrinsic stat', 'Unresolved source property'],
  ['socketStats', 'Socket', 'Unresolved source property'],
  ['temperingStats', 'Tempering', 'Unresolved target'],
  ['transfiguredStats', 'Transfiguration', 'Unresolved source property'],
  ['kulleanTransfiguredStats', 'Transfiguration', 'Unresolved source property'],
  ['masterworkingStats', 'Masterworking', 'Unresolved target'],
] as const;
type NoteField = (typeof noteFields)[number][0];
type Entity = {
  title?: string;
  slug?: string;
  type?: string;
  entity?: { mythic?: boolean; rarity?: string };
  modifiers?: { isMythic?: boolean } & Partial<
    Record<NoteField | 'gearStats' | 'charmStats' | 'sealStats', Stat[]>
  >;
};
type Slot = { gameSlotSlug: string; gameEntity?: Entity | null };
type Variant = {
  id: string | number;
  name?: string;
  genericBuilder: { slots: Slot[] };
  talismansPriorityList?: {
    type?: string;
    slug?: string;
    modifiers?: Stat[];
  }[];
};
const runewords = new Set(
  seasonalUniques
    .filter((u) => u.sourceKind === 'runeword')
    .map((u) => u.displayName),
);
function readRow(
  { gameEntity: item, gameSlotSlug: slot }: Slot & { gameEntity: Entity },
  variant: Variant,
  cls: string | undefined,
): ImportedRow {
  const modifiers = item.modifiers || {};
  const kind = /charm/i.test(slot)
    ? 'charm'
    : /seal/i.test(slot)
      ? 'seal'
      : 'gear';
  const primary = (modifiers[`${kind}Stats`] || []).filter(Boolean);
  const fallback =
    kind === 'gear'
      ? []
      : (variant.talismansPriorityList || [])
          .filter((p) =>
            p.type ? p.type === slot : !!item.slug && p.slug === item.slug,
          )
          .flatMap((p) => p.modifiers || [])
          .filter((a) => a?.type === kind);
  const itemName = item.title || item.slug;
  const notes = [
    ...(item.type === 'aspects' ? ['Aspect: ' + itemName] : []),
    ...noteFields.flatMap(([key, label, fallbackLabel]) =>
      (modifiers[key] || [])
        .filter(Boolean)
        .map(
          (a) => label + ': ' + (a.title || a.id || a.slug || fallbackLabel),
        ),
    ),
  ];
  const stats = new Map<string, ImportedRow['stats'][number]>();
  for (const a of [...primary, ...fallback]) {
    const slug = String(
      a.id || a.slug || a.title || a.name || 'Unrecognized source affix',
    );
    const weaponRoll =
      (slot === 'weapon' || slot === 'offhand') && slug === 'weapon-damage-min';
    const mapped = mobalyticsStat(
      weaponRoll ? 'weapon-damage' : slug,
      kind,
      cls,
      item.slug,
    );
    const existing = stats.get(slug);
    const greater =
      a.isGreater === true ||
      a.isGreaterAffix === true ||
      existing?.greater === true;
    if (
      !existing &&
      slug.includes('-sealaffix-set-warlock-') &&
      mapped.name === '2590218'
    ) {
      notes.push(
        'The planner uses a Warlock label for Fire Damage. The Sorcerer seal uses the same Fire multiplier.',
      );
    }
    stats.set(slug, { ...mapped, greater });
  }
  const mythic =
    modifiers.isMythic === true ||
    item.entity?.mythic === true ||
    item.entity?.rarity === 'Mythic';
  return {
    slot,
    itemName,
    mythic,
    unique:
      item.type === 'uniqueItems' ||
      item.entity?.rarity === 'Unique' ||
      item.entity?.rarity === 'Mythic'
        ? itemName
        : undefined,
    notes,
    stats: [...stats.values()],
  };
}
function hasEquipment(value: unknown): value is Variant {
  return (
    isRecord(value) &&
    isRecord(value.genericBuilder) &&
    Array.isArray(value.genericBuilder.slots)
  );
}
export const mobalytics: Adapter = {
  parse(payload, url, variant) {
    let state = payload;
    if (typeof payload === 'string') {
      const m = /__PRELOADED_STATE__\s*=/.exec(payload);
      if (!m)
        throw Error(
          'Mobalytics did not include build data. Save the loaded planner page and import its HTML.',
        );
      state = JSON.parse(
        jsonSlice(payload, payload.indexOf('{', m.index + m[0].length)),
      );
    }
    const found: { name: string; variants: Variant[]; count: number }[] = [];
    const variantNames = new Map<string, string>();
    function walk(o: unknown) {
      if (Array.isArray(o)) return o.forEach(walk);
      if (!isRecord(o)) return;
      for (const v of Array.isArray(o.childrenVariants)
        ? o.childrenVariants
        : [])
        if (
          isRecord(v) &&
          (typeof v.id === 'string' || typeof v.id === 'number') &&
          typeof v.title === 'string' &&
          v.title.trim()
        )
          variantNames.set(String(v.id), v.title.trim());
      if (isRecord(o.buildVariants) && Array.isArray(o.buildVariants.values)) {
        const variants = o.buildVariants.values.filter(hasEquipment);
        if (variants.length)
          found.push({
            name: typeof o.name === 'string' ? o.name : '',
            variants,
            count: o.buildVariants.values.length,
          });
      }
      for (const v of Object.values(o)) walk(v);
    }
    walk(state);
    if (!found.length)
      throw Error('No Mobalytics equipment variants were found.');
    const root = found.sort((a, b) => b.count - a.count)[0];
    const { variants } = root;
    const u = new URL(url);
    let requested = variant;
    if (!variant)
      for (const [k, v] of u.searchParams)
        if (k.startsWith('ws-') && v.includes('activeVariantId'))
          requested = v.split(',').at(-1);
    const chosen = requested
      ? variants.find((v) => String(v.id) === requested)
      : variants[0];
    if (!chosen)
      throw Error(
        'The selected build variant is no longer available. Choose a listed variant.',
      );
    const html =
      typeof payload === 'string' ? payload : JSON.stringify(payload);
    const cl =
      /diablo-4\/(barbarian|druid|necromancer|rogue|sorcerer|spiritborn|paladin|warlock)-builds/i.exec(
        html,
      )?.[1];
    const warnings = [];
    if (variants.length > 1 && !requested)
      warnings.push(
        'Multiple variants found. Review the selected variant before continuing.',
      );
    if (u.hash.includes('-equipment-'))
      warnings.push(
        'The URL fragment points to an equipment section, not a variant. The page’s available build variant is shown.',
      );
    const rows = chosen.genericBuilder.slots
      .filter((s): s is Slot & { gameEntity: Entity } => !!s.gameEntity)
      .map((s) => readRow(s, chosen, cl));
    const extended = rows.filter((r) => r.stats.length > 4);
    const candidatePool =
      extended.length > 0 &&
      extended.every(
        (r) =>
          r.unique && runewords.has(r.unique.replace(/\s*\([^()]+\)$/, '')),
      );
    if (candidatePool) {
      warnings.push(
        'More than four stats listed for ' +
          extended.map((r) => r.unique).join(', ') +
          '. The filter uses them as alternatives. Check which rolls are possible in your game version.',
      );
    }
    if (
      chosen.genericBuilder.slots.some((s) => /charm|seal/.test(s.gameSlotSlug))
    )
      warnings.push(
        'Talisman affixes are imported where mapped. Review charm and seal set identities against your planner.',
      );
    return {
      candidatePool,
      name: root.name,
      className: cl,
      season: (() => {
        const match = /Season\s+(\d+)\b/i.exec(html);
        return match ? 'Season ' + match[1] : undefined;
      })(),
      activeVariantId: String(chosen.id),
      variant:
        chosen.name ||
        variantNames.get(String(chosen.id)) ||
        'Variant ' + chosen.id,
      rows,
      warnings,
      variants: variants.map((v) => ({
        id: String(v.id),
        name: v.name || variantNames.get(String(v.id)) || 'Variant ' + v.id,
      })),
    };
  },
};
