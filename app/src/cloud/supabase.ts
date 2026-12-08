import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { Card } from '../model/types';
import type { Backend, CardRow, Settings } from './sync';

// The Supabase project's URL and publishable (anon) key. Both are meant to be
// public: what a signed-in coach can touch is decided by the database's row
// level security, not by hiding these. Without them the app runs local-only.
const URL = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const KEY = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

export const cloudConfigured = !!(URL && KEY);
export const supabase: SupabaseClient | null = cloudConfigured ? createClient(URL!, KEY!, { auth: { persistSession: true, detectSessionInUrl: true, flowType: 'pkce' } }) : null;

const CHUNK = 200; // rows per request

export function supabaseBackend(sb: SupabaseClient): Backend {
  const must = <T>(r: { data: T; error: { message: string } | null }) => {
    if (r.error) throw new Error(r.error.message);
    return r.data;
  };
  return {
    async loadCards(teamId) {
      const out: CardRow[] = [];
      for (let from = 0; ; from += 1000) {
        const rows = must(await sb.from('cards').select('id, data, deleted, updated_by').eq('team_id', teamId).eq('deleted', false).range(from, from + 999)) ?? [];
        out.push(...(rows as CardRow[]));
        if (rows.length < 1000) break;
      }
      return out;
    },
    async loadSettings(teamId) {
      const row = must(await sb.from('team_settings').select('data').eq('team_id', teamId).maybeSingle());
      return (row?.data as Settings) ?? null;
    },
    async upsertCards(teamId, cards: Card[]) {
      for (let i = 0; i < cards.length; i += CHUNK) {
        const rows = cards.slice(i, i + CHUNK).map((c) => ({ team_id: teamId, id: c.id, data: c, deleted: false }));
        must(await sb.from('cards').upsert(rows, { onConflict: 'team_id,id' }));
      }
    },
    async deleteCards(teamId, ids) {
      for (let i = 0; i < ids.length; i += CHUNK) must(await sb.from('cards').update({ deleted: true }).eq('team_id', teamId).in('id', ids.slice(i, i + CHUNK)));
    },
    async saveSettings(teamId, data) {
      must(await sb.from('team_settings').upsert({ team_id: teamId, data }, { onConflict: 'team_id' }));
    },
    subscribe(teamId, on) {
      const ch = sb
        .channel(`team:${teamId}`)
        .on('postgres_changes', { event: '*', schema: 'public', table: 'cards', filter: `team_id=eq.${teamId}` }, (p) => {
          const r = p.new as { id?: string; data?: Card; deleted?: boolean; updated_by?: string };
          if (r?.id && r.data) on.card({ id: r.id, data: r.data, deleted: !!r.deleted, updated_by: r.updated_by ?? null });
        })
        .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'team_settings', filter: `team_id=eq.${teamId}` }, (p) => {
          const r = p.new as { data?: Settings };
          if (r?.data) on.settings(r.data);
        })
        .subscribe();
      return () => void sb.removeChannel(ch);
    },
  };
}
