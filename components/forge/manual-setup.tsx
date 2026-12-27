import { useMemo, useRef, useState } from 'react';
import { Check, Download, ShieldCheck, Undo2, X } from 'lucide-react';
import { stages, uniques } from '@/data/index';
import {
  compactManualSetup,
  manualSetup,
  setupTargets,
} from '@/filter/manual-setup';
import { highlightColor, manualRules, ruleAction } from '@/filter/manual';
import { firstSetupChange } from '@/filter/comparison';
import { affixNames, explain } from '@/filter/explain';
import { download } from '@/storage/index';
import {
  enteredCount,
  manualUpdate,
  markReplacement,
  readManualProgress,
  saveManualProgress,
  type ManualProgress,
} from '@/storage/manual-progress';
import type { Build, NativeFilter, Rule } from '@/types/index';
import { ExportCheck } from './export-check';
import { guideTitle, strictness } from './guide-labels';

function RuleStep({ rule, number }: { rule: Rule; number: number }) {
  const color = highlightColor(rule);
  return (
    <div className="manual-rule">
      <div className="manual-kicker">Rule {number}</div>
      <h3>{rule.name}</h3>
      <div className="manual-action">
        {color && <i style={{ backgroundColor: color }} />}
        {ruleAction(rule)}
      </div>
      <h4>
        {rule.conditions.length === 1
          ? 'Match this condition'
          : 'Match all ' + rule.conditions.length + ' conditions'}
      </h4>
      <ol>
        {rule.conditions.map((condition, index) => (
          <li key={index}>
            {condition.type === 6 || condition.type === 7 ? (
              <>
                <strong>
                  {condition.type === 7 ? 'Also match' : 'Match'} at least{' '}
                  {condition.value1} of {condition.ids.length}
                </strong>
                <ul>
                  {affixNames(condition).map((name, i) => (
                    <li key={i}>{name}</li>
                  ))}
                </ul>
              </>
            ) : (
              explain(condition)
            )}
          </li>
        ))}
      </ol>
    </div>
  );
}

type Props = {
  build: Build;
  source: NativeFilter;
  partial: boolean;
  preferFull: boolean;
  preferCompact?: boolean;
  onClose: () => void;
};

export function ManualSetup({
  build,
  source,
  partial,
  preferFull,
  preferCompact = false,
  onClose,
}: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const [saved, setSaved] = useState(() => readManualProgress(build));
  // A failed write can leave the displayed count ahead of this device's copy.
  const persisted = useRef(saved);
  const [stale, setStale] = useState(false);
  const [unsaved, setUnsaved] = useState(false);
  const [mode, setMode] = useState<'choose' | 'edit' | 'fresh'>('choose');
  const [editError, setEditError] = useState(false);
  const items = build.stage ? setupTargets(build) : [];
  const hides = source.rules.some((rule) => rule.visibility === 3);
  const [item, setItem] = useState(
    () => items.find((s) => s.slot === saved?.slot)?.slot ?? items[0]?.slot,
  );
  const plans = useMemo(() => {
    try {
      const full = manualSetup(build, null);
      return { full, compact: hides ? null : compactManualSetup(full) };
    } catch (e) {
      return { error: (e as Error).message };
    }
  }, [build, hides]);
  const [scope, setScope] = useState<'single' | 'compact' | 'full'>(() => {
    if (hides && item) return 'single';
    if (saved?.entered) {
      if (saved.slot && saved.slot === item) return 'single';
      return saved.compact && plans.compact ? 'compact' : 'full';
    }
    if (preferCompact) return plans.compact ? 'compact' : 'full';
    return item && !preferFull && saved?.slot !== null ? 'single' : 'full';
  });
  const single = scope === 'single';
  const compact = scope === 'compact' && !!plans.compact;
  const slot = single ? item : null;
  const result = useMemo(() => {
    if (!single)
      return { plan: compact ? plans.compact : plans.full, error: plans.error };
    try {
      return { plan: manualSetup(build, slot) };
    } catch (e) {
      return { error: (e as Error).message };
    }
  }, [build, slot, single, compact, plans]);
  const plan = result.plan;
  const total = plan?.filter.rules.length ?? 0;
  const entered =
    plan && mode !== 'fresh'
      ? enteredCount(saved, { ...plan, slot }, total)
      : 0;
  const edit =
    plan && mode !== 'fresh' ? manualUpdate(saved, { ...plan, slot }) : null;
  const choosing = edit && mode === 'choose';
  const replacing = edit && mode === 'edit';
  const index = replacing ? edit.indices[edit.replaced] : entered;
  const resize = edit ? total - edit.prior.rules.length : 0;
  const done = edit?.replaced ?? entered;
  const count = edit?.indices.length ?? total;
  const tailLeft = edit ? Math.abs(total - edit.expected.length) : 0;
  const replacementsLeft = count - done - tailLeft;
  const action = resize ? 'edits done' : edit ? 'replaced' : 'entered';
  const current =
    replacing && edit.step === 'remove'
      ? edit.expected[index]
      : plan?.filter.rules[index];
  const sameScope = saved?.slot === slot && !!saved.compact === compact;
  const changed = saved && saved.entered > 0 && sameScope && !entered;
  const change =
    changed && plan && !saved.pending
      ? firstSetupChange(saved.code, plan)
      : undefined;
  const stage =
    plan &&
    stages.find((s) => s.id === plan.preview.equipment[0]?.stageOverride);
  const selected =
    single && stage ? stage : { id: build.stage, label: build.preset };
  const context = [
    build.variant,
    preferCompact ? strictness(selected.id, selected.label) : selected.label,
  ]
    .filter(Boolean)
    .join(' · ');
  function choose(next: typeof mode) {
    setMode(next);
    setEditError(false);
    if (panel.current) panel.current.scrollTop = 0;
  }
  function persist(progress: ManualProgress) {
    if (
      JSON.stringify(readManualProgress(build)) !==
      JSON.stringify(persisted.current)
    ) {
      setStale(true);
      return 'stale';
    }
    if (!saveManualProgress(build, progress)) return 'unavailable';
    persisted.current = progress;
    return 'saved';
  }
  function saveEdit(progress: ManualProgress | null) {
    if (!progress || persist(progress) !== 'saved') {
      setEditError(true);
      return;
    }
    setSaved(progress);
    choose('edit');
  }
  function update(count: number) {
    if (!plan) return;
    const progress: ManualProgress = {
      slot,
      code: plan.code,
      skipped: plan.skipped,
      entered: count,
      ...(compact && { compact: true as const }),
    };
    const status = persist(progress);
    if (status === 'stale') return;
    setSaved(progress);
    setUnsaved(status === 'unavailable');
    choose('choose');
  }
  const close = () => {
    dialog.current?.close?.();
    onClose();
  };
  return (
    <dialog
      className="manual-setup"
      aria-labelledby="setup-title"
      ref={(el) => {
        dialog.current = el;
        if (el && !el.open) el.showModal?.();
      }}
      onCancel={close}
    >
      <div className="manual-heading">
        <div>
          <h2 id="setup-title">Set up by hand</h2>
          <p>{preferCompact ? guideTitle(build) : build.name}</p>
        </div>
        <button onClick={close} aria-label="Close setup">
          <X size={19} aria-hidden="true" />
          <span className="sr-only">Close setup</span>
        </button>
      </div>
      <div className="manual-body" ref={panel}>
        <div className="manual-scope">
          <fieldset aria-label="Setup scope">
            <button
              aria-pressed={single}
              disabled={!items.length}
              onClick={() => {
                choose('choose');
                setScope('single');
              }}
            >
              One item
            </button>
            {plans.compact && (
              <button
                aria-pressed={compact}
                onClick={() => {
                  choose('choose');
                  setScope('compact');
                }}
              >
                Fewer rules · {plans.compact.filter.rules.length}
              </button>
            )}
            <button
              aria-pressed={!single && !compact}
              disabled={hides}
              onClick={() => {
                choose('choose');
                setScope('full');
              }}
            >
              {partial ? 'Ready rules' : 'All rules'} · {source.rules.length}
            </button>
          </fieldset>
          {single && (
            <select
              aria-label="Item to highlight"
              value={item}
              onChange={(e) => {
                choose('choose');
                setItem(e.target.value);
              }}
            >
              {items.map((s) => {
                const unique =
                  s.specificIds.length &&
                  uniques.find((u) => u.ids.includes(s.specificIds[0]));
                return (
                  <option key={s.slot} value={s.slot}>
                    {s.slot}
                    {unique ? ' · ' + unique.name : ''}
                  </option>
                );
              })}
            </select>
          )}
          <p className="manual-context">{context}</p>
          {compact && plans.full && (
            <p className="manual-compact">
              {plans.full.filter.rules.length - total} fewer{' '}
              {plans.full.filter.rules.length - total === 1 ? 'rule' : 'rules'}.
              Same targets without bonus color tiers. Your import code stays the
              same.
            </p>
          )}
          <p>
            {single && 'Only this target lights up, in the default color. '}
            {slot?.startsWith('Ring') && 'Both slots share one ring type. '}
            {total > 1 && 'Keep rules in order. First match wins.'}
          </p>
          {hides && (
            <p className="manual-note">
              Your filter uses Hide.{' '}
              {build.stage ? 'Choose Show' : 'Apply a gear stage with Show'} in
              the editor to use all rules.
            </p>
          )}
          {!!plan?.skipped.length && (
            <p className="manual-note">
              Skipped slots · {plan.skipped.join(', ')}
            </p>
          )}
          {plan && (
            <>
              <div className="manual-safety">
                <strong>
                  <ShieldCheck size={17} /> No Hide rules
                </strong>
                <p>
                  Keep your original.{' '}
                  {edit
                    ? 'Keep unmatched items visible.'
                    : 'Start a new filter with unmatched items visible.'}
                </p>
              </div>
              {changed && (!edit || change) && (
                <div aria-live="polite" className="manual-change">
                  <strong>
                    {edit ? 'What changes' : 'Start a fresh filter.'}
                  </strong>
                  {!edit && saved.pending && (
                    <p>
                      An earlier update may be incomplete. Leave that test
                      filter untouched.
                    </p>
                  )}
                  {change && (
                    <>
                      <p>Simulated drop · {change.sample}</p>
                      <p>Before · {change.before}</p>
                      <p>Now · {change.after}</p>
                    </>
                  )}
                </div>
              )}
              {saved && saved.entered > 0 && !sameScope && (
                <p className="manual-note">
                  Marking a rule replaces your saved checklist for{' '}
                  {saved.compact ? 'Fewer rules' : (saved.slot ?? 'all rules')}.
                </p>
              )}
              <button
                className="manual-save"
                onClick={() =>
                  download(
                    plan.filter.name +
                      (compact ? '-fewer-rules.txt' : '-rules.txt'),
                    [
                      build.name,
                      context,
                      slot ? slot + ' only · Bonus colors off' : '',
                      compact
                        ? 'Fewer rules · Simplified colors for manual setup'
                        : '',
                    ]
                      .filter(Boolean)
                      .join(' | ') +
                      '\n' +
                      manualRules(
                        plan.filter.name,
                        plan.filter.rules,
                        plan.skipped,
                      ),
                  )
                }
              >
                <Download size={16} /> Save rule list
              </button>
            </>
          )}
        </div>
        <div className="manual-detail">
          {result.error && <p role="alert">{result.error}</p>}
          {plan && (
            <>
              {edit && (
                <div className="manual-update manual-change" aria-live="polite">
                  <strong>
                    {resize
                      ? edit.prior.rules.length + ' → ' + total + ' rules'
                      : edit.indices.length + ' changed'}{' '}
                    · {edit.unchanged} unchanged
                  </strong>
                  {!!resize && (
                    <p>
                      Keep your test filter inactive until the update is
                      complete.
                    </p>
                  )}
                  {choosing ? (
                    <>
                      {!!resize && (
                        <p>
                          {replacementsLeft > 0 &&
                            'Replace ' + replacementsLeft + ' in place. '}
                          {resize > 0 ? 'Add ' : 'Remove '}
                          {tailLeft} at the end.
                          {count - done >= total &&
                            ' Starting fresh takes ' +
                              total +
                              (total === 1 ? ' entry.' : ' entries.')}
                        </p>
                      )}
                      <p>
                        Confirm only if your separate test filter “
                        {edit.prior.name}” still matches the exact list below in
                        order. Otherwise start fresh.
                      </p>
                      {!!edit.replaced && !resize && (
                        <p>
                          Already marked as replaced ·{' '}
                          {edit.indices
                            .slice(0, edit.replaced)
                            .map((i) => i + 1)
                            .join(', ')}
                        </p>
                      )}
                      <details>
                        <summary>Check expected rules</summary>
                        {edit.expected.map((rule, i) => (
                          <RuleStep key={i} number={i + 1} rule={rule} />
                        ))}
                      </details>
                    </>
                  ) : edit.step === 'remove' ? (
                    <>
                      <p className="manual-replace">
                        Remove last rule {index + 1} ·{' '}
                        {edit.expected[index].name}
                      </p>
                      <p>
                        Remove only the last rule from your test filter. If its
                        settings differ from the rule below, start fresh.
                      </p>
                    </>
                  ) : edit.step === 'add' ? (
                    <p className="manual-replace">
                      Add rule {index + 1} at the end of your test filter.
                    </p>
                  ) : (
                    <>
                      <p className="manual-replace">
                        Replace rule {index + 1} ·{' '}
                        {edit.prior.rules[index].name}
                      </p>
                      <p>
                        Edit this rule in place. Keep its position and use all
                        the settings below.
                      </p>
                      <details key={index}>
                        <summary>Check previous rule</summary>
                        <RuleStep
                          number={index + 1}
                          rule={edit.prior.rules[index]}
                        />
                      </details>
                    </>
                  )}
                  {editError && !stale && (
                    <p role="alert">
                      This update could not be saved. Retry or start fresh.
                    </p>
                  )}
                </div>
              )}
              {choosing ? null : current ? (
                <RuleStep rule={current} number={index + 1} />
              ) : (
                <div className="manual-finished">
                  <Check size={30} />
                  <h3>Checklist complete</h3>
                  <p>
                    Compare a match and a near miss with the examples below. If
                    the game differs, switch back to your original filter.
                  </p>
                </div>
              )}
              <ExportCheck
                key={plan.code}
                build={plan.preview}
                code={plan.code}
                title="Compare simulated drops"
              />
            </>
          )}
        </div>
      </div>
      {stale && (
        <div className="manual-footer">
          <p role="alert">
            This checklist changed while setup was open. Close and reopen setup
            to see the latest progress.
          </p>
          <button onClick={close}>Close</button>
        </div>
      )}
      {plan && !stale && (
        <div className="manual-footer">
          <output>
            <strong>
              {done} of {count} {action}
            </strong>
            <progress
              max={count}
              value={done}
              aria-label={resize ? 'Edits completed' : 'Rules ' + action}
            />
            {unsaved && <span>Progress only lasts while setup is open.</span>}
          </output>
          {edit || mode === 'edit' ? (
            <button onClick={() => choose('fresh')}>Start fresh</button>
          ) : (
            <button disabled={!entered} onClick={() => update(entered - 1)}>
              <Undo2 size={16} /> Undo last
            </button>
          )}
          {choosing && saved ? (
            <button
              className="gold"
              onClick={() =>
                saveEdit({
                  ...saved,
                  pending: { code: plan.code, replaced: edit.replaced },
                })
              }
            >
              Confirm same filter
            </button>
          ) : replacing && saved ? (
            <button
              className="gold"
              onClick={() => saveEdit(markReplacement(saved))}
            >
              <Check size={17} />{' '}
              {edit.step === 'add'
                ? 'Mark added'
                : edit.step === 'remove'
                  ? 'Mark removed'
                  : 'Mark replaced'}
            </button>
          ) : current ? (
            <button className="gold" onClick={() => update(entered + 1)}>
              <Check size={17} /> Mark entered
            </button>
          ) : (
            <button className="gold" onClick={close}>
              Done
            </button>
          )}
        </div>
      )}
    </dialog>
  );
}
