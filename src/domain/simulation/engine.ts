import { ABILITY_FIXES, buildDex } from '../dex.ts';
import type { Dex } from '../dex.ts';
import { MOVE_PRIORITY } from '../move-effects.ts';
import { toID } from '../strings.ts';
import { BOOST_KEYS } from '../stats.ts';
import type { StatTable } from '../types.ts';
import type { CalcGeneration, CalcLib, FieldOptions } from './calc-types.ts';
import type { MonState } from './state.ts';
import { statsOf } from './state.ts';

export interface MoveInfo {
  exists: boolean;
  name: string;
  priority: number;
  category: string;
  /** Move type, e.g. "Electric". */
  type: string;
  /** Showdown target type: "normal", "allAdjacent", "allAdjacentFoes", "self", ... */
  target: string;
  /** Base power (0 for status moves). */
  bp: number;
  /** Makes contact (Rough Skin, Rocky Helmet, Spiky Shield). */
  contact: boolean;
  /** Sound move (goes through Substitute; Throat Spray, Soundproof). Wind move (Wind Power). */
  sound: boolean;
  wind: boolean;
  /** Hits more than once (Focus Sash and Sturdy don't hold against it). */
  multihit: boolean;
  /** How many hits the calculator counts (multi-hit moves; Rage Fist counts each). */
  hits: number;
  /** Has secondary effects (Sheer Force removes them, and with them Life Orb's recoil). */
  secondaries: boolean;
}

/**
 * One attack worked out by the calculator from both Pokémon's current state (HP, item, ability, boosts, status).
 * `attackerItem` / `defenderItem` name a held item that took part (Life Orb, a Gem, a resist berry...);
 * `recoil` and `drain` are the user's HP lost / regained on the average roll, before anything caps the damage.
 */
/** Battle facts the calculator can't see on the two Pokémon: a move's power from the battle so far, fainted allies (Supreme Overlord). */
export interface HitOptions {
  basePower?: number;
  alliesFainted?: number;
  /** Abilities the calculator only applies when told they're on (Plus / Minus, Flash Fire, Stakeout, Electromorphosis). */
  attackerOn?: boolean;
  /** A critical hit, and how many times a multi-hit move hit (chance results set on the turn). */
  crit?: boolean;
  hits?: number;
}

export interface HitCalc { rolls: number[]; attackerItem: string; defenderItem: string; recoil: number; drain: number }

/** What the simulator needs from the damage calculator. */
export interface CalcEngine {
  /** True when the loaded build has a Champions mode (checked by its stat formula). */
  readonly native: boolean;
  /** Species, moves, items and abilities of the generation in use, for the team editor's suggestions. */
  dex(): Dex;
  baseStats(species: string): StatTable | null;
  /** The species' types, e.g. ["Fire", "Dark"]; empty when unknown. */
  typesOf(species: string): string[];
  /** The ability the species has by default (a Mega's only ability, a base form's first one; see ABILITY_FIXES); '' when unknown. */
  defaultAbility(species: string): string;
  moveInfo(name: string): MoveInfo;
  megaOf(species: string, item: string): string | null;
  isBerry(item: string): boolean;
  /** Type effectiveness of a move type against a species (1 when unknown). */
  effectiveness(moveType: string, species: string, types?: readonly string[]): number;
  /** The 16 damage rolls (summed across hits for multi-hit moves), plus the side effects the calculator knows. */
  damage(attacker: MonState, defender: MonState, moveName: string, field: FieldOptions, opts?: HitOptions): HitCalc;
}

/** Calculator results can be a number, a list of rolls, or a list of lists (multi-hit). Normalises to one list of rolls. */
export function rollsOf(damage: unknown): number[] {
  if (typeof damage === 'number') return [damage];
  if (!Array.isArray(damage) || damage.length === 0) return [0];
  if (damage.every((x): x is number => typeof x === 'number')) return damage.slice();
  const lists = damage.map(rollsOf);
  const longest = Math.max(...lists.map((l) => l.length));
  return Array.from({ length: longest }, (_, i) => lists.reduce((sum, l) => sum + (l[i] ?? l[l.length - 1] ?? 0), 0));
}

/**
 * Wraps the loaded calculator. It looks for the Champions generation and confirms it by checking the stat
 * formula (Garchomp, Adamant, 32 Atk points -> HP 183, Atk 200). If the build has no Champions mode it falls
 * back to Gen 9 rules; stats are always computed by this app, so Champions stats stay correct either way.
 */
export function createEngine(lib: CalcLib): CalcEngine {
  const getGen = (n: number): CalcGeneration | null => {
    try { return lib.Generations ? lib.Generations.get(n) : null; } catch { return null; }
  };
  const looksLikeChampions = (gen: CalcGeneration | null): gen is CalcGeneration => {
    if (!gen) return false;
    try {
      const p = new lib.Pokemon(gen, 'Garchomp', { level: 50, nature: 'Adamant', evs: { atk: 32 } });
      return p.rawStats.atk === 200 && p.rawStats.hp === 183;
    } catch { return false; }
  };

  let gen: CalcGeneration | null = null;
  let native = false;
  for (const n of [0, 10]) {
    const candidate = getGen(n);
    if (looksLikeChampions(candidate)) { gen = candidate; native = true; break; }
  }
  gen ??= getGen(9);
  if (!gen) throw new Error('The calculator loaded but no generation data was found.');
  const generation = gen;

  const baseCache = new Map<string, StatTable | null>();
  const typeCache = new Map<string, string[]>();
  let dexCache: Dex | null = null;
  const buildPoke = (mon: MonState, alliesFainted = 0, abilityOn = false): InstanceType<CalcLib['Pokemon']> => {
    const options: Record<string, unknown> = { level: 50, nature: mon.set.nature || 'Serious', evs: { ...mon.sp }, boosts: { ...mon.boosts } };
    if (alliesFainted) options.alliesFainted = alliesFainted;
    if (abilityOn) options.abilityOn = true;
    // Protosynthesis / Quark Drive: Booster Energy keeps it on (with the stat it chose); otherwise the field decides.
    const paradox = ['protosynthesis', 'quarkdrive'].includes(toID(mon.ability));
    if (paradox) options.boostedStat = mon.boosted && mon.boosted !== 'hp' ? mon.boosted : 'auto';
    // The item it holds now: consumed or removed items no longer count.
    if (mon.item) options.item = mon.item;
    // The calculator applies burn's Attack cut (and Guts / Facade) from the status.
    if (mon.status) options.status = mon.status;
    // The current form's ability: the base form's until Mega Evolution, then the Mega's.
    if (mon.ability) options.ability = mon.ability;
    // Color Change: the type it took from the last attack.
    if (mon.types) options.overrides = { types: mon.types };
    const p = new lib.Pokemon(generation, mon.species, options);
    const stats = statsOf(mon);
    p.rawStats = { ...stats };
    p.stats = { ...stats };
    p.originalCurHP = mon.hp;
    for (const k of BOOST_KEYS) p.boosts[k] = mon.boosts[k];
    return p;
  };

  return {
    native,
    dex() { return (dexCache ??= buildDex(generation)); },
    baseStats(species) {
      if (!baseCache.has(species)) {
        try { baseCache.set(species, { ...new lib.Pokemon(generation, species, { level: 50 }).species.baseStats }); }
        catch { baseCache.set(species, null); }
      }
      return baseCache.get(species) ?? null;
    },
    typesOf(species) {
      if (!typeCache.has(species)) {
        try { typeCache.set(species, [...(new lib.Pokemon(generation, species, { level: 50 }).types ?? [])]); }
        catch { typeCache.set(species, []); }
      }
      return typeCache.get(species) ?? [];
    },
    defaultAbility(species) {
      const fixed = ABILITY_FIXES[species]?.[0];
      if (fixed) return fixed;
      try { return String(new lib.Pokemon(generation, species, { level: 50 }).ability ?? ''); }
      catch { return ''; }
    },
    moveInfo(name) {
      try {
        const data = generation.moves?.get(toID(name)) as { multihit?: unknown } | undefined;
        const known = generation.moves ? data !== undefined : true;
        const m = new lib.Move(generation, name);
        return {
          // The calculator's data has no negative priorities (Trick Room, Roar, Counter...): Showdown's table has them all.
          exists: known, name: m.name || name, priority: MOVE_PRIORITY[toID(m.name || name)] ?? m.priority ?? 0, category: m.category ?? 'Status', type: m.type ?? '', target: m.target ?? 'normal', bp: m.bp ?? 0,
          contact: !!m.flags?.contact, sound: !!m.flags?.sound, wind: !!m.flags?.wind, multihit: (m.hits ?? 1) > 1 || data?.multihit !== undefined, hits: Math.max(1, m.hits ?? 1),
          secondaries: Array.isArray(m.secondaries) ? m.secondaries.length > 0 : !!m.secondaries,
        };
      } catch {
        return { exists: false, name, priority: 0, category: 'Status', type: '', target: 'normal', bp: 0, contact: false, sound: false, wind: false, multihit: false, hits: 1, secondaries: false };
      }
    },
    megaOf(species, item) {
      try {
        const stone = generation.items?.get(toID(item))?.megaStone;
        if (!stone) return null;
        if (typeof stone === 'string') return stone;
        if (stone[species]) return stone[species];
        // The data can leave a form out of its stone (Meowsticite lists only Meowstic): that form's own Mega, if any.
        if (Object.keys(stone).some((b) => toID(species).startsWith(toID(b)))) {
          const own = generation.species?.get(toID(`${species}-Mega`));
          if (own?.name) return own.name;
        }
        return null;
      } catch { return null; }
    },
    effectiveness(moveType, species, types) {
      const chart = generation.types?.get(toID(moveType))?.effectiveness;
      if (!chart) return 1;
      return (types ?? this.typesOf(species)).reduce((m, t) => m * (chart[t] ?? 1), 1);
    },
    isBerry(item) {
      if (!item) return false;
      try { return generation.items?.get(toID(item))?.isBerry ?? / Berry$/.test(item); }
      catch { return / Berry$/.test(item); }
    },
    damage(attacker, defender, moveName, field, opts = {}) {
      const moveOptions = {
        ...(opts.basePower !== undefined ? { overrides: { basePower: opts.basePower } } : {}),
        ...(opts.crit ? { isCrit: true } : {}), ...(opts.hits ? { hits: opts.hits } : {}),
      };
      const move = new lib.Move(generation, moveName, Object.keys(moveOptions).length ? moveOptions : undefined);
      const result = lib.calculate(generation, buildPoke(attacker, opts.alliesFainted, opts.attackerOn), buildPoke(defender), move, new lib.Field(field));
      const rolls = rollsOf(result.damage);
      const average = (xs: readonly number[]): number => (xs.length ? xs.reduce((s, x) => s + x, 0) / xs.length : 0);
      const attackerMax = statsOf(attacker).hp;
      let recoil = 0;
      let drain = 0;
      try {
        const r = result.recoil?.('%').recoil ?? 0;
        recoil = Math.round((average(typeof r === 'number' ? [r] : r) * attackerMax) / 100);
      } catch { /* no recoil information */ }
      try { drain = Math.round(average(result.recovery?.('%').recovery ?? [])); }
      catch { /* no recovery information */ }
      return { rolls, attackerItem: result.rawDesc?.attackerItem ?? '', defenderItem: result.rawDesc?.defenderItem ?? '', recoil, drain };
    },
  };
}
