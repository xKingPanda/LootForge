import records from './aspects.json';
import nativeIds from './aspect-native-ids.json';

const native = new Set(nativeIds);
// Reference sites sometimes assign their own IDs to the same named aspect.
// Consolidate only an identical identity with one verified native counterpart.
export const aspectAliases = new Map<number, number>();
for (const entry of records) {
  if (native.has(entry.id)) continue;
  const matches = records.filter(
    (candidate) =>
      native.has(candidate.id) &&
      candidate.name === entry.name &&
      candidate.classes === entry.classes &&
      candidate.category === entry.category &&
      candidate.source === entry.source,
  );
  if (matches.length === 1) aspectAliases.set(entry.id, matches[0].id);
}
export const canonicalAspectId = (id: number) => aspectAliases.get(id) ?? id;
export const aspects = records.filter((entry) => !aspectAliases.has(entry.id));
export const aspectById = (id: number) =>
  aspects.find((entry) => entry.id === canonicalAspectId(id));
