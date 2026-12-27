import { itemTypes } from './index';
import records from './aspects.json';
import legacy from './aspect-legacy.json';
import aliases from './aspect-aliases.json';

// Only a matching source URL, name and category can remap an old third-party ID.
export const aspectAliases = new Map(
  Object.entries(aliases).map(([id, target]) => [Number(id), target] as const),
);
export const canonicalAspectId = (id: number) => aspectAliases.get(id) ?? id;
export const aspects = records;
const active = new Map(records.map((a) => [a.id, a]));
const retired = new Map(legacy.map((a) => [a.id, a]));
export const aspectById = (id: number) => active.get(canonicalAspectId(id));
export const legacyAspectById = (id: number) => retired.get(id);
export const legacyAspects = legacy.filter((a) => a.legacy);
export function aspectClassAllowed(a: { classes: string }, cls: string) {
  return a.classes === 'All' || a.classes.split(', ').includes(cls);
}

// Native label 15 means shield. Focuses and totems use the weapon label.
const aspectLabels: Record<string, number> = {
  Shield: 15,
  Helm: 16,
  'Chest Armor': 17,
  Ring: 19,
  Amulet: 26,
  Gloves: 28,
  Boots: 29,
  Pants: 30,
};
export function aspectTypes(labels: number[], types: number[]) {
  return types.filter((id) => {
    const t = itemTypes.find((type) => type.id === id);
    return (
      t &&
      labels.includes(
        aspectLabels[t.name] ?? (t.category === 'Weapons' ? 0 : -1),
      )
    );
  });
}
