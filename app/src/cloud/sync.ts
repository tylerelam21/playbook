import { create } from 'zustand';
import { useStore, type State } from '../store';
import type { Card } from '../model/types';

// Keeps the team's cards and settings in the cloud in step with this browser.
//
// - Cards are one row each: only the cards that changed are sent, so two
//   coaches editing different cards never overwrite each other.
// - Everything else the staff shares is one settings document.
// - Per-device things (which card is open, where you are on the Schedule,
//   undo history) stay on the device.
// - Teammates' edits arrive live and replace the card here, unless this
//   device has its own unsent edit to that card (then ours goes up next).

export const SHARED_KEYS = ['workspace', 'looks', 'team', 'roster', 'resolved', 'learned', 'season', 'currentWeek', 'practice', 'overrides', 'templates', 'books', 'scouting'] as const;
type SharedKey = (typeof SHARED_KEYS)[number];
export type Settings = Partial<Pick<State, SharedKey>>;

export interface CardRow {
  id: string;
  data: Card;
  deleted: boolean;
  updated_by?: string | null;
}

// What the engine needs from the backend. Supabase in the app; a fake in tests.
export interface Backend {
  loadCards(teamId: string): Promise<CardRow[]>;
  loadSettings(teamId: string): Promise<Settings | null>;
  upsertCards(teamId: string, cards: Card[]): Promise<void>;
  deleteCards(teamId: string, ids: string[]): Promise<void>;
  saveSettings(teamId: string, data: Settings): Promise<void>;
  subscribe(teamId: string, on: { card: (row: CardRow) => void; settings: (data: Settings) => void }): () => void;
}

export type SyncStatus = 'off' | 'loading' | 'saving' | 'saved' | 'offline' | 'error';
export const useSync = create<{ status: SyncStatus; detail: string; lastSaved: number }>(() => ({ status: 'off', detail: '', lastSaved: 0 }));
const status = (s: SyncStatus, detail = '') => useSync.setState((p) => ({ status: s, detail, lastSaved: s === 'saved' ? Date.now() : p.lastSaved }));

// ---- Pure helpers (unit-tested) ----------------------------------------------------

export function diffCards(prev: Card[], next: Card[]): { upserts: Card[]; deletes: string[] } {
  const before = new Map(prev.map((c) => [c.id, c]));
  const after = new Set(next.map((c) => c.id));
  return {
    upserts: next.filter((c) => before.get(c.id) !== c),
    deletes: prev.filter((c) => !after.has(c.id)).map((c) => c.id),
  };
}

export const pickSettings = (s: State): Settings => Object.fromEntries(SHARED_KEYS.map((k) => [k, s[k]])) as Settings;
export const settingsChanged = (a: State, b: State) => SHARED_KEYS.some((k) => a[k] !== b[k]);

// ---- Engine ----------------------------------------------------------------------------

const BACKUP_KEY = 'gadraw.v1.before-sync';

export interface SyncHandle {
  stop: () => void;
  flush: () => Promise<void>;
}

export async function startSync(backend: Backend, teamId: string, opts: { debounceMs?: number } = {}): Promise<SyncHandle> {
  const wait = opts.debounceMs ?? 800;
  status('loading');
  let rows: CardRow[];
  let remoteSettings: Settings | null;
  try {
    [rows, remoteSettings] = await Promise.all([backend.loadCards(teamId), backend.loadSettings(teamId)]);
  } catch (e) {
    status('error', e instanceof Error ? e.message : String(e));
    throw e;
  }
  const live = rows.filter((r) => !r.deleted);
  const remoteEmpty = live.length === 0 && (!remoteSettings || Object.keys(remoteSettings).length === 0);

  let applying = false; // true while we write remote data into the store
  const apply = (fn: () => void) => {
    applying = true;
    try {
      fn();
    } finally {
      applying = false;
    }
  };

  if (remoteEmpty) {
    // A brand-new staff: this browser's cards and settings become the team's.
    const st = useStore.getState();
    await Promise.all([backend.upsertCards(teamId, st.cards), backend.saveSettings(teamId, pickSettings(st))]);
  } else {
    // Joining a staff that already has data: the team's copy wins. Keep this
    // browser's own copy aside in case it had something the team doesn't.
    const st = useStore.getState();
    try {
      localStorage.setItem(BACKUP_KEY, JSON.stringify({ at: Date.now(), cards: st.cards, settings: pickSettings(st) }));
    } catch {
      /* no storage: nothing to keep */
    }
    apply(() =>
      useStore.setState((s) => {
        const cards = live.map((r) => r.data);
        const activeId = cards.some((c) => c.id === s.activeId) ? s.activeId : (cards[0]?.id ?? s.activeId);
        return { ...(remoteSettings ?? {}), cards, activeId, past: [], future: [], ghost: null };
      }),
    );
  }

  // Edits made here, waiting to go up.
  let synced = useStore.getState();
  const dirtyCards = new Set<string>();
  const deleted = new Set<string>();
  let dirtySettings = false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let inflight: Promise<void> = Promise.resolve();
  const sending = new Set<string>(); // card ids in the request that's going up now
  let sendingSettings = false;

  const push = async () => {
    timer = undefined;
    const st = useStore.getState();
    const ups = st.cards.filter((c) => dirtyCards.has(c.id));
    const dels = [...deleted];
    const settings = dirtySettings ? pickSettings(st) : null;
    dirtyCards.clear();
    deleted.clear();
    dirtySettings = false;
    if (!ups.length && !dels.length && !settings) return;
    status('saving');
    ups.forEach((c) => sending.add(c.id));
    dels.forEach((id) => sending.add(id));
    sendingSettings = !!settings;
    try {
      await Promise.all([ups.length ? backend.upsertCards(teamId, ups) : null, dels.length ? backend.deleteCards(teamId, dels) : null, settings ? backend.saveSettings(teamId, settings) : null]);
      status('saved');
    } catch (e) {
      // Put them back so the next change (or reconnect) retries.
      ups.forEach((c) => dirtyCards.add(c.id));
      dels.forEach((id) => deleted.add(id));
      if (settings) dirtySettings = true;
      const offline = typeof navigator !== 'undefined' && navigator.onLine === false;
      status(offline ? 'offline' : 'error', e instanceof Error ? e.message : String(e));
      schedule(offline ? 5000 : 10000);
    } finally {
      sending.clear();
      sendingSettings = false;
    }
  };
  const schedule = (ms = wait) => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      inflight = inflight.then(push);
    }, ms);
  };

  const unsubStore = useStore.subscribe((s) => {
    const prev = synced;
    synced = s;
    if (applying) return;
    if (s.cards !== prev.cards) {
      const d = diffCards(prev.cards, s.cards);
      d.upserts.forEach((c) => {
        dirtyCards.add(c.id);
        deleted.delete(c.id);
      });
      d.deletes.forEach((id) => {
        deleted.add(id);
        dirtyCards.delete(id);
      });
    }
    if (settingsChanged(prev, s)) dirtySettings = true;
    if (dirtyCards.size || deleted.size || dirtySettings) schedule();
  });

  const unsubRemote = backend.subscribe(teamId, {
    card: (row) => {
      // Ours is newer: it's waiting to go up, or it's the echo of what we're sending.
      if (dirtyCards.has(row.id) || deleted.has(row.id) || sending.has(row.id)) return;
      apply(() =>
        useStore.setState((s) => {
          const has = s.cards.some((c) => c.id === row.id);
          if (row.deleted) {
            const cards = s.cards.filter((c) => c.id !== row.id);
            return { cards, activeId: s.activeId === row.id ? (cards[0]?.id ?? s.activeId) : s.activeId };
          }
          return { cards: has ? s.cards.map((c) => (c.id === row.id ? row.data : c)) : [...s.cards, row.data] };
        }),
      );
    },
    settings: (data) => {
      if (dirtySettings || sendingSettings) return;
      apply(() => useStore.setState({ ...data }));
    },
  });

  const onOnline = () => schedule(0);
  if (typeof window !== 'undefined') window.addEventListener('online', onOnline);
  status('saved');

  return {
    stop: () => {
      unsubStore();
      unsubRemote();
      clearTimeout(timer);
      if (typeof window !== 'undefined') window.removeEventListener('online', onOnline);
      status('off');
    },
    flush: async () => {
      if (timer) {
        clearTimeout(timer);
        timer = undefined;
        inflight = inflight.then(push);
      }
      await inflight;
    },
  };
}
