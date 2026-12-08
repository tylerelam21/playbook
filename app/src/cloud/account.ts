import { create } from 'zustand';
import type { Session } from '@supabase/supabase-js';
import { cloudConfigured, supabase, supabaseBackend } from './supabase';
import { startSync, type SyncHandle } from './sync';
import { useStore } from '../store';

// Who is signed in, which staff they're working in, and that staff's people.

export interface TeamRow {
  id: string;
  name: string;
  role: 'owner' | 'coach';
}
export interface Member {
  user_id: string;
  email: string;
  name: string;
  role: 'owner' | 'coach';
}
export interface Invite {
  email: string;
  created_at: string;
}

interface AccountState {
  configured: boolean;
  ready: boolean; // session check finished
  session: Session | null;
  teams: TeamRow[];
  teamId: string | null;
  members: Member[];
  invites: Invite[];
  busy: boolean;
}

export const useAccount = create<AccountState>(() => ({
  configured: cloudConfigured,
  ready: !cloudConfigured,
  session: null,
  teams: [],
  teamId: null,
  members: [],
  invites: [],
  busy: false,
}));

const TEAM_KEY = 'gadraw.team';
let sync: SyncHandle | null = null;
const toast = (t: string, tone: 'info' | 'good' | 'warn' = 'info') => useStore.getState().toast(t, tone);
const displayName = (s: Session | null) => (s?.user.user_metadata?.full_name as string) || (s?.user.user_metadata?.name as string) || useStore.getState().team.coach || '';

export const myEmail = () => useAccount.getState().session?.user.email ?? '';

export async function initAccount() {
  if (!supabase) return;
  const { data } = await supabase.auth.getSession();
  useAccount.setState({ session: data.session, ready: true });
  if (data.session) await afterSignIn();
  supabase.auth.onAuthStateChange((event, session) => {
    const had = useAccount.getState().session;
    useAccount.setState({ session });
    if (event === 'SIGNED_IN' && !had) void afterSignIn();
    if (event === 'SIGNED_OUT') void stopTeam();
  });
}

// Join any staff that invited this email, then open the last staff used.
async function afterSignIn() {
  if (!supabase) return;
  const s = useAccount.getState().session;
  const name = displayName(s);
  if (name && useStore.getState().team.coach === 'Coach') useStore.getState().setTeam({ coach: name });
  if (!useStore.getState().team.setUp) useStore.getState().setTeam({ setUp: true });
  const joined = await supabase.rpc('accept_invites', { member_name: name });
  if (!joined.error && joined.data > 0) toast(`You joined ${joined.data === 1 ? 'a staff' : `${joined.data} staffs`} that invited you.`, 'good');
  const teams = await loadTeams();
  const saved = localStorage.getItem(TEAM_KEY);
  const pick = teams.find((t) => t.id === saved) ?? (teams.length === 1 ? teams[0] : null);
  if (pick) await openTeam(pick.id);
}

export async function loadTeams(): Promise<TeamRow[]> {
  if (!supabase) return [];
  const uid = useAccount.getState().session?.user.id;
  const { data, error } = await supabase.from('team_members').select('role, teams(id, name)').eq('user_id', uid ?? '');
  if (error) {
    toast(`Couldn’t load your staff: ${error.message}`, 'warn');
    return [];
  }
  const teams = (data ?? []).map((r) => {
    const t = r.teams as unknown as { id: string; name: string };
    return { id: t.id, name: t.name, role: r.role as TeamRow['role'] };
  });
  useAccount.setState({ teams });
  return teams;
}

export async function openTeam(teamId: string) {
  if (!supabase) return;
  await stopTeam();
  useAccount.setState({ busy: true, teamId });
  try {
    localStorage.setItem(TEAM_KEY, teamId);
    sync = await startSync(supabaseBackend(supabase), teamId);
    await loadPeople();
  } catch (e) {
    useAccount.setState({ teamId: null });
    toast(`Couldn’t open your staff’s cards: ${e instanceof Error ? e.message : e}. Your cards are still saved in this browser.`, 'warn');
  } finally {
    useAccount.setState({ busy: false });
  }
}

async function stopTeam() {
  if (sync) {
    await sync.flush().catch(() => undefined);
    sync.stop();
    sync = null;
  }
  useAccount.setState({ teamId: null, members: [], invites: [] });
}

export async function createTeam(name: string) {
  if (!supabase) return;
  useAccount.setState({ busy: true });
  const { data, error } = await supabase.rpc('create_team', { team_name: name.trim() || 'Our staff', member_name: displayName(useAccount.getState().session) });
  useAccount.setState({ busy: false });
  if (error) return toast(`Couldn’t start the staff: ${error.message}`, 'warn');
  if (name.trim()) useStore.getState().setTeam({ staff: name.trim() });
  await loadTeams();
  await openTeam(data as string);
  toast('Your staff is set up. Cards now save to your account.', 'good');
}

export async function loadPeople() {
  const teamId = useAccount.getState().teamId;
  if (!supabase || !teamId) return;
  const [m, i] = await Promise.all([
    supabase.from('team_members').select('user_id, email, name, role').eq('team_id', teamId).order('joined_at'),
    supabase.from('team_invites').select('email, created_at').eq('team_id', teamId).order('created_at'),
  ]);
  useAccount.setState({ members: (m.data as Member[]) ?? [], invites: (i.data as Invite[]) ?? [] });
}

export async function invite(email: string): Promise<boolean> {
  const teamId = useAccount.getState().teamId;
  const e = email.trim().toLowerCase();
  if (!supabase || !teamId) return false;
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e)) {
    toast('That doesn’t look like an email address.', 'warn');
    return false;
  }
  const uid = useAccount.getState().session?.user.id;
  const { error } = await supabase.from('team_invites').insert({ team_id: teamId, email: e, invited_by: uid });
  if (error) {
    toast(error.code === '23505' ? `${e} is already invited.` : `Couldn’t invite: ${error.message}`, 'warn');
    return false;
  }
  await loadPeople();
  return true;
}

export async function cancelInvite(email: string) {
  const teamId = useAccount.getState().teamId;
  if (!supabase || !teamId) return;
  await supabase.from('team_invites').delete().eq('team_id', teamId).eq('email', email);
  await loadPeople();
}

export async function removeMember(userId: string) {
  const teamId = useAccount.getState().teamId;
  if (!supabase || !teamId) return;
  const { error } = await supabase.from('team_members').delete().eq('team_id', teamId).eq('user_id', userId);
  if (error) toast(`Couldn’t remove: ${error.message}`, 'warn');
  await loadPeople();
}

export async function makeOwner(userId: string) {
  const teamId = useAccount.getState().teamId;
  if (!supabase || !teamId) return;
  const { error } = await supabase.rpc('make_owner', { t: teamId, member: userId });
  if (error) toast(error.message, 'warn');
  await loadPeople();
}

export async function renameTeam(name: string) {
  const teamId = useAccount.getState().teamId;
  if (!supabase || !teamId) return;
  await supabase.from('teams').update({ name }).eq('id', teamId);
  await loadTeams();
}

export async function leaveTeam() {
  const teamId = useAccount.getState().teamId;
  if (!supabase || !teamId) return;
  const { error } = await supabase.rpc('leave_team', { t: teamId });
  if (error) return toast(error.message, 'warn');
  await stopTeam();
  localStorage.removeItem(TEAM_KEY);
  await loadTeams();
  toast('You left the staff. Its cards stay with the staff.', 'info');
}

// ---- Sign in / out -------------------------------------------------------------------

const back = () => `${location.origin}${location.pathname}#schedule`;

export async function signInWithGoogle() {
  if (!supabase) return;
  const { error } = await supabase.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: back() } });
  if (error) toast(`Google sign-in didn’t start: ${error.message}`, 'warn');
}

export async function signInWithEmail(email: string): Promise<boolean> {
  if (!supabase) return false;
  const { error } = await supabase.auth.signInWithOtp({ email: email.trim(), options: { emailRedirectTo: back() } });
  if (error) {
    toast(`Couldn’t send the link: ${error.message}`, 'warn');
    return false;
  }
  return true;
}

export async function signOut() {
  if (!supabase) return;
  await stopTeam();
  await supabase.auth.signOut();
  localStorage.removeItem(TEAM_KEY);
  // The staff's cards stay in the account, not on this computer.
  try {
    localStorage.removeItem('gadraw.v1');
  } catch {
    /* ignore */
  }
  location.hash = 'schedule';
  location.reload();
}
