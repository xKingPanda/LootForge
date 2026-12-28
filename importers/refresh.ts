import { applyStage, hasTarget } from '../data/index';
import type { Build, Equipment } from '../types/index';
import { namedOnly } from '../filter/upgrade';
import { localProfile, shareGear } from '../filter/shared-gear';
import { seasonStart, suggestSeasonStart } from '../filter/season-start';
import { switchVariant, variantSnapshot } from './variants';

function source(link?: string) {
  if (!link || !URL.canParse(link)) return;
  const u = new URL(link);
  if (
    u.protocol !== 'https:' ||
    u.username ||
    u.password ||
    u.port ||
    u.pathname === '/'
  )
    return;
  u.hostname = u.hostname.replace(/^www\./, '');
  u.pathname = u.pathname.replace(/\/$/, '');
  u.searchParams.sort();
  return u.href;
}

function profiles(b: Build) {
  if (!b.variants) return [{ name: b.variant || '', build: b, active: true }];
  const { entries, activeId } = b.variants;
  return entries.map((v) => ({
    name: v.name,
    build: v.id === activeId ? b : v.build,
    active: v.id === activeId,
  }));
}
function nameKey(name: string) {
  return name.trim().toLowerCase();
}

// Maxroll profile IDs are positions. Only a unique name on both sides
// identifies a profile after a reorder.
function indexOfProfile(list: ReturnType<typeof profiles>, name: string) {
  const key = nameKey(name);
  const i = list.findIndex((v) => nameKey(v.name) === key);
  if (i < 0 || list.some((v, j) => j !== i && nameKey(v.name) === key))
    return -1;
  return i;
}

export function matchingRefreshProfiles(previous: Build, refreshed: Build) {
  const link = source(previous.source);
  if (!link || source(refreshed.source) !== link) return [];
  const before = profiles(previous);
  const after = profiles(refreshed);
  return after.flatMap(({ name, build: next }) => {
    const prior = before[indexOfProfile(before, name)]?.build;
    if (
      !prior ||
      !next ||
      indexOfProfile(after, name) < 0 ||
      nameKey(prior.variant ?? '') !== nameKey(name) ||
      nameKey(next.variant ?? '') !== nameKey(name) ||
      source(prior.source) !== link ||
      source(next.source) !== link ||
      prior.class !== next.class ||
      prior.dataVersion !== next.dataVersion ||
      prior.season !== next.season
    )
      return [];
    return [{ prior, next }];
  });
}

function sameIds(a: number[], b: number[]) {
  return a.length === b.length && a.every((id) => b.includes(id));
}
function sameItem(a: Equipment, b: Equipment) {
  return (
    sameIds(a.typeIds, b.typeIds) &&
    sameIds(a.specificIds, b.specificIds) &&
    a.setId === b.setId &&
    a.quality === b.quality
  );
}
function sameWatch(a: Equipment['watch'], b: Equipment['watch']) {
  return a && b
    ? a.rarity === b.rarity &&
        sameIds(a.typeIds, b.typeIds) &&
        sameIds(a.specificIds, b.specificIds)
    : a === b;
}
function supportsGoal(goal: Equipment, rarity: number) {
  const required = goal.rarity | (goal.watch?.rarity ?? 0);
  return (
    rarity === required ||
    (goal.obtained && rarity === 48 && (required === 16 || required === 32))
  );
}
function fingerprint(s: Equipment) {
  return JSON.stringify([
    s.enabled,
    s.typeIds,
    s.specificIds,
    s.setId,
    s.quality,
    s.aspectId,
    s.baseSelected,
    s.affixes.map((a) => [a.id, a.greater, a.equivalent]),
    s.alternatives,
    s.unresolved,
  ]);
}

function mergeProfile(
  old: Build,
  fresh: Build,
  baseline: Build | undefined,
  report: (message: string) => void,
) {
  const stage = old.stage!;
  const input = variantSnapshot(fresh);
  let review = false;
  const changed = (msg: string) => {
    review = true;
    report(msg);
  };
  if (old.season !== fresh.season)
    changed('Season changed from ' + old.season + ' to ' + fresh.season + '.');
  if (old.weaponMode !== fresh.weaponMode) changed('Weapon layout changed.');
  if (baseline && old.name !== baseline.name) input.name = old.name;
  input.colors = structuredClone(old.colors);
  input.highlighting = structuredClone(old.highlighting);

  const keep = new Map<string, Partial<Equipment>>();
  for (const prior of old.equipment) {
    const item = input.equipment.find((s) => s.slot === prior.slot);
    const original = baseline?.equipment.find((s) => s.slot === prior.slot);
    const label = prior.slot + ' · ';
    const personal = prior.paused || prior.obtained;
    const identity: Equipment =
      prior.obtained &&
      !prior.linkedTarget &&
      item &&
      supportsGoal(prior, item.rarity)
        ? {
            ...prior,
            watch: undefined,
            rarity: item.rarity,
            quality: item.quality,
          }
        : prior;
    const watchChanged = !sameWatch(identity.watch, item?.watch);
    if (watchChanged)
      changed(
        label +
          (item?.watch
            ? 'Linked target changed. Check its new item.'
            : 'Linked target no longer available.'),
      );
    if (!item || !item.enabled || !hasTarget(item)) {
      if ((prior.enabled || prior.paused) && hasTarget(prior))
        changed(
          label + 'Target missing. Check the previous build for its settings.',
        );
      continue;
    }
    if (
      (!prior.enabled && !prior.paused) ||
      !hasTarget(prior) ||
      !sameItem(identity, item)
    ) {
      changed(label + 'New or different target. Using guide settings.');
      continue;
    }
    const sameSource =
      original &&
      sameItem(original, identity) &&
      fingerprint(original) === fingerprint(item) &&
      old.season === fresh.season;
    if (
      personal &&
      (old.season !== fresh.season ||
        old.dataVersion !== fresh.dataVersion ||
        watchChanged ||
        (identity.specificIds.length && identity.rarity !== item.rarity) ||
        (!sameSource &&
          fingerprint({ ...identity, enabled: true }) !== fingerprint(item)))
    ) {
      changed(
        label +
          'Guide target changed. Using the new target until you review it.',
      );
      continue;
    }
    item.stageOverride = prior.stageOverride;
    if (prior.behavior === 'highlight') item.behavior = 'highlight';
    item.minPower = prior.minPower;
    item.priority = prior.priority;
    // Keep reviewed and manually edited stats if the source target did
    // not change. New notes still come from the fresh guide.
    if (sameSource || personal) {
      const edited = structuredClone(prior);
      if (watchChanged) {
        if (item.watch) edited.watch = item.watch;
        else delete edited.watch;
      }
      const notes = new Set([
        ...(item.notes || []),
        ...(prior.notes || []).filter((n) => !original?.notes?.includes(n)),
      ]);
      if (notes.size) edited.notes = [...notes];
      else delete edited.notes;
      keep.set(item.slot, edited);
      continue;
    }
    const sameStats = sameIds(
      prior.affixes.map((a) => a.id),
      item.affixes.map((a) => a.id),
    );
    if (
      !sameStats ||
      prior.alternatives !== item.alternatives ||
      item.unresolved.length ||
      prior.unresolved.length ||
      prior.aspectId !== item.aspectId
    )
      changed(
        label +
          'Guide requirements changed or need review. Check the new targets.',
      );
    for (const stat of item.affixes) {
      const choice = prior.affixes.find((a) => a.id === stat.id);
      if (!choice) continue;
      const originalStat = original?.affixes.find((a) => a.id === stat.id);
      if (!originalStat || choice.greater !== originalStat.greater)
        stat.greater = choice.greater;
      else if (stat.greater !== choice.greater)
        changed(label + 'Guide changed a Greater Affix preference.');
      if (choice.mode === 'ignored') stat.mode = 'ignored';
    }
    if (sameStats && !item.unresolved.length && !prior.unresolved.length) {
      const edited = {
        minimum: prior.minimum,
        minGreater: prior.minGreater,
        greater: prior.greater,
        ancestral: prior.ancestral,
        rarity: prior.rarity,
      };
      keep.set(item.slot, edited);
    }
  }
  const merged = applyStage(input, stage, review ? 'show' : old.unmatched);
  for (const item of merged.equipment) {
    const edited = keep.get(item.slot);
    if (edited) Object.assign(item, edited);
    const prior = old.equipment.find((s) => s.slot === item.slot);
    if (!prior?.enabled || !sameItem(prior, item)) continue;
    for (const stat of item.affixes) {
      if (prior.affixes.some((a) => a.id === stat.id && a.mode === 'required'))
        stat.mode = 'required';
    }
  }
  if (review && old.unmatched !== 'show')
    report('Other gear reset to Show for review.');
  return merged;
}

function rebuildSeasonProfiles(previous: Build, fresh: Build) {
  let updated = fresh;
  for (const { build: prior } of profiles(previous)) {
    if (!prior?.journey) continue;
    const { linked, starter } = prior.journey;
    const index = indexOfProfile(profiles(fresh), linked);
    const entry = fresh.variants?.entries[index];
    const conflict =
      'The guide changed its starting or linked gear. Import a separate copy to review it. Your current targets are unchanged.';
    if (fresh.variants && (!entry?.build || index < 0)) throw Error(conflict);
    const linkedBuild = applyStage(
      entry ? switchVariant(fresh, entry.id) : fresh,
      'starter',
    );
    if (
      prior.class !== linkedBuild.class ||
      linkedBuild.season !== prior.season
    )
      throw Error(conflict);
    const only = prior.equipment.filter((s) => s.linkedTarget || namedOnly(s));
    let active: Build;
    if (starter) {
      const plan = seasonStart(linkedBuild);
      if (plan?.kind !== 'guide' || nameKey(plan.starter) !== nameKey(starter))
        throw Error(conflict);
      active = plan.next;
    } else {
      const slots = prior.equipment
        .filter((s) => (s.watch && !s.obtained) || only.includes(s))
        .map((s) => s.slot);
      if (!slots.length) throw Error(conflict);
      active = suggestSeasonStart(linkedBuild, slots);
    }
    const next = variantSnapshot(active);
    for (const goal of only) {
      const i = next.equipment.findIndex((s) => s.slot === goal.slot);
      const target = next.equipment[i]?.watch;
      if (
        !target ||
        !sameIds(target.specificIds, goal.specificIds) ||
        !sameIds(target.typeIds, goal.typeIds) ||
        !supportsGoal(goal, target.rarity)
      )
        throw Error(conflict);
      const restored = structuredClone(goal);
      restored.enabled = true;
      delete restored.paused;
      next.equipment[i] = restored;
    }
    if (!starter) {
      const choices = active.variants!;
      updated = {
        ...active,
        variants: {
          ...choices,
          entries: choices.entries.map((e) =>
            e.id === choices.activeId ? { ...e, build: next } : e,
          ),
        },
        ...next,
      };
    } else {
      const choices = updated.variants!;
      updated = {
        ...updated,
        variants: {
          ...choices,
          entries: choices.entries.map((e) =>
            e.id === active.variants!.activeId ? { ...e, build: next } : e,
          ),
        },
      };
      if (choices.activeId === active.variants!.activeId)
        updated = { ...updated, ...next };
    }
  }
  return updated;
}

export function refreshBuild(
  previous: Build,
  fresh: Build,
  baseline?: Build,
): { build: Build; notes: string[] } {
  const link = source(previous.source);
  if (!link || source(fresh.source) !== link)
    throw Error('Refresh requires the same public guide link.');
  if (!previous.stage)
    throw Error('Choose a gear stage before refreshing this guide.');
  previous = localProfile(previous);
  fresh = rebuildSeasonProfiles(previous, fresh);
  const before = profiles(previous),
    after = profiles(fresh);
  const original =
    source(baseline?.source) === link && baseline ? profiles(baseline) : [];
  const selected = before.find((v) => v.active);
  if (!selected) throw Error('The active variant is missing.');
  const active = indexOfProfile(after, selected.name);
  if (
    indexOfProfile(before, selected.name) < 0 ||
    active < 0 ||
    !after[active].build
  )
    throw Error(
      'The selected variant is missing or ambiguous. Import the guide separately to choose a variant.',
    );
  const current = after[active].build!;
  if (!current.class || current.class !== previous.class)
    throw Error('The guide class changed. Import it separately.');
  if (!current.equipment.some((s) => s.enabled && hasTarget(s)))
    throw Error('No equipment found in the refreshed variant.');
  const notes = new Set<string>();
  const merged = after.map(({ name, build }) => {
    const report = (s: string) => notes.add(name ? name + ' · ' + s : s);
    const prior = before[indexOfProfile(before, name)]?.build;
    if (
      !build ||
      !prior ||
      indexOfProfile(after, name) < 0 ||
      prior.class !== build.class
    ) {
      report(
        'Variant new, unavailable or ambiguous. Previous settings were not transferred.',
      );
      return build
        ? applyStage(variantSnapshot(build), 'starter', 'show')
        : undefined;
    }
    if (!prior.stage) return variantSnapshot(build);
    return mergeProfile(
      prior,
      build,
      original[indexOfProfile(original, name)]?.build,
      report,
    );
  });
  for (const v of before)
    if (indexOfProfile(after, v.name) < 0)
      notes.add(
        v.name + ' · Variant removed or ambiguous. Keep the previous copy.',
      );
  const build = merged[active]!;
  if (fresh.variants)
    build.variants = {
      activeId: fresh.variants.entries[active].id,
      entries: fresh.variants.entries.map((v, i) => ({
        ...v,
        build: merged[i] ? variantSnapshot(merged[i]) : undefined,
      })),
    };
  return { build: shareGear(build), notes: [...notes] };
}
