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
  const mythicSeal = slot.slot === 'Seal' && slot.rarity === 32;
  const preferredGA =
    slot.action === 0 &&
    !requiresStarredGA(build, { ...slot, behavior: undefined }) &&
    slot.affixes.some((a) => a.greater && a.mode !== 'ignored');
  const shared = build.equipment.some(
    (s) =>
      s.enabled &&
      hasTarget(s) &&
      s.slot !== slot.slot &&
      s.typeIds.some((id) => slot.typeIds.includes(id)),
  );
  if (mythicSeal)
    return (
      <div className="target-behavior">
        <span className="behavior-status">
          <Eye size={15} aria-hidden="true" />
          Always visible
        </span>
      </div>
    );
  return (
    <div className="target-behavior">
      <label className="target-behavior-control">
        <span className="behavior-status">
          {slot.action === 0 && !slot.behavior ? (
            <Eye size={15} aria-hidden="true" />
          ) : (
            <Sparkles size={15} aria-hidden="true" />
          )}
        </span>
        <select
          aria-label="Target loot behavior"
          value={slot.behavior ? 'highlight' : 'preset'}
          onChange={(e) =>
            onChange({
              behavior:
                e.target.value === 'highlight' ? 'highlight' : undefined,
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
        </select>
      </label>
      {slot.behavior === 'only' ? (
        <p className="fine">
          Keep matches only is paused. Other drops stay visible.
        </p>
      ) : (
        <details className="behavior-details">
          <summary>Details</summary>
          <p className="fine">
            {slot.behavior === 'highlight'
              ? 'Highlights matches and keeps other drops of this type visible.'
              : 'Other drops follow the preset’s quality and safety rules.'}
          </p>
          {shared && (
            <p className="fine">
              Highlight takes priority for shared item types.
            </p>
          )}
        </details>
      )}
    </div>
  );
}
