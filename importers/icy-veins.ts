import { type Adapter, findUnique } from './shared';
import { itemTypes, norm } from '../data/index';
export const icyVeins: Adapter = {
  parse(html, url, requested) {
    if (typeof html !== 'string')
      throw Error('Choose the saved Icy Veins guide HTML.');
    const doc = new DOMParser().parseFromString(html, 'text/html');
    // Require an explicitly labelled gear table; never collect arbitrary article stats.
    const tables = [...doc.querySelectorAll('table')].filter((table) => {
      const headings = [
        ...(table.querySelector('tr')?.querySelectorAll('th, td') || []),
      ].map((h) => h.textContent?.trim() || '');
      return (
        headings.some((h) => /^(?:gear )?slot$/i.test(h)) &&
        headings.some((h) => /stat priority|affix/i.test(h))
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
    const index = requested === undefined ? 0 : Number(requested);
    const table = tables[index];
    if (!table) throw Error('The requested gear table is unavailable.');
    const headings = [
      ...(table.querySelector('tr')?.querySelectorAll('th, td') || []),
    ].map((h) => h.textContent?.trim() || '');
    const slotIndex = headings.findIndex((h) => /^(?:gear )?slot$/i.test(h));
    const statsIndex = headings.findIndex((h) =>
      /stat priority|affix/i.test(h),
    );
    const itemIndex = headings.findIndex((h) =>
      /item|equipment|aspect/i.test(h),
    );
    const className =
      /(?:barbarian|druid|necromancer|rogue|sorcerer|spiritborn|paladin|warlock)/i.exec(
        url + ' ' + doc.title,
      )?.[0];
    let ring = 0;
    const rows = [...table.querySelectorAll('tr')]
      .slice(1)
      .filter((row) => row.querySelector('td'))
      .map((row) => {
        const cells = [...row.querySelectorAll('td')];
        const sourceSlot =
          cells[slotIndex]?.textContent?.trim() || 'Unknown slot';
        const cleanSlot = sourceSlot.replace(
          /^(?:mythic\s+unique|unique|legendary)\s+/i,
          '',
        );
        const matched =
          /^(two[- ]handed\s+(?:mace|axe|sword|scythe)|helm(?:et)?|chest(?:\s+armor)?|gloves|pants|boots|amulet|ring(?:\s+[12])?|off[- ]hand|weapon)(?=\s|[–—-]|$)/i.exec(
            cleanSlot,
          )?.[0];
        const type = itemTypes.find(
          (t) => norm(t.name) === norm(matched || ''),
        );
        let slot = matched || sourceSlot;
        if (/^ring/i.test(slot)) {
          ring++;
          if (ring > 2)
            throw Error(
              'This gear table lists more than two rings. Import a planner variant with one complete equipment setup; alternative items were not merged.',
            );
          slot = /[12]$/.test(slot) ? 'Ring ' + slot.at(-1) : 'Ring ' + ring;
        } else if (/^two[- ]handed/i.test(slot)) slot = 'Weapon';
        else if (/^helm/i.test(slot)) slot = 'Helm';
        else if (/^chest/i.test(slot)) slot = 'Chest Armor';
        else if (type) slot = type.name;
        const decoratedItem = matched
          ? cleanSlot
              .slice(matched.length)
              .replace(/^[\s–—-]+/, '')
              .replace(/^(?:mythic\s+unique|unique)\s*/i, '')
              .trim()
          : '';
        const itemName =
          cells[itemIndex]?.textContent?.trim() ||
          (decoratedItem && !/^legendary aspect$/i.test(decoratedItem)
            ? decoratedItem
            : undefined);
        const cell = cells[statsIndex];
        const entries = cell ? [...cell.querySelectorAll('li')] : [];
        const texts = entries.length
          ? entries.map((e) => e.textContent || '')
          : (cell?.innerHTML || '').split(/<br\s*\/?>/i).map((t) => {
              const n = doc.createElement('div');
              n.innerHTML = t;
              return n.textContent || '';
            });
        return {
          slot,
          type: type?.category === 'Weapons' ? type.id : undefined,
          itemName,
          notes: headings.flatMap((heading, i) =>
            i !== statsIndex &&
            /tempering|masterworking|transfiguration|inherent/i.test(heading) &&
            cells[i]?.textContent?.trim()
              ? [heading + ': ' + cells[i].textContent!.trim()]
              : [],
          ),
          mythic: /mythic unique/i.test(sourceSlot),
          unique:
            itemName && findUnique(itemName, /charm|seal/i.test(slot))
              ? itemName
              : undefined,
          stats: texts
            .map((t) => ({
              name: t
                .replace(/^\s*\d+[.)]\s*/, '')
                .replace(
                  /^(?:Inherent|Tempering|Masterworking|Transfiguration):\s*/i,
                  '',
                )
                .replace(/\s*\(?Greater Affix\)?\s*$/i, '')
                .trim(),
              greater: /\bGreater Affix\b/i.test(t),
              kind: /^(?:Inherent|Tempering|Masterworking|Transfiguration):/i
                .exec(t.trim())?.[0]
                .replace(/:$/, ''),
            }))
            .filter((a) => a.name),
        };
      });
    return {
      name: doc.title,
      className,
      rows,
      activeVariantId: String(index),
      variant: labels[index],
      variants: tables.map((_, i) => ({ id: String(i), name: labels[i] })),
      warnings:
        tables.length > 1
          ? [
              'Multiple gear tables found. Select the table for your intended variant.',
            ]
          : [],
    };
  },
};
