import { publicGuideState } from '../importers/mobalytics-guide';
import { guideSlug } from '../importers/guide-link';
import { jsonSlice } from '../importers/json-slice';
async function transfer() {
  const request = await chrome.runtime.sendMessage({ ready: true });
  if (!request?.url) return;
  try {
    const scripts = [...document.scripts].filter(
      (s) => !s.src && /__PRELOADED_STATE__\s*=/.test(s.textContent),
    );
    if (!scripts.length) return;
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
