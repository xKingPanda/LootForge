import { release } from '@/lib/release';
export function GET() {
  return Response.json(release, { headers: { 'Cache-Control': 'no-store' } });
}
