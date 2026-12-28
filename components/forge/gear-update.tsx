import { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Check,
  ChevronDown,
  CircleCheck,
  CircleAlert,
  ClipboardList,
  Copy,
  History,
  ShieldCheck,
  TrendingUp,
  X,
} from 'lucide-react';
import {
  hasBaseTarget,
  hasTarget,
  uniques,
  affixes,
  talismanSets,
} from '@/data/index';
import {
  goalName,
  goalOptions,
  goalStats,
  progressLabel,
} from '@/filter/slot-goals';
import { hasSealRequirements } from '@/filter/progression';
import { seasonalBuild, seasonalSlot } from '@/filter/seasonal';
import { requiresStarredGA } from '@/filter/target-policy';
import type { ItemChange, UpgradePlan } from '@/filter/upgrade-plan';
import { namedOnly } from '@/filter/upgrade';
import { farmingPlan } from '@/filter/farming-plan';
import {
  readUpgradeSelection,
  saveUpgradeDraft,
} from '@/storage/upgrade-draft';
import { guideTitle } from './guide-labels';
import type { CopiedFilter } from '@/storage/copied-filter';
import { compactManualSetup, manualSetup } from '@/filter/manual-setup';
import {
  manualUpdate,
  readManualProgress,
  type checklistStatus,
  type ManualProgress,
} from '@/storage/manual-progress';
import type { Build, Equipment, SlotGoal, SlotGoals } from '@/types/index';
import { Comparison } from './comparison';
import { SlotIcon } from './equipment';

const talisman = (item: Equipment) => /Charm|Seal/.test(item.slot);

const actions: Record<SlotGoal, string> = {
  improve: 'Good for now',
  chase: 'Only chasing',
  found: 'Found',
  mythic: 'Found Mythic',
  final: 'Final rolls',
  pause: 'Done for now',
  resume: 'Resume looking',
};

function goalLabel(goal: SlotGoal, item: Equipment, compact = false) {
  if (goal === 'found') {
    if (talisman(item)) return 'Found';
    if (
      item.obtained ||
      (!item.watch && item.rarity === 48 && !namedOnly(item))
    )
      return (
        'Require ' +
        ((item.minGreater ?? 0) + 1) +
        '+ GA on ' +
        (item.rarity === 48
          ? 'either'
          : item.rarity === 32
            ? 'Mythic'
            : 'Unique')
      );
    if ((item.watch?.rarity ?? item.rarity) === 48) return 'Found Unique';
  }
  const name =
    !compact && (goal === 'chase' || goal === 'found') ? goalName(item) : null;
  return name ? actions[goal] + ' ' + name : actions[goal];
}

function itemHint(item: Equipment, gear: Equipment[]) {
  const named = goalName(item);
  if (named) return named;
  if (item.setId) return talismanSets.find((s) => s.id === item.setId)?.name;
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

function setupLabel(manual: NonNullable<ReturnType<typeof checklistStatus>>) {
  if (manual.state === 'started') return 'Manual setup in progress';
  if (manual.state === 'complete') return 'Checklist marked complete';
  return 'Review manual setup';
}

function targetProgress(build: Build, item: Equipment) {
  const name =
    !item.paused && (item.obtained || namedOnly(item))
      ? targetName(item)
      : item.slot;
  return name + ' · ' + progressLabel(build, item);
}

function progressSummary(
  build: Build,
  slots: Equipment[],
  recent: string[],
  draft: string[],
) {
  const names = (list: string[]) =>
    list.length > 2 ? list.length + ' slots' : list.join(', ');
  if (draft.length) return 'Pending · ' + names(draft);
  if (!slots.length) return;
  if (recent.length > 1) return 'Last update · ' + names(recent);
  const first = slots[0];
  const paused = slots.filter((s) => s.paused).length;
  if (slots.length > 1 && !recent.length)
    return (
      slots.length +
      ' personalized slots' +
      (paused ? ' · ' + paused + ' done for now' : '')
    );
  return [
    targetProgress(build, first),
    slots.length > 1 && '+' + (slots.length - 1) + ' more',
  ]
    .filter(Boolean)
    .join(' · ');
}

type UpgradeBarProps = {
  build: Build;
  saved: CopiedFilter | null;
  matches: boolean;
  blocked: boolean;
  disabled: boolean;
  onOpen: () => void;
  onCompare: () => void;
  draft: string[];
  onRevert?: () => void;
  recent?: string[];
  manual?: ReturnType<typeof checklistStatus>;
};

function filterStatus({
  build,
  saved,
  matches,
  blocked,
  manual,
}: UpgradeBarProps) {
  if (blocked)
    return {
      label: 'Review needed',
      note: 'Resolve the filter issues before copying.',
      Icon: CircleAlert,
    };
  if (saved && !matches)
    return {
      label: 'Changed since copy',
      note: 'Copy again to apply.',
      Icon: CircleAlert,
    };
  const review = manual?.state === 'changed' || manual?.state === 'replace';
  if (saved)
    return {
      label: saved.skipped.length
        ? 'Matches last partial copy'
        : 'Matches last copy',
      note: saved.skipped.length
        ? 'Left out · ' + saved.skipped.join(', ')
        : manual && setupLabel(manual),
      Icon: review ? CircleAlert : CircleCheck,
    };
  if (manual)
    return {
      label: setupLabel(manual),
      note: manual.scope,
      Icon: review ? CircleAlert : ClipboardList,
    };
  return {
    label: build.journey
      ? 'Working toward ' + build.journey.linked
      : 'Your gear targets',
    Icon: TrendingUp,
  };
}

export function UpgradeBar(props: UpgradeBarProps) {
  const { build, saved, matches, disabled, onOpen, onCompare, onRevert } =
    props;
  const targets = seasonalBuild(build).equipment.filter(hasTarget);
  const active = (name: string) => targets.some((s) => s.slot === name);
  const draft = props.draft.filter(active);
  const recent = props.recent?.filter(active) ?? [];
  const slots = targets
    .filter(
      (item) =>
        recent.includes(item.slot) ||
        item.paused ||
        (item.enabled && (item.stageOverride || item.obtained)),
    )
    .sort(
      (a, b) =>
        Number(recent.includes(b.slot)) - Number(recent.includes(a.slot)),
    );
  const summary = progressSummary(build, slots, recent, draft);
  const expandable =
    slots.length > 1 ||
    draft.length > 2 ||
    (draft.length > 0 && slots.length > 0);
  const { label, note, Icon } = filterStatus(props);
  return (
    <section
      className="upgrade-bar return-strip"
      aria-label="Gear progression"
      data-attention={Icon === CircleAlert}
    >
      <div className="return-status">
        <strong aria-live="polite">
          <Icon size={17} aria-hidden="true" />
          {label}
        </strong>
        {note && <p>{note}</p>}
        {summary &&
          (expandable ? (
            <details
              key={JSON.stringify([
                build.id,
                build.variant,
                build.variants?.activeId,
                draft,
                recent,
              ])}
            >
              <summary>
                {summary}
                <ChevronDown size={15} aria-hidden="true" />
              </summary>
              {draft.length > 0 && <p>Awaiting review · {draft.join(', ')}</p>}
              {!!slots.length && (
                <ul aria-label="Current gear targets">
                  {slots.map((item) => (
                    <li key={item.slot}>
                      <SlotIcon slot={item.slot} size={16} />
                      {targetProgress(build, item)}
                      {recent.includes(item.slot) && <small>Last update</small>}
                    </li>
                  ))}
                </ul>
              )}
            </details>
          ) : (
            <p>{summary}</p>
          ))}
      </div>
      <div className="return-actions">
        {onRevert && (
          <button disabled={disabled} onClick={onRevert}>
            <History size={16} aria-hidden="true" /> Undo upgrades
          </button>
        )}
        {saved && !matches && (
          <button disabled={disabled} onClick={onCompare}>
            Changes since copy
          </button>
        )}
        <button aria-haspopup="dialog" disabled={disabled} onClick={onOpen}>
          <TrendingUp size={17} aria-hidden="true" />{' '}
          {draft.length ? 'Resume upgrades' : 'Found an upgrade?'}
        </button>
      </div>
    </section>
  );
}

function tracksFind(change: ItemChange) {
  return change.goal === 'found' && talisman(change.item);
}

function visibleChange(change: ItemChange) {
  return {
    ...change,
    item: seasonalSlot(change.item),
    target: seasonalSlot(change.target),
  };
}

function changeSummary({ item, target, goal }: ItemChange) {
  if (goal === 'pause')
    return item.watch
      ? 'Pause the entire slot, including ' + goalName(item)
      : 'Stop highlighting this target';
  if (goal === 'resume') return 'Restore the saved requirements';
  if (namedOnly(target)) return goalName(item) + ' only';
  if (goal === 'found' || goal === 'mythic') {
    const count = target.minGreater ?? 1;
    return (
      (target.rarity === 48
        ? 'Unique or Mythic '
        : target.rarity === 32
          ? 'Mythic '
          : 'Unique ') +
      goalName(target) +
      ' · ' +
      count +
      '+ Greater Affix' +
      (count === 1 ? '' : 'es')
    );
  }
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
  const label = progressLabel(build, item);
  const requirements = [
    item.setId && talismanSets.find((s) => s.id === item.setId)?.name,
    item.rarity === 4 && 'Rare',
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
      <h3>{!item.paused && namedOnly(item) ? goalName(item) : label}</h3>
      {item.paused ? (
        <p>Saved for later. Other slots can still match.</p>
      ) : item.watch && !hasBaseTarget(item) ? (
        <p>{goalName(item)}</p>
      ) : (
        <>
          <p>{requirements.join(' · ')}</p>
          {item.obtained && item.watch?.rarity === 32 && (
            <p>Any Mythic copy also qualifies.</p>
          )}
        </>
      )}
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
  const resume = change.goal === 'resume';
  const pause = change.goal === 'pause';
  const watch = change.target.watch;
  const named = watch && goalName(change.target);
  return (
    <>
      <div className="upgrade-steps">
        <Requirements item={change.item} build={build} />
        <ArrowRight size={20} aria-hidden="true" />
        <Requirements item={change.target} build={next} proposed />
      </div>
      <div className="upgrade-drop">
        <span className="manual-kicker">
          {resume ? 'Highlight restored' : 'Loses its highlight'} · simulated
        </span>
        <strong
          style={{ color: labelColor(resume ? change.after : change.before) }}
        >
          {change.sample}
        </strong>
        <DropResult label="Before" result={change.before} />
        <DropResult label="After" result={change.after} />
        {!resume && (
          <div className="remaining-match">
            <span className="manual-kicker">
              {pause ? 'Another target stays highlighted' : 'Still highlighted'}{' '}
              · simulated
            </span>
            <strong style={{ color: labelColor(change.hit.result) }}>
              {change.hit.sample}
            </strong>
            {named && watch && !pause && (
              <p>
                {watch.rarity === 48
                  ? 'Unique and Mythic ' + named + ' stay highlighted.'
                  : (watch.rarity === 32 ? 'Mythic ' : 'Unique ') +
                    named +
                    ' stays highlighted.'}
              </p>
            )}
          </div>
        )}
      </div>
    </>
  );
}

function checklistChanges(offer: UpgradePlan, saved: ManualProgress) {
  const slot = saved.slot;
  if (
    slot !== null &&
    (offer.changes.length !== 1 ||
      offer.changes[0].item.slot !== slot ||
      offer.changes[0].target.paused)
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
  initialSlot,
  previous,
  hasCopy,
  onClose,
  apply,
}: {
  build: Build;
  previous: CopiedFilter | null;
  initialSlot?: string;
  hasCopy: boolean;
  onClose: () => void;
  apply: (
    proposal: UpgradePlan,
    action: Action,
    remaining: string[],
    chasing: string[],
    goals?: SlotGoals,
  ) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [checklist] = useState(() => readManualProgress(build));
  const gear = seasonalBuild(build).equipment.filter(
    (s) =>
      (s.enabled || s.paused) &&
      hasTarget(s) &&
      (s.slot !== 'Seal' || hasSealRequirements(s)),
  );
  const equipment = gear.filter((item) => !talisman(item));
  const charms = gear.filter(talisman);
  const [selection, setSelection] = useState(() => readUpgradeSelection(build));
  const { slots, chasing, goals = {} } = selection;
  const [focus, setFocus] = useState<{ slot: string } | undefined>(() =>
    initialSlot
      ? { slot: initialSlot }
      : slots[0]
        ? { slot: slots[0] }
        : undefined,
  );
  const focused = gear.find((s) => s.slot === focus?.slot);
  const review = useRef<HTMLElement>(null);
  const choices = useRef<HTMLElement>(null);
  const currentGoal = (slot: string) =>
    slots.includes(slot)
      ? chasing.includes(slot)
        ? 'chase'
        : (goals[slot] ?? 'improve')
      : 'keep';
  const activeGoal = focused && currentGoal(focused.slot);
  const options = focused ? goalOptions(build, focused) : [];
  const named =
    focused &&
    (talisman(focused)
      ? focused.setId
        ? itemHint(focused, gear)
        : goalName(focused)
      : (focused.obtained || options.includes('mythic')) && goalName(focused));
  const stats = focused && talisman(focused) && goalStats(focused).join(' · ');
  useEffect(() => {
    if (!focus) return;
    const target = review.current;
    if (!target) return;
    target.scrollTop = 0;
    target
      .querySelector<HTMLButtonElement>('.slot-goals button[aria-pressed=true]')
      ?.focus?.({ preventScroll: true });
    if (window.matchMedia?.('(max-width: 850px)').matches)
      target.scrollIntoView?.({ block: 'start' });
    else
      choices.current
        ?.querySelector('[data-focused="true"]')
        ?.scrollIntoView?.({ block: 'nearest' });
  }, [focus]);
  const [unsaved, setUnsaved] = useState(false);
  const selected = useDeferredValue(selection);
  const pending = selected !== selection;
  const plan = useMemo(
    () =>
      selected.slots.length
        ? farmingPlan(build, selected.slots, selected.chasing, selected.goals)
        : null,
    [build, selected],
  );
  const offer = plan?.offer;
  const tracking = offer?.changes.every(tracksFind);
  const held = plan?.held ?? [];
  const count = offer?.changes.length ?? 0;
  const edits = useMemo(
    () =>
      offer && !tracking && checklist?.entered
        ? checklistChanges(offer, checklist)
        : null,
    [offer, checklist, tracking],
  );
  const skipped = offer?.exportPlan.skipped ?? [];
  const manualFirst = !!edits && !hasCopy;
  const update = (
    next: string[],
    namedSlots: string[] = [],
    overrides: SlotGoals = {},
  ) => {
    setSelection({ slots: next, chasing: namedSlots, goals: overrides });
    setUnsaved(!saveUpgradeDraft(build, next, namedSlots, overrides));
  };
  const choose = (slot: string, goal: 'keep' | SlotGoal) => {
    const next = slots.filter((s) => s !== slot);
    const namedSlots = chasing.filter((s) => s !== slot);
    const overrides = { ...goals };
    delete overrides[slot];
    if (goal !== 'keep') next.push(slot);
    if (goal === 'chase') namedSlots.push(slot);
    else if (goal !== 'keep' && goal !== 'improve') overrides[slot] = goal;
    update(next, namedSlots, overrides);
  };
  const select = (slot: string) => setFocus({ slot });
  const backToSlots = () => {
    const tile = choices.current?.querySelector<HTMLButtonElement>(
      '[data-focused=true]',
    );
    tile?.focus?.();
    tile?.scrollIntoView?.({ block: 'nearest' });
  };
  const close = () => {
    dialog.current?.close?.();
    onClose();
  };
  const commit = (action: Action) => {
    if (!offer || pending) return;
    dialog.current?.close?.();
    const remaining = held.map((h) => h.slot);
    apply(
      offer,
      action,
      remaining,
      remaining.filter((slot) => chasing.includes(slot)),
      Object.fromEntries(
        Object.entries(goals).filter(([slot]) => remaining.includes(slot)),
      ),
    );
  };
  const available = (s: Equipment) => goalOptions(build, s).length > 0;
  const tiles = (items: Equipment[]) => (
    <div className="gear-grid">
      {items.map((item) => {
        const name = item.slot;
        const choice = currentGoal(name);
        const active = choice !== 'keep';
        const hint = itemHint(item, gear);
        const unchanged = !pending && held.some((h) => h.slot === name);
        const status = progressLabel(build, item);
        return (
          <button
            key={name}
            aria-label={name}
            className="upgrade-tile"
            aria-pressed={active}
            data-held={unchanged}
            data-focused={focused === item}
            data-paused={!!item.paused}
            aria-describedby={'hint-' + name.replaceAll(' ', '-')}
            title={targetName(item) + ' · ' + status}
            disabled={!available(item)}
            onClick={() => select(name)}
          >
            <SlotIcon slot={name} size={23} />
            <span>
              <strong>{name}</strong>
              <span id={'hint-' + name.replaceAll(' ', '-')}>
                {unchanged
                  ? 'Unchanged'
                  : item.unresolved.length
                    ? 'Needs review'
                    : active
                      ? goalLabel(choice, item, true)
                      : status}
                {hint && <small>{hint}</small>}
              </span>
            </span>
            {active && <Check size={16} aria-hidden="true" />}
          </button>
        );
      })}
    </div>
  );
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
              {slots.length ? slots.length + ' selected' : 'Choose a slot'}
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
          {!!equipment.length && tiles(equipment)}
          {!!charms.length && (
            <details
              className="gear-talismans"
              open={
                !equipment.length ||
                charms.some(
                  (item) => slots.includes(item.slot) || focused === item,
                )
              }
            >
              <summary>Talismans · {charms.length}</summary>
              {tiles(charms)}
            </details>
          )}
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
                <strong>
                  {focused.slot} · {progressLabel(build, focused)}
                  {named && <small>{named}</small>}
                </strong>
                <button className="bare" onClick={backToSlots}>
                  Choose another slot
                </button>
              </div>
              {stats && <p>{stats}</p>}
              <div className="slot-goal-options">
                <button
                  aria-pressed={activeGoal === 'keep'}
                  onClick={() => choose(focused.slot, 'keep')}
                >
                  {focused.paused
                    ? 'Keep paused'
                    : focused.obtained && talisman(focused)
                      ? 'Keep found'
                      : 'Still looking'}
                </button>
                {options.map((goal) => (
                  <button
                    key={goal}
                    aria-pressed={activeGoal === goal}
                    className={
                      (goal === 'found' && !named) || goal === 'chase'
                        ? 'named-goal'
                        : undefined
                    }
                    onClick={() => choose(focused.slot, goal)}
                  >
                    {goalLabel(goal, focused)}
                  </button>
                ))}
              </div>
            </fieldset>
          )}
          {pending ? (
            <p>Checking the combined filter…</p>
          ) : !plan ? (
            focused ? (
              <output className="upgrade-no-change">
                {focused.paused
                  ? 'This target stays paused.'
                  : hasCopy && !previous
                    ? 'Already covered by your filter.'
                    : 'No changes.'}
              </output>
            ) : (
              <div className="upgrade-empty">
                <TrendingUp size={32} aria-hidden="true" />
                <h3>
                  {gear.some(available)
                    ? 'One filter for all your upgrades'
                    : 'No items ready to change'}
                </h3>
                <p>
                  {build.unmatched === 'hide'
                    ? 'Hide is paused. Select Show or Dim in Other gear to replace the saved Hide setting before changing items.'
                    : gear.some(available)
                      ? 'Choose a slot and set your next target. Review the drops that change before you apply.'
                      : 'Review your targets in the editor.'}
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
                            <button onClick={() => select(peer.slot)}>
                              Review {peer.slot}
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
                    {offer.changes.map(visibleChange).map((change) =>
                      tracksFind(change) ? (
                        <p key={change.item.slot} className="recorded-find">
                          <CircleCheck size={17} aria-hidden="true" />
                          {count > 1 && (
                            <strong>{targetName(change.item)}</strong>
                          )}
                          Filter unchanged
                        </p>
                      ) : (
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
                              {progressLabel(build, change.item)} →{' '}
                              {progressLabel(offer.next, change.target)}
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
                      ),
                    )}
                  </div>
                  {!tracking && (
                    <p>
                      {offer.changes.some((c) => c.target.paused)
                        ? 'Paused targets keep their settings. Choose Resume looking to restore them.'
                        : 'Undo upgrades restores the previous settings.'}{' '}
                      Other targets stay the same.
                    </p>
                  )}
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
                  {!tracking && previous && (
                    <details className="pending-edits">
                      <summary>
                        Also includes earlier edits. Review all changes since
                        copy
                      </summary>
                      <Comparison
                        before={previous.build}
                        after={offer.next}
                        copy={previous}
                      />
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
        {offer && !pending && tracking ? (
          <button className="gold" onClick={() => commit('apply')}>
            {applyLabel}
          </button>
        ) : offer && !pending ? (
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
