import { useDeferredValue, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Check,
  Copy,
  ShieldCheck,
  TrendingUp,
  X,
} from 'lucide-react';
import {
  stages,
  hasTarget,
  hasBaseTarget,
  uniques,
  affixes,
} from '@/data/index';
import { requiresStarredGA } from '@/filter/target-policy';
import type { ItemChange, UpgradePlan } from '@/filter/upgrade-plan';
import { namedOnly } from '@/filter/upgrade';
import { farmingPlan } from '@/filter/farming-plan';
import {
  readUpgradeSelection,
  saveUpgradeDraft,
} from '@/storage/upgrade-draft';
import { guideTitle, strictness } from './guide-labels';
import type { CopiedFilter } from '@/storage/copied-filter';
import { compactManualSetup, manualSetup } from '@/filter/manual-setup';
import {
  manualUpdate,
  readManualProgress,
  type ManualProgress,
} from '@/storage/manual-progress';
import type { Build, Equipment } from '@/types/index';
import { Comparison } from './comparison';
import { SlotIcon } from './equipment';

function stageFor(build: Build, item: Equipment) {
  return stages.find((s) => s.id === (item.stageOverride ?? build.stage));
}

function watchName(item: Equipment) {
  const id = item.watch?.specificIds[0];
  return id && uniques.find((u) => u.ids.includes(id))?.name;
}

function stageName(build: Build, item: Equipment) {
  if (namedOnly(item) || !hasBaseTarget(item)) return 'Named item only';
  const stage = stageFor(build, item);
  return strictness(stage?.id, stage?.label ?? build.preset);
}

function itemHint(item: Equipment, gear: Equipment[]) {
  const unique = uniques.find((u) => u.ids.includes(item.specificIds[0]));
  if (unique) return unique.name;
  const watched = watchName(item);
  if (watched) return watched;
  const others = gear.filter(
    (s) => s !== item && s.typeIds.some((id) => item.typeIds.includes(id)),
  );
  if (!others.length) return '';
  const stats = item.affixes.filter((a) => a.mode !== 'ignored');
  const distinct = stats.find((a) =>
    others.every(
      (s) => !s.affixes.some((b) => b.id === a.id && b.mode !== 'ignored'),
    ),
  );
  return affixes.find((a) => a.id === (distinct ?? stats[0])?.id)?.name ?? '';
}

function targetName(item: Equipment) {
  const unique = uniques.find((u) => u.ids.includes(item.specificIds[0]));
  return unique ? item.slot + ' · ' + unique.name : item.slot;
}

export function UpgradeBar({
  build,
  saved,
  matches,
  blocked,
  disabled,
  onOpen,
  onCompare,
  draft,
  onRevert,
}: {
  build: Build;
  saved: CopiedFilter | null;
  matches: boolean;
  blocked: boolean;
  disabled: boolean;
  onOpen: () => void;
  onCompare: () => void;
  draft: string[];
  onRevert?: () => void;
}) {
  const pins = stages.flatMap((stage) => {
    const pinned = build.equipment.filter(
      (s) => s.enabled && s.stageOverride === stage.id && !namedOnly(s),
    );
    return pinned.length
      ? [
          pinned.map((s) => s.slot).join(', ') +
            ' · ' +
            strictness(stage.id, stage.label),
        ]
      : [];
  });
  const named = build.equipment.filter((s) => s.enabled && namedOnly(s));
  if (named.length)
    pins.push(named.map((s) => s.slot).join(', ') + ' · Named item only');
  return (
    <section className="upgrade-bar" aria-label="Gear progression">
      <div>
        <strong aria-live="polite">
          {matches && <Check size={17} aria-hidden="true" />}
          {!saved
            ? 'Your next upgrade'
            : blocked
              ? 'Review needed'
              : matches
                ? saved.skipped.length
                  ? 'Matches last partial copy'
                  : 'Matches last copy'
                : 'Changed since copy'}
        </strong>
        <span>
          {draft.length
            ? 'Pending · ' + draft.join(', ')
            : pins.length
              ? pins.join(' / ')
              : 'Update one or more targets as your gear improves.'}
        </span>
      </div>
      {onRevert && (
        <button disabled={disabled} onClick={onRevert}>
          Undo upgrades
        </button>
      )}
      {saved && !matches && (
        <button onClick={onCompare}>Changes since copy</button>
      )}
      <button aria-haspopup="dialog" disabled={disabled} onClick={onOpen}>
        <TrendingUp size={18} aria-hidden="true" />{' '}
        {draft.length ? 'Resume upgrades' : 'Found an upgrade?'}
      </button>
    </section>
  );
}

function changeSummary({ item, target }: ItemChange) {
  if (namedOnly(target)) return watchName(item) + ' only';
  const changes = [];
  if (item.minimum !== target.minimum)
    changes.push(item.minimum + ' → ' + target.minimum + ' matching stats');
  if (target.ancestral && !item.ancestral) changes.push('Ancestral only');
  if (item.rarity === 12 && target.rarity === 8) changes.push('Legendary only');
  if (target.minGreater && target.minGreater !== item.minGreater)
    changes.push(
      target.minGreater +
        '+ Greater Affix' +
        (target.minGreater === 1 ? '' : 'es'),
    );
  return changes.join(' · ');
}

function Requirements({
  build,
  item,
  proposed = false,
}: {
  build: Build;
  item: Equipment;
  proposed?: boolean;
}) {
  const active = item.affixes.filter((a) => a.mode !== 'ignored');
  const label = stageName(build, item);
  const requirements = [
    item.rarity === 12 && 'Rare or Legendary',
    item.rarity === 8 && 'Legendary',
    item.rarity === 16 && 'Unique',
    item.rarity === 32 && 'Mythic',
    item.rarity === 48 && 'Unique or Mythic',
    item.ancestral && 'Ancestral only',
    item.minimum
      ? item.minimum + ' of ' + active.length + ' stats'
      : 'Any stats',
    item.minGreater
      ? item.minGreater + '+ Greater Affix' + (item.minGreater > 1 ? 'es' : '')
      : '',
    requiresStarredGA(build, item) &&
      active.some((a) => a.greater) &&
      'Starred stats must be Greater',
    item.minPower && 'Power ' + item.minPower + '+',
  ].filter(Boolean);
  return (
    <div className={proposed ? 'proposed-target' : ''}>
      <span className="manual-kicker">
        {proposed ? 'Next target' : 'Current target'}
      </span>
      <h3>
        {namedOnly(item)
          ? uniques.find((u) => u.ids.includes(item.specificIds[0]))?.name
          : label}
      </h3>
      <p>{requirements.join(' · ')}</p>
    </div>
  );
}

function labelColor(result: ItemChange['before']) {
  return result.appearance === 'Highlighted' && result.color !== undefined
    ? '#' + (result.color & 0xffffff).toString(16).padStart(6, '0')
    : undefined;
}

function DropResult({
  label,
  result,
}: {
  label: string;
  result: ItemChange['before'];
}) {
  const color = labelColor(result);
  return (
    <p className="upgrade-outcome">
      <b>{label}</b>
      <span>
        {color && <i style={{ backgroundColor: color }} aria-hidden="true" />}
        {result.appearance === 'Show normally' ? 'Visible' : result.appearance}
        {' · '}
        {result.first}
      </span>
    </p>
  );
}

function PreviewChange({
  build,
  next,
  change,
}: {
  build: Build;
  next: Build;
  change: ItemChange;
}) {
  const named = watchName(change.item);
  const watch = change.item.watch;
  return (
    <>
      <div className="upgrade-steps">
        <Requirements item={change.item} build={build} />
        <ArrowRight size={20} aria-hidden="true" />
        <Requirements item={change.target} build={next} proposed />
      </div>
      <div className="upgrade-drop">
        <span className="manual-kicker">Loses its highlight · simulated</span>
        <strong style={{ color: labelColor(change.before) }}>
          {change.sample}
        </strong>
        <DropResult label="Before" result={change.before} />
        <DropResult label="After" result={change.after} />
        <div className="remaining-match">
          <span className="manual-kicker">Still highlighted · simulated</span>
          <strong style={{ color: labelColor(change.hit.result) }}>
            {change.hit.sample}
          </strong>
          {named && watch && (
            <p>
              {watch.rarity === 48
                ? 'Unique and Mythic ' + named + ' stay highlighted.'
                : named + ' stays highlighted.'}
            </p>
          )}
        </div>
      </div>
    </>
  );
}

function checklistChanges(offer: UpgradePlan, saved: ManualProgress) {
  const slot = saved.slot;
  if (
    slot !== null &&
    (offer.changes.length !== 1 || offer.changes[0].item.slot !== slot)
  )
    return null;
  const plan = saved.compact
    ? compactManualSetup(offer.exportPlan)
    : slot === null
      ? offer.exportPlan
      : manualSetup(offer.next, slot);
  if (!plan) return null;
  const update = manualUpdate(saved, { ...plan, slot });
  return (
    update && {
      remaining: update.indices.length - update.replaced,
      kept: update.unchanged,
    }
  );
}

type Action = 'apply' | 'copy' | 'manual';

export function GearUpdate({
  build,
  previous,
  hasCopy,
  onClose,
  apply,
}: {
  build: Build;
  previous: CopiedFilter | null;
  hasCopy: boolean;
  onClose: () => void;
  apply: (
    proposal: UpgradePlan,
    action: Action,
    remaining: string[],
    chasing: string[],
  ) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [checklist] = useState(() => readManualProgress(build));
  const gear = build.equipment.filter(
    (s) => s.enabled && hasTarget(s) && !/Charm|Seal/.test(s.slot),
  );
  const [selection, setSelection] = useState(() => readUpgradeSelection(build));
  const { slots, chasing } = selection;
  const chooseGoal = !!build.journey || gear.some((s) => s.watch);
  const [focus, setFocus] = useState<string | undefined>(() => slots[0]);
  const focused = chooseGoal ? gear.find((s) => s.slot === focus) : undefined;
  const named = focused && watchName(focused);
  const review = useRef<HTMLElement>(null);
  const choices = useRef<HTMLElement>(null);
  const [unsaved, setUnsaved] = useState(false);
  const selected = useDeferredValue(selection);
  const pending = selected !== selection;
  const plan = useMemo(
    () =>
      selected.slots.length
        ? farmingPlan(build, selected.slots, selected.chasing)
        : null,
    [build, selected],
  );
  const offer = plan?.offer;
  const held = plan?.held ?? [];
  const count = offer?.changes.length ?? 0;
  const edits = useMemo(
    () =>
      offer && checklist?.entered ? checklistChanges(offer, checklist) : null,
    [offer, checklist],
  );
  const skipped = offer?.exportPlan.skipped ?? [];
  const manualFirst = !!edits && !hasCopy;
  const update = (next: string[], goals: string[] = []) => {
    setSelection({ slots: next, chasing: goals });
    setUnsaved(!saveUpgradeDraft(build, next, goals));
  };
  const choose = (slot: string, goal: 'keep' | 'improve' | 'chase') => {
    const next = slots.filter((s) => s !== slot);
    const goals = chasing.filter((s) => s !== slot);
    if (goal !== 'keep') next.push(slot);
    if (goal === 'chase') goals.push(slot);
    update(next, goals);
  };
  const toggle = (slot: string) => {
    if (!chooseGoal) {
      choose(slot, slots.includes(slot) ? 'keep' : 'improve');
      return;
    }
    setFocus(slot);
    if (review.current) review.current.scrollTop = 0;
    if (window.matchMedia?.('(max-width: 850px)').matches)
      review.current?.scrollIntoView?.({ block: 'start' });
  };
  const close = () => {
    dialog.current?.close?.();
    onClose();
  };
  const commit = (action: Action) => {
    if (!offer || pending) return;
    dialog.current?.close?.();
    apply(
      offer,
      action,
      held.map((h) => h.slot),
      held.filter((h) => chasing.includes(h.slot)).map((h) => h.slot),
    );
  };
  const available = (s: Equipment) =>
    build.unmatched !== 'hide' &&
    !s.unresolved.length &&
    hasBaseTarget(s) &&
    !namedOnly(s) &&
    (!!s.watch || stageFor(build, s)?.id !== 'final');
  const applyLabel = held.length
    ? 'Apply ' + count + ' of ' + slots.length
    : count > 1
      ? 'Apply ' + count
      : 'Apply';
  const title = guideTitle(build);
  return (
    <dialog
      className="manual-setup gear-update"
      aria-labelledby="upgrade-title"
      ref={(el) => {
        dialog.current = el;
        if (el && !el.open) el.showModal?.();
      }}
      onCancel={close}
    >
      <div className="manual-heading">
        <div>
          <h2 id="upgrade-title">What improved?</h2>
          <p>
            {title}
            {build.variant &&
              !title.endsWith(build.variant) &&
              ' · ' + build.variant}
          </p>
        </div>
        <button onClick={close} aria-label="Close upgrades">
          <X size={20} />
        </button>
      </div>
      <div className="upgrade-body">
        <section
          ref={choices}
          className="gear-choices"
          aria-label="Upgraded items"
        >
          <div className="gear-count">
            <strong>
              {slots.length
                ? slots.length + ' selected'
                : 'Select the gear you upgraded'}
            </strong>
            <button
              className="bare"
              disabled={!slots.length}
              onClick={() => {
                update([]);
                setFocus(undefined);
              }}
            >
              Clear all
            </button>
          </div>
          <div className="gear-grid">
            {gear.map((item) => {
              const name = item.slot;
              const active = slots.includes(name);
              const hint = itemHint(item, gear);
              const unchanged = !pending && held.some((h) => h.slot === name);
              return (
                <button
                  key={name}
                  aria-label={name}
                  className="upgrade-tile"
                  aria-pressed={active}
                  data-held={unchanged}
                  data-focused={focused === item}
                  aria-describedby={'hint-' + name.replaceAll(' ', '-')}
                  title={targetName(item) + ' · ' + stageName(build, item)}
                  disabled={!available(item)}
                  onClick={() => toggle(name)}
                >
                  <SlotIcon slot={name} size={23} />
                  <span>
                    <strong>{name}</strong>
                    <span id={'hint-' + name.replaceAll(' ', '-')}>
                      {unchanged
                        ? 'Unchanged'
                        : item.unresolved.length
                          ? 'Needs review'
                          : active && chooseGoal
                            ? chasing.includes(name)
                              ? 'Named item only'
                              : 'Good for now'
                            : stageName(build, item)}
                      {hint && <small>{hint}</small>}
                    </span>
                  </span>
                  {active && <Check size={16} aria-hidden="true" />}
                </button>
              );
            })}
          </div>
          {unsaved ? (
            <p role="alert">Couldn’t save your selection on this device.</p>
          ) : (
            <p>
              {slots.length
                ? 'Selection saved on this device. Close to finish later.'
                : 'Only selected items will change.'}
            </p>
          )}
        </section>
        <section
          ref={review}
          className="upgrade-review"
          aria-label="Upgrade preview"
          aria-live="polite"
          aria-busy={pending}
        >
          {focused && (
            <fieldset
              className="slot-goals"
              aria-label={focused.slot + ' goal'}
            >
              <div className="slot-goal-heading">
                <strong>{focused.slot}</strong>
                <button
                  className="bare"
                  onClick={() =>
                    choices.current?.scrollIntoView?.({ block: 'start' })
                  }
                >
                  Choose another slot
                </button>
              </div>
              <div className="slot-goal-options">
                <button
                  aria-pressed={!slots.includes(focused.slot)}
                  onClick={() => choose(focused.slot, 'keep')}
                >
                  Still looking
                </button>
                {stageFor(build, focused)?.id !== 'final' && (
                  <button
                    aria-pressed={
                      slots.includes(focused.slot) &&
                      !chasing.includes(focused.slot)
                    }
                    onClick={() => choose(focused.slot, 'improve')}
                  >
                    Good for now
                  </button>
                )}
                {named && (
                  <button
                    className="named-goal"
                    aria-pressed={chasing.includes(focused.slot)}
                    onClick={() => choose(focused.slot, 'chase')}
                  >
                    Only chasing {named}
                  </button>
                )}
              </div>
              {!slots.includes(focused.slot) && (
                <p>
                  Keep the current filter for this slot.
                  {stageFor(build, focused)?.id !== 'final'
                    ? ' Choose Good for now to preview a stricter match.'
                    : ''}
                </p>
              )}
            </fieldset>
          )}
          {pending ? (
            <p>Checking the combined filter…</p>
          ) : !plan ? (
            focused ? (
              <output className="upgrade-no-change">
                {hasCopy && !previous
                  ? 'Keep playing. Your filter already covers this. No new code needed.'
                  : 'Your current targets stay in place.'}
              </output>
            ) : (
              <div className="upgrade-empty">
                <TrendingUp size={32} aria-hidden="true" />
                <h3>
                  {gear.some(available)
                    ? 'One filter for all your upgrades'
                    : 'No items ready to tighten'}
                </h3>
                <p>
                  {build.unmatched === 'hide'
                    ? 'Switch to Show or Dim before tightening items.'
                    : gear.some(available)
                      ? chooseGoal
                        ? 'Choose a slot, then decide what to keep looking for. Review all changes together.'
                        : 'Select one or more items to preview a stricter match for each.'
                      : 'Review unresolved items in the editor. Items at Final rolls are already at the tightest stage.'}
                </p>
                {!!checklist?.entered && (
                  <p>We’ll also check which manual rules you can keep.</p>
                )}
              </div>
            )
          ) : (
            <>
              {plan.reason && (
                <div className="upgrade-blocked">{plan.reason}</div>
              )}
              {held.map(({ slot, reason, overlap }) => {
                const peer = gear.find((s) => s.slot === overlap?.slot);
                return (
                  <div key={slot} className="upgrade-blocked">
                    <strong>{slot} · No change</strong>
                    <p>{reason}</p>
                    {overlap && (
                      <>
                        <p>
                          At {overlap.stage}, this drop still matches{' '}
                          {overlap.rule}.
                        </p>
                        <p>{overlap.sample}</p>
                        {peer &&
                          available(peer) &&
                          !slots.includes(peer.slot) && (
                            <button onClick={() => toggle(peer.slot)}>
                              {chooseGoal
                                ? 'Review ' + peer.slot
                                : 'Include ' + peer.slot + ' in preview'}
                            </button>
                          )}
                      </>
                    )}
                  </div>
                );
              })}
              {offer && (
                <>
                  <div className="combined-updates">
                    {offer.changes.map((change) => (
                      <details
                        key={change.item.slot}
                        open={
                          focused
                            ? focused.slot === change.item.slot
                            : count === 1 && !held.length
                        }
                      >
                        <summary>
                          <strong>{targetName(change.item)}</strong>
                          <span>
                            {stageName(build, change.item)} →{' '}
                            {stageName(offer.next, change.target)}
                          </span>
                          <span className="gear-delta">
                            {changeSummary(change)}
                          </span>
                        </summary>
                        <PreviewChange
                          build={build}
                          next={offer.next}
                          change={change}
                        />
                      </details>
                    ))}
                  </div>
                  <p>
                    {offer.changes.some((c) => namedOnly(c.target))
                      ? 'Named items stay highlighted at every gear stage. Undo upgrades restores your previous targets.'
                      : 'These items keep their new stages until you choose Follow build.'}{' '}
                    Other targets stay the same.
                  </p>
                  {!!offer.recolored.length && (
                    <details className="upgrade-caution">
                      <summary>Other highlight colors may change</summary>
                      <p>
                        To fit 25 rules, colors may change for{' '}
                        {offer.recolored.join(', ')}.
                      </p>
                    </details>
                  )}
                  {!!skipped.length && (
                    <p className="upgrade-caution">
                      Partial filter. Skips {skipped.join(', ')} until you
                      review the missing stats.
                    </p>
                  )}
                  {previous && (
                    <details className="pending-edits">
                      <summary>
                        Also includes earlier edits. Review all changes since
                        copy
                      </summary>
                      <Comparison before={previous.build} after={offer.next} />
                    </details>
                  )}
                  {edits && (
                    <div className="gear-checklist">
                      <span>
                        Manual setup · {edits.remaining}{' '}
                        {edits.remaining === 1 ? 'edit' : 'edits'} remaining ·{' '}
                        {edits.kept} unchanged
                      </span>
                      {!manualFirst && (
                        <button onClick={() => commit('manual')}>
                          {held.length ? applyLabel : 'Apply'} &amp; review
                          edits
                        </button>
                      )}
                    </div>
                  )}
                </>
              )}
            </>
          )}
        </section>
      </div>
      <div className="upgrade-actions">
        {offer && !pending ? (
          <>
            <span>
              <ShieldCheck size={18} aria-hidden="true" />
              {offer.previousCount !== offer.exportPlan.filter.rules.length &&
                offer.previousCount + ' → '}
              {offer.exportPlan.filter.rules.length} / 25 rules · No Hide rules
              {held.length > 0 &&
                ' · Keeping ' +
                  held.map((h) => h.slot).join(', ') +
                  ' unchanged'}
              {!!skipped.length && ' · Skips ' + skipped.join(', ')}
            </span>
            <button onClick={() => commit('apply')}>
              {held.length ? applyLabel : 'Apply only'}
            </button>
            <button
              className={manualFirst ? '' : 'gold'}
              onClick={() => commit('copy')}
            >
              <Copy size={17} />
              {applyLabel} &amp; copy{skipped.length ? ' partial' : ''}
            </button>
            {manualFirst && (
              <button className="gold" onClick={() => commit('manual')}>
                {held.length ? applyLabel : 'Apply'} &amp; review edits
              </button>
            )}
          </>
        ) : (
          <button onClick={close}>
            {slots.length && !unsaved ? 'Finish later' : 'Close'}
          </button>
        )}
      </div>
    </dialog>
  );
}
