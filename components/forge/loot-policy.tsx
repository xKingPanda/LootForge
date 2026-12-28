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
        {(build.preset === 'Best-in-Slot'
          ? ['Horadric Seal']
          : ['Charm', 'Horadric Seal']
        ).map((name) => (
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
              value={build.categories?.[name] || 'show'}
              onChange={(e) =>
                onChange({
                  ...build,

                  categories: {
                    ...build.categories,
                    [name]: e.target.value as 'show' | 'dim' | 'hide',
                  },
                })
              }
            >
              <option value="show">Show</option>
              <option value="dim">Dim</option>
              <option value="hide">Hide</option>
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
      {build.unmatched !== 'hide' && (
        <label className="inline-control">
          <Switch
            checked={!!build.hideLowRarity}
            onCheckedChange={(v) => onChange({ ...build, hideLowRarity: v })}
            aria-label="Hide Common and Magic gear unless matched or protected"
          />{' '}
          Hide Common and Magic gear unless matched or protected
        </label>
      )}
      <details>
        <summary>Protected drops</summary>
        <p>
          Manuals, materials, runes, keys, quest items, cosmetics, consumables
          and future seasonal items stay visible. They lack verified category
          IDs.
        </p>
        <p>
          {build.preset === 'Best-in-Slot'
            ? 'Best-in-Slot keeps only matching non-Mythic charms. Mythic charms and seals remain protected.'
            : 'Unique and Mythic charms and seals remain protected.'}
        </p>
      </details>
    </section>
  );
}
