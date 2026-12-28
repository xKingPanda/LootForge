import { guideTimeout } from './guide-link';
export function companionReady() {
  let ready = false;
  const mark = () => {
    ready = true;
  };
  document.addEventListener('loot-guide-ready', mark);
  document.dispatchEvent(new window.Event('loot-guide-probe'));
  document.removeEventListener('loot-guide-ready', mark);
  return ready;
}
export function readGuide(
  url: string,
  slug: string,
  signal: AbortSignal,
): Promise<unknown> {
  return new Promise((resolve, reject) => {
    if (signal.aborted) {
      reject(Error('Guide import stopped.'));
      return;
    }
    const id = crypto.randomUUID();
    const cleanup = () => {
      clearTimeout(timer);
      signal.removeEventListener('abort', cancel);
      document.removeEventListener('loot-guide-result', receive);
    };
    const cancel = () => {
      cleanup();
      document.dispatchEvent(new window.Event('loot-guide-cancel'));
      reject(Error('Guide import stopped. Check the build tab and try again.'));
    };
    const receive = (event: Event) => {
      const data = (event as CustomEvent).detail;
      if (data?.id !== id) return;
      cleanup();
      if (data.error || data.payload?.guideSlug !== slug)
        reject(Error(data.error || 'Wrong guide received.'));
      else resolve(data.payload);
    };
    const timer = setTimeout(cancel, guideTimeout(slug) + 2000);
    signal.addEventListener('abort', cancel, { once: true });
    document.addEventListener('loot-guide-result', receive);
    document.dispatchEvent(
      new window.CustomEvent('loot-guide-request', { detail: { url, id } }),
    );
  });
}
