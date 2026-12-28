import type { Build, Equipment } from '../types/index';
import { compile } from './compiler';
import { unavailableItem } from './farm-routes';
import { matchingFinds, targetsFor, type SeasonTarget } from './season-targets';
import { namedOnly, obtainedTarget } from './upgrade';

function inheritedTarget(
  build: Build,
  item: Equipment,
  goal: SeasonTarget,
  rarity: number,
) {
  if (item.action !== 2 || item.behavior === 'only') return;
  const base = item.specificIds.some((id) => goal.ids.includes(id));
  const watch = item.watch?.specificIds.some((id) => goal.ids.includes(id));
  if (item.obtained && (!watch || rarity !== 32 || item.rarity !== 16)) return;
  if (/Charm|Seal/.test(item.slot))
    return base ? { ...item, obtained: true as const } : undefined;
  const hides =
    build.unmatched === 'hide' ||
    build.hideLowRarity ||
    Object.values(build.categories ?? {}).includes('hide');
  if (base && item.rarity === rarity) {
    if (hides) return { ...item, obtained: true as const };
    const next = {
      ...item,
      obtained: true as const,
      stageOverride: item.stageOverride ?? build.stage,
      minGreater: Math.max(1, item.minGreater ?? 0),
    };
    if (watch && item.watch) {
      if (rarity === 16 && item.watch.rarity & 32)
        next.watch = { ...item.watch, rarity: 32 };
      else delete next.watch;
    }
    return next;
  }
  if (
    base &&
    item.rarity === 48 &&
    (hides || (rarity === 16 && !namedOnly(item)))
  )
    return { ...item, obtained: true as const };
  if (hides || (!watch && !base)) return;
  if (watch && !base && item.affixes.some((a) => a.mode === 'required')) return;
  const next = obtainedTarget(build, item, rarity === 32);
  if (next.rarity !== rarity) return;
  if (base) next.minGreater = Math.max(1, item.minGreater ?? 0);
  return { ...next, enabled: item.enabled, paused: item.paused };
}

export function shareGear(build: Build): Build {
  const variants = build.variants;
  if (!variants || !build.stage || variants.shared) return build;
  const { targets } = targetsFor(build);
  const matches = matchingFinds(build, targets, variants.activeId);
  const replacements = new Map<string, Equipment>();
  const shared = [];
  for (const [goal, rarity] of matches) {
    if (goal.ids.some(unavailableItem) || replacements.has(goal.slot)) continue;
    const item = build.equipment.find((s) => s.slot === goal.slot)!;
    const next = inheritedTarget(build, item, goal, rarity);
    if (next) {
      replacements.set(goal.slot, next);
      shared.push({ slot: goal.slot, rarity });
    }
  }
  if (!replacements.size) return build;
  const { variants: _, ...original } = build;
  const next: Build = {
    ...build,
    equipment: build.equipment.map(
      (item) => replacements.get(item.slot) ?? item,
    ),
    variants: {
      ...variants,
      shared,
      entries: variants.entries.map((v) =>
        v.id === variants.activeId ? { ...v, build: original } : v,
      ),
    },
  };
  return compile(next).errors.length ? build : next;
}

export function localProfile(build: Build): Build {
  const variants = build.variants;
  if (!variants?.shared) return build;
  const { shared, ...workspace } = variants;
  const original = variants.entries.find(
    (v) => v.id === variants.activeId,
  )?.build;
  const equipment = build.equipment.map((item) => {
    if (
      !item.obtained ||
      !shared.some((s) => s.slot === item.slot && s.rarity & item.rarity)
    )
      return item;
    const prior = original?.equipment.find((s) => s.slot === item.slot);
    if (!prior) return item;
    if (/Charm|Seal/.test(item.slot))
      return { ...item, obtained: prior.obtained };
    const activity = {
      enabled: item.enabled,
      paused: item.paused,
      priority: item.priority,
    };
    if (
      prior.rarity !== item.rarity ||
      !prior.specificIds.some((id) => item.specificIds.includes(id))
    ) {
      if ((item.minGreater ?? 0) > Math.max(1, prior.minGreater ?? 0))
        return { ...item, obtained: undefined };
      return { ...prior, ...activity };
    }
    return {
      ...item,
      obtained: prior.obtained,
      watch: prior.watch,
      stageOverride:
        item.stageOverride === original?.stage
          ? prior.stageOverride
          : item.stageOverride,
      minGreater: item.minGreater === 1 ? prior.minGreater : item.minGreater,
    };
  });
  return { ...build, equipment, variants: workspace };
}
