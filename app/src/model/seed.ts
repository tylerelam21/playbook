import type { Card, Hash, PlayPath } from './types';
import { OFFENSE_LOOKS, blankCard, id } from './samples';
import { defaultRoster, fitSplits, placePackage, type Position } from './team';
import { buildSpecial, formationKey, formationPlayers } from './special';

// The sample packet from the GA Draw prototype: Week 9 vs Falcons, Wednesday
// offense scout cards, periods 2-3. Clearly sample data; a new staff can
// delete it.

interface SeedPlay {
  per: number;
  num: number;
  play: string;
  def: string;
  spot: Hash;
  checks: string[];
  heard: string;
}

const PLAYS: SeedPlay[] = [
  { per: 2, num: 1, play: 'Lead 22 Power', def: 'Under · Cov 1', spot: 'M', checks: [], heard: '“Play 1, Lead 22 Power versus Under, Cover 1, middle of the field.”' },
  { per: 2, num: 2, play: 'Rich 11 Bang', def: 'Over · Cov 3', spot: 'R', checks: [], heard: '“Rich 11 Bang, Over, Cover 3.”' },
  { per: 2, num: 3, play: 'Rock 63 Sail', def: 'Over · Cov 4', spot: 'LM', checks: [], heard: '“Rock 63 Sail, Over, quarters.”' },
  { per: 2, num: 4, play: 'Roy 11 Bang', def: '? · 4 Steal', spot: 'L', checks: [], heard: '“Play 4, Roy 11 Bang versus 4 Steal, corners pressed.”' },
  { per: 2, num: 5, play: 'Lead 22 Power', def: 'Bear · Cov 1', spot: 'RM', checks: ['Mike and the Tackle both fit the strong A gap.'], heard: '“Bear front, Mike fills, Cover 1.”' },
  { per: 2, num: 6, play: 'Roy 11 Bang', def: 'Over · Chop', spot: 'M', checks: [], heard: '“Over, Chop.”' },
  {
    per: 3,
    num: 7,
    play: 'Roy 11 Bang',
    def: 'Over · Cov 3 · Sam Fire · Tex',
    spot: 'L',
    checks: ['Hash: you said “left,” so it’s set to L. Switch to LM if you meant left middle.'],
    heard: '“Period 3, play 7, Roy 11 Bang versus Over, Cover 3, Sam fire, tackle goes first on the tex. Corners at 7, inside leverage.”',
  },
  { per: 3, num: 8, play: 'Roy 11 Bang', def: 'Over · Cov 3 · Will Fire', spot: 'LM', checks: [], heard: 'Typed: “Play 8: same as 7 but Will fires instead of Sam.”' },
  { per: 3, num: 9, play: 'Rock 63 Sail', def: 'Cov 4 · Tex', spot: 'M', checks: ['Two defenders in the weak B gap after the tex: End and Will.'], heard: '“Tex up front, Cover 4 behind it.”' },
  { per: 3, num: 10, play: 'Rich 11 Bang', def: 'Under · Cov 2', spot: 'R', checks: [], heard: '“Rich 11 Bang, Under, Cover 2.”' },
];

const FORMATION: Record<string, string> = { Lead: 'o-i', Rich: 'o-2x2', Rock: 'o-3x1', Roy: 'o-pistol' };

const path = (ownerId: string, purpose: PlayPath['purpose'], points: { x: number; y: number }[], o: Partial<PlayPath> = {}): PlayPath => ({
  id: id(),
  ownerId,
  purpose,
  points,
  line: 'solid',
  end: 'arrow',
  ink: purpose === 'rush' ? 'red' : 'blue',
  curved: points.length > 1,
  ...o,
});

export function seedCards(roster: Position[] = defaultRoster()): Card[] {
  return PLAYS.map((sp, i) => {
    const look = OFFENSE_LOOKS.find((l) => l.key === FORMATION[sp.play.split(' ')[0]]) ?? OFFENSE_LOOKS[0];
    const card: Card = {
      ...blankCard(String(sp.num)),
      period: String(sp.per),
      play: sp.play,
      defense: sp.def,
      hash: sp.spot,
      players: look.build(),
      weekId: 'w9',
      side: 'offense',
      day: 'Wed',
      source: sp.heard,
      checks: [...sp.checks],
      updatedAt: Date.now() - i,
    };
    placePackage(card, roster, 'base', 'college', {});
    fitSplits(card, 'college');
    // Play 7: draw the tex stunt, the Sam fire and the Mike's run fit.
    if (sp.num === 7) {
      const by = (role: string) => card.players.find((p) => p.role === role)!;
      const t = by('dt');
      const e = by('de');
      const s = by('sam');
      const m = by('mike');
      t.read = 1;
      e.read = 2;
      card.paths.push(
        path(t.id, 'rush', [{ x: e.x * 0.8, y: 0.2 }], { ink: 'blue', curved: false }),
        path(e.id, 'rush', [{ x: e.x * 0.6, y: 0.9 }, { x: t.x * 0.6, y: -0.4 }], { ink: 'red', line: 'dashed' }),
        path(s.id, 'rush', [{ x: s.x * 0.9, y: -0.6 }], { ink: 'purple', curved: false }),
        path(m.id, 'other', [{ x: Math.sign(t.x) * 1.1, y: 0.6 }], { ink: 'ink', line: 'dashed', end: 'none', curved: false }),
      );
      card.teaching = { assignments: [], cues: '1. Tackle goes first, End loops inside.\nSam fires D gap on the snap.\nCorners 7 yds, inside leverage.\nMike: A-gap run fit (dotted).' };
    }
    return card;
  });
}

// Sample cards for the other units and an earlier week, so the Schedule,
// Library and Templates have something to show. Also sample data.
export function seedOther(roster: Position[] = defaultRoster()): Card[] {
  const out: Card[] = [];
  const base = (over: Partial<Card>, i: number): Card => ({ ...blankCard(over.playNo ?? ''), updatedAt: Date.now() - 100 - i, ...over });

  // Defense scout cards: the Falcons' offense against our defense.
  const D: [number, string, string, string, Hash][] = [
    [2, '1', 'Trips Rt 11 Inside Zone', 'Over · Cov 3', 'M'],
    [2, '2', 'Deuce 11 Mesh', 'Over · Cov 1', 'R'],
    [3, '3', 'Trips Lt 11 Sail', 'Under · Cov 4', 'L'],
    [3, '4', 'Pistol 21 Power', 'Bear · Cov 1', 'LM'],
  ];
  D.forEach(([per, num, play, def, spot], i) => {
    const card = base({ playNo: num, period: String(per), play, defense: def, hash: spot, weekId: 'w9', side: 'defense', day: 'Wed', source: 'Sample: from the Falcons scout report.', checks: [] }, i);
    card.players = formationPlayers(formationKey(play));
    placePackage(card, roster, 'base', 'college', {});
    fitSplits(card, 'college');
    out.push(card);
  });

  // Special teams: what each unit will see.
  const S: [string, string, string][] = [
    ['1', 'Spread punt', 'Punt return · 6 man rush'],
    ['2', 'Field goal', 'FG block · overload left'],
  ];
  S.forEach(([num, play, def], i) => {
    const card = base({ playNo: num, period: num, play, defense: def, hash: 'M', weekId: 'w9', side: 'special', day: 'Wed', checks: [] }, i + 10);
    buildSpecial(card, play);
    out.push(card);
  });

  // Last week's offense cards, for the Library.
  PLAYS.filter((p) => [1, 3, 7, 9].includes(p.num)).forEach((sp, i) => {
    const card = base({ playNo: String(i + 1), period: String(sp.per), play: sp.play, defense: sp.def.replace(/^\?\s*·\s*/, 'Over · '), hash: sp.spot, weekId: 'w8', side: 'offense', day: i % 2 ? 'Thu' : 'Tue', status: 'ready', checks: [] }, i + 20);
    card.players = (OFFENSE_LOOKS.find((l) => l.key === FORMATION[sp.play.split(' ')[0]]) ?? OFFENSE_LOOKS[0]).build();
    placePackage(card, roster, 'base', 'college', {});
    fitSplits(card, 'college');
    out.push(card);
  });
  return out;
}
