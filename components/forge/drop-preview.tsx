import { BehaviorBadge } from './behavior-badge';
import { targetSample } from '@/filter/sample';
import { useState } from 'react';
import { FlaskConical } from 'lucide-react';
import { previewDrop } from '@/filter/preview';
import type { Build, Rule } from '@/types/index';
export function DropPreview({ build, rules }: { build: Build; rules: Rule[] }) {
  const [slot, setSlot] = useState(''),
    [scenario, setScenario] = useState('target');
  const s = build.equipment.find((s) => s.slot === slot) || build.equipment[0];
  const target = scenario === 'target';
  const sample = targetSample(s);
  const d = target
    ? sample
    : {
        ...sample,
        rarity: scenario === 'mythic' ? 32 : s.slot === 'Seal' ? 4 : 8,
        setId: undefined,
        uniqueId: undefined,
        affixes: [],
        greater: scenario === 'ga' ? [1] : [],
        ancestral: false,
        power: 500,
        codex: scenario === 'codex',
      };
  const outcome = previewDrop(rules, d);
  return (
    <details className="drop-preview">
      <summary>
        <FlaskConical size={17} /> Test a sample drop
      </summary>
      <p className="fine">
        A local rule simulation, not an in-game test. Target samples have up to
        four desired affixes, all Greater. Ordinary samples have no desired
        affixes.
      </p>
      <div className="match-controls">
        <select
          aria-label="Sample equipment slot"
          value={s.slot}
          onChange={(e) => setSlot(e.target.value)}
        >
          {build.equipment.map((s) => (
            <option key={s.slot}>{s.slot}</option>
          ))}
        </select>
        <select
          aria-label="Sample drop scenario"
          value={scenario}
          onChange={(e) => setScenario(e.target.value)}
        >
          <option value="target">Build match · up to four affixes</option>
          <option value="junk">Ordinary unrelated drop</option>
          <option value="ga">Unrelated Greater Affix</option>
          <option value="codex">Codex upgrade</option>
          <option value="mythic">Unrelated Mythic</option>
        </select>
      </div>
      <div
        className={
          'sample-outcome ' +
          (outcome.appearance === 'Hidden' ? 'red' : 'valid')
        }
      >
        <BehaviorBadge rule={outcome.rule} label="Sample drop" />
        <span>{outcome.explanation}</span>
      </div>
    </details>
  );
}
