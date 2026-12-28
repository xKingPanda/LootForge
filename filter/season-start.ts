import {
  affixesForSlot,
  applyStage,
  blankSlot,
  hasTarget,
  itemTypes,
  slotsFor,
  stageTarget,
  uniques,
  validTargetAffix,
} from '../data/index';
import season from '../data/current-season.json';
import native from '../data/native-affixes.json';
import { switchVariant, variantSnapshot } from '../importers/variants';
import type { Build, Equipment } from '../types/index';
import { compile } from './compiler';
import { decode, validatedCode } from './codec';
import { previewDrop } from './preview';
import { validWatch } from './progression';
import { targetSample } from './sample';
import { seasonalSlot } from './seasonal';

const rolls: Record<
  number,
  { labels?: number[]; power?: boolean; tempered?: boolean }
> = native;
const starter =
  /^(?:season start|starter|levell?ing(?: & early gear)?|early game|(?:level )?1\s*[-–]\s*(?:60|70|100))(?:\s*\(P?\d+\+?\))?$/i;
const midgame = /^mid[ -]?game$/i;
const gear = (s: Equipment) => !/Charm|Seal/.test(s.slot);
const usable = (s: Equipment) =>
  s.enabled && gear(s) && !s.unresolved.length && hasTarget(seasonalSlot(s));
const linkedName = (b: Build) =>
  b.variants?.entries.find((v) => v.id === b.variants?.activeId)?.name ||
  b.variant ||
  'Main build';
const untouched = (b: Build) =>
  b.stage === 'starter' &&
  b.unmatched === 'show' &&
  !b.journey &&
  !b.equipment.some((s) => s.stageOverride || s.behavior || s.watch);
const compatible = (linked: Build, other?: Build): other is Build =>
  !!other &&
  linked.class === other.class &&
  linked.season === other.season &&
  linked.dataVersion === other.dataVersion &&
  linked.source === other.source &&
  !other.stage &&
  !other.journey;

function namedGoal(linked: Build, slot: Equipment) {
  slot = seasonalSlot(slot);
  if (
    !usable(slot) ||
    !slot.specificIds.length ||
    ![16, 32, 48].includes(slot.rarity)
  )
    return;
  const named = uniques.find(
    (u) =>
      slot.specificIds.every((id) => u.ids.includes(id)) &&
      slot.typeIds.includes(u.typeId!),
  );
  if (!named?.typeId) return;
  const typeIds = [named.typeId];
  const specificIds = [...slot.specificIds];
  let rarity = slot.rarity;
  for (const entry of linked.variants?.entries ?? []) {
    if (
      !compatible(linked, entry.build) ||
      !(starter.test(entry.name.trim()) || midgame.test(entry.name.trim()))
    )
      continue;
    const earlier = entry.build.equipment.find((s) => s.slot === slot.slot);
    if (
      earlier &&
      usable(earlier) &&
      earlier.typeIds.includes(named.typeId) &&
      earlier.specificIds.length === specificIds.length &&
      specificIds.every((id) => earlier.specificIds.includes(id)) &&
      [16, 32, 48].includes(earlier.rarity)
    )
      rarity |= earlier.rarity;
  }
  return { name: named.name, watch: { typeIds, specificIds, rarity } };
}

function verify(next: Build) {
  const result = compile(next);
  if (result.errors.length) throw Error(result.errors[0]);
  const rules = decode(validatedCode(result.filter)).rules;
  for (const item of next.equipment.map(seasonalSlot)) {
    const { slot, watch } = item;
    if (!watch) continue;
    if (item.specificIds.length === 0 && item.affixes.length) {
      const hit = previewDrop(rules, { ...targetSample(item), greater: [] });
      if (hit.appearance !== 'Highlighted' || hit.rule?.color === 0xff777777)
        throw Error(
          'The filter cannot highlight temporary gear for ' + slot + '.',
        );
    }
    for (const uniqueId of watch.specificIds)
      for (const rarity of [16, 32]) {
        if (!(rarity & watch.rarity)) continue;
        const hit = previewDrop(rules, {
          typeId: watch.typeIds[0],
          rarity,
          uniqueId,
          affixes: [],
          greater: [],
          ancestral: rarity === 32,
          power: 900,
          codex: false,
        });
        if (hit.appearance !== 'Highlighted' || hit.rule?.color === 0xff777777)
          throw Error(
            'The filter cannot highlight the linked ' + slot + ' target.',
          );
      }
  }
  return next;
}

function suggestions(linked: Build) {
  if ((linked.variants?.entries.length ?? 0) >= 20) return [];
  const layout = slotsFor(linked.class, linked.weaponMode);
  return linked.equipment.flatMap((s) => {
    const goal = namedGoal(linked, s);
    if (!goal) return [];
    const type = goal.watch.typeIds[0];
    if (!layout.find((v) => v.slot === s.slot)?.typeIds.includes(type))
      return [];
    const labels = season.itemTypes.find((t) => t.id === type)?.labels;
    if (!labels) return [];
    const base = blankSlot(s.slot, goal.watch.typeIds);
    const available = affixesForSlot(s.slot, [], 8);
    base.affixes = s.affixes.filter((a) => {
      const roll = rolls[a.id];
      return (
        a.mode !== 'ignored' &&
        !roll?.power &&
        !roll?.tempered &&
        roll?.labels?.some((label) => labels.includes(label)) &&
        available.some((x) => x.id === a.id) &&
        validTargetAffix(a.id, base, linked.class)
      );
    });
    if (!base.affixes.length) return [];
    const item = stageTarget(
      { ...base, alternatives: true, watch: goal.watch },
      'starter',
    );
    return [{ item, name: goal.name }];
  });
}

export function suggestSeasonStart(linked: Build, slots: string[]): Build {
  if (!untouched(linked) || !slots.length)
    throw Error('Choose a temporary gear slot.');
  const selected = suggestions(linked).filter((s) =>
    slots.includes(s.item.slot),
  );
  if (selected.length !== slots.length)
    throw Error('Choose each available slot once.');
  const variant = 'Loot Forge suggestions';
  const id = 'early-' + linked.id;
  const linkedProfile = linkedName(linked);
  const active = linked.variants?.activeId ?? 'linked';
  const entries = (
    linked.variants?.entries ?? [{ id: active, name: linkedProfile }]
  ).map((e) =>
    e.id === active ? { ...e, build: variantSnapshot(linked) } : e,
  );
  if (entries.some((e) => e.name === variant || e.id === id))
    throw Error('This guide already has an early gear setup.');
  const suggestion: Build = {
    ...variantSnapshot(linked),
    id,
    variant,
    journey: { linked: linkedProfile },
    equipment: linked.equipment.map(
      (s) =>
        selected.find((o) => o.item.slot === s.slot)?.item ??
        structuredClone(s),
    ),
  };
  return verify({
    ...suggestion,
    variants: {
      activeId: id,
      entries: [
        ...entries,
        { id, name: variant, build: variantSnapshot(suggestion) },
      ],
    },
  });
}

export function starterForProfile(original: Build | null, selected: Build) {
  if (!original || selected.stage || !starter.test(linkedName(selected).trim()))
    return;
  const plan = seasonStart(original);
  if (
    plan?.kind === 'guide' &&
    plan.next.id === selected.id &&
    plan.next.variants?.activeId === selected.variants?.activeId
  )
    return plan.next;
}

export function seasonStart(linked: Build) {
  const name = linkedName(linked);
  if (
    !untouched(linked) ||
    /\b(?:starter|levell?ing|early game)\b/i.test(name) ||
    starter.test(name.trim()) ||
    !linked.equipment.some(usable)
  )
    return null;
  const choices =
    linked.variants?.entries.filter(
      (e) => e.id !== linked.variants?.activeId && starter.test(e.name.trim()),
    ) ?? [];
  const entry = choices.length === 1 ? choices[0] : undefined;
  const mythics = linked.equipment.filter(
    (s) => usable(s) && s.specificIds.length && s.rarity === 32,
  ).length;
  if (
    !entry ||
    !compatible(linked, entry.build) ||
    !entry.build.equipment.some((s) => usable(s) && !s.specificIds.length)
  ) {
    const options = suggestions(linked);
    return options.length
      ? { kind: 'suggestions' as const, options, linked: name, mythics }
      : null;
  }
  const next = applyStage(switchVariant(linked, entry.id), 'starter');
  next.journey = { linked: name, starter: entry.name };
  const skipped: string[] = [];
  const watching: string[] = [];
  for (const item of linked.equipment.map(seasonalSlot)) {
    if (!item.enabled || !gear(item) || !item.specificIds.length) continue;
    const goal = namedGoal(linked, item);
    const slot = next.equipment.find((s) => s.slot === item.slot);
    if (
      !goal ||
      !slot?.enabled ||
      seasonalSlot(slot).unresolved.length ||
      !validWatch(next, { ...slot, watch: goal.watch })
    ) {
      skipped.push(goal?.name ?? item.slot);
      continue;
    }
    if (
      slot.rarity === goal.watch.rarity &&
      slot.specificIds.length === goal.watch.specificIds.length &&
      slot.specificIds.every((id) => goal.watch.specificIds.includes(id))
    )
      continue;
    slot.watch = goal.watch;
    watching.push(goal.name);
  }
  const switchesWeapons = next.weaponMode !== linked.weaponMode;
  const weaponChanges = next.equipment.flatMap((item) => {
    if (
      !/weapon|off-hand|melee|ranged|two-handed/i.test(item.slot) ||
      !usable(item)
    )
      return [];
    const source = linked.equipment.find((s) => s.slot === item.slot);
    if (
      !source ||
      !usable(source) ||
      source.typeIds.some((id) => item.typeIds.includes(id))
    )
      return [];
    const current = itemTypes.find((t) => t.id === item.typeIds[0]);
    const previous = itemTypes.find((t) => t.id === source.typeIds[0]);
    return current && previous ? [previous.name + ' → ' + current.name] : [];
  });
  if (skipped.length)
    next.warnings.push('Only in ' + name + ' · ' + skipped.join(', '));
  try {
    return {
      kind: 'guide' as const,
      next: verify(next),
      linked: name,
      mythics,
      starter: entry.name,
      watching,
      skipped,
      switchesWeapons,
      weaponChanges,
    };
  } catch (error) {
    return {
      kind: 'blocked' as const,
      linked: name,
      starter: entry.name,
      reason: (error as Error).message,
    };
  }
}
