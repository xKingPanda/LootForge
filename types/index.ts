export type AffixChoice = {
  id: number;
  greater: boolean;
  equivalent?: boolean;
  mode?: 'required' | 'preferred' | 'ignored';
  priority?: number;
};
export type SlotGoal =
  | 'improve'
  | 'chase'
  | 'found'
  | 'mythic'
  | 'final'
  | 'pause'
  | 'resume';
export type SlotGoals = Partial<
  Record<string, Exclude<SlotGoal, 'improve' | 'chase'>>
>;
export type Equipment = {
  paused?: true;
  obtained?: true;
  linkedTarget?: true;
  slot: string;
  watch?: {
    typeIds: number[];
    rarity: number;
    specificIds: number[];
  };
  stageOverride?: string;
  enabled: boolean;
  typeIds: number[];
  rarity: number;
  specificIds: number[];
  affixes: AffixChoice[];
  alternatives?: boolean;
  minimum: number;
  greater: number;
  minGreater?: number;
  ancestral: boolean;
  action: 0 | 2;
  behavior?: 'highlight' | 'only';
  unresolved: string[];
  minPower?: number;
  priority?: number;
  notes?: string[];
  aspectId?: number;
  baseSelected?: boolean;
  setId?: number;
  quality?: 'unique' | 'mythic' | 'either';
};
export type Build = {
  format: 1;
  dataVersion: string;
  id: string;
  name: string;
  class: string;
  season: string;
  weaponMode: string;
  preset: string;
  stage?: string;
  unmatched: 'show' | 'dim' | 'hide';
  restoredFrom?: { preset: string; unmatched?: string };
  equipment: Equipment[];
  source?: string;
  variant?: string;
  journey?: {
    linked: string;
    starter?: string;
  };
  variants?: {
    activeId: string;
    shared?: { slot: string; rarity: number }[];
    entries: { id: string; name: string; build?: Build; error?: string }[];
  };
  warnings: string[];
  categories?: Record<string, 'show' | 'dim' | 'hide'>;
  protectCodex?: boolean;
  protectGA?: boolean;
  hideLowRarity?: boolean;
  highlighting?: {
    style?: 'classic';
    enabled?: boolean;
    levels?: number[];
    colors?: Partial<Record<1 | 2 | 3 | 4, string>>;
  };
  colors?: Partial<
    Record<
      'mythic' | 'unique' | 'legendary' | 'greater' | 'charm' | 'seal',
      string
    >
  >;
};
export type Condition = {
  type: number;
  ids: number[];
  greater: number[];
  value1?: number;
  value2?: number;
  value3?: number;
};
export type Rule = {
  name: string;
  enabled: boolean;
  visibility: number;
  color?: number;
  conditions: Condition[];
};
export type NativeFilter = {
  name: string;
  rules: Rule[];
  unknown1: number;
  unknown2: number;
};
