import { useEffect } from 'react';
import { useStore } from './store';
import type { Unit } from './model/types';
import { Footer, TopBar, Toasts, useRoute } from './ga/Shell';
import { Schedule } from './ga/views/Schedule';
import { Review } from './ga/views/Review';
import { Questions } from './ga/views/Questions';
import { Print } from './ga/views/Print';
import { DefId } from './ga/views/DefId';
import { NewScript } from './ga/views/NewScript';
import { Help, Later, Welcome } from './ga/views/Misc';
import { Defaults } from './ga/views/Defaults';
import { Templates } from './ga/views/Templates';
import { Library } from './ga/views/Library';
import { Playbook } from './ga/views/Playbook';
import { ApplyLookDialog, SaveLookDialog } from './ui/LookDialogs';

// Menu shortcuts that open the Schedule filtered to a unit and kind.
const REDIRECT: Record<string, [Unit, 'scout' | 'install']> = {
  'scout-cards': ['offense', 'scout'],
  'defense-scout-cards': ['defense', 'scout'],
  'special-scout-cards': ['special', 'scout'],
  'offense-installs': ['offense', 'install'],
  'defense-installs': ['defense', 'install'],
  'special-installs': ['special', 'install'],
};

export default function App() {
  const route = useRoute();
  const setUp = useStore((s) => s.team.setUp);
  const modal = useStore((s) => s.modal);
  const setModal = useStore((s) => s.setModal);
  const close = () => setModal(null);

  useEffect(() => {
    const r = REDIRECT[route];
    if (r) {
      useStore.getState().setNav({ unit: r[0], kind: r[1], folder: null });
      location.replace('#schedule');
    }
  }, [route]);

  // First login: the welcome steps until the staff finishes them.
  const view = !setUp ? 'welcome' : route;

  // Every new screen starts at the top. Keyed on the view, not the route:
  // finishing the welcome steps swaps the screen while the route stays
  // 'schedule', and would otherwise keep the welcome page's scroll.
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [view]);
  let body: React.ReactNode;
  switch (view) {
    case 'welcome':
      body = <Welcome />;
      break;
    case 'review':
      body = <Review />;
      break;
    case 'questions':
      body = <Questions />;
      break;
    case 'export':
      body = <Print />;
      break;
    case 'def-id':
      body = <DefId />;
      break;
    case 'new-script':
      body = <NewScript />;
      break;
    case 'help':
      body = <Help />;
      break;
    case 'off-id':
      body = <Playbook book="off-id" />;
      break;
    default: {
      // Unit pages: offense-library, defense-templates, special-defaults, …
      const m = view.match(/^(offense|defense|special)-(defaults|templates|library|playbook)$/);
      if (m) {
        const u = m[1] as Unit;
        body = m[2] === 'defaults' ? <Defaults key={u} unit={u} /> : m[2] === 'templates' ? <Templates key={u} unit={u} /> : m[2] === 'library' ? <Library key={u} unit={u} /> : <Playbook key={u} book={u} />;
      } else body = view.startsWith('later/') ? <Later route={view} /> : <Schedule />;
    }
  }

  return (
    <>
      <TopBar route={view} />
      <main>
        <div className="wrap">{body}</div>
      </main>
      <Footer />
      {modal?.type === 'saveLook' && <SaveLookDialog key={modal.side + modal.name} side={modal.side} name={modal.name} onClose={close} />}
      {modal?.type === 'applyLook' && (
        <ApplyLookDialog key={modal.lookId + modal.cardIds.join()} lookId={modal.lookId} cardIds={modal.cardIds} title={modal.title} alias={modal.alias} onClose={close} />
      )}
      <Toasts />
    </>
  );
}
