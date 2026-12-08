import { useEffect, useState, useSyncExternalStore } from 'react';
import { useStore } from '../store';
import type { Unit } from '../model/types';
import { allWeeks } from '../model/season';
import { myEmail, signOut, useAccount } from '../cloud/account';
import { useSync } from '../cloud/sync';
import { SYNC_TEXT } from './views/Account';

// ---- Hash routing (same URLs as the prototype: #schedule, #review, …) ------

const subscribe = (cb: () => void) => {
  window.addEventListener('hashchange', cb);
  return () => window.removeEventListener('hashchange', cb);
};
export function useRoute(): string {
  return useSyncExternalStore(subscribe, () => location.hash.slice(1) || 'schedule');
}
export const go = (route: string) => {
  if (location.hash.slice(1) === route) window.dispatchEvent(new HashChangeEvent('hashchange'));
  else location.hash = route;
};

// ---- Menus --------------------------------------------------------------------

export interface MenuItem {
  title: string;
  desc: string;
  href: string;
  later?: boolean; // not built yet
}
export const MENUS: Record<Unit, { label: string; blurb: string; items: MenuItem[] }> = {
  offense: {
    label: 'Offense',
    blurb: 'Everything our offense practices against, and how we name it.',
    items: [
      { title: 'Installs', desc: 'Teach our plays to our players.', href: 'offense-installs' },
      { title: 'Scout Cards', desc: 'Show our offense the defense it will see.', href: 'scout-cards' },
      { title: 'Defensive Identification', desc: 'How we name fronts, coverages, blitzes and positions.', href: 'def-id' },
      { title: 'Library', desc: 'Find any card or install from any week.', href: 'offense-library' },
      { title: 'Our Playbook', desc: 'Our formations, plays and what we call them.', href: 'offense-playbook' },
      { title: 'Practice Defaults', desc: 'The periods we run each day.', href: 'offense-defaults' },
      { title: 'Templates', desc: 'The scout card and install layouts we print.', href: 'offense-templates' },
    ],
  },
  defense: {
    label: 'Defense',
    blurb: 'What our defense sees from the opponent, and how we teach it.',
    items: [
      { title: 'Installs', desc: 'Teach our fronts, coverages and pressures.', href: 'defense-installs' },
      { title: 'Scout Cards', desc: 'Show our defense the offense it will see.', href: 'defense-scout-cards' },
      { title: 'Offensive Identification', desc: 'How we name personnel, formations and plays.', href: 'off-id' },
      { title: 'Library', desc: 'Find any card or install from any week.', href: 'defense-library' },
      { title: 'Our Playbook', desc: 'Our fronts, coverages and calls.', href: 'defense-playbook' },
      { title: 'Practice Defaults', desc: 'The periods we run each day.', href: 'defense-defaults' },
      { title: 'Templates', desc: 'The scout card and install layouts we print.', href: 'defense-templates' },
    ],
  },
  special: {
    label: 'Special Teams',
    blurb: 'Kicking game installs and looks.',
    items: [
      { title: 'Installs', desc: 'Teach each unit.', href: 'special-installs' },
      { title: 'Scout Cards', desc: 'Show each unit the look it will see.', href: 'special-scout-cards' },
      { title: 'Library', desc: 'Find any card or install from any week.', href: 'special-library' },
      { title: 'Our Playbook', desc: 'Our units and calls.', href: 'special-playbook' },
      { title: 'Practice Defaults', desc: 'Which units we work each day.', href: 'special-defaults' },
      { title: 'Templates', desc: 'The layouts we print.', href: 'special-templates' },
    ],
  },
};

// Which top-level section a screen belongs to (for the underline in the bar).
export function sectionOf(route: string): string {
  if (route === 'schedule' || route === 'help') return route;
  if (route === 'def-id' || route === 'scout-cards' || route.startsWith('offense') || route.includes('offense-')) return 'offense';
  if (route.startsWith('defense') || route.includes('defense-') || route.includes('off-id')) return 'defense';
  if (route.startsWith('special') || route.includes('special-')) return 'special';
  return useStore.getState().nav.unit;
}

const CHEV = (
  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true">
    <path d="M6 9l6 6 6-6" />
  </svg>
);

export function TopBar({ route }: { route: string }) {
  const [menu, setMenu] = useState<Unit | null>(null);
  const team = useStore((s) => s.team);
  const season = useStore((s) => s.season);
  const currentWeek = useStore((s) => s.currentWeek);
  const sec = sectionOf(route);
  const wk = allWeeks(season).find((w) => w.id === currentWeek);
  const initials = (team.coach || 'Coach')
    .split(/\s+/)
    .map((w) => w[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  useEffect(() => setMenu(null), [route]);
  useEffect(() => {
    const key = (e: KeyboardEvent) => e.key === 'Escape' && setMenu(null);
    const click = (e: MouseEvent) => !(e.target as Element).closest('.top') && setMenu(null);
    window.addEventListener('keydown', key);
    document.addEventListener('click', click);
    return () => {
      window.removeEventListener('keydown', key);
      document.removeEventListener('click', click);
    };
  }, []);

  if (route === 'welcome')
    return (
      <header className="top">
        <div className="wrap">
          <span className="mark">
            <span className="g">GA</span>Draw
          </span>
        </div>
      </header>
    );

  const m = menu && MENUS[menu];
  return (
    <header className="top" id="top">
      <div className="wrap">
        <a className="mark" href="#schedule" aria-label="GA Draw home">
          <span className="g">GA</span>Draw
        </a>
        <nav className="nav" aria-label="Main">
          {(Object.keys(MENUS) as Unit[]).map((k) => (
            <button key={k} aria-expanded={menu === k} className={sec === k ? 'on' : ''} onClick={() => setMenu(menu === k ? null : k)}>
              {MENUS[k].label}
              {CHEV}
            </button>
          ))}
          <span className="sep" aria-hidden="true" />
          <a href="#schedule" className={sec === 'schedule' ? 'on' : ''}>
            Schedule
          </a>
          <a href="#help" className={sec === 'help' ? 'on' : ''}>
            Help
          </a>
        </nav>
        <div className="me">
          {wk && (
            <a href="#schedule">
              This week: <b>{`${wk.label} ${wk.opp}`}</b>
            </a>
          )}
          <AccountMenu initials={initials} />
        </div>
      </div>
      {m && (
        <div className="mega">
          <div className="wrap">
            <div className="intro">
              <div className="serif">{m.label}</div>
              <p className="label" style={{ fontSize: 15, margin: '10px 0 0', maxWidth: 240 }}>
                {m.blurb}
              </p>
            </div>
            <div className="items">
              {m.items.map((it) => (
                <a key={it.title} className={`mi${it.later ? ' later' : ''}`} href={`#${it.href}`}>
                  <b>
                    {it.title}
                    {it.later && <small>Coming soon</small>}
                  </b>
                  <span>{it.desc}</span>
                </a>
              ))}
            </div>
          </div>
        </div>
      )}
    </header>
  );
}

function AccountMenu({ initials }: { initials: string }) {
  const [open, setOpen] = useState(false);
  const { configured, session, teams, teamId } = useAccount();
  const sync = useSync((s) => s.status);
  const team = teams.find((t) => t.id === teamId);
  useEffect(() => {
    const close = (e: MouseEvent) => !(e.target as Element).closest('.acct') && setOpen(false);
    const key = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('click', close);
    window.addEventListener('keydown', key);
    return () => {
      document.removeEventListener('click', close);
      window.removeEventListener('keydown', key);
    };
  }, []);
  useEffect(() => {
    const shut = () => setOpen(false);
    window.addEventListener('hashchange', shut);
    return () => window.removeEventListener('hashchange', shut);
  }, []);
  return (
    <div className="acct">
      <button className="av" aria-label="Account" aria-expanded={open} onClick={() => setOpen(!open)}>
        {initials}
      </button>
      {configured && session && <span className={`sdot ${sync}`} role="img" aria-label={SYNC_TEXT[sync]} />}
      {open && (
        <div className="acct-pop" role="dialog" aria-label="Account">
          {!configured ? (
            <span>Saved in this browser. Accounts aren’t switched on yet.</span>
          ) : !session ? (
            <>
              <span>Saved in this browser only. Sign in to save to your staff and work on the same cards together.</span>
              <a href="#sign-in">Sign in</a>
            </>
          ) : (
            <>
              <span>
                <b>{team?.name || 'No staff yet'}</b>
                <br />
                <span className="label">{myEmail()}</span>
              </span>
              <span className="label" style={{ fontSize: 14 }}>
                {SYNC_TEXT[sync]}
              </span>
              <a href="#staff">{teamId ? 'Your staff and invites' : 'Set up your staff'}</a>
              <button className="link" style={{ padding: 0, alignSelf: 'flex-start' }} onClick={() => signOut()}>
                Sign out
              </button>
            </>
          )}
        </div>
      )}
    </div>
  );
}

export function Footer() {
  return (
    <footer className="foot">
      <div className="wrap">
        <span>GA Draw</span>
        <a href="#schedule">Schedule</a>
        <a href="#def-id">Defensive Identification</a>
        <a href="#review">Review</a>
        <a href="#export">Print</a>
        <a href="#help">Help</a>
      </div>
    </footer>
  );
}

export function Toasts() {
  const toasts = useStore((s) => s.toasts);
  return (
    <div className="toast-stack" role="status" aria-live="polite">
      {toasts.map((t) => (
        <div key={t.id} className={`t ${t.tone}`}>
          {t.text}
        </div>
      ))}
    </div>
  );
}
