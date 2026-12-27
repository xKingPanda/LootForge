import { useMemo, useRef, useState } from 'react';
import { Check, Download, ShieldCheck, Undo2, X } from 'lucide-react';
import { stages, uniques } from '@/data/index';
import { manualSetup, setupTargets } from '@/filter/manual-setup';
import { highlightColor, manualRules, ruleAction } from '@/filter/manual';
import { firstSetupChange } from '@/filter/comparison';
import { affixNames, explain } from '@/filter/explain';
import { download } from '@/storage/index';
import {
  enteredCount,
  readManualProgress,
  saveManualProgress,
} from '@/storage/manual-progress';
import type { Build, NativeFilter, Rule } from '@/types/index';
import { ExportCheck } from './export-check';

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
  onClose: () => void;
};

export function ManualSetup({
  build,
  source,
  partial,
  preferFull,
  onClose,
}: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const [saved, setSaved] = useState(() => readManualProgress(build));
  const [unsaved, setUnsaved] = useState(false);
  const items = build.stage ? setupTargets(build) : [];
  const hides = source.rules.some((rule) => rule.visibility === 3);
  const [item, setItem] = useState(
    () => items.find((s) => s.slot === saved?.slot)?.slot ?? items[0]?.slot,
  );
  const [single, setSingle] = useState(
    !!item && (hides || (!preferFull && saved?.slot !== null)),
  );
  const slot = single ? item : null;
  const result = useMemo(() => {
    try {
      return { plan: manualSetup(build, slot) };
    } catch (e) {
      return { error: (e as Error).message };
    }
  }, [build, slot]);
  const plan = result.plan;
  const total = plan?.filter.rules.length ?? 0;
  const entered = plan ? enteredCount(saved, { ...plan, slot }, total) : 0;
  const current = plan?.filter.rules[entered];
  const changed = saved && saved.entered > 0 && saved.slot === slot && !entered;
  const change =
    changed && plan ? firstSetupChange(saved.code, plan) : undefined;
  const stage =
    plan &&
    stages.find((s) => s.id === plan.preview.equipment[0]?.stageOverride);
  const context = [build.variant, (single && stage?.label) || build.preset]
    .filter(Boolean)
    .join(' · ');
  function update(count: number) {
    if (!plan) return;
    const progress = {
      slot,
      code: plan.code,
      skipped: plan.skipped,
      entered: count,
    };
    setSaved(progress);
    setUnsaved(!saveManualProgress(build, progress));
    if (panel.current) panel.current.scrollTop = 0;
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
          <p>{build.name}</p>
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
              onClick={() => setSingle(true)}
            >
              One item
            </button>
            <button
              aria-pressed={!single}
              disabled={hides}
              onClick={() => setSingle(false)}
            >
              {partial ? 'Ready rules' : 'All rules'} · {source.rules.length}
            </button>
          </fieldset>
          {single && (
            <select
              aria-label="Item to highlight"
              value={item}
              onChange={(e) => setItem(e.target.value)}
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
          <p>
            {single && 'Only this target lights up, in the default color. '}
            {slot?.startsWith('Ring') && 'Both slots share one ring type. '}
            {total > 1 && 'Enter rules in order. First match wins.'}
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
                  Keep your original. Start a new filter with unmatched items
                  visible.
                </p>
              </div>
              {changed && (
                <div aria-live="polite" className="manual-change">
                  <strong>Setup changed. Start a fresh filter.</strong>
                  {change && (
                    <>
                      <p>Simulated drop · {change.sample}</p>
                      <p>Before · {change.before}</p>
                      <p>Now · {change.after}</p>
                    </>
                  )}
                </div>
              )}
              {saved && saved.entered > 0 && saved.slot !== slot && (
                <p className="manual-note">
                  Marking a rule replaces your saved checklist for{' '}
                  {saved.slot ?? 'all rules'}.
                </p>
              )}
              <button
                className="manual-save"
                onClick={() =>
                  download(
                    plan.filter.name + '-rules.txt',
                    [
                      build.name,
                      context,
                      slot ? slot + ' only · Bonus colors off' : '',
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
              {current ? (
                <RuleStep rule={current} number={entered + 1} />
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
      {plan && (
        <div className="manual-footer">
          <output>
            <strong>
              {entered} of {total} entered
            </strong>
            <progress max={total} value={entered} aria-label="Rules entered" />
            {unsaved && <span>Progress only lasts while setup is open.</span>}
          </output>
          <button disabled={!entered} onClick={() => update(entered - 1)}>
            <Undo2 size={16} /> Undo last
          </button>
          {current ? (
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
