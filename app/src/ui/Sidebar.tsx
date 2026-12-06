import { useState } from 'react';
import { useStore } from '../store';
import { CardSvg } from '../render/CardSvg';
import { THEMES } from '../render/themes';
import type { CardStatus } from '../model/types';
import { I } from './Icons';
import { LooksPanel } from './LooksPanel';
import { packetQuestions, sideState } from '../model/looks';

export const STATUS_LABEL: Record<CardStatus, string> = { draft: 'Draft', review: 'Needs review', ready: 'Ready' };

export function Sidebar() {
  const { cards, looks, activeId, setActive, addCard, duplicateCard, deleteCard, moveCard, workspace, sideTab, setSideTab, setModal, cardsOpen, setCardsOpen } = useStore();
  const toResolve = packetQuestions(cards, looks).length;
  const [dragIdx, setDragIdx] = useState<number | null>(null);
  const [overIdx, setOverIdx] = useState<number | null>(null);
  const ready = cards.filter((c) => c.status === 'ready').length;
  // On phones the list is a slide-over: picking a card closes it so the card is in view.
  const open = (id: string) => {
    setActive(id);
    setCardsOpen(false);
  };
  const closeDrawer = () => {
    setCardsOpen(false);
    document.getElementById('cards-toggle')?.focus();
  };

  return (
    <aside
      id="sidebar"
      className={`sidebar${cardsOpen ? ' open' : ''}`}
      aria-label="Cards"
      onKeyDown={(e) => {
        if (e.key === 'Escape' && cardsOpen && !(e.target as HTMLElement).matches('input, textarea, select')) {
          e.stopPropagation();
          closeDrawer();
        }
      }}
    >
      <div className="side-tabs">
        <button className={sideTab === 'cards' ? 'on' : ''} onClick={() => setSideTab('cards')}>
          Cards <span className="count">{cards.length}</span>
        </button>
        <button className={sideTab === 'looks' ? 'on' : ''} onClick={() => setSideTab('looks')}>
          Looks <span className="count">{looks.length}</span>
          {toResolve > 0 && <span className="q-badge">{toResolve}</span>}
        </button>
      </div>
      {sideTab === 'looks' ? (
        <LooksPanel />
      ) : (
        <>
      <div className="side-head">
        <div>
          <div className="side-title">Packet</div>
          <div className="side-sub">
            {cards.length} cards · <span className="ready-count">{ready} ready</span>
          </div>
        </div>
        <div className="progress" title={`${ready} of ${cards.length} ready`}>
          <div style={{ width: `${(ready / cards.length) * 100}%` }} />
        </div>
      </div>

      <div className="card-list">
        {cards.map((c, i) => (
          <div
            key={c.id}
            className={`card-item${c.id === activeId ? ' active' : ''}${overIdx === i && dragIdx !== null && dragIdx !== i ? ' drop' : ''}`}
            onClick={() => open(c.id)}
            // Keyboard: Tab to a card, Enter/Space opens it, ↑/↓ moves between cards.
            tabIndex={0}
            data-card-idx={i}
            aria-current={c.id === activeId ? 'true' : undefined}
            aria-label={`Card ${c.playNo || i + 1}: ${c.play || 'no play call'}, ${STATUS_LABEL[c.status]}`}
            onKeyDown={(e) => {
              if (e.target !== e.currentTarget) return;
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                open(c.id);
              } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
                // Stop the canvas from treating this as a nudge.
                e.preventDefault();
                e.stopPropagation();
                const to = i + (e.key === 'ArrowDown' ? 1 : -1);
                document.querySelector<HTMLElement>(`[data-card-idx="${to}"]`)?.focus();
              }
            }}
            draggable
            onDragStart={() => setDragIdx(i)}
            onDragOver={(e) => {
              e.preventDefault();
              setOverIdx(i);
            }}
            onDrop={() => {
              if (dragIdx !== null && dragIdx !== i) moveCard(dragIdx, i);
              setDragIdx(null);
              setOverIdx(null);
            }}
            onDragEnd={() => {
              setDragIdx(null);
              setOverIdx(null);
            }}
          >
            <div className="thumb">
              <CardSvg card={c} theme={THEMES.print} ruleset={workspace.ruleset} />
            </div>
            <div className="card-meta">
              <div className="card-row1">
                <span className="play-no">{c.playNo || '—'}</span>
                {c.period && <span className="period">{c.period}</span>}
                {sideState(c, 'D', looks).kind === 'unknown' && (
                  <span className="undef-pill" title="This defense isn’t a saved look yet">
                    not saved
                  </span>
                )}
                <span className={`status-dot ${c.status}`} title={STATUS_LABEL[c.status]} />
              </div>
              <div className="card-call" title={c.play}>
                {c.play || <em>No play call</em>}
              </div>
              <div className="card-def">
                {c.defense || <em>No defense</em>} <span className="hash-pill">{c.hash}</span>
              </div>
            </div>
            <div className="card-actions" onClick={(e) => e.stopPropagation()}>
              <button className="mini" title="Duplicate card" aria-label={`Duplicate card ${c.playNo || i + 1}`} onClick={() => duplicateCard(c.id)}>
                {I.copy()}
              </button>
              <button className="mini danger" title="Delete card" aria-label={`Delete card ${c.playNo || i + 1}`} onClick={() => deleteCard(c.id)}>
                {I.trash()}
              </button>
            </div>
          </div>
        ))}
      </div>

      <div className="side-foot">
        <button
          className="btn primary"
          onClick={() => {
            addCard(activeId);
            setCardsOpen(false);
          }}
        >
          {I.plus()} New card
        </button>
        <button className="btn" onClick={() => setModal({ type: 'import' })}>
          {I.paste()} Paste script
        </button>
      </div>
        </>
      )}
    </aside>
  );
}
