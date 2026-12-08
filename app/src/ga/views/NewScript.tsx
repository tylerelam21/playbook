import { useMemo, useRef, useState } from 'react';
import { useStore } from '../../store';
import type { Card, Hash } from '../../model/types';
import { UNIT_NAME, allWeeks, dayLabel, periodsFor } from '../../model/season';
import { blankCard, id } from '../../model/samples';
import { applyVersionTo, latest, matchLook } from '../../model/looks';
import { fitSplits, placePackage } from '../../model/team';
import { buildSpecial, formationKey, formationPlayers } from '../../model/special';
import { normHash } from '../../ui/Dialogs';
import { cardsFor, setPendingFix } from '../data';
import { go } from '../Shell';

interface Row {
  per: string;
  num: string;
  play: string;
  def: string;
  hash: string;
}

// Rows from a pasted spreadsheet or CSV. A header row is detected by name;
// otherwise columns are Period, Play #, Play call, Defense, Hash.
function parseScript(text: string): Row[] {
  const lines = text.split(/\r?\n/).filter((l) => l.trim());
  if (!lines.length) return [];
  const split = (l: string) => (l.includes('\t') ? l.split('\t') : l.split(/,(?=(?:[^"]*"[^"]*")*[^"]*$)/).map((x) => x.replace(/^"|"$/g, '')));
  const rows = lines.map(split);
  const name = (h: string) => {
    const x = h.toLowerCase().replace(/[^a-z#]/g, '');
    if (/^(per|period|pd)$/.test(x)) return 'per';
    if (/^(play#|#|no|num|playno|playnumber|rep)$/.test(x)) return 'num';
    if (/^(play|playcall|call|offense)$/.test(x)) return 'play';
    if (/^(defense|def|look|front|coverage)$/.test(x)) return 'def';
    if (/^(hash|h|ball)$/.test(x)) return 'hash';
    return null;
  };
  const guess = rows[0].map(name);
  const header = guess.filter(Boolean).length >= 2;
  const cols = header ? guess : ['per', 'num', 'play', 'def', 'hash'];
  return (header ? rows.slice(1) : rows).map((r) => {
    const out: Row = { per: '', num: '', play: '', def: '', hash: '' };
    cols.forEach((c, i) => {
      if (c) out[c as keyof Row] = (r[i] ?? '').trim();
    });
    return out;
  });
}

type Recognition = { lang: string; interimResults: boolean; continuous: boolean; start: () => void; stop: () => void; onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }> }) => void) | null; onend: (() => void) | null };
const Speech = (window as unknown as { SpeechRecognition?: new () => Recognition; webkitSpeechRecognition?: new () => Recognition }).SpeechRecognition ?? (window as unknown as { webkitSpeechRecognition?: new () => Recognition }).webkitSpeechRecognition;

export function NewScript() {
  const st = useStore();
  const { nav, season, practice, overrides, workspace, roster, resolved, looks } = st;
  const [kind, setKind] = useState(nav.kind);
  const [script, setScript] = useState('');
  const [desc, setDesc] = useState('');
  const [listening, setListening] = useState(false);
  const rec = useRef<Recognition | null>(null);
  const rows = useMemo(() => parseScript(script), [script]);
  const wk = allWeeks(season).find((w) => w.id === nav.week);
  const ps = periodsFor(practice, overrides, nav.week, nav.unit, nav.day);
  const pp = nav.folder ? ps.find((p) => p.per === nav.folder) : null;
  const where = [UNIT_NAME[nav.unit], wk ? `${wk.label} ${wk.opp}` : '', dayLabel(nav.week, nav.day), pp ? `P${pp.per} ${pp.name}` : null].filter(Boolean).join(' · ');
  const scout = kind === 'scout';

  const talk = () => {
    if (!Speech) {
      st.toast('Speech isn’t available in this browser. Type it instead, or use Chrome, Edge or Safari.', 'warn');
      return;
    }
    if (rec.current) {
      rec.current.stop();
      return;
    }
    const r = new Speech();
    r.lang = 'en-US';
    r.interimResults = false;
    r.continuous = true;
    const start = desc;
    r.onresult = (e) => {
      let t = '';
      for (let i = 0; i < e.results.length; i++) t += e.results[i][0].transcript + ' ';
      setDesc(`${start ? start + ' ' : ''}${t.trim()}`);
    };
    r.onend = () => {
      rec.current = null;
      setListening(false);
    };
    rec.current = r;
    setListening(true);
    r.start();
  };

  const build = () => {
    const existing = cardsFor(st.cards, { ...nav, kind });
    let next = existing.reduce((m, c) => Math.max(m, parseInt(c.playNo, 10) || 0), 0);
    const made: Card[] = rows.map((r) => {
      const hash: Hash = normHash(r.hash) ?? 'M';
      const card: Card = {
        ...blankCard(r.num || String(++next)),
        period: r.per || (pp ? String(pp.per) : ''),
        play: r.play,
        defense: r.def || (nav.unit === 'special' ? '' : '?'),
        hash,
        weekId: nav.week,
        side: nav.unit,
        day: nav.day,
        mode: scout ? undefined : 'install',
        teaching: scout ? undefined : { assignments: [], cues: '' },
        checks: !r.hash ? ['No hash in the script, so the ball is in the middle. Change it if that’s wrong.'] : !normHash(r.hash) ? [`Couldn’t read the hash “${r.hash}”, so the ball is in the middle.`] : [],
        source: `From the script: ${[r.per && `P${r.per}`, r.num && `#${r.num}`, r.play, r.def, r.hash].filter(Boolean).join(' · ')}`,
      };
      // Offense: a saved formation if the call names one, else a generic 2x2.
      if (nav.unit === 'special') {
        // Special teams: the call names the unit (punt, field goal, kickoff).
        if (!buildSpecial(card, `${r.play} ${r.def}`)) card.checks = [...(card.checks ?? []), 'Couldn’t tell which unit this is (punt, field goal or kickoff). Draw it or say it in the fix bar.'];
      } else {
        // Offense: a saved formation if the call names one, else a formation
        // from the words (or our playbook's meaning for them), else a generic 2x2.
        const o = matchLook(card, 'O', looks);
        if (o) applyVersionTo(card, o.look, latest(o.look));
        else {
          const key = formationKey(r.play, st.books);
          card.players = [...card.players, ...formationPlayers(key).filter((p) => p.shape !== 'lineman' && p.shape !== 'center')];
          if (!key && r.play) card.checks = [...(card.checks ?? []), `Didn’t recognize the formation in “${r.play}”, so it’s drawn as a 2x2. Fix it on the card, or add the name to Our Playbook.`];
        }
        // Defense: a saved look by name, else our base package from Defensive Identification.
        const d = matchLook(card, 'D', looks);
        if (d) applyVersionTo(card, d.look, latest(d.look));
        else card.checks = [...(card.checks ?? []), ...placePackage(card, roster, 'base', workspace.ruleset, resolved).checks];
      }
      fitSplits(card, workspace.ruleset);
      if (!card.play) card.checks = [...(card.checks ?? []), 'No play call in the script.'];
      return { ...card, id: id() };
    });
    if (!made.length && !desc.trim()) {
      st.toast('Paste the script or describe the plays first.', 'warn');
      return;
    }
    if (made.length) {
      st.insertCards(made);
      st.setNav({ kind });
    }
    if (desc.trim()) setPendingFix(made.length > 1 ? `${desc.trim().replace(/[.\s]+$/, '')} on cards ${made.map((c) => c.playNo).join(', ')}` : desc.trim());
    st.toast(made.length ? `Made ${made.length} card${made.length === 1 ? '' : 's'} in script order.` : 'Your description is ready in the fix bar.', 'good');
    const anyQ = made.some((c) => c.checks?.length || /^\s*\?/.test(c.defense));
    go(anyQ ? 'questions' : 'review');
  };

  return (
    <>
      <a href="#schedule">← Schedule</a>
      <h1>
        Add <i>{scout ? 'scout cards' : 'an install'}</i>
      </h1>
      <p className="lede">Paste the practice script, describe the plays the way you’d tell your staff, and GA Draw makes the {scout ? 'scout cards' : 'install'}.</p>
      <div className="row" style={{ alignItems: 'center', justifyContent: 'space-between', gap: 14, marginTop: 22, padding: '14px 16px', background: 'var(--panel)', border: '1px solid var(--line)', borderRadius: 8 }}>
        <div>
          <div className="label">Goes to</div>
          <b>{where}</b>{' '}
          <a href="#schedule" style={{ marginLeft: 8, fontSize: 14 }}>
            Change
          </a>
          <div className="label" style={{ marginTop: 4 }}>
            Template: <b style={{ color: 'var(--ink)' }}>GA Draw standard</b>
          </div>
        </div>
        <div className="seg" role="group" aria-label="What to make">
          <button aria-pressed={scout} onClick={() => setKind('scout')}>
            Scout cards
          </button>
          <button aria-pressed={!scout} onClick={() => setKind('install')}>
            Install
          </button>
        </div>
      </div>

      <div className="row" style={{ gap: 40, alignItems: 'flex-start', marginTop: 32 }}>
        <section style={{ flex: '1.2 1 440px', display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div className="sect">
            <h2 className="big">1 · {scout ? 'Practice script' : 'Install sheet'}</h2>
          </div>
          <textarea
            className="paste"
            rows={8}
            value={script}
            onChange={(e) => setScript(e.target.value)}
            placeholder={'Copy rows from your spreadsheet and paste here:\nPer\tPlay\tPlay call\tDefense\tHash\n3\t7\tRoy 11 Bang\tOver · Cov 3 · Sam Fire\tL'}
          />
          {rows.length > 0 && (
            <div style={{ overflowX: 'auto' }}>
              <div style={{ minWidth: 520 }}>
                <div className="grid5 h">
                  <div>Per</div>
                  <div>Play</div>
                  <div>Play call</div>
                  <div>Defense</div>
                  <div>Hash</div>
                </div>
                {rows.slice(0, 8).map((r, i) => (
                  <div key={i} className="grid5">
                    <div>{r.per || <span className="blank">{pp ? pp.per : '–'}</span>}</div>
                    <div>{r.num || <span className="blank">auto</span>}</div>
                    <div>{r.play || <span className="blank">blank</span>}</div>
                    <div>{r.def || <span className="blank">ask me</span>}</div>
                    <div>{normHash(r.hash) ?? <span className="blank">{r.hash ? `“${r.hash}”?` : 'M'}</span>}</div>
                  </div>
                ))}
                {rows.length > 8 && (
                  <div className="grid5" style={{ color: 'var(--muted)', display: 'block' }}>
                    + {rows.length - 8} more rows
                  </div>
                )}
              </div>
            </div>
          )}
          <p className="label" style={{ margin: 0 }}>
            Calls are kept exactly as written. Repeated play numbers are fine. A missing front becomes a question, not a guess.
          </p>
        </section>
        <section style={{ flex: '1 1 400px', display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div className="sect">
            <h2 className="big">2 · Describe it</h2>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 18 }}>
            <button className="mic" aria-label={listening ? 'Stop' : 'Talk'} aria-pressed={listening} onClick={talk} style={{ color: 'var(--ongreen)', background: listening ? '#B91C1C' : undefined }}>
              <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
                <rect x="9" y="3" width="6" height="11" rx="3" />
                <path d="M5 11a7 7 0 0 0 14 0M12 18v3" />
              </svg>
            </button>
            <div>
              <b style={{ fontSize: 18 }}>{listening ? 'Listening… tap to stop' : 'Tap to talk'}</b>
              <div style={{ color: 'var(--body)', fontSize: 15 }}>Optional. Say the changes for these cards; you’ll see them on each card before anything is applied.</div>
            </div>
          </div>
          <label htmlFor="typed" style={{ fontWeight: 600, paddingTop: 8, borderTop: '1px solid var(--line)' }}>
            Or type it
          </label>
          <textarea id="typed" rows={4} value={desc} onChange={(e) => setDesc(e.target.value)} placeholder={scout ? 'Corners at 7, inside leverage. Sam fires on 7.' : 'Y off the hip, reads the 5 tech. H sits at 6 yards.'} />
        </section>
      </div>

      <section style={{ marginTop: 40 }}>
        <div className="sect">
          <h2 className="big">
            3 · Whiteboard video <span className="later-chip">Coming soon</span>
          </h2>
        </div>
        <div className="drop" aria-disabled="true" style={{ minHeight: 140, cursor: 'default', opacity: 0.6, marginTop: 14 }}>
          <b>Film the whiteboard</b>
          <span>Turning whiteboard video and photos into cards is coming in a later update.</span>
        </div>
      </section>

      <div className="row" style={{ justifyContent: 'flex-end', alignItems: 'center', marginTop: 28 }}>
        <span className="label">
          {rows.length ? `${rows.length}-row script` : 'No script yet'}
          {desc.trim() ? ' · description' : ''}
        </span>
        <button className="cta" onClick={build} disabled={!rows.length && !desc.trim()}>
          Create {scout ? 'scout cards' : 'install'}
        </button>
      </div>
    </>
  );
}
