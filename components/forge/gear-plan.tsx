import { stages, hasTarget } from '@/data/index';
import type { Build } from '@/types/index';

export function GearPlan({ build }: { build: Build }) {
  const slots = build.equipment.filter(
    (s) => s.enabled && !/Charm|Seal/.test(s.slot),
  );
  const custom = slots.filter((s) => s.stageOverride);
  const gaps = slots.filter((s) => !hasTarget(s));
  const shared = slots.some(
    (s) =>
      s.slot.startsWith('Ring') && s.behavior === 'highlight' && hasTarget(s),
  );
  return (
    <details className="gear-plan">
      <summary>
        Gear plan · {custom.length} custom · {gaps.length} without targets
      </summary>
      {gaps.length > 0 && (
        <p className="fine">Drops for slots without targets stay visible.</p>
      )}
      {shared && (
        <p className="fine">
          Both rings share one item type. A keep-visible choice covers both.
        </p>
      )}
      <div className="plan-list">
        {slots.map((s) => (
          <button
            key={s.slot}
            type="button"
            onClick={() => {
              window.dispatchEvent(
                new CustomEvent('forge:focus-slot', { detail: s.slot }),
              );
              const button = document.getElementById('equipment-editor');
              button?.focus();
              button?.scrollIntoView?.({ block: 'center' });
            }}
          >
            <strong>{s.slot}</strong>
            <span>
              {!hasTarget(s)
                ? 'No target'
                : s.unresolved.length
                  ? 'Needs review'
                  : s.stageOverride
                    ? stages.find((x) => x.id === s.stageOverride)?.label
                    : 'Follows build'}
              {hasTarget(s) && s.behavior === 'highlight'
                ? ' · Keep others'
                : ''}
            </span>
          </button>
        ))}
      </div>
    </details>
  );
}
