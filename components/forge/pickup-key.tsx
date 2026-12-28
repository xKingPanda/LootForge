import { useMemo } from 'react';
import { ChevronDown, ChevronsUp, Circle, Gem, Moon, Star } from 'lucide-react';
import { pickupColors } from '@/filter/pickup';
import { pickupKey, type PickupCue } from '@/filter/pickup-key';
import type { Build, Rule } from '@/types/index';

const marks = {
  Named: {
    Icon: Gem,
    color: pickupColors.named,
    meaning: 'Gold marks an item named in your build.',
  },
  Preferred: {
    Icon: Star,
    color: pickupColors.preferred,
    meaning: 'Mint means a starred stat rolled as a Greater Affix.',
  },
  Strong: {
    Icon: ChevronsUp,
    color: pickupColors.strong,
    meaning:
      'Blue matches at least two listed stats or a required Greater Affix.',
  },
  Possible: {
    Icon: Circle,
    color: pickupColors.possible,
    meaning: 'Teal meets a target. Compare the roll with your gear.',
  },
  Dim: {
    Icon: Moon,
    color: pickupColors.dim,
    meaning: 'Gray drops stay visible. Review before salvaging.',
  },
};

export function Cue({ label }: { label: PickupCue }) {
  const { Icon, color } = marks[label];
  const ink = '#' + (color & 0xffffff).toString(16).padStart(6, '0');
  return (
    <b
      className="pickup-cue"
      style={{ color: label === 'Dim' ? undefined : ink }}
    >
      <Icon size={16} color={ink} aria-hidden="true" />
      {label}
    </b>
  );
}

export function PickupKey({ build, rules }: { build: Build; rules: Rule[] }) {
  const { cues, strong, mixed, same, sharedStars, strongReason } = useMemo(
    () => pickupKey(build, rules),
    [build, rules],
  );
  if (!cues.length) return null;
  const blue =
    strongReason === 'greater'
      ? 'Blue matches a required Greater Affix.'
      : strongReason === 'stats'
        ? 'Blue matches at least two listed stats.'
        : marks.Strong.meaning;
  return (
    <details className="pickup-key">
      <summary>
        <b>Drop colors</b>
        <span className="pickup-scale">
          {cues.map((cue) => (
            <Cue label={cue} key={cue} />
          ))}
        </span>
        <ChevronDown size={16} aria-hidden="true" />
      </summary>
      <dl>
        {cues.map((cue) => (
          <div key={cue}>
            <dt>
              <Cue label={cue} />
            </dt>
            <dd>{cue === 'Strong' ? blue : marks[cue].meaning}</dd>
          </div>
        ))}
      </dl>
      {strong.length + mixed.length + same.length > 0 && (
        <div className="pickup-pairs">
          <b>From one to two listed stats</b> · No Greater Affixes
          {!!strong.length && (
            <p>
              <strong>Turns Strong</strong> · {strong.join(', ')}
            </p>
          )}
          {!!mixed.length && (
            <p>
              <strong>Varies by roll</strong> · {mixed.join(', ')}
            </p>
          )}
          {!!same.length && (
            <p>
              <strong>Stays Possible</strong> · {same.join(', ')}
            </p>
          )}
        </div>
      )}
      {!!(same.length + mixed.length + sharedStars.length) && (
        <div className="pickup-pairs">
          The 25-rule limit can group different rolls under one color.
          {!!(same.length + mixed.length) &&
            ' Check teal drops for extra matches.'}
          {!!sharedStars.length && (
            <p>
              Check {sharedStars.join(', ')} for starred Greater Affixes even
              without a separate color.
            </p>
          )}
        </div>
      )}
    </details>
  );
}
