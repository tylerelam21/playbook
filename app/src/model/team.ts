import type { Draft } from 'immer';
import type { Card, Hash, Player, Ruleset } from './types';
import { id } from './samples';
import { fieldLimits } from './field';

// Defensive Identification: how a staff names the defense it sees, and which
// side each position plays. Cards are drawn from these positions, so renaming
// a position or changing its letter shows up on every card that uses it.

export type SideRule = 'strength' | 'weak' | 'field' | 'boundary' | 'left' | 'right' | 'middle';
export type PackageId = 'base' | 'nickel' | '34';
export type Provenance = 'you' | 'pb' | 'fix' | 'gen';

export const RULES: { id: SideRule; label: string; tag: string }[] = [
  { id: 'strength', label: 'Strong side (to the TE / passing strength)', tag: 'STR' },
  { id: 'weak', label: 'Weak side (away from strength)', tag: 'WK' },
  { id: 'field', label: 'Field (wide side of the field)', tag: 'FLD' },
  { id: 'boundary', label: 'Boundary (short side of the field)', tag: 'BND' },
  { id: 'left', label: 'Always offense’s left', tag: 'LEFT' },
  { id: 'right', label: 'Always offense’s right', tag: 'RIGHT' },
  { id: 'middle', label: 'Middle (no side)', tag: 'MID' },
];
export const RULE_TAG = Object.fromEntries(RULES.map((r) => [r.id, r.tag])) as Record<SideRule, string>;
export const PACKAGES: { id: PackageId; name: string }[] = [
  { id: '34', name: '3-4' },
  { id: 'base', name: 'Base 4-3' },
  { id: 'nickel', name: 'Nickel' },
];
export const PROVENANCE: Record<Provenance, string> = { you: 'You set this', pb: 'From your playbook', fix: 'Learned from a fix', gen: 'Generic default' };

// A spot is yards from the ball: `out` toward the side the rule picks (for
// "middle", positive means toward strength), `depth` from the line.
export interface Spot {
  out: number;
  depth: number;
}

export interface Position {
  id: string;
  generic: string; // what the position is, in generic terms
  ours: string; // what this staff calls him
  letter: string; // what prints on the card
  rule: SideRule;
  note: string; // the rule in the coach's words
  source: Provenance;
  spots: Partial<Record<PackageId, Spot>>;
}

const P = (id: string, generic: string, ours: string, letter: string, rule: SideRule, source: Provenance, spots: Position['spots'], note = ''): Position => ({ id, generic, ours, letter, rule, note, source, spots });
const both = (s: Spot): Position['spots'] => ({ base: s, nickel: s, '34': s });

export function defaultRoster(): Position[] {
  return [
    P('cbL', 'Strong corner', 'Corner', 'C', 'strength', 'gen', both({ out: 19, depth: 7 })),
    P('cbR', 'Weak corner', 'Corner', 'C', 'weak', 'gen', both({ out: 19, depth: 7 })),
    P('sam', 'Strong-side linebacker', 'Sam', 'S', 'strength', 'you', { base: { out: 7.5, depth: 4 }, '34': { out: 7, depth: 1.8 } }),
    P('star', 'Nickel', 'Star', '*', 'strength', 'fix', { nickel: { out: 11, depth: 4.5 } }),
    P('de', 'Strong-side end', 'End', 'E', 'strength', 'gen', { base: { out: 6.6, depth: 1.3 }, nickel: { out: 6.6, depth: 1.3 } }),
    P('dt', '3-technique tackle', 'Tackle', 'T', 'strength', 'pb', { base: { out: 3, depth: 1.3 }, nickel: { out: 3, depth: 1.3 } }),
    P('nt', 'Nose', 'Nose', 'N', 'middle', 'gen', { base: { out: -0.8, depth: 1.3 }, nickel: { out: -0.8, depth: 1.3 }, '34': { out: 0, depth: 1.3 } }),
    P('we', 'Weak-side end', 'Rush', 'R', 'weak', 'pb', { base: { out: 5.4, depth: 1.3 }, nickel: { out: 5.4, depth: 1.3 } }),
    P('e5s', 'Strong 5-technique end', 'End', 'E', 'strength', 'gen', { '34': { out: 5.2, depth: 1.3 } }),
    P('e5w', 'Weak 5-technique end', 'End', 'E', 'weak', 'gen', { '34': { out: 5.2, depth: 1.3 } }),
    P('jack', 'Weak outside linebacker', 'Jack', 'J', 'weak', 'pb', { '34': { out: 7, depth: 1.8 } }),
    P('mike', 'Middle linebacker', 'Mike', 'M', 'middle', 'you', { base: { out: 0, depth: 4.6 }, nickel: { out: 1, depth: 4.6 }, '34': { out: 2.2, depth: 4.6 } }),
    P('will', 'Weak-side linebacker', 'Will', 'W', 'weak', 'you', { base: { out: 3.5, depth: 4.6 }, nickel: { out: 2.6, depth: 4.6 }, '34': { out: 2.2, depth: 4.6 } }),
    P('ss', 'Strong safety', 'Strong', '$', 'strength', 'gen', both({ out: 7, depth: 9.5 })),
    P('fs', 'Free safety', 'Free', 'F', 'boundary', 'you', both({ out: 7, depth: 10.5 }), 'We always call the boundary safety the Free, no matter what.'),
  ];
}

export const inPackage = (roster: Position[], pkg: PackageId) => roster.filter((p) => p.spots[pkg]);

// ---- Sides ----------------------------------------------------------------

// Card x is "as printed" (the card is drawn from behind the defense), so the
// offense's right is card-left (negative x).
const isSkill = (p: Player) => p.side === 'O' && p.shape !== 'lineman' && p.shape !== 'center' && p.label !== 'Q';

// Which side of the card the offensive strength is on: more receivers, with
// an attached tight end breaking ties. Defaults to card-left.
export function strengthSign(card: Pick<Card, 'players'>): 1 | -1 {
  const skill = card.players.filter(isSkill).filter((p) => Math.abs(p.x) > 0.5);
  const score = skill.reduce((s, p) => s + Math.sign(p.x) * (Math.abs(p.y) < 1.2 && Math.abs(p.x) < 8 ? 1.5 : 1), 0);
  return score > 0 ? 1 : -1;
}

// The wide side of the field as printed. Ball on the offense's left hash
// prints right of center, so the field is card-left.
export function fieldSign(hash: Hash, card: Pick<Card, 'players'>): 1 | -1 {
  if (hash === 'L' || hash === 'LM') return -1;
  if (hash === 'R' || hash === 'RM') return 1;
  return strengthSign(card);
}

export function ruleSign(rule: SideRule, hash: Hash, card: Pick<Card, 'players'>): 1 | -1 {
  const str = strengthSign(card);
  const fld = fieldSign(hash, card);
  switch (rule) {
    case 'strength':
    case 'middle':
      return str;
    case 'weak':
      return (-str) as 1 | -1;
    case 'field':
      return fld;
    case 'boundary':
      return (-fld) as 1 | -1;
    case 'left':
      return 1; // offense's left prints on the right
    case 'right':
      return -1;
  }
}

// ---- Rule collisions -----------------------------------------------------------

const kind = (r: SideRule) => (r === 'strength' || r === 'weak' ? 'str' : r === 'field' || r === 'boundary' ? 'fld' : 'fixed');
export const PAIRS: [string, string][] = [
  ['ss', 'fs'],
  ['cbL', 'cbR'],
];
export const pairKey = (a: Position, b: Position) => `${a.id}|${b.id}|${a.rule}|${b.rule}`;

// Two positions meant to split the field whose rules come from different
// things (strength vs field/boundary) end up on the same side sometimes.
export function ruleConflicts(roster: Position[], resolved: Record<string, string>) {
  const out: { a: Position; b: Position; key: string; word: (r: SideRule) => string }[] = [];
  for (const [ia, ib] of PAIRS) {
    const a = roster.find((p) => p.id === ia);
    const b = roster.find((p) => p.id === ib);
    if (!a || !b) continue;
    const ka = kind(a.rule);
    const kb = kind(b.rule);
    if (ka === kb || ka === 'fixed' || kb === 'fixed' || resolved[pairKey(a, b)]) continue;
    out.push({ a, b, key: pairKey(a, b), word: (r) => (kind(r) === 'str' ? 'strength' : 'field and boundary') });
  }
  return out;
}

// ---- Placing a package on a card ----------------------------------------------------

export interface PlaceResult {
  checks: string[];
}

// Replace the card's defense with a package, each position on the side its
// rule picks for this formation and ball spot.
export function placePackage(card: Draft<Card> | Card, roster: Position[], pkg: PackageId, ruleset: Ruleset, resolved: Record<string, string>): PlaceResult {
  const checks: string[] = [];
  const lim = fieldLimits(card.hash, ruleset);
  const placed = new Map<string, Player>();
  const players: Player[] = [];
  for (const pos of inPackage(roster, pkg)) {
    const spot = pos.spots[pkg]!;
    const sign = ruleSign(pos.rule, card.hash, card);
    const x = Math.min(lim.max - 1.5, Math.max(lim.min + 1.5, spot.out * sign));
    const p: Player = { id: id(), side: 'D', label: pos.letter, shape: 'letter', x, y: spot.depth, role: pos.id };
    placed.set(pos.id, p);
    players.push(p);
  }
  // Two that should split the field but landed on the same side.
  for (const [ia, ib] of PAIRS) {
    const a = placed.get(ia);
    const b = placed.get(ib);
    const pa = roster.find((r) => r.id === ia);
    const pb = roster.find((r) => r.id === ib);
    if (!a || !b || !pa || !pb || Math.sign(a.x) !== Math.sign(b.x)) continue;
    const winner = resolved[pairKey(pa, pb)];
    if (winner) {
      const loser = winner === pa.id ? b : a;
      loser.x = -loser.x;
    } else checks.push(`The ${pa.ours} and the ${pb.ours} both went to the same side. Set whose rule wins in Defensive Identification.`);
  }
  const gone = new Set(card.players.filter((p) => p.side === 'D').map((p) => p.id));
  card.players = [...card.players.filter((p) => p.side !== 'D'), ...players];
  card.paths = card.paths.filter((p) => !(p.ownerId && gone.has(p.ownerId)));
  for (const n of card.notes) if (n.anchorId && gone.has(n.anchorId)) n.anchorId = null;
  if (card.looks) delete card.looks.D;
  return { checks };
}

// Re-run the side rules for the defenders already on a card (after a hash or
// formation change), keeping their depth and distance from the ball.
export function realign(card: Draft<Card>, roster: Position[]): number {
  let moved = 0;
  for (const p of card.players) {
    const pos = p.role ? roster.find((r) => r.id === p.role) : undefined;
    if (!pos || pos.rule === 'middle') continue;
    const sign = ruleSign(pos.rule, card.hash, card);
    if (Math.sign(p.x) !== sign && Math.abs(p.x) > 0.3) {
      // Mirror him across the ball, with his paths and notes.
      p.x = -p.x;
      for (const pa of card.paths) if (pa.ownerId === p.id) pa.points = pa.points.map((q) => ({ x: -q.x, y: q.y }));
      for (const n of card.notes) if (n.anchorId === p.id) n.x = -n.x;
      moved++;
    }
  }
  return moved;
}

// Keep receivers on the field. A split that would put a player within
// `margin` yards of the sideline is cut down (boundary X goes to the numbers),
// and his routes and notes move with him. Returns how many moved.
export function fitSplits(card: Draft<Card> | Card, ruleset: Ruleset, margin = 4): number {
  const lim = fieldLimits(card.hash, ruleset);
  const lo = lim.min + margin;
  const hi = lim.max - margin;
  let moved = 0;
  for (const p of card.players) {
    if (p.side !== 'O') continue;
    const x = Math.min(hi, Math.max(lo, p.x));
    if (x === p.x) continue;
    const dx = x - p.x;
    p.x = x;
    for (const pa of card.paths) if (pa.ownerId === p.id) pa.points = pa.points.map((q) => ({ x: q.x + dx, y: q.y }));
    for (const n of card.notes) if (n.anchorId === p.id) n.x += dx;
    moved++;
  }
  return moved;
}
