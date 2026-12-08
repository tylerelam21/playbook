import { useStore } from '../../store';
import { dayLabel } from '../../model/season';
import { questionsFor, useDayCards } from '../data';

const COUNT = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten'];

export function Questions() {
  const day = useDayCards();
  const nav = useStore((s) => s.nav);
  useStore((s) => s.cards); // re-render as answers change cards
  const qs = questionsFor(day);
  const clear = day.length - new Set(qs.map((q) => q.card.id)).size;
  const n = qs.length;
  return (
    <div style={{ maxWidth: 800, margin: '0 auto', display: 'flex', flexDirection: 'column', gap: 28 }}>
      <div>
        <a href="#schedule">← Schedule</a>
        <div style={{ color: 'var(--green)', fontWeight: 600, marginTop: 8 }}>
          {day.length} card{day.length === 1 ? '' : 's'} on {dayLabel(nav.week, nav.day)} · {clear} with nothing to ask
        </div>
        <h1>
          {n === 0 ? (
            <>
              All set. <i>Nothing left to ask.</i>
            </>
          ) : (
            <>
              {COUNT[n] ?? n} thing{n === 1 ? '' : 's'} I couldn’t <i>figure out</i>
            </>
          )}
        </h1>
        <p className="lede">Tap an answer, or skip and fix it on the card.</p>
      </div>
      {qs.map((q) => (
        <section key={q.key} className="q">
          <div>
            <span className="serif" style={{ fontSize: 32, lineHeight: 1 }}>
              Play {q.card.playNo || '—'}
            </span>{' '}
            <span className="label" style={{ marginLeft: 10 }}>
              {q.card.play} vs {q.card.defense.replace(/^\s*\?\s*·?\s*/, '')}
            </span>
          </div>
          <div style={{ fontSize: 20, fontWeight: 600 }}>{q.ask}</div>
          {q.heard && <div style={{ color: 'var(--body)', fontStyle: 'italic' }}>You said {q.heard}</div>}
          <div className="opts">
            {q.options.map((o) => (
              <button key={o.label} className="opt" onClick={o.run}>
                {o.label}
              </button>
            ))}
          </div>
        </section>
      ))}
      <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center', paddingTop: 20, borderTop: '1px solid var(--line)' }}>
        <a href="#review">{n ? 'Skip, I’ll fix them on the cards' : 'Back to the cards'}</a>
        <a className="cta" href="#review">
          Review cards
        </a>
      </div>
    </div>
  );
}
