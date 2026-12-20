'use client';
import { useEffect, useState } from 'react';
import { Star, Shield } from 'lucide-react';
import catalog from '@/data/item-details.json';
import { findAffix } from '@/importers/shared';
import type { Equipment } from '@/types/index';
export const itemReference = (name: string) =>
  catalog.find(
    (x) =>
      x.name.toLowerCase().replace(/[’']/g, '') ===
      name.toLowerCase().replace(/[’']/g, ''),
  );
export function ItemArt({ name, size = 44 }: { name: string; size?: number }) {
  const entry = itemReference(name);
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [name]);
  return entry?.icon && !failed ? (
    <img
      className="item-art"
      src={entry.icon}
      alt={name}
      width={size}
      height={size}
      loading="lazy"
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
    />
  ) : (
    <Shield size={size} strokeWidth={1.3} aria-label="Equipment icon" />
  );
}
type Detail = { stats: string[]; effects: string[]; source: string };
const cache = new Map<string, Detail>();
export function ItemDetails({
  name,
  slot,
  characterClass,
  onChange,
}: {
  name: string;
  slot: Equipment;
  characterClass: string;
  onChange: (p: Partial<Equipment>) => void;
}) {
  const entry = itemReference(name);
  const [detail, setDetail] = useState<Detail | null>(null),
    [error, setError] = useState(''),
    [retry, setRetry] = useState(0);
  useEffect(() => {
    setError('');
    setDetail(null);
    if (!entry) return;
    if (cache.has(entry.name)) {
      setDetail(cache.get(entry.name)!);
      return;
    }
    const ac = new AbortController();
    fetch('/api/item?name=' + encodeURIComponent(entry.name), {
      signal: ac.signal,
    })
      .then(async (r) => {
        const d = (await r.json()) as Detail & { error?: string };
        if (!r.ok) throw Error(d.error);
        const parsed: Detail = {
          stats: d.stats,
          effects: d.effects,
          source: d.source,
        };
        cache.set(entry.name, parsed);
        setDetail(parsed);
      })
      .catch((e) => {
        if (e.name !== 'AbortError') setError(e.message);
      });
    return () => ac.abort();
  }, [entry?.name, retry]);
  if (!entry)
    return (
      <p className="fine">
        Full tooltip unavailable for this catalog entry. You can still target
        its native item ID and add known affixes.
      </p>
    );
  return (
    <div className="item-facts">
      <div className="item-detail-title">
        <strong>Item reference</strong>
        <a href={entry.url} target="_blank" rel="noreferrer">
          D4Guides · S14 ↗
        </a>
      </div>
      {error ? (
        <p className="warning">
          {error} <button onClick={() => setRetry((n) => n + 1)}>Retry</button>
        </p>
      ) : !detail ? (
        <p className="fine" role="status">
          Reading item details…
        </p>
      ) : (
        <>
          <p className="fine">
            Reported affixes. Star a mapped affix to require it as Greater.
          </p>
          {detail.stats.map((stat, i) => {
            const core = /Primary Core Stat/i.test(stat)
              ? ['Barbarian', 'Paladin'].includes(characterClass)
                ? 'Strength'
                : ['Rogue', 'Spiritborn'].includes(characterClass)
                  ? 'Dexterity'
                  : characterClass === 'Druid'
                    ? 'Willpower'
                    : 'Intelligence'
              : stat;
            const affix = findAffix(
              core.replace(/^[+\d.,%\s\[\]–-]+/, ''),
              slot.slot,
              characterClass,
            );
            const choice = slot.affixes.find((a) => a.id === affix?.id);
            return (
              <div className="reference-stat" key={i}>
                <span>{stat}</span>
                {affix ? (
                  <button
                    aria-label={
                      'Require Greater ' + stat + ' from item reference'
                    }
                    aria-pressed={!!choice?.greater}
                    onClick={() => {
                      if (choice)
                        onChange({
                          affixes: slot.affixes.map((a) =>
                            a.id === affix.id
                              ? { ...a, greater: !a.greater, mode: 'required' }
                              : a,
                          ),
                        });
                      else
                        onChange({
                          affixes: [
                            ...slot.affixes,
                            { id: affix.id, greater: true, mode: 'required' },
                          ],
                          minimum: Math.max(1, slot.minimum),
                        });
                    }}
                  >
                    <Star
                      size={16}
                      fill={choice?.greater ? 'currentColor' : 'none'}
                    />
                  </button>
                ) : (
                  <small title="No verified native affix ID for this text">
                    Reference only
                  </small>
                )}
              </div>
            );
          })}
          {detail.effects.map((effect, i) => (
            <p key={i} className="reference-effect">
              {effect}
            </p>
          ))}
          <p className="fine">
            The source may omit numeric ranges or inherent stats. Unique effects
            are reference information, not extra filter conditions.
          </p>
        </>
      )}
    </div>
  );
}
