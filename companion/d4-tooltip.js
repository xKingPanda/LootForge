export async function d4Tooltips() {
  const tips = new Map();
  for (const slot of document.querySelectorAll(
    '.builder__seal.active,.builder__charm.active',
  )) {
    const seal = slot.matches('.builder__seal');
    const label = slot.querySelector('img')?.getAttribute('alt');
    const send = (type) =>
      slot.dispatchEvent(new MouseEvent(type, { view: window }));
    send('mouseenter');
    try {
      for (let i = 0; i < 12; i++) {
        await new Promise((resolve) => setTimeout(resolve, 40));
        const tip = seal
          ? document
              .getElementById(slot.getAttribute('aria-describedby'))
              ?.querySelector('.seal__tooltip')
          : [...document.querySelectorAll('.charm__tooltip')].find(
              (t) =>
                t.querySelector('.charm__tooltip__name')?.textContent.trim() ===
                label,
            );
        if (tip) {
          tips.set(slot, tip.cloneNode(true));
          break;
        }
      }
    } finally {
      send('mouseleave');
    }
  }
  return tips;
}
