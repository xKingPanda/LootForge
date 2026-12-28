import { useState } from 'react';
import { Sparkles, Sword, Shield, Footprints, Gauge } from 'lucide-react';
import catalog from '@/data/aspects.json';
import { aspectById } from '@/data/aspect-catalog';
import icons from '@/data/aspect-icons.json';
function AspectArt({ aspect }: { aspect: (typeof catalog)[number] }) {
  const [failed, setFailed] = useState(false);
  const url = (icons as Record<string, string | null>)[aspect.id];
  const Icon =
    (
      {
        Offensive: Sword,
        Defensive: Shield,
        Mobility: Footprints,
        Resource: Gauge,
      } as Record<string, typeof Sparkles>
    )[aspect.category] || Sparkles;
  return failed || !url ? (
    <span
      className="aspect-art fallback"
      title={aspect.category + ' aspect; artwork unavailable'}
    >
      <Icon
        size={26}
        aria-label={
          aspect.name + ' · ' + aspect.category + ' aspect (fallback icon)'
        }
      />
    </span>
  ) : (
    // The portable server has no Next image service. Load fixed-size icons lazily with a local fallback.
    // oxlint-disable-next-line next/no-img-element
    <img
      className="aspect-art"
      src={url}
      alt={aspect.name + ' aspect icon'}
      width={38}
      height={44}
      loading="lazy"
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
    />
  );
}
export function AspectIdentity({
  id,
  iconOnly = false,
}: {
  id: number;
  iconOnly?: boolean;
}) {
  const a = aspectById(id);
  return a ? (
    iconOnly ? (
      <AspectArt key={a.id} aspect={a} />
    ) : (
      <>{a.name}</>
    )
  ) : (
    <span>Unlisted aspect</span>
  );
}
