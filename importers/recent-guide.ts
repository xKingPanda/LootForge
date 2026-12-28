import { browserBuildKey } from './guide-link';
import { isInfinityGear } from './infinity-gear';
import { provider } from './provider';

export type GuideInfo = {
  key: string;
  url: string;
  name: string;
  time: number;
  variants?: string[];
};
type GuideData = { payload: unknown; variant?: string };
const legacy = 'sanctum.recentInfinity.v1';

// D4Builds returns only the selected loadout. Other supported planners
// supply the variants together and select one when parsing the link.
export function guideKey(link: string) {
  try {
    const site = provider(link);
    const u = new URL(link);
    const key = browserBuildKey(link);
    if (site === 'infinitybuilds') return key?.split('?')[0];
    if (site === 'mobalytics' && key)
      return 'mobalytics.gg/diablo-4/builds/' + key;
    if (key) return key;
    u.hostname = u.hostname.replace(/^www\./, '');
    u.pathname = u.pathname.replace(/\/$/, '');
    if (site === 'maxroll' && /^\/d4\/planner\/[a-z0-9]+$/i.test(u.pathname))
      return u.hostname + u.pathname;
    return u.href;
  } catch {
    return undefined;
  }
}
export function matchesGuide(info: GuideInfo, url: string) {
  if (info.key !== guideKey(url)) return false;
  const v = new URL(url).searchParams.get('v');
  return (
    !info.key.startsWith('infinitybuilds.gg/') ||
    !v ||
    !!info.variants?.some((id) => id === v || id === 'v-' + v)
  );
}

let opening: Promise<IDBDatabase> | undefined;
function database() {
  return (opening ??= new Promise<IDBDatabase>((resolve, reject) => {
    const req = indexedDB.open('sanctum.imports', 1);
    req.onupgradeneeded = () => {
      req.result.createObjectStore('guides', { keyPath: 'key' });
      req.result.createObjectStore('data');
    };
    req.onerror = () => reject(req.error);
    req.onsuccess = () => {
      const db = req.result;
      db.onversionchange = () => {
        db.close();
        opening = undefined;
      };
      try {
        const raw = localStorage.getItem(legacy);
        if (!raw) {
          resolve(db);
          return;
        }
        const entries = JSON.parse(raw);
        if (!Array.isArray(entries)) {
          resolve(db);
          return;
        }
        const tx = db.transaction(['guides', 'data'], 'readwrite');
        tx.onabort = () => resolve(db);
        tx.oncomplete = () => {
          resolve(db);
          try {
            if (localStorage.getItem(legacy) === raw)
              localStorage.removeItem(legacy);
          } catch {}
        };
        for (const e of entries) {
          if (
            !/^infinitybuilds\.gg\/builds\/[a-zA-Z0-9_-]+$/.test(e?.key) ||
            !isInfinityGear(e.gear)
          )
            continue;
          const check = tx.objectStore('guides').get(e.key);
          check.onsuccess = () => {
            if (check.result) return;
            tx.objectStore('guides').put({
              key: e.key,
              url:
                'https://infinitybuilds.gg/en/builds/' + e.key.split('/').pop(),
              name: e.gear.name,
              time: e.time,
              variants: e.gear.variants.map((v: { id: string }) => v.id),
            });
            tx.objectStore('data').put({ payload: e.gear }, e.key);
          };
        }
      } catch {
        resolve(db);
      }
    };
  }));
}
export async function guideList(): Promise<GuideInfo[]> {
  const db = await database();
  return new Promise((resolve, reject) => {
    const req = db.transaction('guides').objectStore('guides').getAll();
    req.onsuccess = () => resolve(req.result.sort((a, b) => b.time - a.time));
    req.onerror = () => reject(req.error);
  });
}
export async function cachedGuide(url: string): Promise<GuideData | undefined> {
  const key = guideKey(url);
  if (!key) return;
  const db = await database();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(['guides', 'data']);
    const info = tx.objectStore('guides').get(key);
    const data = tx.objectStore('data').get(key);
    tx.oncomplete = () =>
      resolve(
        info.result && matchesGuide(info.result, url) ? data.result : undefined,
      );
    tx.onabort = () => reject(tx.error);
  });
}
export async function rememberGuide(
  url: string,
  name: string,
  payload: unknown,
  variant?: string,
) {
  const key = guideKey(url);
  if (!key) return;
  const db = await database();
  const variants = isInfinityGear(payload)
    ? payload.variants.map((v) => v.id)
    : undefined;
  return new Promise<void>((resolve, reject) => {
    const tx = db.transaction(['guides', 'data'], 'readwrite');
    tx.oncomplete = () => resolve();
    tx.onabort = () => reject(tx.error);
    tx.objectStore('data').put({ payload, variant }, key);
    tx.objectStore('guides').put({
      key,
      url,
      name,
      time: Date.now(),
      variants,
    });
  });
}
