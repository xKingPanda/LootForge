import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import {
  ArrowLeftRight,
  Copy,
  Eye,
  Moon,
  ListChecks,
  SlidersHorizontal,
  Sparkles,
} from 'lucide-react';
import { hasTarget, stages } from '@/data/index';
import { disabledNames, seasonalSlot } from '@/filter/seasonal';
import { Cue, PickupKey } from './pickup-key';
import { SeasonStart } from './season-start';
import {
  firstFilter,
  slotExamples,
  type NamedPick,
} from '@/filter/first-filter';
import { checklistStatus } from '@/storage/manual-progress';
import type { Build } from '@/types/index';
import { EtchedGear } from './etched-gear';
import { copyLabel, guideTitle, strictness } from './guide-labels';

type Profile = NonNullable<Build['variants']>['entries'][number];
type Props = {
  build: Build;
  disabled: boolean;
  saving: string;
  profileName: (profile: Profile) => string;
  onProfile: (id: string) => void;
  offerStart: boolean;
  onChoose: (next: Build) => void;
  onVisibility: (value: 'show' | 'dim') => void;
  onStage: (id: string) => void;
  onImport: () => void;
  onEditor: () => void;
  onReview: () => void;
  onCopy: () => void;
  onSetup: () => void;
  notes: ReactNode;
  farmButton: ReactNode;
  progress: (manual: ReturnType<typeof checklistStatus>) => ReactNode;
  returning: boolean;
  onPersonalize: () => void;
  recent?: string[];
};

function ink(color?: number) {
  if (color === undefined) return;
  const channel = (n: number) => {
    const v = ((color >>> n) & 255) / 255;
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  };
  const dark =
    0.2126 * channel(16) + 0.7152 * channel(8) + 0.0722 * channel(0) < 0.25;
  return {
    color: '#' + (color & 0xffffff).toString(16).padStart(6, '0'),
    backgroundColor: dark ? '#fcfaf3' : undefined,
  };
}

function Goal({ pick }: { pick: NamedPick }) {
  return (
    <div className="goal-row">
      <div className="target-icon" aria-hidden="true">
        <EtchedGear slot={pick.slot} size={48} />
      </div>
      <div>
        <strong style={ink(pick.result.color)}>{pick.name}</strong>
        <span>
          {pick.rarities} · {pick.slot}
        </span>
        {pick.condition !== 'Any roll' && (
          <span>{pick.sample.split(' · ' + pick.name + ' · ').at(-1)}</span>
        )}
      </div>
      {pick.condition === 'Any roll' && <small>Any roll</small>}
    </div>
  );
}

export function QuickFilter({
  build,
  disabled,
  saving,
  profileName,
  onProfile,
  onStage,
  offerStart,
  onChoose,
  onVisibility,
  onImport,
  onEditor,
  onReview,
  onCopy,
  onSetup,
  farmButton,
  notes,
  progress,
  returning,
  onPersonalize,
  recent,
}: Props) {
  const [reviewing, setReviewing] = useState(false);
  const [selected, select] = useState<{
    equipment: Build['equipment'];
    slot: string;
  }>();
  const title = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    title.current?.focus({ preventScroll: true });
    title.current?.scrollIntoView?.({ block: 'nearest' });
  }, []);
  const check = useMemo(() => firstFilter(build, recent), [build, recent]);
  const samples = useMemo(
    () => ('plan' in check ? slotExamples(check) : []),
    [check],
  );
  const example =
    'plan' in check
      ? (selected?.equipment === build.equipment &&
          samples.find((s) => s.slot === selected.slot)) ||
        check.example
      : undefined;
  const rows = example
    ? [
        ...(example.stronger ? [example.stronger] : []),
        example.hit,
        example.miss,
      ]
    : [];
  const kind = rows[0]?.label.split(' · ')[0];
  const sameType =
    kind && rows.every(({ label }) => label.startsWith(kind + ' · '));
  const picks = 'plan' in check ? check.named : [];
  const excluded = disabledNames(build);
  const firstPick = picks.find((p) => p.slot === example?.slot) ?? picks[0];
  const otherPicks = picks.filter((p) => p !== firstPick);
  const sampleStage =
    'example' in check
      ? stages.find(
          (s) =>
            s.id ===
            build.equipment.find((e) => e.slot === example?.slot)
              ?.stageOverride,
        )
      : undefined;
  const checklist = 'plan' in check ? checklistStatus(build, check.plan) : null;
  const showProgress =
    returning ||
    build.journey ||
    checklist ||
    build.equipment.some((s) => s.stageOverride || s.paused || s.obtained);
  const profiles = build.variants;
  const source =
    !build.season.includes('Archived') &&
    build.source?.match(/^https:\/\/(?:www\.)?([^.]+)/i)?.[1];
  const stage = stages.find((s) => s.id === build.stage);
  return (
    <section className="quick-filter" aria-labelledby="quick-title">
      <div className="quick-heading">
        <div className="quick-kicker">
          <span>
            {[
              source,
              source && guideTitle(build).includes(build.class)
                ? undefined
                : build.class,
              build.season === 'Season unknown' ? undefined : build.season,
            ]
              .filter(Boolean)
              .join(' · ')}
          </span>
          <button className="bare" disabled={disabled} onClick={onImport}>
            <ArrowLeftRight size={15} />
            Change build
          </button>
        </div>
        <h1 ref={title} tabIndex={-1} id="quick-title">
          {guideTitle(build)}
        </h1>
      </div>
      {offerStart && (
        <SeasonStart
          build={build}
          onReviewing={setReviewing}
          onChoose={(next) => {
            onChoose(next);
            title.current?.focus({ preventScroll: true });
            title.current?.scrollIntoView?.({ block: 'nearest' });
          }}
          disabled={disabled}
        />
      )}
      {!(offerStart && reviewing) && (
        <>
          {showProgress && 'plan' in check && progress(checklist)}
          <div className="quick-choices">
            <div>
              {profiles ? (
                <label htmlFor="quick-profile">Profile</label>
              ) : (
                <span className="quick-label">Profile</span>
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
                <strong id="quick-profile">
                  {build.variant || 'Main build'}
                </strong>
              )}
            </div>
            <div>
              <span className="quick-label" id="visibility-label">
                Other gear
              </span>
              <fieldset
                className="quick-visibility"
                aria-labelledby="visibility-label"
              >
                {(['show', 'dim'] as const).map((value) => (
                  <button
                    key={value}
                    type="button"
                    disabled={
                      disabled ||
                      (value === 'dim' &&
                        'plan' in check &&
                        !!check.plan.partial)
                    }
                    aria-pressed={
                      (build.unmatched === 'dim' ? 'dim' : 'show') === value
                    }
                    onClick={() => {
                      if (build.unmatched !== value) onVisibility(value);
                    }}
                  >
                    {value === 'show' ? <Eye size={16} /> : <Moon size={15} />}
                    {value === 'show' ? 'Show' : 'Dim others'}
                  </button>
                ))}
              </fieldset>
            </div>
          </div>
          <div className="quick-tuning">
            <details className="quick-stage-settings">
              <summary>
                Gear stage{' '}
                <b>{strictness(build.stage, stage?.label ?? build.preset)}</b>
                {'plan' in check && check.gear.length > 0 && (
                  <span>
                    {check.rareSlots.length
                      ? 'Includes Rares'
                      : 'Excludes Rares'}
                  </span>
                )}
              </summary>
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
                <p>{stage?.description}.</p>
                {'plan' in check && !!check.rareSlots.length && (
                  <p>Rare targets · {check.rareSlots.join(', ')}</p>
                )}
              </div>
            </details>
            {!firstPick && farmButton}
            {!showProgress && 'plan' in check && (
              <button
                type="button"
                className="bare"
                disabled={disabled}
                aria-haspopup="dialog"
                onClick={onPersonalize}
              >
                <SlidersHorizontal size={15} aria-hidden="true" /> Personalize
                gear
              </button>
            )}
          </div>
          {'error' in check ? (
            <div className="quick-warning" role="alert">
              {excluded.length &&
              !build.equipment.some(
                (s) => s.enabled && hasTarget(seasonalSlot(s)),
              )
                ? 'Disabled · ' + excluded.join(', ')
                : check.error}{' '}
              <button onClick={onReview}>Review in editor</button>
            </div>
          ) : (
            <>
              <div aria-live="polite">
                <PickupKey
                  build={check.plan.preview}
                  rules={check.plan.filter.rules}
                />
                <div className="quick-examples">
                  {firstPick && (
                    <div className="guide-goals">
                      <h2>{farmButton || 'Targets'}</h2>
                      <Goal pick={firstPick} />
                      {otherPicks.length > 0 && <Goal pick={otherPicks[0]} />}
                      {otherPicks.length > 1 && (
                        <details>
                          <summary>
                            See {otherPicks.length - 1} more{' '}
                            {otherPicks.length === 2 ? 'target' : 'targets'}
                          </summary>
                          {otherPicks.slice(1).map((g) => (
                            <Goal key={g.slot + g.name + g.rarities} pick={g} />
                          ))}
                        </details>
                      )}
                    </div>
                  )}
                  {example && (
                    <div className="quick-sample">
                      <h2>
                        Simulated drops
                        {samples.length > 1 ? (
                          <select
                            aria-label="Compare drops by slot"
                            value={example.slot}
                            onChange={(e) =>
                              select({
                                equipment: build.equipment,
                                slot: e.currentTarget.value,
                              })
                            }
                          >
                            {samples.map((pair) => (
                              <option key={pair.slot}>{pair.slot}</option>
                            ))}
                          </select>
                        ) : (
                          <span>{example.slot}</span>
                        )}
                        {sampleStage && (
                          <span>
                            {strictness(sampleStage.id, sampleStage.label)}
                          </span>
                        )}
                      </h2>
                      <div className="drop-list">
                        <div className="target-icon" aria-hidden="true">
                          <EtchedGear slot={example.slot} size={52} />
                          {sameType && <small>{kind}</small>}
                        </div>
                        {rows.map(({ label, result, cue }, i) => (
                          <div
                            className="quick-drop"
                            key={i}
                            data-match={result.appearance === 'Highlighted'}
                            data-dim={result.appearance === 'Dimmed'}
                          >
                            <span style={ink(result.color)}>
                              {sameType ? (
                                <>
                                  <span className="sr-only">{kind} · </span>
                                  {label.slice(kind.length + 3)}
                                </>
                              ) : (
                                label
                              )}
                            </span>
                            <strong>
                              {cue ? (
                                <Cue label={cue} />
                              ) : result.appearance === 'Highlighted' ? (
                                <>
                                  <Sparkles size={16} /> Highlighted
                                </>
                              ) : (
                                <>
                                  {result.appearance === 'Dimmed' ? (
                                    <>
                                      <Moon size={16} /> Dimmed
                                    </>
                                  ) : (
                                    <>
                                      <Eye size={16} /> Visible
                                    </>
                                  )}
                                </>
                              )}
                            </strong>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
                {!!check.plan.skipped.length && (
                  <div className="quick-warning">
                    Left out of this filter · {check.plan.skipped.join(', ')}.{' '}
                    <button onClick={onReview}>Review skipped items</button>
                  </div>
                )}
                {!!excluded.length && (
                  <p className="quick-missing">
                    Disabled · {excluded.join(', ')}
                  </p>
                )}
                {!!check.missing.length && (
                  <p className="quick-missing">
                    {check.gear.length ? (
                      <>No targets for {check.missing.join(', ')}.</>
                    ) : (
                      'Talismans only. This profile has no regular gear targets.'
                    )}
                  </p>
                )}
              </div>
              <div className="quick-actions">
                <div className="copy-scope" id="copy-scope">
                  In-game import unverified.
                </div>
                <button
                  className="gold"
                  onClick={onCopy}
                  disabled={disabled}
                  aria-describedby="copy-scope"
                >
                  <Copy size={17} />
                  {check.plan.partial
                    ? 'Copy partial filter'
                    : copyLabel(build)}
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
                  <p>
                    {check.plan.filter.rules.length} of 25 rules ·{' '}
                    {check.gear.concat(check.talismans).join(' · ')}
                  </p>
                  {example && (
                    <p>
                      {example.slot} · First match · {example.hit.result.first}
                    </p>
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
        </>
      )}
    </section>
  );
}
