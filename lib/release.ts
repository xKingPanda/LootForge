import pkg from '../package.json';
declare const __LOOT_BUILD__: {
  channel: string;
  source: string;
  builtAt: string;
};
export const release = {
  version: pkg.version,
  ...(typeof __LOOT_BUILD__ === 'undefined'
    ? { channel: 'test', source: 'test', builtAt: '' }
    : __LOOT_BUILD__),
};
