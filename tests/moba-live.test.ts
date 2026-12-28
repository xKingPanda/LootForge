import { normalize } from '../importers/shared';
import { guideSlug } from '../importers/guide-link';
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { publicGuideState, mobalytics } from '../importers/mobalytics';
import { jsonSlice } from '../importers/shared';

const url = 'https://mobalytics.gg/diablo-4/builds/current';
const privateMarker = 'excluded personal data';
function query(slug = 'current', ids = ['1', '2'], status = 'PUBLISHED') {
  const values = ids.map((id) => ({
    id,
    user: privateMarker,
    genericBuilder: {
      slots: [
        {
          gameSlotSlug: 'helm',
          gameEntity: {
            title: 'Helm ' + id,
            slug: 'helm',
            type: 'uniqueItems',
            entity: { rarity: 'Unique', profile: privateMarker },
            modifiers: {
              gearStats: [
                { id: 'maximum-life', isGreater: true, profile: privateMarker },
              ],
              privateMarker,
            },
          },
        },
      ],
    },
  }));
  const data = {
    slugifiedName: 'old-slug',
    type: 'builds',
    status,
    author: privateMarker,
    tags: {
      data: [
        { groupSlug: 'class', slug: 'spiritborn' },
        { groupSlug: 'season', slug: 'season-16' },
      ],
    },
    data: { name: 'Guide ' + slug, buildVariants: { values } },
    content: [
      {
        data: {
          childrenVariants: ids.map((id) => ({
            id,
            title: 'Choice ' + id,
            childrenIds: ['section-' + id],
            description: privateMarker,
          })),
        },
      },
    ],
  };
  return {
    queryKey: ['ngf-ug-featured-document-page', 'builds', slug, []],
    state: {
      data: [
        { game: { documents: { userGeneratedDocumentBySlug: { data } } } },
      ],
    },
  };
}
function cache(...queries: ReturnType<typeof query>[]) {
  return {
    accountStore: privateMarker,
    diablo4State: { apollo: { graphqlV2: { queries } } },
  };
}
void test('public Mobalytics extraction isolates the linked document and only copies equipment', () => {
  const state = cache(query('unrelated', ['1', '2', '3']), query());
  const html =
    '<a href="/diablo-4/rogue-builds">Season 12</a><script>window.__PRELOADED_STATE__=' +
    JSON.stringify(state) +
    '</script>';
  const clean = publicGuideState(state, url);
  const serialized = JSON.stringify(clean);
  assert.ok(!serialized.includes(privateMarker));
  assert.doesNotMatch(
    serialized,
    /unrelated|queryKey|accountStore|profile|author/,
  );
  const parsed = mobalytics.parse(
    html,
    url + '?ws-build=activeVariantId%2C2%2Ctab%2C1',
  );
  assert.equal(parsed.name, 'Guide current');
  assert.equal(parsed.className, 'spiritborn');
  assert.equal(parsed.season, 'Season 16');
  assert.equal(parsed.variant, 'Choice 2');
  assert.equal(parsed.rows[0].unique, 'Helm 2');
  assert.deepEqual(parsed.rows[0].stats, [
    { name: 'maximum-life', greater: true },
  ]);
  assert.deepEqual(
    mobalytics.parse(JSON.parse(serialized), url + '#section-2-equipment-0'),
    parsed,
  );
  assert.equal(
    mobalytics.parse(clean, url + '?activeVariantId=2', '1').activeVariantId,
    '1',
  );
});
void test('wrong guides, private drafts and ambiguous or stale variant selections stop import', () => {
  const clean = publicGuideState(cache(query()), url);
  assert.throws(() => publicGuideState(cache(query('other')), url));
  assert.throws(() => publicGuideState(cache(query(), query()), url));
  assert.throws(() =>
    publicGuideState(cache(query('current', ['1'], 'DRAFT')), url),
  );
  assert.throws(() =>
    publicGuideState(cache(query('current', ['1', '1'])), url),
  );
  assert.throws(() =>
    publicGuideState(
      cache(query()),
      url.replace('mobalytics.gg', 'mobalytics.gg.example'),
    ),
  );
  assert.throws(() => mobalytics.parse(clean, url + '-different'));
  assert.throws(() => mobalytics.parse({ roots: [clean, clean] }, url));
  for (const suffix of [
    '?activeVariantId=3',
    '?ws-test=activeVariantId,',
    '?activeVariantId=1&ws-test=activeVariantId,2',
    '?activeVariantId=1#section-2-equipment-0',
    '#unknown-equipment-0',
  ]) {
    assert.throws(() => mobalytics.parse(clean, url + suffix), /variant/);
  }
});

function compareGuide(
  html: string,
  slug: string,
  cls: string,
  season: string,
  ids: readonly string[],
) {
  const state: unknown = JSON.parse(
    jsonSlice(html, html.indexOf('{', html.indexOf('__PRELOADED_STATE__'))),
  );
  const guideUrl = 'https://mobalytics.gg/diablo-4/builds/' + slug;
  const clean = publicGuideState(state, guideUrl);
  assert.deepEqual(
    clean.buildVariants.values.map((v) => v.id),
    ids,
  );
  assert.deepEqual(
    clean.childrenVariants.map((v) => v.id),
    ids,
  );
  for (const v of clean.childrenVariants) {
    const link = guideUrl + '#' + v.childrenIds[0] + '-equipment-0';
    const parsed = mobalytics.parse(html, link);
    assert.equal(parsed.className, cls);
    assert.equal(parsed.season, season);
    assert.equal(parsed.activeVariantId, v.id);
    assert.equal(parsed.variant, v.title);
    assert.deepEqual(
      mobalytics.parse(JSON.parse(JSON.stringify(clean)), link),
      parsed,
    );
  }
}

for (const [fixture, slug, cls, ids] of [
  ['mobalytics-single', 'single', 'necromancer', ['2']],
  ['mobalytics', 'variants', 'druid', ['7', '4', '2', '8']],
] as const) {
  void test('saved Mobalytics HTML and public export agree for ' + cls, () => {
    const html = readFileSync(
      'tests/fixtures/planners/' + fixture + '.html',
      'utf8',
    );
    compareGuide(html, slug, cls, 'Season 16', ids);
  });
}

for (const [file, slug, cls, ids] of [
  [
    '../moba-current-payload.json',
    'lazy-shadow-reapers-ancestral-mythic',
    'necromancer',
    ['2'],
  ],
  [
    '../moba-lightning-response.json',
    'druid-screamheart-lightning-god',
    'druid',
    ['7', '4', '2', '8'],
  ],
] as const) {
  if (!existsSync(file)) continue;
  void test(
    'supplemental Mobalytics capture and public export agree for ' + cls,
    () => {
      const html: string = JSON.parse(readFileSync(file, 'utf8')).payload;
      compareGuide(html, slug, cls, 'Season 14', ids);
    },
  );
}

void test('the companion accepts only bounded HTTPS public Diablo IV guide paths', () => {
  assert.equal(
    guideSlug(url + '?activeVariantId=1#section-1-equipment-0'),
    'current',
  );
  for (const link of [
    'invalid',
    url + '/more',
    url.replace('https', 'http'),
    url.replace('mobalytics.gg', 'mobalytics.gg:4430'),
    url.replace('mobalytics.gg', 'guest@mobalytics.gg'),
    url.replace('mobalytics.gg', 'mobalytics.gg.example'),
    url + '?' + 'x'.repeat(2001),
  ])
    assert.equal(guideSlug(link), undefined);
});

void test('only verified Hellfire Torch set contributions become notes', () => {
  const bonus = '1-set-count-to-flesh-of-abaddon';
  for (const [id, greater, recognized] of [
    [bonus, false, true],
    [bonus, true, false],
    [bonus + '-unknown', false, false],
  ] as const) {
    const parsed = mobalytics.parse(
      {
        classLink: '/diablo-4/warlock-builds',
        buildVariants: {
          values: [
            {
              id: '1',
              talismansPriorityList: [
                {
                  type: 'season-12-charm-5',
                  modifiers: [{ type: 'charm', id, isGreater: greater }],
                },
              ],
              genericBuilder: {
                slots: [
                  {
                    gameSlotSlug: 'season-12-charm-5',
                    gameEntity: {
                      title: 'Hellfire Torch',
                      slug: 'hellfire-torch',
                      type: 'charms',
                      entity: { rarity: 'Mythic' },
                      modifiers: { charmStats: [{ id, isGreater: greater }] },
                    },
                  },
                ],
              },
            },
          ],
        },
      },
      url,
    );
    assert.equal(
      parsed.warnings.filter((w) => w.startsWith('Hellfire Torch ·')).length,
      recognized ? 1 : 0,
    );
    const slot = normalize(parsed, url).equipment.find(
      (s) => s.slot === 'Charm 5',
    )!;
    assert.equal(slot.unresolved.length, recognized ? 0 : 1);
    assert.equal(
      slot.notes?.some((n) => n.includes('Flesh of Abaddon')),
      recognized,
    );
    assert.ok(slot.specificIds.length > 0);
  }
});

void test('Mobalytics ignores the empty war plan placeholder, never a broken gear variant', () => {
  const q = query();
  const variants =
    q.state.data[0].game.documents.userGeneratedDocumentBySlug.data.data
      .buildVariants.values;
  const placeholder = { id: 'no-variant-id', genericBuilder: { slots: null } };
  Object.assign(variants, { [variants.length]: placeholder });
  assert.deepEqual(
    publicGuideState(cache(q), url).buildVariants.values.map((v) => v.id),
    ['1', '2'],
  );
  placeholder.id = '3';
  assert.throws(
    () => publicGuideState(cache(q), url),
    /Invalid equipment layout/,
  );
});

void test('legacy Spiritborn entries stay in notes without replacing live gear priorities', () => {
  const source = query('current', ['1']);
  const variant =
    source.state.data[0].game.documents.userGeneratedDocumentBySlug.data.data
      .buildVariants.values[0];
  const row = (gameSlotSlug: string, slug: string, ids: string[]) => ({
    gameSlotSlug,
    gameEntity: {
      type: 'aspects',
      slug,
      title: slug,
      modifiers: { gearStats: ids.map((id) => ({ id })) },
    },
  });
  Object.assign(variant.genericBuilder, {
    slots: [
      row('boots', 'aspect-of-shared-misery', ['maximum-life']),
      row('amulet', 'aspect-of-binding-morass', [
        'attack-speed',
        'cooldown-reduction',
        'ranks-oppressive',
      ]),
    ],
  });
  const b = normalize(mobalytics.parse(cache(source), url), url);
  const [boots, amulet] = ['Boots', 'Amulet'].map((name) =>
    b.equipment.find((s) => s.slot === name)!,
  );
  assert.ok(boots.notes?.includes('Legacy: Aspect of Shared Misery'));
  assert.equal(boots.aspectId, undefined);
  assert.equal(boots.affixes.length, 1);
  assert.ok(amulet.notes?.includes('Legacy: Ranks to Oppressive'));
  assert.ok(amulet.aspectId);
  assert.equal(amulet.affixes.length, 2);
  assert.deepEqual([...boots.unresolved, ...amulet.unresolved], []);
});
