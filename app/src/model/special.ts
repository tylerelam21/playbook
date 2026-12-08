import type { Card, Note, Player, PlayerShape, Side } from './types';
import { id, OFFENSE_LOOKS } from './samples';
import type { BookId, TermGroup } from './playbook';

// ---- Formations from words ----------------------------------------------------
// "Trips Rt 11 IZ", or our own name ("Roy") whose meaning says 3x1.

const KEYWORDS: [RegExp, string][] = [
  [/\b(trips|trey|3x1|bunch)\b/, 'o-3x1'],
  [/\b(pistol)\b/, 'o-pistol'],
  [/\b(i[- ]?form(ation)?|i formation|pro i|lead|21 personnel|22 personnel|two backs)\b/, 'o-i'],
  [/\b(deuce|doubles|2x2|spread|ace)\b/, 'o-2x2'],
];

function keyFor(text: string): string | null {
  const t = text.toLowerCase();
  for (const [re, key] of KEYWORDS) if (re.test(t)) return key;
  return null;
}

export function formationKey(play: string, books?: Record<BookId, TermGroup[]>): string | null {
  const direct = keyFor(play);
  if (direct) return direct;
  if (!books) return null;
  const words = play.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
  for (const b of ['offense', 'off-id'] as BookId[]) {
    const g = books[b]?.find((x) => x.id === 'formations');
    for (const t of g?.terms ?? []) {
      if (t.name && words.includes(t.name.toLowerCase())) {
        const k = keyFor(`${t.name} ${t.note}`);
        if (k) return k;
      }
    }
  }
  return null;
}

export function formationPlayers(key: string | null): Player[] {
  return (OFFENSE_LOOKS.find((l) => l.key === key) ?? OFFENSE_LOOKS[0]).build();
}

// ---- Special teams ------------------------------------------------------------------
// The kicking unit is drawn as the offense, the return/block unit as the defense.
// The card shows 7 yards of backfield and 12 of depth; players deeper than that
// sit at the edge with a note giving their real depth.

type Spec = [label: string, x: number, y: number, shape?: PlayerShape];
const make = (side: Side, specs: Spec[]): Player[] =>
  specs.map(([label, x, y, shape]) => ({ id: id(), side, label, x, y, shape: shape ?? (side === 'O' ? 'circle' : 'letter') }));
const line = (y = -0.8): Spec[] => [
  ['', -4.4, y, 'lineman'],
  ['', -2.2, y, 'lineman'],
  ['', 0, y, 'center'],
  ['', 2.2, y, 'lineman'],
  ['', 4.4, y, 'lineman'],
];

export interface SpecialUnit {
  key: string;
  name: string;
  match: RegExp;
  kick: () => Player[];
  ret: () => Player[];
  notes: (ps: Player[]) => Note[];
}

const deepNote = (ps: Player[], label: string, text: string): Note[] => {
  const p = ps.find((x) => x.label === label);
  return p ? [{ id: id(), text, x: p.x + 5, y: p.y < -5.5 ? p.y + 0.9 : p.y, size: 'sm', ink: 'ink', anchorId: p.id }] : [];
};

export const SPECIAL_UNITS: SpecialUnit[] = [
  {
    key: 'punt',
    name: 'Punt',
    match: /\bpunt(?! (return|block|rush))\b|\brugby\b/,
    kick: () =>
      make('O', [
        ...line(),
        ['G', -21, -0.8],
        ['G', 21, -0.8],
        ['', -2, -5],
        ['PP', 0, -5],
        ['', 2, -5],
        ['P', 0, -6.2],
      ]),
    ret: () =>
      make('D', [
        ['R', -5.5, 1.3],
        ['R', -3.3, 1.3],
        ['R', -1.1, 1.3],
        ['R', 1.1, 1.3],
        ['R', 3.3, 1.3],
        ['R', 5.5, 1.3],
        ['V', -20, 1],
        ['V', 20, 1],
        ['H', -6, 7],
        ['H', 6, 7],
        ['PR', 0, 10.8],
      ]),
    notes: (ps) => [...deepNote(ps, 'P', 'Punter at 14'), ...deepNote(ps, 'PR', 'Returner at 40')],
  },
  {
    key: 'fg',
    name: 'Field goal',
    match: /\b(field goal|fg|pat|extra point)\b/,
    kick: () =>
      make('O', [
        ...line(),
        ['', -6.6, -0.8, 'lineman'],
        ['', 6.6, -0.8, 'lineman'],
        ['W', -7.8, -1.8],
        ['W', 7.8, -1.8],
        ['H', 0, -6.2],
        ['K', -2.2, -6.2],
      ]),
    ret: () =>
      make('D', [
        ['B', -7.7, 1.3],
        ['B', -5.5, 1.3],
        ['B', -3.3, 1.3],
        ['B', -1.1, 1.3],
        ['B', 1.1, 1.3],
        ['B', 3.3, 1.3],
        ['B', 5.5, 1.3],
        ['B', 7.7, 1.3],
        ['J', 0, 3.5],
        ['S', -6, 6],
        ['S', 6, 6],
      ]),
    notes: (ps) => [...deepNote(ps, 'H', 'Holder at 7'), ...deepNote(ps, 'K', 'Kicker at 9')],
  },
  {
    key: 'kickoff',
    name: 'Kickoff',
    match: /\b(kickoff|kick off|ko|squib|onside|kick return|kr)\b/,
    kick: () =>
      make('O', [
        ['L5', -24, -1],
        ['L4', -19, -1],
        ['L3', -14, -1],
        ['L2', -9, -1],
        ['L1', -4, -1],
        ['K', 0, -5],
        ['R1', 4, -1],
        ['R2', 9, -1],
        ['R3', 14, -1],
        ['R4', 19, -1],
        ['R5', 24, -1],
      ]),
    ret: () =>
      make('D', [
        ['F', -16, 10],
        ['F', -8, 10],
        ['F', 0, 10],
        ['F', 8, 10],
        ['F', 16, 10],
        ['M', -10, 11.2],
        ['M', -4, 11.2],
        ['M', 4, 11.2],
        ['M', 10, 11.2],
        ['B', 0, 11.2],
        ['KR', 6, 11.2],
      ]),
    notes: (ps) => [...deepNote(ps, 'F', 'Front line at 10–12'), ...deepNote(ps, 'KR', 'Returner at the goal line')],
  },
];

export function specialFor(text: string): SpecialUnit | null {
  const t = text.toLowerCase();
  return SPECIAL_UNITS.find((u) => u.match.test(t)) ?? null;
}

// Fill a special teams card from its call. Returns false when the call names
// no unit we know.
export function buildSpecial(card: Card, call: string): boolean {
  const u = specialFor(call);
  if (!u) return false;
  const ps = [...u.kick(), ...u.ret()];
  card.players = ps;
  card.paths = [];
  card.notes = u.notes(ps);
  return true;
}
