import { useState } from 'react';
import { useStore } from '../../store';
import { UNIT_NAME } from '../../model/season';
import { BOOK_TITLE, type BookId, type TermGroup } from '../../model/playbook';
import { id } from '../../model/samples';

const LEDE: Record<BookId, string> = {
  offense: 'Our formations, motions and plays, in our own words. The app uses these to read your explanations.',
  defense: 'Our fronts, coverages and calls, in our own words. The app uses these to read your explanations.',
  special: 'Our units and calls, in our own words.',
  'off-id': 'How our staff names what an offense does. The app uses these names to read your explanations and label every card.',
};

export function Playbook({ book }: { book: BookId }) {
  const { books, setBook, looks, toast } = useStore();
  const groups = books[book];
  const [openId, setOpen] = useState<string | null>(null);
  const unit = book === 'off-id' ? 'defense' : book;
  const open = groups.find((g) => g.id === openId) ?? null;
  // Saved looks are named too: show them with formations / fronts.
  const lookSide = book === 'offense' ? 'O' : book === 'defense' ? 'D' : book === 'off-id' ? 'O' : null;
  const lookGroup = book === 'defense' ? 'fronts' : 'formations';
  const saved = lookSide ? looks.filter((l) => l.side === lookSide) : [];

  const change = (gid: string, fn: (g: TermGroup) => TermGroup) => setBook(book, groups.map((g) => (g.id === gid ? fn(g) : g)));

  return (
    <>
      <section className="row" style={{ alignItems: 'flex-end', justifyContent: 'space-between', gap: 28 }}>
        <div style={{ flex: '1 1 520px' }}>
          <div className="label">
            {UNIT_NAME[unit]} · {BOOK_TITLE[book]}
          </div>
          <h1>{BOOK_TITLE[book]}</h1>
          <p className="lede">{LEDE[book]}</p>
        </div>
        <button className="btn2" onClick={() => toast('Reading your playbook PDF or install deck is coming in a later update. For now, add names here.')}>
          Upload playbook <span className="later-chip">Soon</span>
        </button>
      </section>
      <section style={{ marginTop: 40, display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(240px,1fr))', gap: 20 }}>
        {groups.map((g) => {
          const named = g.terms.filter((t) => t.name.trim());
          const extra = g.id === lookGroup ? saved.length : 0;
          return (
            <button
              key={g.id}
              className="panel"
              aria-expanded={openId === g.id}
              onClick={() => setOpen(openId === g.id ? null : g.id)}
              style={{ display: 'flex', flexDirection: 'column', justifyContent: 'flex-start', alignItems: 'stretch', textAlign: 'left', cursor: 'pointer', border: openId === g.id ? '2px solid var(--green)' : undefined, font: 'inherit', color: 'inherit' }}
            >
              <div className="row" style={{ justifyContent: 'space-between', alignItems: 'baseline', gap: 8 }}>
                <h3 className="serif" style={{ fontSize: 30, margin: 0 }}>
                  {g.title}
                </h3>
                <span className="label">{named.length + extra} named</span>
              </div>
              <p style={{ color: 'var(--body)', margin: '10px 0 0' }}>{named.length ? named.slice(0, 4).map((t) => t.name).join(', ') + (named.length > 4 ? ' and more.' : '.') : `Nothing yet: ${g.hint}`}</p>
              <span style={{ color: 'var(--green)', fontWeight: 600, marginTop: 'auto', paddingTop: 10 }}>{openId === g.id ? 'Close' : 'Open'}</span>
            </button>
          );
        })}
      </section>
      {open && (
        <section style={{ marginTop: 28, maxWidth: 900 }}>
          <div className="sect">
            <h2>{open.title}</h2>
            <span className="label">Name · what it means to our staff</span>
          </div>
          {open.terms.map((t) => (
            <div key={t.id} style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center', padding: '10px 0', borderBottom: '1px solid var(--line)' }}>
              <input type="text" aria-label="Name" value={t.name} placeholder="Name" style={{ flex: '1 1 160px', width: 'auto' }} onChange={(e) => change(open.id, (g) => ({ ...g, terms: g.terms.map((x) => (x.id === t.id ? { ...x, name: e.target.value } : x)) }))} />
              <input type="text" aria-label={`What ${t.name || 'it'} means`} value={t.note} placeholder="What it means, in your words" style={{ flex: '3 1 300px', width: 'auto' }} onChange={(e) => change(open.id, (g) => ({ ...g, terms: g.terms.map((x) => (x.id === t.id ? { ...x, note: e.target.value } : x)) }))} />
              <button className="btn2" aria-label={`Remove ${t.name}`} onClick={() => change(open.id, (g) => ({ ...g, terms: g.terms.filter((x) => x.id !== t.id) }))}>
                Remove
              </button>
            </div>
          ))}
          <div className="row" style={{ paddingTop: 12, alignItems: 'center' }}>
            <button className="btn2" onClick={() => change(open.id, (g) => ({ ...g, terms: [...g.terms, { id: id(), name: '', note: '' }] }))}>
              + Add a name
            </button>
            <span className="label">Saved as you type. The fix bar uses these right away.</span>
          </div>
          {open.id === lookGroup && saved.length > 0 && (
            <div style={{ marginTop: 22 }}>
              <div className="label" style={{ marginBottom: 6 }}>
                Saved team looks (drawn, so cards can use them by name)
              </div>
              <p style={{ margin: 0 }}>{saved.map((l) => [l.name, ...l.aliases].join(' / ')).join(' · ')}</p>
            </div>
          )}
        </section>
      )}
    </>
  );
}
