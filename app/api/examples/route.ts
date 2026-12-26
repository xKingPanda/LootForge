import type { examples } from '@/data/examples';
import maxrollScream from '@/tests/fixtures/requested-builds/maxroll-blazing-scream-warlock-guide.json';
import bloodWave from '@/tests/fixtures/requested-builds/maxroll-blood-wave-necromancer-guide.json';
import shield from '@/tests/fixtures/requested-builds/maxroll-shield-of-retribution-paladin-guide.json';
import landslide from '@/tests/fixtures/requested-builds/maxroll-trampleslide-druid-guide.json';
import mobalyticsScream from '@/tests/fixtures/requested-builds/mobalytics-blazing-scream-warlock-endgame-build.json';
import firewall from '@/tests/fixtures/requested-builds/mobalytics-sorcerer-firewall-endgame-tower-build-guide.json';
import stinger from '@/tests/fixtures/requested-builds/mobalytics-spiritborn-storm-stinger-endgame.json';
import werenado from '@/tests/fixtures/requested-builds/mobalytics-tornado-druid-endgame-build-guide.json';
import zealspin from '@/tests/fixtures/requested-builds/mobalytics-zealspin-paladin-aoelena.json';

const library = {
  'maxroll-blazing-scream-warlock-guide': maxrollScream,
  'maxroll-blood-wave-necromancer-guide': bloodWave,
  'maxroll-shield-of-retribution-paladin-guide': shield,
  'maxroll-trampleslide-druid-guide': landslide,
  'mobalytics-blazing-scream-warlock-endgame-build': mobalyticsScream,
  'mobalytics-sorcerer-firewall-endgame-tower-build-guide': firewall,
  'mobalytics-spiritborn-storm-stinger-endgame': stinger,
  'mobalytics-tornado-druid-endgame-build-guide': werenado,
  'mobalytics-zealspin-paladin-aoelena': zealspin,
} satisfies Record<(typeof examples)[number]['id'], unknown>;

export function GET(request: Request) {
  const ids = new URL(request.url).searchParams.getAll('id');
  const id = ids[0];
  if (ids.length !== 1 || !Object.hasOwn(library, id))
    return Response.json({ error: 'Unknown example build.' }, { status: 404 });
  return Response.json({ payload: library[id as keyof typeof library] });
}
