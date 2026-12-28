import {
  affixes,
  hasBaseTarget,
  hasTarget,
  stages,
  uniques,
} from '../data/index';
import type { Build, Equipment, SlotGoal } from '../types/index';
import { hasSealRequirements, trackableTalisman } from './progression';
import { seasonalSlot } from './seasonal';
import { namedOnly } from './upgrade';

export function goalName(source: Equipment) {
  const item = seasonalSlot(source);
  const ids = item.watch?.specificIds ?? item.specificIds;
  if (!ids.length) return;
  return uniques.find((u) => ids.every((id) => u.ids.includes(id)))?.name;
}

export function goalStats(item: Equipment) {
  return item.affixes
    .filter((a) => a.mode !== 'ignored')
    .map((a) => {
      const label = affixes.find((x) => x.id === a.id)?.name;
      return label && (a.greater ? '★ ' : '') + label;
    })
    .filter(Boolean);
}

export function goalOptions(build: Build, source: Equipment): SlotGoal[] {
  const item = seasonalSlot(source);
  if (
    !build.stage ||
    build.unmatched === 'hide' ||
    build.hideLowRarity ||
    Object.values(build.categories ?? {}).includes('hide') ||
    !hasTarget(item) ||
    (item.slot === 'Seal' && !hasSealRequirements(item)) ||
    item.unresolved.length
  )
    return [];
  if (item.paused && !item.enabled) return ['resume'];
  if (!item.enabled || item.behavior === 'only' || item.action !== 2) return [];
  if (/Charm|Seal/.test(item.slot))
    return !item.obtained && trackableTalisman(item)
      ? ['found', 'pause']
      : ['pause'];
  const options: SlotGoal[] = [];
  const stage = item.stageOverride ?? build.stage;
  const canImprove =
    hasBaseTarget(item) &&
    !namedOnly(item) &&
    stage !== 'final' &&
    (!item.obtained || item.affixes.some((a) => a.mode !== 'ignored'));
  if (canImprove) options.push('improve');
  if (goalName(item)) {
    if (item.watch && !item.obtained && hasBaseTarget(item))
      options.push('chase');
    if ((item.watch && !item.obtained) || (item.minGreater ?? 0) < 4)
      options.push('found');
    if (
      (item.watch?.rarity ?? item.rarity) === 48 ||
      (item.obtained && item.rarity === 16 && item.watch?.rarity === 32)
    )
      options.push('mythic');
  }
  if (canImprove && (item.minGreater ?? 0) <= 2) options.push('final');
  options.push('pause');
  return options;
}

export function progressLabel(build: Build, source: Equipment) {
  const item = seasonalSlot(source);
  if (!hasTarget(item)) return '';
  if (item.paused) return 'Done for now';
  if (item.obtained) {
    if (/Charm|Seal/.test(item.slot)) return 'Found';
    const count = item.minGreater ?? 0;
    const rolls = count ? count + '+ GA' : 'Named item';
    if (item.rarity === 48) return 'Unique or Mythic · ' + rolls;
    return item.watch?.rarity === 32
      ? 'Unique ' + rolls + ' or Mythic'
      : (item.rarity === 32 ? 'Mythic ' : 'Unique ') + rolls;
  }
  if (namedOnly(item) || !hasBaseTarget(item)) return 'Named item only';
  if (/Charm|Seal/.test(item.slot)) return 'Guide target';
  const stage = item.stageOverride ?? build.stage;
  return stage === 'starter'
    ? 'Broad'
    : (stages.find((s) => s.id === stage)?.label ?? build.preset);
}
