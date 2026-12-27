import { useEffect, useMemo, useRef, type ReactNode } from 'react';
import {
  ArrowLeftRight,
  Copy,
  Eye,
  ListChecks,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
} from 'lucide-react';
import { stages } from '@/data/index';
import { firstFilter } from '@/filter/first-filter';
import { checklistStatus } from '@/storage/manual-progress';
import type { Build } from '@/types/index';
import { SlotIcon } from './equipment';
import { guideTitle, strictness } from './guide-labels';

type Profile = NonNullable<Build['variants']>['entries'][number];
type Props = {
  build: Build;
  disabled: boolean;
  saving: string;
  profileName: (profile: Profile) => string;
  onProfile: (id: string) => void;
  onStage: (id: string) => void;
  onImport: () => void;
  onEditor: () => void;
  onReview: () => void;
  onCopy: () => void;
  onSetup: () => void;
  notes: ReactNode;
  progress: ReactNode;
  returning: boolean;
  recent?: string[];
};

export function QuickFilter({
  build,
  disabled,
  saving,
  profileName,
  onProfile,
  onStage,
  onImport,
  onEditor,
  onReview,
  onCopy,
  onSetup,
  notes,
  progress,
  returning,
  recent,
}: Props) {
  const title = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    title.current?.focus({ preventScroll: true });
    title.current?.scrollIntoView?.({ block: 'nearest' });
  }, []);
  const check = useMemo(() => firstFilter(build, recent), [build, recent]);
  const sampleStage =
    'example' in check
      ? stages.find(
          (s) =>
            s.id ===
            build.equipment.find((e) => e.slot === check.example?.slot)
              ?.stageOverride,
        )
      : undefined;
  const checklist = 'plan' in check ? checklistStatus(build, check.plan) : null;
  const profiles = build.variants;
  const source =
    !build.season.includes('Archived') &&
    build.source?.match(/^https:\/\/(?:www\.)?([^.]+)/i)?.[1];
  const stage = stages.find((s) => s.id === build.stage);
  return (
    <section className="quick-filter" aria-labelledby="quick-title">
      <div className="quick-kicker">
        <span>
          {[source, build.class, build.season].filter(Boolean).join(' · ')}
        </span>
        <button className="bare" disabled={disabled} onClick={onImport}>
          <ArrowLeftRight size={15} />
          Change build
        </button>
      </div>
      <h1 ref={title} tabIndex={-1} id="quick-title">
        {guideTitle(build)}
      </h1>
      {(returning ||
        checklist ||
        build.equipment.some((s) => s.stageOverride)) &&
        'plan' in check &&
        progress}
      <div className="quick-choices">
        <div>
          {profiles ? (
            <label htmlFor="quick-profile">Guide profile</label>
          ) : (
            <span className="quick-label">Guide profile</span>
          )}
          {profiles ? (
            <select
              id="quick-profile"
              value={profiles.activeId}
              disabled={disabled}
              onChange={(e) => onProfile(e.target.value)}
            >
              {profiles.entries.map((v) => (
                <option key={v.id} disabled={!v.build} value={v.id}>
                  {profileName(v)}
                  {!v.build && ' · Unavailable'}
                </option>
              ))}
            </select>
          ) : (
            <strong id="quick-profile">{build.variant || 'Main build'}</strong>
          )}
          <p>Sets the items and stats to look for.</p>
        </div>
        <div>
          <label htmlFor="quick-stage">
            {build.equipment.some((s) => s.stageOverride)
              ? 'Default drop strictness'
              : 'Drop strictness'}
          </label>
          <select
            id="quick-stage"
            disabled={disabled}
            value={build.stage}
            onChange={(e) => onStage(e.target.value)}
          >
            {stages.map((s) => (
              <option key={s.id} value={s.id}>
                {strictness(s.id, s.label)}
              </option>
            ))}
          </select>
          <p>{stage?.description}</p>
        </div>
      </div>
      {'error' in check ? (
        <div className="quick-warning" role="alert">
          {check.error} <button onClick={onReview}>Review in editor</button>
        </div>
      ) : (
        <>
          <div aria-live="polite">
            {check.example && (
              <div className="quick-sample">
                <h2>
                  Simulated drops
                  {sampleStage &&
                    ' · ' +
                      check.example.slot +
                      ' · ' +
                      strictness(sampleStage.id, sampleStage.label)}
                </h2>
                {([check.example.hit, check.example.miss] as const).map(
                  ({ label, result }, i) => (
                    <div className="quick-drop" key={i} data-match={i === 0}>
                      <SlotIcon slot={check.example!.slot} size={30} />
                      <span>{label}</span>
                      <strong>
                        {i === 0 ? (
                          <>
                            <Sparkles
                              size={16}
                              color={
                                result.color === undefined
                                  ? undefined
                                  : '#' +
                                    (result.color & 0xffffff)
                                      .toString(16)
                                      .padStart(6, '0')
                              }
                            />{' '}
                            Highlighted
                          </>
                        ) : (
                          <>
                            <Eye size={16} /> Visible
                          </>
                        )}
                      </strong>
                    </div>
                  ),
                )}
              </div>
            )}
            {!!check.plan.skipped.length && (
              <div className="quick-warning">
                Left out of this filter · {check.plan.skipped.join(', ')}.{' '}
                <button onClick={onReview}>Review skipped items</button>
              </div>
            )}
            {!!check.missing.length && (
              <p className="quick-missing">
                No highlight targets for {check.missing.join(', ')}. These drops
                stay visible.
              </p>
            )}
            <div className="quick-summary">
              <span>
                <ShieldCheck size={18} />
                Other drops stay visible
              </span>
              <span>
                {check.gear.length} gear{' '}
                {check.gear.length === 1 ? 'target' : 'targets'}
                {check.talismans.length > 0 &&
                  ' · ' +
                    check.talismans.length +
                    ' talisman' +
                    (check.talismans.length === 1 ? '' : 's')}{' '}
                · {check.plan.filter.rules.length}{' '}
                {check.plan.filter.rules.length === 1 ? 'rule' : 'rules'}
              </span>
            </div>
          </div>
          <div className="quick-actions">
            <button className="gold" onClick={onCopy} disabled={disabled}>
              <Copy size={17} />
              {check.plan.partial ? 'Copy partial filter' : 'Copy filter'}
            </button>
            <button
              onClick={onSetup}
              disabled={disabled}
              aria-haspopup="dialog"
            >
              <ListChecks size={19} />
              {!checklist
                ? 'Set up by hand'
                : checklist.state === 'started'
                  ? 'Resume setup'
                  : 'Review setup'}
            </button>
          </div>
          <p className="quick-hint">
            In-game import is unverified. If Diablo IV rejects the code, use the
            manual steps.
          </p>
          {checklist && (
            <p className="quick-resume" aria-live="polite">
              {checklist.scope} ·{' '}
              {checklist.state === 'changed'
                ? 'The checklist has changed. Review the rules before continuing.'
                : checklist.state === 'replace'
                  ? checklist.remaining +
                    ' ' +
                    (checklist.remaining === 1 ? 'edit' : 'edits') +
                    ' remaining.'
                  : checklist.entered +
                    ' of ' +
                    checklist.total +
                    ' marked entered.'}
            </p>
          )}
        </>
      )}
      {saving !== 'Saved on this device' && <p role="alert">{saving}</p>}
      <div className="quick-tools">
        <details>
          <summary>Filter details</summary>
          {'plan' in check && (
            <>
              <p>{check.gear.concat(check.talismans).join(' · ')}</p>
              {check.example && (
                <p>First matching rule · {check.example.hit.result.first}</p>
              )}
            </>
          )}
          {notes}
        </details>
        <button className="bare" onClick={onEditor}>
          <SlidersHorizontal size={15} />
          Open editor
        </button>
      </div>
    </section>
  );
}
