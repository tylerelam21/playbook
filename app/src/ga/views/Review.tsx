import { useEffect } from 'react';
import { activeCard, PATH_PRESETS, useStore, type Tool } from '../../store';
import { Editor } from '../../editor/Editor';
import { CommandBar } from '../../editor/CommandBar';
import { Inspector } from '../../ui/Inspector';
import { I, PresetGlyph } from '../../ui/Icons';
import { THEMES } from '../../render/themes';
import { HASHES } from '../../model/types';
import { dayLabel } from '../../model/season';
import { PACKAGES, placePackage, type PackageId } from '../../model/team';
import { useDayCards } from '../data';
import { changeHash } from '../actions';

const TOOLS: { key: Tool; label: string; icon: () => React.ReactNode }[] = [
  { key: 'select', label: 'Move', icon: I.select },
  { key: 'path', label: 'Draw', icon: I.path },
  { key: 'defense', label: 'Defender', icon: I.defense },
  { key: 'offense', label: 'Offense', icon: I.offense },
  { key: 'note', label: 'Note', icon: I.note },
];

export function Review() {
  const st = useStore();
  const card = useStore(activeCard);
  const day = useDayCards();
  const { nav, setNav, setActive, workspace, setTheme, tool, setTool, preset, setPreset, selection } = st;

  // Review shows the day of the card being looked at.
  useEffect(() => {
    if (card.weekId && card.day && (card.weekId !== nav.week || card.day !== nav.day || (card.side ?? 'offense') !== nav.unit || (card.mode === 'install') !== (nav.kind === 'install'))) {
      setNav({ week: card.weekId, day: card.day, unit: card.side ?? 'offense', kind: card.mode === 'install' ? 'install' : 'scout' });
    } else if (day.length && !day.some((c) => c.id === card.id)) setActive(day[0].id);
  }, [card.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const idx = day.findIndex((c) => c.id === card.id);
  const step = (d: number) => day.length && setActive(day[(idx + d + day.length) % day.length].id);
  const bw = workspace.theme === 'mono';
  const checks = card.checks ?? [];
  const dropCheck = (i: number, msg: string) => {
    st.commit((_, c) => {
      c.checks = (c.checks ?? []).filter((_, k) => k !== i);
    }, { semantic: false });
    st.toast(msg, 'good');
  };
  const usePackage = (pkg: PackageId) => {
    let checksOut: string[] = [];
    st.commit((_, c) => {
      checksOut = placePackage(c, st.roster, pkg, workspace.ruleset, st.resolved).checks;
      if (checksOut.length) c.checks = [...new Set([...(c.checks ?? []), ...checksOut])];
    });
    st.toast(`${PACKAGES.find((p) => p.id === pkg)!.name} placed from Defensive Identification. ⌘Z to undo.`, 'good');
  };

  if (!day.length || !card.weekId)
    return (
      <>
        <a href="#schedule">← Schedule</a>
        <h1>Nothing to review</h1>
        <div className="empty-state" style={{ marginTop: 20 }}>
          No cards on {dayLabel(nav.week, nav.day)} yet. <a href="#new-script">Add a script</a> or pick another day on the <a href="#schedule">Schedule</a>.
        </div>
      </>
    );

  return (
    <>
      <div className="row" style={{ justifyContent: 'space-between', alignItems: 'flex-end' }}>
        <div>
          <a href="#schedule">← Schedule</a>
          <h1 style={{ fontSize: 'clamp(36px,4.6vw,52px)' }}>
            {dayLabel(nav.week, nav.day)} · <i>{day.length} cards</i>
          </h1>
        </div>
        <a className="cta" href="#export">
          Print or export
        </a>
      </div>
      <div className="rv" style={{ marginTop: 24 }}>
        <nav className="pls" aria-label="Cards in script order">
          <div className="sect">
            <h2>Script order</h2>
          </div>
          {day.map((c) => (
            <button key={c.id} className="pb" aria-current={c.id === card.id} onClick={() => setActive(c.id)}>
              <span className="p">P{c.period || '–'}</span>
              <span className="k">{c.playNo || '–'}</span>
              <span className="c">{c.play || 'No play call'}</span>
              {(c.checks?.length || /^\s*\?/.test(c.defense)) ? <span className="dot" role="img" aria-label="Has a question" /> : null}
            </button>
          ))}
          <button
            className="link"
            onClick={() => {
              st.addCard(day[day.length - 1].id);
            }}
          >
            + New card
          </button>
        </nav>

        <section className="review-card" style={{ flex: '999 1 600px' }}>
          <div className="row" style={{ alignItems: 'center', gap: 14 }}>
            <span className="label">Ball</span>
            <div className="seg" role="group" aria-label="Ball spot">
              {HASHES.map((h) => (
                <button key={h} aria-pressed={card.hash === h} onClick={() => changeHash(h)}>
                  {h}
                </button>
              ))}
            </div>
            <div className="seg" role="group" aria-label="Ink">
              <button aria-pressed={!bw} onClick={() => setTheme('print')}>
                Color
              </button>
              <button aria-pressed={bw} onClick={() => setTheme('mono')}>
                B&amp;W
              </button>
            </div>
            <div style={{ marginLeft: 'auto', display: 'flex', gap: 6 }}>
              <button className="btn2" aria-label="Previous card" onClick={() => step(-1)}>
                ‹
              </button>
              <button className="btn2" aria-label="Next card" onClick={() => step(1)}>
                ›
              </button>
            </div>
          </div>

          <div className="edit-tools">
            <div className="seg" role="group" aria-label="Edit the drawing">
              {TOOLS.map((t) => (
                <button key={t.key} aria-pressed={tool === t.key} onClick={() => setTool(t.key)} title={t.label}>
                  {t.icon()} {t.label}
                </button>
              ))}
            </div>
            {tool === 'path' ? (
              <div className="seg" role="group" aria-label="Line type">
                {PATH_PRESETS.map((p) => (
                  <button key={p.key} aria-pressed={preset === p.key} onClick={() => setPreset(p.key)} title={p.hint}>
                    <PresetGlyph line={p.style.line} end={p.style.end} color={THEMES.print.ink[p.style.ink]} /> {p.name}
                  </button>
                ))}
              </div>
            ) : card.side === 'special' ? null : (
              <select aria-label="Place a defense package" value="" onChange={(e) => e.target.value && usePackage(e.target.value as PackageId)} style={{ width: 'auto', minHeight: 40 }}>
                <option value="">Place defense from our names…</option>
                {PACKAGES.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            )}
          </div>

          <div className="cardwrap" style={{ padding: 6 }}>
            <Editor />
          </div>
          <CommandBar />
        </section>

        <aside className="side">
          <section>
            <div className="sect">
              <h2>Check these</h2>
            </div>
            {checks.length ? (
              checks.map((w, wi) => (
                <div key={wi} className="warnbox" style={{ marginTop: 12, flexDirection: 'column', alignItems: 'stretch' }}>
                  <p>{w}</p>
                  <div style={{ display: 'flex', gap: 8 }}>
                    <button className="btn2 dark" style={{ flex: 1 }} onClick={() => document.getElementById('fix')?.focus()}>
                      Fix it
                    </button>
                    <button className="btn2" style={{ flex: 1 }} onClick={() => dropCheck(wi, 'Kept as is. I won’t flag this one again.')}>
                      It’s right
                    </button>
                  </div>
                </div>
              ))
            ) : /^\s*\?/.test(card.defense) ? (
              <div className="warnbox" style={{ marginTop: 12 }}>
                <p>No front was given for this play.</p>
                <a className="btn2" href="#questions">
                  Answer
                </a>
              </div>
            ) : (
              <p style={{ color: 'var(--body)' }}>Nothing to check on this card.</p>
            )}
          </section>
          {card.source && (
            <section>
              <div className="sect">
                <h2>What I heard</h2>
              </div>
              <p style={{ color: 'var(--body)', fontStyle: 'italic' }}>{card.source}</p>
            </section>
          )}
          <section>
            <div className="sect">
              <h2>{selection.length ? 'Selected' : 'Card details'}</h2>
            </div>
            <div style={{ paddingTop: 12 }}>
              <Inspector />
            </div>
          </section>
        </aside>
      </div>
    </>
  );
}
