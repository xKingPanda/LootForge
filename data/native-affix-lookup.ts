import records from './native-affixes.json';
import season from './current-season.json';
import tempering from './native-tempering.json';
import secondary from './native-secondary.json';
import legacy from './legacy-tempering.json';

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
// Patch 3.0 converted retired affixes to a flat +100 All Stats. Preserve
// guide references as notes instead of suggesting a temper or an All Stats roll.
for (const id of legacy.temperIds) {
  const record = byId.get(id);
  if (record) {
    record.secondary = 'Legacy';
    record.attributes = [['Plus_All_Stats', -1]];
  }
}
for (const [id, internal] of Object.entries(legacy.additional))
  byId.set(Number(id), {
    id: Number(id),
    internal,
    secondary: 'Legacy',
    attributes: [['Plus_All_Stats', -1]],
  });
const byName = new Map(
  [...byId.values()].map((record) => [record.internal.toLowerCase(), record]),
);

export function nativeAffix(identifier: string): NativeAffix | undefined {
  const name = identifier.trim();
  if (/^(?:0x[0-9a-f]+|\d+)$/i.test(name)) return byId.get(Number(name));
  const key = name.replace(/\.aff$/i, '').toLowerCase();
  return byName.get(key) ?? byName.get(key.replace(/^affix_/, ''));
}
