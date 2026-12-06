import { useEffect, useState } from 'react';
import { useStore } from './store';
import { Editor } from './editor/Editor';
import { Sidebar } from './ui/Sidebar';
import { Inspector } from './ui/Inspector';
import { Toolbar } from './ui/Toolbar';
import { ExportDialog, ImportDialog } from './ui/Dialogs';
import { ApplyLookDialog, SaveLookDialog } from './ui/LookDialogs';
import { I } from './ui/Icons';
import { THEMES } from './render/themes';
import { RULESET_LABEL } from './model/field';
import type { Ruleset, ThemeId } from './model/types';

function SavedBadge() {
  const savedAt = useStore((s) => s.savedAt);
  const [, tick] = useState(0);
  useEffect(() => {
    const t = setInterval(() => tick((x) => x + 1), 15000);
    return () => clearInterval(t);
  }, []);
  const secs = Math.round((Date.now() - savedAt) / 1000);
  return (
    <span className="saved" key={savedAt}>
      <span className="saved-dot" /> Saved {secs < 10 ? 'just now' : secs < 60 ? `${secs}s ago` : `${Math.round(secs / 60)}m ago`}
    </span>
  );
}

function Toasts() {
  const toasts = useStore((s) => s.toasts);
  return (
    <div className="toasts">
      {toasts.map((t) => (
        <div key={t.id} className={`toast ${t.tone}`}>
          {t.text}
        </div>
      ))}
    </div>
  );
}

export default function App() {
  const { workspace, setTheme, setRuleset, setPacketName, undo, redo, past, future, modal, setModal, cards, cardsOpen, setCardsOpen } = useStore();
  const close = () => setModal(null);

  return (
    <div className="app">
      <header className="topbar">
        {/* Phones only: the Cards list slides in from the left instead of taking a column. */}
        <button
          id="cards-toggle"
          className={`btn cards-toggle${cardsOpen ? ' on' : ''}`}
          onClick={() => setCardsOpen(!cardsOpen)}
          aria-expanded={cardsOpen}
          aria-controls="sidebar"
          aria-label={`Cards (${cards.length})`}
          title={cardsOpen ? 'Hide cards' : 'Show cards'}
        >
          {I.panelLeft()} <span className="count">{cards.length}</span>
        </button>
        <div className="brand">
          <span className="logo">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round">
              <circle cx="6" cy="17" r="3" />
              <path d="M9 14c3-6 6-8 10-9" />
              <path d="M15 4.5l4 .5-.5 4" />
            </svg>
          </span>
          <span className="brand-name">Playbook</span>
        </div>
        <input className="packet-name" value={workspace.packetName} onChange={(e) => setPacketName(e.target.value)} aria-label="Packet name" />
        <SavedBadge />
        <div className="spacer" />
        <button className="mini" onClick={undo} disabled={!past.length} title="Undo (⌘Z)">
          {I.undo()}
        </button>
        <button className="mini" onClick={redo} disabled={!future.length} title="Redo (⇧⌘Z)">
          {I.redo()}
        </button>
        <div className="divider" />
        <div className="themes" title="Screen style (doesn’t change the card’s meaning)">
          {(Object.keys(THEMES) as ThemeId[]).map((t) => (
            <button
              key={t}
              className={`theme-swatch${workspace.theme === t ? ' on' : ''}`}
              style={{ background: THEMES[t].paper, borderColor: THEMES[t].frame }}
              onClick={() => setTheme(t)}
              title={THEMES[t].name}
            >
              <span style={{ background: THEMES[t].ink.red }} />
              <span style={{ background: THEMES[t].ink.blue }} />
            </button>
          ))}
        </div>
        <select className="ruleset" value={workspace.ruleset} onChange={(e) => setRuleset(e.target.value as Ruleset)} title="Hash spacing">
          {(Object.keys(RULESET_LABEL) as Ruleset[]).map((r) => (
            <option key={r} value={r}>
              {RULESET_LABEL[r]} hashes
            </option>
          ))}
        </select>
        <button className="btn primary export-btn" onClick={() => setModal({ type: 'export' })} aria-label="Export" title="Export PDF or PowerPoint">
          {I.download()} <span className="btn-label">Export</span>
        </button>
      </header>

      <Sidebar />
      {cardsOpen && <div className="drawer-scrim" onClick={() => setCardsOpen(false)} aria-hidden="true" />}
      <main className="main">
        <Toolbar />
        <Editor />
      </main>
      <Inspector />

      {modal?.type === 'import' && <ImportDialog onClose={close} />}
      {modal?.type === 'export' && <ExportDialog onClose={close} />}
      {modal?.type === 'saveLook' && <SaveLookDialog key={modal.side + modal.name} side={modal.side} name={modal.name} onClose={close} />}
      {modal?.type === 'applyLook' && (
        <ApplyLookDialog key={modal.lookId + modal.cardIds.join()} lookId={modal.lookId} cardIds={modal.cardIds} title={modal.title} alias={modal.alias} onClose={close} />
      )}
      <Toasts />
    </div>
  );
}
