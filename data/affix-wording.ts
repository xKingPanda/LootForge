// Remove provider roll-value prose only for recognized Lucky Hit effects.
// Keep damage elements and resource units: these distinguish native stats.
export function affixWording(value: string): string {
  const lucky = value
    .trim()
    .match(
      /^lucky hit:\s*(?:up to\s+)?(?:an?\s+)?(?:[+\d.]*%\s+)?chance to\s+(.+)$/i,
    );
  if (!lucky)
    return value.replace(/^maximum resolve stacks$/i, 'Maximum Resolve');
  const effect = lucky[1].replace(/\s+for\s+[\d.]+\s+seconds?$/i, '').trim();
  if (/^(?:daze|freeze|immobilize|slow|stun|weaken)$/i.test(effect))
    return 'Lucky Hit: Chance to ' + effect;
  if (/^make enemies vulnerable$/i.test(effect))
    return 'Lucky Hit: Vulnerable Chance';
  const damage = effect.match(
    /^deal\s+[+\d.]*\s*(cold|fire|holy|lightning|physical|poison|shadow) damage$/i,
  );
  if (damage) return 'Lucky Hit: Chance to Deal ' + damage[1] + ' Damage';
  const resource = effect.match(
    /^restore\s+([+\d.]+)(%)?\s+primary resource$/i,
  );
  if (resource)
    return (
      'Lucky Hit: Restore Primary Resource (' +
      (resource[2] ? 'Percent' : 'Flat') +
      ')'
    );
  return value;
}
