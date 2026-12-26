export function provider(url: string) {
  let u: URL;
  try {
    u = new URL(url);
  } catch {
    throw Error('Enter a valid build URL.');
  }
  if (u.protocol !== 'https:' || u.username || u.password || u.port)
    throw Error('Use a public HTTPS build link.');
  const h = u.hostname.replace(/^www\./, '');
  if (
    ![
      'mobalytics.gg',
      'maxroll.gg',
      'd4builds.gg',
      'infinitybuilds.gg',
      'icy-veins.com',
    ].includes(h)
  )
    throw Error(
      'Unsupported build provider. Use Mobalytics, Maxroll, D4Builds, Icy Veins, or InfinityBuilds.',
    );
  return h.split('.')[0];
}
