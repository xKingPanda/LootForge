import { guideSlug } from '../../../importers/guide-link';
import { provider } from '../../../importers/provider';
const hosts = new Set([
  'mobalytics.gg',
  'www.mobalytics.gg',
  'maxroll.gg',
  'www.maxroll.gg',
  'd4builds.gg',
  'www.d4builds.gg',
  'infinitybuilds.gg',
  'www.infinitybuilds.gg',
  'planners.maxroll.gg',
  'icy-veins.com',
  'www.icy-veins.com',
]);
async function retrieve(url: string, depth = 0): Promise<string> {
  const u = new URL(url);
  if (
    !hosts.has(u.hostname) ||
    u.protocol !== 'https:' ||
    u.port ||
    u.username ||
    u.password ||
    depth > 3
  )
    throw Error('The planner redirected to an unsupported address.');
  const r = await fetch(url, {
    redirect: 'manual',
    signal: AbortSignal.timeout(18000),
    headers: {
      'User-Agent': 'SanctumLootForge/1.0 (public build import)',
      Accept: 'text/html,application/json',
    },
  }).catch(() => {
    throw Error(
      'Could not reach the planner. Check your connection or import a saved page.',
    );
  });
  if (r.status >= 300 && r.status < 400) {
    await r.body?.cancel();
    const next = r.headers.get('location');
    if (!next) throw Error('Invalid planner redirect.');
    return retrieve(new URL(next, url).href, depth + 1);
  }
  if (!r.ok) {
    await r.body?.cancel();
    throw Error(
      r.status === 403
        ? 'The provider blocked automatic retrieval. Open the build in your browser, save its loaded HTML page, then drop its HTML file into the import dialog.'
        : r.status === 404
          ? 'This build was deleted or could not be found.'
          : 'The build provider is unavailable. Try again or import a saved planner page.',
    );
  }
  const reader = r.body?.getReader();
  if (!reader) throw Error('The planner returned an empty page.');
  let size = 0;
  const chunks: Uint8Array[] = [];
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.length;
    if (size > 5000000) {
      await reader.cancel();
      throw Error('The planner page is too large.');
    }
    chunks.push(value);
  }
  const b = new Uint8Array(size);
  let offset = 0;
  for (const c of chunks) {
    b.set(c, offset);
    offset += c.length;
  }
  return new TextDecoder().decode(b);
}
export async function POST(req: Request) {
  try {
    if (Number(req.headers.get('content-length')) > 3000)
      return Response.json(
        { error: 'Build URL is too long.' },
        { status: 400 },
      );
    const { url } = (await req.json()) as { url: string };
    if (typeof url !== 'string' || url.length > 2000)
      throw Error('Enter a valid build URL.');
    const p = provider(url);
    if (p === 'mobalytics' && !guideSlug(url))
      throw Error(
        'Paste a public Mobalytics Diablo IV guide link containing /diablo-4/builds/.',
      );
    const u = new URL(url);
    u.hash = '';
    if (p === 'maxroll') {
      let id = /^\/d4\/planner\/([A-Za-z0-9]+)\/?$/.exec(u.pathname)?.[1];
      let variant: string | undefined;
      if (!id) {
        const html = await retrieve(u.href);
        const links = [
          ...html.matchAll(
            /maxroll\.gg\/d4\/planner\/([A-Za-z0-9]+)(?:#(\d+))?(?![\w-])/g,
          ),
        ].filter((m) => m[1] !== 'builds');
        const profiles = new Set(links.map((m) => m[2]).filter(Boolean));
        if (new Set(links.map((m) => m[1])).size > 1 || profiles.size > 1)
          throw Error(
            'This guide links to several setups. Paste the planner link for the one you want.',
          );
        id = links[0]?.[1];
        if (profiles.size) variant = String(Number([...profiles][0]) - 1);
      }
      if (!id)
        throw Error(
          'No Maxroll planner link was found in this guide. Paste its planner URL instead.',
        );
      const text = await retrieve(
        'https://planners.maxroll.gg/profiles/load/d4/' + id,
      );
      try {
        return Response.json({ payload: JSON.parse(text), variant });
      } catch {
        throw Error(
          'Maxroll did not return a planner. Check that the build is public.',
        );
      }
    }
    return Response.json({ payload: await retrieve(u.href) });
  } catch (e) {
    return Response.json(
      {
        error:
          e instanceof Error ? e.message : 'The build could not be imported.',
      },
      { status: 422 },
    );
  }
}
