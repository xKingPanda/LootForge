import { useState } from 'react';
import { CircleCheck, TriangleAlert, ListChecks } from 'lucide-react';
import type { Build } from '../../types/index';
import { verifyBuild } from '../../filter/verify-build';
export function BuildCheck({
  build,
  onSelect,
}: {
  build: Build;
  onSelect: (id: string) => void;
}) {
  const [last, setLast] = useState<{
    source: Build;
    result: ReturnType<typeof verifyBuild>;
  }>();
  const report = last?.source === build ? last.result : null;
  return (
    <div className="build-check">
      <button
        onClick={() => setLast({ source: build, result: verifyBuild(build) })}
      >
        <ListChecks size={16} aria-hidden="true" />
        Check variant presets
      </button>
      <output>
        {report && (
          <>
            {report.errors.length || !report.total ? (
              <TriangleAlert size={16} aria-label="Issues found" />
            ) : (
              <CircleCheck size={16} aria-label="Passed" />
            )}
            {report.total
              ? report.passed +
                '/' +
                report.total +
                ' preset simulations passed'
              : 'No presets to check'}
            {report.excluded > 0 && ' · ' + report.excluded + ' skipped'}
          </>
        )}
      </output>
      {report && (
        <details>
          <summary>Simulation details</summary>
          {report.skipped.map((x) => (
            <p className="fine" key={x}>
              {x}
            </p>
          ))}
          <p className="fine">
            {report.variants} variants · {report.targets} target samples ·{' '}
            {report.protections} protection checks
          </p>
          <p className="fine">
            Simulates stage presets across variants. To check your custom rules,
            preview the exact export. Neither check runs Diablo IV.
          </p>
        </details>
      )}
      {report &&
        build.variants?.entries.map((v) => {
          const issues = report.errors.filter((x) =>
            x.startsWith(v.name + ' · '),
          );
          if (
            !issues.length ||
            (build.variants?.activeId === v.id &&
              build.equipment.some((s) => s.enabled && s.unresolved.length))
          )
            return null;
          const b = build.variants?.activeId === v.id ? build : v.build;
          return b?.equipment.some((s) => s.enabled && s.unresolved.length) ? (
            <button
              key={v.id}
              onClick={() => {
                onSelect(v.id);
                requestAnimationFrame(() =>
                  document
                    .querySelector<HTMLElement>(
                      '.variant-review,.live-errors button',
                    )
                    ?.focus(),
                );
              }}
            >
              Review {v.name} →
            </button>
          ) : (
            <p key={v.id} className="warning">
              {issues[0]}
            </p>
          );
        })}
    </div>
  );
}
