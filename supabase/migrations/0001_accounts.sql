-- GA Draw: accounts, teams and cloud cards.
--
-- A staff is a team. Everyone on the team can read and edit its cards and
-- settings. The person who creates the team is its owner and can remove
-- people. Others join by invite (their email), accepted when they sign in.
--
-- Cards are one row each, so two coaches editing different cards never
-- overwrite each other. Everything else (roster, season, practice periods,
-- playbook, templates, scouting notes, saved looks) is one settings document.

create extension if not exists pgcrypto;

-- ---- Tables ---------------------------------------------------------------------

create table public.teams (
  id uuid primary key default gen_random_uuid(),
  name text not null default '',
  created_by uuid references auth.users (id) on delete set null default auth.uid(),
  created_at timestamptz not null default now()
);

create table public.team_members (
  team_id uuid not null references public.teams (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  role text not null default 'coach' check (role in ('owner', 'coach')),
  email text not null default '',
  name text not null default '',
  joined_at timestamptz not null default now(),
  primary key (team_id, user_id)
);
create index team_members_user on public.team_members (user_id);

create table public.team_invites (
  team_id uuid not null references public.teams (id) on delete cascade,
  email text not null check (email = lower(email) and position('@' in email) > 1),
  invited_by uuid references auth.users (id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  primary key (team_id, email)
);
create index team_invites_email on public.team_invites (email);

create table public.team_settings (
  team_id uuid primary key references public.teams (id) on delete cascade,
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users (id) on delete set null default auth.uid()
);

create table public.cards (
  team_id uuid not null references public.teams (id) on delete cascade,
  id text not null check (length(id) between 1 and 64),
  data jsonb not null,
  deleted boolean not null default false, -- kept so other devices learn about deletes
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users (id) on delete set null default auth.uid(),
  primary key (team_id, id)
);
create index cards_team_updated on public.cards (team_id, updated_at);

-- Stamp who changed a row and when, whatever the client sends.
create function public.touch() returns trigger
language plpgsql as $$
begin
  new.updated_at := now();
  new.updated_by := auth.uid();
  return new;
end $$;
create trigger cards_touch before insert or update on public.cards for each row execute function public.touch();
create trigger settings_touch before insert or update on public.team_settings for each row execute function public.touch();

-- ---- Membership helpers ------------------------------------------------------------
-- security definer so policies can check membership without recursing into
-- team_members' own policies.

create function public.is_member(t uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.team_members where team_id = t and user_id = auth.uid());
$$;

create function public.is_owner(t uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.team_members where team_id = t and user_id = auth.uid() and role = 'owner');
$$;

create function public.my_email() returns text
language sql stable as $$
  select lower(coalesce(auth.jwt() ->> 'email', ''));
$$;

-- ---- Row level security ------------------------------------------------------------

alter table public.teams enable row level security;
alter table public.team_members enable row level security;
alter table public.team_invites enable row level security;
alter table public.team_settings enable row level security;
alter table public.cards enable row level security;

create policy "members read their team" on public.teams for select using (public.is_member(id));
create policy "owners rename their team" on public.teams for update using (public.is_owner(id)) with check (public.is_owner(id));

create policy "members see each other" on public.team_members for select using (public.is_member(team_id));
-- Owners remove people; anyone can leave (but an owner can't strand the team, see leave_team).
create policy "owners remove members" on public.team_members for delete using (public.is_owner(team_id) and user_id <> auth.uid());
create policy "members update their own name" on public.team_members for update using (user_id = auth.uid()) with check (user_id = auth.uid());

create policy "members see invites" on public.team_invites for select using (public.is_member(team_id) or email = public.my_email());
create policy "members invite" on public.team_invites for insert with check (public.is_member(team_id) and invited_by = auth.uid());
create policy "members cancel invites" on public.team_invites for delete using (public.is_member(team_id));

create policy "members read settings" on public.team_settings for select using (public.is_member(team_id));
create policy "members write settings" on public.team_settings for insert with check (public.is_member(team_id));
create policy "members update settings" on public.team_settings for update using (public.is_member(team_id)) with check (public.is_member(team_id));

create policy "members read cards" on public.cards for select using (public.is_member(team_id));
create policy "members add cards" on public.cards for insert with check (public.is_member(team_id));
create policy "members edit cards" on public.cards for update using (public.is_member(team_id)) with check (public.is_member(team_id));
-- No hard deletes from the app: cards are marked deleted so every device sees it.

-- ---- Functions the app calls ---------------------------------------------------------

-- Start a new staff. The caller becomes its owner.
create function public.create_team(team_name text, member_name text default '') returns uuid
language plpgsql security definer set search_path = public as $$
declare
  t uuid;
begin
  if auth.uid() is null then
    raise exception 'Sign in first';
  end if;
  insert into public.teams (name, created_by) values (coalesce(team_name, ''), auth.uid()) returning id into t;
  insert into public.team_members (team_id, user_id, role, email, name) values (t, auth.uid(), 'owner', public.my_email(), coalesce(member_name, ''));
  insert into public.team_settings (team_id) values (t);
  return t;
end $$;

-- Join every staff that invited the signed-in email. Returns how many.
create function public.accept_invites(member_name text default '') returns integer
language plpgsql security definer set search_path = public as $$
declare
  n integer;
begin
  if auth.uid() is null or public.my_email() = '' then
    return 0;
  end if;
  insert into public.team_members (team_id, user_id, role, email, name)
  select i.team_id, auth.uid(), 'coach', i.email, coalesce(member_name, '')
  from public.team_invites i
  where i.email = public.my_email()
  on conflict (team_id, user_id) do nothing;
  get diagnostics n = row_count;
  delete from public.team_invites where email = public.my_email();
  return n;
end $$;

-- Leave a staff. The last owner can't leave while others remain.
create function public.leave_team(t uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if public.is_owner(t)
     and (select count(*) from public.team_members where team_id = t and role = 'owner') = 1
     and (select count(*) from public.team_members where team_id = t) > 1 then
    raise exception 'Make someone else an owner before you leave';
  end if;
  delete from public.team_members where team_id = t and user_id = auth.uid();
  if not exists (select 1 from public.team_members where team_id = t) then
    delete from public.teams where id = t;
  end if;
end $$;

-- Owners can make another member an owner.
create function public.make_owner(t uuid, member uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_owner(t) then
    raise exception 'Only an owner can do that';
  end if;
  update public.team_members set role = 'owner' where team_id = t and user_id = member;
end $$;

revoke all on function public.create_team(text, text) from public, anon;
revoke all on function public.accept_invites(text) from public, anon;
revoke all on function public.leave_team(uuid) from public, anon;
revoke all on function public.make_owner(uuid, uuid) from public, anon;
grant execute on function public.create_team(text, text) to authenticated;
grant execute on function public.accept_invites(text) to authenticated;
grant execute on function public.leave_team(uuid) to authenticated;
grant execute on function public.make_owner(uuid, uuid) to authenticated;

grant select on public.teams to authenticated;
grant update (name) on public.teams to authenticated;
grant select, delete on public.team_members to authenticated;
grant update (name) on public.team_members to authenticated; -- not role: owners change roles via make_owner
grant select, insert, delete on public.team_invites to authenticated;
grant select, insert, update on public.team_settings to authenticated;
grant select, insert, update on public.cards to authenticated;

-- ---- Live updates ------------------------------------------------------------------------
-- Teammates' edits arrive over Supabase Realtime (RLS still applies).
alter publication supabase_realtime add table public.cards, public.team_settings, public.team_members;
