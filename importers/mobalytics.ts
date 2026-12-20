import { jsonSlice, type Adapter } from './shared';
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
    const found: any[] = [];
    const variantNames = new Map<string, string>();
    function walk(o: any) {
      if (!o || typeof o !== 'object') return;
      for (const v of o.childrenVariants || [])
        if (
          v?.id !== undefined &&
          typeof v.title === 'string' &&
          v.title.trim()
        )
          variantNames.set(String(v.id), v.title.trim());
      if (o.buildVariants?.values?.some((v: any) => v.genericBuilder?.slots))
        found.push(o);
      for (const v of Object.values(o)) walk(v);
    }
    walk(state);
    if (!found.length)
      throw Error('No Mobalytics equipment variants were found.');
    const root = found.sort(
      (a, b) => b.buildVariants.values.length - a.buildVariants.values.length,
    )[0];
    const variants = root.buildVariants.values.filter((v: any) =>
      Array.isArray(v.genericBuilder?.slots),
    );
    const u = new URL(url);
    let requested = variant;
    if (!variant)
      for (const [k, v] of u.searchParams)
        if (k.startsWith('ws-') && v.includes('activeVariantId'))
          requested = v.split(',').at(-1);
    const chosen = requested
      ? variants.find((v: any) => String(v.id) === requested)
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
      .filter((s: any) => s.gameEntity)
      .map((s: any) => ({
        slot: s.gameSlotSlug,
        itemName: s.gameEntity.title || s.gameEntity.slug,
        mythic:
          s.gameEntity.modifiers?.isMythic === true ||
          s.gameEntity.entity?.mythic === true,
        unique:
          s.gameEntity.type === 'uniqueItems' ||
          s.gameEntity.entity?.rarity === 'Unique'
            ? s.gameEntity.title || s.gameEntity.slug
            : undefined,
        notes: [
          ...(s.gameEntity.type === 'aspects'
            ? ['Aspect: ' + (s.gameEntity.title || s.gameEntity.slug)]
            : []),
          ...(['implicitStats', 'socketStats'] as const).flatMap((key) =>
            (s.gameEntity.modifiers?.[key] || [])
              .filter(Boolean)
              .map(
                (a: any) =>
                  (key === 'socketStats' ? 'Socket: ' : 'Intrinsic stat: ') +
                  (a.title || a.id || a.slug || 'Unresolved source property'),
              ),
          ),
          ...(s.gameEntity.modifiers?.temperingStats || [])
            .filter(Boolean)
            .map(
              (a: any) =>
                'Tempering: ' +
                (a.title || a.id || a.slug || 'Unresolved target'),
            ),
          ...(s.gameEntity.modifiers?.transfiguredStats || [])
            .filter(Boolean)
            .map(
              (a: any) =>
                'Transfiguration: ' +
                (a.title || a.id || a.slug || 'Unresolved source property'),
            ),
          ...(s.gameEntity.modifiers?.kulleanTransfiguredStats || [])
            .filter(Boolean)
            .map(
              (a: any) =>
                'Transfiguration: ' +
                (a.title || a.id || a.slug || 'Unresolved source property'),
            ),
          ...(s.gameEntity.modifiers?.masterworkingStats || [])
            .filter(Boolean)
            .map(
              (a: any) =>
                'Masterworking: ' +
                (a.title || a.id || a.slug || 'Unresolved target'),
            ),
        ],
        stats: (() => {
          const kind = /charm/i.test(s.gameSlotSlug)
            ? 'charm'
            : /seal/i.test(s.gameSlotSlug)
              ? 'seal'
              : 'gear';
          const modifiers = s.gameEntity.modifiers || {};
          const primary = (modifiers[kind + 'Stats'] || []).filter(Boolean);
          const fallback =
            kind === 'gear'
              ? []
              : (chosen.talismansPriorityList || [])
                  .filter(
                    (p: any) =>
                      p.type === s.gameSlotSlug || p.slug === s.gameEntity.slug,
                  )
                  .flatMap((p: any) => p.modifiers || [])
                  .filter((a: any) => a?.type === kind);
          return [...primary, ...fallback]
            .map((a: any) => ({
              name: String(
                a.id ||
                  a.slug ||
                  a.title ||
                  a.name ||
                  'Unrecognized source affix',
              ),
              greater: a.isGreater === true || a.isGreaterAffix === true,
            }))
            .filter((a: any) => typeof a.name === 'string' && a.name.length);
        })(),
      }));
    if (
      chosen.genericBuilder.slots.some((s: any) =>
        /charm|seal/.test(s.gameSlotSlug),
      )
    )
      warnings.push(
        'Talisman affixes are imported where mapped. Review charm and seal set identities against your planner.',
      );
    return {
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
      variants: variants.map((v: any) => ({
        id: String(v.id),
        name: v.name || variantNames.get(String(v.id)) || 'Variant ' + v.id,
      })),
    };
  },
};
