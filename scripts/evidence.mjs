import { createHash } from 'node:crypto';
import {
  mkdirSync,
  readFileSync,
  readdirSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { isAbsolute, join, relative, resolve, sep } from 'node:path';
import { unzipSync } from 'fflate';
import { studyHtml } from './usability.mjs';
import { studyZip, brief, sample } from './rc3-study.mjs';

export function checkedArchive(directory, zip) {
  const bytes = readFileSync(zip);
  const files = new Map();
  for (const entry of readdirSync(directory, {
    recursive: true,
    withFileTypes: true,
  })) {
    if (entry.isDirectory()) continue;
    if (!entry.isFile())
      throw Error('Expected a clean extraction with regular files only');
    const path = join(entry.parentPath, entry.name);
    files.set(relative(directory, path).split(sep).join('/'), path);
  }
  const contents = unzipSync(bytes, {
    filter({ name, originalSize }) {
      const key = name.replaceAll('\\', '/');
      if (key.endsWith('/')) return false;
      const path = files.get(key);
      if (!path || statSync(path).size !== originalSize)
        throw Error('ZIP entry does not match extraction: ' + key);
      files.delete(key);
      return true;
    },
  });
  if (files.size)
    throw Error('File missing from ZIP: ' + files.keys().next().value);
  for (const [name, data] of Object.entries(contents)) {
    if (!readFileSync(join(directory, name.replaceAll('\\', '/'))).equals(data))
      throw Error('ZIP content does not match extraction: ' + name);
  }
  return createHash('sha256').update(bytes).digest('hex');
}

if (import.meta.main) {
  const [dir, zip, out] = process.argv.slice(2);
  if (!out)
    throw Error(
      'Usage: node scripts/evidence.mjs <extracted-folder> <zip> <new-moderator-folder>',
    );
  const location = relative(dir, out);
  if (!isAbsolute(location) && !location.startsWith('..' + sep))
    throw Error('Choose a new moderator folder outside the extracted package');
  const sha256 = checkedArchive(dir, zip);
  const release = JSON.parse(
    readFileSync(join(dir, 'release.json'), 'utf8').replace(/^\uFEFF/, ''),
  );
  const study = studyHtml(release, sha256);
  const pilot = readFileSync(join(dir, 'Game pilot.html'), 'utf8');
  const heading = '<h1>Diablo IV filter check</h1>';
  const report = "byId('report').value = [...lines,";
  if (
    pilot.split(heading).length !== 2 ||
    pilot.split(report).length !== 2 ||
    !pilot.includes(
      heading +
        '<p>Loot Forge ' +
        release.version +
        ' · ' +
        release.source +
        ' · Catalog ',
    )
  )
    throw Error('Unsupported pilot or mismatched package');
  const identity = 'ZIP SHA-256 ' + sha256;
  const bound = pilot
    .replace(/<p id="practice">[^<]*<\/p>/, '')
    .replace(
      heading,
      heading + '<p style="overflow-wrap:anywhere">' + identity + '</p>',
    )
    .replace(report, report + ' ' + JSON.stringify(identity) + ',');
  mkdirSync(resolve(out));
  writeFileSync(join(out, 'Game pilot.html'), bound, { flag: 'wx' });
  writeFileSync(join(out, 'Usability study.html'), study, { flag: 'wx' });
  if (sha256 === studyZip) {
    writeFileSync(join(out, 'Player brief.txt'), brief, { flag: 'wx' });
    writeFileSync(join(out, 'Example after scoring.txt'), sample, {
      flag: 'wx',
    });
  }
  console.log(identity);
}
