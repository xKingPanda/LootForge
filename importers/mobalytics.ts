import { talismanSets, norm } from '../data/index';
import season from '../data/current-season.json';
import { guideSlug, publicGuideState } from './mobalytics-guide';
export { publicGuideState } from './mobalytics-guide';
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
const torchSets = new Map(
  talismanSets
    .filter((set) =>
      Object.values(season.nativeAffixes).some(
        (a) =>
          'secondary' in a &&
          a.secondary === 'Set contribution' &&
          a.internal.startsWith('HellfireTorch_') &&
          a.attributes.some(
            ([key, id]) => key === 'Set_Item_Count' && id === set.id,
          ),
      ),
    )
    .flatMap((s) =>
      [s.name, s.name.replace(/['’]/g, '')].map(
        (name) => ['1-set-count-to-' + norm(name), s.name] as const,
      ),
    ),
);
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
  // Affix 1227283 still has a name, but no class can roll it.
  const legacyAspect = item.slug === 'aspect-of-shared-misery';
  const notes = [
    ...(item.type === 'aspects'
      ? [
          legacyAspect
            ? 'Legacy: Aspect of Shared Misery'
            : 'Aspect: ' + itemName,
        ]
      : []),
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
    // Passive ranks became legacy in 3.0. The old SNO now grants All Stats.
    if (
      cls === 'spiritborn' &&
      slot === 'amulet' &&
      slug === 'ranks-oppressive'
    ) {
      stats.set(slug, {
        name: 'Ranks to Oppressive',
        kind: 'Legacy',
        greater: false,
      });
      continue;
    }
    const torchSet =
      kind === 'charm' &&
      item.slug === 'hellfire-torch' &&
      item.title === 'Hellfire Torch' &&
      item.entity?.rarity === 'Mythic' &&
      !a.isGreater &&
      !a.isGreaterAffix &&
      torchSets.get(slug);
    if (torchSet) {
      const note =
        'Set contribution: +1 to ' +
        torchSet +
        '. Check this bonus on the item.';
      if (!notes.includes(note)) notes.push(note);
      continue;
    }
    const weaponRoll =
      (slot === 'weapon' || slot === 'offhand') && slug === 'weapon-damage-min';
    const spiritbornAttackSpeed =
      cls === 'spiritborn' &&
      slot === 'weapon' &&
      slug === 'attack-speed-2h-only';
    const mapped = mobalyticsStat(
      weaponRoll
        ? 'weapon-damage'
        : spiritbornAttackSpeed
          ? 'attack-speed'
          : slug,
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
function requestedVariant(
  url: URL,
  sections: Map<string, Set<string>>,
  count: number,
  warnings: string[],
) {
  const ids = new Set<string>();
  for (const [key, value] of url.searchParams) {
    if (key === 'activeVariantId') ids.add(value);
    if (!key.startsWith('ws-')) continue;
    const fields = value.split(',');
    fields.forEach((field, i) => {
      if (field === 'activeVariantId') ids.add(fields[i + 1] || '');
    });
  }
  const section = /^#(.+)-equipment-\d+$/.exec(url.hash)?.[1];
  if (section) {
    const owners = sections.get(section);
    if (owners?.size === 1) owners.forEach((id) => ids.add(id));
    else if (count > 1 && !ids.size)
      throw Error(
        'The equipment link does not identify one variant. Use a variant link or remove its section.',
      );
    else
      warnings.push('This link points to an equipment section, not a variant.');
  }
  if (ids.size > 1 || ids.has(''))
    throw Error('Conflicting or incomplete Mobalytics variant selection.');
  return [...ids][0];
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
    const u = new URL(url);
    if (isRecord(state) && 'diablo4State' in state) {
      state = publicGuideState(state, url);
    }
    if (!isRecord(state)) throw Error('No Mobalytics guide was found.');
    if ('guideSlug' in state && state.guideSlug !== guideSlug(url))
      throw Error('This Mobalytics guide does not match the link.');
    const roots = Array.isArray(state.roots) ? state.roots : [state];
    if (roots.length !== 1 || !isRecord(roots[0]))
      throw Error('Expected a single Mobalytics guide.');
    const root = roots[0];
    if (
      !isRecord(root.buildVariants) ||
      !Array.isArray(root.buildVariants.values)
    )
      throw Error('No Mobalytics equipment variants were found.');
    const variants = root.buildVariants.values.filter(hasEquipment);
    if (
      !variants.length ||
      variants.length !== root.buildVariants.values.length ||
      variants.some(
        (v) =>
          !['string', 'number'].includes(typeof v.id) || !String(v.id).trim(),
      ) ||
      new Set(variants.map((v) => String(v.id))).size !== variants.length
    )
      throw Error('Invalid or duplicate Mobalytics variant.');
    const variantNames = new Map<string, string>();
    const sections = new Map<string, Set<string>>();
    for (const v of Array.isArray(state.childrenVariants)
      ? state.childrenVariants
      : []) {
      if (!isRecord(v)) continue;
      const id = String(v.id);
      if (!variants.some((candidate) => String(candidate.id) === id))
        throw Error('The guide references an unavailable Mobalytics variant.');
      if (typeof v.title === 'string' && v.title.trim()) {
        const title = v.title.trim();
        if (variantNames.has(id) && variantNames.get(id) !== title)
          throw Error('Conflicting Mobalytics variant names.');
        variantNames.set(id, title);
      }
      for (const key of Array.isArray(v.childrenIds) ? v.childrenIds : []) {
        if (typeof key !== 'string') continue;
        const owners = sections.get(key) || new Set<string>();
        sections.set(key, owners.add(id));
      }
    }
    const warnings: string[] = [];
    const requested =
      variant ?? requestedVariant(u, sections, variants.length, warnings);
    const chosen =
      requested === undefined
        ? variants[0]
        : variants.find((v) => String(v.id) === requested);
    if (!chosen)
      throw Error(
        'The selected build variant is no longer available. Choose a listed variant.',
      );
    const metadata =
      [state.classLink, state.classPath].find((x) => typeof x === 'string') ||
      (typeof payload === 'string' && !('guideSlug' in state)
        ? payload.split('__PRELOADED_STATE__')[0]
        : '');
    const classes = new Set(
      [
        ...metadata.matchAll(
          /diablo-4\/(barbarian|druid|necromancer|rogue|sorcerer|spiritborn|paladin|warlock)-builds/gi,
        ),
      ].map((m) => m[1].toLowerCase()),
    );
    if (classes.size > 1) throw Error('Ambiguous Mobalytics class.');
    const cl = [...classes][0];
    const season = /Season\s+(\d+)\b/i.exec(
      typeof state.season === 'string' ? state.season : '',
    )?.[1];
    if (variants.length > 1 && !requested)
      warnings.push(
        'Multiple variants found. Review the selected variant before continuing.',
      );
    const rows = chosen.genericBuilder.slots
      .filter((s): s is Slot & { gameEntity: Entity } => !!s.gameEntity)
      .filter(({ gameSlotSlug, gameEntity }) => {
        if (
          !['divineGifts', 'elixirsAndIncenses'].includes(gameEntity.type || '')
        )
          return true;
        warnings.push(
          'Seasonal power outside drop rules · ' +
            gameSlotSlug +
            ' · ' +
            (gameEntity.title || gameEntity.slug || 'Unspecified'),
        );
        return false;
      })
      .map((s) => readRow(s, chosen, cl));
    for (const row of rows)
      for (const note of row.notes || [])
        if (note.startsWith('Set contribution:'))
          warnings.push(
            'Hellfire Torch · ' +
              note +
              ' Only the item identity is filterable.',
          );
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
      name:
        typeof root.name === 'string'
          ? root.name.replace(/ Build Guide$/i, '')
          : '',
      className: cl,
      season: season ? 'Season ' + season : undefined,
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
