import { useStore, type Nav } from '../store';
import type { Card } from '../model/types';
import { latest, normalize, applyVersionTo } from '../model/looks';

// Cards filed under a week / unit / day, in script order.
export function cardsFor(cards: Card[], nav: Pick<Nav, 'week' | 'unit' | 'day' | 'kind'>): Card[] {
  return sortScript(
    cards.filter((c) => c.weekId === nav.week && (c.side ?? 'offense') === nav.unit && c.day === nav.day && (nav.kind === 'install' ? c.mode === 'install' : c.mode !== 'install')),
  );
}

const num = (s: string) => {
  const n = parseFloat(s);
  return Number.isNaN(n) ? Infinity : n;
};
export function sortScript(cards: Card[]): Card[] {
  return [...cards].sort((a, b) => num(a.period) - num(b.period) || num(a.playNo) - num(b.playNo) || a.playNo.localeCompare(b.playNo));
}

export function useDayCards(): Card[] {
  const cards = useStore((s) => s.cards);
  const nav = useStore((s) => s.nav);
  return cardsFor(cards, nav);
}

// ---- Questions -----------------------------------------------------------------
// Only things the app could not work out on its own: a missing front, and
// anything flagged on a card. Generic football words never become questions.

export interface Option {
  label: string;
  primary?: boolean;
  run: () => void;
}
export interface Question {
  key: string;
  card: Card;
  ask: string;
  heard?: string;
  options: Option[];
}

const GENERIC_FRONTS = ['Over', 'Under', 'Bear'];

export function questionsFor(dayCards: Card[]): Question[] {
  const st = useStore.getState();
  const out: Question[] = [];
  dayCards.forEach((c, i) => {
    // Defense call starts with "?": the front wasn't given.
    if (/^\s*\?/.test(c.defense)) {
      const prev = dayCards[i - 1];
      const prevFront = prev?.defense.split('·')[0].trim();
      const fronts = [...new Set([...st.looks.filter((l) => l.side === 'D').map((l) => l.name), ...GENERIC_FRONTS])].slice(0, 5);
      const setFront = (front: string) => {
        const look = st.looks.find((l) => l.side === 'D' && [l.name, ...l.aliases].some((n) => normalize(n) === normalize(front)));
        st.commitCards([c.id], (d) => {
          d.defense = d.defense.replace(/^\s*\?/, front);
          if (look) applyVersionTo(d, look, latest(look));
        });
        st.toast(`Play ${c.playNo}: ${front}${look ? ' (your saved look)' : ''}.`, 'good');
      };
      out.push({
        key: `front:${c.id}`,
        card: c,
        ask: 'No front was given. Which front?',
        heard: c.source,
        options: [
          ...fronts.map((f) => ({ label: f, run: () => setFront(f) })),
          ...(prevFront && !prevFront.startsWith('?') ? [{ label: `Same as Play ${prev.playNo} (${prevFront})`, run: () => setFront(prevFront) }] : []),
        ],
      });
    }
    (c.checks ?? []).forEach((check, ci) => {
      const drop = (msg: string) => {
        st.commitCards([c.id], (d) => {
          d.checks = (d.checks ?? []).filter((_, k) => k !== ci);
        });
        st.toast(msg, 'good');
      };
      out.push({
        key: `check:${c.id}:${ci}:${check}`,
        card: c,
        ask: check,
        heard: c.source,
        options: [
          { label: 'It’s right', run: () => drop('Kept as is. I won’t flag this one again.') },
          {
            label: 'Fix it on the card',
            primary: true,
            run: () => {
              st.setActive(c.id);
              location.hash = 'review';
            },
          },
        ],
      });
    });
  });
  return out;
}

// Text to drop into the fix bar the next time the Review screen opens.
let pendingFix = '';
export const setPendingFix = (t: string) => {
  pendingFix = t;
};
export const takePendingFix = () => {
  const t = pendingFix;
  pendingFix = '';
  return t;
};
