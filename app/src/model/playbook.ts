import type { Unit } from './types';

// ---- Templates -----------------------------------------------------------------
// The layout each unit prints. Card drawings are the same; the page around
// them changes.

export type ScoutTemplate = 'standard' | 'half' | 'big';
export type InstallTemplate = 'page' | 'two' | 'deck';
export interface UnitTemplates {
  scout: ScoutTemplate;
  install: InstallTemplate;
}

export const SCOUT_TEMPLATES: { id: ScoutTemplate; name: string; d: string }[] = [
  { id: 'standard', name: 'GA Draw standard', d: 'One card per letter page, landscape.' },
  { id: 'half', name: 'Half page', d: 'Two cards per sheet. Good for clipboards.' },
  { id: 'big', name: 'Big print', d: 'Extra-large letters for reading from a few yards away.' },
];
export const INSTALL_TEMPLATES: { id: InstallTemplate; name: string; d: string }[] = [
  { id: 'page', name: 'Install page', d: 'One play per page with coaching points under it.' },
  { id: 'deck', name: 'Slide deck', d: '16:9 slides for the meeting room projector.' },
  { id: 'two', name: 'Two-up', d: 'Two plays per page for player binders.' },
];

export const defaultTemplates = (): Record<Unit, UnitTemplates> => ({
  offense: { scout: 'standard', install: 'page' },
  defense: { scout: 'standard', install: 'page' },
  special: { scout: 'half', install: 'deck' },
});

export function templateName(t: UnitTemplates, kind: 'scout' | 'install') {
  return kind === 'scout' ? SCOUT_TEMPLATES.find((x) => x.id === t.scout)!.name : INSTALL_TEMPLATES.find((x) => x.id === t.install)!.name;
}

// What a template means for the printed file.
export function printLayout(t: UnitTemplates, kind: 'scout' | 'install') {
  if (kind === 'scout') return { perPage: t.scout === 'half' ? 2 : 1, big: t.scout === 'big', deck: false } as const;
  return { perPage: t.install === 'two' ? 2 : 1, big: false, deck: t.install === 'deck' } as const;
}

// ---- Playbook and identification terms ---------------------------------------------
// Our names, in our words. The interpreter gets them as a glossary so "Roy"
// or "Chop" mean what this staff means.

export interface Term {
  id: string;
  name: string;
  note: string;
}
export interface TermGroup {
  id: string;
  title: string;
  hint: string; // what goes here, shown when empty
  terms: Term[];
}
export type BookId = 'offense' | 'defense' | 'special' | 'off-id';

let n = 0;
const t = (name: string, note = ''): Term => ({ id: `t${++n}`, name, note });

export function defaultBooks(): Record<BookId, TermGroup[]> {
  return {
    offense: [
      { id: 'formations', title: 'Formations', hint: 'Roy, Rich, Rock…', terms: [t('Roy', '3x1, Y attached'), t('Rich', '2x2, Y right'), t('Rock', '3x1 trips right'), t('Lead', 'I-formation, two backs')] },
      { id: 'motions', title: 'Motions & shifts', hint: 'Jet, orbit, zip…', terms: [t('Jet', 'Fast motion across the formation at the snap'), t('Zip', 'Receiver motions in toward the ball')] },
      { id: 'runs', title: 'Run plays', hint: '22 Power, 11 Bang…', terms: [t('22 Power', 'Power to the 2 hole'), t('11 Bang', 'Quick hitter, A gap')] },
      { id: 'passes', title: 'Pass plays', hint: '63 Sail…', terms: [t('63 Sail', 'Three-level flood to the field')] },
    ],
    defense: [
      { id: 'fronts', title: 'Fronts', hint: 'Over, Under, Bear…', terms: [t('Over', '4-3, 3 tech to the strength'), t('Under', '4-3, 3 tech to the weak side'), t('Bear', '3, 0 and 3 tech, both guards and center covered')] },
      { id: 'coverages', title: 'Coverages', hint: 'Cover 1, 3, 4…', terms: [t('Cover 1', 'Man free'), t('Cover 3', 'Three deep, four under'), t('Cover 4', 'Quarters')] },
      { id: 'pressures', title: 'Pressures', hint: 'Sam Fire, Chop…', terms: [t('Sam Fire', 'Sam blitzes the D gap'), t('Chop', 'Sam and Mike A-gap pressure')] },
      { id: 'stunts', title: 'Stunts', hint: 'Tex, Ex…', terms: [t('Tex', 'Tackle goes first, end loops inside')] },
    ],
    special: [
      { id: 'punt', title: 'Punt', hint: 'Spread punt, rugby…', terms: [t('Spread punt'), t('Safe', 'Punt safe, all 11 block')] },
      { id: 'kickoff', title: 'Kickoff', hint: 'Deep, squib, onside…', terms: [t('Deep'), t('Squib'), t('Onside left'), t('Onside right')] },
      { id: 'returns', title: 'Returns', hint: 'Middle, left, right…', terms: [t('Middle return'), t('Block', 'Punt block, all out')] },
      { id: 'fg', title: 'Field goal', hint: 'Field goal, fake…', terms: [t('Field goal'), t('Fake', 'Holder run')] },
    ],
    'off-id': [
      { id: 'personnel', title: 'Personnel', hint: '10, 11, 12…', terms: [t('11', '1 back, 1 tight end'), t('12', '1 back, 2 tight ends'), t('21', '2 backs, 1 tight end'), t('10', '1 back, 4 receivers')] },
      { id: 'formations', title: 'Formations', hint: 'Trips, Deuce, Empty…', terms: [t('Trips', '3x1'), t('Deuce', '2x2'), t('Empty', 'No back')] },
      { id: 'motions', title: 'Motions', hint: 'Jet, orbit, return…', terms: [t('Jet'), t('Orbit', 'Back of the backfield motion')] },
      { id: 'plays', title: 'Plays', hint: 'Inside zone, mesh, sail…', terms: [t('Inside zone'), t('Power'), t('Mesh'), t('Sail')] },
    ],
  };
}

export const BOOK_TITLE: Record<BookId, string> = { offense: 'Our Playbook', defense: 'Our Playbook', special: 'Our Playbook', 'off-id': 'Offensive Identification' };

// Flatten every term into short lines for the interpreter.
export function glossary(books: Record<BookId, TermGroup[]>): string[] {
  return (Object.keys(books) as BookId[]).flatMap((b) => books[b].flatMap((g) => g.terms.filter((x) => x.name.trim()).map((x) => `${x.name}${x.note ? `: ${x.note}` : ''} (${g.title.toLowerCase()})`)));
}

// ---- Scouting notes ------------------------------------------------------------------
// What the coach knows about this week's opponent, per unit. Typed for now;
// reading an uploaded scout report comes with accounts.
export interface ScoutNote {
  k: string;
  v: string;
}
export const scoutKey = (week: string, unit: Unit) => `${week}|${unit}`;
export function defaultScouting(): Record<string, ScoutNote[]> {
  return {
    'w9|offense': [
      { k: 'Base', v: 'Over front, Cover 3 sky. Corners at 7, inside leverage.' },
      { k: 'Pressure', v: 'Sam fire to the strength on early downs.' },
      { k: 'Run fits', v: 'Mike fits the A gap.' },
    ],
    'w9|defense': [
      { k: 'Base', v: '11 personnel, trips to the field.' },
      { k: 'Run game', v: 'Inside zone and power from the gun.' },
      { k: 'Pass game', v: 'Sail and mesh on third down.' },
    ],
  };
}
