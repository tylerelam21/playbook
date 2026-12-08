import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { useStore } from '../../store';
import { blankCard } from '../../model/samples';
import type { Card } from '../../model/types';
import { diffCards, startSync, type Backend, type CardRow, type Settings, type SyncHandle } from '../sync';

// An in-memory backend that records what was sent and lets tests push
// "teammate" changes in.
function fakeBackend(seed: { rows?: CardRow[]; settings?: Settings | null } = {}) {
  const sent = { upserts: [] as string[][], deletes: [] as string[][], settings: 0 };
  let on: Parameters<Backend['subscribe']>[1] | null = null;
  let fail = 0;
  const be: Backend = {
    loadCards: async () => seed.rows ?? [],
    loadSettings: async () => seed.settings ?? null,
    upsertCards: async (_t, cards) => {
      if (fail > 0) {
        fail--;
        throw new Error('network down');
      }
      sent.upserts.push(cards.map((c) => c.id));
    },
    deleteCards: async (_t, ids) => void sent.deletes.push(ids),
    saveSettings: async () => void sent.settings++,
    subscribe: (_t, handlers) => {
      on = handlers;
      return () => (on = null);
    },
  };
  return { be, sent, remote: () => on!, failNext: (n = 1) => (fail = n) };
}

const card = (id: string, play = ''): Card => ({ ...blankCard(id), id, play });
const initial = useStore.getState();
let handle: SyncHandle | null = null;

beforeEach(() => {
  useStore.setState({ ...initial, cards: [card('a', 'Roy 11 Bang'), card('b', 'Rich 11 Bang')], activeId: 'a', past: [], future: [] });
});
afterEach(() => {
  handle?.stop();
  handle = null;
});

describe('diffCards', () => {
  it('finds changed, added and removed cards by identity', () => {
    const a = card('a'), b = card('b'), c = card('c');
    const a2 = { ...a, play: 'x' };
    expect(diffCards([a, b], [a2, c])).toEqual({ upserts: [a2, c], deletes: ['b'] });
    expect(diffCards([a, b], [a, b])).toEqual({ upserts: [], deletes: [] });
  });
});

describe('sync engine', () => {
  it('uploads this browser’s cards and settings to a brand-new staff', async () => {
    const f = fakeBackend();
    handle = await startSync(f.be, 't1', { debounceMs: 5 });
    expect(f.sent.upserts).toEqual([['a', 'b']]);
    expect(f.sent.settings).toBe(1);
  });

  it('takes the staff’s cards and settings when joining one that has data', async () => {
    const f = fakeBackend({ rows: [{ id: 'z', data: card('z', 'Lead 22 Power'), deleted: false }, { id: 'gone', data: card('gone'), deleted: true }], settings: { currentWeek: 'w10' } });
    handle = await startSync(f.be, 't1', { debounceMs: 5 });
    const st = useStore.getState();
    expect(st.cards.map((c) => c.id)).toEqual(['z']);
    expect(st.activeId).toBe('z');
    expect(st.currentWeek).toBe('w10');
    expect(f.sent.upserts).toEqual([]); // nothing echoed back up
  });

  it('sends only the card that changed, and deletes', async () => {
    const f = fakeBackend({ rows: [{ id: 'a', data: card('a'), deleted: false }, { id: 'b', data: card('b'), deleted: false }] });
    handle = await startSync(f.be, 't1', { debounceMs: 5 });
    useStore.getState().commit((_, c) => {
      c.play = 'Rock 63 Sail';
    });
    useStore.getState().deleteCard('b');
    await handle.flush();
    expect(f.sent.upserts).toEqual([['a']]);
    expect(f.sent.deletes).toEqual([['b']]);
  });

  it('applies a teammate’s edit, but not over an edit of ours still waiting to go up', async () => {
    const f = fakeBackend({ rows: [{ id: 'a', data: card('a'), deleted: false }, { id: 'b', data: card('b'), deleted: false }] });
    handle = await startSync(f.be, 't1', { debounceMs: 1000 });
    f.remote().card({ id: 'b', data: card('b', 'From a teammate'), deleted: false });
    expect(useStore.getState().cards.find((c) => c.id === 'b')!.play).toBe('From a teammate');
    // Their change didn't get sent back up.
    await handle.flush();
    expect(f.sent.upserts).toEqual([]);
    // We edit card a; a teammate's older copy of a arrives before ours is sent.
    useStore.getState().commit((_, c) => {
      c.play = 'Ours';
    });
    f.remote().card({ id: 'a', data: card('a', 'Theirs'), deleted: false });
    expect(useStore.getState().cards.find((c) => c.id === 'a')!.play).toBe('Ours');
    await handle.flush();
    expect(f.sent.upserts).toEqual([['a']]);
    // A teammate deletes card b.
    f.remote().card({ id: 'b', data: card('b'), deleted: true });
    expect(useStore.getState().cards.map((c) => c.id)).toEqual(['a']);
  });

  it('sends settings changes once, and takes a teammate’s', async () => {
    const f = fakeBackend({ rows: [{ id: 'a', data: card('a'), deleted: false }], settings: { currentWeek: 'w9' } });
    handle = await startSync(f.be, 't1', { debounceMs: 5 });
    useStore.getState().setTemplate('offense', { scout: 'big' });
    useStore.getState().setTemplate('offense', { install: 'deck' });
    await handle.flush();
    expect(f.sent.settings).toBe(1);
    f.remote().settings({ currentWeek: 'w10' });
    expect(useStore.getState().currentWeek).toBe('w10');
  });

  it('keeps an edit that failed to send and retries it', async () => {
    const f = fakeBackend({ rows: [{ id: 'a', data: card('a'), deleted: false }] });
    handle = await startSync(f.be, 't1', { debounceMs: 5 });
    f.failNext();
    useStore.getState().commit((_, c) => {
      c.play = 'Try 1';
    });
    await handle.flush();
    expect(f.sent.upserts).toEqual([]);
    useStore.getState().commit((_, c) => {
      c.period = '4';
    });
    await handle.flush();
    expect(f.sent.upserts).toEqual([['a']]);
  });
});

describe('sync engine failures', () => {
  it('reports an error instead of hanging when the staff can’t be loaded', async () => {
    const { useSync } = await import('../sync');
    const f = fakeBackend();
    f.be.loadCards = async () => {
      throw new Error('offline');
    };
    await expect(startSync(f.be, 't1')).rejects.toThrow('offline');
    expect(useSync.getState().status).toBe('error');
  });
});
