// DiabloTools/d4data 889e094f956f30355951c9250c7e079a336f62f2, build 3.3.1.74542.
export const mobaSeasonSeals = [
  {
    name: 'Annihilus',
    ids: [2684354],
    mythic: false,
    typeId: 2326144,
    classes: ['All'],
    internal: 'S15_Charm_Unique_Annihilus',
  },
];

export const mobaSeasonAffixes = [
  {
    id: 2676555,
    name: 'Damage to Demons',
    scope: 'gear',
    internal: 'Runeword_Damage_vs_Demons',
    classes: ['All'],
    keys: ['damage-to-demons'],
    itemIds: [2676427, 2686548],
  },
  {
    id: 2684371,
    name: 'Ranks to All Skills (Annihilus)',
    scope: 'seal',
    internal: 'Annihilus_All_Skills_10',
    classes: ['All'],
    keys: ['annihilus-all-skills-10'],
    itemIds: [2684354],
  },
];

// Same class, multiplicative skill-tag attribute and parameter, distinct set SNOs.
export const mobaEquivalents: Record<number, number[]> = {
  2560987: [2561250],
  2561098: [2561242],
  2560917: [2561246],
  2581760: [2581772],
};
