import records from './native-affixes.json';
import season from './current-season.json';
import tempering from './native-tempering.json';
import secondary from './native-secondary.json';

type NativeAffix = {
  id: number;
  internal: string;
  power?: boolean;
  tempered?: boolean;
  secondary?: string;
  attributes: (string | number | null)[][];
};
const byId = new Map<number, NativeAffix>(
  Object.entries({ ...records, ...season.nativeAffixes }).map(([id, value]) => [
    Number(id),
    { ...value, id: Number(id) },
  ]),
);
for (const [id, internal] of Object.entries(tempering))
  byId.set(Number(id), {
    ...byId.get(Number(id)),
    id: Number(id),
    internal,
    tempered: true,
    attributes: byId.get(Number(id))?.attributes || [],
  });
for (const [id, record] of Object.entries(secondary))
  byId.set(Number(id), {
    ...byId.get(Number(id)),
    ...record,
    id: Number(id),
    attributes: byId.get(Number(id))?.attributes || [],
  });
const byName = new Map(
  [...byId.values()].map((record) => [record.internal.toLowerCase(), record]),
);

export function nativeAffix(identifier: string): NativeAffix | undefined {
  const name = identifier.trim();
  if (/^(?:0x[0-9a-f]+|\d+)$/i.test(name)) return byId.get(Number(name));
  return byName.get(
    name
      .replace(/^Affix_/i, '')
      .replace(/\.aff$/i, '')
      .toLowerCase(),
  );
}
