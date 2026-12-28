import { Palette } from 'lucide-react';
import type { Build } from '@/types/index';
import { progressionColors } from '@/filter/progression';
import {
  defaultColors,
  colorThemes,
  selectedTheme,
  type ColorKey,
} from '@/filter/colors';
const groups: {
  name: string;
  rows: { key: ColorKey; name: string; sample: string }[];
}[] = [
  {
    name: 'Equipment',
    rows: [
      { key: 'mythic', name: 'Mythic Uniques', sample: 'Mythic Helm' },
      { key: 'unique', name: 'Uniques', sample: 'Unique Ring' },
      {
        key: 'legendary',
        name: 'Legendary upgrades',
        sample: 'Ancestral Boots',
      },
    ],
  },
  {
    name: 'Build priorities & talismans',
    rows: [
      {
        key: 'greater',
        name: 'Greater Affixes',
        sample: 'Greater Affix upgrade',
      },
      { key: 'charm', name: 'Charms', sample: 'Build Charm' },
      { key: 'seal', name: 'Seals', sample: 'Horadric Seal' },
    ],
  },
];
export function DropColors({
  build,
  onChange,
  levels = [1, 2, 3, 4],
}: {
  build: Build;
  onChange: (b: Build) => void;
  levels?: number[];
}) {
  return (
    <details className="utility-panel loot-colors">
      <summary>
        <Palette size={17} /> Loot colors
      </summary>
      <fieldset className="loot-color-group progression-colors">
        <legend>Upgrade highlights</legend>
        <label>
          <input
            type="checkbox"
            checked={build.highlighting?.enabled !== false}
            onChange={(e) =>
              onChange({
                ...build,
                highlighting: {
                  ...build.highlighting,
                  enabled: e.target.checked,
                },
              })
            }
          />{' '}
          Stronger matches, stronger highlights
        </label>
        {build.highlighting?.enabled !== false && (
          <>
            <div className="loot-color-grid progression-grid">
              {([1, 2, 3, 4] as const).map((n) => {
                const color =
                  build.highlighting?.colors?.[n] || progressionColors[n];
                return (
                  <div className="loot-color-card" key={n}>
                    <span className="loot-color-heading">
                      <span>
                        {
                          [
                            'Early upgrade',
                            'Good match',
                            'Strong match',
                            'Best match',
                          ][n - 1]
                        }
                      </span>
                      <input
                        type="color"
                        aria-label={`${n}-affix highlight color`}
                        value={color}
                        onInput={(e) =>
                          onChange({
                            ...build,
                            highlighting: {
                              ...build.highlighting,
                              colors: {
                                ...build.highlighting?.colors,
                                [n]: e.currentTarget.value,
                              },
                            },
                          })
                        }
                      />
                    </span>
                    <span className="loot-label-sample" style={{ color }}>
                      ◆{' '}
                      {n === 4
                        ? 'Best possible match'
                        : `${n} matching ${n === 1 ? 'affix' : 'affixes'}`}
                    </span>
                  </div>
                );
              })}
            </div>
            <details className="color-advanced">
              <summary>Match levels & reset</summary>
              <div className="match-level-options">
                {([1, 2, 3, 4] as const).map((n) => {
                  const selected = build.highlighting?.levels || levels;
                  return (
                    <label key={n}>
                      <input
                        type="checkbox"
                        aria-label={`Use ${n}-affix highlight`}
                        checked={selected.includes(n)}
                        disabled={selected.length === 1 && selected.includes(n)}
                        onChange={(e) =>
                          onChange({
                            ...build,
                            highlighting: {
                              ...build.highlighting,
                              levels: e.target.checked
                                ? [...selected, n].sort((a, b) => a - b)
                                : selected.filter((x) => x !== n),
                            },
                          })
                        }
                      />{' '}
                      {n} {n === 1 ? 'affix' : 'affixes'}
                    </label>
                  );
                })}
              </div>
              <p className="fine">
                {build.highlighting?.levels
                  ? 'Custom match levels.'
                  : 'Automatic levels adapt to the 25-rule limit.'}{' '}
                Your minimum match requirement always stays active.
              </p>
              <button
                type="button"
                className="progression-reset"
                onClick={() => onChange({ ...build, highlighting: undefined })}
              >
                Restore progression defaults
              </button>
            </details>
          </>
        )}
      </fieldset>
      <details className="color-advanced category-colors">
        <summary>Equipment & talisman colors</summary>
        <div className="loot-theme-bar">
          <label>
            Category theme
            <select
              aria-label="Loot color theme"
              value={selectedTheme(build.colors)}
              onChange={(e) => {
                const theme =
                  colorThemes[e.target.value as keyof typeof colorThemes];
                onChange({
                  ...build,
                  colors: theme ? { ...theme.colors } : undefined,
                });
              }}
            >
              <option value="game">Default colors</option>
              {Object.entries(colorThemes).map(([id, theme]) => (
                <option key={id} value={id}>
                  {theme.label}
                </option>
              ))}
              <option value="custom" disabled>
                Custom
              </option>
            </select>
          </label>
        </div>
        {groups.map((group) => (
          <fieldset className="loot-color-group" key={group.name}>
            <legend>{group.name}</legend>
            <div className="loot-color-grid">
              {group.rows.map(({ key, name, sample }) => {
                const color = build.colors?.[key] || defaultColors[key];
                return (
                  <label className="loot-color-card" key={key}>
                    <span className="loot-color-heading">
                      {name}
                      <input
                        type="color"
                        aria-label={name + ' color'}
                        value={color}
                        onInput={(e) =>
                          onChange({
                            ...build,
                            colors: {
                              ...build.colors,
                              [key]: e.currentTarget.value,
                            },
                          })
                        }
                      />
                    </span>
                    <span className="loot-label-sample" style={{ color }}>
                      <span aria-hidden="true">◆</span> {sample}
                    </span>
                  </label>
                );
              })}
            </div>
          </fieldset>
        ))}
      </details>
      <p className="fine">
        Colors do not change what is hidden. Match levels use the progression
        palette above; category colors cover other highlights and Greater Affix
        preferences.
      </p>
    </details>
  );
}
