import { type Adapter, findUnique } from './shared';
import { itemTypes, norm } from '../data/index';

const headingsFor = (table: Element) =>
  [...(table.querySelector('tr')?.querySelectorAll('th, td') || [])].map(
    (h) => h.textContent?.trim() || '',
  );

// Some guides put item names and affix priorities in separate tables.
// Join by slot (and occurrence for two unnumbered rings), never by row index.
function separateItems(tables: Element[]) {
  const matches = tables.filter((t) => {
    const labels = headingsFor(t);
    return (
      labels.some((h) => /^gear slot$/i.test(h)) &&
      labels.some((h) => /^aspect\s*\/\s*unique$/i.test(h)) &&
      !labels.some((h) => /affix|stat priority/i.test(h))
    );
  });
  const items = new Map<string, Element[]>();
  if (matches.length > 1) throw Error('Choose a single equipment setup.');
  if (!matches.length) return items;
  const labels = headingsFor(matches[0]);
  const slot = labels.findIndex((h) => /^gear slot$/i.test(h));
  const item = labels.findIndex((h) => /^aspect\s*\/\s*unique$/i.test(h));
  for (const row of [...matches[0].querySelectorAll('tr')].slice(1)) {
    const cells = row.querySelectorAll('td');
    const key = norm(
      (cells[slot]?.textContent || '')
        .replace(/\s*\(\d+% bonus\)$/i, '')
        .replace(/^amulets$/i, 'Amulet'),
    );
    if (!key || !cells[item]) continue;
    const entries = items.get(key) || [];
    if (entries.length >= (key === 'ring' ? 2 : 1))
      throw Error('Choose a single equipment setup.');
    items.set(key, [...entries, cells[item]]);
  }
  return items;
}
export const icyVeins: Adapter = {
  parse(html, url, requested) {
    if (typeof html !== 'string')
      throw Error('Choose the saved Icy Veins guide HTML.');
    const doc = new DOMParser().parseFromString(html, 'text/html');
    // Require an explicitly labelled gear table; never collect arbitrary article stats.
    const allTables = [...doc.querySelectorAll('table')];
    const tables = allTables.filter((table) => {
      const headings = headingsFor(table);
      return (
        headings.some((h) =>
          /^(?:gear )?slot(?:\s*[–—-]\s*gear \/ aspect)?$/i.test(h),
        ) && headings.some((h) => /stat priority|affix/i.test(h))
      );
    });
    if (!tables.length)
      throw Error(
        'This Icy Veins page has no supported gear and affix table. Save the fully loaded gear page; article text alone cannot be imported reliably.',
      );
    const labels = tables.map((table, i) =>
      (
        table.querySelector('caption')?.textContent?.trim() ||
        table.getAttribute('aria-label')?.trim() ||
        'Gear table ' + (i + 1)
      ).slice(0, 200),
    );
    if (requested !== undefined && !/^\d+(?::\d+)?$/.test(requested))
      throw Error('The requested gear setup is unavailable.');
    const index = requested === undefined ? 0 : Number(requested.split(':')[0]);
    const table = tables[index];
    if (!table) throw Error('The requested gear table is unavailable.');
    const headings = headingsFor(table);
    if (
      headings.some((h) => /affixes \(ranked by priority\)/i.test(h)) &&
      /Same as (?:Ring|Dual-Wielded Weapon) Slot|starter Legendary Item/i.test(
        table.textContent || '',
      )
    )
      throw Error(
        'This guide mixes gear alternatives. Choose a single planner setup.',
      );
    const linkedItems =
      tables.length === 1 &&
      headings.some((h) => /^targeted gear affix/i.test(h))
        ? separateItems(allTables)
        : undefined;
    const slotIndex = headings.findIndex((h) => /^(?:gear )?slot\b/i.test(h));
    const statsIndex = headings.findIndex((h) =>
      /stat priority|affix/i.test(h),
    );
    const itemIndex = headings.findIndex(
      (h) => /item|equipment|aspect/i.test(h) && !/slot|power/i.test(h),
    );
    const className =
      /(?:barbarian|druid|necromancer|rogue|sorcerer|spiritborn|paladin|warlock)/i.exec(
        url + ' ' + doc.title,
      )?.[0];
    let ring = 0,
      charm = 0;
    const parsed = [...table.querySelectorAll('tr')]
      .slice(1)
      .filter((row) => row.querySelector('td'))
      .flatMap((row) => {
        const cells = [...row.querySelectorAll('td')];
        const slotCell = cells[slotIndex];
        const copy = slotCell?.cloneNode(true) as Element | undefined;
        copy?.querySelectorAll('br').forEach((br) => br.replaceWith(' '));
        const sourceSlot = copy?.textContent?.trim() || 'Unknown slot';
        if (/^1-2x Ring/i.test(sourceSlot))
          throw Error('Choose a setup with two distinct rings.');
        const cleanSlot = sourceSlot
          .replace(/^(?:mythic\s+unique|unique|legendary)\s+/i, '')
          .replace(/^Amulets$/i, 'Amulet')
          .replace(
            /^(?:2-Handed Weapon|Weapon 2H|2H Weapon)\b.*/i,
            'Two-handed weapon',
          )
          .replace(/^2-Handed /i, 'Two-Handed ')
          .replace(
            /^2H (Bludgeoning|Slashing) Weapon$/i,
            'Two-Handed $1 Weapon',
          )
          .replace(/^1-Handed (?:Weapon|Axe)\b.*/i, 'Weapon')
          .replace(/^2 x Ring\b.*/i, 'Rings')
          .replace(/^Charm\s*[–—-].*/i, () => 'Charm ' + ++charm);
        const matched =
          /^(two[- ]handed\s+(?:mace|axe|sword|scythe)|helm(?:et)?|chest(?:\s+armor)?|gloves|pants|boots|amulet|totem|shield|focus|1-h weapon|rings?(?:\s+[12])?|off[- ]hand|weapon)(?=\s|[–—-]|$)/i.exec(
            cleanSlot,
          )?.[0];
        const typeName = /^1-Handed Axe\b/i.test(sourceSlot)
          ? 'Axe'
          : matched || cleanSlot;
        const type = itemTypes.find((t) => norm(t.name) === norm(typeName));
        let slot = matched || cleanSlot;
        const linked =
          linkedItems?.get(norm(cleanSlot))?.shift() ||
          (/^Ring [12]$/i.test(cleanSlot)
            ? linkedItems?.get('ring')?.[Number(cleanSlot.at(-1)) - 1]
            : undefined);
        if (linkedItems?.size && !linked)
          throw Error('No matching gear for ' + cleanSlot + '.');
        const itemCell = cells[itemIndex] || linked || slotCell;
        const unique = itemCell
          ?.querySelector(
            '[data-item-quality="unique"],[data-item-quality="mythic"]',
          )
          ?.textContent?.trim();
        const aspectNames = [
          ...(itemCell?.querySelectorAll('.d4-codex-text') || []),
        ]
          .map((e) => e.textContent?.trim() || '')
          .filter(Boolean);
        const plain = itemCell?.textContent?.trim() || '';
        if (
          itemCell !== slotCell &&
          !aspectNames.length &&
          /\baspect\b/i.test(plain)
        )
          aspectNames.push(plain);
        const crafted = /Kullean Transfiguration/i.test(sourceSlot);
        const aspects = crafted ? aspectNames.slice(0, -1) : aspectNames;
        const pair =
          /^rings$/i.test(slot) ||
          (/^ring$/i.test(slot) &&
            aspects.length === 2 &&
            !/\bor\b/i.test(sourceSlot) &&
            (/^slot\s*[–—-]\s*gear \/ aspect$/i.test(headings[slotIndex]) ||
              /^Ring\s*[–—-]\s*Legendary/i.test(sourceSlot)));
        if (pair && (ring || aspects.length !== 2 || unique))
          throw Error('Choose a guide with two distinct rings.');
        if (/^ring/i.test(slot)) {
          ring++;
          if (ring > 2)
            throw Error('Guide lists more than two rings. Choose one setup.');
          slot = /[12]$/.test(slot) ? 'Ring ' + slot.at(-1) : 'Ring ' + ring;
        } else if (/^(?:totem|shield|focus)$/i.test(slot)) slot = 'Off-hand';
        else if (matched && /^(?:1-h weapon|two[- ]handed)/i.test(matched))
          slot = 'Weapon';
        else if (/^helm/i.test(slot)) slot = 'Helm';
        else if (/^chest/i.test(slot)) slot = 'Chest Armor';
        else if (type && type.category !== 'Weapons') slot = type.name;
        const decoratedItem = matched
          ? cleanSlot
              .slice(matched.length)
              .replace(/^[\s–—-]+/, '')
              .replace(/^(?:mythic\s+unique|unique)\s*/i, '')
              .trim()
          : '';
        const itemName =
          unique ||
          (itemCell !== slotCell ? itemCell?.textContent?.trim() : undefined) ||
          (decoratedItem && !/^legendary aspect$/i.test(decoratedItem)
            ? decoratedItem
            : undefined);
        const cell = cells[statsIndex];
        cell
          ?.querySelectorAll('img[src*="greater_affix"],img[data-ga]')
          .forEach((icon) => icon.replaceWith(' [GA] '));
        const entries = cell ? [...cell.querySelectorAll('li')] : [];
        const texts = entries.length
          ? entries.map((e) => e.textContent || '')
          : (cell?.innerHTML || '').split(/<br\s*\/?>/i).map((t) => {
              const n = doc.createElement('div');
              n.innerHTML = t;
              return n.textContent || '';
            });
        const gear = {
          slot,
          type:
            type?.category === 'Weapons' || type?.name === 'Shield'
              ? type.id
              : undefined,
          itemName,
          notes: headings.flatMap((heading, i) =>
            i !== statsIndex &&
            /temper|masterworking|transfiguration|inherent/i.test(heading) &&
            cells[i]?.textContent?.trim()
              ? [heading + ': ' + cells[i].textContent!.trim()]
              : [],
          ),
          mythic: /mythic unique/i.test(sourceSlot),
          unique:
            unique ||
            (itemName && findUnique(itemName, /charm|seal/i.test(slot))
              ? itemName
              : undefined),
          stats: texts
            .map((t) => ({
              name: t
                .replace('[GA]', '')
                .trim()
                .replace(/^\s*\d+[.)]\s*/, '')
                .replace(/^\[Guaranteed(?: Modifier)?\]\s*/i, '')
                .replace(/^\+\s*(?=Ranks to)/i, '')
                .replace(
                  /^(Fury|Essence|Mana|Spirit|Vigor|Energy) per second$/i,
                  '$1 Regeneration',
                )
                .replace(/^Vulnerability Damage/i, 'Vulnerable Damage')
                .replace(/^Critical Damage/i, 'Critical Strike Damage')
                .replace(
                  /^Resistance\s*[–—-]\s*(Lightning|Fire|Cold|Poison|Shadow)$/i,
                  '$1 Resistance',
                )
                .replace(/^Move Speed$/i, 'Movement Speed')
                .replace(/^Damage\s*%$/i, 'All Damage')
                .replace(/^Maximum Resources$/i, 'Maximum Resource')
                .replace(
                  /^(?:Inherent|Tempering|Masterworking|Transfiguration):\s*/i,
                  '',
                )
                .replace(/\s*\(?Greater Affix\)?\s*$/i, '')
                .trim(),
              greater: t.includes('[GA]') || /\bGreater Affix\b/i.test(t),
              kind: /^[TH]\.\s/.test(t.trim())
                ? t.trim().startsWith('T')
                  ? 'Transfiguration'
                  : 'Horadric bonus'
                : /weapon|off-hand/i.test(slot) &&
                    /^(?:\d+[.)]\s*)?(?:\[Guaranteed(?: Modifier)?\]\s*)?Weapon Damage$/i.test(
                      t.replace('[GA]', '').trim(),
                    )
                  ? 'Inherent'
                  : /^(?:Inherent|Tempering|Masterworking|Transfiguration):/i
                      .exec(t.trim())?.[0]
                      .replace(/:$/, ''),
            }))
            .filter((a) => a.name),
        };
        if (crafted && aspectNames.length)
          gear.notes.push('Transfiguration: ' + aspectNames.at(-1));
        if (unique || !aspects.length) return [gear];
        if (!pair && aspects.length > 1)
          throw Error('Choose a setup with one aspect per slot.');
        if (pair) ring++;
        return aspects.map((aspect, i) => ({
          ...gear,
          slot: i ? 'Ring 2' : slot,
          itemName: aspect,
          notes: [...gear.notes, 'Aspect: ' + aspect],
        }));
      });
    // One row per alternative for a single slot can be exposed as explicit choices.
    // Multiple independently varying slots cannot safely be combined into builds.
    const duplicateSlots = [
      ...new Set(
        parsed
          .filter((r, i) => parsed.findIndex((o) => o.slot === r.slot) !== i)
          .map((r) => r.slot),
      ),
    ];
    const options =
      tables.length === 1 &&
      duplicateSlots.length === 1 &&
      /^(Pants|Two-handed weapon)$/.test(duplicateSlots[0])
        ? parsed.filter((r) => r.slot === duplicateSlots[0])
        : [];
    const alternatives =
      options.length > 1 &&
      options.every((r) => r.itemName) &&
      new Set(options.map((r) => r.itemName)).size === options.length;
    const selected = Number(requested?.split(':')[1] ?? 0);
    if (
      (alternatives && !options[selected]) ||
      (!alternatives && requested?.includes(':'))
    )
      throw Error('The requested gear setup is unavailable.');
    const rows = alternatives
      ? parsed.filter((r) => !options.includes(r) || r === options[selected])
      : parsed;
    const candidatePool = rows.some(
      (r) => r.stats.filter((a) => !a.kind).length > 4,
    );
    return {
      candidatePool,
      season: /Season \d+/i.exec(doc.title)?.[0],
      name: doc.title.replace(
        / Build(?: Guide)? for Diablo 4.*Icy Veins$/i,
        '',
      ),
      className,
      rows,
      activeVariantId: alternatives ? '0:' + selected : String(index),
      variant: alternatives ? options[selected].itemName : labels[index],
      variants: alternatives
        ? options.map((r, i) => ({ id: '0:' + i, name: r.itemName! }))
        : tables.map((_, i) => ({ id: String(i), name: labels[i] })),
      warnings:
        tables.length > 1
          ? [
              'Multiple gear tables found. Select the table for your intended variant.',
            ]
          : [],
    };
  },
};
