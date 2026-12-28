import { useState } from 'react';
import type { Build } from '../../types/index';
import { verifyBuild } from '../../filter/verify-build';
export function BuildCheck({ build }: { build: Build }) {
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
        Check all variants
      </button>
      <output>
        {report && (
          <>
            {report.passed}/{report.total} filters passed · {report.variants}{' '}
            variants · {report.targets} target samples · {report.protections}{' '}
            protection checks
          </>
        )}
      </output>
      {report && (
        <p className="fine">
          Simulated across six stages with Show, Dim and Hide. Your settings
          stay unchanged.
        </p>
      )}
      {report?.errors.map((error) => (
        <p key={error} className="warning">
          {error}
        </p>
      ))}
    </div>
  );
}
