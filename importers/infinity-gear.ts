import { jsonSlice } from './json-slice';
function isRecord(v: unknown): v is Record<string, unknown> {
  return !!v && typeof v === 'object' && !Array.isArray(v);
}
type Variant = {
  id: string;
  name?: string;
  gear?: {
    slot: string;
    itemId: string;
    itemName?: string;
    aspectId?: string;
    kind: string;
    affixes?: {
      affixId?: string;
      greater?: boolean;
      removed?: boolean;
      tempered?: boolean;
      transfigured?: boolean;
    }[];
  }[];
  talisman?: unknown;
};

// Item and stat flags are indexed together. Sparse entries must not shift
// greater-affix flags onto a neighbouring charm or stat.
function talismanGear(value: unknown): NonNullable<Variant['gear']> {
  if (!isRecord(value)) return [];
  const list = (x: unknown): unknown[] => (Array.isArray(x) ? x : []);
  const stats = (ids: unknown, greater: unknown) =>
    list(ids).flatMap((id, i) =>
      typeof id === 'string' && id
        ? [{ affixId: id, greater: list(greater)[i] === true }]
        : [],
    );
  const result: NonNullable<Variant['gear']> = [];
  if (typeof value.seal === 'string' && value.seal)
    result.push({
      slot: 'Seal',
      itemId: value.seal,
      kind: /mythic/i.test(value.seal)
        ? 'mythic'
        : /unique/i.test(value.seal)
          ? 'unique'
          : 'legendary',
      affixes: stats(value.sealAffixes, value.sealAffixGreater),
    });
  list(value.charms).forEach((itemId, i) => {
    if (typeof itemId !== 'string' || !itemId) return;
    result.push({
      slot: 'Charm ' + (i + 1),
      itemId,
      kind: /unique/i.test(itemId)
        ? list(value.charmMythic)[i] === true
          ? 'mythic'
          : 'unique'
        : 'charm',
      affixes: stats(
        list(value.charmAffixes)[i],
        list(value.charmAffixGreater)[i],
      ),
    });
  });
  return result;
}

function isVariant(value: unknown): value is Variant {
  return (
    isRecord(value) &&
    typeof value.id === 'string' &&
    (value.name == null || typeof value.name === 'string') &&
    (value.gear == null ||
      (Array.isArray(value.gear) &&
        value.gear.every(
          (g) =>
            isRecord(g) &&
            typeof g.slot === 'string' &&
            (g.itemId == null || typeof g.itemId === 'string') &&
            (g.itemName == null || typeof g.itemName === 'string') &&
            (g.aspectId == null || typeof g.aspectId === 'string') &&
            (g.kind == null || typeof g.kind === 'string') &&
            (g.affixes == null ||
              (Array.isArray(g.affixes) &&
                g.affixes.every(
                  (a) =>
                    isRecord(a) &&
                    (a.affixId == null || typeof a.affixId === 'string'),
                ))),
        )))
  );
}
export function infinityGear(doc: Document) {
  let flight = '';
  for (const s of doc.querySelectorAll('script')) {
    const match = /self\.__next_f\.push\((\[[\s\S]*\])\)/.exec(
      s.textContent || '',
    );
    if (match) {
      try {
        const a = JSON.parse(match[1]);
        if (typeof a[1] === 'string') flight += a[1];
      } catch {}
    }
  }
  const match = /"variants":\[\{"id":"v-/.exec(flight);
  if (!match)
    throw Error(
      'InfinityBuilds did not expose a supported gear payload. Import a saved planner page.',
    );
  const variants: unknown = JSON.parse(
    jsonSlice(flight, flight.indexOf('[', match.index)),
  );
  if (
    !Array.isArray(variants) ||
    !variants.every(isVariant) ||
    new Set(variants.map((v) => v.id)).size !== variants.length
  )
    throw Error('Invalid InfinityBuilds variants.');

  const metadata = flight.slice(
    flight.lastIndexOf('"build":{', match.index),
    match.index,
  );
  return {
    name: doc.title
      .split(/: D4 (?:[a-zA-Z]+ )?Build|[|｜]\s*InfinityBuilds/)[0]
      .trim(),
    className: /"classId":"([a-z]+)"/.exec(metadata || flight)?.[1],
    season: /"season":"(\d+)"/.exec(metadata)?.[1],
    variants: variants.map((v) => ({
      id: v.id,
      name: v.name,
      gear: [...(v.gear || []), ...talismanGear(v.talisman)].map((g) => ({
        slot: g.slot,
        itemId: g.itemId,
        itemName: g.itemName,
        aspectId: g.aspectId,
        kind: g.kind,
        affixes: g.affixes
          ?.filter((a) => !a.removed)
          .map((a) => ({
            affixId: a.affixId,
            greater: !!a.greater,
            tempered: !!a.tempered,
            transfigured: !!a.transfigured,
          })),
      })),
    })),
  };
}
export function isInfinityGear(
  x: unknown,
): x is ReturnType<typeof infinityGear> {
  return (
    isRecord(x) &&
    typeof x.name === 'string' &&
    typeof x.className === 'string' &&
    (x.season == null || typeof x.season === 'string') &&
    Array.isArray(x.variants) &&
    x.variants.every(isVariant)
  );
}
