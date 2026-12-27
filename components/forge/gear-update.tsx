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
import { nextUpgrade } from '@/filter/upgrade';
import type { CopiedFilter } from '@/storage/copied-filter';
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
            : 'Tighten one item as your gear improves.'}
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

type Proposal = Extract<ReturnType<typeof nextUpgrade>, { next: Build }>;

function DropResult({
  label,
  result,
}: {
  label: string;
  result: Proposal['before'];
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

export function GearUpdate({
  build,
  previous,
  onClose,
  apply,
}: {
  build: Build;
  previous: CopiedFilter | null;
  onClose: () => void;
  apply: (proposal: Proposal, copy: boolean) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const gear = build.equipment.filter(
    (s) => s.enabled && hasTarget(s) && !/Charm|Seal/.test(s.slot),
  );
  const [slot, pick] = useState(
    () =>
      gear.find(
        (s) => !s.unresolved.length && stageFor(build, s)?.id !== 'final',
      )?.slot ??
      gear[0]?.slot ??
      '',
  );
  const item = gear.find((s) => s.slot === slot);
  const proposal = useMemo(() => nextUpgrade(build, slot), [build, slot]);
  const offer = 'next' in proposal ? proposal : null;
  const nextItem = offer?.next.equipment.find((s) => s.slot === slot);
  const skipped = offer?.exportPlan.skipped ?? [];
  const close = () => {
    dialog.current?.close?.();
    onClose();
  };
  const commit = (copy: boolean) => {
    if (!offer) return;
    dialog.current?.close?.();
    apply(offer, copy);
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
        {item && (
          <label className="upgrade-picker">
            <SlotIcon slot={slot} size={34} />
            <span>Which item did you improve?</span>
            <select
              aria-label="Upgraded item"
              value={slot}
              onChange={(e) => pick(e.target.value)}
            >
              {gear.map((s) => (
                <option value={s.slot} key={s.slot}>
                  {targetName(s)}
                  {s.unresolved.length ? ' · Needs review' : ''}
                </option>
              ))}
            </select>
          </label>
        )}
        <div aria-live="polite">
          {offer && nextItem && item ? (
            <>
              <div className="upgrade-steps">
                <Requirements item={item} build={build} />
                <ArrowRight size={20} aria-hidden="true" />
                <Requirements item={nextItem} build={offer.next} proposed />
              </div>
              <div className="upgrade-drop">
                <span className="manual-kicker">Simulated drop</span>
                <strong>{offer.sample}</strong>
                <DropResult label="Before" result={offer.before} />
                <DropResult label="After" result={offer.after} />
                <details>
                  <summary>See a drop that still lights up</summary>
                  <strong>{offer.hit.sample}</strong>
                  <DropResult label="After" result={offer.hit.result} />
                </details>
              </div>
              <p>
                {slot} will stay at this stage until you choose{' '}
                <strong>Follow build</strong>. Your other targets stay the same.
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
            </>
          ) : (
            <p className="upgrade-caution">
              {'reason' in proposal && proposal.reason}
            </p>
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
            <button onClick={() => commit(false)}>Apply only</button>
            <button className="gold" onClick={() => commit(true)}>
              <Copy size={17} />{' '}
              {skipped.length ? 'Apply & copy partial' : 'Apply & copy'}
            </button>
          </>
        ) : (
          <button onClick={close}>Close</button>
        )}
      </div>
    </dialog>
  );
}
