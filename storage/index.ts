import { legacyAspectById } from '../data/aspect-catalog';
import type { Build, AffixChoice, Equipment } from '../types/index';
import {
  validJourney,
  validProgression,
  validWatch,
  trackableTalisman,
} from '../filter/progression';
import {
  legacyVersion,
  previousVersion,
  version,
  classes,
  slotsFor,
  stages,
  validSlotStage,
} from '../data/index';
export function parseConfig(raw: string): Build {
  if (raw.length > 1000000) throw Error('Build configuration is too large.');
  const b = JSON.parse(raw);
  if (b && !validProgression(b.highlighting))
    throw Error('Invalid match highlight settings.');
  if (
    !b ||
    b.format !== 1 ||
    typeof b.id !== 'string' ||
    typeof b.name !== 'string' ||
    [...b.name].length > 200 ||
    typeof b.season !== 'string' ||
    typeof b.preset !== 'string' ||
    (b.source !== undefined && typeof b.source !== 'string') ||
    (b.variant !== undefined && typeof b.variant !== 'string') ||
    !validJourney(b.journey) ||
    !classes.includes(b.class) ||
    typeof b.weaponMode !== 'string' ||
    (b.unmatched !== undefined && typeof b.unmatched !== 'string') ||
    (b.restoredFrom !== undefined &&
      (typeof b.restoredFrom?.preset !== 'string' ||
        (b.restoredFrom.unmatched !== undefined &&
          typeof b.restoredFrom.unmatched !== 'string'))) ||
    !Array.isArray(b.equipment) ||
    b.equipment.length > 22 ||
    b.equipment.length === 0 ||
    !Array.isArray(b.warnings) ||
    !b.warnings.every((w: unknown) => typeof w === 'string') ||
    (b.protectGA !== undefined && typeof b.protectGA !== 'boolean') ||
    (b.hideLowRarity !== undefined && typeof b.hideLowRarity !== 'boolean') ||
    (b.protectCodex !== undefined && typeof b.protectCodex !== 'boolean') ||
    (b.categories !== undefined &&
      (!b.categories ||
        typeof b.categories !== 'object' ||
        Array.isArray(b.categories) ||
        !Object.values(b.categories).every((v) =>
          ['show', 'dim', 'hide'].includes(String(v)),
        )))
  )
    throw Error(
      'This is not a Sanctum build configuration. Native filter codes use a different format.',
    );
  if (
    b.colors !== undefined &&
    (!b.colors ||
      typeof b.colors !== 'object' ||
      Array.isArray(b.colors) ||
      !Object.entries(b.colors).every(
        ([key, value]) =>
          [
            'mythic',
            'unique',
            'legendary',
            'greater',
            'charm',
            'seal',
          ].includes(key) &&
          typeof value === 'string' &&
          /^#[0-9a-f]{6}$/i.test(value),
      ))
  )
    throw Error('Invalid drop label colors.');
  if (b.variants !== undefined) {
    const variants: NonNullable<Build['variants']> = b.variants;
    if (
      !variants ||
      !Array.isArray(variants.entries) ||
      variants.entries.length < 2 ||
      variants.entries.length > 20 ||
      (variants.shared !== undefined &&
        (!Array.isArray(variants.shared) ||
          variants.shared.length > b.equipment.length ||
          !variants.shared.every(
            (s) =>
              s && typeof s.slot === 'string' && [16, 32].includes(s.rarity),
          ))) ||
      typeof variants.activeId !== 'string' ||
      !variants.entries.some((v) => v?.id === variants.activeId && v.build)
    )
      throw Error('Invalid build variants.');
    const ids = new Set();
    variants.entries = variants.entries.map((v) => {
      if (
        !v ||
        typeof v.id !== 'string' ||
        ids.has(v.id) ||
        typeof v.name !== 'string' ||
        v.name.length > 200 ||
        (v.error !== undefined && typeof v.error !== 'string') ||
        (!v.build && !v.error) ||
        v.build?.variants !== undefined
      )
        throw Error('Invalid variant snapshot.');
      ids.add(v.id);
      return {
        ...v,
        ...(v.build ? { build: parseConfig(JSON.stringify(v.build)) } : {}),
      };
    });
  }
  for (const s of b.equipment) {
    if (
      !s ||
      typeof s.slot !== 'string' ||
      !validWatch(b, s) ||
      !validSlotStage(b, s) ||
      (s.baseSelected !== undefined && typeof s.baseSelected !== 'boolean') ||
      (s.setId !== undefined && !Number.isInteger(s.setId)) ||
      !Number.isInteger(s.rarity) ||
      (s.aspectId !== undefined && !Number.isInteger(s.aspectId)) ||
      (s.quality !== undefined &&
        !['unique', 'mythic', 'either'].includes(s.quality)) ||
      typeof s.enabled !== 'boolean' ||
      (s.paused !== undefined && (s.paused !== true || s.enabled)) ||
      (s.obtained !== undefined && s.obtained !== true) ||
      (s.linkedTarget !== undefined && s.linkedTarget !== true) ||
      (s.behavior !== undefined &&
        !['highlight', 'only'].includes(s.behavior)) ||
      !Array.isArray(s.typeIds) ||
      !s.typeIds.every(Number.isInteger) ||
      !Array.isArray(s.specificIds) ||
      !s.specificIds.every(Number.isInteger) ||
      (s.alternatives !== undefined && typeof s.alternatives !== 'boolean') ||
      !Array.isArray(s.affixes) ||
      s.affixes.length > 15 ||
      !s.affixes.every(
        (a: AffixChoice) =>
          a &&
          Number.isInteger(a.id) &&
          typeof a.greater === 'boolean' &&
          (a.equivalent === undefined || typeof a.equivalent === 'boolean') &&
          (a.mode === undefined ||
            ['required', 'preferred', 'ignored'].includes(a.mode)),
      ) ||
      !Array.isArray(s.unresolved) ||
      !s.unresolved.every((x: unknown) => typeof x === 'string') ||
      ((s.linkedTarget || (s.obtained && !trackableTalisman(s))) &&
        (!s.specificIds.length || ![16, 32, 48].includes(s.rarity))) ||
      !Number.isInteger(s.minimum) ||
      !Number.isInteger(s.greater) ||
      (s.minGreater !== undefined &&
        (!Number.isInteger(s.minGreater) ||
          s.minGreater < 0 ||
          s.minGreater > 4)) ||
      typeof s.ancestral !== 'boolean' ||
      ![0, 2].includes(s.action) ||
      (s.minPower !== undefined &&
        (!Number.isInteger(s.minPower) ||
          s.minPower < 0 ||
          s.minPower > 9999)) ||
      (s.priority !== undefined &&
        (!Number.isInteger(s.priority) ||
          s.priority < 0 ||
          s.priority > 100)) ||
      (s.notes !== undefined &&
        (!Array.isArray(s.notes) ||
          !s.notes.every((n: unknown) => typeof n === 'string')))
    )
      throw Error('The build contains an invalid equipment card.');
  }
  if (b.dataVersion === legacyVersion || b.dataVersion === previousVersion) {
    const oldBonuses = new Map<number, string>([
      [2568423, 'Weapon Swap Damage'],
      [2568471, 'Damage during Call of the Ancients'],
      [2581730, 'Armor as a Werebear'],
      [2581746, 'Armor as a Werewolf'],
      [2581774, 'Damage while Fortified'],
      [2581782, 'Ranks to Wolves'],
      [2590222, 'Damage against Burning enemies'],
      [2597368, 'Damage after Blood Orb pickup'],
      [2597401, 'Damage against Cursed enemies'],
      [2602742, 'Damage from Behind'],
    ]);
    if (b.dataVersion === legacyVersion)
      for (const [id, name] of [
        [2581776, 'Rush of the Red Wolf Moon set bonus'],
        [2581780, 'Ranks to Ravens'],
        [2581784, 'Ranks to Poison Creeper'],
      ] as const)
        oldBonuses.set(id, name);
    for (const slot of b.equipment as Equipment[]) {
      const retired = slot.aspectId && legacyAspectById(slot.aspectId);
      if (retired) {
        (slot.notes ??= []).push(
          (retired.legacy ? 'Legacy: ' : 'Unverified: ') + retired.name,
        );
        delete slot.aspectId;
      }
      // Earlier imports stored only a set ID, not the charm name. A manual
      // selection and an incorrect item association cannot be told apart.
      if (
        slot.setId &&
        [2294566, 2294656, 2294659, 2294662, 2296936, 2297198].includes(
          slot.setId,
        ) &&
        (b.source || slot.setId === 2296936 || slot.setId === 2297198)
      ) {
        slot.unresolved.push(
          'Charm set mapping changed. Check the set or reimport the build.',
        );
      }
      const before = slot.affixes.length;
      slot.affixes = slot.affixes.filter((a) => {
        const old = oldBonuses.get(a.id);
        if (!old) return true;
        const note =
          old +
          ' (former Seal ID ' +
          a.id +
          ', ' +
          (a.greater ? 'Greater, ' : '') +
          (a.mode ?? 'preferred') +
          ')';
        if (a.mode === 'ignored') (slot.notes ??= []).push(note);
        else
          slot.unresolved.push('Season 16 changed this bonus. Review ' + note);
        return false;
      });
      if (slot.affixes.length !== before) {
        slot.minimum = Math.min(slot.minimum, slot.affixes.length);
        slot.greater = Math.min(slot.greater, slot.affixes.length);
      }
    }
    b.dataVersion = version;
  }
  if (b.dataVersion !== version)
    throw Error(
      'This configuration uses a different game data version. Export from the matching Sanctum version.',
    );
  for (const slot of slotsFor(b.class, b.weaponMode).filter((s) =>
    /Charm|Seal/.test(s.slot),
  )) {
    if (!b.equipment.some((s: Equipment) => s.slot === slot.slot))
      b.equipment.push(slot);
  }
  const stage = stages.find((s) => s.id === b.stage);
  if (b.stage !== undefined && !stage)
    throw Error('Unknown progression stage.');
  if (!stage && stages.some((s) => s.label === b.preset))
    throw Error('Missing progression stage.');
  const knownPreset = stage
    ? stage.label === b.preset
    : ['Loose', 'Upgrade Hunting', 'Endgame', 'Best-in-Slot'].includes(
        b.preset,
      );
  if (!knownPreset || !['show', 'hide', 'dim'].includes(b.unmatched)) {
    b.restoredFrom = {
      preset: b.preset,
      ...(b.unmatched !== undefined && { unmatched: b.unmatched }),
    };
    if (!knownPreset) b.preset = stage?.label ?? 'Loose';
    b.unmatched = 'show';
    b.warnings.push(
      'Unrecognized filter settings restored with Show. Original settings are in the build backup.',
    );
  }
  return b;
}
export const download = (
  name: string,
  content: string,
  type = 'text/plain',
) => {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name.replace(/[^a-z0-9_.-]/gi, '-');
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};
export function saveCurrent(
  b: Build,
  baseline: Build,
  quick = false,
  choosing = false,
) {
  localStorage.setItem(
    'sanctum.current',
    JSON.stringify({
      build: b,
      baseline,
      quick: quick || undefined,
      choosing: (quick && choosing) || undefined,
    }),
  );
}
