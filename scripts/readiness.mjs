import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { checkedArchive } from './evidence.mjs';
import { studyZip, protocol, ringVerified } from './rc3-study.mjs';

const okSafety = 'No unintended hides observed';
const proof =
  /^https:\/\/github\.com\/xKingPanda\/LootForge\/(?:issues|pull)\/[1-9]\d*#issuecomment-[1-9]\d*$/;
export function evaluate({
  release,
  pilot,
  game = '',
  study,
  review,
  archive,
}) {
  const { source, version, commit, catalog } = release;
  if (
    !/^[a-f0-9]{12}$/.test(source) ||
    !/^\d+\.\d+\.\d+(?:-rc\.\d+)?$/.test(version) ||
    !/^\d+\.\d+\.\d+\.\d+$/.test(catalog?.build) ||
    release.channel !== 'Portable'
  )
    throw Error('Invalid package metadata');
  const candidate = 'Loot Forge ' + version + ' · ' + source;
  const title = pilot.match(
    /<h1>Diablo IV filter check<\/h1><p>([^<]+)<\/p>/,
  )?.[1];
  const keys = Array.from(pilot.matchAll(/data-item="([^"]+)"/g), (m) => m[1]);
  if (
    !title?.startsWith(candidate + ' · Catalog ') ||
    !title.includes(' · ' + catalog.build + ' · ') ||
    new Set(keys).size !== 33 ||
    keys.length !== 33 ||
    keys[0] !== 'Game self-import'
  )
    throw Error('Pilot and package do not match');
  const checks = [];
  const check = (label, pass) => checks.push({ label, pass: !!pass });
  const clean = /^[0-9a-f]{40}$/.test(commit);
  check('Clean source commit', clean);
  const [name, patch, ...rows] = game.trim().split(/\r?\n/);
  const hasZip = typeof archive === 'string' && /^[a-f0-9]{64}$/.test(archive);
  const pilotBound =
    hasZip &&
    rows[keys.length] === 'ZIP SHA-256 ' + archive &&
    !rows
      .slice(keys.length + 1)
      .some((line) => line.startsWith('ZIP SHA-256 '));
  check('Game report identifies the tested ZIP', pilotBound);
  const sameGame =
    pilotBound &&
    name === title &&
    /^Game (?:PC[ ,·-]+)?\d+\.\d+\.\d+\.\d+(?:[ ,·-]+(?:PC|Windows))?$/i.test(
      patch,
    ) &&
    patch.match(/\d+\.\d+\.\d+\.\d+/)?.[0] === catalog.build;
  check('Game pilot matches candidate and catalog build', sameGame);
  const passes = (index) => sameGame && rows[index] === keys[index] + ' Pass';
  check('Game reimports its own code', passes(0));
  for (const code of ['0', 'A', 'B', 'C', 'D']) {
    const group = keys
      .map((k, i) => (k.startsWith(code + ' ') ? i : -1))
      .filter((i) => i >= 0);
    check(
      'Pilot ' + code + ' import and observed examples',
      group.length > 1 && group.every(passes),
    );
  }
  check(
    'No failed or conflicting game entries',
    sameGame &&
      rows.length >= keys.length &&
      keys.every((_, i) => passes(i)) &&
      !rows
        .slice(keys.length)
        .some((line) => keys.some((k) => line.startsWith(k + ' '))),
  );
  const fixed = archive === studyZip;
  const studyBound =
    hasZip &&
    study?.sha256 === archive &&
    study.candidate === candidate &&
    (!fixed || study.protocol === protocol);
  check('Player study identifies the tested ZIP', studyBound);
  const players =
    studyBound && Array.isArray(study.records) ? study.records : [];
  const sessions =
    players.length === 5 &&
    new Set(players.map((p) => p.id)).size === 5 &&
    players.every((p) => /^P[1-5]$/.test(p.id) && p.complete === true);
  const independent = players.filter(
    (p) =>
      p.independent === true &&
      (!fixed || p.ring === ringVerified) &&
      p.safety === okSafety &&
      [p.setup, p.firstExport, p.update].every((x) => x === 'Independent'),
  ).length;
  const safe =
    sessions &&
    players.every(
      (p) =>
        p.unsafe === false &&
        p.followUp?.incident === false &&
        ![p.client, p.safety, p.followUp?.safety, p.followUp?.client].includes(
          'Unexpected hide',
        ),
    );
  check('Five distinct observed first sessions', sessions);
  check('At least four independent completions', sessions && independent >= 4);
  check('No unintended hides reported in either session', safe);
  check(
    'Observed independent return after a gear change',
    safe &&
      players.some((p) => {
        const f = p.followUp;
        return (
          ['Independent', 'Helped'].includes(p.firstExport) &&
          f.eligible === true &&
          f.incomplete === false &&
          f.visit === 'Returned on own after gear change' &&
          Number.isInteger(f.elapsedDays) &&
          f.elapsedDays >= 0 &&
          f.repeatExport === 'Observed without help' &&
          f.safety === okSafety &&
          f.independently === true
        );
      }),
  );
  const bound =
    clean &&
    review?.commit === commit &&
    review?.source === source &&
    review?.build === catalog.build &&
    hasZip &&
    archive === review?.sha256;
  check('Tested ZIP matches the reviewed SHA-256', bound);
  for (const [key, label] of Object.entries({
    distribution: 'Anonymous download and Windows launch',
    guide: 'Real guide and supported variant observed in game',
    protection: 'Protected drops including Mythic checked in game',
    season: 'Current patch and catalog reviewed',
    players: 'Real session and follow-up results reviewed',
  })) {
    check(label + ' evidence link', bound && proof.test(review[key]));
  }
  return { candidate, checks, ready: checks.every((x) => x.pass) };
}
export function report({ candidate, checks, ready }) {
  return [
    '## ' + candidate + ' · ' + (ready ? 'Ready for human review' : 'HOLD'),
    '',
    ...checks.map((c) => '- [' + (c.pass ? 'x' : ' ') + '] ' + c.label),
    '',
    'This report checks evidence consistency. Inspect the linked observations before any release. It never publishes a build.',
  ].join('\n');
}
if (import.meta.main) {
  const args = process.argv.slice(2);
  const strict = args.includes('--strict');
  const [dir, folder, zip] = args.filter((a) => a !== '--strict');
  if (!dir)
    throw Error(
      'Usage: node scripts/readiness.mjs <extracted-folder> [evidence-folder] [zip] [--strict]',
    );
  const read = (base, file) =>
    readFileSync(join(base, file), 'utf8').replace(/^\uFEFF/, '');
  const optional = (file) =>
    folder && existsSync(join(folder, file)) ? read(folder, file) : undefined;
  const json = (file) => {
    const raw = optional(file);
    return raw === undefined ? undefined : JSON.parse(raw);
  };
  const result = evaluate({
    release: JSON.parse(read(dir, 'release.json')),
    pilot: read(dir, 'Game pilot.html'),
    study: json('study.json'),
    review: json('review.json'),
    game: optional('game.txt'),
    archive: zip ? checkedArchive(dir, zip) : undefined,
  });
  console.log(report(result));
  if (strict && !result.ready) process.exitCode = 2;
}
