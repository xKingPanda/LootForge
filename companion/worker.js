import { guideSlug } from '../importers/guide-link';
const pending = new Map();
chrome.runtime.onConnect.addListener((port) => {
  const sender = port.sender;
  if (
    port.name !== 'import' ||
    sender.frameId !== 0 ||
    sender.url !== 'http://127.0.0.1:41739/' ||
    !sender.tab?.id
  ) {
    port.disconnect();
    return;
  }
  let tabId,
    started = false,
    done = false;
  const stop = () => {
    done = true;
    clearTimeout(timer);
    pending.delete(tabId);
  };
  const finish = (data) => {
    if (done) return;
    stop();
    port.postMessage(data);
  };
  const timer = setTimeout(
    () =>
      finish({
        error:
          'No guide received. Check the Mobalytics tab or open a saved HTML page.',
      }),
    90000,
  );
  port.onDisconnect.addListener(stop);
  port.onMessage.addListener(async ({ url, ping }) => {
    if (ping || started || done) return;
    started = true;
    const slug = guideSlug(url);
    if (!slug) {
      finish({ error: 'Use a public Diablo IV guide link.' });
      return;
    }
    try {
      const tab = await chrome.tabs.create({
        url: 'about:blank',
        active: true,
        windowId: sender.tab.windowId,
      });
      if (done) return;
      tabId = tab.id;
      pending.set(tabId, { slug, url, finish, editor: sender.tab.id });
      await chrome.tabs.update(tabId, { url });
    } catch {
      finish({ error: 'Could not open the Mobalytics guide.' });
    }
  });
});
chrome.tabs.onRemoved.addListener((id) =>
  pending.get(id)?.finish({ error: 'Guide tab closed before import.' }),
);
chrome.runtime.onMessage.addListener((msg, sender, send) => {
  if (sender.frameId !== 0 || !sender.tab?.id) return;
  const request = pending.get(sender.tab.id);
  if (!request) return;
  const { slug, url, finish, editor } = request;
  if (guideSlug(sender.url) !== slug) {
    finish({ error: 'Mobalytics opened a different guide.' });
    return;
  }
  if (msg.ready) {
    request.document = sender.documentId;
    send({ url });
    return;
  }
  if (!request.document || sender.documentId !== request.document) return;
  if (
    msg.error ||
    msg.payload?.guideSlug !== slug ||
    JSON.stringify(msg.payload).length > 1000000
  ) {
    finish({
      error:
        'Could not confirm the requested guide and equipment. Check the page or open saved HTML.',
    });
    return;
  }
  finish({ payload: msg.payload });
  if (sender.tab.active)
    chrome.tabs.update(editor, { active: true }).catch(() => {});
});
