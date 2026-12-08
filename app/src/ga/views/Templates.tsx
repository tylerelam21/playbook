import { useState } from 'react';
import { useStore } from '../../store';
import type { Card, Unit } from '../../model/types';
import { UNIT_NAME } from '../../model/season';
import { INSTALL_TEMPLATES, SCOUT_TEMPLATES, type InstallTemplate, type ScoutTemplate } from '../../model/playbook';
import { CardSvg } from '../../render/CardSvg';
import { THEMES } from '../../render/themes';
import { deckLines } from '../../export/exportCards';

// Small drawings of each layout (from the prototype).
function thumb(kind: 'scout' | 'install', id: string) {
  const field = (x: number, y: number, w: number, h: number, big = false) =>
    `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="#fff" stroke="#16191D" stroke-width="1.5"/><g fill="none" stroke="#16191D" stroke-width="1.2">${[0.3, 0.4, 0.5, 0.6, 0.7].map((f) => `<circle cx="${x + w * f}" cy="${y + h * 0.4}" r="${h * 0.05}"/>`).join('')}</g><g fill="#C2410C" font-size="${big ? 15 : h * 0.14}" font-weight="700" text-anchor="middle" font-family="Barlow,Arial">${[0.35, 0.45, 0.55, 0.65].map((f, i) => `<text x="${x + w * f}" y="${y + h * 0.62}">${'ETNM'[i]}</text>`).join('')}</g>`;
  const headr = (x: number, y: number, w: number, n: number) => Array.from({ length: n }, (_, i) => `<rect x="${x + (w / n) * i}" y="${y}" width="${w / n}" height="12" fill="${i === n - 1 ? '#16191D' : '#fff'}" stroke="#16191D" stroke-width="1.2"/>`).join('');
  const lines = (x: number, y: number, w: number, n: number, c = '#9AA3AE') => Array.from({ length: n }, (_, i) => `<rect x="${x}" y="${y + i * 8}" width="${w * (i % 2 ? 0.7 : 0.9)}" height="3" rx="1.5" fill="${c}"/>`).join('');
  let inner: string;
  if (kind === 'scout') {
    if (id === 'half') inner = headr(14, 8, 132, 5) + field(14, 22, 132, 36) + headr(14, 64, 132, 5) + field(14, 78, 132, 34);
    else if (id === 'big') inner = headr(10, 10, 140, 3) + field(10, 26, 140, 84, true);
    else inner = headr(10, 10, 140, 5) + field(10, 26, 140, 70) + lines(12, 102, 136, 2);
  } else if (id === 'deck') inner = `<rect x="6" y="20" width="148" height="84" fill="#16191D"/>` + field(14, 30, 86, 64) + lines(106, 36, 44, 5, '#cfd5db');
  else if (id === 'two') inner = field(14, 8, 132, 44) + lines(16, 56, 128, 1) + field(14, 66, 132, 44);
  else inner = `<rect x="14" y="8" width="70" height="8" fill="#16191D"/>` + field(14, 22, 132, 60) + lines(16, 90, 128, 3);
  return `<svg viewBox="0 0 160 124" width="100%" height="100%" aria-hidden="true"><rect width="160" height="124" fill="#E3E6EA"/>${inner}</svg>`;
}

// A sample install card built from a real card, for the preview.
function asInstall(c: Card): Card {
  const by = (lab: string) => c.players.find((p) => p.side === 'O' && p.label === lab)?.id ?? null;
  return {
    ...c,
    mode: 'install',
    teaching: {
      assignments: [
        { id: 'a1', playerId: by('Y'), label: 'Y', text: 'On the hip of the tackle, read the 5 tech.' },
        { id: 'a2', playerId: by('H'), label: 'H', text: 'Sit at 6 yards versus zone.' },
      ],
      cues: c.teaching?.cues || 'QB: eyes to the flat first.',
    },
  };
}

export function Templates({ unit }: { unit: Unit }) {
  const { templates, setTemplate, cards, workspace, toast } = useStore();
  const [kind, setKind] = useState<'scout' | 'install'>('scout');
  const cur = templates[unit];
  const sample = cards.find((c) => c.playNo === '7' && c.weekId === 'w9') ?? cards.find((c) => (c.side ?? 'offense') === unit) ?? cards[0];
  const list = kind === 'scout' ? SCOUT_TEMPLATES : INSTALL_TEMPLATES;
  const sel = kind === 'scout' ? cur.scout : cur.install;
  const t = list.find((x) => x.id === sel)!;
  const card = sample && (kind === 'install' ? asInstall(sample) : sample);

  let preview: React.ReactNode = null;
  if (card) {
    const svg = <CardSvg card={card} theme={THEMES.print} ruleset={workspace.ruleset} big={kind === 'scout' && cur.scout === 'big'} />;
    if (kind === 'scout' && cur.scout === 'half')
      preview = (
        <div className="cardwrap" style={{ maxWidth: 430, display: 'flex', flexDirection: 'column', gap: 10 }}>
          {svg}
          <CardSvg card={cards.find((c) => c.id !== card.id && c.weekId === card.weekId) ?? card} theme={THEMES.print} ruleset={workspace.ruleset} />
        </div>
      );
    else if (kind === 'install' && cur.install === 'deck') {
      const d = deckLines(card);
      preview = (
        <div className="cardwrap" style={{ display: 'flex', gap: 16, alignItems: 'flex-start', aspectRatio: '16 / 9' }}>
          <div style={{ flex: '0 0 72.8%' }}>{svg}</div>
          <div style={{ flex: 1, fontSize: 13, color: 'var(--ink)', borderLeft: '1px solid var(--line)', paddingLeft: 14, minWidth: 0 }}>
            <b style={{ fontSize: 17, display: 'block' }}>{d.title}</b>
            <span>{d.sub}</span>
            <div className="label" style={{ marginTop: 10, fontWeight: 700, letterSpacing: '.05em' }}>
              COACHING POINTS
            </div>
            <ul style={{ margin: '4px 0 0', paddingLeft: 16 }}>
              {d.items.map((it, i) => (
                <li key={i}>
                  {it.label && <b>{it.label}: </b>}
                  {it.text}
                </li>
              ))}
            </ul>
          </div>
        </div>
      );
    } else if (kind === 'install' && cur.install === 'two')
      preview = (
        <div className="cardwrap" style={{ maxWidth: 430, display: 'flex', flexDirection: 'column', gap: 10 }}>
          {svg}
          {svg}
        </div>
      );
    else preview = <div className="cardwrap">{svg}</div>;
  }

  const pick = (id: string) => {
    setTemplate(unit, kind === 'scout' ? { scout: id as ScoutTemplate } : { install: id as InstallTemplate });
    toast(`${UNIT_NAME[unit]} ${kind === 'scout' ? 'scout cards' : 'installs'} now print as ${list.find((x) => x.id === id)!.name}.`, 'good');
  };

  return (
    <>
      <div className="label">{UNIT_NAME[unit]} · Templates</div>
      <h1>Templates</h1>
      <p className="lede">Pick the layout GA Draw uses when it prints your {UNIT_NAME[unit].toLowerCase()} scout cards and installs.</p>
      <div className="row" style={{ alignItems: 'center', justifyContent: 'space-between', marginTop: 26 }}>
        <div className="seg" role="group" aria-label="Template type">
          <button aria-pressed={kind === 'scout'} onClick={() => setKind('scout')}>
            Scout cards
          </button>
          <button aria-pressed={kind === 'install'} onClick={() => setKind('install')}>
            Installs
          </button>
        </div>
      </div>
      <div className="tpls" style={{ marginTop: 20 }}>
        {list.map((x) => (
          <button key={x.id} className="tpl" aria-pressed={x.id === sel} onClick={() => pick(x.id)}>
            <span className="tim" dangerouslySetInnerHTML={{ __html: thumb(kind, x.id) }} />
            <b>
              {x.name} {x.id === sel && <span className="tag">In use</span>}
            </b>
            <span>{x.d}</span>
          </button>
        ))}
        <div className="tpl later" style={{ cursor: 'default' }}>
          <span className="tim" style={{ display: 'grid', placeItems: 'center', background: 'var(--bg)', border: '1px dashed var(--line)' }}>
            <span className="later-chip">Coming soon</span>
          </span>
          <b>Your own {kind === 'scout' ? 'card' : 'install sheet'}</b>
          <span>Upload a Visio, PowerPoint or PDF your staff already uses, and every card comes out looking like yours.</span>
        </div>
      </div>
      <section style={{ marginTop: 36 }}>
        <div className="sect">
          <h2>Preview · {t.name}</h2>
          {card && (
            <span className="label">
              Sample: Play {card.playNo}, {card.play}
            </span>
          )}
        </div>
        <div style={{ marginTop: 16, maxWidth: 860 }}>{preview}</div>
      </section>
    </>
  );
}
