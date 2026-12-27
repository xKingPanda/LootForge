import { d4Tooltips } from './d4-tooltip';
import { infinityGear } from '../importers/infinity-gear';
import { publicGuideState } from '../importers/mobalytics-guide';
import {
  browserBuildKey,
  guideSlug,
  guideTimeout,
} from '../importers/guide-link';
import { jsonSlice } from '../importers/json-slice';

function gearSnapshot(icy, tips) {
  const roots = icy
    ? [...document.querySelectorAll('table')].filter(
        (table) =>
          /affix|stat priority|aspect\s*\/\s*unique/i.test(
            table.querySelector('tr')?.textContent || '',
          ) && /slot/i.test(table.querySelector('tr')?.textContent || ''),
      )
    : [
        ...document.querySelectorAll(
          '.builder__stats__group,.builder__gear__info,.builder__charm.active,.builder__seal.active,input[id^="renameVariant"]',
        ),
      ];
  if (
    !roots.length ||
    (!icy &&
      !document.querySelector('.builder__stats__group .stat__dropdown.filled'))
  )
    return '';
  const output = document.implementation.createHTMLDocument(document.title);
  for (const root of roots) {
    const copy = root.cloneNode(true);
    if (tips?.has(root)) copy.append(tips.get(root).cloneNode(true));
    copy
      .querySelectorAll(
        'script,style,iframe,object,svg,form,input,textarea,select',
      )
      .forEach((n) => n.remove());
    for (const node of [copy, ...copy.querySelectorAll('*')]) {
      const ga = node.matches('img[src*="greater_affix"]');
      for (const key of node.getAttributeNames()) {
        if (['class', 'alt', 'aria-label', 'data-item-quality'].includes(key))
          continue;
        if (
          node === copy &&
          node.matches('input') &&
          ['id', 'value'].includes(key)
        )
          continue;
        node.removeAttribute(key);
      }
      if (ga) node.setAttribute('data-ga', '');
    }
    if (root.matches('.builder__gear__info')) {
      const category = root
        .closest('.builder__gear__item')
        ?.querySelector('.builder__gear__icon img')
        ?.getAttribute('src')
        ?.match(/\/Codex\/\d+\/([a-z]+)\.png(?:[?#]|$)/i)?.[1];
      if (category)
        copy
          .querySelector('.builder__gear__name')
          ?.setAttribute('data-codex-category', category);
    }
    output.body.append(copy);
  }
  return output.documentElement.outerHTML;
}
// Respond only from the same guide document opened by this import.
chrome.runtime.onMessage.addListener((message, sender, reply) => {
  if (sender.id === chrome.runtime.id && message.confirmGuide)
    reply(browserBuildKey(location.href) === message.confirmGuide);
});
async function transfer() {
  const request = await chrome.runtime.sendMessage({ ready: true });
  if (!request?.url) return;
  try {
    const key = browserBuildKey(request.url);
    if (!key || browserBuildKey(location.href) !== key) throw Error();
    const deadline = Date.now() + guideTimeout(key) - 3000;
    let promptSince = 0,
      reported = false;
    const pause = async () => {
      await new Promise((resolve) => setTimeout(resolve, 800));
      if (reported || browserBuildKey(location.href) !== key) return;
      const body = document.body?.innerText.slice(0, 1800) || '';
      const interactive =
        /verify (?:you are|you're|that you are) (?:a )?human|confirm (?:that )?you are human|complete the (?:security check|captcha)|press and hold to (?:verify|confirm)|i.m not a robot/i.test(
          body,
        );
      const challenge =
        /just a moment|human verification|security check|verify (?:you are|you're) human/i.test(
          document.title,
        ) || !!document.querySelector('#challenge-form, #challenge-stage');
      const widget = [
        ...document.querySelectorAll(
          'iframe[src*="challenges.cloudflare.com"],iframe[src*="recaptcha/api2/anchor"],iframe[src*="hcaptcha.com"]',
        ),
      ].some((frame) => {
        const rect = frame.getBoundingClientRect();
        return rect.width >= 100 && rect.height >= 40;
      });
      if (
        !((challenge && (interactive || widget)) || (widget && interactive))
      ) {
        promptSince = 0;
        return;
      }
      // Most browser checks resolve automatically. Wait for a persistent prompt.
      promptSince ||= Date.now();
      if (Date.now() - promptSince >= 4000) {
        reported = true;
        await chrome.runtime
          .sendMessage({ verification: true })
          .catch(() => {});
      }
    };
    if (key.startsWith('infinitybuilds.gg/')) {
      let gear;
      while (Date.now() < deadline) {
        if (browserBuildKey(location.href) !== key) return;
        if (
          [...document.scripts].some((s) =>
            s.textContent.includes('self.__next_f.push'),
          )
        ) {
          try {
            gear = infinityGear(document);
            break;
          } catch {
            /* More streamed data may follow. */
          }
        }
        await pause();
      }
      if (!gear) throw Error();
      await chrome.runtime.sendMessage({ payload: { guideSlug: key, gear } });
      return;
    }
    if (!guideSlug(request.url)) {
      let previous = '';
      while (Date.now() < deadline) {
        if (browserBuildKey(location.href) !== key) return;
        let html = gearSnapshot(key.startsWith('icy-veins.com/'));
        if (html && html === previous) {
          if (key.startsWith('d4builds.gg/')) {
            const tips = await d4Tooltips();
            if (
              browserBuildKey(location.href) !== key ||
              gearSnapshot(false) !== html
            )
              throw Error();
            html = gearSnapshot(false, tips);
            const active = document.querySelector('input[id^="renameVariant"]');
            if (active && active.id !== 'renameVariant' + key.split('?var=')[1])
              throw Error();
          }
          await chrome.runtime.sendMessage({
            payload: { guideSlug: key, html },
          });
          return;
        }
        previous = html;
        await pause();
      }
      throw Error();
    }
    const findState = () =>
      [...document.scripts].filter(
        (s) => !s.src && /__PRELOADED_STATE__\s*=/.test(s.textContent),
      );
    let scripts = findState();
    while (!scripts.length && Date.now() < deadline) {
      if (browserBuildKey(location.href) !== key) return;
      await pause();
      scripts = findState();
    }
    if (
      scripts.length !== 1 ||
      guideSlug(location.href) !== guideSlug(request.url)
    )
      throw Error();
    const source = scripts[0].textContent;
    if (source.length > 5000000) throw Error();
    const start = /__PRELOADED_STATE__\s*=\s*(?=\{)/.exec(source);
    if (!start) throw Error();
    const state = JSON.parse(jsonSlice(source, start.index + start[0].length));
    const payload = publicGuideState(state, request.url);
    await chrome.runtime.sendMessage({ payload });
  } catch {
    await chrome.runtime.sendMessage({ error: true });
  }
}
void transfer().catch(() => {});
