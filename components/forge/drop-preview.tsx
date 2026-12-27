import { BehaviorBadge } from './behavior-badge';
import { targetSample } from '@/filter/sample';
import { useState } from 'react';
import { FlaskConical } from 'lucide-react';
import { previewDrop } from '@/filter/preview';
import { hasTarget } from '@/data/index';
import type { Build, Rule } from '@/types/index';

export function DropPreview({ build, rules }: { build: Build; rules: Rule[] }) {
  const [slot, setSlot] = useState('');
  const targets = build.equipment.filter((s) => s.enabled && hasTarget(s));
  const item = targets.find((s) => s.slot === slot) || targets[0];
  if (!item) return null;
  const sample = targetSample(item);
  const other = {
    ...sample,
    rarity: item.slot === 'Seal' ? 4 : 8,
    setId: undefined,
    uniqueId: undefined,
    affixes: [],
    greater: [],
    ancestral: false,
    power: 500,
    codex: false,
  };
  const examples: [string, typeof sample][] = [
    ['Target gear', sample],
    ['Basic item without your stats', other],
    ['One different Greater Affix', { ...other, greater: [-1], affixes: [-1] }],
    ['Codex upgrade', { ...other, codex: true }],
    ['Another Mythic', { ...other, rarity: 32 }],
  ];
  return (
    <details className="drop-preview">
      <summary>
        <FlaskConical size={17} />
        What will I see?
      </summary>
      <p className="fine">
        Choose a slot to see how your filter treats example drops. This preview
        won’t change your build.
      </p>
      <label className="example-slot">
        Equipment slot
        <select
          aria-label="Sample equipment slot"
          value={item.slot}
          onChange={(e) => setSlot(e.target.value)}
        >
          {targets.map((s) => (
            <option key={s.slot}>{s.slot}</option>
          ))}
        </select>
      </label>
      <div aria-live="polite">
        {examples.map(([label, drop], i) => {
          const result = previewDrop(rules, drop);
          return (
            <details key={item.slot + label} className="example-row">
              <summary>
                <span>
                  {i === 0
                    ? sample.greater.length
                      ? 'Target gear with ' +
                        sample.greater.length +
                        ' Greater ' +
                        (sample.greater.length === 1 ? 'Affix' : 'Affixes')
                      : 'Target gear'
                    : label}
                </span>
                <BehaviorBadge rule={result.rule} />
              </summary>
              <p className="fine">{result.explanation}</p>
            </details>
          );
        })}
      </div>
    </details>
  );
}
