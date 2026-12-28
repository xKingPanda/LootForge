import { guideSlug as slugForLink } from './guide-link';
type Row = Record<string, unknown>;

function record(value: unknown): Row {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Row)
    : {};
}
function list(value: unknown) {
  return Array.isArray(value) ? value.map(record) : [];
}
function text(value: unknown) {
  return typeof value === 'string' ? value.trim() : '';
}
function identifier(value: unknown) {
  const id = Number.isSafeInteger(value) ? String(value) : text(value);
  if (!/^[a-zA-Z0-9_-]{1,128}$/.test(id))
    throw Error('Invalid Mobalytics variant or section identifier.');
  return id;
}

export function guideSlug(url: string) {
  const slug = slugForLink(url);
  if (!slug) throw Error('Use a public Mobalytics Diablo IV build link.');
  return slug;
}
const statFields = [
  'gearStats',
  'charmStats',
  'sealStats',
  'implicitStats',
  'socketStats',
  'temperingStats',
  'transfiguredStats',
  'kulleanTransfiguredStats',
  'masterworkingStats',
] as const;

function stats(input: unknown) {
  if (input == null) return [];
  if (!Array.isArray(input)) throw Error('Unrecognized Mobalytics stat list.');
  return input
    .filter((v) => v != null)
    .map((entry: unknown) => {
      const a = record(entry);
      const id = Number.isSafeInteger(a.id)
        ? String(a.id)
        : text(a.id) || text(a.slug) || text(a.title) || text(a.name);
      if (!id)
        throw Error('Mobalytics returned a stat without a name or identifier.');
      return {
        id,
        type: text(a.type),
        isGreater: a.isGreater === true || a.isGreaterAffix === true,
      };
    });
}

function minimizeVariant(variant: Row) {
  const rawSlots = record(variant.genericBuilder).slots;
  if (
    !Array.isArray(rawSlots) ||
    rawSlots.some(
      (row) => !row || typeof row !== 'object' || !text(row.gameSlotSlug),
    )
  )
    throw Error('Invalid equipment layout.');
  const slots = list(rawSlots)
    .filter((slot) => slot.gameEntity != null)
    .map((slot) => {
      const item = record(slot.gameEntity);
      const entity = record(item.entity);
      const mods = record(item.modifiers);
      const gameSlotSlug = text(slot.gameSlotSlug);
      const title = text(item.title) || text(entity.title) || text(item.slug);
      if (!gameSlotSlug || !title)
        throw Error('Incomplete Mobalytics equipment slot.');
      const modifiers = Object.fromEntries(
        statFields.flatMap((key) => {
          const entries = stats(mods[key]);
          return entries.length ? [[key, entries]] : [];
        }),
      );
      return {
        gameSlotSlug,
        gameEntity: {
          title,
          slug: text(item.slug),
          type: text(item.type),
          entity: {
            rarity: text(entity.rarity),
            mythic: entity.mythic === true,
          },
          modifiers: { ...modifiers, isMythic: mods.isMythic === true },
        },
      };
    });
  if (!slots.length) throw Error('A Mobalytics variant has no equipment.');
  return {
    id: identifier(variant.id),
    name: text(variant.name),
    genericBuilder: { slots },
    talismansPriorityList: list(variant.talismansPriorityList).map((p) => ({
      type: text(p.type),
      slug: text(p.slug),
      modifiers: stats(p.modifiers).filter(
        (a) => a.type === 'charm' || a.type === 'seal',
      ),
    })),
  };
}

// Only public build metadata and equipment leave the page. Fields are copied
// individually because account and unrelated document data share the query cache.
export function publicGuideState(state: unknown, url: string) {
  const slug = guideSlug(url);
  const apollo = record(record(record(state).diablo4State).apollo);
  const queries = list(record(apollo.graphqlV2).queries).filter(
    ({ queryKey: k }) =>
      Array.isArray(k) &&
      k[0] === 'ngf-ug-featured-document-page' &&
      k[1] === 'builds' &&
      k[2] === slug,
  );
  if (queries.length !== 1)
    throw Error('Could not identify one Mobalytics guide matching this link.');
  const page = list(record(queries[0].state).data)[0];
  const documents = record(record(page?.game).documents);
  const doc = record(record(documents.userGeneratedDocumentBySlug).data);
  if (doc.status !== 'PUBLISHED' || doc.type !== 'builds')
    throw Error('The requested Mobalytics build is not published.');
  const data = record(doc.data);
  const values = list(record(data.buildVariants).values)
    .filter(
      (v) =>
        v.id !== 'no-variant-id' || record(v.genericBuilder).slots !== null,
    )
    .map(minimizeVariant);
  if (
    !values.length ||
    values.length > 20 ||
    new Set(values.map((v) => v.id)).size !== values.length
  )
    throw Error('Invalid or duplicate Mobalytics build variants.');
  const tags = list(record(doc.tags).data).filter(
    (tag) => tag.archived !== true,
  );
  const classes = tags.filter((t) => t.groupSlug === 'class');
  const seasons = tags.filter((t) => t.groupSlug === 'season');
  const cls = text(classes[0]?.slug).toLowerCase();
  if (classes.length !== 1 || !/^[a-z]+$/.test(cls) || seasons.length > 1)
    throw Error('Ambiguous Mobalytics class or season.');
  const season = /^season[- ](\d+)$/i.exec(
    text(seasons[0]?.slug) || text(seasons[0]?.name),
  )?.[1];
  const childrenVariants = list(doc.content)
    .flatMap((block) => list(record(block.data).childrenVariants))
    .map((v) => ({
      id: identifier(v.id),
      title: text(v.title),
      childrenIds: Array.isArray(v.childrenIds)
        ? v.childrenIds.map(identifier)
        : [],
    }));
  return {
    guideSlug: slug,
    name: text(data.name),
    classLink: '/diablo-4/' + cls + '-builds',
    season: season ? 'Season ' + season : '',
    buildVariants: { values },
    childrenVariants,
  };
}
