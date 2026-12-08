import { useState } from 'react';
import { useStore } from '../../store';
import { CardSvg } from '../../render/CardSvg';
import { THEMES } from '../../render/themes';
import { dayLabel, UNIT_NAME } from '../../model/season';
import { exportPdf, exportPptx } from '../../export/exportCards';
import { questionsFor, useDayCards } from '../data';
import { printLayout, templateName } from '../../model/playbook';

type Fmt = 'pptx' | 'pdf' | 'vsdx';

export function Print() {
  const day = useDayCards();
  const { nav, workspace, toast, templates } = useStore();
  const tpl = templates[nav.unit];
  const lay = printLayout(tpl, nav.kind);
  const [fmt, setFmt] = useState<Fmt>('pptx');
  const [ink, setInk] = useState<'color' | 'bw'>(workspace.theme === 'mono' ? 'bw' : 'color');
  const [per, setPer] = useState<1 | 2>(lay.perPage);
  const [busy, setBusy] = useState(false);
  const qs = questionsFor(day);
  const dl = dayLabel(nav.week, nav.day);
  const periods = [...new Set(day.map((c) => c.period).filter(Boolean))].sort((a, b) => parseFloat(a) - parseFloat(b));
  const file = `${dl}-${UNIT_NAME[nav.unit]}-${nav.kind === 'install' ? 'install' : 'scout-cards'}`.toLowerCase().replace(/\s+/g, '-');
  const opts = { theme: ink === 'bw' ? ('mono' as const) : ('print' as const), includeDrafts: true, draftMark: false, perPage: per, fileName: file, big: lay.big, deck: lay.deck && per === 1 };

  const run = async (open = false) => {
    if (!day.length) return;
    setBusy(true);
    try {
      if (open || fmt === 'pdf') await exportPdf(day, workspace, { ...opts, open });
      else if (fmt === 'pptx') await exportPptx(day, workspace, opts);
      if (!open) toast(`Downloaded ${day.length} card${day.length === 1 ? '' : 's'} in script order.`, 'good');
    } catch (e) {
      console.error(e);
      toast('Couldn’t make the file. Your cards are safe; try again.', 'warn');
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <a href="#review">← Back to the cards</a>
      <h1>
        Print {dl}’s <i>{nav.kind === 'install' ? 'install' : 'script'}</i>
      </h1>
      <p className="lede">
        {day.length} card{day.length === 1 ? '' : 's'}
        {periods.length ? ` · Period${periods.length > 1 ? 's' : ''} ${periods.length > 1 ? `${periods[0]}–${periods[periods.length - 1]}` : periods[0]}` : ''} · in script order
      </p>
      {qs.length > 0 && (
        <div className="warnbox" style={{ marginTop: 20 }}>
          <p>
            <b>
              {qs.length} question{qs.length > 1 ? 's' : ''}
            </b>{' '}
            still open. Those cards print with what’s there now.
          </p>
          <a className="btn2" href="#questions">
            Answer first
          </a>
        </div>
      )}
      <div className="row" style={{ gap: 48, alignItems: 'flex-start', marginTop: 32 }}>
        <section style={{ flex: '1 1 360px', display: 'flex', flexDirection: 'column', gap: 26 }}>
          <fieldset style={{ border: 0, margin: 0, padding: 0 }}>
            <legend className="sect" style={{ width: '100%' }}>
              <h2>File</h2>
            </legend>
            <p className="label" style={{ margin: '10px 0 0' }}>
              Template: <b style={{ color: 'var(--ink)' }}>{templateName(tpl, nav.kind)}</b>{' '}
              <a href={`#${nav.unit}-templates`}>Change</a>
            </p>
            {(
              [
                ['pptx', 'PowerPoint', 'Every player and line is its own shape you can move.'],
                ['pdf', 'PDF', 'Just print it. Not editable.'],
                ['vsdx', 'Visio', 'Built on your own card template. Coming in a later update.'],
              ] as const
            ).map(([k, t, d]) => (
              <label key={k} className="radio" style={k === 'vsdx' ? { opacity: 0.5, cursor: 'default' } : undefined}>
                <input type="radio" name="fmt" value={k} checked={fmt === k} disabled={k === 'vsdx'} onChange={() => setFmt(k)} />
                <span>
                  <b style={{ fontSize: 17 }}>{t}</b>
                  <br />
                  <span style={{ color: 'var(--body)', fontSize: 15 }}>{d}</span>
                </span>
              </label>
            ))}
          </fieldset>
          <div className="row" style={{ gap: 32 }}>
            <fieldset style={{ flex: '1 1 150px', border: 0, margin: 0, padding: 0 }}>
              <legend className="sect" style={{ width: '100%' }}>
                <h2>Ink</h2>
              </legend>
              <div className="seg" style={{ marginTop: 10 }}>
                <button aria-pressed={ink === 'color'} onClick={() => setInk('color')}>
                  Color
                </button>
                <button aria-pressed={ink === 'bw'} onClick={() => setInk('bw')}>
                  Black &amp; white
                </button>
              </div>
            </fieldset>
            <fieldset style={{ flex: '1 1 150px', border: 0, margin: 0, padding: 0 }}>
              <legend className="sect" style={{ width: '100%' }}>
                <h2>Per page</h2>
              </legend>
              <div className="seg" style={{ marginTop: 10 }}>
                <button aria-pressed={per === 1} onClick={() => setPer(1)}>
                  1 card
                </button>
                <button aria-pressed={per === 2} onClick={() => setPer(2)} disabled={fmt === 'pptx'} title={fmt === 'pptx' ? 'PowerPoint puts one card on each slide' : undefined}>
                  2 cards
                </button>
              </div>
              {fmt === 'pptx' && per === 2 && <p className="label">PowerPoint uses one card per slide.</p>}
            </fieldset>
          </div>
          <div className="row" style={{ alignItems: 'center' }}>
            <button className="cta" disabled={busy || !day.length || fmt === 'vsdx'} onClick={() => run(false)}>
              {busy ? 'Making the file…' : `Download ${{ pptx: 'PowerPoint', pdf: 'PDF', vsdx: 'Visio' }[fmt]}`}
            </button>
            <button className="link" disabled={busy || !day.length} onClick={() => run(true)}>
              Print now
            </button>
          </div>
          {fmt === 'pptx' && <p className="label">PowerPoint is a copy: edits you make there don’t come back here.</p>}
        </section>
        <section style={{ flex: '999 1 480px' }}>
          <div className="sect">
            <h2>The stack, top to bottom</h2>
          </div>
          <div className="cardgrid" style={{ marginTop: 16 }}>
            {day.map((c) => (
              <div key={c.id}>
                <div className="thumbcard">
                  <CardSvg card={c} theme={THEMES[ink === 'bw' ? 'mono' : 'print']} ruleset={workspace.ruleset} big={lay.big} />
                </div>
                <div style={{ fontSize: 14, marginTop: 6 }}>
                  <b>{c.playNo || '—'}</b> <span className="label">· P{c.period || '–'} ·</span> {c.play}
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>
    </>
  );
}
