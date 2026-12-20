import { useState, useEffect } from 'react';
import { Sparkles, Sword, Shield, Footprints, Gauge } from 'lucide-react';
import catalog from '@/data/aspects.json';
import { aspectById } from '@/data/aspect-catalog';
import icons from '@/data/aspect-icons.json';
function AspectArt({ aspect }: { aspect: (typeof catalog)[number] }) {
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [aspect.id]);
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
      role="img"
      aria-label={
        aspect.name + ' · ' + aspect.category + ' aspect (fallback icon)'
      }
    >
      <Icon size={26} aria-hidden="true" />
    </span>
  ) : (
    <img
      className="aspect-art"
      src={url}
      alt={aspect.name + ' aspect icon'}
      loading="lazy"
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
      <AspectArt aspect={a} />
    ) : (
      <>{a.name}</>
    )
  ) : (
    <span>Unlisted aspect</span>
  );
}
