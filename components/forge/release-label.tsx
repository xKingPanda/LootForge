'use client';
import { useEffect, useState } from 'react';
import { release } from '@/lib/release';
export function ReleaseLabel() {
  const [outdated, setOutdated] = useState(false);
  useEffect(() => {
    let active = true;
    const check = async () => {
      try {
        const response = await fetch('/api/version', { cache: 'no-store' });
        if (!response.ok) return;
        const latest = await response.json();
        if (
          active &&
          latest &&
          typeof latest === 'object' &&
          'version' in latest &&
          'source' in latest &&
          'channel' in latest
        )
          setOutdated(
            latest.version !== release.version ||
              latest.source !== release.source ||
              latest.channel !== release.channel,
          );
      } catch {
        /* Offline work remains usable. */
      }
    };
    void check();
    window.addEventListener('focus', check);
    const timer = setInterval(check, 60000);
    return () => {
      active = false;
      clearInterval(timer);
      window.removeEventListener('focus', check);
    };
  }, []);
  return (
    <span
      className="release-label"
      title={`Source ${release.source} · Built ${release.builtAt}`}
    >
      Loot Forge v{release.version} · {release.channel}
      {release.source !== 'live' && <span> · {release.source}</span>}
      {outdated && (
        <button onClick={() => window.location.reload()}>
          Update available · Reload
        </button>
      )}
    </span>
  );
}
