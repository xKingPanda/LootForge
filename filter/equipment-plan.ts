import { applyStage, canonicalStatId, hasBaseTarget } from '../data/index';
import {
  aspectById,
  aspectClassAllowed,
  aspectTypes,
  canonicalAspectId,
} from '../data/aspect-catalog';
import type { AffixChoice, Build, Equipment } from '../types/index';
import { rollLimit } from './roll-limit';
import { seasonalSlot } from './seasonal';
import { hasOrdinaryVersion } from './target-policy';

export type Gear = {
  owned: boolean;
  tier: 'base' | 'ancestral' | 'myth';
  stats: number[];
  greater: number[];
};

export function target(e: Equipment) {
  return JSON.stringify([
    e.slot,
    e.specificIds.length
      ? [...e.specificIds].sort((a, b) => a - b)
      : e.aspectId
        ? canonicalAspectId(e.aspectId)
        : e.notes?.find((n) => n.startsWith('Aspect:')) || e.typeIds,
  ]);
}

export type Focus =
  | { kind: 'identity' }
  | { kind: 'codex' }
  | {
      kind: 'stats';
      preferred: number[];
      minimum: number;
      codexTypes: number[];
    };

function currentAffixes(item: Equipment) {
  const byId = new Map<number, AffixChoice>();
  for (const stat of item.affixes) {
    const id = canonicalStatId(item.slot, stat.id, item.typeIds);
    const previous = byId.get(id);
    if (!previous || previous.mode === 'ignored') byId.set(id, { ...stat, id });
    else if (stat.mode !== 'ignored') previous.greater ||= stat.greater;
  }
  return [...byId.values()];
}

export function equipmentPlan(guide: Build, gear: Record<string, Gear>) {
  const focus = new Map<string, Focus>();
  const build = applyStage(guide, 'starter');
  const leveling = /^(?:levell?ing|level 1\s*[-–]\s*70)\b/i.test(
    guide.variant?.trim() ?? '',
  );
  build.equipment = build.equipment.map((raw) => {
    const item = seasonalSlot(raw);
    if (!item.enabled || !hasBaseTarget(item) || item.unresolved.length)
      return item;
    const { slot, specificIds } = item;
    if (/^(Charm|Seal)/.test(slot)) {
      if (specificIds.length) focus.set(slot, { kind: 'identity' });
      return item;
    }
    const worn = gear[target(raw)];
    const affixes = currentAffixes(item);
    const stats = affixes.filter((a) => a.mode !== 'ignored');
    const ids = stats.map((a) => a.id);
    const checked = (values?: number[]) =>
      new Set(
        (Array.isArray(values) ? values : [])
          .map((id) => canonicalStatId(slot, id, item.typeIds))
          .filter((id) => ids.includes(id)),
      );
    const have = checked(worn?.stats);
    const greater = checked(worn?.greater);
    const count = Math.min(rollLimit(item), have.size);
    const next = Math.min(rollLimit(item), ids.length, count + 1);
    if (specificIds.length) {
      focus.set(slot, { kind: 'identity' });
      const ordinary = specificIds.filter(hasOrdinaryVersion);
      const owned = worn?.owned === true;
      if (!owned || worn.tier === 'myth' || !ordinary.length)
        return {
          ...item,
          affixes,
          minimum: 0,
          rarity: ordinary.length === specificIds.length && !owned ? 48 : 32,
          ...(owned && { obtained: true as const }),
        };
      const refine = worn.tier === 'ancestral';
      if (refine && next) focus.delete(slot);
      return {
        ...item,
        affixes,
        specificIds: ordinary,
        rarity: 16,
        obtained: true as const,
        ancestral: true,
        minimum: refine ? next : 0,
        watch: { typeIds: item.typeIds, specificIds, rarity: 32 },
      };
    }
    if (!ids.length) {
      if (!item.minPower) focus.set(slot, { kind: 'codex' });
      return item;
    }
    const remaining = stats.filter(
      (a) => !have.has(a.id) || !greater.has(a.id),
    );
    const starred = remaining.filter((a) => a.greater);
    const missing = remaining.filter((a) => !have.has(a.id));
    const preferred = (
      starred.length ? starred : missing.length ? missing : remaining
    ).map((a) => a.id);
    const ancestral = worn?.tier === 'ancestral';
    const early = leveling && !count && !ancestral;
    const minimum = Math.min(ids.length, Math.max(early ? 1 : 2, next));
    const aspect =
      item.aspectId && !worn?.owned ? aspectById(item.aspectId) : undefined;
    const codexTypes =
      aspect && aspectClassAllowed(aspect, build.class)
        ? aspectTypes(aspect.labels, item.typeIds)
        : [];
    focus.set(slot, {
      kind: 'stats',
      preferred,
      minimum: Math.max(1, count),
      codexTypes,
    });
    return { ...item, affixes, minimum, ancestral, rarity: early ? 12 : 8 };
  });
  return { build, focus };
}
