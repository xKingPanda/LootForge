import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
} from 'react';
import {
  ArrowLeft,
  BookOpen,
  ChevronRight,
  Compass,
  TriangleAlert,
} from 'lucide-react';
import { affixes } from '@/data/index';
import { seasonStart, suggestSeasonStart } from '@/filter/season-start';
import type { Build } from '@/types/index';

type Props = {
  build: Build;
  disabled: boolean;
  onChoose: (next: Build) => void;
  onReviewing?: (open: boolean) => void;
};

export function SeasonStart(props: Props) {
  return <Choice key={props.build.id} {...props} />;
}

function Choice({ build, disabled, onChoose, onReviewing }: Props) {
  const plan = useMemo(() => seasonStart(build), [build]);
  const id = useId();
  const [open, setOpen] = useState(false);
  const [selected, setSelected] = useState<string[]>([]);
  const options = useRef<HTMLFieldSetElement>(null);
  const fresh = useRef<HTMLButtonElement>(null);
  const returning = useRef(false);
  const reviewing = open && plan?.kind === 'suggestions';
  useEffect(() => {
    if (reviewing) {
      onReviewing?.(true);
      options.current?.querySelector('input')?.focus();
      return () => onReviewing?.(false);
    }
    if (returning.current) {
      returning.current = false;
      fresh.current?.focus();
    }
  }, [reviewing, onReviewing]);
  function back() {
    returning.current = true;
    setOpen(false);
  }
  function onEscape(event: KeyboardEvent) {
    if (!reviewing || event.key !== 'Escape' || disabled) return;
    event.preventDefault();
    event.stopPropagation();
    back();
  }
  const preview = useMemo(() => {
    if (!selected.length) return;
    try {
      return suggestSeasonStart(build, selected);
    } catch (error) {
      return (error as Error).message;
    }
  }, [build, selected]);
  if (!plan) return null;
  const useLinked = (
    <button
      type="button"
      disabled={disabled}
      onKeyDown={onEscape}
      onClick={() => onChoose(build)}
    >
      Use linked setup
    </button>
  );
  if (plan.kind === 'blocked')
    return (
      <section
        className="season-start season-blocked"
        aria-label="Starting gear"
      >
        <TriangleAlert size={20} aria-hidden="true" />
        <div>
          <strong>Review {plan.starter} before switching</strong>
          <p>{plan.reason}</p>
        </div>
        {useLinked}
      </section>
    );
  if (reviewing)
    return (
      <section
        className="season-start season-slots"
        aria-label="Loot Forge suggestions"
      >
        <div className="season-heading">
          <button
            type="button"
            onClick={back}
            onKeyDown={onEscape}
            disabled={disabled}
          >
            <ArrowLeft size={16} aria-hidden="true" /> Back
          </button>
          <strong>Loot Forge suggestions</strong>
        </div>
        <p id={id + '-guide'}>
          One listed stat highlights a Legendary. Named targets stay
          highlighted.
        </p>
        <fieldset
          ref={options}
          disabled={disabled}
          aria-describedby={id + '-guide'}
        >
          <legend>Temporary gear</legend>
          {plan.options.map(({ name, item }) => (
            <label key={item.slot}>
              <input
                type="checkbox"
                onKeyDown={onEscape}
                checked={selected.includes(item.slot)}
                onChange={(e) =>
                  setSelected(
                    e.target.checked
                      ? [...selected, item.slot]
                      : selected.filter((s) => s !== item.slot),
                  )
                }
              />
              <span>
                <b>{item.slot}</b> · {name}
                <small>
                  {item.affixes
                    .map((a) => affixes.find((s) => s.id === a.id)?.name)
                    .join(' · ')}
                </small>
              </span>
            </label>
          ))}
        </fieldset>
        <output>
          {!selected.length
            ? 'Choose at least one slot.'
            : selected.length === 1
              ? '1 slot selected'
              : selected.length + ' slots selected'}
        </output>
        {typeof preview === 'string' && <p role="alert">{preview}</p>}
        <div className="season-buttons">
          <button
            type="button"
            onKeyDown={onEscape}
            disabled={disabled || !preview || typeof preview === 'string'}
            onClick={() =>
              preview && typeof preview !== 'string' && onChoose(preview)
            }
          >
            Use selected gear
          </button>
          {useLinked}
        </div>
      </section>
    );
  const tradeoff =
    plan.kind === 'guide' &&
    (plan.switchesWeapons ||
      plan.weaponChanges.length > 0 ||
      plan.skipped.length > 0);
  return (
    <section className="season-start" aria-label="Starting gear">
      <div className="season-paths">
        <button
          ref={fresh}
          type="button"
          aria-label="Starting fresh"
          aria-describedby={
            id + '-fresh' + (tradeoff ? ' ' + id + '-changes' : '')
          }
          disabled={disabled}
          onClick={() =>
            plan.kind === 'guide' ? onChoose(plan.next) : setOpen(true)
          }
        >
          <Compass size={22} aria-hidden="true" />
          <span>
            <strong>Starting fresh</strong>
            <span id={id + '-fresh'}>
              {plan.kind === 'guide' ? (
                <>
                  {plan.starter} gear
                  {!!plan.watching.length && <> · {plan.watching[0]}</>}
                  {plan.watching.length > 1 && (
                    <> + {plan.watching.length - 1} more</>
                  )}
                </>
              ) : (
                <>Choose temporary Legendary gear</>
              )}
            </span>
          </span>
          <ChevronRight size={17} aria-hidden="true" />
        </button>
        <button
          type="button"
          aria-label="Use linked setup"
          aria-describedby={id + '-linked'}
          disabled={disabled}
          onClick={() => onChoose(build)}
        >
          <BookOpen size={21} aria-hidden="true" />
          <span>
            <strong>Use linked setup</strong>
            <span id={id + '-linked'}>
              {plan.linked} gear
              {plan.mythics > 0 && (
                <>
                  {' '}
                  · {plan.mythics}{' '}
                  {plan.mythics === 1 ? 'Mythic slot' : 'Mythic slots'}
                </>
              )}
            </span>
          </span>
          <ChevronRight size={17} aria-hidden="true" />
        </button>
      </div>
      {tradeoff && (
        <p className="season-tradeoff" id={id + '-changes'}>
          {plan.switchesWeapons && (
            <>
              The {plan.starter} setup uses a {plan.next.weaponMode}{' '}
              weapon.{' '}
            </>
          )}
          {!!plan.weaponChanges.length && (
            <>{plan.weaponChanges.join(', ')}. </>
          )}
          {!!plan.skipped.length && (
            <>
              Only in {plan.linked} · {plan.skipped.join(', ')}
            </>
          )}
        </p>
      )}
    </section>
  );
}
