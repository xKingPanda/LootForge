import { isRecord, jsonSlice, type Adapter } from './shared';

type Variant = {
  id: string;
  name?: string;
  gear?: {
    slot: string;
    itemId: string;
    kind: string;
    affixes?: { affixId?: string; greater?: boolean; tempered?: boolean }[];
  }[];
};

function isVariant(value: unknown): value is Variant {
  return (
    isRecord(value) &&
    typeof value.id === 'string' &&
    (value.name == null || typeof value.name === 'string') &&
    (value.gear == null ||
      (Array.isArray(value.gear) &&
        value.gear.every((g) => isRecord(g) && typeof g.slot === 'string')))
  );
}
export const infinitybuilds: Adapter = {
  parse(html, url, requested) {
    if (typeof html !== 'string')
      throw Error('Choose the saved InfinityBuilds planner HTML.');
    let flight = '';
    const doc = new DOMParser().parseFromString(html, 'text/html');
    for (const s of doc.scripts) {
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
    if (!Array.isArray(variants) || !variants.every(isVariant))
      throw Error('Invalid InfinityBuilds variants.');
    const v = requested
      ? variants.find((v) => v.id === requested || v.name === requested)
      : variants[0];
    if (!v) throw Error('The requested variant could not be found.');
    return {
      name: doc.title.replace(/\s*[|｜]\s*InfinityBuilds.*$/, ''),
      className: /"classId":"([^"]+)"/.exec(flight)?.[1],
      variant: v.name || v.id,
      variants: variants.map((x) => ({ id: x.id, name: x.name || x.id })),
      rows: (Array.isArray(v.gear) ? v.gear : []).map((g) => ({
        slot: g.slot,
        itemName: g.itemId,
        mythic: g.kind === 'mythic',
        unique: ['unique', 'mythic'].includes(g.kind) ? g.itemId : undefined,
        stats: (Array.isArray(g.affixes) ? g.affixes : []).map((a) => ({
          name: a.affixId || 'Unrecognized source affix',
          greater: !!a.greater,
          kind: a.tempered ? 'Tempering' : undefined,
        })),
      })),
      warnings: [
        'Review the selected variant. Crafting properties are retained in item notes.',
      ],
    };
  },
};
