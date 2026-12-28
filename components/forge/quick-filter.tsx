import { useEffect, useMemo, useRef, type ReactNode } from 'react';
import {
  ArrowLeftRight,
  Copy,
  Eye,
  Gem,
  Moon,
  ListChecks,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
} from 'lucide-react';
import { stages } from '@/data/index';
import { Cue, PickupKey } from './pickup-key';
import { SeasonStart } from './season-start';
import { firstFilter, type NamedPick } from '@/filter/first-filter';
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
  progress: ReactNode;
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
    backgroundColor: dark ? '#fcfaf3' : '#151617',
  };
}

function Goal({ pick }: { pick: NamedPick }) {
  return (
    <div className="goal-row">
      <Gem size={17} aria-hidden="true" />
      <div>
        <strong style={ink(pick.result.color)}>{pick.name}</strong>
        <span>
          {pick.rarities} · {pick.slot} · {pick.source}
        </span>
        {pick.condition !== 'Any roll' && <span>Example · {pick.sample}</span>}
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
  notes,
  progress,
  returning,
  onPersonalize,
  recent,
}: Props) {
  const title = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    title.current?.focus({ preventScroll: true });
    title.current?.scrollIntoView?.({ block: 'nearest' });
  }, []);
  const check = useMemo(() => firstFilter(build, recent), [build, recent]);
  const firstPick =
    'plan' in check
      ? (check.named.find((p) => p.slot === check.example?.slot) ??
        check.named[0])
      : undefined;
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
      <div className="quick-kicker">
        <span>
          {[
            source,
            build.class,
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
      {offerStart && (
        <SeasonStart build={build} onChoose={onChoose} disabled={disabled} />
      )}
      {showProgress && 'plan' in check && progress}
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
                  (value === 'dim' && 'plan' in check && !!check.plan.partial)
                }
                aria-pressed={build.unmatched === value}
                onClick={() => {
                  if (build.unmatched !== value) onVisibility(value);
                }}
              >
                {value === 'show' ? <Eye size={16} /> : <Moon size={15} />}
                {value === 'show' ? 'Show' : 'Dim for salvage'}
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
                {check.rareSlots.length ? 'Includes Rares' : 'Excludes Rares'}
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
            <p>
              {stage?.description}. Named items keep their rarity. Individual
              slot choices stay in place.
            </p>
            {'plan' in check && !!check.rareSlots.length && (
              <p>Rare targets · {check.rareSlots.join(', ')}</p>
            )}
          </div>
        </details>
        {!showProgress && 'plan' in check && (
          <button
            type="button"
            className="bare"
            disabled={disabled}
            aria-haspopup="dialog"
            onClick={onPersonalize}
          >
            <SlidersHorizontal size={15} aria-hidden="true" /> Personalize gear
          </button>
        )}
      </div>
      {'error' in check ? (
        <div className="quick-warning" role="alert">
          {check.error} <button onClick={onReview}>Review in editor</button>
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
                  <h2>Named targets</h2>
                  <Goal pick={firstPick} />
                  {check.named.length > 1 && (
                    <details>
                      <summary>
                        See {check.named.length - 1} more{' '}
                        {check.named.length === 2 ? 'target' : 'targets'}
                      </summary>
                      {check.named
                        .filter((g) => g !== firstPick)
                        .map((g) => (
                          <Goal key={g.slot + g.name + g.rarities} pick={g} />
                        ))}
                    </details>
                  )}
                </div>
              )}
              {check.example && (
                <div className="quick-sample">
                  <h2>
                    Simulated drops{' '}
                    <span>
                      ·{' '}
                      {build.journey && !build.journey.starter
                        ? 'Loot Forge suggestions'
                        : build.variant || 'Current gear'}
                    </span>
                    {sampleStage &&
                      ' · ' +
                        check.example.slot +
                        ' · ' +
                        strictness(sampleStage.id, sampleStage.label)}
                  </h2>
                  {([check.example.hit, check.example.miss] as const).map(
                    ({ label, result, cue }, i) => (
                      <div
                        className="quick-drop"
                        key={i}
                        data-match={i === 0}
                        data-dim={result.appearance === 'Dimmed'}
                      >
                        <SlotIcon slot={check.example!.slot} size={30} />
                        <span style={ink(result.color)}>{label}</span>
                        <strong>
                          {cue ? (
                            <Cue label={cue} />
                          ) : i === 0 ? (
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
                    ),
                  )}
                </div>
              )}
            </div>
            {!!check.plan.skipped.length && (
              <div className="quick-warning">
                Left out of this filter · {check.plan.skipped.join(', ')}.{' '}
                <button onClick={onReview}>Review skipped items</button>
              </div>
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
            <div className="quick-summary">
              <span>
                <ShieldCheck size={18} />
                {check.plan.preview.unmatched === 'dim'
                  ? 'Dimmed gear stays visible for pickup'
                  : 'Other drops stay visible'}
              </span>
              <span>
                {check.gear.length} gear{' '}
                {check.gear.length === 1 ? 'target' : 'targets'}
                {check.talismans.length > 0 &&
                  ' · ' +
                    check.talismans.length +
                    ' talisman' +
                    (check.talismans.length === 1 ? '' : 's')}{' '}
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
            In-game import is unverified. Use the manual steps if Diablo IV
            rejects the code.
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
              <p>
                {check.plan.filter.rules.length} of 25 rules ·{' '}
                {check.gear.concat(check.talismans).join(' · ')}
              </p>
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
