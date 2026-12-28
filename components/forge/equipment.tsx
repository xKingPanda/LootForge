'use client';
import { needsChoice } from './variant-review';
import { StatImpact } from './stat-impact';
import { ArmorFigure } from './armor-figure';
import { aspectById } from '@/data/aspect-catalog';
import { rollLimit } from '@/filter/roll-limit';
import { seasonalSlot, unavailableItem } from '@/filter/seasonal';
import { goalStats } from '@/filter/slot-goals';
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
  AlertTriangle,
  Trash2,
  Sparkles,
  Plus,
} from 'lucide-react';
import { ItemArt, ItemDetails } from './item-details';
import { AspectIdentity } from './aspects';
import {
  targetResults,
  applyTarget,
  disabledSearch,
  type TargetResult,
} from './target-search';
import {
  affixes,
  affixesForSlot,
  uniques,
  itemTypes,
  talismanSets,
  hasTarget,
  preset,
  setSlotStage,
  stages,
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
const disabledItem = (s: Equipment) =>
  s.specificIds.length > 0 && s.specificIds.every(unavailableItem);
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
function ExtraStat({
  slot,
  index,
  draft,
  onChange,
}: {
  slot: Equipment;
  index: number;
  draft: (patch: Partial<Equipment>) => Build;
  onChange: (next: Build) => void;
}) {
  const stat = reviewedAffix(slot, slot.unresolved[index]);
  const note = draft(classifyReviewedStat(slot, index, true));
  const match =
    stat &&
    (slot.affixes.length < 4 || slot.affixes.some((a) => a.id === stat.id))
      ? draft(classifyReviewedStat(slot, index, false))
      : undefined;
  return (
    <>
      <div className="stat-impact">
        {!stat
          ? 'No single compatible match.'
          : !match
            ? 'Four stats are selected. Mark one as Crafted or remove it to make room.'
            : 'Use on drops includes this stat in matching.'}{' '}
        A crafting note adds no drop requirement.
        {match && <StatImpact note={note} match={match} slots={[slot]} />}
      </div>
      <button onClick={() => onChange(note)}>Save as note</button>
      <button disabled={!match} onClick={() => match && onChange(match)}>
        Use on drops
      </button>
    </>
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
  const [selected, setSelected] = useState(
      () =>
        build.equipment.find((x) => x.enabled && hasTarget(x))?.slot ??
        build.equipment[0]?.slot,
    ),
    [query, setQuery] = useState(''),
    [searching, setSearching] = useState(false);
  const searchRef = useRef<HTMLInputElement>(null);
  const recentSlot = useRef(new Map<string, string>());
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
    disabled = disabledItem(s),
    disabledQuery = disabledSearch(s, query),
    editable = occupied && !disabled,
    active = s.affixes.filter((a) => a.mode !== 'ignored'),
    slotErrors = errors.filter((e) => e.startsWith(s.slot + ':'));
  const draft = (patch: Partial<Equipment>): Build => ({
    ...build,
    equipment: build.equipment.map((x) =>
      x.slot === s.slot
        ? {
            ...x,
            ...patch,
            enabled: true,
            paused: undefined,
            ...(x.obtained &&
            (patch.rarity ||
              (/Charm|Seal/.test(x.slot) &&
                ('setId' in patch ||
                  'specificIds' in patch ||
                  'affixes' in patch ||
                  'minPower' in patch ||
                  'minimum' in patch)))
              ? { obtained: undefined, watch: undefined }
              : {}),
          }
        : x,
    ),
  });
  const edit = (patch: Partial<Equipment>) => onChange(draft(patch));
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
              Number(s.typeIds.includes(a.typeId)) ||
            (!query.trim()
              ? Number(b.kind === 'base') - Number(a.kind === 'base') ||
                Number(/^(Mythic )?\(DNS\)/.test(a.name)) -
                  Number(/^(Mythic )?\(DNS\)/.test(b.name))
              : 0),
        )
        .slice(0, query ? 35 : 10),
    [build, s, query, searching],
  );
  const choices = useMemo(
    () =>
      !editable || !query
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
            .filter((a) => !disabledQuery || a.rank >= 80)
            .sort((a, b) => b.rank - a.rank)
            .slice(0, 8),
    [
      query,
      disabledQuery,
      editable,
      s.slot,
      s.affixes,
      s.specificIds,
      s.rarity,
      build.class,
    ],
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
    const equippedName = slot.aspectId
      ? aspectById(slot.aspectId)?.name
      : title(slot);
    const filled = hasTarget(slot),
      disabled = disabledItem(slot),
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
        data-slot-name={slot.slot}
        title={
          slot.stageOverride
            ? equippedName +
              ' · ' +
              stages.find((stage) => stage.id === slot.stageOverride)?.label
            : filled
              ? equippedName
              : slot.slot
        }
        aria-label={
          'Edit ' +
          slot.slot +
          (filled ? ', ' + equippedName : ', empty') +
          (slot.stageOverride ? ', independent stage' : '') +
          (disabled ? ', disabled' : slot.paused ? ', done for now' : '') +
          (problem ? ', needs review' : '')
        }
        aria-pressed={s.slot === slot.slot}
        onClick={() => {
          setSelected(slot.slot);
          if (window.matchMedia?.('(max-width: 760px)').matches) {
            requestAnimationFrame(() => {
              const editor = document.getElementById('equipment-editor');
              editor?.focus({ preventScroll: true });
              editor?.scrollIntoView({ block: 'start' });
            });
          }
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
        <span>
          {filled &&
          equippedName &&
          (slot.aspectId || named(slot) || slot.setId)
            ? equippedName
            : slot.slot === 'Helm'
              ? 'Helmet'
              : slot.slot === 'Chest Armor'
                ? 'Chest'
                : slot.slot === 'Two-handed bludgeoning'
                  ? '2H blunt'
                  : slot.slot === 'Two-handed slashing'
                    ? '2H slash'
                    : slot.slot === 'Ranged weapon'
                      ? 'Ranged'
                      : slot.slot === 'Two-handed weapon'
                        ? 'Two-handed'
                        : slot.slot}
        </span>
        {(disabled || slot.paused) && (
          <span className="slot-paused">{disabled ? 'Disabled' : 'Done'}</span>
        )}
        {problem ? <AlertTriangle className="slot-badge" size={13} /> : null}
      </button>
    );
  }

  const armor = build.equipment.filter((x) =>
    ['Helm', 'Chest Armor', 'Gloves', 'Pants', 'Boots'].includes(x.slot),
  );
  const jewelry = build.equipment.filter((x) =>
    ['Amulet', 'Ring 1', 'Ring 2'].includes(x.slot),
  );
  const charms = build.equipment.filter((x) => /Charm|Seal/.test(x.slot));
  const gear = build.equipment.filter((x) => !charms.includes(x));
  const weapons = gear.filter(
    (x) => !armor.includes(x) && !jewelry.includes(x),
  );
  const current = charms.includes(s) ? charms : gear;
  return (
    <div className="armory release-armory">
      <div className="loadout-layout">
        <fieldset className="paperdoll" aria-label="Character equipment">
          <fieldset className="slot-groups" aria-label="Equipment type">
            {[gear, charms].map((items, i) => {
              const name = i ? 'Talisman' : 'Equipment';
              const problem = items.find((x) =>
                errors.some((e) => e.startsWith(x.slot + ':')),
              );
              const count = items.filter((x) =>
                hasTarget(seasonalSlot(x)),
              ).length;
              return (
                <button
                  key={name}
                  aria-pressed={current === items}
                  onClick={() => {
                    if (current === items) return;
                    recentSlot.current.set(
                      current === gear ? 'Equipment' : 'Talisman',
                      s.slot,
                    );
                    setSelected(
                      problem?.slot ||
                        items.find(
                          (x) => x.slot === recentSlot.current.get(name),
                        )?.slot ||
                        items[0].slot,
                    );
                    setQuery('');
                    setSearching(false);
                  }}
                >
                  {name}{' '}
                  {problem ? (
                    <AlertTriangle aria-label="Needs review" size={14} />
                  ) : (
                    <span className="group-count">
                      {count}/{items.length}
                    </span>
                  )}
                </button>
              );
            })}
          </fieldset>
          {current === gear ? (
            <div className="doll-layout">
              <fieldset className="armor-slots" aria-label="Armor">
                {armor.map(slotButton)}
              </fieldset>
              <ArmorFigure slot={s.slot} />
              <fieldset className="jewelry-slots" aria-label="Jewelry">
                {jewelry.map(slotButton)}
              </fieldset>
              <fieldset className="weapon-slots" aria-label="Weapons">
                {weapons.map(slotButton)}
              </fieldset>
            </div>
          ) : (
            <div className="charm-ring">{charms.map(slotButton)}</div>
          )}
        </fieldset>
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
          <button
            className="back-to-gear"
            onClick={() => {
              const el =
                document.querySelector<HTMLButtonElement>('.paperdoll .chosen');
              el?.focus({ preventScroll: true });
              document
                .querySelector('.paperdoll')
                ?.scrollIntoView({ block: 'center' });
            }}
          >
            ↑ {current === gear ? 'Equipment' : 'Talisman'}
          </button>
          {s.paused && !disabled && (
            <p className="paused-note">
              Done for now. Editing this target will resume its highlights.
            </p>
          )}
          <div className="focus-heading">
            <h2>
              <SlotIcon slot={s.slot} size={22} />
              {s.slot === 'Helm' ? 'Helmet' : s.slot}
            </h2>
            {occupied && (
              <div className="item-actions">
                {!disabled &&
                  !/Charm|Seal/.test(s.slot) &&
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
                {!disabled && (
                  <button
                    className={
                      'ancestral-button ' + (s.ancestral ? 'active' : '')
                    }
                    aria-label="Ancestral only"
                    aria-pressed={s.ancestral}
                    title={
                      s.ancestral ? 'Ancestral only' : 'Normal or Ancestral'
                    }
                    onClick={() => edit({ ancestral: !s.ancestral })}
                  >
                    <Sparkles size={16} />
                    <span>Ancestral only</span>
                  </button>
                )}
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
                  {disabled
                    ? 'Disabled · S16'
                    : s.rarity === 32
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
          {build.stage && editable && s.enabled && current === gear && (
            <label className="slot-stage">
              Item stage
              <select
                aria-label={s.slot + ' stage'}
                value={s.stageOverride ?? ''}
                onChange={(e) =>
                  onChange(
                    setSlotStage(build, s.slot, e.target.value || undefined),
                  )
                }
              >
                <option value="">Follow build · {build.preset}</option>
                {stages.map((stage) => (
                  <option key={stage.id} value={stage.id}>
                    {stage.label}
                  </option>
                ))}
              </select>
              <small aria-live="polite">
                {[
                  s.stageOverride ? 'Independent' : '',
                  s.ancestral ? 'Ancestral only' : '',
                  s.minimum
                    ? s.minimum + (s.minimum === 1 ? ' match' : ' matches')
                    : 'No minimum matches',
                  s.minGreater
                    ? s.minGreater + (s.minGreater === 1 ? ' GA' : ' GAs')
                    : '',
                  requiresStarredGA(build, s) && active.some((a) => a.greater)
                    ? 'Starred stats must be Greater'
                    : '',
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </small>
            </label>
          )}
          <div className="unified-search">
            <Search size={17} />
            <input
              ref={searchRef}
              aria-label={
                disabled
                  ? 'Replace item'
                  : s.slot === 'Seal'
                    ? 'Search seals'
                    : s.slot.startsWith('Charm ')
                      ? 'Search charms'
                      : 'Search items, aspects or affixes'
              }
              placeholder={
                disabled
                  ? 'Replace item…'
                  : occupied
                    ? 'Add affix or replace item…'
                    : s.slot === 'Seal'
                      ? 'Search seals…'
                      : s.slot.startsWith('Charm ')
                        ? 'Charm or set…'
                        : 'Item or aspect…'
              }
              value={query}
              onFocus={() => setSearching(true)}
              onClick={() => setSearching(true)}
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

          {searching && (query || !editable) && (
            <div className="unified-results" key={s.slot + query}>
              {choices.length > 0 && (
                <>
                  <small className="result-label">Affixes</small>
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
              {targets.length > 0 && occupied && (
                <small className="result-label">Replace item</small>
              )}
              <ItemMatches>
                {targets.map((row) => (
                  <div
                    className={'item-result ' + rarity(row.rarity)}
                    key={row.key}
                  >
                    <button
                      title={row.subtitle}
                      onClick={() => selectTarget(row)}
                    >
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
                        <MatchDetail row={row} slot={s} />
                      </span>
                    </button>
                  </div>
                ))}
              </ItemMatches>
              {!choices.length && !targets.length && (
                <output>
                  {disabledQuery ? 'Disabled · S16' : 'No matches'}
                </output>
              )}
            </div>
          )}
          {slotErrors.length > 0 && (
            <p className="red" role="alert">
              {slotErrors.join(' ')}
            </p>
          )}
          {editable && (
            <>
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
              {s.unresolved.map((x, i) =>
                needsChoice(x) ? null : (
                  <div className="unresolved" key={i} tabIndex={-1}>
                    <span>
                      <b>{s.slot}</b> · {x}
                    </span>
                    {x.startsWith(overflowPrefix) ? (
                      <ExtraStat
                        slot={s}
                        index={i}
                        draft={draft}
                        onChange={onChange}
                      />
                    ) : (
                      <span>
                        Discard removes this entry without adding a drop
                        requirement.
                      </span>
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
                ),
              )}
              <details className="slot-advanced">
                <summary>Advanced item rules</summary>
                <p className="fine">
                  Your item stage sets these rules automatically. Change them
                  only if this item needs different requirements.
                </p>
                <TargetBehavior build={build} slot={s} onChange={edit} />

                <div className="match-controls">
                  <label>
                    Matching stats required{' '}
                    {s.alternatives &&
                      `(max ${Math.min(rollLimit(s), active.length)})`}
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
                    Greater Affixes required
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
                    Minimum item power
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
                {active.length > 0 && (
                  <p className="fine">
                    {requiresStarredGA(build, s)
                      ? s.alternatives &&
                        active.filter((a) => a.greater).length > rollLimit(s)
                        ? '★ Only Greater Affixes count for starred stats.'
                        : '★ Greater Affix required'
                      : '★ Greater Affix preferred'}
                  </p>
                )}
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
                  Filters by type and affixes only. Aspect saved for crafting.
                </p>
              )}
            </>
          )}
          {occupied && (s.notes?.length || (disabled && s.affixes.length)) ? (
            <details className="imported-notes">
              <summary>Notes</summary>
              <ul>
                {disabled &&
                  goalStats(s).map((stat, i) => <li key={i}>{stat}</li>)}
                {s.notes?.map((n, i) => (
                  <li key={i}>{n}</li>
                ))}
              </ul>
            </details>
          ) : null}
        </section>
      </div>
    </div>
  );
}

function ItemMatches({ children }: { children: React.ReactNode[] }) {
  const preview = 5;
  return (
    <>
      {children.slice(0, preview)}
      {children.length > preview && (
        <details>
          <summary>{children.length - preview} more</summary>
          {children.slice(preview)}
        </details>
      )}
    </>
  );
}

function MatchDetail({ row, slot }: { row: TargetResult; slot: Equipment }) {
  if (row.kind === 'base') return null;
  if (row.kind === 'charm') {
    if (row.setId) return <small>All set pieces</small>;
    return row.ids ? <small>Unique</small> : null;
  }
  if (row.kind === 'seal')
    return <small>{row.rarity === 32 ? 'Mythic' : 'Rare or Legendary'}</small>;
  const sameSlot = row.slot
    ? row.slot === slot.slot
    : slot.typeIds.includes(row.typeId);
  const detail = sameSlot ? row.subtitle.split(' · ')[0] : row.subtitle;
  if (sameSlot && row.kind === 'aspect')
    return <small>{detail.replace(/ aspect$/i, '')}</small>;
  return (
    <small>
      {row.kind === 'unique' ? detail.replace(/^Mythic /, '') : detail}
    </small>
  );
}
