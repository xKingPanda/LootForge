export function guideSlug(link: string) {
  if (typeof link !== 'string' || link.length > 2000 || !URL.canParse(link))
    return;
  const u = new URL(link);
  if (
    u.protocol !== 'https:' ||
    u.port ||
    u.username ||
    u.password ||
    !['mobalytics.gg', 'www.mobalytics.gg'].includes(u.hostname)
  )
    return;
  return /^\/diablo-4\/builds\/([a-z0-9][a-z0-9_-]*)\/?$/i.exec(
    u.pathname,
  )?.[1];
}

export function browserBuildKey(link: string) {
  const slug = guideSlug(link);
  if (slug) return slug;
  if (typeof link !== 'string' || link.length > 2000 || !URL.canParse(link))
    return;
  const u = new URL(link);
  if (u.protocol !== 'https:' || u.port || u.username || u.password) return;
  const host = u.hostname.replace(/^www\./, '');
  const path = u.pathname.replace(/\/$/, '');
  if (host === 'icy-veins.com' && /^\/d4\/guides\/[a-z0-9_-]+$/i.test(path))
    return host + path;
  if (host === 'd4builds.gg' && /^\/builds\/[a-z0-9_-]+$/i.test(path)) {
    const variants = u.searchParams.getAll('var');
    if (
      !variants.length ||
      (variants.length === 1 && /^\d+$/.test(variants[0]))
    )
      return host + path + '?var=' + (variants[0] ?? '0');
  }
  if (
    host === 'infinitybuilds.gg' &&
    /^\/(?:en\/)?builds\/[a-zA-Z0-9_-]+$/.test(path)
  ) {
    const ids = u.searchParams.getAll('v');
    if (!ids.length || (ids.length === 1 && /^[a-zA-Z0-9_-]+$/.test(ids[0])))
      return host + path.replace(/^\/en\//, '/') + '?v=' + (ids[0] ?? '');
  }
}

// InfinityBuilds can take over 90 seconds to finish browser verification.
export function guideTimeout(key: string) {
  return key.startsWith('infinitybuilds.gg/') ? 240_000 : 90_000;
}
