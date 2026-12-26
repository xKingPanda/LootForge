import type { Build, Equipment } from '@/types/index';
import { hasTarget } from '@/data/index';
import { requiresStarredGA } from '@/filter/target-policy';
import { Eye, Sparkles } from 'lucide-react';
export function TargetBehavior({
  build,
  slot,
  onChange,
}: {
  build: Build;
  slot: Equipment;
  onChange: (patch: Partial<Equipment>) => void;
}) {
  const strict = build.preset === 'Endgame' || build.preset === 'Best-in-Slot';
  const mythicSeal = slot.slot === 'Seal' && slot.rarity === 32;
  const preferredGA =
    slot.action === 0 &&
    !requiresStarredGA(build, { ...slot, behavior: undefined }) &&
    slot.affixes.some((a) => a.greater && a.mode !== 'ignored');
  const defaultLabel = mythicSeal
    ? 'Shown normally'
    : slot.action === 2
      ? 'Highlighted'
      : preferredGA
        ? 'Shown; preferred GAs highlighted'
        : 'Shown normally';
  const shared = build.equipment.some(
    (s) =>
      s.enabled &&
      hasTarget(s) &&
      s.slot !== slot.slot &&
      s.typeIds.some((id) => slot.typeIds.includes(id)),
  );
  const visibleSharedTypes = slot.typeIds.filter((id) =>
    build.equipment.some(
      (s) =>
        s.enabled &&
        hasTarget(s) &&
        s.slot !== slot.slot &&
        s.behavior === 'highlight' &&
        s.typeIds.includes(id),
    ),
  );
  const onlyOutcome = visibleSharedTypes.length
    ? `Show matching drops normally. ${visibleSharedTypes.length === slot.typeIds.length ? 'Other drops stay' : 'Some other drops stay'} visible because another target highlights the shared item type. Starred affixes must be Greater Affixes.`
    : 'Show matching drops normally; hide other non-Mythic drops of this item type. Starred affixes must be Greater Affixes.';
  if (mythicSeal)
    return (
      <div className="target-behavior">
        <span className="behavior-status">
          <Eye size={15} aria-hidden="true" />
          Always visible
        </span>
        <p className="fine">Mythic Seals stay visible.</p>
      </div>
    );
  return (
    <div className="target-behavior">
      <label className="target-behavior-control">
        <span className="behavior-status">
          {slot.behavior === 'only' || (slot.action === 0 && !slot.behavior) ? (
            <Eye size={15} aria-hidden="true" />
          ) : (
            <Sparkles size={15} aria-hidden="true" />
          )}{' '}
          Loot behavior
        </span>
        <select
          aria-label="Target loot behavior"
          value={mythicSeal ? 'preset' : slot.behavior || 'preset'}
          disabled={mythicSeal}
          onChange={(e) =>
            onChange({
              behavior:
                e.target.value === 'preset'
                  ? undefined
                  : (e.target.value as 'highlight' | 'only'),
            })
          }
        >
          <option value="preset">
            {slot.action === 2
              ? 'Highlight upgrades'
              : preferredGA
                ? 'Show + highlight preferred GAs'
                : 'Show normally'}{' '}
            (preset)
          </option>
          <option value="highlight">Highlight & keep others</option>
          {!build.stage && <option value="only">Keep matches only</option>}
        </select>
      </label>
      <details className="behavior-details">
        <summary>How this works</summary>
        <p className="fine">
          {mythicSeal
            ? 'Mythic Seals always remain visible.'
            : slot.behavior === 'highlight'
              ? 'Color matching drops; keep other drops of this item type visible.'
              : slot.behavior === 'only'
                ? onlyOutcome
                : `${defaultLabel}. ${strict ? 'Weaker gear follows' : 'Other progression gear follows'} the preset’s quality and safety rules.`}
        </p>
        {shared &&
          !(slot.behavior === 'only' && visibleSharedTypes.length > 0) && (
            <p className="fine">
              Shared item types use all matching targets. Highlight matches
              takes priority if their overrides differ.
            </p>
          )}
      </details>
    </div>
  );
}
