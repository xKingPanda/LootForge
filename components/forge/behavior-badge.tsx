import { Eye, EyeOff, Sparkles } from 'lucide-react';
import type { Rule } from '@/types/index';
export function BehaviorBadge({
  rule,
  label,
}: {
  rule?: Rule;
  label?: string;
}) {
  const hidden = rule?.visibility === 3,
    highlighted = rule?.visibility === 2;
  const Icon = hidden ? EyeOff : highlighted ? Sparkles : Eye;
  const color =
    highlighted && rule?.color !== undefined
      ? '#' + (rule.color & 0xffffff).toString(16).padStart(6, '0')
      : undefined;
  return (
    <span
      className={
        'loot-behavior-badge ' +
        (hidden ? 'is-hidden' : highlighted ? 'is-highlighted' : 'is-visible')
      }
    >
      <Icon size={14} aria-hidden="true" />
      <span>
        {label}
        <strong>
          {!label
            ? hidden
              ? 'Hide'
              : highlighted
                ? 'Highlight'
                : 'Show'
            : hidden
              ? 'Hidden from view'
              : highlighted
                ? 'Highlighted loot label'
                : 'Visible as usual'}
        </strong>
      </span>
      {color && (
        <i
          className="loot-behavior-swatch"
          style={{ backgroundColor: color }}
          aria-hidden="true"
        />
      )}
    </span>
  );
}
