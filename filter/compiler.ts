import { rollLimit } from '../filter/roll-limit';
import { colorFor } from './colors';
import {
  allocatePickups,
  pickupHighlights,
  type PickupBonuses,
} from './allocation';
import { isPickupMode, pickupColors } from './pickup';
import { mobaEquivalents } from '../data/moba-season';
import { requiresStarredGA } from './target-policy';
import {
  expandHighlights,
  hasSealRequirements,
  validJourney,
  validWatch,
  validProgression,
  type SlotBonuses,
} from './progression';
import { optimize } from './optimizer';
import { horadricWarning, seasonalBuild } from './seasonal';
import { validatedCode } from './codec';
import type { Build, Condition, Rule, NativeFilter } from '../types/index';
import {
  validTargetAffix,
  validSlotStage,
  itemTypeException,
  stages,
  itemTypes,
  uniques,
  classes,
  version,
  slotsFor,
  hasBaseTarget,
  hasTarget,
  talismanSets,
} from '../data/index';
export const condition = (
  type: number,
  ids: number[] = [],
  value1?: number,
  greater: number[] = [],
): Condition => ({
  type,
  ids,
  greater,
  ...(value1 === undefined ? {} : { value1 }),
});
export function hasGearTarget(b: Build) {
  return hasEquipmentTarget(seasonalBuild(b));
}
function hasEquipmentTarget(b: Build) {
  return b.equipment.some(
    (s) => s.enabled && hasTarget(s) && !/Charm|Seal/.test(s.slot),
  );
}
export function validateBuild(b: Build) {
  const errors: string[] = [];
  if (b.stage !== undefined) {
    if (
      !stages.some((s) => s.id === b.stage && s.label === b.preset) ||
      !b.protectGA ||
      !b.protectCodex ||
      b.hideLowRarity ||
      Object.values(b.categories || {}).includes('hide') ||
      b.equipment.some((s) => s.behavior === 'only')
    )
      errors.push('Reapply a progression stage to restore its safety rules.');
    if (b.unmatched === 'hide' && !hasEquipmentTarget(b))
      errors.push('Add an equipment target before hiding unmatched gear.');
  }
  if (!validProgression(b.highlighting))
    errors.push('Choose valid match highlight levels and colors.');
  if (!validJourney(b.journey)) errors.push('Choose a valid linked setup.');
  if (b.format !== 1 || b.dataVersion !== version)
    errors.push(
      'This build uses a different data version. Review it against the bundled game data.',
    );
  if (!classes.includes(b.class)) errors.push('Choose a supported class.');
  if (Array.from(b.name).length > 200)
    errors.push('Use a build name up to 200 characters.');
  if (
    b.colors &&
    !Object.entries(b.colors).every(
      ([k, v]) =>
        ['mythic', 'unique', 'legendary', 'greater', 'charm', 'seal'].includes(
          k,
        ) &&
        typeof v === 'string' &&
        /^#[0-9a-f]{6}$/i.test(v),
    )
  )
    errors.push('Choose valid six-digit drop label colors.');
  const validSlots = slotsFor(b.class, b.weaponMode);
  const seen = new Set<string>();
  for (const s of b.equipment) {
    if (seen.has(s.slot)) errors.push('Duplicate equipment slot: ' + s.slot);
    seen.add(s.slot);
    if (!validWatch(b, s, validSlots))
      errors.push('Check the linked item and its rarity for ' + s.slot + '.');
    if (!validSlotStage(b, s))
      errors.push(s.slot + ': choose a valid equipment stage.');
    if (!s.enabled || !hasBaseTarget(s)) continue;
    if (s.behavior !== undefined && !['highlight', 'only'].includes(s.behavior))
      errors.push(s.slot + ': choose a supported match behavior.');
    if (
      s.minGreater !== undefined &&
      (!Number.isInteger(s.minGreater) || s.minGreater < 0 || s.minGreater > 4)
    )
      errors.push(s.slot + ': Greater Affix count must be between 0 and 4.');
    if (
      s.setId !== undefined &&
      (!s.slot.startsWith('Charm ') ||
        !talismanSets.some(
          (t) =>
            t.id === s.setId &&
            (!t.classes.length ||
              t.classes.includes('All') ||
              t.classes.includes(b.class)),
        ))
    )
      errors.push(s.slot + ': choose a valid charm set for your class.');

    const valid = validSlots.find((x) => x.slot === s.slot);
    if (!valid) errors.push(s.slot + ': incompatible equipment layout.');
    if (!s.typeIds.length)
      errors.push(s.slot + ': select a compatible item type.');
    if (
      !s.alternatives &&
      s.affixes.filter((a) => a.greater && a.mode !== 'ignored').length > 4
    )
      errors.push(s.slot + ': at most 4 Greater affixes can be required.');
    if (
      s.typeIds.some(
        (id) =>
          !valid?.typeIds.includes(id) && !itemTypeException(s, b.class, id),
      )
    )
      errors.push(s.slot + ': incompatible item type.');
    if (
      b.preset === 'Best-in-Slot' &&
      s.slot.startsWith('Charm ') &&
      !s.specificIds.length &&
      (!s.setId || !s.affixes.some((a) => a.mode !== 'ignored'))
    )
      errors.push(
        s.slot +
          ': choose a specific Unique, or a charm set with desired affixes, for Best-in-Slot.',
      );
    if (s.unresolved.length)
      errors.push(
        s.slot + ': review unresolved imported requirements before generating.',
      );
    if (![1, 2, 4, 8, 12, 16, 32, 48, 64].includes(s.rarity))
      errors.push(s.slot + ': unsupported rarity.');
    if (s.affixes.length > 15)
      errors.push(s.slot + ': at most 15 affixes are supported.');
    if (
      s.affixes
        .filter((a) => a.mode !== 'ignored')
        .some((a) => !validTargetAffix(a.id, s, b.class))
    )
      errors.push(
        s.slot + ': an affix cannot be mapped to this item category or class.',
      );
    for (const a of s.affixes.filter((a) => a.equivalent)) {
      const alternatives = mobaEquivalents[a.id];
      if (
        s.slot !== 'Seal' ||
        !alternatives?.length ||
        alternatives.some(
          (id) =>
            !validTargetAffix(id, s, b.class) ||
            s.affixes.some((other) => other.id === id),
        )
      )
        errors.push(
          s.slot + ': invalid or overlapping Seal stat alternatives.',
        );
    }
    if (new Set(s.affixes.map((a) => a.id)).size !== s.affixes.length)
      errors.push(s.slot + ': duplicate affixes.');
    if (
      !Number.isInteger(s.minimum) ||
      s.minimum < 0 ||
      s.minimum > s.affixes.filter((a) => a.mode !== 'ignored').length ||
      s.minimum > rollLimit(s)
    )
      errors.push(
        s.slot +
          ': minimum matches must be between 0 and ' +
          Math.min(rollLimit(s), s.affixes.length) +
          '.',
      );
    if (
      !Number.isInteger(s.greater) ||
      s.greater < 0 ||
      s.greater > s.affixes.filter((a) => a.mode !== 'ignored').length ||
      s.greater > 4
    )
      errors.push(s.slot + ': invalid desired Greater Affix count.');
    if (
      s.specificIds.length &&
      !uniques.some(
        (u) =>
          s.specificIds.every((id) => u.ids.includes(id)) &&
          s.typeIds.includes(u.typeId!),
      )
    )
      errors.push(s.slot + ': the selected Unique is incompatible.');
    if (
      s.minPower !== undefined &&
      (!Number.isInteger(s.minPower) || s.minPower < 0 || s.minPower > 9999)
    )
      errors.push(
        s.slot + ': item power must be a whole number between 0 and 9999.',
      );
    if (s.affixes.filter((a) => a.mode === 'required').length > 4)
      errors.push(s.slot + ': no more than four affixes can be required.');
  }
  return [...new Set(errors)];
}
function combinations(a: number[], n: number): number[][] {
  if (n === 0) return [[]];
  if (n > a.length) return [];
  return a.flatMap((x, i) =>
    combinations(a.slice(i + 1), n - 1).map((c) => [x, ...c]),
  );
}
function equivalentTargets(
  target: Parameters<typeof expandHighlights>[1][number],
) {
  let choices = [target];
  for (const a of target.slot.affixes.filter(
    (a) => a.equivalent && a.mode !== 'ignored',
  )) {
    choices = choices.flatMap((t) => [
      t,
      ...mobaEquivalents[a.id].map((id) => {
        const replace = (n: number) => (n === a.id ? id : n);
        return {
          ...t,
          slot: {
            ...t.slot,
            affixes: t.slot.affixes.map((x) => ({ ...x, id: replace(x.id) })),
          },
          rule: {
            ...t.rule,
            conditions: t.rule.conditions.map((c) =>
              c.type === 6 || c.type === 7
                ? {
                    ...c,
                    ids: c.ids.map(replace),
                    greater: c.greater.map(replace),
                  }
                : c,
            ),
          },
        };
      }),
    ]);
  }
  return choices;
}
function compileRules(
  b: Build,
  validation: string[],
  options?: {
    optimize?: boolean;
    levels?: number[];
    extra?: SlotBonuses;
    preferredHighlights?: boolean;
  },
): {
  filter: NativeFilter;
  errors: string[];
  merged: number;
  warnings: string[];
} {
  const categories: Record<string, 'show' | 'dim' | 'hide'> = {
    ...b.categories,
    ...(b.preset === 'Best-in-Slot' ? { Charm: 'hide' as const } : {}),
  };
  const filterName = Array.from(b.name.trim() || 'Sanctum filter')
    .slice(0, 30)
    .join('');
  const errors = [...validation],
    rules: Rule[] = [],
    warnings: string[] = [];
  if (errors.length)
    return {
      filter: {
        name: filterName,
        rules: [],
        unknown1: 3,
        unknown2: 3,
      },
      errors,
      merged: 0,
      warnings,
    };
  const add = (
    name: string,
    conditions: Condition[],
    visibility = 2,
    color = 0xff78c4ed,
  ) =>
    rules.push({
      name: Array.from(name).slice(0, 24).join(''),
      enabled: true,
      visibility,
      color,
      conditions,
    });
  const targets: Parameters<typeof expandHighlights>[1] = [];
  const pickup = isPickupMode(b);
  const bonuses: PickupBonuses = new Map();

  // Keep all Mythic Seals visible. Only an explicit Mythic Seal highlight can precede this guard.
  add(
    'Keep Mythic Seals',
    [
      condition(5, [itemTypes.find((t) => t.name === 'Horadric Seal')!.id]),
      condition(1, [], 32),
    ],
    0,
    colorFor(b, 'mythic'),
  );
  for (const { enabled, slot, watch } of b.equipment) {
    if (!enabled || !watch) continue;
    add(
      'Goal - ' + slot,
      [
        condition(5, watch.typeIds),
        condition(1, [], watch.rarity),
        condition(8, watch.specificIds),
      ],
      2,
      pickup
        ? pickupColors.named
        : colorFor(b, watch.rarity === 32 ? 'mythic' : 'unique'),
    );
  }
  const targetStart = rules.length;
  for (const s of [...b.equipment]
    .sort((a, z) => (z.priority || 0) - (a.priority || 0))
    .filter((s) => s.enabled)) {
    const active = s.affixes.filter((a) => a.mode !== 'ignored');
    if (!hasBaseTarget(s)) continue;
    if (s.slot === 'Seal' && !hasSealRequirements(s)) continue;
    const starred = active.filter((a) => a.greater).map((a) => a.id);
    const requireStarred = requiresStarredGA(b, s);
    const namedHighlight =
      pickup &&
      s.specificIds.length &&
      (s.behavior === 'highlight' || s.action === 2);
    for (const prefer of (options?.preferredHighlights !== false ||
      options.extra?.get(s.slot)?.preferred) &&
    !namedHighlight &&
    !requireStarred &&
    starred.length &&
    s.behavior !== 'only'
      ? [true, false]
      : [false]) {
      const alternativeGA =
        s.alternatives &&
        starred.length > rollLimit(s) &&
        (requireStarred || prefer);
      if (
        alternativeGA &&
        (s.greater || active.some((a) => a.mode === 'required'))
      ) {
        errors.push(
          s.slot +
            ': use a match count for starred alternatives or reduce the starred list.',
        );
        continue;
      }
      const marked =
        !alternativeGA && (requireStarred || prefer) ? starred : [];
      const mandatory = active
        .filter((a) => a.mode === 'required' || marked.includes(a.id))
        .map((a) => a.id);
      const unmarked = active
        .filter((a) => !marked.includes(a.id))
        .map((a) => a.id);
      const count = Math.max(0, s.greater - marked.length);
      const variants = combinations(unmarked, count);
      if (variants.length > 100) {
        errors.push(
          s.slot + ': too many Greater Affix alternatives. Reduce the pool.',
        );
        continue;
      }
      for (const ga of variants) {
        const greater = [...marked, ...ga];
        const required = [...new Set([...mandatory, ...ga])];
        if (required.length > rollLimit(s)) {
          errors.push(
            s.slot +
              (rollLimit(s) === 4
                ? ': these requirements need more than four affixes on one item.'
                : ': too many requirements for this Charm rarity.'),
          );
          continue;
        }
        const base = [
          condition(5, s.typeIds),
          condition(1, [], s.rarity),
          ...(s.ancestral ? [condition(2, [], 4)] : []),
          ...(s.minPower
            ? [{ ...condition(0, [], s.minPower), value2: 9999 }]
            : []),
        ];
        if (s.specificIds.length) base.push(condition(8, s.specificIds));
        if (s.setId) base.push(condition(9, [s.setId]));
        if (s.minGreater)
          base.push({ ...condition(4, [], s.minGreater), value3: 1 });
        const minimum = Math.min(
          active.length,
          Math.max(required.length, s.minimum || (active.length ? 1 : 0)),
        );
        if (minimum > 4) {
          errors.push(
            s.slot + ': at most four matching affixes can be required.',
          );
          continue;
        }
        if (alternativeGA && required.length) {
          errors.push(
            s.slot +
              ': Choose up to four starred stats before requiring individual matches.',
          );
          continue;
        }
        const alternatives = [base];
        if (required.length) {
          base.push(condition(6, required, required.length, greater));
          const extra = minimum - required.length;
          if (extra > 0)
            base.push(
              condition(
                7,
                active.filter((a) => !required.includes(a.id)).map((a) => a.id),
                extra,
              ),
            );
        } else if (
          alternativeGA &&
          prefer &&
          active.length - starred.length >= minimum
        ) {
          const ordinary = active.filter((a) => !a.greater).map((a) => a.id);
          for (let stars = 1; stars < minimum; stars++)
            alternatives.push([
              ...base,
              condition(6, starred, stars, starred),
              condition(7, ordinary, minimum - stars),
            ]);
          base.push(condition(6, starred, minimum, starred));
        } else if (active.length)
          base.push(
            condition(
              6,
              active.map((a) => a.id),
              minimum,
              alternativeGA ? starred : [],
            ),
          );
        for (const conditions of alternatives) {
          add(
            (prefer
              ? 'Preferred GA - '
              : s.specificIds.length
                ? 'Target - '
                : greater.length || s.minGreater
                  ? 'Greater - '
                  : 'Upgrade - ') + s.slot,
            conditions,
            s.behavior === 'only'
              ? 0
              : s.behavior === 'highlight' || prefer
                ? 2
                : s.action,
            colorFor(
              b,
              prefer
                ? 'greater'
                : /Charm/.test(s.slot)
                  ? 'charm'
                  : s.slot === 'Seal'
                    ? 'seal'
                    : s.rarity === 32
                      ? 'mythic'
                      : [16, 48].includes(s.rarity)
                        ? 'unique'
                        : greater.length || s.minGreater
                          ? 'greater'
                          : 'legendary',
            ),
          );
          targets.push({
            rule: rules[rules.length - 1],
            slot: s,
            preferred: prefer,
          });
        }
      }
    }
  }
  rules.splice(
    targetStart,
    targets.length,
    ...(pickup
      ? pickupHighlights(
          targets.flatMap(equivalentTargets),
          options?.levels?.length === 0 ? undefined : bonuses,
        )
      : expandHighlights(
          b,
          targets.flatMap(equivalentTargets),
          options?.levels || [1, 2, 3, 4],
          options?.extra,
        )),
  );
  const sealType = itemTypes.find((t) => t.name === 'Horadric Seal')!.id;
  const sealHighlights = rules.filter(
    (rule) =>
      rule.visibility === 2 &&
      rule.conditions.some(
        (c) => c.type === 5 && c.ids.length === 1 && c.ids[0] === sealType,
      ) &&
      rule.conditions.some((c) => c.type === 1 && c.value1 === 32),
  );
  if (sealHighlights.length)
    rules.splice(
      0,
      rules.length,
      ...sealHighlights,
      ...rules.filter((rule) => !sealHighlights.includes(rule)),
    );
  // Targets always win before the shared item-type fallback. Rings, weapons and
  // Charms cannot be distinguished by inventory position in native filters.
  // A highlight override wins conflicting overrides for the same item type.
  const overrides = new Map<number, 'highlight' | 'only'>();
  for (const s of b.equipment.filter(
    (s) =>
      s.enabled &&
      (hasBaseTarget(s) || s.behavior === 'highlight') &&
      s.behavior &&
      (s.slot !== 'Seal' || hasSealRequirements(s)),
  ))
    for (const id of s.typeIds)
      if (overrides.get(id) !== 'highlight') overrides.set(id, s.behavior!);
  for (const behavior of ['highlight', 'only'] as const) {
    const ids = [...overrides]
      .filter(([, v]) => v === behavior)
      .map(([id]) => id);
    if (ids.length)
      add(
        behavior === 'highlight'
          ? 'Show other target types'
          : 'Hide nonmatching targets',
        [condition(5, ids), condition(1, [], 95)],
        behavior === 'highlight' ? 0 : 3,
        0xff777777,
      );
  }
  const strict = b.preset === 'Endgame' || b.preset === 'Best-in-Slot';
  if (strict) {
    if (
      b.equipment.some(
        (s) => s.slot === 'Seal' && s.enabled && hasSealRequirements(s),
      )
    )
      add(
        b.preset === 'Best-in-Slot'
          ? 'Hide unmatched Seals'
          : 'Hide unmatched Rare Seals',
        [
          condition(5, [itemTypes.find((t) => t.name === 'Horadric Seal')!.id]),
          condition(1, [], b.preset === 'Best-in-Slot' ? 15 : 7),
        ],
        3,
        0xff777777,
      );
    add(
      'Hide unrelated Unique equipment',
      [
        condition(
          5,
          itemTypes
            .filter((t) =>
              ['Armor', 'Weapons', 'Accessories'].includes(t.category),
            )
            .map((t) => t.id),
        ),
        condition(1, [], 16),
      ],
      3,
      0xff777777,
    );
  }
  if (b.preset === 'Best-in-Slot')
    add(
      'Hide unmatched charms',
      [
        condition(5, [itemTypes.find((t) => t.name === 'Charm')!.id]),
        condition(1, [], 95),
      ],
      3,
      0xff777777,
    );
  if (b.colors?.mythic || b.colors?.unique) {
    for (let i = rules.length - 1; i >= 0; i--) {
      const r = rules[i];
      const rarity = r.conditions.find((c) => c.type === 1);
      if (rarity?.value1 === 48 && !/^\d affix(?:es)? - /.test(r.name)) {
        rules.splice(
          i,
          1,
          ...[16, 32].map((n) => ({
            ...r,
            color: r.name.startsWith('Preferred GA')
              ? r.color
              : colorFor(b, n === 32 ? 'mythic' : 'unique'),
            conditions: r.conditions.map((c) =>
              c === rarity ? { ...c, value1: n } : c,
            ),
          })),
        );
      }
    }
  }
  if (b.colors?.mythic || b.colors?.unique) {
    add('Mythic Uniques', [condition(1, [], 32)], 2, colorFor(b, 'mythic'));
    add('Uniques', [condition(1, [], 16)], 2, colorFor(b, 'unique'));
  } else add('Keep Uniques and Mythics', [condition(1, [], 48)], 0, 0xffcfafff);
  if (b.colors?.greater && b.protectGA)
    add(
      'Greater Affix color',
      [condition(1, [], 15), { ...condition(4, [], 1), value3: 1 }],
      2,
      colorFor(b, 'greater'),
    );
  for (const name of ['Charm', 'Horadric Seal']) {
    const key = name === 'Charm' ? 'charm' : 'seal';
    const t = itemTypes.find((t) => t.name === name);
    if (
      b.colors?.[key] &&
      t &&
      (!categories[name] || categories[name] === 'show')
    )
      add(name + ' color', [condition(5, [t.id])], 2, colorFor(b, key));
  }
  if (b.protectCodex)
    add('Keep Codex upgrades', [{ ...condition(3), value3: 1 }], 0);
  if (b.protectGA)
    add(
      'Keep any Greater Affix',
      [{ ...condition(4, [], 1), value3: 1 }],
      b.colors?.greater ? 2 : 0,
      colorFor(b, 'greater'),
    );
  for (const [name, action] of Object.entries(categories)) {
    if (name === 'Charm' && b.preset === 'Best-in-Slot') continue;
    const t = itemTypes.find(
      (t) => t.name === name && t.category === 'Special',
    );
    if (!t) {
      if (action !== 'show')
        errors.push(
          name +
            ': this category has no verified native identifier. Keep it visible.',
        );
      continue;
    }
    if (action !== 'show')
      add(
        name,
        [
          condition(5, [t.id]),
          ...(action === 'hide'
            ? [condition(1, [], name === 'Charm' ? 79 : 15)]
            : []),
        ],
        action === 'hide' ? 3 : 2,
        0xff777777,
      );
  }
  if (b.preset === 'Endgame')
    add(
      'Keep Ancestral Legendary upgrades',
      [
        condition(
          5,
          itemTypes
            .filter((t) =>
              ['Armor', 'Weapons', 'Accessories'].includes(t.category),
            )
            .map((t) => t.id),
        ),
        condition(1, [], 8),
        condition(2, [], 4),
      ],
      0,
      colorFor(b, 'legendary'),
    );
  if (b.hideLowRarity && b.unmatched !== 'hide') {
    const gear = itemTypes
      .filter((t) => ['Armor', 'Weapons', 'Accessories'].includes(t.category))
      .map((t) => t.id);
    add(
      'Hide Common and Magic',
      [condition(5, gear), condition(1, [], 3)],
      3,
      0xff777777,
    );
  }
  if (b.unmatched !== 'show') {
    const gear = itemTypes
      .filter((t) => ['Armor', 'Weapons', 'Accessories'].includes(t.category))
      .map((t) => t.id);
    rules.push({
      name:
        b.unmatched === 'hide'
          ? 'Hide unmatched equipment'
          : 'Dim unmatched equipment',
      enabled: true,
      visibility: b.unmatched === 'hide' ? 3 : 2,
      color: 0xff777777,
      conditions: [condition(5, gear), condition(1, [], 15)],
    });
  }
  const allocation = pickup
    ? allocatePickups(rules, bonuses, options?.optimize === false)
    : undefined;
  if (allocation) warnings.push(...allocation.warnings);
  const uniqueRules =
    allocation?.rules ??
    (options?.optimize === false ? rules : optimize(rules));
  const seasonal = horadricWarning(uniqueRules);
  if (seasonal) warnings.push(seasonal);
  const merged = allocation?.merged ?? rules.length - uniqueRules.length;
  if (uniqueRules.length > 25)
    errors.push(
      `Your filter needs ${uniqueRules.length} rules. Diablo IV allows 25. ` +
        (b.equipment.some((s) => s.enabled && s.watch)
          ? 'Keep the linked setup or choose fewer temporary targets. Linked goals and protection rules are still included.'
          : 'Use fewer match highlight levels, reduce Greater Affix alternatives, or simplify targets. No requirements were discarded.'),
    );
  if (!b.equipment.some((s) => s.enabled && hasTarget(s)))
    warnings.push(
      'No equipment targets yet. This valid filter applies only your safety and visibility choices.',
    );
  if (b.equipment.some((s) => s.affixes.some((a) => a.mode === 'ignored')))
    warnings.push(
      'Ignored affixes are excluded from matching; they do not forbid an item from having that affix.',
    );
  if (b.protectGA)
    warnings.push(
      b.equipment.some(
        (s) => s.enabled && hasTarget(s) && s.behavior === 'only',
      )
        ? 'Greater Affix protection applies outside item types set to Show only matches.'
        : 'Any Greater Affix item stays visible even when it misses your targets.',
    );
  return {
    filter: {
      name: filterName,
      rules: uniqueRules,
      unknown1: 3,
      unknown2: 3,
    },
    errors: [...new Set(errors)],
    merged,
    warnings,
  };
}

export function compileBasicHighlights(b: Build) {
  b = seasonalBuild(b);
  return compileRules(b, validateBuild(b), {
    preferredHighlights: false,
    levels: [],
  });
}

function bonusCandidates(
  b: Build,
  levels: number[],
  preferredHighlights: boolean,
) {
  const open = b.equipment
    .filter(
      (s) =>
        s.enabled &&
        !/Charm|Seal/.test(s.slot) &&
        (s.behavior === 'highlight' || s.action === 2) &&
        !s.greater &&
        !s.affixes.some((a) => a.equivalent),
    )
    .sort(
      (a, z) =>
        (z.priority ?? 0) - (a.priority ?? 0) ||
        Number(!!z.watch) - Number(!!a.watch) ||
        Number(!!z.stageOverride) - Number(!!a.stageOverride) ||
        Number(a.affixes.some((x) => x.greater)) -
          Number(z.affixes.some((x) => x.greater)),
    );
  type Bonus = { slot: string; kind: number | 'preferred' };
  const watched: Bonus[] = [],
    preferred: Bonus[] = [],
    strongest: Bonus[] = [],
    middle: Bonus[] = [];
  for (const s of open) {
    const active = s.affixes.filter((a) => a.mode !== 'ignored');
    const starred = active.filter((a) => a.greater).length;
    const slot = s.slot;
    if (
      !preferredHighlights &&
      starred &&
      !requiresStarredGA(b, s) &&
      (starred <= rollLimit(s) ||
        s.minimum === 1 ||
        active.length - starred < s.minimum)
    )
      preferred.push({ slot, kind: 'preferred' });
    if (s.specificIds.length) continue;
    const base = Math.max(
      1,
      s.minimum,
      active.filter((a) => a.mode === 'required').length,
    );
    const top = Math.min(4, active.length);
    if (!levels.includes(4) && top > base)
      (s.watch ? watched : strongest).push({ slot, kind: top });
    if (base < 2 && top > 2) middle.push({ slot, kind: 2 });
  }
  return [...watched, ...preferred, ...strongest, ...middle];
}

export function compile(b: Build, options?: { optimize?: boolean }) {
  return compileTargets(seasonalBuild(b), options);
}

// A pre-RC19 copy may still be in game. Only accept its exact old encoding.
export function matchesPreviousCode(b: Build, code: string, partial?: Build) {
  if (seasonalBuild(b) === b) return false;
  const prior = compileTargets(b);
  if (!partial)
    return !prior.errors.length && validatedCode(prior.filter) === code;
  if (!prior.errors.length) return false;
  const { errors, filter } = compileTargets(partial);
  return (
    !errors.length &&
    !filter.rules.some((r) => r.visibility === 3) &&
    filter.rules.some((r) => r.visibility === 2) &&
    validatedCode(filter) === code
  );
}

function compileTargets(b: Build, options?: { optimize?: boolean }) {
  const validation = validateBuild(b);
  if (isPickupMode(b)) {
    const result = compileRules(b, validation, options);
    const hasStrong = result.filter.rules.some(
      (rule) => rule.visibility === 2 && rule.color === pickupColors.strong,
    );
    return { ...result, highlightLevels: hasStrong ? [1, 2] : [1] };
  }
  const automatic =
    b.highlighting?.enabled !== false && !b.highlighting?.levels;
  const choices = automatic
    ? [[1, 2, 3, 4], [1, 2, 4], [1, 4], [1]]
    : [b.highlighting?.levels || [1, 2, 3, 4]];
  let levels = choices[0],
    result = compileRules(b, validation, { levels });
  for (const candidate of choices.slice(1)) {
    if (
      result.filter.rules.length <= 25 ||
      result.errors.some((e) => !e.startsWith('Your filter needs'))
    )
      break;
    levels = candidate;
    result = compileRules(b, validation, { levels });
  }
  let preferredHighlights = true;
  if (
    automatic &&
    result.filter.rules.length > 25 &&
    result.errors.every((e) => e.startsWith('Your filter needs'))
  ) {
    // Optional GA colors must not prevent exporting a valid upgrade filter.
    // The ordinary target rule has identical eligibility without this bonus tier.
    preferredHighlights = false;
    result = compileRules(b, validation, { levels, preferredHighlights });
  }
  let extra: SlotBonuses | undefined;
  if (
    automatic &&
    !levels.includes(2) &&
    !result.errors.length &&
    result.filter.rules.length < 25
  ) {
    const candidates = bonusCandidates(b, levels, preferredHighlights);
    // The optimizer may merge several bonuses into one rule. Retry with the
    // actual spare count and keep the last candidate that met the limit.
    let used = 0;
    for (
      let n = Math.min(candidates.length, 25 - result.filter.rules.length);
      n > used;
    ) {
      const selected: SlotBonuses = new Map();
      for (const { slot, kind } of candidates.slice(0, n)) {
        const item = selected.get(slot) ?? { levels: [], preferred: false };
        if (kind === 'preferred') item.preferred = true;
        else item.levels.push(kind);
        selected.set(slot, item);
      }
      const trial = compileRules(b, validation, {
        levels,
        preferredHighlights,
        extra: selected,
      });
      const spare = 25 - trial.filter.rules.length;
      if (spare < 0) {
        n += spare;
        continue;
      }
      extra = selected;
      result = trial;
      used = n;
      n = Math.min(candidates.length, n + spare);
    }
  }
  const fits = result.filter.rules.length <= 25;
  if (options?.optimize === false)
    result = compileRules(b, validation, {
      levels,
      extra,
      optimize: false,
      preferredHighlights,
    });
  if (!preferredHighlights)
    result.warnings.push(
      'Some bonus Greater Affix colors do not fit the 25-rule limit. Target highlights and visibility requirements are unchanged.',
    );
  if (automatic && levels.length < 4)
    result.warnings.push(
      extra
        ? 'Extra match colors fit for ' +
            [...extra.keys()].join(', ') +
            '. Other slots keep their required matches.'
        : `Match highlights use ${levels.join(', ')}-affix levels${fits ? ' to fit the 25-rule limit' : '; this filter still exceeds 25 rules'}. Matching and visibility requirements are unchanged.`,
    );
  return {
    ...result,
    highlightLevels: b.highlighting?.enabled === false ? [] : levels,
  };
}
