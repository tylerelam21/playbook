import { useState } from 'react';
import { useStore } from '../../store';
import { CardSvg } from '../../render/CardSvg';
import { THEMES } from '../../render/themes';
import type { Card, Day, Unit } from '../../model/types';
import { scoutKey, type ScoutNote } from '../../model/playbook';
import { DAYS, UNIT_NAME, allWeeks, dayLabel, dayShort, isCamp, overrideKey, periodsFor, type Period, type SeasonGroup } from '../../model/season';
import { cardsFor, questionsFor } from '../data';
import { go } from '../Shell';

const KIND = { scout: { label: 'Scout Cards', one: 'scout card', many: 'scout cards' }, install: { label: 'Installs', one: 'install play', many: 'install plays' } };
const plural = (n: number, kind: 'scout' | 'install') => `${n} ${n === 1 ? KIND[kind].one : KIND[kind].many}`;

export function Thumb({ card, onOpen }: { card: Card; onOpen: () => void }) {
  const ruleset = useStore((s) => s.workspace.ruleset);
  return (
    <button onClick={onOpen} style={{ border: 0, padding: 0, background: 'none', textAlign: 'left', cursor: 'pointer' }}>
      <div className="thumbcard">
        <CardSvg card={card} theme={THEMES.print} ruleset={ruleset} />
      </div>
      <div style={{ fontSize: 14, marginTop: 6 }}>
        <b>{card.playNo || '—'}</b> · {card.play || 'No play call'}
        {(card.checks?.length || /^\s*\?/.test(card.defense)) ? <span className="dot" style={{ display: 'inline-block', marginLeft: 8 }} role="img" aria-label="Has a question" /> : null}
      </div>
    </button>
  );
}

export function PeriodEditor({ list, onChange }: { list: Period[]; onChange: (l: Period[]) => void }) {
  const set = (i: number, patch: Partial<Period>) => onChange(list.map((p, k) => (k === i ? { ...p, ...patch } : p)));
  const move = (i: number, d: number) => {
    const l = [...list];
    [l[i], l[i + d]] = [l[i + d], l[i]];
    onChange(l);
  };
  return (
    <div style={{ display: 'flex', flexDirection: 'column' }}>
      {list.map((p, i) => (
        <div key={i} style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8, padding: '10px 0', borderBottom: '1px solid var(--line)' }}>
          <span className="label" style={{ width: 20 }}>
            P
          </span>
          <input type="text" inputMode="numeric" aria-label="Period number" value={p.per} style={{ width: 64, textAlign: 'center' }} onChange={(e) => set(i, { per: parseInt(e.target.value, 10) || 0 })} />
          <input type="text" aria-label="Period name" value={p.name} style={{ flex: '1 1 180px', width: 'auto' }} onChange={(e) => set(i, { name: e.target.value })} />
          <button className="btn2" aria-label="Move up" disabled={!i} onClick={() => move(i, -1)}>
            ↑
          </button>
          <button className="btn2" aria-label="Move down" disabled={i === list.length - 1} onClick={() => move(i, 1)}>
            ↓
          </button>
          <button className="btn2" aria-label={`Remove ${p.name}`} onClick={() => onChange(list.filter((_, k) => k !== i))}>
            Remove
          </button>
        </div>
      ))}
      <div style={{ paddingTop: 12 }}>
        <button className="btn2" onClick={() => onChange([...list, { per: list.length ? Math.max(...list.map((p) => p.per || 0)) + 1 : 1, name: 'New period' }])}>
          + Add period
        </button>
      </div>
    </div>
  );
}

function SeasonList({ season, current, week, onPick }: { season: SeasonGroup[]; current: string; week: string; onPick: (id: string) => void }) {
  const setSeason = useStore((s) => s.setSeason);
  const toast = useStore((s) => s.toast);
  const [edit, setEdit] = useState(false);
  if (edit)
    return (
      <nav aria-label="Season" style={{ flex: '1 1 260px' }}>
        {season.map((g, gi) => (
          <div key={g.name}>
            <div className="grp">{g.name}</div>
            {g.weeks.map((w, wi) => (
              <div key={w.id} style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '6px 0', borderBottom: '1px solid var(--line)' }}>
                <span className="label" style={{ flex: '0 0 74px' }}>
                  {w.label}
                </span>
                <input
                  type="text"
                  aria-label={w.label}
                  value={w.opp}
                  style={{ flex: 1 }}
                  onChange={(e) => setSeason(season.map((gg, a) => (a !== gi ? gg : { ...gg, weeks: gg.weeks.map((ww, b) => (b === wi ? { ...ww, opp: e.target.value } : ww)) })))}
                />
                <button className="btn2" aria-label={`Remove ${w.label}`} onClick={() => setSeason(season.map((gg, a) => (a !== gi ? gg : { ...gg, weeks: gg.weeks.filter((_, b) => b !== wi) })))}>
                  ✕
                </button>
              </div>
            ))}
          </div>
        ))}
        <div className="row" style={{ gap: 10, paddingTop: 14 }}>
          <button
            className="btn2"
            onClick={() => {
              const last = season.length - 1;
              const reg = season[last].weeks;
              const n = reg.length ? Math.max(...reg.map((w) => parseInt(w.id.slice(1), 10) || 0)) + 1 : 1;
              setSeason(season.map((g, i) => (i === last ? { ...g, weeks: [...g.weeks, { id: `w${n}`, label: `Week ${n}`, opp: 'vs New opponent' }] } : g)));
            }}
          >
            + Add week
          </button>
          <button
            className="cta"
            style={{ minHeight: 44 }}
            onClick={() => {
              setEdit(false);
              toast('Schedule saved.', 'good');
            }}
          >
            Done
          </button>
        </div>
      </nav>
    );
  return (
    <nav aria-label="Season" style={{ flex: '1 1 260px' }}>
      {season.map((g) => (
        <div key={g.name}>
          <div className="grp">{g.name}</div>
          {g.weeks.map((w) => (
            <button key={w.id} className="wk" aria-current={w.id === week} onClick={() => onPick(w.id)}>
              <span className="w">{w.label}</span>
              <span className="x">{w.opp}</span>
              {w.id === current && (
                <span className="label" style={{ color: 'var(--green)', fontWeight: 700 }}>
                  This week
                </span>
              )}
            </button>
          ))}
        </div>
      ))}
      <button className="link" style={{ fontSize: 14 }} onClick={() => setEdit(true)}>
        Edit schedule
      </button>
    </nav>
  );
}

// What the coach knows about the opponent, for this unit. Typed for now.
function ScoutBand({ weekId, unit, opp }: { weekId: string; unit: Unit; opp: string }) {
  const { scouting, setScouting, toast } = useStore();
  const [edit, setEdit] = useState(false);
  const key = scoutKey(weekId, unit);
  const notes = scouting[key] ?? [];
  const sees = unit === 'defense' ? 'offense' : unit === 'special' ? 'kicking game' : 'defense';
  const set = (i: number, patch: Partial<ScoutNote>) => setScouting(key, notes.map((n, k) => (k === i ? { ...n, ...patch } : n)));
  return (
    <div className="later-band" style={{ marginTop: 18 }}>
      <div style={{ flex: '1 1 220px' }}>
        <div className="label">Scouting</div>
        <div className="serif" style={{ fontSize: 28, lineHeight: 1.05, marginTop: 6 }}>
          How the {opp.replace(/^vs /, '')} play {sees}
        </div>
      </div>
      <div style={{ flex: '2 1 380px' }}>
        {edit ? (
          <>
            {notes.map((n, i) => (
              <div key={i} style={{ display: 'flex', gap: 8, padding: '6px 0', flexWrap: 'wrap' }}>
                <input type="text" aria-label="Topic" value={n.k} onChange={(e) => set(i, { k: e.target.value })} style={{ flex: '0 1 130px', width: 'auto', minHeight: 38, padding: '6px 10px' }} />
                <input type="text" aria-label={`${n.k || 'Note'}`} value={n.v} onChange={(e) => set(i, { v: e.target.value })} style={{ flex: '1 1 220px', width: 'auto', minHeight: 38, padding: '6px 10px' }} />
                <button className="btn2" style={{ borderColor: '#fff', color: '#fff' }} aria-label={`Remove ${n.k}`} onClick={() => setScouting(key, notes.filter((_, k) => k !== i))}>
                  ✕
                </button>
              </div>
            ))}
            <button className="link" style={{ color: '#fff' }} onClick={() => setScouting(key, [...notes, { k: '', v: '' }])}>
              + Add a line
            </button>
          </>
        ) : notes.length ? (
          notes.map((n, i) => (
            <div key={i} style={{ display: 'flex', gap: 16, padding: '9px 0', borderTop: '1px solid #3A4049', color: '#D5DBE1' }}>
              <b style={{ flex: '0 0 90px', color: '#fff' }}>{n.k}</b>
              <span>{n.v}</span>
            </div>
          ))
        ) : (
          <p style={{ margin: 0, color: '#D5DBE1' }}>Nothing yet. Add what you know about how they line up; it helps when you describe plays.</p>
        )}
      </div>
      <div style={{ flex: '1 1 100%', display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '10px 16px', paddingTop: 14, borderTop: '1px solid #3A4049' }}>
        <button className="btn2" style={{ borderColor: '#fff', color: '#fff' }} onClick={() => setEdit(!edit)}>
          {edit ? 'Done' : notes.length ? 'Edit notes' : 'Add notes'}
        </button>
        <button className="link" style={{ color: '#B8C0C9' }} onClick={() => toast('Reading an uploaded scout report is coming in a later update. Type the key points here for now.')}>
          Upload scout report (coming soon)
        </button>
      </div>
    </div>
  );
}

export function Schedule() {
  const { season, currentWeek, nav, setNav, practice, overrides, setPeriods, cards, setActive, addCard } = useStore();
  const [editWeek, setEditWeek] = useState(false);
  const weeks = allWeeks(season);
  const wk = weeks.find((w) => w.id === nav.week) ?? weeks[0];
  if (!wk)
    return (
      <div className="empty-state">
        No weeks yet. <button className="link" onClick={() => useStore.getState().setSeason([{ name: 'Regular season', weeks: [{ id: 'w1', label: 'Week 1', opp: 'vs Opponent' }] }])}>Add the first week</button>
      </div>
    );
  const mode = practice[nav.unit].mode;
  const ps = periodsFor(practice, overrides, wk.id, nav.unit, nav.day);
  const day = cardsFor(cards, { ...nav, week: wk.id });
  const inPeriod = (p: Period) => day.filter((c) => String(c.period).trim() === String(p.per));
  const dl = dayLabel(wk.id, nav.day);
  const qs = questionsFor(day);
  const pick = (patch: Partial<typeof nav>) => {
    setEditWeek(false);
    setNav({ folder: null, ...patch });
  };
  const open = (c: Card) => {
    setActive(c.id);
    go('review');
  };
  const addHere = () => go('new-script');
  const blank = () => {
    addCard(day[day.length - 1]?.id);
    go('review');
  };

  let body: React.ReactNode;
  if (nav.folder !== null) {
    const p = mode === 'one' ? null : ps.find((x) => x.per === nav.folder) ?? ps[0];
    // Cards whose period isn't on today's list still show in the day folder.
    const list = mode === 'one' || !p ? day : inPeriod(p);
    body = (
      <>
        <div className="row" style={{ alignItems: 'center', gap: 10 }}>
          <button className="link" style={{ padding: '8px 0' }} onClick={() => setNav({ folder: null })}>
            ← {dl}
          </button>
          <span className="label">/</span>
          <b>{p ? `P${p.per} · ${p.name}` : `All ${KIND[nav.kind].many}`}</b>
        </div>
        <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center' }}>
          <h3 className="serif" style={{ fontSize: 34, margin: 0 }}>
            {plural(list.length, nav.kind)}
          </h3>
          <div className="row" style={{ alignItems: 'center', gap: 12 }}>
            <button className="cta" onClick={addHere}>
              {nav.kind === 'scout' ? 'Add a script' : 'Add install sheet'}
            </button>
            <button className="btn2" onClick={blank}>
              Blank card
            </button>
          </div>
        </div>
        {list.length ? (
          <div className="cardgrid">
            {list.map((c) => (
              <Thumb key={c.id} card={c} onOpen={() => open(c)} />
            ))}
          </div>
        ) : (
          <div className="panel">
            <p style={{ margin: 0, color: 'var(--body)' }}>Nothing here yet. Paste the practice script or describe the plays to get started.</p>
          </div>
        )}
      </>
    );
  } else if (editWeek) {
    body = (
      <>
        <div className="warnbox">
          <p>
            Changing {dl}’s {UNIT_NAME[nav.unit].toLowerCase()} periods for <b>{wk.label} only</b>. Your defaults stay the same.
          </p>
        </div>
        <PeriodEditor list={ps} onChange={(l) => setPeriods(wk.id, nav.unit, nav.day, l)} />
        <div className="row" style={{ alignItems: 'center' }}>
          <button className="cta" onClick={() => setEditWeek(false)}>
            Done
          </button>
          <button
            className="link"
            onClick={() => {
              setPeriods(wk.id, nav.unit, nav.day, null);
              setEditWeek(false);
            }}
          >
            Reset to defaults
          </button>
        </div>
      </>
    );
  } else if (mode === 'one') {
    body = (
      <div className="folders">
        <button className="folder" onClick={() => setNav({ folder: 0 })}>
          <span className="fp">{dl}</span>
          <span className="fn">All {KIND[nav.kind].many}</span>
          <span className="fc">{day.length ? plural(day.length, nav.kind) : 'Nothing yet'}</span>
        </button>
      </div>
    );
  } else {
    const stray = day.filter((c) => !ps.some((p) => String(p.per) === String(c.period).trim()));
    body = (
      <>
        <div className="folders">
          {ps.map((p) => {
            const n = inPeriod(p).length;
            return (
              <button key={`${p.per}-${p.name}`} className="folder" onClick={() => setNav({ folder: p.per })}>
                <span className="fp">P{p.per}</span>
                <span className="fn">{p.name}</span>
                <span className="fc">{n ? plural(n, nav.kind) : 'Nothing yet'}</span>
              </button>
            );
          })}
        </div>
        {stray.length > 0 && (
          <div className="warnbox">
            <p>
              {plural(stray.length, nav.kind)} {stray.length === 1 ? 'has a period' : 'have periods'} that {stray.length === 1 ? 'isn’t' : 'aren’t'} on today’s list ({[...new Set(stray.map((c) => c.period || 'blank'))].join(', ')}).
            </p>
            <button className="btn2" onClick={() => open(stray[0])}>
              Open
            </button>
          </div>
        )}
        <div className="row" style={{ alignItems: 'center', justifyContent: 'space-between' }}>
          <span className="label">{overrides[overrideKey(wk.id, nav.unit, nav.day)] ? `Changed for ${wk.label} only.` : `From your ${UNIT_NAME[nav.unit].toLowerCase()} defaults.`}</span>
          <div className="row" style={{ gap: 16, alignItems: 'center' }}>
            <button className="link" onClick={() => setEditWeek(true)}>
              Edit this week’s periods
            </button>
            {day.length > 0 && (
              <a href="#review" onClick={() => setActive(day[0].id)}>
                Review all {day.length}
              </a>
            )}
          </div>
        </div>
      </>
    );
  }

  return (
    <>
      <div className="row" style={{ justifyContent: 'space-between', alignItems: 'flex-end' }}>
        <div>
          <div className="label">Schedule</div>
          <h1>The {new Date().getFullYear()} season</h1>
        </div>
      </div>
      <div className="row" style={{ gap: 40, alignItems: 'flex-start', marginTop: 30 }}>
        <SeasonList season={season} current={currentWeek} week={wk.id} onPick={(id) => pick({ week: id })} />
        <section style={{ flex: '999 1 560px', display: 'flex', flexDirection: 'column', gap: 20 }}>
          <div>
            <div className="label" style={{ fontSize: 15 }}>
              {wk.label}
            </div>
            <h2 className="serif" style={{ fontSize: 46, lineHeight: 1, margin: '4px 0 0' }}>
              {wk.opp}
            </h2>
            {isCamp(wk.id) && <p style={{ color: 'var(--body)', margin: '8px 0 0' }}>Camp days are numbered Day 1 to Day 5.</p>}
            {wk.id !== currentWeek && (
              <button className="link" style={{ padding: '6px 0' }} onClick={() => useStore.setState({ currentWeek: wk.id })}>
                Make this the current week
              </button>
            )}
          </div>
          {qs.length > 0 && (
            <div className="warnbox">
              <p>
                <b>
                  {qs.length} question{qs.length > 1 ? 's' : ''}
                </b>{' '}
                about {dl}’s {UNIT_NAME[nav.unit].toLowerCase()} {KIND[nav.kind].many}.
              </p>
              <a className="btn2" href="#questions">
                Answer
              </a>
            </div>
          )}
          <div className="days" role="tablist" aria-label="Days">
            {DAYS.map((d: Day) => (
              <button key={d} role="tab" aria-selected={nav.day === d} onClick={() => pick({ day: d })}>
                {dayShort(wk.id, d)}
              </button>
            ))}
          </div>
          <div className="row" style={{ alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
            <div className="seg" role="group" aria-label="Scout cards or installs">
              {(['scout', 'install'] as const).map((k) => (
                <button key={k} aria-pressed={nav.kind === k} onClick={() => pick({ kind: k })}>
                  {KIND[k].label}
                </button>
              ))}
            </div>
            <div className="seg" role="group" aria-label="Side">
              {(Object.keys(UNIT_NAME) as Unit[]).map((k) => (
                <button key={k} aria-pressed={nav.unit === k} onClick={() => pick({ unit: k })}>
                  {UNIT_NAME[k]}
                </button>
              ))}
            </div>
          </div>
          <h3 className="serif" style={{ fontSize: 30, margin: 0 }}>
            {dl} · {UNIT_NAME[nav.unit]} {KIND[nav.kind].label}
          </h3>
          {body}
          {!isCamp(wk.id) && nav.folder === null && !editWeek && <ScoutBand weekId={wk.id} unit={nav.unit} opp={wk.opp} />}
        </section>
      </div>
    </>
  );
}
