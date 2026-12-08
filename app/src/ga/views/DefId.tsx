import { useState } from 'react';
import { useStore } from '../../store';
import { PACKAGES, PROVENANCE, RULES, RULE_TAG, inPackage, ruleConflicts, type PackageId, type Position, type SideRule } from '../../model/team';

// A schematic of the package: strength drawn to the left, as the prototype
// does. Spots are yards; this maps them to the box.
function chipPos(p: Position, pkg: PackageId) {
  const s = p.spots[pkg]!;
  const sign = p.rule === 'weak' || p.rule === 'boundary' || p.rule === 'left' ? 1 : -1;
  const x = p.rule === 'middle' ? -s.out : sign * s.out;
  // Rows by level (line, backers, corners, safeties) so chips never stack.
  const row = s.depth <= 1.5 ? 0 : s.depth <= 5.5 ? 1 : s.depth <= 9 ? 2 : 3;
  return { left: `${Math.min(92, Math.max(8, 50 + x * 2.3))}%`, top: 158 + row * 90 };
}

export function DefId() {
  const { roster, resolved, learned, updatePosition, resolveRule, removeLearned, toast, cards } = useStore();
  const [pkg, setPkg] = useState<PackageId>('base');
  const [selId, setSel] = useState('fs');
  const list = inPackage(roster, pkg);
  const sel = list.find((p) => p.id === selId) ?? list.find((p) => p.id === 'mike') ?? list[0];
  const conflicts = ruleConflicts(roster, resolved);
  const used = cards.filter((c) => c.players.some((p) => p.role === sel.id)).length;
  const offense = [
    [30, 60],
    [41, 72],
    [45.5, 72],
    [50, 72],
    [54.5, 72],
    [59, 72],
    [50, 34],
  ];

  return (
    <>
      <div className="label">Offense</div>
      <h1>Defensive Identification</h1>
      <p className="lede">How our staff names what a defense does. The app uses these names to read your explanations and to label every card.</p>
      <nav className="row" aria-label="Sections" style={{ gap: '4px 26px', borderBottom: '1px solid var(--line)', margin: '28px 0' }}>
        <span style={{ padding: '12px 0', fontWeight: 600, boxShadow: 'inset 0 -2px 0 var(--green)' }}>Positions</span>
        {['Fronts & techniques', 'Coverages', 'Blitzes & stunts', 'Default depths'].map((t) => (
          <button key={t} className="link" style={{ color: 'var(--muted)', textDecoration: 'none', fontWeight: 500 }} onClick={() => toast(`${t} is coming in a later update. It will work like Positions: pick a name, rename it, set its rule.`)}>
            {t}
          </button>
        ))}
      </nav>
      <div className="row" style={{ gap: 32, alignItems: 'flex-start' }}>
        <section style={{ flex: '999 1 620px', display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div className="row" style={{ alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
            <p style={{ margin: 0, flex: '1 1 300px', color: 'var(--body)', fontSize: 15 }}>Tap a player to rename him and set his rule. The letter prints on your cards; the tag shows which side he goes to.</p>
            <div className="seg" role="group" aria-label="Package">
              {PACKAGES.map((p) => (
                <button key={p.id} aria-pressed={pkg === p.id} onClick={() => setPkg(p.id)}>
                  {p.name}
                </button>
              ))}
            </div>
          </div>
          {conflicts.map((c) => (
            <div key={c.key} className="warnbox">
              <p>
                The {c.a.ours} goes by {c.word(c.a.rule)}, the {c.b.ours} by {c.word(c.b.rule)}. When strength is into the boundary, both want the same side. Whose rule wins?
              </p>
              <button
                className="btn2 dark"
                onClick={() => {
                  resolveRule(c.key, c.b.id);
                  toast(`Saved: the ${c.b.ours} rule wins when they collide.`, 'good');
                }}
              >
                {c.b.ours} rule wins
              </button>
              <button
                className="btn2"
                onClick={() => {
                  resolveRule(c.key, c.a.id);
                  toast(`Saved: the ${c.a.ours} rule wins when they collide.`, 'good');
                }}
              >
                {c.a.ours} rule wins
              </button>
            </div>
          ))}
          <div className="fieldbox">
            <div className="idfield">
              <div className="los" />
              <div className="ftag" style={{ top: 70 }}>
                Offense
              </div>
              <div className="ftag" style={{ top: 104 }}>
                Defense
              </div>
              {offense.map(([x, y], i) => (
                <div key={i} className="oc" style={{ left: `${x}%`, top: y }} />
              ))}
              {list.map((p) => (
                <button
                  key={p.id}
                  className={`idchip${p.id === sel.id ? ' sel' : ''}`}
                  style={chipPos(p, pkg)}
                  aria-label={`${p.generic}: ${p.ours}`}
                  aria-pressed={p.id === sel.id}
                  onClick={() => setSel(p.id)}
                >
                  <span className="l">{p.letter}</span>
                  <span className="n">{p.ours}</span>
                  <span className="t">{RULE_TAG[p.rule]}</span>
                </button>
              ))}
            </div>
          </div>
          <div className="ideditor">
            <div style={{ flex: '1 1 100%' }}>
              <span className="serif" style={{ fontSize: 32, lineHeight: 1 }}>
                {sel.generic}
              </span>{' '}
              <span className="label" style={{ marginLeft: 10 }}>
                {PROVENANCE[sel.source]} · in {PACKAGES.filter((k) => sel.spots[k.id]).map((k) => k.name).join(', ')}
                {used ? ` · on ${used} card${used === 1 ? '' : 's'}` : ''}
              </span>
            </div>
            <div style={{ flex: '2 1 200px' }}>
              <label htmlFor="f-ours">We call him</label>
              <input type="text" id="f-ours" value={sel.ours} onChange={(e) => updatePosition(sel.id, { ours: e.target.value })} />
            </div>
            <div style={{ flex: '0 1 110px' }}>
              <label htmlFor="f-letter">Card letter</label>
              <input
                type="text"
                id="f-letter"
                maxLength={2}
                value={sel.letter}
                onChange={(e) => updatePosition(sel.id, { letter: e.target.value.toUpperCase() })}
                style={{ textAlign: 'center', fontFamily: "'Barlow Condensed', sans-serif", fontSize: 24, padding: 4 }}
              />
            </div>
            <div style={{ flex: '2 1 260px' }}>
              <label htmlFor="f-rule">Which side he plays</label>
              <select id="f-rule" value={sel.rule} onChange={(e) => updatePosition(sel.id, { rule: e.target.value as SideRule })}>
                {RULES.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.label}
                  </option>
                ))}
              </select>
            </div>
            <div style={{ flex: '1 1 100%' }}>
              <label htmlFor="f-note">
                Rule in your words <span style={{ fontWeight: 400, color: 'var(--muted)' }}>· the app follows this when it reads your explanation</span>
              </label>
              <input type="text" id="f-note" value={sel.note} placeholder="e.g. We always call the boundary safety the Free, no matter what." onChange={(e) => updatePosition(sel.id, { note: e.target.value })} />
            </div>
          </div>
        </section>
        <aside className="side" style={{ flex: '1 1 270px' }}>
          <section>
            <div className="sect">
              <h2>Source documents</h2>
            </div>
            <p style={{ color: 'var(--body)', fontSize: 15 }}>Reading your Defensive ID PDF or install deck to fill these in is coming in a later update.</p>
            <button className="btn2" style={{ marginTop: 6, width: '100%' }} disabled>
              Upload a document
            </button>
          </section>
          <section>
            <div className="sect">
              <h2>Learned from your fixes</h2>
            </div>
            {learned.length ? (
              <>
                {learned.map((l) => (
                  <div key={l.id} style={{ display: 'flex', gap: 10, alignItems: 'flex-start', padding: '12px 0', borderBottom: '1px solid var(--line)' }}>
                    <span style={{ flex: 1, fontSize: 15 }}>
                      {l.text} <span className="label">{l.from}</span>
                    </span>
                    <button
                      className="link"
                      style={{ padding: 0 }}
                      aria-label="Delete this"
                      onClick={() => {
                        removeLearned(l.id);
                        toast('Deleted. The app stops using it.', 'good');
                      }}
                    >
                      Delete
                    </button>
                  </div>
                ))}
                <p className="label">Wrong? Delete it and it stops being used.</p>
              </>
            ) : (
              <p className="label">Nothing learned yet. Fixes you make on cards show up here.</p>
            )}
          </section>
        </aside>
      </div>
    </>
  );
}
