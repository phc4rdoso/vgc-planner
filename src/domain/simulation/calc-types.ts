/**
 * The slice of `@smogon/calc` this app relies on. Describing it ourselves keeps the rest of the code
 * independent of the library's typings and lets tests inject a stand-in.
 */
import type { BoostTable, StatTable } from '../types.ts';

export interface CalcSpecies { baseStats: StatTable }

export interface CalcPokemon {
  species: CalcSpecies;
  rawStats: StatTable;
  stats: StatTable;
  originalCurHP: number;
  boosts: BoostTable;
  types?: string[];
  ability?: string;
}

export interface CalcMove {
  name?: string; bp?: number; type?: string; priority?: number; category?: string; target?: string;
  flags?: { contact?: number; sound?: number; wind?: number; punch?: number };
  /** Number of hits the calculator applies (more than 1 for multi-hit moves). */
  hits?: number;
  secondaries?: unknown;
}

export interface CalcItem { megaStone?: string | Record<string, string>; isBerry?: boolean }

export interface CalcGeneration {
  num?: number;
  types?: { get(id: string): { effectiveness: Record<string, number> } | undefined };
  moves?: { get(id: string): unknown };
  items?: { get(id: string): CalcItem | undefined };
  species?: { get(id: string): { name?: string } | undefined };
}

export interface SideOptions {
  isHelpingHand?: boolean;
  isFriendGuard?: boolean;
  isBattery?: boolean;
  isPowerSpot?: boolean;
  isSteelySpirit?: boolean;
  isFlowerGift?: boolean;
  isCharge?: boolean;
  /** Pokémon Champions: Flash Fire's Fire boost, kept by the Pokémon itself (so it lasts through Mega Evolution). */
  isFireBoost?: boolean;
  isSwitching?: 'out' | 'in';
  isTailwind?: boolean;
  isReflect?: boolean;
  isLightScreen?: boolean;
  isAuroraVeil?: boolean;
}

export interface FieldOptions {
  gameType: 'Singles' | 'Doubles';
  weather?: string;
  terrain?: string;
  isGravity?: boolean;
  isMagicRoom?: boolean;
  isWonderRoom?: boolean;
  isBeadsOfRuin?: boolean;
  isSwordOfRuin?: boolean;
  isTabletsOfRuin?: boolean;
  isVesselOfRuin?: boolean;
  attackerSide: SideOptions;
  defenderSide: SideOptions;
}

/** A damage result: the rolls, which held items took part, and the user's recoil (% of its max HP) and recovery (HP). */
export interface CalcResult {
  damage: unknown;
  rawDesc?: { attackerItem?: string; defenderItem?: string };
  recoil?(notation?: string): { recoil: number | number[] };
  recovery?(notation?: string): { recovery: number[] };
}

export interface CalcLib {
  Generations?: { get(num: number): CalcGeneration };
  Pokemon: new (gen: CalcGeneration, name: string, options?: Record<string, unknown>) => CalcPokemon;
  /** `overrides.basePower` sets the power for moves whose power the calculator can't know (Rage Fist, Last Respects). */
  Move: new (gen: CalcGeneration, name: string, options?: { overrides?: { basePower?: number }; isCrit?: boolean; hits?: number }) => CalcMove;
  Field: new (options?: FieldOptions) => object;
  calculate(gen: CalcGeneration, attacker: CalcPokemon, defender: CalcPokemon, move: CalcMove, field: object): CalcResult;
}

/** Loads the calculator on demand. The browser build uses a dynamic import so it stays out of the main bundle. */
export type CalcLoader = () => Promise<CalcLib>;
