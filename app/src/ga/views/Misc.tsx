import { useState } from 'react';
import { useStore } from '../../store';
import { MENUS } from '../Shell';
import { useAccount } from '../../cloud/account';

export function Welcome() {
  const { team, setTeam } = useStore();
  const configured = useAccount((s) => s.configured);
  const [staff, setStaff] = useState(team.staff);
  const [coach, setCoach] = useState(team.coach === 'Coach' ? '' : team.coach);
  const finish = (to: string) => {
    setTeam({ staff: staff.trim(), coach: coach.trim() || 'Coach', setUp: true });
    location.hash = to;
  };
  return (
    <div style={{ maxWidth: 760, margin: '0 auto', display: 'flex', flexDirection: 'column', gap: 40 }}>
      <div>
        <h1 style={{ fontSize: 'clamp(48px,7vw,80px)' }}>
          Welcome, <i>Coach.</i>
        </h1>
        <p className="lede">Three quick things, then you can make your first card.</p>
        {configured && (
          <p style={{ margin: '12px 0 0' }}>
            Already on a staff? <a href="#sign-in">Sign in</a> and your staff’s cards open.
          </p>
        )}
      </div>
      <section>
        <div className="sect">
          <h2>1 · Your staff</h2>
        </div>
        <div className="row" style={{ paddingTop: 14 }}>
          <div style={{ flex: '2 1 260px' }}>
            <label htmlFor="staff" style={{ display: 'block', fontWeight: 600, marginBottom: 6 }}>
              Staff or school name
            </label>
            <input type="text" id="staff" placeholder="e.g. Grady Football" value={staff} onChange={(e) => setStaff(e.target.value)} />
          </div>
          <div style={{ flex: '1 1 200px' }}>
            <label htmlFor="coach" style={{ display: 'block', fontWeight: 600, marginBottom: 6 }}>
              Your name
            </label>
            <input type="text" id="coach" placeholder="e.g. Nick Sproles" value={coach} onChange={(e) => setCoach(e.target.value)} />
          </div>
          <div style={{ flex: '1 1 220px' }}>
            <div style={{ fontWeight: 600, marginBottom: 6 }}>Level</div>
            <div className="seg" role="group" aria-label="Level">
              <button aria-pressed={team.level === 'hs'} onClick={() => setTeam({ level: 'hs' })}>
                High school
              </button>
              <button aria-pressed={team.level === 'college'} onClick={() => setTeam({ level: 'college' })}>
                College
              </button>
            </div>
            <p className="label" style={{ margin: '6px 0 0' }}>
              Sets where the hash marks are.
            </p>
          </div>
        </div>
      </section>
      <section>
        <div className="sect">
          <h2>2 · Make the cards look like yours</h2>
        </div>
        <div className="row" style={{ paddingTop: 14 }}>
          <div className="panel" style={{ flex: '1 1 280px', border: '2px solid var(--green)' }}>
            <b style={{ fontSize: 17 }}>Use the standard card</b>
            <p className="label" style={{ margin: '6px 0 0', fontSize: 15 }}>
              Header: Play #, Period, Play, Defense, Hash. One card per letter page, landscape.
            </p>
          </div>
          <div className="panel later" style={{ flex: '1 1 280px' }}>
            <b style={{ fontSize: 17 }}>
              Upload one of your cards <span className="later-chip">Coming soon</span>
            </b>
            <p className="label" style={{ margin: '6px 0 0', fontSize: 15 }}>
              A Visio, PowerPoint or PDF card your staff already uses. We’ll copy the header, symbols and fonts.
            </p>
          </div>
        </div>
      </section>
      <section>
        <div className="sect">
          <h2>3 · Your terminology</h2>
        </div>
        <p style={{ color: 'var(--body)' }}>Generic football terms work right away: 3x1, 2x2, Over, Cover 3, Sam, Mike, Will. Set up your names now, or start and fix cards as you go.</p>
        <div className="row" style={{ alignItems: 'center' }}>
          <button className="cta" onClick={() => finish('schedule')}>
            Start making cards
          </button>
          <button className="link" onClick={() => finish('def-id')}>
            Set up our names first
          </button>
        </div>
        <p className="label">The sample week (Week 9 vs Falcons) is there to explore. Delete or change anything.</p>
      </section>
    </div>
  );
}

const FAQ: [string, string][] = [
  ['How do I make my first cards?', 'Open the Schedule, pick the day and period, and tap Add a script. Paste the practice script from your spreadsheet, and optionally say or type what changes on the cards. Then review each card and print.'],
  ['Do I have to set up our names first?', 'No. Generic terms like 3x1, Over and Cover 3 work right away. Set your position names and letters in Defensive Identification whenever you like; every card that uses a position updates.'],
  ['How do I fix a card?', 'On Review, type or hold the mic and say the change, like “Will to a 30” or “corners press”. You see the change on the card before you apply it, and undo always works. You can also drag players and draw lines directly.'],
  ['Our printer is black and white.', 'Pick Black & white on the print screen. Lines keep their solid, dashed and wavy styles and the read numbers stay, so you can still tell who goes first.'],
  ['Can I edit cards in PowerPoint?', 'Yes. Every player and line comes out as its own shape. Changes you make in PowerPoint don’t come back into GA Draw.'],
  ['Where are my cards saved?', 'If you’re signed in to a staff, in your staff’s account: every coach on the staff sees the same cards, on any computer or tablet, and changes show up for the others within seconds. If you aren’t signed in, they’re saved in this browser on this computer.'],
];

export function Help() {
  return (
    <>
      <div className="label">Help</div>
      <h1>
        How can we <i>help?</i>
      </h1>
      <p className="lede">Quick answers to the common questions.</p>
      <div className="row" style={{ gap: 48, alignItems: 'flex-start', marginTop: 36 }}>
        <section style={{ flex: '1 1 420px' }}>
          <div className="sect">
            <h2>Common questions</h2>
          </div>
          {FAQ.map(([q, a]) => (
            <details key={q} style={{ borderBottom: '1px solid var(--line)', padding: '6px 0' }}>
              <summary style={{ cursor: 'pointer', fontWeight: 600, fontSize: 17, minHeight: 44, display: 'flex', alignItems: 'center' }}>{q}</summary>
              <p style={{ color: 'var(--body)', margin: '0 0 14px' }}>{a}</p>
            </details>
          ))}
        </section>
        <section style={{ flex: '1 1 380px' }}>
          <div className="sect">
            <h2>Contact us</h2>
          </div>
          <p style={{ color: 'var(--body)' }}>A contact form that reaches a real person is coming soon. Until then, tell your GA Draw contact what happened, with the play number if it’s about a card.</p>
        </section>
      </div>
    </>
  );
}

export function Later({ route }: { route: string }) {
  const key = route.replace(/^later\//, '');
  const item = Object.values(MENUS)
    .flatMap((m) => m.items.map((it) => ({ ...it, unit: m.label })))
    .find((it) => it.href === route);
  return (
    <>
      <div className="label">{item?.unit ?? 'GA Draw'}</div>
      <h1>{item?.title ?? key}</h1>
      <p className="lede">{item?.desc}</p>
      <div className="later-band">
        <div style={{ flex: '1 1 260px' }}>
          <div className="label">Coming in a later update</div>
          <div className="serif" style={{ fontSize: 32, lineHeight: 1.05, marginTop: 6 }}>
            Not built yet
          </div>
        </div>
        <div style={{ flex: '2 1 400px', color: '#D5DBE1' }}>
          <p style={{ margin: 0 }}>This screen is part of the next phase. Everything you need for this week’s cards works now: the Schedule, Defensive Identification, Review and Print.</p>
          <p style={{ margin: '12px 0 0' }}>
            <a href="#schedule">Back to the Schedule</a>
          </p>
        </div>
      </div>
    </>
  );
}
