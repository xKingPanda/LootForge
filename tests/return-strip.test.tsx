import assert from 'node:assert/strict';
import test from 'node:test';
import { parseHTML } from 'linkedom';
import { renderToStaticMarkup } from 'react-dom/server';
import { UpgradeBar } from '../components/forge/gear-update';
import { applyStage } from '../data/index';
import { manualSetup } from '../filter/manual-setup';
import { seasonStart } from '../filter/season-start';
import { planUpgrades } from '../filter/upgrade-plan';
import { importWithVariants } from '../importers/variants';
import shield from './fixtures/requested-builds/maxroll-shield-of-retribution-paladin-guide.json';

const build = applyStage(
  importWithVariants(shield, 'https://maxroll.gg/d4/planner/test').build,
  'starter',
);
const saved = { build, code: manualSetup(build, null).code, skipped: [] };

function status(props: Partial<Parameters<typeof UpgradeBar>[0]>) {
  const markup = renderToStaticMarkup(
    <UpgradeBar
      build={build}
      saved={null}
      matches={false}
      blocked={false}
      disabled={false}
      draft={[]}
      onOpen={() => {}}
      onCompare={() => {}}
      {...props}
    />,
  );
  return parseHTML('<html><body>' + markup + '</body></html>').document.body;
}

void test('pending changes leave the previously copied filter intact', () => {
  const bar = status({
    saved,
    matches: true,
    draft: ['Boots', 'Gloves', 'Helm'],
  });
  assert.match(bar.textContent!, /Matches last copy/);
  assert.match(bar.textContent!, /Resume upgrades/);
  assert.match(bar.querySelector('summary')!.textContent!, /Pending · 3 slots/);
  assert.match(
    bar.querySelector('details')!.textContent!,
    /Boots, Gloves, Helm/,
  );
  assert.doesNotMatch(
    bar.textContent!,
    /Copy again|Changes since copy|Undo upgrades/,
  );
});

void test('the latest batch names the slots and exposes their current choices', () => {
  const recent = ['Helm', 'Boots'];
  const update = planUpgrades(build, recent, [], { Boots: 'pause' });
  if ('reason' in update) assert.fail(update.reason);
  assert.notEqual(saved.code, update.exportPlan.code);
  const bar = status({ build: update.next, saved, recent, onRevert: () => {} });
  assert.match(bar.textContent!, /Changed since copy/);
  assert.match(bar.textContent!, /Copy again/);
  assert.match(bar.textContent!, /Changes since copy/);
  assert.match(bar.textContent!, /Undo upgrades/);
  assert.match(bar.querySelector('summary')!.textContent!, /Helm, Boots/);
  assert.match(bar.querySelector('ul')!.textContent!, /Boots · Done for now/);
  const next = planUpgrades(update.next, ['Boots'], [], { Boots: 'resume' });
  if ('reason' in next) assert.fail(next.reason);
  const resumed = status({ build: next.next, recent: ['Boots'] });
  assert.match(resumed.textContent!, /Boots/);
  assert.doesNotMatch(resumed.textContent!, /Done for now/);
});

void test('manual setup, partial copy and blocked export stay distinct', () => {
  const manual = status({
    manual: { state: 'started', scope: 'Boots only', entered: 1, total: 3 },
  });
  assert.match(manual.textContent!, /Manual setup in progress/);
  assert.match(manual.textContent!, /Boots only/);
  assert.doesNotMatch(manual.textContent!, /copy/);
  const partial = status({
    saved: { ...saved, skipped: ['Boots'] },
    matches: true,
  });
  assert.match(partial.textContent!, /Matches last partial copy/);
  assert.match(partial.textContent!, /Left out · Boots/);
  const blocked = status({ saved, blocked: true, disabled: true });
  assert.match(blocked.textContent!, /Review needed/);
  assert.doesNotMatch(blocked.textContent!, /Copy again/);
  assert.equal(blocked.querySelector('button:not(:disabled)'), null);
});

void test('an up-to-date copy can still need manual edits', () => {
  const bar = status({
    saved,
    matches: true,
    manual: { state: 'replace', scope: 'All rules', remaining: 2 },
  });
  assert.match(bar.textContent!, /Matches last copy/);
  assert.match(bar.textContent!, /Review manual setup/);
  assert.doesNotMatch(bar.textContent!, /Copy again/);
});

void test('a named find shows the item and the requirements that remain', () => {
  const fresh = seasonStart(build);
  assert.ok(fresh?.kind === 'guide');
  const update = planUpgrades(fresh.next, ['Boots'], [], { Boots: 'found' });
  if ('reason' in update) assert.fail(update.reason);
  const bar = status({ build: update.next, recent: ['Boots'] });
  assert.match(
    bar.textContent!,
    /Boots · Penitent Greaves · Unique 1\+ GA or Mythic/,
  );
});
