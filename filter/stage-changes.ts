import { hasTarget, stageTarget } from '../data/index';
import type { Build } from '../types/index';

export function stageResets(before: Build, after: Build) {
  const stage = before.stage;
  if (!stage || stage === after.stage) return [];
  const affected: string[] = [];
  for (const current of before.equipment) {
    if (current.stageOverride || !hasTarget(current)) continue;
    const next = after.equipment.find((s) => s.slot === current.slot);
    if (!next) continue;
    const original = stageTarget(current, stage);
    const changes: string[] = [];
    if (
      current.affixes.some(
        (a) =>
          a.mode === 'required' &&
          !next.affixes.some((b) => b.id === a.id && b.mode === 'required'),
      )
    )
      changes.push('required stats');
    for (const [field, label] of [
      ['minimum', 'match count'],
      ['rarity', 'rarity'],
      ['ancestral', 'Ancestral'],
      ['greater', 'Greater Affixes'],
      ['minGreater', 'Greater Affix minimum'],
      ['action', 'action'],
    ] as const) {
      const value = current[field] ?? 0;
      if (value !== (original[field] ?? 0) && value !== (next[field] ?? 0))
        changes.push(label);
    }
    if (current.behavior === 'only' && next.behavior !== 'only')
      changes.push('visibility');
    if (changes.length)
      affected.push(current.slot + ' (' + changes.join(', ') + ')');
  }
  if (before.protectGA === false && after.protectGA)
    affected.push('Greater Affix protection');
  if (before.protectCodex === false && after.protectCodex)
    affected.push('Codex protection');
  if (before.hideLowRarity && !after.hideLowRarity)
    affected.push('low rarity visibility');
  for (const [category, action] of Object.entries(before.categories ?? {}))
    if (action !== (after.categories?.[category] ?? 'show'))
      affected.push(category + ' visibility');
  return affected;
}
