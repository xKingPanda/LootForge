import { useMemo, useRef, useState, type ReactNode } from 'react';
import {
  ChevronRight,
  CircleCheck,
  Compass,
  ExternalLink,
  Gem,
  Hammer,
  KeyRound,
  MapPin,
  Pause,
  ShieldQuestion,
  Skull,
  TriangleAlert,
  X,
} from 'lucide-react';
import { affixes } from '@/data/index';
import {
  farmPlan,
  farmSeason,
  unavailableItem,
  type FarmGroup,
} from '@/filter/farm-routes';
import type { SeasonTarget } from '@/filter/season-targets';
import { progressLabel } from '@/filter/slot-goals';
import {
  gateFor,
  selectRun,
  supplies,
  type FarmAccess,
  type Supply,
} from '@/filter/farm-run';
import { farmKey, readAccess } from '@/storage/farm-access';
import type { Build, Equipment } from '@/types/index';
import { EtchedGear } from './etched-gear';

type Props = {
  build: Build;
  onClose: () => void;
  onSlot: (slot: string) => void;
  onProfile: (id: string) => void;
  refresh?: ReactNode;
};

function stats(item: Equipment) {
  return item.affixes
    .filter((a) => a.mode !== 'ignored')
    .map((a) => {
      const label = affixes.find((x) => x.id === a.id)?.name;
      return label && (a.greater ? '★ ' : '') + label;
    })
    .filter(Boolean)
    .join(' · ');
}

function roll(build: Build, t: SeasonTarget, next: boolean) {
  const item = !next && build.equipment.find((s) => s.slot === t.slot);
  if (t.obtained && /Charm|Seal/.test(t.slot)) return 'Found';
  if (!t.ids.length)
    return (
      item &&
      (stats(item) || (t.state === 'improving' && progressLabel(build, item)))
    );
  if (item && t.state === 'improving' && item.obtained)
    return progressLabel(build, item);
  return t.rarity === 32
    ? 'Mythic'
    : t.rarity === 16
      ? 'Unique'
      : 'Unique or Mythic';
}

function FarmRow({
  build,
  target: t,
  next,
  onSlot,
}: {
  build: Build;
  target: SeasonTarget;
  next: boolean;
  onSlot: Props['onSlot'];
}) {
  const inactive = t.ids.some(unavailableItem);
  const actionable =
    !next && t.canUpdate && (!inactive || t.state === 'paused');
  const detail = !inactive && roll(build, t, next);
  const contents = (
    <>
      <EtchedGear slot={t.slot} size={36} />
      <span className="farm-item">
        <strong>{t.name}</strong>
        {t.name !== t.label && (
          <small>
            {t.label}
            {!next &&
              t.alsoNeededNext &&
              build.journey &&
              ' → ' + build.journey.linked}
          </small>
        )}
      </span>
      {detail && (
        <span className="farm-roll" data-mythic={t.rarity === 32}>
          {detail}
        </span>
      )}
      {actionable && <ChevronRight size={16} aria-hidden="true" />}
    </>
  );
  return actionable ? (
    <button
      className="farm-row"
      aria-label={['Update ' + t.label, t.label !== t.name && t.name, detail]
        .filter(Boolean)
        .join(' · ')}
      aria-haspopup="dialog"
      onClick={() => onSlot(t.slot)}
    >
      {contents}
    </button>
  ) : (
    <div className="farm-row">{contents}</div>
  );
}

const tiers = [
  'Pre-Torment',
  'I',
  'II',
  'III',
  'IV',
  'V',
  'VI',
  'VII',
  'VIII',
  'IX',
  'X',
  'XI',
  'XII',
];

function FarmControls({
  choices,
  access,
  onChange,
}: {
  choices: Supply[];
  access: FarmAccess;
  onChange: (access: FarmAccess) => void;
}) {
  const checked = access.keys ?? [];
  const active = choices.filter((k) => checked.includes(k));
  return (
    <div className="farm-controls">
      <select
        aria-label="Difficulty"
        value={access.difficulty ?? ''}
        onChange={(e) =>
          onChange({
            ...access,
            difficulty:
              e.target.value === '' ? undefined : Number(e.target.value),
          })
        }
      >
        <option value="">Difficulty</option>
        {tiers.map((label, level) => (
          <option key={label} value={level}>
            {level ? 'Torment ' + label : label}
          </option>
        ))}
      </select>
      <details className="farm-keys">
        <summary aria-label="Keys and access">
          <KeyRound size={15} aria-hidden="true" />
          {active.length === 1
            ? supplies[active[0]]
            : active.length
              ? 'Keys & access · ' + active.length
              : access.keys
                ? 'No keys'
                : 'Keys & access'}
          <ChevronRight size={15} aria-hidden="true" />
        </summary>
        <div className="farm-options">
          {choices.map((key) => (
            <label key={key}>
              <input
                type="checkbox"
                checked={checked.includes(key)}
                onChange={(e) =>
                  onChange({
                    ...access,
                    keys: e.target.checked
                      ? [...checked, key]
                      : checked.filter((k) => k !== key),
                  })
                }
              />
              {supplies[key]}
            </label>
          ))}
          <button type="button" onClick={() => onChange({})}>
            Reset
          </button>
        </div>
      </details>
    </div>
  );
}

function Source({
  group,
  children,
  fold,
  pick,
  access,
}: {
  group: FarmGroup;
  children: ReactNode;
  fold: boolean;
  pick: boolean;
  access: FarmAccess;
}) {
  const { route, targets } = group;
  const gate = gateFor(route);
  const Icon =
    route.kind === 'boss'
      ? Skull
      : route.kind === 'disabled'
        ? TriangleAlert
        : route.id === 'cube'
          ? Hammer
          : route.kind === 'unknown'
            ? ShieldQuestion
            : route.kind === 'gear'
              ? Gem
              : MapPin;
  const heading = (
    <>
      <Icon size={19} aria-hidden="true" />
      <strong>{route.name}</strong>
    </>
  );
  const label = (
    <span className="farm-source">
      {heading}
      <span className="farm-count">{targets.length}</span>
    </span>
  );
  const context = (route.location || route.cost || route.url) && (
    <div className="farm-location">
      {route.location && <span>{route.location}</span>}
      {gate && (
        <span
          data-missing={
            access.difficulty !== undefined && access.difficulty < gate.tier
          }
        >
          Torment {tiers[gate.tier]}+
        </span>
      )}
      {route.cost && (
        <span
          data-missing={gate && access.keys && !access.keys.includes(gate.key)}
        >
          <KeyRound size={13} aria-hidden="true" />
          {route.cost}
        </span>
      )}
      {gate?.expansion && (
        <span
          data-missing={access.keys && !access.keys.includes(gate.expansion)}
        >
          {supplies[gate.expansion]}
        </span>
      )}
      {route.url && (
        <a
          href={route.url}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={route.name + ' source'}
          title="Source"
        >
          <ExternalLink size={15} />
        </a>
      )}
    </div>
  );
  return fold ? (
    <details className="farm-group" data-source={route.id}>
      <summary>
        {label}
        <ChevronRight size={15} aria-hidden="true" />
      </summary>
      {context}
      {children}
    </details>
  ) : (
    <section className="farm-group" data-source={route.id} data-pick={pick}>
      <h3>
        {heading}
        {pick && (
          <small>
            <Compass size={15} aria-hidden="true" /> Next run
          </small>
        )}
      </h3>
      {context}
      {children}
    </section>
  );
}

export function FarmPanel({
  build,
  onClose,
  onSlot,
  onProfile,
  refresh,
}: Props) {
  const [next, setNext] = useState(false);
  const plan = useMemo(() => farmPlan(build), [build]);
  const key = farmKey(build);
  const [access, setAccess] = useState(() => readAccess(key));
  const [unsaved, setUnsaved] = useState(false);
  const updateAccess = (value: FarmAccess) => {
    setAccess(value);
    try {
      localStorage.setItem(key, JSON.stringify(value));
      setUnsaved(false);
    } catch {
      setUnsaved(true);
    }
  };
  const dialog = useRef<HTMLDialogElement>(null);
  const linked = build.variants?.entries.find((v) => v.id === plan.linkedId);
  const skipped = next ? plan.skippedNext : plan.skipped;
  const groups = next ? plan.next : plan.now;
  const gates = [...plan.now, ...plan.next].map((g) => gateFor(g.route));
  const choices = (Object.keys(supplies) as Supply[]).filter((k) =>
    gates.some((g) => g?.key === k || g?.expansion === k),
  );
  const pick = selectRun(groups, access);
  const ordered = pick ? [pick, ...groups.filter((g) => g !== pick)] : groups;
  const found = plan.now
    .flatMap((g) => g.targets)
    .concat(plan.paused)
    .filter((t) => t.obtained && !t.ids.some(unavailableItem)).length;
  const rows = (targets: SeasonTarget[]) =>
    targets.map((t) => (
      <FarmRow
        key={t.slot + '-' + t.name}
        target={t}
        next={next}
        build={build}
        onSlot={onSlot}
      />
    ));
  function close() {
    dialog.current?.close();
    onClose();
  }
  return (
    <dialog
      className="farm-dialog"
      aria-labelledby="farm-title"
      ref={(el) => {
        dialog.current = el;
        if (el && !el.open) el.showModal?.();
      }}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      closedby="any"
    >
      <div className="farm-sheet">
        <header>
          <div className="farm-heading">
            <Compass size={28} aria-hidden="true" />
            <h2 id="farm-title">Where to farm</h2>
            <span>S{farmSeason}</span>
            <button aria-label="Close farming" onClick={close}>
              <X size={21} />
            </button>
          </div>
          {(linked || found > 0) && (
            <div className="farm-tabs">
              {linked && (
                <fieldset aria-label="Gear goals">
                  <button aria-pressed={!next} onClick={() => setNext(false)}>
                    Now
                  </button>
                  <button aria-pressed={next} onClick={() => setNext(true)}>
                    For {linked.name}
                  </button>
                </fieldset>
              )}
              {found > 0 && !next && (
                <span>
                  <CircleCheck size={15} />
                  {found} found
                </span>
              )}
            </div>
          )}
        </header>
        <section
          key={String(next)}
          className="farm-list"
          aria-label={next ? 'Linked targets' : 'Current targets'}
        >
          {!!choices.length && (
            <FarmControls
              choices={choices}
              access={access}
              onChange={updateAccess}
            />
          )}
          {unsaved && (
            <p role="alert" className="farm-skipped">
              Access not saved
            </p>
          )}
          {!pick &&
            (access.difficulty === 0 || (access.difficulty && access.keys)) &&
            groups.some(
              (g) =>
                gateFor(g.route) && g.targets.some((t) => t.state === 'wanted'),
            ) && <output className="farm-skipped">No matching boss</output>}
          {groups.length === 0 && skipped.length === 0 && (
            <p className="farm-empty">
              {next
                ? 'No missing named items'
                : plan.paused.length
                  ? 'No active targets'
                  : 'No confirmed targets'}
            </p>
          )}
          {ordered.map((group, i) => (
            <Source
              key={group.route.id}
              group={group}
              pick={pick === group}
              access={access}
              fold={
                i > 0 &&
                (group.route.kind === 'gear' || group.route.id === 'talisman')
              }
            >
              {rows(group.targets)}
            </Source>
          ))}
          {!next && !!plan.paused.length && (
            <details className="farm-group">
              <summary>
                <span className="farm-source">
                  <Pause size={16} />
                  <strong>Paused</strong>
                  <span className="farm-count">{plan.paused.length}</span>
                </span>
                <ChevronRight size={15} />
              </summary>
              {rows(plan.paused)}
            </details>
          )}
          {!!skipped.length && (
            <p className="farm-skipped">
              Review in editor · {skipped.join(', ')}
            </p>
          )}
        </section>
        {next && linked ? (
          <footer>
            <button
              onClick={() => {
                close();
                onProfile(linked.id);
              }}
            >
              Switch to {linked.name} <ChevronRight size={15} />
            </button>
          </footer>
        ) : (
          refresh && <footer>{refresh}</footer>
        )}
      </div>
    </dialog>
  );
}
