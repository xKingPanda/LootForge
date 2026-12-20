import type { Build } from '../types/index';
export const defaultColors = {
  mythic: '#ff76b7',
  unique: '#65e5cf',
  legendary: '#5abaff',
  greater: '#b5ffcf',
  charm: '#ff79b0',
  seal: '#65b7b0',
};
export type ColorKey = keyof typeof defaultColors;
export function colorFor(b: Build, key: ColorKey): number {
  return (
    (0xff000000 +
      parseInt((b.colors?.[key] || defaultColors[key]).slice(1), 16)) >>>
    0
  );
}

export const colorThemes = {
  contrast: {
    label: 'High contrast',
    colors: {
      mythic: '#e7a6ff',
      unique: '#ffe09a',
      legendary: '#ffab73',
      greater: '#ffffff',
      charm: '#8ce8c9',
      seal: '#a6caff',
    },
  },
  distinct: {
    label: 'Blue & gold',
    colors: {
      mythic: '#cc79a7',
      unique: '#f0e442',
      legendary: '#e69f00',
      greater: '#ffffff',
      charm: '#56b4e9',
      seal: '#009e73',
    },
  },
} satisfies Record<string, { label: string; colors: Record<ColorKey, string> }>;
export function selectedTheme(colors: Build['colors']) {
  if (!colors || !Object.keys(colors).length) return 'game';
  return (
    Object.entries(colorThemes).find(([, theme]) =>
      (Object.keys(defaultColors) as ColorKey[]).every(
        (k) => colors[k]?.toLowerCase() === theme.colors[k].toLowerCase(),
      ),
    )?.[0] || 'custom'
  );
}
