if (
  location.origin === 'http://127.0.0.1:41739' &&
  location.pathname === '/' &&
  window === top
) {
  let current;
  document.addEventListener('loot-guide-probe', () =>
    document.dispatchEvent(new Event('loot-guide-ready')),
  );
  document.addEventListener('loot-guide-request', (e) => {
    if (!e.detail?.id) return;
    const { id, url } = e.detail;
    const report = (error) =>
      document.dispatchEvent(
        new CustomEvent('loot-guide-result', { detail: { id, error } }),
      );
    if (!navigator.userActivation.isActive)
      return report('Click Import again to open the guide in Brave.');
    if (current) return report('Finish the current guide import first.');
    let port;
    try {
      port = chrome.runtime.connect({ name: 'import' });
    } catch {
      return report('Reload the editor to reconnect the browser helper.');
    }
    current = port;
    const tick = setInterval(() => port.postMessage({ ping: true }), 20000);
    const stop = () => {
      if (current !== port) return;
      current = null;
      clearInterval(tick);
      port.disconnect();
      document.removeEventListener('loot-guide-cancel', stop);
    };
    document.addEventListener('loot-guide-cancel', stop);
    const finish = (data) => {
      if (current !== port) return;
      stop();
      document.dispatchEvent(
        new CustomEvent('loot-guide-result', { detail: { ...data, id } }),
      );
    };
    port.onDisconnect.addListener(() =>
      finish({
        error: 'Browser connection closed. Reload Loot Forge and retry.',
      }),
    );
    port.onMessage.addListener(finish);
    port.postMessage({ url });
  });
}

if (
  location.origin === 'http://127.0.0.1:41739' &&
  location.pathname === '/transfer' &&
  window === top
) {
  window.addEventListener(
    'DOMContentLoaded',
    async () => {
      const id = location.hash.slice(1);
      const post = (path, body) =>
        fetch('/api/' + path, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ ...body, id }),
        });
      let claimed = false;
      let tick, check;
      const stop = () => {
        clearInterval(tick);
        clearInterval(check);
      };
      try {
        const claim = await post('claim', {});
        if (!claim.ok) throw Error();
        claimed = true;
        const { url } = await claim.json();
        const port = chrome.runtime.connect({ name: 'import' });
        let finished = false;
        tick = setInterval(() => port.postMessage({ ping: true }), 20000);
        check = setInterval(async () => {
          const status = await post('claim', { check: true }).catch(() => null);
          const state = status?.ok
            ? await status.json().catch(() => null)
            : null;
          if (finished) return;
          if (state?.show) port.postMessage({ show: true });
          if (!state) {
            finished = true;
            stop();
            port.postMessage({ cancelled: true });
          }
        }, 2500);
        port.onDisconnect.addListener(() => {
          stop();
          if (!finished) {
            finished = true;
            void post('receive', { helperUnavailable: true }).catch(() => {});
          }
        });
        chrome.runtime.onMessage.addListener((message, sender, reply) => {
          if (sender.id === chrome.runtime.id && message.confirmTransfer)
            reply(message.confirmTransfer === location.href);
        });
        port.onMessage.addListener(async (data) => {
          if (finished) return;
          finished = true;
          stop();
          const result = await post('receive', data).catch(() => null);
          document.body.textContent = result?.ok
            ? 'Gear sent. Return to your original Loot Forge tab to review your build. You can close this window.'
            : 'No gear sent. Return to Loot Forge to retry.';
          if (result) port.postMessage({ received: true });
          else port.disconnect();
        });
        port.postMessage({ url });
      } catch {
        stop();
        if (claimed)
          await post('receive', { helperUnavailable: true }).catch(() => {});
        document.body.textContent =
          'This import is no longer active. Return to Loot Forge.';
      }
    },
    { once: true },
  );
}
