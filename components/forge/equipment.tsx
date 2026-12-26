'use client';
import { rollLimit } from '@/filter/roll-limit';
import { requiresStarredGA } from '@/filter/target-policy';
import { TargetBehavior } from './target-behavior';
import { clearTarget } from './equipment-model';
import {
  overflowPrefix,
  reviewedAffix,
  classifyReviewedStat,
  moveToCrafted,
} from './import-review';

import { useState, useMemo, useEffect, useRef } from 'react';
import {
  Crown,
  Shirt,
  Hand,
  Footprints,
  Gem,
  Circle,
  Sword,
  Swords,
  Shield,
  Star,
  Search,
  X,
  Check,
  AlertTriangle,
  Trash2,
  Sparkles,
  Plus,
} from 'lucide-react';
import { ItemArt, ItemDetails } from './item-details';
import { AspectIdentity } from './aspects';
import { targetResults, applyTarget, type TargetResult } from './target-search';
import {
  affixes,
  affixesForSlot,
  uniques,
  itemTypes,
  talismanSets,
  hasTarget,
  preset,
} from '@/data/index';
import { score, relevantMatches } from './search';
import type { Build, Equipment } from '@/types/index';
export function SlotIcon({ slot, size = 28 }: { slot: string; size?: number }) {
  if (slot === 'Pants')
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.3"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M6 3h12l1 18h-6l-1-10-1 10H5L6 3Z" />
        <path d="M6 6h12M12 3v5" />
      </svg>
    );
  const Icon = /Helm/.test(slot)
    ? Crown
    : /Chest/.test(slot)
      ? Shirt
      : /Gloves/.test(slot)
        ? Hand
        : /Boots/.test(slot)
          ? Footprints
          : /Amulet|Charm/.test(slot)
            ? Gem
            : /Ring/.test(slot)
              ? Circle
              : /Off|Seal/.test(slot)
                ? Shield
                : /Two|Ranged/.test(slot)
                  ? Swords
                  : Sword;
  return <Icon size={size} strokeWidth={1.3} />;
}
const rarity = (n: number) =>
  n === 32
    ? 'mythic'
    : n === 16 || n === 48
      ? 'unique'
      : n === 64
        ? 'set'
        : n === 4
          ? 'rare'
          : 'legendary';
const named = (s: Equipment) =>
  uniques.find((u) => u.ids.some((id) => s.specificIds.includes(id)))?.name;
function title(s: Equipment) {
  return (
    named(s) ||
    (s.setId
      ? talismanSets.find((t) => t.id === s.setId)?.name + ' Charms'
      : undefined) ||
    (s.baseSelected
      ? s.slot === 'Seal'
        ? 'Horadric Seal'
        : s.slot.startsWith('Charm ')
          ? (s.rarity === 4 ? 'Rare' : 'Legendary') + ' Charm'
          : 'Legendary ' +
            (itemTypes.find((t) => t.id === s.typeIds[0])?.name || s.slot)
      : s.slot)
  );
}
export function Armory({
  build,
  onChange,
  errors,
}: {
  build: Build;
  onChange: (b: Build) => void;
  errors: string[];
}) {
  const [selected, setSelected] = useState(build.equipment[0]?.slot),
    [query, setQuery] = useState(''),
    [searching, setSearching] = useState(false);
  const searchRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    const fn = (e: Event) => {
      setSelected((e as CustomEvent).detail);
      setQuery('');
      setSearching(false);
    };
    window.addEventListener('forge:focus-slot', fn);
    return () => window.removeEventListener('forge:focus-slot', fn);
  }, []);
  const s =
    build.equipment.find((s) => s.slot === selected) || build.equipment[0];
  const occupied = hasTarget(s),
    active = s.affixes.filter((a) => a.mode !== 'ignored'),
    slotErrors = errors.filter((e) => e.startsWith(s.slot + ':'));
  const edit = (patch: Partial<Equipment>) =>
    onChange({
      ...build,
      equipment: build.equipment.map((x) =>
        x.slot === s.slot ? { ...x, ...patch, enabled: true } : x,
      ),
    });
  const clear = () => {
    onChange(clearTarget(build, s.slot));
    setQuery('');
    setSearching(false);
  };
  const targets = useMemo(
    () =>
      (searching ? targetResults(build, s, query) : [])
        .sort(
          (a, b) =>
            b.rank - a.rank ||
            Number(s.typeIds.includes(b.typeId)) -
              Number(s.typeIds.includes(a.typeId)),
        )
        .slice(0, query ? 35 : 10),
    [build, s, query, searching],
  );
  const choices = useMemo(
    () =>
      !occupied || !query
        ? []
        : relevantMatches(
            affixesForSlot(s.slot, s.specificIds, s.rarity)
              .filter(
                (a) =>
                  (!a.classes.length ||
                    a.classes.includes('All') ||
                    a.classes.includes(build.class)) &&
                  !s.affixes.some((x) => x.id === a.id),
              )
              .map((a) => ({ ...a, rank: score(query, a.name, a.keys) })),
          )
            .sort((a, b) => b.rank - a.rank)
            .slice(0, 8),
    [query, occupied, s.slot, s.affixes, s.specificIds, s.rarity, build.class],
  );
  function selectTarget(row: TargetResult) {
    const result = applyTarget(build, row, s.slot);
    onChange(result.build);
    setSelected(result.slot);
    setQuery('');
    setSearching(false);
  }
  function addAffix(id: number) {
    const next = [
      ...s.affixes,
      {
        id,
        greater: false,
        mode:
          build.preset === 'Best-in-Slot'
            ? ('required' as const)
            : ('preferred' as const),
      },
    ];
    const applied = preset(
      { ...build, equipment: [{ ...s, affixes: next }] },
      build.preset,
    ).equipment[0];
    edit({
      affixes: next,
      minimum: applied.minimum,
      minGreater: Math.max(s.minGreater || 0, applied.minGreater || 0),
    });
    setQuery('');
    setSearching(false);
    searchRef.current?.focus();
  }
  function slotButton(slot: Equipment) {
    const filled = hasTarget(slot),
      problem = errors.some((e) => e.startsWith(slot.slot + ':'));
    return (
      <button
        key={slot.slot}
        className={
          'equipment-slot ' +
          (filled ? rarity(slot.rarity) : 'empty-slot') +
          (s.slot === slot.slot ? ' chosen' : '') +
          (problem ? ' invalid-slot' : '')
        }
        aria-label={'Edit ' + slot.slot + (filled ? '' : ', empty')}
        aria-pressed={s.slot === slot.slot}
        onClick={() => {
          setSelected(slot.slot);
          setQuery('');
          setSearching(false);
        }}
      >
        <span className="loadout-icon" aria-hidden="true">
          {filled && slot.aspectId ? (
            <AspectIdentity id={slot.aspectId} iconOnly />
          ) : filled && named(slot) && !/Charm|Seal/.test(slot.slot) ? (
            <ItemArt name={named(slot)!} size={48} />
          ) : (
            <SlotIcon slot={slot.slot} size={44} />
          )}
        </span>
        <span>{slot.slot === 'Helm' ? 'Helmet' : slot.slot}</span>
        {filled && (
          <small>
            {slot.aspectId ? (
              <AspectIdentity id={slot.aspectId} />
            ) : (
              title(slot)
            )}
          </small>
        )}
        {problem ? (
          <AlertTriangle className="slot-badge" size={13} />
        ) : filled ? (
          <Check className="slot-badge" size={13} />
        ) : null}
      </button>
    );
  }
  const armor = build.equipment.filter((x) =>
      ['Helm', 'Chest Armor', 'Gloves', 'Pants', 'Boots'].includes(x.slot),
    ),
    jewelry = build.equipment.filter((x) =>
      ['Amulet', 'Ring 1', 'Ring 2'].includes(x.slot),
    ),
    weapons = build.equipment.filter(
      (x) =>
        !armor.includes(x) &&
        !jewelry.includes(x) &&
        !/Charm|Seal/.test(x.slot),
    );
  return (
    <div className="armory release-armory">
      <div className="loadout-layout">
        <div className="paperdoll" aria-label="Character equipment">
          <div className="character-loadout">
            <fieldset className="armor-column" aria-label="Armor on the left">
              {armor.map(slotButton)}
            </fieldset>
            <div className="loadout-center">
              <Shield size={44} />
            </div>
            <fieldset
              className="jewelry-column"
              aria-label="Amulet and rings on the right"
            >
              {jewelry.map(slotButton)}
            </fieldset>
            <fieldset className="weapons-section" aria-label="Weapons below">
              <div className="weapons-row">{weapons.map(slotButton)}</div>
            </fieldset>
          </div>
          <section className="talisman-section" aria-label="Talisman">
            <h3>Talisman</h3>
            <div className="talisman-grid">
              {build.equipment
                .filter((x) => /Charm|Seal/.test(x.slot))
                .map((slot) => (
                  <div
                    key={slot.slot}
                    className={
                      'talisman-position ' +
                      (slot.slot === 'Seal'
                        ? 'seal-center'
                        : 'charm-' + slot.slot.split(' ')[1])
                    }
                  >
                    {slotButton(slot)}
                  </div>
                ))}
            </div>
          </section>
        </div>
        <section
          id="equipment-editor"
          tabIndex={-1}
          onBlur={(e) => {
            if (!e.currentTarget.contains(e.relatedTarget as Node))
              setSearching(false);
          }}
          className={
            'focused-editor ' + (occupied ? rarity(s.rarity) : 'empty-editor')
          }
        >
          <div className="focus-heading">
            <h2>
              <SlotIcon slot={s.slot} size={22} />
              {s.slot === 'Helm' ? 'Helmet' : s.slot}
            </h2>
            {occupied && (
              <div className="item-actions">
                {!/Charm|Seal/.test(s.slot) &&
                  s.specificIds.length > 0 &&
                  uniques.some(
                    (u) =>
                      !u.mythic &&
                      u.ids.some((id) => s.specificIds.includes(id)),
                  ) && (
                    <button
                      className={
                        'ancestral-button ' + (s.rarity === 32 ? 'active' : '')
                      }
                      aria-label="Mythic version"
                      aria-pressed={s.rarity === 32}
                      onClick={() =>
                        edit({
                          rarity: s.rarity === 32 ? 16 : 32,
                          quality: s.rarity === 32 ? 'unique' : 'mythic',
                        })
                      }
                    >
                      <Gem size={16} /> Mythic
                    </button>
                  )}
                <button
                  className={
                    'ancestral-button ' + (s.ancestral ? 'active' : '')
                  }
                  aria-label="Ancestral only"
                  aria-pressed={s.ancestral}
                  title={s.ancestral ? 'Ancestral only' : 'Normal or Ancestral'}
                  onClick={() => edit({ ancestral: !s.ancestral })}
                >
                  <Sparkles size={16} />
                  <span>{s.ancestral ? 'Ancestral' : 'Normal'}</span>
                </button>
                <button
                  aria-label={'Clear ' + s.slot}
                  title="Clear slot"
                  onClick={clear}
                >
                  <Trash2 size={16} />
                </button>
              </div>
            )}
          </div>
          {occupied && (
            <div className="item-identity">
              {s.aspectId ? (
                <AspectIdentity id={s.aspectId} iconOnly />
              ) : named(s) && !/Charm|Seal/.test(s.slot) ? (
                <ItemArt name={named(s)!} size={48} />
              ) : (
                <SlotIcon slot={s.slot} size={36} />
              )}
              <div>
                <strong>
                  {s.aspectId ? <AspectIdentity id={s.aspectId} /> : title(s)}
                </strong>
                <p>
                  {s.rarity === 32
                    ? 'Mythic Unique'
                    : s.rarity === 16
                      ? 'Unique'
                      : s.setId
                        ? 'Set charm'
                        : s.aspectId
                          ? 'Legendary · aspect reference'
                          : s.rarity === 12
                            ? 'Rare or Legendary'
                            : rarity(s.rarity)}
                </p>
              </div>
            </div>
          )}
          <div className="unified-search">
            <Search size={17} />
            <input
              ref={searchRef}
              aria-label={
                s.slot === 'Seal'
                  ? 'Search seals'
                  : s.slot.startsWith('Charm ')
                    ? 'Search charms'
                    : 'Search items, aspects or affixes'
              }
              placeholder={
                occupied
                  ? 'Search to add affixes or replace item…'
                  : s.slot === 'Seal'
                    ? 'Search seals…'
                    : s.slot.startsWith('Charm ')
                      ? 'Search charms or set names…'
                      : 'Search Unique, Mythic or aspect…'
              }
              value={query}
              onFocus={() => setSearching(true)}
              onChange={(e) => {
                setQuery(e.target.value);
                setSearching(true);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Escape') {
                  setSearching(false);
                  setQuery('');
                }
              }}
            />
            {query ? (
              <button
                aria-label="Clear search"
                onClick={() => {
                  setQuery('');
                  searchRef.current?.focus();
                }}
              >
                <X size={15} />
              </button>
            ) : null}
          </div>
          {!occupied && !searching && (
            <p className="empty-hint">Search to equip this slot.</p>
          )}
          {searching && (query || !occupied) && (
            <div className="unified-results">
              {choices.length > 0 && (
                <>
                  <small className="result-label">ADD AFFIX</small>
                  {choices.map((a) => (
                    <button
                      className="affix-suggestion"
                      key={a.id}
                      disabled={
                        active.length >=
                        (build.preset === 'Best-in-Slot' ? 4 : 15)
                      }
                      onClick={() => addAffix(a.id)}
                    >
                      <Plus size={14} />
                      {a.name}
                    </button>
                  ))}
                </>
              )}
              {targets.length > 0 && (
                <small className="result-label">
                  {occupied ? 'REPLACE ITEM' : 'EQUIP'}
                </small>
              )}
              {targets.map((row) => (
                <div
                  className={'item-result ' + rarity(row.rarity)}
                  key={row.key}
                >
                  <button onClick={() => selectTarget(row)}>
                    {row.aspectId ? (
                      <AspectIdentity id={row.aspectId} iconOnly />
                    ) : row.kind === 'unique' ? (
                      <ItemArt
                        name={row.name.replace(/^Mythic /, '')}
                        size={34}
                      />
                    ) : (
                      <SlotIcon
                        slot={
                          row.kind === 'charm'
                            ? 'Charm'
                            : row.kind === 'seal'
                              ? 'Seal'
                              : itemTypes.find((t) => t.id === row.typeId)
                                  ?.name || ''
                        }
                        size={27}
                      />
                    )}
                    <span>
                      <strong>{row.name}</strong>
                      <small>{row.subtitle}</small>
                    </span>
                  </button>
                </div>
              ))}
              {!choices.length && !targets.length && (
                <p>No matches. Try a shorter name.</p>
              )}
            </div>
          )}
          {slotErrors.length > 0 && (
            <p className="red" role="alert">
              {slotErrors.join(' ')}
            </p>
          )}
          {occupied && (
            <>
              <TargetBehavior build={build} slot={s} onChange={edit} />
              <div className="affix-rows">
                {s.affixes.map((a) => (
                  <div className="affix-edit" key={a.id}>
                    <button
                      className={'ga-star ' + (a.greater ? 'marked' : '')}
                      aria-label={
                        (requiresStarredGA(build, s)
                          ? 'Require Greater Affix: '
                          : 'Prefer Greater Affix: ') +
                        affixes.find((x) => x.id === a.id)?.name
                      }
                      title={
                        requiresStarredGA(build, s)
                          ? 'Require this stat to roll as a Greater Affix.'
                          : 'Greater Affix preferred. Stricter presets may require this stat to roll as a GA.'
                      }
                      aria-pressed={a.greater}
                      onClick={() =>
                        edit({
                          affixes: s.affixes.map((x) =>
                            x.id === a.id
                              ? {
                                  ...x,
                                  mode:
                                    x.mode === 'ignored' ? 'preferred' : x.mode,
                                  greater: !x.greater,
                                }
                              : x,
                          ),
                        })
                      }
                    >
                      <Star
                        size={17}
                        fill={a.greater ? 'currentColor' : 'none'}
                      />
                    </button>
                    <span>
                      {affixes.find((x) => x.id === a.id)?.name}
                      {a.mode === 'ignored' && (
                        <small>Excluded legacy requirement</small>
                      )}
                    </span>
                    {s.unresolved.some((x) => x.startsWith(overflowPrefix)) && (
                      <button
                        title="Keep this stat in crafted notes; do not require it on drops"
                        aria-label={
                          'Mark ' +
                          affixes.find((x) => x.id === a.id)?.name +
                          ' as crafted'
                        }
                        onClick={() => edit(moveToCrafted(s, a.id))}
                      >
                        Crafted
                      </button>
                    )}
                    <button
                      aria-label={
                        'Remove ' + affixes.find((x) => x.id === a.id)?.name
                      }
                      onClick={() => {
                        const next = s.affixes.filter((x) => x.id !== a.id);
                        edit({
                          affixes: next,
                          minimum: Math.min(s.minimum, next.length),
                          greater: Math.min(s.greater, next.length),
                        });
                      }}
                    >
                      <X size={15} />
                    </button>
                  </div>
                ))}
              </div>
              {s.unresolved.map((x, i) => (
                <div className="unresolved" key={i} tabIndex={-1}>
                  <span>
                    <strong>{s.slot}</strong> · {x}
                  </span>
                  {x.startsWith(overflowPrefix) && (
                    <span>
                      Crafted saves a note. Use on drops adds the stat to the
                      match list. Discard removes the source entry.
                    </span>
                  )}
                  {x.startsWith(overflowPrefix) && (
                    <>
                      <button
                        title="Keep in notes, not drop requirements"
                        onClick={() => edit(classifyReviewedStat(s, i, true))}
                      >
                        Crafted
                      </button>
                      <button
                        disabled={
                          !reviewedAffix(s, x) ||
                          (s.affixes.length >= 4 &&
                            !s.affixes.some(
                              (a) => a.id === reviewedAffix(s, x)?.id,
                            ))
                        }
                        title="Move or remove an existing affix first if all four drop affixes are selected"
                        onClick={() => edit(classifyReviewedStat(s, i, false))}
                      >
                        Use on drops
                      </button>
                    </>
                  )}
                  <button
                    onClick={() =>
                      edit({
                        unresolved: s.unresolved.filter((_, j) => i !== j),
                      })
                    }
                  >
                    Discard
                  </button>
                </div>
              ))}
              <details className="slot-advanced">
                <summary>Match requirements</summary>
                <div className="match-controls">
                  <label>
                    Matching affixes
                    <input
                      aria-label="Minimum matching affixes"
                      type="number"
                      min={active.length ? 1 : 0}
                      max={Math.min(rollLimit(s), active.length)}
                      value={s.minimum}
                      onChange={(e) =>
                        edit({
                          minimum: Number(e.target.value),
                          affixes: s.affixes.map((a) => ({
                            ...a,
                            mode:
                              a.mode === 'ignored' ? 'ignored' : 'preferred',
                          })),
                        })
                      }
                    />
                  </label>
                  <label>
                    Greater affixes
                    <input
                      aria-label="Minimum Greater Affixes on item"
                      type="number"
                      min={0}
                      max={4}
                      value={s.minGreater || 0}
                      onChange={(e) =>
                        edit({ minGreater: Number(e.target.value) })
                      }
                    />
                  </label>
                  {s.greater > 0 && (
                    <label>
                      Legacy selected-affix GA count
                      <input
                        aria-label="Desired Greater Affix count"
                        type="number"
                        min={0}
                        max={4}
                        value={s.greater}
                        onChange={(e) =>
                          edit({ greater: Number(e.target.value) })
                        }
                      />
                    </label>
                  )}
                  <label>
                    Item power ≥
                    <input
                      aria-label="Minimum item power"
                      type="number"
                      min={0}
                      max={9999}
                      value={s.minPower || 0}
                      onChange={(e) =>
                        edit({ minPower: Number(e.target.value) })
                      }
                    />
                  </label>
                </div>
                <p className="fine">
                  ★ marks a preferred Greater Affix.{' '}
                  {s.alternatives && (
                    <>Choose up to {rollLimit(s)} matches from this list. </>
                  )}
                  {!/Charm|Seal/.test(s.slot) &&
                    (s.alternatives &&
                    active.filter((a) => a.greater).length > rollLimit(s)
                      ? 'In Final rolls, starred alternatives count only as Greater Affixes.'
                      : 'Final rolls requires every starred stat on this item.')}
                </p>
              </details>
              {named(s) && !/Charm|Seal/.test(s.slot) && (
                <details className="item-reference-panel">
                  <summary>Item details</summary>
                  <ItemDetails
                    name={named(s)!}
                    slot={s}
                    characterClass={build.class}
                    onChange={edit}
                  />
                </details>
              )}
              {s.aspectId && (
                <p className="fine">
                  Aspect saved as a crafting reference. The filter matches the
                  chosen item type and affixes.
                </p>
              )}
              {s.notes?.length ? (
                <details className="imported-notes">
                  <summary>Imported notes</summary>
                  {s.notes.map((n, i) => (
                    <p className="fine" key={i}>
                      {n}
                    </p>
                  ))}
                </details>
              ) : null}
            </>
          )}
        </section>
      </div>
    </div>
  );
}
