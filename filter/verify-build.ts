import { applyStage, stages, affixes, hasTarget } from '../data/index';
import type { Build } from '../types/index';
import { compile, hasGearTarget } from './compiler';
import { decode, validatedCode } from './codec';
import { targetSample } from './sample';
import { matches, type Drop } from './preview';
import { hasSealRequirements } from './progression';
import { rollLimit } from './roll-limit';

const extraRolls = ['Maximum Life', 'Armor', 'Movement Speed'].map(
  (name) => affixes.find((a) => a.name === name)!.id,
);
const visibility = ['show', 'dim', 'hide'] as const;
export function verifyBuild(build: Build) {
  const variants = build.variants?.entries ?? [
    { id: '', name: build.name, build },
  ];
  const errors = new Set<string>();
  const skipped: string[] = [];
  let excluded = 0;
  let passed = 0,
    protections = 0,
    targets = 0;
  for (const v of variants) {
    const b = v.id === build.variants?.activeId ? build : v.build;
    const fail = (message: string) => errors.add(v.name + ' · ' + message);
    if (!b) {
      fail(v.error || 'Missing variant');
      continue;
    }
    if (!b.equipment.some((s) => s.enabled && hasTarget(s))) {
      skipped.push(v.name + ' · No gear supplied');
      excluded += stages.length * visibility.length;
      continue;
    }
    const policies = hasGearTarget(b)
      ? visibility
      : visibility.filter((p) => p !== 'hide');
    if (policies.length < visibility.length) {
      skipped.push(v.name + ' · Talismans only. Hide unavailable.');
      excluded += stages.length;
    }
    const missing = b.equipment.filter((s) => s.enabled && s.unresolved.length);
    if (missing.length) {
      for (const s of missing) fail(s.slot + ' · ' + s.unresolved.join(', '));
      continue;
    }
    for (const stage of stages)
      for (const policy of policies) {
        try {
          const current = applyStage(b, stage.id, policy, {
            resetExceptions: true,
          });
          const full = compile(current);
          if (full.errors.length) throw Error(full.errors.join(' '));
          const rules = decode(validatedCode(full.filter)).rules;
          if (
            !rules.length ||
            (policy !== 'hide' && rules.some((r) => r.visibility === 3))
          )
            throw Error('Unexpected visibility or empty filter');
          const first = (drop: Drop) =>
            rules.find(
              (r) => r.enabled && r.conditions.every((c) => matches(c, drop)),
            );
          const slots = current.equipment.filter(
            (s) => s.enabled && hasTarget(s),
          );
          if (!slots.length) throw Error('No gear targets');
          for (const slot of slots) {
            const drop = targetSample(slot);
            for (const id of extraRolls) {
              if (drop.greater.length >= (slot.minGreater || 0)) break;
              if (!drop.affixes.includes(id)) {
                drop.affixes.push(id);
                drop.greater.push(id);
              }
            }
            const hit = first(drop);
            const keep = slot.slot === 'Seal' && !hasSealRequirements(slot);
            if (
              drop.affixes.length > rollLimit(slot) ||
              (keep
                ? hit?.visibility === 3
                : hit?.visibility !== 2 || hit.color === 0xff777777)
            )
              throw Error(slot.slot + ' sample missed its target');
            const base = {
              ...drop,
              affixes: [],
              greater: [],
              uniqueId: undefined,
              setId: undefined,
              rarity: 8,
            };
            for (const valuable of [
              { rarity: 16 },
              { rarity: 32 },
              { codex: true },
              { greater: [1], affixes: [1] },
            ]) {
              if (first({ ...base, ...valuable })?.visibility === 3)
                throw Error(slot.slot + ' hid a protected drop');
            }
          }
          passed++;
          targets += slots.length;
          protections += slots.length * 4;
        } catch (e) {
          fail(stage.label + ' / ' + policy + ' · ' + (e as Error).message);
        }
      }
  }
  return {
    passed,
    total: variants.length * stages.length * visibility.length - excluded,
    skipped,
    excluded,
    variants: variants.length,
    protections,
    targets,
    errors: [...errors],
  };
}
