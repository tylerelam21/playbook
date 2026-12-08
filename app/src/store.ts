import { create } from 'zustand';
import { produce, type Draft } from 'immer';
import type { Card, Day, Ink, Look, PathPurpose, Side, ThemeId, Unit, Workspace, Ruleset, PlayPath } from './model/types';
import { defaultRoster, type Position } from './model/team';
import { defaultBooks, defaultScouting, defaultTemplates, type BookId, type ScoutNote, type TermGroup, type UnitTemplates } from './model/playbook';
import { defaultPractice, defaultSeason, overrideKey, type Period, type SeasonGroup, type UnitDefaults } from './model/season';
import { seedCards, seedOther } from './model/seed';
import { applyVersionTo, latest, versionFromCard } from './model/looks';
import { blankCard, id } from './model/samples';

export type Tool = 'select' | 'path' | 'offense' | 'defense' | 'note';

export interface PathPreset {
  key: PathPurpose;
  name: string;
  hint: string;
  style: Pick<PlayPath, 'line' | 'end' | 'ink' | 'curved'>;
}

export const PATH_PRESETS: PathPreset[] = [
  { key: 'rush', name: 'Rush', hint: 'Solid, arrow', style: { line: 'solid', end: 'arrow', ink: 'red', curved: true } },
  { key: 'drop', name: 'Drop', hint: 'Solid, arrow', style: { line: 'solid', end: 'arrow', ink: 'blue', curved: true } },
  { key: 'motion', name: 'Movement', hint: 'Wavy line', style: { line: 'zigzag', end: 'none', ink: 'blue', curved: false } },
  { key: 'route', name: 'Route', hint: 'Solid, arrow', style: { line: 'solid', end: 'arrow', ink: 'ink', curved: false } },
  { key: 'block', name: 'Block', hint: 'Solid, tee', style: { line: 'solid', end: 'tee', ink: 'ink', curved: false } },
  { key: 'other', name: 'Read / key', hint: 'Dashed', style: { line: 'dashed', end: 'none', ink: 'ink', curved: false } },
];

export type Modal =
  | { type: 'import' }
  | { type: 'export' }
  | { type: 'saveLook'; side: Side; name: string }
  | { type: 'applyLook'; lookId: string; cardIds: string[]; title: string; alias?: string }
  | null;

export interface Toast {
  id: string;
  text: string;
  tone: 'info' | 'warn' | 'good';
}

interface Snapshot {
  cards: Card[];
  looks: Look[];
  activeId: string;
}

interface Layer {
  visible: boolean;
  locked: boolean;
}

export interface Team {
  staff: string; // "Grady Football"
  coach: string; // for the avatar
  level: 'hs' | 'college';
  setUp: boolean; // finished the first-login steps
}

// Something the app learned from a coach's answer or fix, which they can delete.
export interface Learned {
  id: string;
  text: string;
  from: string;
  lookId?: string; // an alias this added to a saved look
  alias?: string;
}

export interface Nav {
  week: string;
  unit: Unit;
  day: Day;
  kind: 'scout' | 'install';
  folder: number | null; // open period folder (0 = whole day)
}

export interface State {
  workspace: Workspace;
  team: Team;
  roster: Position[];
  resolved: Record<string, string>; // rule collisions: pair key -> winning position id
  learned: Learned[];
  season: SeasonGroup[];
  currentWeek: string;
  practice: Record<Unit, UnitDefaults>;
  overrides: Record<string, Period[]>;
  nav: Nav;
  setTeam: (patch: Partial<Team>) => void;
  setNav: (patch: Partial<Nav>) => void;
  updatePosition: (id: string, patch: Partial<Position>) => void;
  resolveRule: (key: string, winnerId: string) => void;
  addLearned: (l: Omit<Learned, 'id'>) => void;
  removeLearned: (id: string) => void;
  setSeason: (season: SeasonGroup[]) => void;
  setPeriods: (week: string, unit: Unit, day: Day, periods: Period[] | null) => void;
  setPractice: (unit: Unit, patch: Partial<UnitDefaults>) => void;
  templates: Record<Unit, UnitTemplates>;
  setTemplate: (unit: Unit, patch: Partial<UnitTemplates>) => void;
  books: Record<BookId, TermGroup[]>;
  setBook: (book: BookId, groups: TermGroup[]) => void;
  scouting: Record<string, ScoutNote[]>;
  setScouting: (key: string, notes: ScoutNote[]) => void;
  // Copy cards into a week / unit / day (from the Library). Returns the new ids.
  copyCardsTo: (ids: string[], to: { week: string; unit: Unit; day: Day }) => string[];
  cards: Card[];
  looks: Look[];
  activeId: string;
  selection: string[];
  tool: Tool;
  preset: PathPurpose;
  layers: Record<Side, Layer>;
  past: Snapshot[];
  future: Snapshot[];
  toasts: Toast[];
  savedAt: number;
  zoom: number;
  modal: Modal;
  // A proposed (not yet applied) version of the active card, shown on the canvas.
  ghost: Card | null;
  setGhost: (c: Card | null) => void;
  cmdHeight: number; // space the command panel takes at the bottom of the canvas
  setCmdHeight: (h: number) => void;
  sideTab: 'cards' | 'looks';
  // Narrow screens only: the inspector is a slide-over panel instead of a column.
  inspectorOpen: boolean;
  setInspectorOpen: (open: boolean) => void;
  setModal: (m: Modal) => void;
  setSideTab: (t: 'cards' | 'looks') => void;

  // Record an undo step, then change the cards. Semantic edits on a Ready card
  // return it to Draft.
  commit: (fn: (cards: Draft<Card[]>, card: Draft<Card>) => void, opts?: { semantic?: boolean }) => void;
  // For continuous gestures: call begin() once, then live() on every move.
  // One undo step that edits several cards (dictated/typed commands).
  commitCards: (cardIds: string[], fn: (card: Draft<Card>) => void) => void;
  begin: () => void;
  live: (fn: (cards: Draft<Card[]>, card: Draft<Card>) => void) => void;
  end: () => void;
  undo: () => void;
  redo: () => void;

  setActive: (id: string) => void;
  select: (ids: string[]) => void;
  setTool: (t: Tool) => void;
  setPreset: (p: PathPurpose) => void;
  setTheme: (t: ThemeId) => void;
  setRuleset: (r: Ruleset) => void;
  setPacketName: (n: string) => void;
  toggleLayer: (side: Side, key: keyof Layer) => void;
  setZoom: (z: number) => void;

  addCard: (afterId?: string, card?: Card) => void;
  duplicateCard: (cardId: string) => void;
  deleteCard: (cardId: string) => void;
  moveCard: (from: number, to: number) => void;
  insertCards: (cards: Card[]) => void;

  // Saved team looks
  saveLook: (side: Side, name: string, aliases?: string[]) => Look | null;
  saveLookVersion: (lookId: string) => void; // from the active card
  applyLook: (lookId: string, cardIds: string[], v?: number) => void;
  updateLook: (lookId: string, patch: { name?: string; aliases?: string[] }) => void;
  deleteLook: (lookId: string) => void;
  restoreLookVersion: (lookId: string, v: number) => void;

  toast: (text: string, tone?: Toast['tone']) => void;
}

const STORAGE_KEY = 'gadraw.v1';
const PERSIST = ['workspace', 'cards', 'looks', 'activeId', 'team', 'roster', 'resolved', 'learned', 'season', 'currentWeek', 'practice', 'overrides', 'nav', 'templates', 'books', 'scouting'] as const;
type Persisted = Pick<State, (typeof PERSIST)[number]>;

function fresh(): Persisted {
  const roster = defaultRoster();
  const cards = [...seedCards(roster), ...seedOther(roster)];
  return {
    workspace: { packetName: 'Week 9 vs Falcons', ruleset: 'college', orientation: 'defense-view', theme: 'print' },
    cards,
    looks: [],
    activeId: cards[6].id,
    team: { staff: '', coach: 'Coach', level: 'college', setUp: false },
    roster,
    resolved: {},
    learned: [
      { id: id(), text: '“Chop” means Sam and Mike A-gap pressure.', from: 'From your Play 6 fix.' },
      { id: id(), text: '“Star” is the nickel.', from: 'From your Play 11 fix.' },
    ],
    season: defaultSeason(),
    currentWeek: 'w9',
    practice: defaultPractice(),
    overrides: {},
    nav: { week: 'w9', unit: 'offense', day: 'Wed', kind: 'scout', folder: null },
    templates: defaultTemplates(),
    books: defaultBooks(),
    scouting: defaultScouting(),
  };
}

function load(): Persisted {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const data = JSON.parse(raw);
      if (Array.isArray(data.cards) && data.roster) return { ...fresh(), ...data };
    }
  } catch {
    /* fall through to the sample season */
  }
  return fresh();
}

const initial = load();
const HISTORY_LIMIT = 200;
let gestureDirty = false;

export const useStore = create<State>((set, get) => {
  const snap = (): Snapshot => ({ cards: get().cards, looks: get().looks, activeId: get().activeId });

  const applyTo = (
    cards: Card[],
    activeId: string,
    fn: (cards: Draft<Card[]>, card: Draft<Card>) => void,
    semantic: boolean,
  ) => {
    let demoted = false;
    const next = produce(cards, (draft) => {
      const card = draft.find((c) => c.id === activeId);
      if (!card) return;
      fn(draft, card);
      if (semantic) {
        card.updatedAt = Date.now();
        card.version += 1;
        if (card.status === 'ready') {
          card.status = 'draft';
          demoted = true;
        }
      }
    });
    return { next, demoted };
  };

  return {
    ...initial,
    selection: [],
    tool: 'select',
    preset: 'rush',
    layers: { O: { visible: true, locked: false }, D: { visible: true, locked: false } },
    past: [],
    future: [],
    toasts: [],
    savedAt: Date.now(),
    zoom: 1,
    modal: null,
    ghost: null,
    setGhost: (ghost) => set({ ghost }),
    cmdHeight: 0,
    setCmdHeight: (cmdHeight) => set({ cmdHeight }),
    sideTab: 'cards',
    inspectorOpen: false,
    setInspectorOpen: (inspectorOpen) => set({ inspectorOpen }),
    setModal: (modal) => set({ modal }),
    setSideTab: (sideTab) => set({ sideTab }),

    commit: (fn, opts) => {
      const { cards, activeId } = get();
      const { next, demoted } = applyTo(cards, activeId, fn, opts?.semantic ?? true);
      if (next === cards) return;
      set((s) => ({ cards: next, past: [...s.past, snap()].slice(-HISTORY_LIMIT), future: [] }));
      if (demoted) get().toast('Edited a Ready card — it’s back to Draft for review.', 'warn');
    },

    commitCards: (cardIds, fn) => {
      const ids = new Set(cardIds);
      let demoted = 0;
      const prev = get().cards;
      const next = produce(prev, (draft) => {
        for (const c of draft) {
          if (!ids.has(c.id)) continue;
          const before = JSON.stringify(c);
          fn(c);
          if (JSON.stringify(c) === before) continue;
          c.updatedAt = Date.now();
          c.version += 1;
          if (c.status === 'ready') {
            c.status = 'draft';
            demoted++;
          }
        }
      });
      if (next === prev) return;
      set((s) => ({ cards: next, past: [...s.past, snap()].slice(-HISTORY_LIMIT), future: [] }));
      if (demoted) get().toast(`${demoted} Ready card${demoted > 1 ? 's' : ''} changed — back to Draft for review.`, 'warn');
    },

    begin: () => {
      gestureDirty = false;
      set((s) => ({ past: [...s.past, snap()].slice(-HISTORY_LIMIT), future: [] }));
    },
    live: (fn) => {
      const { cards, activeId } = get();
      const { next } = applyTo(cards, activeId, fn, false);
      if (next !== cards) {
        gestureDirty = true;
        set({ cards: next });
      }
    },
    end: () => {
      if (!gestureDirty) {
        set((s) => ({ past: s.past.slice(0, -1) }));
        return;
      }
      // Count the whole gesture as one semantic edit.
      const { next, demoted } = applyTo(get().cards, get().activeId, () => {}, true);
      set({ cards: next });
      if (demoted) get().toast('Edited a Ready card — it’s back to Draft for review.', 'warn');
    },

    undo: () => {
      const { past } = get();
      if (!past.length) return;
      const prev = past[past.length - 1];
      set((s) => ({ ...prev, past: s.past.slice(0, -1), future: [snap(), ...s.future], selection: [] }));
    },
    redo: () => {
      const { future } = get();
      if (!future.length) return;
      const nxt = future[0];
      set((s) => ({ ...nxt, future: s.future.slice(1), past: [...s.past, snap()], selection: [] }));
    },

    setActive: (cid) => set({ activeId: cid, selection: [] }),
    select: (ids) => set({ selection: ids }),
    setTool: (tool) => set({ tool, selection: tool === 'path' ? get().selection : [] }),
    setPreset: (preset) => set({ preset, tool: 'path' }),
    setTheme: (theme) => set((s) => ({ workspace: { ...s.workspace, theme } })),
    setRuleset: (ruleset) => set((s) => ({ workspace: { ...s.workspace, ruleset } })),
    setPacketName: (packetName) => set((s) => ({ workspace: { ...s.workspace, packetName } })),
    toggleLayer: (side, key) =>
      set((s) => ({ layers: { ...s.layers, [side]: { ...s.layers[side], [key]: !s.layers[side][key] } } })),
    setZoom: (zoom) => set({ zoom: Math.min(2.5, Math.max(0.4, zoom)) }),

    addCard: (afterId, card) => {
      const { cards } = get();
      const idx = afterId ? cards.findIndex((c) => c.id === afterId) : cards.length - 1;
      const { nav } = get();
      // New cards go where the coach is looking: this week, unit, day and period.
      const sameDay = cards.filter((c) => c.weekId === nav.week && c.side === nav.unit && c.day === nav.day);
      const nums = sameDay.map((c) => parseInt(c.playNo, 10)).filter((n) => !Number.isNaN(n));
      const fresh = card ?? {
        ...blankCard(String((nums.length ? Math.max(...nums) : 0) + 1)),
        weekId: nav.week,
        side: nav.unit,
        day: nav.day,
        period: nav.folder ? String(nav.folder) : get().cards.find((c) => c.id === afterId)?.period ?? '',
        mode: nav.kind === 'install' ? ('install' as const) : undefined,
        teaching: nav.kind === 'install' ? { assignments: [], cues: '' } : undefined,
      };
      const next = [...cards.slice(0, idx + 1), fresh, ...cards.slice(idx + 1)];
      set((s) => ({ cards: next, activeId: fresh.id, selection: [], past: [...s.past, snap()], future: [] }));
    },
    duplicateCard: (cardId) => {
      const src = get().cards.find((c) => c.id === cardId);
      if (!src) return;
      // New ids for every object; paths and notes keep pointing at the right copies.
      const map = new Map<string, string>();
      const players = src.players.map((p) => {
        const nid = id();
        map.set(p.id, nid);
        return { ...p, id: nid };
      });
      const copy: Card = {
        ...structuredClone(src),
        id: id(),
        status: 'draft',
        version: 1,
        updatedAt: Date.now(),
        players,
        paths: src.paths.map((p) => ({ ...structuredClone(p), id: id(), ownerId: p.ownerId ? map.get(p.ownerId) ?? null : null })),
        notes: src.notes.map((n) => ({ ...n, id: id(), anchorId: n.anchorId ? map.get(n.anchorId) ?? null : null })),
        teaching: src.teaching && {
          cues: src.teaching.cues,
          assignments: src.teaching.assignments.map((a) => ({ ...a, id: id(), playerId: a.playerId ? map.get(a.playerId) ?? null : null })),
        },
      };
      get().addCard(cardId, copy);
      get().toast(`Duplicated card ${src.playNo || ''}`.trim(), 'good');
    },
    deleteCard: (cardId) => {
      const { cards, activeId } = get();
      if (cards.length <= 1) {
        get().toast('A packet needs at least one card.', 'warn');
        return;
      }
      const idx = cards.findIndex((c) => c.id === cardId);
      const next = cards.filter((c) => c.id !== cardId);
      const nextActive = activeId === cardId ? next[Math.min(idx, next.length - 1)].id : activeId;
      set((s) => ({ cards: next, activeId: nextActive, selection: [], past: [...s.past, snap()], future: [] }));
      get().toast('Card deleted — press ⌘Z to bring it back.', 'info');
    },
    moveCard: (from, to) => {
      const cards = [...get().cards];
      const [c] = cards.splice(from, 1);
      cards.splice(to, 0, c);
      set((s) => ({ cards, past: [...s.past, snap()], future: [] }));
    },
    insertCards: (newCards) => {
      if (!newCards.length) return;
      set((s) => ({
        cards: [...s.cards, ...newCards],
        activeId: newCards[0].id,
        selection: [],
        past: [...s.past, snap()],
        future: [],
      }));
    },

    saveLook: (side, name, aliases = []) => {
      const { cards, activeId, looks } = get();
      const card = cards.find((c) => c.id === activeId);
      const clean = name.trim();
      if (!card || !clean) return null;
      if (!card.players.some((p) => p.side === side)) {
        get().toast(`This card has no ${side === 'O' ? 'offensive players' : 'defenders'} to save.`, 'warn');
        return null;
      }
      const version = versionFromCard(card, side, 1);
      const look: Look = { id: id(), side, name: clean, aliases, versions: [version], createdAt: Date.now() };
      // Link this card to the new look (not a semantic change: the drawing is the same).
      const nextCards = produce(cards, (draft) => {
        const c = draft.find((x) => x.id === activeId)!;
        applyVersionTo(c, look, version);
      });
      set((s) => ({ looks: [...looks, look], cards: nextCards, past: [...s.past, snap()].slice(-HISTORY_LIMIT), future: [] }));
      return look;
    },

    saveLookVersion: (lookId) => {
      const { cards, activeId, looks } = get();
      const card = cards.find((c) => c.id === activeId);
      const look = looks.find((l) => l.id === lookId);
      if (!card || !look) return;
      const version = versionFromCard(card, look.side, latest(look).v + 1);
      const updated = { ...look, versions: [...look.versions, version] };
      const nextCards = produce(cards, (draft) => {
        const c = draft.find((x) => x.id === activeId)!;
        applyVersionTo(c, updated, version);
      });
      set((s) => ({
        looks: looks.map((l) => (l.id === lookId ? updated : l)),
        cards: nextCards,
        past: [...s.past, snap()].slice(-HISTORY_LIMIT),
        future: [],
      }));
    },

    applyLook: (lookId, cardIds, v) => {
      const look = get().looks.find((l) => l.id === lookId);
      if (!look || !cardIds.length) return;
      const version = (v ? look.versions.find((x) => x.v === v) : undefined) ?? latest(look);
      const ids = new Set(cardIds);
      let demoted = 0;
      const nextCards = produce(get().cards, (draft) => {
        for (const c of draft) {
          if (!ids.has(c.id)) continue;
          applyVersionTo(c, look, version);
          c.version += 1;
          c.updatedAt = Date.now();
          if (c.status === 'ready') {
            c.status = 'draft';
            demoted++;
          }
        }
      });
      set((s) => ({ cards: nextCards, past: [...s.past, snap()].slice(-HISTORY_LIMIT), future: [] }));
      if (demoted) get().toast(`${demoted} Ready card${demoted > 1 ? 's' : ''} changed — back to Draft for review.`, 'warn');
    },

    updateLook: (lookId, patch) =>
      set((s) => ({
        looks: s.looks.map((l) => (l.id === lookId ? { ...l, ...patch } : l)),
        past: [...s.past, snap()].slice(-HISTORY_LIMIT),
        future: [],
      })),

    deleteLook: (lookId) => {
      set((s) => ({ looks: s.looks.filter((l) => l.id !== lookId), past: [...s.past, snap()].slice(-HISTORY_LIMIT), future: [] }));
      get().toast('Look deleted. Cards that used it keep their drawing. ⌘Z to undo.', 'info');
    },

    restoreLookVersion: (lookId, v) => {
      const look = get().looks.find((l) => l.id === lookId);
      const old = look?.versions.find((x) => x.v === v);
      if (!look || !old) return;
      const restored = { ...structuredClone(old), v: latest(look).v + 1, savedAt: Date.now() };
      set((s) => ({
        looks: s.looks.map((l) => (l.id === lookId ? { ...l, versions: [...l.versions, restored] } : l)),
        past: [...s.past, snap()].slice(-HISTORY_LIMIT),
        future: [],
      }));
      get().toast(`Restored v${v} as v${restored.v}. Cards aren’t changed until you update them.`, 'good');
    },

    setTeam: (patch) => set((st) => ({ team: { ...st.team, ...patch }, workspace: patch.level ? { ...st.workspace, ruleset: patch.level } : st.workspace })),
    setNav: (patch) => set((st) => ({ nav: { ...st.nav, ...patch } })),
    updatePosition: (pid, patch) => {
      const before = get().roster.find((p) => p.id === pid);
      if (!before) return;
      set((st) => ({ roster: st.roster.map((p) => (p.id === pid ? { ...p, ...patch, source: 'you' } : p)), past: [...st.past, snap()].slice(-HISTORY_LIMIT), future: [] }));
      // A new letter prints on every card that uses the position, except Ready
      // cards, which keep what was approved.
      if (patch.letter !== undefined && patch.letter !== before.letter) {
        let ready = 0;
        const cards = produce(get().cards, (draft) => {
          for (const c of draft) {
            const hit = c.players.filter((p) => p.role === pid);
            if (!hit.length) continue;
            if (c.status === 'ready') {
              ready++;
              continue;
            }
            for (const p of hit) p.label = patch.letter!;
          }
        });
        set({ cards });
        if (ready) get().toast(`${ready} Ready card${ready > 1 ? 's keep' : ' keeps'} the old letter until you reopen ${ready > 1 ? 'them' : 'it'}.`, 'info');
      }
    },
    resolveRule: (key, winnerId) => set((st) => ({ resolved: { ...st.resolved, [key]: winnerId }, past: [...st.past, snap()].slice(-HISTORY_LIMIT), future: [] })),
    addLearned: (l) => set((st) => ({ learned: [...st.learned, { ...l, id: id() }] })),
    removeLearned: (lid) => {
      const l = get().learned.find((x) => x.id === lid);
      if (l?.lookId && l.alias) {
        const look = get().looks.find((x) => x.id === l.lookId);
        if (look) get().updateLook(look.id, { aliases: look.aliases.filter((a) => a !== l.alias) });
      }
      set((st) => ({ learned: st.learned.filter((x) => x.id !== lid) }));
    },
    setSeason: (season) => set({ season }),
    setPeriods: (week, unit, day, periods) =>
      set((st) => {
        const overrides = { ...st.overrides };
        const k = overrideKey(week, unit, day);
        if (periods) overrides[k] = periods;
        else delete overrides[k];
        return { overrides };
      }),

    setPractice: (unit, patch) => set((st) => ({ practice: { ...st.practice, [unit]: { ...st.practice[unit], ...patch } } })),
    setTemplate: (unit, patch) => set((st) => ({ templates: { ...st.templates, [unit]: { ...st.templates[unit], ...patch } } })),
    setBook: (book, groups) => set((st) => ({ books: { ...st.books, [book]: groups } })),
    setScouting: (key, notes) => set((st) => ({ scouting: { ...st.scouting, [key]: notes } })),
    copyCardsTo: (ids, to) => {
      const src = get().cards.filter((c) => ids.includes(c.id));
      const made = src.map((c) => ({ ...structuredClone(c), id: id(), weekId: to.week, side: to.unit, day: to.day, status: 'draft' as const, updatedAt: Date.now() }));
      set((st) => ({ cards: [...st.cards, ...made], past: [...st.past, snap()].slice(-HISTORY_LIMIT), future: [] }));
      return made.map((c) => c.id);
    },

    toast: (text, tone = 'info') => {
      const t = { id: id(), text, tone };
      set((s) => ({ toasts: [...s.toasts.slice(-3), t] }));
      setTimeout(() => set((s) => ({ toasts: s.toasts.filter((x) => x.id !== t.id) })), 3600);
    },
  };
});

// Autosave (debounced) to this browser.
let saveTimer: ReturnType<typeof setTimeout> | undefined;
useStore.subscribe((s, prev) => {
  if (PERSIST.every((k) => s[k] === prev[k])) return;
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    const st = useStore.getState();
    const data = Object.fromEntries(PERSIST.map((k) => [k, st[k]]));
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
      useStore.setState({ savedAt: Date.now() });
    } catch {
      /* storage unavailable (private mode, sandboxed frame) — keep working in memory */
    }
  }, 400);
});

export const activeCard = (s: State) => s.cards.find((c) => c.id === s.activeId) ?? s.cards[0];

export function inkFor(purpose: PathPurpose): Ink {
  return PATH_PRESETS.find((p) => p.key === purpose)?.style.ink ?? 'ink';
}
