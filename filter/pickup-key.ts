import type { Build, Condition, Equipment, Rule } from '../types/index';
import { isStrongMatch } from './allocation';
import { isPickupMode, pickupColors } from './pickup';
import { matches, type Drop } from './preview';
import { rollLimit } from './roll-limit';
import { targetSample } from './sample';
import { requiresStarredGA } from './target-policy';

const order = ['Named', 'Preferred', 'Strong', 'Possible', 'Dim'] as const;
export type PickupCue = (typeof order)[number];

function requiresListedGreater(c: Condition) {
  return (
    (c.type === 6 || c.type === 7) &&
    (c.value1 ?? 0) > c.ids.length - c.greater.length
  );
}

export function pickupCue(build: Build, rule?: Rule): PickupCue | undefined {
  if (!rule?.enabled || rule.visibility !== 2 || !isPickupMode(build)) return;
  const { conditions, color } = rule;
  switch (color) {
    case pickupColors.named:
      if (conditions.some((c) => c.type === 8 && c.ids.length)) return 'Named';
      return;
    case pickupColors.preferred:
      if (conditions.some(requiresListedGreater)) return 'Preferred';
      return;
    case pickupColors.strong:
      if (isStrongMatch(rule)) return 'Strong';
      return;
    case pickupColors.possible:
      if (conditions.some((c) => c.type === 5 && c.ids.length))
        return 'Possible';
      return;
    case pickupColors.dim:
      return 'Dim';
  }
}

function pairCoverage(
  slot: Equipment,
  probe: (drop: Drop) => PickupCue | undefined,
) {
  if (
    slot.minimum > 1 ||
    slot.minGreater ||
    slot.greater ||
    rollLimit(slot) < 2
  )
    return;
  const active = slot.affixes.filter((a) => a.mode !== 'ignored');
  const required = active.filter((a) => a.mode === 'required');
  if (active.length < 2 || required.length > 1) return;

  // Shared item types can match an earlier rule for another slot.
  const sample = { ...targetSample(slot), greater: [] };
  const first = (affixes: number[]) => probe({ ...sample, affixes });
  let strong = false;
  let possible = false;
  for (const typeId of slot.typeIds) {
    sample.typeId = typeId;
    for (const rarity of [1, 2, 4, 8, 16, 32, 64]) {
      if (!(slot.rarity & rarity)) continue;
      sample.rarity = rarity;
      for (const a of required.length ? required : active) {
        if (first([a.id]) !== 'Possible') continue;
        for (const b of active) {
          if (a.id === b.id) continue;
          const cue = first([a.id, b.id]);
          strong ||= cue === 'Strong';
          possible ||= cue === 'Possible';
          if (strong && possible) return 'mixed';
        }
      }
    }
  }
  if (strong) return 'strong';
  if (possible) return 'same';
}

export function pickupKey(build: Build, rules: Rule[]) {
  const labels = rules.map((r) => pickupCue(build, r));
  const cues = order.filter((cue) => labels.includes(cue));
  const blue = rules.filter((_, i) => labels[i] === 'Strong');
  const requiresGreater = blue.map((rule) =>
    rule.conditions.some(
      (c) => (c.type === 4 && !!c.value1) || requiresListedGreater(c),
    ),
  );
  const strongReason = !blue.length
    ? undefined
    : requiresGreater.every(Boolean)
      ? 'greater'
      : requiresGreater.some(Boolean)
        ? 'either'
        : 'stats';
  const groups: Record<'strong' | 'mixed' | 'same', string[]> = {
    strong: [],
    mixed: [],
    same: [],
  };
  const sharedStars: string[] = [];
  const probe = (drop: Drop) =>
    pickupCue(
      build,
      rules.find(
        (r) => r.enabled && r.conditions.every((c) => matches(c, drop)),
      ),
    );
  for (const slot of build.equipment) {
    if (
      !slot.enabled ||
      slot.paused ||
      slot.specificIds.length ||
      slot.behavior === 'only'
    )
      continue;
    if (slot.affixes.some((a) => a.greater && a.mode !== 'ignored')) {
      if (requiresStarredGA(build, slot)) continue;
      const cue = probe(targetSample(slot));
      if (cue === 'Strong' || cue === 'Possible') sharedStars.push(slot.slot);
    }
    if (!cues.includes('Possible')) continue;
    const coverage = pairCoverage(slot, probe);
    if (coverage) groups[coverage].push(slot.slot);
  }
  return { cues, ...groups, sharedStars, strongReason };
}
