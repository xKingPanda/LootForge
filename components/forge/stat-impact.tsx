import { compareBuilds } from '@/filter/comparison';
import type { Build, Equipment } from '@/types/index';

export function StatImpact({
  note,
  match,
  slots,
  action = 'Use on drops',
}: {
  note: Build;
  match: Build;
  slots: Equipment[];
  action?: string;
}) {
  const { left, right, slots: changes } = compareBuilds(note, match);
  if (
    !left.rules ||
    !right.rules ||
    left.skipped.length ||
    right.skipped.length
  )
    return (
      <span>
        A drop comparison needs two complete filters. Check remaining issues
        before exporting.
      </span>
    );
  const row = changes.find(
    (change) => change.rows.length && slots.some((s) => s.slot === change.slot),
  )?.rows[0];
  if (!row)
    return (
      <span>No difference in the simulated drops checked for this choice.</span>
    );
  const target =
    slots.length === 1 && match.equipment.find((s) => s.slot === slots[0].slot);
  return (
    <>
      {target && target.minimum !== slots[0].minimum && (
        <span>
          Target minimum · {slots[0].minimum} to {target.minimum} matching stats
        </span>
      )}
      <span>Simulated drop · {row.sample}</span>
      <span>Note only · {row.before}</span>
      <span className={row.hidden ? 'warning' : undefined}>
        {action} · {row.after}
      </span>
    </>
  );
}
