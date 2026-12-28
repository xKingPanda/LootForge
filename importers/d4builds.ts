import { type Adapter } from './shared';
export const d4builds: Adapter = {
  parse(html, url) {
    if (typeof html !== 'string')
      throw Error('Choose the saved D4Builds planner HTML.');
    const doc = new DOMParser().parseFromString(html, 'text/html');
    const className = doc
      .querySelector('.stat__dropdown')
      ?.className.split(/\s+/)
      .find((x) =>
        [
          'barbarian',
          'druid',
          'necromancer',
          'rogue',
          'sorcerer',
          'spiritborn',
          'paladin',
          'warlock',
        ].includes(x),
      );
    const groups = [...doc.querySelectorAll('.builder__stats__group')];
    if (!groups.length)
      throw Error(
        'D4Builds requires its loaded planner. Import a saved rendered HTML page; a blank page is not a successful import.',
      );
    const items = [...doc.querySelectorAll('.builder__gear__name')];
    const slotKey = (name: string) =>
      name
        .toLowerCase()
        .replace(/[^a-z0-9]/g, '')
        .replace(/^(2h|twohanded)weapon$/, 'weapon');
    const gear = new Map<string, Element>();
    for (const item of items) {
      const slot = item.parentElement
        ?.querySelector('.builder__gear__slot')
        ?.textContent?.trim();
      if (!slot) continue;
      const key = slotKey(slot);
      if (gear.has(key))
        throw Error(
          'D4Builds contains multiple equipment setups for the same slot. Save one selected variant.',
        );
      gear.set(key, item);
    }
    const talismans = doc.querySelectorAll(
      '.builder__charm.active, .builder__seal.active',
    );
    return {
      name:
        (doc.querySelector('.builder__header__name') as HTMLInputElement)
          ?.value || doc.title,
      className,
      variant:
        doc
          .querySelector('input[id^="renameVariant"]')
          ?.getAttribute('value') ||
        'Variant ' + (new URL(url).searchParams.get('var') || '0'),
      rows: groups.flatMap((g) => {
        const slot =
          g.querySelector('.builder__stats__slot')?.textContent?.trim() ||
          'Unknown slot';
        const item =
          gear.get(slotKey(slot)) ||
          (groups.length === 1 && items.length === 1 ? items[0] : undefined);
        const stats = [...g.querySelectorAll('.builder__stat')].filter((s) =>
          s.querySelector('.stat__dropdown.filled'),
        );
        if (!item && !stats.length) return [];
        if (!item && items.length > 1 && !gear.size)
          throw Error(
            'D4Builds gear has no slot labels. Save the fully loaded planner before importing.',
          );
        return [
          {
            slot,
            unique: /--(unique|mythic)/.test(item?.className || '')
              ? item?.textContent?.trim()
              : undefined,
            itemName: item?.textContent?.trim(),
            mythic: /--mythic/.test(item?.className || ''),
            notes:
              item && !/--(unique|mythic)/.test(item.className)
                ? ['Aspect: ' + item.textContent?.trim()]
                : [],
            stats: stats.map((s) => ({
              name:
                s
                  .querySelector('.dropdown__button span')
                  ?.textContent?.trim() || 'Unknown affix',
              greater: !!s.querySelector('.greater__affix__button--filled'),
              kind: /transi?fig/i.test(
                [...s.querySelectorAll('img')]
                  .map((img) => img.getAttribute('alt') || '')
                  .join(' '),
              )
                ? 'Transfiguration'
                : /temper/i.test(
                      [...s.querySelectorAll('img')]
                        .map((img) => img.className)
                        .join(' '),
                    )
                  ? 'Tempering'
                  : /implicit/i.test(
                        [...s.querySelectorAll('img')]
                          .map((img) => img.className)
                          .join(' '),
                      )
                    ? 'Inherent stat'
                    : /masterwork/i.test(
                          [...s.querySelectorAll('img')]
                            .map((img) => img.className)
                            .join(' '),
                        )
                      ? 'Masterworking'
                      : undefined,
            })),
          },
        ];
      }),
      warnings: [
        'Review variant selection against the saved D4Builds page.',
        ...(talismans.length
          ? [
              'This saved D4Builds page contains talismans whose full stats are not present in the gear table. Review and configure Charms and Seal manually: ' +
                [...talismans]
                  .map(
                    (t) =>
                      t.querySelector('img')?.getAttribute('alt') ||
                      'Unnamed talisman',
                  )
                  .join(', '),
            ]
          : []),
      ],
    };
  },
};
