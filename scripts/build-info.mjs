import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
export function buildInfo(root, command, edition) {
  const hash = createHash('sha256');
  function scan(relative) {
    for (const entry of readdirSync(join(root, relative), {
      withFileTypes: true,
    }).sort((a, b) => a.name.localeCompare(b.name))) {
      if (entry.name.startsWith('.')) continue;
      const path = relative + '/' + entry.name;
      if (entry.isDirectory()) scan(path);
      else {
        hash.update(path);
        hash.update(
          readFileSync(join(root, path), 'utf8').replace(/\r\n/g, '\n'),
        );
      }
    }
  }
  for (const folder of [
    'app',
    'components',
    'companion',
    'data',
    'filter',
    'importers',
    'lib',
    'storage',
    'types',
  ])
    scan(folder);
  for (const file of [
    'scripts/browser-setup.mjs',
    'scripts/portable-server.mjs',
    'scripts/portable.mjs',
  ]) {
    hash.update(readFileSync(join(root, file), 'utf8').replace(/\r\n/g, '\n'));
  }
  hash.update(
    JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')).version,
  );
  return {
    channel: command === 'serve' ? 'Development' : edition,
    source: command === 'serve' ? 'live' : hash.digest('hex').slice(0, 12),
    builtAt: new Date().toISOString(),
  };
}
