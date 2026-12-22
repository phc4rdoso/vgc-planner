/**
 * The Pokémon Champions ranked regulations the tool supports, oldest first. Each regulation allows everything the
 * one before it did, plus the Pokémon and items it adds (Serebii's "Newly Useable Pokémon" and "Newly Added
 * Items"). The calculator's data covers the newest regulation, so an older one is that data minus what came later.
 * Add an entry here when a new regulation arrives, with the species (every form, Megas included, as the calculator
 * names them) and items it adds.
 */
import { toID } from './strings.ts';
import type { PokemonSet } from './types.ts';

export type RegulationId = 'MC' | 'MD';

export interface Regulation {
  id: RegulationId;
  /** Its name as Pokémon Showdown writes it. */
  label: string;
  /** The short name, for tight places (the sidebar, warnings on a Pokémon's card). */
  short: string;
  /** First and last day, as ISO dates (UTC). */
  start: string;
  end: string;
  teamSize: number;
  /** What this regulation allows that the one before it didn't. */
  added: { species: readonly string[]; items: readonly string[] };
}

export const REGULATIONS: readonly Regulation[] = [
  { id: 'MC', label: '[Champions] VGC 2026 Reg M-C', short: 'Reg M-C', start: '2026-09-09', end: '2026-12-01', teamSize: 6, added: { species: [], items: [] } },
  {
    id: 'MD', label: '[Champions] VGC 2026 Reg M-D', short: 'Reg M-D', start: '2026-12-02', end: '2027-03-02', teamSize: 6,
    added: {
      species: [
        'Grumpig', 'Flygon', 'Zangoose', 'Seviper', 'Kecleon', 'Regirock', 'Regice', 'Registeel', 'Latias', 'Latias-Mega',
        'Latios', 'Latios-Mega', 'Porygon-Z', 'Heatran', 'Heatran-Mega', 'Regigigas', 'Cryogonal', 'Cobalion', 'Terrakion',
        'Virizion', 'Greninja-Bond', 'Regieleki', 'Regidrago', 'Grafaiai', 'Flamigo', 'Dondozo', 'Tatsugiri',
        'Tatsugiri-Curly-Mega', 'Tatsugiri-Droopy', 'Tatsugiri-Droopy-Mega', 'Tatsugiri-Stretchy', 'Tatsugiri-Stretchy-Mega',
      ],
      items: [
        'Choice Band', 'Choice Specs', 'Assault Vest', 'Weakness Policy', 'Toxic Orb', 'Flame Orb', 'Adrenaline Orb',
        'Mirror Herb', 'Heatranite', 'Latiasite', 'Latiosite', 'Tatsugirinite',
      ],
    },
  },
];

/** Teams saved before regulations could be picked were built for Reg M-C, the only one the tool had then. */
export const LEGACY_REGULATION: RegulationId = 'MC';

export const isRegulationId = (id: unknown): id is RegulationId => REGULATIONS.some((r) => r.id === id);

export const regulationOf = (id: string): Regulation => REGULATIONS.find((r) => r.id === id) ?? REGULATIONS.find((r) => r.id === LEGACY_REGULATION)!;

/** The regulation in force on `now`: the newest one that has started (new teams get it). */
export function currentRegulation(now: Date = new Date()): Regulation {
  const today = now.toISOString().slice(0, 10);
  return [...REGULATIONS].reverse().find((r) => r.start <= today) ?? REGULATIONS[0]!;
}

/** Whether the regulation is over on `now`. */
export const isPast = (reg: Regulation, now: Date = new Date()): boolean => reg.end < now.toISOString().slice(0, 10);

/** The regulation a replay was played in, from its format ("[Gen 9 Champions] VGC 2026 Reg M-D", "...regmd"); null when it doesn't say. */
export function regulationInFormat(format: string): RegulationId | null {
  const m = /reg(?:ulation)?\s*m-?([a-z])\b/i.exec(format);
  const id = m ? `M${m[1]!.toUpperCase()}` : '';
  return isRegulationId(id) ? id : null;
}

/** The regulation that first allows a species or item: null when no supported regulation lists it (allowed in all). */
const addedIn = (kind: 'species' | 'items', name: string): Regulation | null =>
  REGULATIONS.find((r) => r.added[kind].some((n) => toID(n) === toID(name))) ?? null;

const allows = (reg: Regulation, kind: 'species' | 'items', name: string): boolean => {
  const from = addedIn(kind, name);
  return !from || REGULATIONS.indexOf(from) <= REGULATIONS.indexOf(reg);
};

export const speciesAllowed = (reg: Regulation, species: string): boolean => !species || allows(reg, 'species', species);
export const itemAllowed = (reg: Regulation, item: string): boolean => !item || allows(reg, 'items', item);

/** What a Pokémon has that the regulation doesn't allow, as sentences ("Heatran isn't allowed in Reg M-C"). */
export function illegalIn(reg: Regulation, mon: Pick<PokemonSet, 'species' | 'item'>): { field: 'species' | 'item'; text: string }[] {
  const out: { field: 'species' | 'item'; text: string }[] = [];
  if (!speciesAllowed(reg, mon.species)) out.push({ field: 'species', text: `${mon.species} isn't allowed in ${reg.short} (from ${addedIn('species', mon.species)!.short})` });
  if (!itemAllowed(reg, mon.item)) out.push({ field: 'item', text: `${mon.item} isn't allowed in ${reg.short} (from ${addedIn('items', mon.item)!.short})` });
  return out;
}

/** Every rule a whole team breaks in the regulation, one sentence each (empty when it fits). */
export const teamIllegalIn = (reg: Regulation, mons: readonly Pick<PokemonSet, 'species' | 'item'>[]): string[] => mons.flatMap((m) => illegalIn(reg, m).map((x) => x.text));

/** Kept for the places that only need a team's size, which every regulation shares. */
export const TEAM_SIZE = 6;
