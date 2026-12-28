import { useMemo } from 'react';
import { compareBuilds } from '../../filter/comparison';
import type { Build } from '../../types/index';
import type { CopiedFilter } from '../../storage/copied-filter';

export function Comparison({
  before,
  after,
  copy,
}: {
  before: Build;
  after: Build;
  copy?: CopiedFilter;
}) {
  const { left, right, slots } = useMemo(
    () => compareBuilds(before, after, copy),
    [before, after, copy],
  );
  const hidden = slots.filter((s) => s.hidden);
  return (
    <div className="filter-comparison">
      {[left, right].map((result, i) => (
        <p
          key={i}
          className={
            result.skipped?.length || !result.rules ? 'warning' : 'fine'
          }
        >
          <strong>{i ? 'After' : 'Before'}</strong> ·{' '}
          {(i ? after : before).preset} ·{' '}
          {result.rules && (
            <>
              Other gear ·{' '}
              {result.skipped.length ? 'show' : (i ? after : before).unmatched}{' '}
              ·{' '}
            </>
          )}
          {result.rules
            ? result.rules.length +
              (result.rules.length === 1 ? ' rule' : ' rules')
            : 'Export blocked. ' + result.error}
          {!!result.skipped?.length &&
            ' · Partial only. Skipped ' + result.skipped.join(', ')}
        </p>
      ))}
      {left.rules && right.rules ? (
        <p className="fine">
          Same simulated drops, first matching rule in each decoded export.
          Examples only.
        </p>
      ) : (
        <p className="warning">
          Resolve blocked exports to compare drop behavior. Only target edits
          are shown.
        </p>
      )}
      {!!hidden.length && (
        <p className="warning">
          Newly hidden examples · {hidden.map((s) => s.slot).join(', ')}
        </p>
      )}
      {!slots.length && left.rules && right.rules && (
        <p>No changes to sampled appearances or listed targets.</p>
      )}
      {slots.map((s) => (
        <details className="comparison-slot" key={s.slot}>
          <summary>
            {s.slot} ·{' '}
            {s.hidden
              ? 'Newly hidden examples'
              : s.rows.length
                ? 'Drop changes'
                : 'Target changed'}
          </summary>
          {s.before !== s.after && (
            <div className="comparison-change">
              <strong>Target</strong>
              <span>Before · {s.before}</span>
              <span>After · {s.after}</span>
            </div>
          )}
          {s.rows.map((r, i) => (
            <div className="comparison-change" key={i}>
              <strong>{r.sample}</strong>
              <span>Before · {r.before}</span>
              <span className={r.hidden ? 'warning' : ''}>
                After · {r.after}
              </span>
            </div>
          ))}
        </details>
      ))}
    </div>
  );
}
