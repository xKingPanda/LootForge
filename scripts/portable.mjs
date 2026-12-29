import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import {
  copyFileSync,
  cpSync,
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  writeFileSync,
} from 'node:fs';
import { createRequire } from 'node:module';
import { join, resolve } from 'node:path';
import { build, transform } from 'esbuild';
import tailwind from '@tailwindcss/postcss';
import { buildInfo } from './build-info.mjs';

const root = resolve(import.meta.dirname, '..');
process.chdir(root);
const out = resolve(process.argv[2] || '../Portable');
const runtime = join(out, 'runtime');
const nodeDir = resolve('../node-v24.22.3-win-x64');
const pinned = {
  'node.exe':
    '86fc4785327db5f5c7558dc6156c543b433c313e813a222e088086222ab4afa6',
  LICENSE: 'ed34dd8e3f0a78dbaf00d0444ce8e285b015b765379c2e17880455f70370f8e9',
};
function matches(file, digest) {
  return (
    existsSync(file) &&
    createHash('sha256').update(readFileSync(file)).digest('hex') === digest
  );
}
for (const [name, digest] of Object.entries(pinned)) {
  const file = join(nodeDir, name);
  if (!matches(file, digest))
    throw Error(
      'Missing or unexpected Windows runtime file: ' +
        file +
        '. See docs/portable.md.',
    );
}

const release = buildInfo(root, 'build', 'Portable');
const common = {
  bundle: true,
  minify: true,
  metafile: true,
  write: false,
  define: {
    __LOOT_BUILD__: JSON.stringify(release),
    'process.env.NODE_ENV': '"production"',
  },
};
const postcss = createRequire(import.meta.resolve('@tailwindcss/postcss'))(
  'postcss',
);
const [client, server, styles] = await Promise.all([
  build({
    ...common,
    platform: 'browser',
    target: 'es2022',
    jsx: 'automatic',
    stdin: {
      loader: 'tsx',
      resolveDir: root,
      contents:
        "import { createRoot } from 'react-dom/client'; import Page from './app/page'; createRoot(document.getElementById('root')).render(<Page />);",
    },
  }),
  build({
    ...common,
    platform: 'node',
    format: 'esm',
    target: 'node24',
    entryPoints: ['scripts/portable-server.mjs'],
  }),
  postcss([tailwind({ optimize: true })]).process(
    readFileSync('app/globals.css', 'utf8'),
    {
      from: resolve('app/globals.css'),
    },
  ),
]);
const css = await transform(
  [
    styles.css,
    ...[
      'app/forge.css',
      'components/forge/season-start.css',
      'components/forge/slot-goals.css',
      'app/season.css',
      'components/forge/pickup-key.css',
      'app/armory.css',
      'components/forge/return-strip.css',
      'components/forge/farm-panel.css',
      'app/generator.css',
      'app/workspace.css',
    ].map((file) => readFileSync(file, 'utf8')),
  ].join('\n'),
  {
    loader: 'css',
    minify: true,
  },
);

const companion = join(out, 'Mobalytics');
mkdirSync(companion, { recursive: true });
copyFileSync('companion/manifest.json', join(companion, 'manifest.json'));
await build({
  entryPoints: [
    'companion/editor.js',
    'companion/guide.js',
    'companion/worker.js',
  ],
  bundle: true,
  platform: 'browser',
  target: 'es2022',
  outdir: companion,
});
const packages = new Set();
for (const bundle of [client, server]) {
  for (const output of Object.values(bundle.metafile.outputs)) {
    for (const filename of Object.keys(output.inputs)) {
      const path = filename.split('node_modules/').at(-1);
      if (filename !== path)
        packages.add(
          filename.slice(0, -path.length) +
            path
              .split('/')
              .slice(0, path.startsWith('@') ? 2 : 1)
              .join('/'),
        );
    }
  }
}
for (const name of ['tailwindcss', 'tw-animate-css'])
  packages.add('node_modules/' + name);
const notices = [...packages]
  .sort((a, b) => a.localeCompare(b))
  .map((folder) => {
    const pkg = JSON.parse(readFileSync(join(folder, 'package.json'), 'utf8'));
    const license = readdirSync(folder).find((file) =>
      /^licen[cs]e(\..*)?$/i.test(file),
    );
    if (!license) throw Error('Missing license for ' + pkg.name);
    return (
      pkg.name +
      ' ' +
      pkg.version +
      '\n' +
      readFileSync(join(folder, license), 'utf8')
    );
  });

mkdirSync(runtime, { recursive: true });
for (const [name, digest] of Object.entries(pinned)) {
  const destination = join(runtime, name);
  if (!matches(destination, digest))
    copyFileSync(join(nodeDir, name), destination);
}
cpSync('public/gear', join(runtime, 'gear'), { recursive: true });
copyFileSync('public/armory.webp', join(runtime, 'armory.webp'));
copyFileSync('public/favicon.svg', join(runtime, 'favicon.svg'));
copyFileSync('data/NOTICE.md', join(runtime, 'NOTICE.md'));
writeFileSync(join(runtime, 'THIRD-PARTY.txt'), notices.join('\n\n'));
writeFileSync(join(runtime, 'server.mjs'), server.outputFiles[0].contents);
writeFileSync(join(runtime, 'app.js'), client.outputFiles[0].contents);
writeFileSync(join(runtime, 'app.css'), css.code);
writeFileSync(
  join(runtime, 'index.html'),
  [
    '<!doctype html><html lang="en" class="dark"><head><meta charset="utf-8">',
    '<meta name="viewport" content="width=device-width, initial-scale=1">',
    '<title>Loot Forge | Diablo IV</title><link rel="icon" href="/favicon.svg">',
    '<link rel="stylesheet" href="/app.css"><script defer src="/app.js"></script>',
    '</head><body class="antialiased"><div id="root"></div></body></html>',
  ].join(''),
);
writeFileSync(
  join(out, 'Start Loot Forge.cmd'),
  [
    '@echo off',
    'title Loot Forge',
    '"%~dp0runtime\\node.exe" "%~dp0runtime\\server.mjs" %*',
    'if errorlevel 1 pause',
    '',
  ].join('\r\n'),
);
writeFileSync(
  join(out, 'Start with browser.cmd'),
  [
    '@echo off',
    'title Loot Forge with browser',
    'echo Opening a dedicated Brave profile with the local Loot Forge companion.',
    'call "%~dp0Start Loot Forge.cmd" --mobalytics %*',
  ].join('\r\n'),
);
writeFileSync(
  join(out, 'Read me.txt'),
  readFileSync('docs/portable.md', 'utf8').split('## Build')[0],
);
const metadata = (path) => JSON.parse(readFileSync(path, 'utf8'));
const { build: gameBuild, revision } = metadata('data/current-season.json');
const git = (...args) => execFileSync('git', args, { encoding: 'utf8' }).trim();
let commit = 'unversioned';
try {
  commit =
    git('rev-parse', 'HEAD') + (git('status', '--porcelain') ? '-dirty' : '');
} catch {
  /* A source archive has no .git directory. */
}
writeFileSync(
  join(out, 'release.json'),
  JSON.stringify(
    {
      ...release,
      version: metadata('package.json').version,
      commit,
      companion: metadata('companion/manifest.json').version,
      catalog: {
        build: gameBuild,
        revision,
        sha256: createHash('sha256')
          .update(
            readFileSync('data/current-season.json', 'utf8').replace(
              /\r\n/g,
              '\n',
            ),
          )
          .digest('hex'),
      },
    },
    null,
    2,
  ) + '\n',
);
execFileSync(process.execPath, ['scripts/game-pilot.mjs', out], {
  stdio: 'inherit',
});
for (const script of ['scripts/usability.mjs', 'scripts/launcher/build.mjs']) {
  execFileSync(process.execPath, [script, out], {
    stdio: 'inherit',
    windowsHide: true,
  });
}
console.log('Portable build', release.source, 'in', out);
