import { useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import { affixes, uniques } from '@/data/index';
import { aspectById } from '@/data/aspect-catalog';
import { itemReference } from '@/components/forge/item-details';
import { blank, target, toggleStat, type Gear, type Plan } from './model';
import powers from './powers.json';
import type { Equipment } from '@/types/index';

const icons = [
  'crown',
  'slot0',
  'slot1',
  'pants',
  'slot2',
  'slot3',
  'slot4',
  'slot5',
];
const namedArt: Record<string, string> = {
  'The Undercrown': 'helm',
  'Blood Moon Breeches': 'moon',
  'The Hand of Naz': 'naz',
  'Bloodless Scream': 'scythe',
  'Tibault’s Will': 'slot6',
  "Tibault's Will": 'slot6',
};
function identify(e: Equipment) {
  const unique = uniques.find((u) =>
    u.ids.some((id) => e.specificIds.includes(id)),
  );
  const aspect = e.aspectId ? aspectById(e.aspectId) : undefined;
  const name =
    unique?.name ||
    aspect?.name ||
    e.notes?.find((n) => n.startsWith('Aspect: '))?.slice(8);
  return {
    name,
    unique: !!e.specificIds.length,
    effect:
      aspect &&
      ((powers as Record<string, string>)[aspect.id] || aspect.description),
  };
}
function Values({ text }: { text: string }) {
  return text
    .split(/([+−-]?\d+(?:,\d{3})*(?:\.\d+)?%?(?:\[[x+]\])?)/g)
    .map((part, index) =>
      index % 2 ? (
        <span className="gt-value" key={index}>
          {part}
        </span>
      ) : (
        part
      ),
    );
}
function Art({ slot, index }: { slot: Equipment; index: number }) {
  const { name, unique } = identify(slot);
  const file =
    name && Object.hasOwn(namedArt, name) ? namedArt[name] : undefined;
  const local = '/gear/' + (file || icons[index] || 'sword') + '.webp';
  const remote =
    unique && name && !file ? itemReference(name)?.icon : undefined;
  return (
    // oxlint-disable-next-line next/no-img-element -- Local portable asset
    <img
      alt=""
      src={remote || local}
      referrerPolicy="no-referrer"
      onError={(ev) => {
        if (ev.currentTarget.getAttribute('src') !== local)
          ev.currentTarget.src = local;
      }}
    />
  );
}
function Star() {
  // oxlint-disable-next-line next/no-img-element -- Local portable asset
  return <img className="ga" alt="" src="/gear/greater-affix.webp" />;
}
export function Board({
  plan,
  save,
}: {
  plan: Plan;
  save: (plan: Plan) => void;
}) {
  const [index, select] = useState<number | null>(null);
  const panel = useRef<HTMLDialogElement>(null);
  const slots = plan.build.equipment.filter(
    (e) => !/^(Charm|Seal)/i.test(e.slot),
  );
  const weaponCount = slots.length - 8;
  useEffect(() => {
    function outside(ev: PointerEvent) {
      if (
        ev.target instanceof Element &&
        !ev.target.closest('#armyforge .tile') &&
        !panel.current?.contains(ev.target)
      )
        select(null);
    }
    function escape(ev: KeyboardEvent) {
      if (ev.key === 'Escape') select(null);
    }
    document.addEventListener('pointerdown', outside);
    document.addEventListener('keydown', escape);
    return () => {
      document.removeEventListener('pointerdown', outside);
      document.removeEventListener('keydown', escape);
    };
  }, []);
  function editor(i: number) {
    const e = slots[i],
      key = target(e),
      g = plan.gear[key] ?? blank(),
      { unique, name, effect } = identify(e);
    function update(value: Gear) {
      save({ ...plan, gear: { ...plan.gear, [key]: value } });
    }
    return (
      <dialog
        open
        ref={panel}

        aria-label={e.slot}
        className={
          'panel ' +
          (unique ? 'named ' : '') +
          (i < 5 ? 'leftSlot' : i < 8 ? 'rightSlot' : '')
        }
      >
        <div className="panelhead">
          <Art slot={e} index={i} />
          <span>{e.slot}</span>
          <button
            className="slotDismiss"
            aria-label="Close"
            onClick={() => select(null)}
          >
            <X />
          </button>
        </div>
        <div className="tier">
          {(['ancestral', 'myth'] as const)
            .filter((t) => unique || t !== 'myth')
            .map((t) => (
              <button
                key={t}
                data-tier={t}
                aria-pressed={g.tier === t}
                onClick={() =>
                  update({
                    ...g,
                    owned: unique || g.owned,
                    tier: g.tier === t ? 'base' : t,
                  })
                }
              >
                {t === 'myth' ? 'Mythic' : 'Ancestral'}
              </button>
            ))}
        </div>
        {name && (
          <label className="opt own">
            <input
              type="checkbox"
              checked={g.owned}
              onChange={() =>
                update({
                  ...g,
                  owned: !g.owned,
                  tier: unique && g.owned ? 'base' : g.tier,
                })
              }
            />
            <span>
              {name}
              {effect && (
                <span className="effect">
                  <Values text={effect} />
                </span>
              )}
            </span>
          </label>
        )}
        {e.affixes.length > 0 && (
          <div className="prompt">
            <span>Stats</span>
            <small>
              Greater
              <br />
              Affix
            </small>
          </div>
        )}
        {e.affixes.map(({ id }) => {
          const label = affixes.find((x) => x.id === id)?.name || 'Affix ' + id;
          return (
            <div className="line" key={id}>
              <label className="opt stat">
                <input
                  type="checkbox"
                  checked={g.stats.includes(id)}
                  onChange={() => update(toggleStat(g, id, false))}
                />
                <span>
                  <Values text={label} />
                </span>
              </label>
              <button
                className="star"
                aria-label={label + ' as a Greater Affix'}
                aria-pressed={g.greater.includes(id)}
                onClick={() => update(toggleStat(g, id, true))}
              >
                <Star />
              </button>
            </div>
          );
        })}
        {e.unresolved.map((x) => (
          <small key={x}>
            <Values text={x} />
          </small>
        ))}
        {!name && !e.affixes.length && <small>No target in this guide.</small>}
      </dialog>
    );
  }
  return (
    <div className="main">
      <div className="stage">
        <div className="board">
          <div
            className={
              'hero ' + (plan.build.class === 'Necromancer' ? '' : 'generic')
            }
          />
          {slots.map((e, i) => {
            const { name, unique } = identify(e),
              g = plan.gear[target(e)] ?? blank();
            const filled = g.owned || g.stats.length || g.tier !== 'base';
            const width =
              weaponCount === 1 ? 35 : Math.min(19, 76 / weaponCount);
            const style =
              i < 8
                ? {
                    top: (i < 5 ? 1 + i * 19.9 : 14 + (i - 5) * 22) + '%',
                    [i < 5 ? 'left' : 'right']: '2%',
                  }
                : {
                    bottom: '1%',
                    height: '17%',
                    width: width + '%',
                    left:
                      50 + (i - 8 - weaponCount / 2) * (width + 1) + 0.5 + '%',
                  };
            return (
              <button
                key={e.slot}
                style={style}
                className={[
                  'tile',
                  unique ? 'unique' : '',
                  filled ? '' : 'empty',
                  g.tier === 'base' ? '' : 'ancient',
                  g.tier === 'myth' ? 'myth' : '',
                ].join(' ')}
                aria-label={[
                  e.slot,
                  name,
                  g.owned ? 'Owned' : '',
                  g.tier,
                  g.greater.length + ' GA',
                ]
                  .filter(Boolean)
                  .join(', ')}
                title={name}
                aria-pressed={index === i}
                onClick={() => select(index === i ? null : i)}
              >
                <Art slot={e} index={i} />
                <div className="gaStrip">
                  {g.greater.map((id) => (
                    <Star key={id} />
                  ))}
                </div>
                <b>
                  {g.owned && (
                    <svg
                      width="15"
                      height="15"
                      viewBox="0 0 24 24"
                      stroke="currentColor"
                    >
                      <path d="M5 12l4 4L19 6" />
                    </svg>
                  )}
                </b>
              </button>
            );
          })}
        </div>
      </div>
      {index !== null && editor(index)}
    </div>
  );
}
