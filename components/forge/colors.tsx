import { Palette } from 'lucide-react';
import type { Build } from '@/types/index';
import { classicColors, isPickupMode } from '@/filter/pickup';
import { progressionColors } from '@/filter/progression';
import {
  defaultColors,
  colorThemes,
  selectedTheme,
  type ColorKey,
} from '@/filter/colors';
const categories: { key: ColorKey; name: string }[] = [
  { key: 'mythic', name: 'Mythic Uniques' },
  { key: 'unique', name: 'Uniques' },
  { key: 'legendary', name: 'Legendary upgrades' },
  { key: 'greater', name: 'Greater Affixes' },
  { key: 'charm', name: 'Charms' },
  { key: 'seal', name: 'Seals' },
];
function ColorSample({ name, color }: { name: string; color: string }) {
  return (
    <span>
      <span aria-hidden="true" className="loot-label-sample" style={{ color }}>
        ◆
      </span>{' '}
      {name}
    </span>
  );
}
export function DropColors({
  build,
  onChange,
  levels = [1, 2, 3, 4],
}: {
  build: Build;
  onChange: (b: Build) => void;
  levels?: number[];
}) {
  const automatic = isPickupMode(build);
  return (
    <details className="utility-panel loot-colors">
      <summary>
        <Palette size={17} /> Loot colors
      </summary>
      {build.stage && (
        <div className="pickup-mode">
          <strong>{automatic ? 'Pickup colors' : 'Custom colors'}</strong>
          <p className="fine">
            {automatic
              ? 'Gold marks named targets. Compare blue and mint drops first, then check teal for other matches.'
              : 'Switching to pickup colors resets custom levels and category colors.'}
          </p>
          <button
            type="button"
            onClick={() =>
              onChange(
                automatic
                  ? classicColors(build)
                  : { ...build, highlighting: undefined, colors: undefined },
              )
            }
          >
            {automatic ? 'Customize by stat count' : 'Use pickup colors'}
          </button>
        </div>
      )}
      {!automatic && (
        <>
          <fieldset className="loot-color-group progression-colors">
            <legend className="sr-only">Upgrade highlights</legend>
            {build.highlighting?.enabled === false && (
              <button
                onClick={() =>
                  onChange({
                    ...build,
                    highlighting: { ...build.highlighting, enabled: true },
                  })
                }
              >
                Enable colors for matching stats
              </button>
            )}
            {build.highlighting?.enabled !== false && (
              <>
                <div className="loot-color-grid progression-grid">
                  {([1, 2, 3, 4] as const).map((n) => {
                    const color =
                      build.highlighting?.colors?.[n] || progressionColors[n];
                    return (
                      <label className="loot-color-card" key={n}>
                        <span className="loot-color-heading">
                          <ColorSample
                            color={color}
                            name={
                              n === 4
                                ? 'Best match'
                                : n + (n === 1 ? ' affix' : ' affixes')
                            }
                          />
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
                      </label>
                    );
                  })}
                </div>
                <details className="color-advanced">
                  <summary>Match levels</summary>
                  <div className="match-level-options">
                    {([1, 2, 3, 4] as const).map((n) => {
                      const selected = build.highlighting?.levels || levels;
                      return (
                        <label key={n}>
                          <input
                            type="checkbox"
                            aria-label={`Use ${n}-affix highlight`}
                            checked={selected.includes(n)}
                            disabled={
                              selected.length === 1 && selected.includes(n)
                            }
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
                      ? 'Custom levels.'
                      : 'Auto fits 25 rules.'}{' '}
                    Minimum matches still apply.
                  </p>
                  <button
                    type="button"
                    className="progression-reset"
                    onClick={() =>
                      onChange({
                        ...build,
                        highlighting: build.stage
                          ? { style: 'classic' }
                          : undefined,
                      })
                    }
                  >
                    Restore progression defaults
                  </button>
                </details>
              </>
            )}
          </fieldset>
          <details className="color-advanced category-colors">
            <summary>Category colors</summary>
            <div className="loot-theme-bar">
              <label>
                Theme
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
            <div className="loot-color-grid">
              {categories.map(({ key, name }) => {
                const color = build.colors?.[key] || defaultColors[key];
                return (
                  <label className="loot-color-card" key={key}>
                    <span className="loot-color-heading">
                      <ColorSample name={name} color={color} />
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
                  </label>
                );
              })}
            </div>
            <p className="fine">
              Applies to other highlights, including preferred Greater Affixes.
            </p>
          </details>
          <p className="fine">Colors never hide items.</p>
        </>
      )}
    </details>
  );
}
