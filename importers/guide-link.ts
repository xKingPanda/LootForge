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
