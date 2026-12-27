import { useMemo, useState } from 'react';
import { FlaskConical } from 'lucide-react';
import type { Build, NativeFilter } from '../../types/index';
import { decode, validatedCode } from '../../filter/codec';
import { exportSamples, type Change } from '../../filter/export-check';
import { horadricWarning } from '../../filter/seasonal';

type Props = { build: Build; skipped?: string[]; title?: string } & (
  | { filter: NativeFilter; code?: never }
  | { filter?: never; code: string }
);

export function ExportCheck({ build, filter, code, skipped, title }: Props) {
  const [selection, setSelection] = useState('');
  const report = useMemo(() => {
    try {
      return {
        slots: exportSamples(build, filter ? validatedCode(filter) : code),
      };
    } catch (e) {
      return { error: (e as Error).message };
    }
  }, [build, filter, code]);
  if (!report.slots)
    return (
      <p className="warning" role="alert">
        Export check unavailable. {report.error}
      </p>
    );
  const selected =
    report.slots.find((s) => s.key === selection) || report.slots[0];
  if (!selected) return <p className="fine">No item types to simulate.</p>;
  return (
    <details className="drop-preview export-check">
      <summary>
        <FlaskConical size={17} aria-hidden="true" />
        {title ??
          (skipped?.length
            ? 'Preview exact partial export'
            : 'Preview exact export')}
      </summary>
      <p className="fine">
        Simulated drops using the first matching rule in the decoded code. These
        examples cannot verify real drops or game acceptance.
      </p>
      {!!skipped?.length && (
        <p className="warning">Skipped slots · {skipped.join(', ')}</p>
      )}
      <label className="example-slot">
        Equipment slot
        <select
          aria-label="Sample equipment slot"
          value={selected.key}
          onChange={(e) => setSelection(e.target.value)}
        >
          {report.slots.map((s) => (
            <option key={s.key} value={s.key}>
              {s.label}
            </option>
          ))}
        </select>
      </label>
      <div aria-live="polite">
        {selected.samples.map((row) => (
          <details
            key={selected.key + row.label}
            className="example-row export-sample"
          >
            <summary>
              <span>{row.label}</span>
              <strong className={row.appearance === 'Hidden' ? 'warning' : ''}>
                {row.appearance}
              </strong>
            </summary>
            <p className="fine">{row.first}</p>
            <p className="fine">{row.explanation}</p>
          </details>
        ))}
      </div>
    </details>
  );
}

export function StageChanges({ changes }: { changes: Change[] | null }) {
  const [expanded, setExpanded] = useState(false);
  if (!changes)
    return (
      <span className="warning">
        Couldn’t compare exports. Review your settings before copying.
      </span>
    );
  return (
    <span className="stage-changes">
      {changes.length > 0 && (
        <span>Simulated examples that would now be hidden</span>
      )}
      {(expanded ? changes : changes.slice(0, 3)).map((c) => (
        <span className="hide-sample" key={c.slot}>
          <span>
            {c.slot} · {c.example} · {c.first}
          </span>
          <strong>{c.before} → Hidden</strong>
        </span>
      ))}
      {changes.length > 3 && (
        <button
          type="button"
          aria-expanded={expanded}
          onClick={() => setExpanded(!expanded)}
        >
          {expanded
            ? 'Show fewer examples'
            : 'Show all ' + changes.length + ' examples'}
        </button>
      )}
    </span>
  );
}

export function HideSamples({ build, code }: { build: Build; code: string }) {
  const seasonal = horadricWarning(decode(code).rules);
  const samples = exportSamples(build, code).flatMap((s) => {
    const hidden = s.samples.find((row) => row.appearance === 'Hidden');
    return hidden ? [{ ...hidden, slot: s.label, key: s.key }] : [];
  });
  return (
    <span className="hide-review">
      {seasonal && (
        <span className="hide-sample">
          <strong>{seasonal}</strong>
        </span>
      )}
      {samples.slice(0, 2).map((s) => (
        <span className="hide-sample" key={s.key}>
          <span>
            {s.slot} · {s.label} · {s.first}
          </span>
          <strong>Hidden</strong>
        </span>
      ))}
      {samples.length ? (
        <span>Examples only. Other drops may also be hidden. </span>
      ) : (
        <span className="warning">
          Hide rules can affect drops outside these samples.
        </span>
      )}
    </span>
  );
}
