import { useEffect, useState } from 'react';
import { release } from '@/lib/release';

export function BrowserHelp({ connected }: { connected: boolean }) {
  const [reason, setReason] = useState<string>('checking');
  useEffect(() => {
    if (connected) return;
    if (release.channel !== 'Portable') {
      setReason('unavailable');
      return;
    }
    let current: AbortController | undefined;
    const check = () => {
      current?.abort();
      const request = new AbortController();
      current = request;
      void fetch('/api/browser-status', {
        cache: 'no-store',
        signal: AbortSignal.any([request.signal, AbortSignal.timeout(3000)]),
      })
        .then((r) => (r.ok ? r.json() : null))
        .then((info) => {
          if (!request.signal.aborted)
            setReason(
              info?.available ? 'ready' : info?.reason || 'unavailable',
            );
        })
        .catch(() => {
          if (!request.signal.aborted) setReason('unavailable');
        });
    };
    check();
    window.addEventListener('focus', check);
    return () => {
      current?.abort();
      window.removeEventListener('focus', check);
    };
  }, [connected]);
  return (
    <p className="guide-ready" role="status">
      {connected
        ? 'Browser companion connected. Your guide will open in a background tab.'
        : reason === 'ready'
          ? 'Brave helper detected. If the guide asks for verification, complete it in Brave.'
          : reason === 'checking'
            ? 'Checking browser support…'
            : (reason === 'missing-brave'
                ? 'Brave isn’t installed. '
                : reason === 'missing-companion'
                  ? 'Browser helper files are missing. Extract the full ZIP. '
                  : '') +
              'We’ll try the public page directly. If gear is missing, open a saved HTML copy.'}
    </p>
  );
}

export function FirstFilter({
  blocked,
  partial,
  hidden,
  review,
  dismiss,
}: {
  blocked: boolean;
  partial: boolean;
  hidden: boolean;
  review: () => void;
  dismiss: () => void;
}) {
  const [previewed, setPreviewed] = useState(false);
  const preview = () => {
    const panel = document.querySelector<HTMLDetailsElement>(
      '.editor-utilities .export-check',
    );
    if (!panel) return;
    panel.open = true;
    panel.querySelector('summary')?.focus({ preventScroll: true });
    panel.scrollIntoView?.({ block: 'center' });
    setPreviewed(true);
  };
  return (
    <aside className="first-filter" aria-label="First filter help">
      <div>
        <strong>
          {blocked
            ? 'Review your gear'
            : hidden
              ? 'Check what will be hidden'
              : 'Your first filter'}
        </strong>
        <p>
          {blocked
            ? partial
              ? 'Some slots need review. Preview the ready slots or fix missing stats first.'
              : 'Resolve the flagged targets before exporting.'
            : hidden
              ? 'Choose Show to keep other drops visible while testing. Review each hidden example before copying.'
              : previewed
                ? 'Choose Copy filter when you’re ready. Save rule list on the next screen lets you enter rules manually.'
                : 'Check the variant and stage, then see which drops would light up. Other gear stays visible.'}
        </p>
      </div>
      {blocked && !partial ? (
        <button onClick={review}>Review issues</button>
      ) : (
        <button onClick={preview}>
          {partial ? 'Preview ready slots' : 'Preview drops'}
        </button>
      )}
      <button onClick={dismiss} className="quiet-help">
        Dismiss
      </button>
    </aside>
  );
}
