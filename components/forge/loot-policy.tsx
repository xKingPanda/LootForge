import { useId } from 'react';
import { Switch } from '@/components/ui/switch';
import type { Build } from '@/types/index';
export function LootPolicy({
  build,
  onChange,
}: {
  build: Build;
  onChange: (b: Build) => void;
}) {
  const codexId = useId();
  const greaterId = useId();
  return (
    <section className="loot-policy">
      <div className="policy-grid">
        {['Charm', 'Horadric Seal'].map((name) => (
          <label key={name}>
            <span>
              {name === 'Charm' ? 'Unmatched charms' : 'Unmatched seals'}
            </span>
            <select
              aria-label={
                name === 'Charm'
                  ? 'Unmatched charms visibility'
                  : 'Unmatched seals visibility'
              }
              value={build.categories?.[name] === 'dim' ? 'dim' : 'show'}
              onChange={(e) =>
                onChange({
                  ...build,
                  categories: {
                    ...build.categories,
                    [name]: e.target.value === 'dim' ? 'dim' : 'show',
                  },
                })
              }
            >
              <option value="show">Show</option>
              <option value="dim">Dim</option>
            </select>
          </label>
        ))}
        <label htmlFor={codexId}>
          <span id={codexId + '-label'}>Keep Codex upgrades</span>
          <Switch
            id={codexId}
            aria-labelledby={codexId + '-label'}
            checked={!!build.protectCodex}
            onCheckedChange={(v) => onChange({ ...build, protectCodex: v })}
          />
        </label>
        <label htmlFor={greaterId}>
          <span id={greaterId + '-label'}>Keep gear with Greater Affixes</span>
          <Switch
            id={greaterId}
            aria-labelledby={greaterId + '-label'}
            checked={!!build.protectGA}
            onCheckedChange={(v) => onChange({ ...build, protectGA: v })}
          />
        </label>
      </div>
      <details>
        <summary>Protected drops</summary>
        <p>
          Manuals, materials, runes, keys, quest items, cosmetics, consumables
          and future seasonal items stay visible. They lack verified category
          IDs.
        </p>
        <p>Unique and Mythic charms and seals remain visible.</p>
      </details>
    </section>
  );
}
