import { useEffect, useMemo, useRef } from 'react';
import {
  Check,
  Copy,
  SlidersHorizontal,
  LoaderCircle,
  ListChecks,
  FileCode2,
} from 'lucide-react';
import { firstFilter } from '@/filter/first-filter';
import { disabledNames } from '@/filter/seasonal';
import type { Build } from '@/types/index';
import { guideTitle } from './guide-labels';

type Props = {
  build: Build;
  state: 'ready' | 'idle' | 'copied' | 'failed';
  code?: string;
  disabled: boolean;
  saving: string;
  profileName: (
    profile: NonNullable<Build['variants']>['entries'][number],
  ) => string;
  onProfile: (id: string) => void;
  onSettings: () => void;
  onGenerate: () => void;
  onReview: () => void;
  onDetails: () => void;
  onSetup: () => void;
};

export function Crest() {
  return (
    <div className="flow-crest" aria-hidden="true">
      <span className="forge-sigil" />
    </div>
  );
}

export function Generator({
  build,
  state,
  code,
  disabled,
  saving,
  profileName,
  onProfile,
  onSettings,
  onGenerate,
  onReview,
  onDetails,
  onSetup,
}: Props) {
  const panel = useRef<HTMLElement>(null);
  const fallback = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    const selected = panel.current?.querySelector<HTMLButtonElement>(
      '[aria-pressed=true]',
    );
    (
      selected ??
      panel.current?.querySelector('button.flow-generate') ??
      panel.current
    )?.focus({ preventScroll: true });
    window.scrollTo?.(0, 0);
    selected?.scrollIntoView?.({ block: 'nearest' });
  }, []);
  useEffect(() => {
    if (state === 'failed') fallback.current?.select?.();
  }, [state]);
  const check = useMemo(() => firstFilter(build), [build]);
  const excluded = disabledNames(build);
  const profiles = build.variants;
  const copying = state === 'idle';
  const copied = state === 'copied';
  return (
    <section
      className="generator"
      ref={panel}
      tabIndex={-1}
      aria-labelledby="guide-title"
    >
      <Crest />
      <h1 id="guide-title">{guideTitle(build)}</h1>
      {build.season.includes('Archived') && (
        <p className="flow-note">{build.season}</p>
      )}
      {profiles && profiles.entries.length > 1 ? (
        <fieldset
          className="flow-variants"
          data-long={profiles.entries.some((v) => v.name.length > 22)}
          aria-label="Build variant"
        >
          {profiles.entries.map((v) => {
            const active = v.id === profiles.activeId;
            return (
              <button
                key={v.id}
                data-id={v.id}
                aria-pressed={active}
                disabled={disabled || copying || !v.build}
                onClick={() => {
                  if (!active) onProfile(v.id);
                }}
              >
                <span className="flow-marker" aria-hidden="true">
                  {active && <Check size={14} strokeWidth={3} />}
                </span>
                {profileName(v)}
                {!v.build && ' · Unavailable'}
              </button>
            );
          })}
        </fieldset>
      ) : build.variant && build.variant !== guideTitle(build) ? (
        <p className="flow-note">{build.variant}</p>
      ) : null}
      <div className="flow-notes" aria-live="polite">
        {!!excluded.length && (
          <p className="flow-note">Disabled · {excluded.join(', ')}</p>
        )}
        {build.unmatched === 'dim' && (
          <p className="flow-note">Other gear dimmed</p>
        )}
        {'error' in check ? (
          <div className="flow-note">
            {check.error} <button onClick={onReview}>Review</button>
          </div>
        ) : (
          <>
            {!!check.plan.skipped.length && (
              <p className="flow-note">
                Skipped · {check.plan.skipped.join(', ')}{' '}
                <button onClick={onReview}>Review</button>
              </p>
            )}
            {!!check.missing.length && (
              <p className="flow-note">
                {check.gear.length
                  ? 'No targets · ' + check.missing.join(', ')
                  : 'Talismans only'}
              </p>
            )}
          </>
        )}
      </div>
      {'plan' in check && (
        <>
          <div className="flow-actions">
            <button
              className="gold flow-generate"
              data-state={state}
              disabled={disabled || copying}
              title={copied ? 'Copy again' : 'Generate and copy to clipboard'}
              onClick={onGenerate}
            >
              {copied ? (
                <Check size={21} />
              ) : copying ? (
                <LoaderCircle className="flow-spin" size={19} />
              ) : (
                <Copy size={18} />
              )}
              <span aria-live="polite">
                {copied
                  ? check.plan.partial
                    ? 'Partial filter copied'
                    : 'Copied'
                  : copying
                    ? 'Copying…'
                    : state === 'failed'
                      ? 'Retry copy'
                      : check.plan.partial
                        ? 'Generate partial filter'
                        : 'Generate filter'}
              </span>
            </button>
            <button
              className="flow-tool"
              disabled={disabled || copying}
              onClick={onSettings}
              aria-label="Filter settings"
              title="Filter settings"
            >
              <SlidersHorizontal size={19} />
            </button>
          </div>
          {state === 'failed' && (
            <div className="flow-fallback">
              <label htmlFor="manual-copy" role="alert">
                Copy this code manually
              </label>
              <textarea
                id="manual-copy"
                ref={fallback}
                readOnly
                value={code}
                onFocus={(e) => e.target.select()}
                onClick={(e) => e.currentTarget.select()}
              />
            </div>
          )}
          <div className="flow-status">
            {(copied || state === 'failed') && (
              <>
                <span>In-game import unverified</span>
                <button
                  className="flow-icon"
                  onClick={onSetup}
                  aria-label="Set up by hand"
                  title="Set up by hand"
                  disabled={disabled || copying}
                >
                  <ListChecks size={18} />
                </button>
                <button
                  className="flow-icon"
                  onClick={onDetails}
                  aria-label="View code and downloads"
                  title="View code and downloads"
                >
                  <FileCode2 size={18} />
                </button>
              </>
            )}
          </div>
        </>
      )}
      {saving !== 'Saved on this device' && <p role="alert">{saving}</p>}
    </section>
  );
}
