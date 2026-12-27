import { useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Check,
  Copy,
  ShieldCheck,
  TrendingUp,
  X,
} from 'lucide-react';
import { stages, hasTarget, uniques } from '@/data/index';
import { requiresStarredGA } from '@/filter/target-policy';
import {
  planUpgrades,
  type ItemChange,
  type UpgradePlan,
} from '@/filter/upgrade-plan';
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
}: {
  build: Build;
  saved: CopiedFilter | null;
  matches: boolean;
  blocked: boolean;
  disabled: boolean;
  onOpen: () => void;
  onCompare: () => void;
}) {
  const pins = build.equipment.filter((s) => s.enabled && s.stageOverride);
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
          {pins.length
            ? pins
                .map((s) => s.slot + ' · ' + stageFor(build, s)?.label)
                .join(' / ')
            : 'Update one or more targets as your gear improves.'}
        </span>
      </div>
      {saved && !matches && (
        <button onClick={onCompare}>Changes since copy</button>
      )}
      <button aria-haspopup="dialog" disabled={disabled} onClick={onOpen}>
        <TrendingUp size={18} aria-hidden="true" /> Found an upgrade?
      </button>
    </section>
  );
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
  const label = stageFor(build, item)?.label;
  const requirements = [
    item.rarity === 12 && 'Rare or Legendary',
    item.rarity === 8 && 'Legendary',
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
      <h3>{label}</h3>
      <p>{requirements.join(' · ')}</p>
    </div>
  );
}

function DropResult({
  label,
  result,
}: {
  label: string;
  result: ItemChange['before'];
}) {
  const color =
    result.appearance === 'Highlighted' && result.color !== undefined
      ? '#' + (result.color & 0xffffff).toString(16).padStart(6, '0')
      : undefined;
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
  return (
    <>
      <div className="upgrade-steps">
        <Requirements item={change.item} build={build} />
        <ArrowRight size={20} aria-hidden="true" />
        <Requirements item={change.target} build={next} proposed />
      </div>
      <div className="upgrade-drop">
        <span className="manual-kicker">Simulated drop</span>
        <strong>{change.sample}</strong>
        <DropResult label="Before" result={change.before} />
        <DropResult label="After" result={change.after} />
        <details>
          <summary>See a drop that still lights up</summary>
          <strong>{change.hit.sample}</strong>
          <DropResult label="After" result={change.hit.result} />
        </details>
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
      total: plan.filter.rules.length,
    }
  );
}

type Action = 'apply' | 'copy' | 'manual';

export function GearUpdate({
  build,
  previous,
  onClose,
  apply,
}: {
  build: Build;
  previous: CopiedFilter | null;
  onClose: () => void;
  apply: (proposal: UpgradePlan, action: Action) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [checklist] = useState(() => readManualProgress(build));
  const gear = build.equipment.filter(
    (s) => s.enabled && hasTarget(s) && !/Charm|Seal/.test(s.slot),
  );
  const [slots, selectSlots] = useState(() => [
    gear.find(
      (s) =>
        s.slot === checklist?.slot &&
        checklist.entered &&
        !s.unresolved.length &&
        stageFor(build, s)?.id !== 'final',
    )?.slot ??
      gear.find(
        (s) => !s.unresolved.length && stageFor(build, s)?.id !== 'final',
      )?.slot ??
      gear[0]?.slot ??
      '',
  ]);
  const [slot] = slots;
  const remaining = gear.filter(
    (s) =>
      !slots.includes(s.slot) &&
      !s.unresolved.length &&
      stageFor(build, s)?.id !== 'final',
  );
  const multiple = slots.length > 1;
  const add = (name: string) => {
    if (remaining.some((s) => s.slot === name)) selectSlots([...slots, name]);
  };
  const proposal = useMemo(() => planUpgrades(build, slots), [build, slots]);
  const offer = 'next' in proposal ? proposal : null;
  const edits = useMemo(
    () =>
      offer && checklist?.entered ? checklistChanges(offer, checklist) : null,
    [offer, checklist],
  );
  const blocked = 'reason' in proposal ? proposal : null;
  const overlap = blocked?.overlap;
  const skipped = offer?.exportPlan.skipped ?? [];
  const close = () => {
    dialog.current?.close?.();
    onClose();
  };
  const commit = (action: Action) => {
    if (!offer) return;
    dialog.current?.close?.();
    apply(offer, action);
  };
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
          <h2 id="upgrade-title">Found an upgrade?</h2>
          <p>
            {build.name}
            {build.variant &&
              !build.name.endsWith(build.variant) &&
              ' · ' + build.variant}
          </p>
        </div>
        <button onClick={close} aria-label="Cancel upgrade">
          <X size={20} />
        </button>
      </div>
      <div className="upgrade-body">
        {slot && (
          <div className="gear-choices">
            {!multiple ? (
              <label className="upgrade-picker">
                <SlotIcon slot={slot} size={34} />
                <span>Which item improved?</span>
                <select
                  aria-label="Upgraded item"
                  value={slot}
                  onChange={(e) => selectSlots([e.target.value])}
                >
                  {gear.map((s) => (
                    <option value={s.slot} key={s.slot}>
                      {targetName(s)}
                      {s.unresolved.length ? ' · Needs review' : ''}
                    </option>
                  ))}
                </select>
              </label>
            ) : (
              <div className="gear-selected">
                <span>{slots.length} items selected</span>
                <div>
                  {slots.map((name) => (
                    <button
                      key={name}
                      aria-label={'Remove ' + name}
                      onClick={() =>
                        selectSlots(slots.filter((s) => s !== name))
                      }
                    >
                      {name}
                      <X size={14} />
                    </button>
                  ))}
                </div>
              </div>
            )}
            {!!remaining.length && (
              <select
                aria-label="Add another item"
                className="gear-add"
                value=""
                onChange={(e) => add(e.target.value)}
              >
                <option value="" disabled>
                  + Add item
                </option>
                {remaining.map((s) => (
                  <option value={s.slot} key={s.slot}>
                    {targetName(s)}
                  </option>
                ))}
              </select>
            )}
          </div>
        )}
        <div aria-live="polite" key={slots.join('|')}>
          {offer ? (
            <>
              {multiple ? (
                <div className="combined-updates">
                  {offer.changes.map((change) => (
                    <details key={change.item.slot}>
                      <summary>
                        <strong>{targetName(change.item)}</strong>
                        <span>
                          {stageFor(build, change.item)?.label} →{' '}
                          {stageFor(offer.next, change.target)?.label}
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
              ) : (
                <PreviewChange
                  build={build}
                  next={offer.next}
                  change={offer.changes[0]}
                />
              )}
              <p>
                {multiple
                  ? 'These items keep their new stages'
                  : slot + ' stays at this stage'}{' '}
                until you choose <strong>Follow build</strong>. Your other
                targets stay the same.
              </p>
              {!!offer.recolored.length && (
                <details className="upgrade-caution">
                  <summary>
                    Highlight colors also change on{' '}
                    {offer.recolored.length === 1
                      ? offer.recolored[0]
                      : offer.recolored.length + ' other slots'}
                  </summary>
                  <p>
                    Loot Forge fits the highlight colors into 25 rules. Check
                    the simulated examples for {offer.recolored.join(', ')}.
                  </p>
                </details>
              )}
              {!!skipped.length && (
                <p className="upgrade-caution">
                  Partial filter. Skips {skipped.join(', ')} until you review
                  the missing stats.
                </p>
              )}
              {previous && (
                <details className="pending-edits" key={slot}>
                  <summary>
                    Also includes earlier edits. Review all changes since copy
                  </summary>
                  <Comparison before={previous.build} after={offer.next} />
                </details>
              )}
              {edits && (
                <div className="gear-checklist">
                  <span>
                    Manual setup · {edits.remaining} of {edits.total}{' '}
                    {edits.total === 1 ? 'rule' : 'rules'} to replace
                  </span>
                  <button onClick={() => commit('manual')}>
                    Apply &amp; review edits
                  </button>
                </div>
              )}
            </>
          ) : (
            <div className="upgrade-blocked">
              <strong>
                {multiple && blocked?.slot && blocked.slot + ' · '}
                {blocked?.reason}
              </strong>
              {overlap && (
                <>
                  <p>
                    Even at {overlap.stage}, this simulated drop would still
                    match <strong>{overlap.rule}</strong>.
                  </p>
                  <p>{overlap.sample}</p>
                  {remaining.some((s) => s.slot === overlap.slot) && (
                    <button onClick={() => add(overlap.slot)}>
                      Include {overlap.slot} in preview
                    </button>
                  )}
                </>
              )}
              {multiple && (
                <p>
                  No items have changed. Remove a blocked item to continue with
                  the others.
                </p>
              )}
            </div>
          )}
        </div>
      </div>
      <div className="upgrade-actions">
        {offer ? (
          <>
            <span>
              <ShieldCheck size={18} aria-hidden="true" />{' '}
              {offer.previousCount !== offer.exportPlan.filter.rules.length &&
                offer.previousCount + ' → '}
              {offer.exportPlan.filter.rules.length} / 25 rules · No Hide rules
            </span>
            <button onClick={() => commit('apply')}>Apply only</button>
            <button className="gold" onClick={() => commit('copy')}>
              <Copy size={17} />{' '}
              {skipped.length
                ? 'Apply & copy partial'
                : multiple
                  ? 'Apply ' + slots.length + ' & copy'
                  : 'Apply & copy'}
            </button>
          </>
        ) : (
          <button onClick={close}>Close</button>
        )}
      </div>
    </dialog>
  );
}
