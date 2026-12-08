import { useMemo, useState } from 'react';
import { useStore } from '../../store';
import type { Card, Day, Unit } from '../../model/types';
import { DAYS, UNIT_NAME, allWeeks, dayLabel, dayShort } from '../../model/season';
import { CardSvg } from '../../render/CardSvg';
import { THEMES } from '../../render/themes';
import { sortScript } from '../data';
import { go } from '../Shell';

type Kind = 'all' | 'scout' | 'install';

export function Library({ unit }: { unit: Unit }) {
  const { cards, season, currentWeek, nav, workspace, setNav, setActive, copyCardsTo, toast } = useStore();
  const [q, setQ] = useState('');
  const [kind, setKind] = useState<Kind>('all');
  const [toDay, setToDay] = useState<Day>(nav.day);
  const weeks = allWeeks(season);
  const order = new Map(weeks.map((w, i) => [w.id, i]));
  const weekOf = (c: Card) => weeks.find((w) => w.id === c.weekId);
  const cur = weeks.find((w) => w.id === currentWeek);

  const where = (c: Card) => {
    const w = weekOf(c);
    return [w ? `${w.label} ${w.opp}` : 'No week', c.day ? dayLabel(c.weekId ?? '', c.day) : null, c.period ? `P${c.period}` : null].filter(Boolean).join(' · ');
  };

  const results = useMemo(() => {
    const words = q.toLowerCase().split(/\s+/).filter(Boolean);
    const mine = cards.filter((c) => (c.side ?? 'offense') === unit && (kind === 'all' || (kind === 'install' ? c.mode === 'install' : c.mode !== 'install')));
    const hits = mine.filter((c) => {
      if (!words.length) return true;
      const hay = `${c.play} ${c.defense} ${c.playNo} ${where(c)} ${c.mode === 'install' ? 'install' : 'scout'}`.toLowerCase();
      return words.every((w) => hay.includes(w));
    });
    // Newest week first, then script order.
    return [...new Set(hits.map((c) => c.weekId))]
      .sort((a, b) => (order.get(b ?? '') ?? -1) - (order.get(a ?? '') ?? -1))
      .flatMap((wid) => sortScript(hits.filter((c) => c.weekId === wid)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cards, q, kind, unit, season]);

  const open = (c: Card) => {
    setNav({ week: c.weekId ?? nav.week, unit, day: c.day ?? nav.day, kind: c.mode === 'install' ? 'install' : 'scout', folder: null });
    setActive(c.id);
    go('review');
  };
  const copy = (c: Card) => {
    if (!cur) return;
    const [nid] = copyCardsTo([c.id], { week: cur.id, unit, day: toDay });
    toast(`Copied Play ${c.playNo || '—'} to ${cur.label} · ${dayLabel(cur.id, toDay)}. It’s a draft until you review it.`, 'good');
    return nid;
  };

  return (
    <>
      <div className="label">{UNIT_NAME[unit]} · Library</div>
      <h1>Library</h1>
      <p className="lede">Every {UNIT_NAME[unit].toLowerCase()} scout card and install you’ve made, from every week. Search by play, front, coverage or opponent.</p>
      <div className="row" style={{ alignItems: 'center', marginTop: 26, gap: 14 }}>
        <input type="text" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search: Sam Fire, Cover 3, Falcons…" aria-label="Search the library" style={{ flex: '1 1 320px' }} />
        <div className="seg" role="group" aria-label="Show">
          {(
            [
              ['all', 'All'],
              ['scout', 'Scout cards'],
              ['install', 'Installs'],
            ] as const
          ).map(([k, l]) => (
            <button key={k} aria-pressed={kind === k} onClick={() => setKind(k)}>
              {l}
            </button>
          ))}
        </div>
      </div>
      {cur && (
        <div className="row" style={{ alignItems: 'center', gap: 10, marginTop: 14 }}>
          <span className="label">Copy goes to {cur.label} {cur.opp},</span>
          <select aria-label="Day to copy to" value={toDay} onChange={(e) => setToDay(e.target.value as Day)} style={{ width: 'auto', minHeight: 36, padding: '4px 10px', fontSize: 15 }}>
            {DAYS.map((d) => (
              <option key={d} value={d}>
                {dayShort(cur.id, d)}
              </option>
            ))}
          </select>
        </div>
      )}
      <div style={{ marginTop: 22 }}>
        <p className="label" style={{ margin: '0 0 12px' }}>
          {results.length} {results.length === 1 ? 'result' : 'results'}
        </p>
        {results.length ? (
          <div className="cardgrid" style={{ gridTemplateColumns: 'repeat(auto-fill,minmax(200px,1fr))' }}>
            {results.map((c) => (
              <div key={c.id} style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                <button onClick={() => open(c)} style={{ border: 0, padding: 0, background: 'none', textAlign: 'left', cursor: 'pointer' }} aria-label={`Open Play ${c.playNo}, ${c.play}`}>
                  <div className="thumbcard">
                    <CardSvg card={c} theme={THEMES.print} ruleset={workspace.ruleset} />
                  </div>
                </button>
                <div style={{ fontSize: 14 }}>
                  <b>{c.play || 'No play call'}</b> {c.mode === 'install' && <span className="tag">Install</span>}
                  <br />
                  <span className="label">{c.defense}</span>
                  <br />
                  <span className="label">{where(c)}</span>
                </div>
                {cur && (
                  <button className="link" style={{ alignSelf: 'flex-start', padding: 0, fontSize: 14 }} onClick={() => copy(c)}>
                    Copy to {cur.label} · {dayShort(cur.id, toDay)}
                  </button>
                )}
              </div>
            ))}
          </div>
        ) : (
          <p style={{ color: 'var(--body)' }}>{q ? `Nothing matches “${q}”. Try a play name, a front or a week.` : `No ${UNIT_NAME[unit].toLowerCase()} cards yet. They show up here as you make them.`}</p>
        )}
      </div>
    </>
  );
}
