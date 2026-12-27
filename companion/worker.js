import { browserBuildKey, guideTimeout } from '../importers/guide-link';
const pending = new Map();
function showGuide(tabId) {
  chrome.tabs
    .update(tabId, { active: true })
    .then((tab) =>
      chrome.windows.update(tab.windowId, { state: 'normal', focused: true }),
    )
    .catch(() => {});
}
chrome.runtime.onConnect.addListener((port) => {
  const sender = port.sender;
  if (
    port.name !== 'import' ||
    sender.frameId !== 0 ||
    !(
      sender.url === 'http://127.0.0.1:41739/' ||
      /^http:\/\/127\.0\.0\.1:41739\/transfer#[a-f0-9-]{36}$/.test(sender.url)
    ) ||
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
  let delivered;
  const finish = (data) => {
    if (sender.url.includes('/transfer#')) delivered = pending.get(tabId);
    if (done) return;
    stop();
    port.postMessage(data);
  };
  const expire = (delay) =>
    setTimeout(
      () =>
        finish({
          error:
            'The guide timed out. Finish verification in Brave, then try the link again.',
        }),
      delay,
    );
  let timer = expire(90_000);
  port.onDisconnect.addListener(stop);
  port.onMessage.addListener(
    async ({ url, ping, received, cancelled, show }) => {
      if (show && !done && pending.has(tabId)) {
        showGuide(tabId);
        return;
      }
      if (cancelled && sender.url.includes('/transfer#') && !done) {
        delivered = pending.get(tabId);
        stop();
        received = true;
      }
      if (received && delivered) {
        const { document, slug } = delivered;
        delivered = undefined;
        if (
          document &&
          (await chrome.tabs
            .sendMessage(
              tabId,
              { confirmGuide: slug },
              { documentId: document },
            )
            .catch(() => false))
        )
          await chrome.tabs.remove(tabId).catch(() => {});
        if (
          sender.documentId &&
          (await chrome.tabs
            .sendMessage(
              sender.tab.id,
              { confirmTransfer: sender.url },
              { documentId: sender.documentId },
            )
            .catch(() => false))
        )
          await chrome.tabs.remove(sender.tab.id).catch(() => {});
        return;
      }
      if (ping || started || done) return;
      started = true;
      const slug = browserBuildKey(url);
      if (!slug) {
        finish({ error: 'Use a public Diablo IV guide link.' });
        return;
      }
      clearTimeout(timer);
      timer = expire(guideTimeout(slug));
      try {
        const tab = await chrome.tabs.create({
          url: 'about:blank',
          active: sender.url.includes('/transfer#'),
          windowId: sender.tab.windowId,
        });
        if (done) return;
        tabId = tab.id;
        pending.set(tabId, { slug, url, finish, editor: sender.tab.id });
        await chrome.tabs.update(tabId, { url });
      } catch {
        finish({ error: 'Could not open the guide.' });
      }
    },
  );
});
chrome.tabs.onRemoved.addListener((id) =>
  pending.get(id)?.finish({ error: 'Guide tab closed before import.' }),
);
chrome.runtime.onMessage.addListener((msg, sender, send) => {
  if (sender.frameId !== 0 || !sender.tab?.id) return;
  const request = pending.get(sender.tab.id);
  if (!request) return;
  const { slug, url, finish, editor } = request;
  if (browserBuildKey(sender.url) !== slug) {
    finish({ error: 'Browser opened a different guide.' });
    return;
  }
  if (msg.ready) {
    request.document = sender.documentId;
    send({ url });
    return;
  }
  if (!request.document || sender.documentId !== request.document) return;
  if (msg.verification) {
    if (!request.shown) {
      request.shown = true;
      showGuide(sender.tab.id);
    }
    return;
  }
  if (
    msg.error ||
    msg.payload?.guideSlug !== slug ||
    JSON.stringify(msg.payload).length > 1000000
  ) {
    finish({
      error:
        'No gear was available. Check that the link opens a public build with equipment, then retry.',
    });
    return;
  }
  finish({ payload: msg.payload });
  if (sender.tab.active)
    chrome.tabs.update(editor, { active: true }).catch(() => {});
});
