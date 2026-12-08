import { useStore } from '../store';
import type { Hash } from '../model/types';
import { fitSplits, realign } from '../model/team';
import { fieldLimits } from '../model/field';

const SPOT_NAME: Record<Hash, string> = { L: 'left hash', LM: 'left middle', M: 'middle', RM: 'right middle', R: 'right hash' };

// Move the ball, then re-run each defender's side rule (field/boundary and
// strength can change with the hash). Players off the field get a warning.
export function changeHash(h: Hash) {
  const st = useStore.getState();
  let moved = 0;
  let pulled = 0;
  st.commit((_, c) => {
    c.hash = h;
    moved = realign(c, st.roster);
    pulled = fitSplits(c, st.workspace.ruleset);
  });
  const after = useStore.getState();
  const card = after.cards.find((c) => c.id === after.activeId)!;
  const lim = fieldLimits(h, after.workspace.ruleset);
  const off = card.players.filter((p) => p.x < lim.min || p.x > lim.max).length;
  if (moved) st.toast(`Ball on the ${SPOT_NAME[h]}. ${moved} defender${moved > 1 ? 's' : ''} switched sides to follow their rule.`, 'info');
  if (pulled) st.toast(`${pulled} receiver split${pulled > 1 ? 's' : ''} cut down to stay inside the sideline.`, 'info');
  if (off) st.toast(`${off} player${off > 1 ? 's are' : ' is'} off the field on the ${SPOT_NAME[h]}. Adjust their split.`, 'warn');
}
