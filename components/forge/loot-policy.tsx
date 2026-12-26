import { ShieldCheck } from 'lucide-react';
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
      <div className="focus-heading">
        <div>
          <small>BEYOND EQUIPMENT</small>
          <h2>
            <ShieldCheck size={23} /> Safety rules
          </h2>
        </div>
      </div>
      <div className="policy-grid">
        {(build.preset === 'Best-in-Slot'
          ? ['Horadric Seal']
          : ['Charm', 'Horadric Seal']
        ).map((name) => (
          <label key={name}>
            <span>
              {name === 'Charm' ? 'Charms' : 'Seals'}
              <small>Other drops in this category</small>
            </span>
            <select
              aria-label={name + ' visibility'}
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
              <option value="hide">Hide unmatched</option>
            </select>
          </label>
        ))}
        <label htmlFor={codexId}>
          <span id={codexId + '-label'}>
            Aspect / Codex upgrades
            <small>Keep even when gear misses your target</small>
          </span>
          <Switch
            id={codexId}
            aria-labelledby={codexId + '-label'}
            checked={!!build.protectCodex}
            onCheckedChange={(v) => onChange({ ...build, protectCodex: v })}
          />
        </label>
        <label htmlFor={greaterId}>
          <span id={greaterId + '-label'}>
            Any Greater Affix item
            <small>Safety net outside your desired affixes</small>
          </span>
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
            aria-label="Hide Common and Magic equipment"
          />{' '}
          Hide Common and Magic equipment after target and safety rules
        </label>
      )}
      <details>
        <summary>Always-visible categories & native limitations</summary>
        <p>
          Tempering manuals, masterworking materials, boss materials, crafting
          materials, runes, keys, quest items, cosmetics, consumables, and
          future seasonal items remain visible. The verified catalog has no
          native category IDs for those groups, so individual hide controls
          would be unreliable.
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
