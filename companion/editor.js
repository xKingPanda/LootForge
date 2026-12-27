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
    if (!navigator.userActivation.isActive || current || !e.detail?.id) return;
    const { id, url } = e.detail;
    const port = chrome.runtime.connect({ name: 'import' });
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
      try {
        const claim = await post('claim', {});
        if (!claim.ok) throw Error();
        const { url } = await claim.json();
        const port = chrome.runtime.connect({ name: 'import' });
        const tick = setInterval(() => port.postMessage({ ping: true }), 20000);
        const check = setInterval(async () => {
          const status = await post('claim', { check: true }).catch(() => null);
          if (status?.ok && (await status.json()).show)
            port.postMessage({ show: true });
          if (status?.status === 410 || !status) {
            clearInterval(check);
            port.postMessage({ cancelled: true });
          }
        }, 2500);
        port.onDisconnect.addListener(() => {
          clearInterval(tick);
          clearInterval(check);
        });
        chrome.runtime.onMessage.addListener((message, sender, reply) => {
          if (sender.id === chrome.runtime.id && message.confirmTransfer)
            reply(message.confirmTransfer === location.href);
        });
        port.onMessage.addListener(async (data) => {
          clearInterval(tick);
          clearInterval(check);
          const result = await post('receive', data).catch(() => null);
          document.body.textContent = result?.ok
            ? 'Gear sent. Return to your original Loot Forge tab to review your build. You can close this window.'
            : 'No gear sent. Return to Loot Forge to retry.';
          if (result) port.postMessage({ received: true });
          else port.disconnect();
        });
        port.postMessage({ url });
      } catch {
        document.body.textContent =
          'This import is no longer active. Return to Loot Forge.';
      }
    },
    { once: true },
  );
}
