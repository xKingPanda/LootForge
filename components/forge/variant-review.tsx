import { useState } from 'react';
import { StatImpact } from './stat-impact';
import {
  affixesForSlot,
  hasTarget,
  selectedAffix,
  stageTarget,
} from '@/data/index';
import {
  aspects,
  aspectClassAllowed,
  aspectTypes,
} from '@/data/aspect-catalog';
import { rollLimit } from '@/filter/roll-limit';
import { seasonalSlot } from '@/filter/seasonal';
import type { Build, Equipment } from '@/types/index';
import { AlertTriangle } from 'lucide-react';

const labels: Record<string, string> = {
  "Berserker's Crucible: Elite Damage": "Berserker's Crucible · Elite Damage",
  'ranks-oppressive': 'Ranks to Oppressive',
  'Aspect mapping needs review: Aspect of Shared Misery':
    'Aspect of Shared Misery',
  'Aspect mapping needs review: aspect-of-shared-misery':
    'Aspect of Shared Misery',
};
export function needsChoice(value: string) {
  return Object.hasOwn(labels, value);
}
export function variantLabel(b: Build | undefined, name: string) {
  if (!b) return name;
  if (!b.equipment.some((s) => s.enabled && hasTarget(seasonalSlot(s))))
    return name + ' · Empty';
  return name;
}
function replacements(build: Build, slots: Equipment[], aspect: boolean) {
  if (aspect)
    return aspects
      .filter(
        (a) =>
          aspectClassAllowed(a, build.class) &&
          !/REDESIGN|Deprecated|Unused/i.test(a.name) &&
          slots.every((s) => aspectTypes(a.labels, s.typeIds).length > 0),
      )
      .map((a) => ({ id: a.id, name: a.name }));
  if (slots.some((s) => s.affixes.length >= rollLimit(s))) return [];
  const lists = slots.map((s) =>
    affixesForSlot(s.slot, s.specificIds, s.rarity, s.typeIds).filter(
      (a) =>
        (!a.classes.length ||
          a.classes.includes('All') ||
          a.classes.includes(build.class)) &&
        !selectedAffix(s, a.id),
    ),
  );
  return lists[0].filter((a) =>
    lists.every((list) => list.some((x) => x.id === a.id)),
  );
}
export function resolveImported(
  build: Build,
  field: string,
  replacement?: number,
): Build {
  const slots = build.equipment.filter(
    (s) => s.enabled && seasonalSlot(s).unresolved.includes(field),
  );
  if (!slots.length || !needsChoice(field)) return build;
  const aspect = field.startsWith('Aspect mapping');
  const choice =
    replacement === undefined
      ? undefined
      : replacements(build, slots, aspect).find((x) => x.id === replacement);
  if (replacement !== undefined && !choice)
    throw Error('Choose a compatible replacement.');
  return {
    ...build,
    equipment: build.equipment.map((s) => {
      if (!slots.includes(s)) return s;
      const notes = (s.notes || []).filter(
        (n) =>
          !aspect ||
          n !==
            'Aspect: ' + field.slice('Aspect mapping needs review: '.length),
      );
      notes.push(
        labels[field] + (choice ? ' → ' + choice.name : ' (note only)'),
      );
      const next = {
        ...s,
        notes,
        unresolved: s.unresolved.filter((x) => x !== field),
      };
      if (!choice) return next;
      if (aspect)
        return {
          ...next,
          aspectId: choice.id,
          notes: [...notes, 'Aspect: ' + choice.name],
        };
      next.affixes = [
        ...s.affixes,
        { id: choice.id, greater: false, mode: 'preferred' as const },
      ];
      next.minimum = build.stage
        ? stageTarget(next, s.stageOverride ?? build.stage).minimum
        : Math.max(1, s.minimum);
      return next;
    }),
  };
}
export function VariantReview({
  build,
  onChange,
}: {
  build: Build;
  onChange: (b: Build) => void;
}) {
  const [preview, setPreview] = useState<{
    build: Build;
    field: string;
    id: number;
  }>();
  const apply = (next: Build) => {
    setPreview(undefined);
    onChange(next);
  };
  const fields = [
    ...new Set(
      build.equipment
        .filter((s) => s.enabled)
        .flatMap((s) => seasonalSlot(s).unresolved.filter(needsChoice)),
    ),
  ];
  if (!fields.length) return null;
  return (
    <section
      className="variant-review"
      tabIndex={-1}
      aria-label="Resolve imported stats"
    >
      <strong>
        <AlertTriangle size={15} aria-hidden="true" /> Unmatched guide stats
      </strong>
      {fields.map((field) => {
        const slots = build.equipment.filter(
          (s) => s.enabled && seasonalSlot(s).unresolved.includes(field),
        );
        const aspect = field.startsWith('Aspect mapping');
        const choices = replacements(build, slots, aspect).sort((a, b) =>
          a.name.localeCompare(b.name),
        );
        const choice =
          preview?.build === build && preview.field === field
            ? choices.find((c) => c.id === preview.id)
            : undefined;
        const note = resolveImported(build, field);
        const match = choice && resolveImported(build, field, choice.id);
        const action = aspect ? 'Use aspect' : 'Use on drops';
        const targets = slots.map((s) => s.slot).join(', ');
        return (
          <fieldset
            key={field}
            className="resolve-line"
            aria-label={targets + ' · ' + labels[field]}
          >
            <div>
              <b>
                {targets} · {labels[field]}
              </b>
              <small>Guide · {field}</small>
            </div>
            {choices.length > 0 && (
              <select
                aria-label={'Replace ' + labels[field] + ' on ' + targets}
                value={choice?.id ?? ''}
                onChange={(e) =>
                  setPreview(
                    e.target.value
                      ? { build, field, id: Number(e.target.value) }
                      : undefined,
                  )
                }
              >
                <option value="">
                  {aspect ? 'Choose aspect…' : 'Choose affix…'}
                </option>
                {choices.map((c) => (
                  <option value={c.id} key={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            )}
            {match && <button onClick={() => apply(match)}>{action}</button>}
            <button onClick={() => apply(note)}>Keep as note</button>
            <output className="stat-impact">
              {aspect ? (
                'Aspects are crafting references. Drops match by item type and stats.'
              ) : choice ? (
                <>
                  {choice.name} counts toward a match. A note adds no drop
                  requirement.
                </>
              ) : choices.length ? (
                'Choose a stat to preview a match. A note adds no drop requirement.'
              ) : (
                'No compatible replacement. A note adds no drop requirement.'
              )}
              {match && (
                <StatImpact
                  note={note}
                  match={match}
                  slots={slots}
                  action={action}
                />
              )}
            </output>
          </fieldset>
        );
      })}
    </section>
  );
}
