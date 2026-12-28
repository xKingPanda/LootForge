import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import {
  mkdtempSync,
  readFileSync,
  rmdirSync,
  unlinkSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { icon } from './icon.mjs';

if (!process.argv[2] || process.platform !== 'win32')
  throw Error(
    'Run node scripts/launcher/build.mjs <package folder> on Windows.',
  );
const folder = resolve(process.argv[2]);
const { source, version } = JSON.parse(
  readFileSync(join(folder, 'release.json')),
);
if (
  !/^[a-f0-9]{12}$/.test(source) ||
  !/^\d+\.\d+\.\d+[-.a-z0-9]*$/i.test(version)
)
  throw Error('Invalid portable release metadata.');
const csc = join(
  process.env.SystemRoot,
  'Microsoft.NET',
  'Framework64',
  'v4.0.30319',
  'csc.exe',
);
const work = mkdtempSync(join(tmpdir(), 'loot-forge-launcher-'));
const files = ['node.exe', 'server.mjs', 'app.js', 'app.css', 'index.html'];
const hashes = files.map((file) => {
  const hash = createHash('sha256')
    .update(readFileSync(join(folder, 'runtime', file)))
    .digest('hex');
  return '  { "' + file + '", "' + hash + '" }';
});
writeFileSync(
  join(work, 'Release.cs'),
  `using System.Reflection;
[assembly: AssemblyTitle("Loot Forge")]
[assembly: AssemblyProduct("Loot Forge")]
[assembly: AssemblyFileVersion("${version.split('-')[0]}.0")]
[assembly: AssemblyInformationalVersion("${version}")]
static class Release {
  public const string Source = "${source}";
  public const string Version = "${version}";
  public static readonly string[,] Files = {
${hashes.join(',\n')}
  };
}`,
);
writeFileSync(join(work, 'Forge.ico'), icon());
try {
  execFileSync(
    csc,
    [
      '/nologo',
      '/target:winexe',
      '/platform:x64',
      '/optimize+',
      '/warnaserror+',
      '/r:System.Drawing.dll',
      '/r:System.Windows.Forms.dll',
      '/r:System.Web.Extensions.dll',
      '/win32icon:Forge.ico',
      '/out:' + join(folder, 'Loot Forge.exe'),
      'Release.cs',
      join(import.meta.dirname, 'Launcher.cs'),
    ],
    { cwd: work, stdio: 'inherit', windowsHide: true },
  );
} finally {
  unlinkSync(join(work, 'Release.cs'));
  unlinkSync(join(work, 'Forge.ico'));
  rmdirSync(work);
}
