import { useEffect, useMemo, useRef, useState } from 'react';
import { affixes } from '@/data/index';
import { seasonStart, suggestSeasonStart } from '@/filter/season-start';
import type { Build } from '@/types/index';

type Props = {
  build: Build;
  disabled: boolean;
  onChoose: (next: Build) => void;
};

export function SeasonStart(props: Props) {
  return <Choice key={props.build.id} {...props} />;
}

function Choice({ build, disabled, onChoose }: Props) {
  const plan = useMemo(() => seasonStart(build), [build]);
  const [open, setOpen] = useState(false);
  const [selected, setSelected] = useState<string[]>([]);
  const options = useRef<HTMLFieldSetElement>(null);
  useEffect(() => {
    if (open) options.current?.querySelector('input')?.focus();
  }, [open]);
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
    <button type="button" disabled={disabled} onClick={() => onChoose(build)}>
      Use linked setup
    </button>
  );
  if (plan.kind === 'blocked')
    return (
      <section className="season-start" aria-label="Starting gear">
        <div>
          <strong>Review {plan.starter} before switching</strong>
          <p>{plan.reason}</p>
        </div>
        {useLinked}
      </section>
    );
  const mythics = plan.mythics;
  if (plan.kind === 'suggestions' && open)
    return (
      <section
        className="season-start season-slots"
        aria-label="Loot Forge suggestions"
      >
        <div>
          <strong>Loot Forge suggestions</strong>
          <p>
            Pick Legendary bases that match any one of these guide stats. The
            named items stay highlighted. Choose Leveling to include Rares.
          </p>
        </div>
        <fieldset ref={options} disabled={disabled}>
          <legend>Temporary gear</legend>
          {plan.options.map(({ name, item }) => (
            <label key={item.slot}>
              <input
                type="checkbox"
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
        {typeof preview === 'string' && <p role="alert">{preview}</p>}
        <div className="season-buttons">
          <button
            type="button"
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
  return (
    <section className="season-start" aria-label="Starting gear">
      <div>
        <strong>
          {plan.linked}
          {mythics > 0
            ? ' · ' +
              mythics +
              (mythics === 1 ? ' Mythic slot' : ' Mythic slots')
            : ' · Linked setup'}
        </strong>
        {plan.kind === 'guide' ? (
          <>
            <p>
              Start with the guide’s {plan.starter} gear
              {plan.watching.length
                ? ' and keep ' +
                  plan.watching.length +
                  (plan.watching.length === 1
                    ? ' linked item'
                    : ' linked items') +
                  ' highlighted'
                : ''}
              . Choose Leveling to include Rares.
            </p>
            {(plan.switchesWeapons ||
              plan.weaponChanges.length > 0 ||
              plan.skipped.length > 0) && (
              <p className="season-tradeoff">
                {plan.switchesWeapons && (
                  <>
                    The {plan.starter} setup uses a {plan.next.weaponMode}{' '}
                    weapon.{' '}
                  </>
                )}
                {plan.weaponChanges.length > 0 && (
                  <>{plan.weaponChanges.join(', ')}. </>
                )}
                {plan.skipped.length > 0 && (
                  <>
                    Only in {plan.linked} · {plan.skipped.join(', ')}
                  </>
                )}
              </p>
            )}
          </>
        ) : (
          <p>
            No clear starting profile. Pick temporary Legendary gear with stats
            from this guide.
          </p>
        )}
      </div>
      <div className="season-buttons">
        <button
          type="button"
          disabled={disabled}
          onClick={() =>
            plan.kind === 'guide' ? onChoose(plan.next) : setOpen(true)
          }
        >
          Starting fresh
        </button>
        {useLinked}
      </div>
    </section>
  );
}
