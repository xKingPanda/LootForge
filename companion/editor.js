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
