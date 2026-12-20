import catalog from '@/data/item-details.json';
import tooltips from '@/data/item-tooltips.json';
export async function GET(request: Request) {
  const name = new URL(request.url).searchParams.get('name');
  const item = catalog.find((x) => x.name === name);
  if (!item)
    return Response.json(
      { error: 'No verified detail source for this item.' },
      { status: 404 },
    );
  const detail = (
    tooltips as Record<string, { stats: string[]; effects: string[] }>
  )[String(item.id)];
  if (!detail)
    return Response.json(
      {
        error:
          'This item has no bundled tooltip. Open the source link for details; native item targeting is still available.',
      },
      { status: 404 },
    );
  return Response.json(
    { ...detail, source: item.url, season: 'Season 14' },
    { headers: { 'Cache-Control': 'public, max-age=3600' } },
  );
}
