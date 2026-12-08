-- Run after stub_supabase.sql and the migrations. Each block acts as a user
-- (role authenticated + JWT claims) and checks what they can and can't do.
\set ON_ERROR_STOP on
\set QUIET on
\pset tuples_only on
insert into auth.users values
  ('00000000-0000-0000-0000-0000000000a1', 'coach1@example.org'),
  ('00000000-0000-0000-0000-0000000000b2', 'coach2@example.org'),
  ('00000000-0000-0000-0000-0000000000c3', 'outsider@example.net');

create function pg_temp.as_user(uid text, email text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', uid, 'email', email)::text, false);
$$;
-- Run a statement and return how many rows it changed.
create function pg_temp.affected(stmt text) returns integer language plpgsql as $$
declare n integer;
begin
  execute stmt;
  get diagnostics n = row_count;
  return n;
end $$;
create function pg_temp.check(ok boolean, what text) returns void language plpgsql as $$
begin
  if not ok then raise exception 'FAILED: %', what; end if;
  raise notice 'ok: %', what;
end $$;

set role authenticated;

-- Coach 1 starts a staff and adds a card.
select pg_temp.as_user('00000000-0000-0000-0000-0000000000a1', 'Coach1@Example.org');
select set_config('test.team', public.create_team('Sample Staff', 'Coach One')::text, false);
select pg_temp.check((select count(*) from public.teams) = 1, 'owner sees the new team');
select pg_temp.check((select role from public.team_members where user_id = auth.uid()) = 'owner', 'creator is owner');
select pg_temp.check((select email from public.team_members where user_id = auth.uid()) = 'coach1@example.org', 'email stored lowercase');
insert into public.cards (team_id, id, data) values (current_setting('test.team')::uuid, 'card1', '{"play":"Roy 11 Bang"}');
select pg_temp.check((select updated_by from public.cards where id = 'card1') = auth.uid(), 'card stamped with editor');
insert into public.team_invites (team_id, email) values (current_setting('test.team')::uuid, 'coach2@example.org');

-- An outsider sees nothing and can't write into the team.
select pg_temp.as_user('00000000-0000-0000-0000-0000000000c3', 'outsider@example.net');
select pg_temp.check((select count(*) from public.teams) = 0, 'outsider sees no teams');
select pg_temp.check((select count(*) from public.cards) = 0, 'outsider sees no cards');
select pg_temp.check((select count(*) from public.team_invites) = 0, 'outsider sees no invites');
do $$ begin
  insert into public.cards (team_id, id, data) values (current_setting('test.team')::uuid, 'evil', '{}');
  raise exception 'FAILED: outsider inserted a card';
exception when insufficient_privilege then raise notice 'ok: outsider cannot add cards';
end $$;
do $$ begin
  insert into public.team_invites (team_id, email, invited_by) values (current_setting('test.team')::uuid, 'outsider@example.net', auth.uid());
  raise exception 'FAILED: outsider invited themself';
exception when insufficient_privilege then raise notice 'ok: outsider cannot invite themself';
end $$;
select pg_temp.check(public.accept_invites() = 0, 'outsider has no invites to accept');
select pg_temp.check(pg_temp.affected($q$update public.cards set data = '{"hacked":true}' where id = 'card1'$q$) = 0, 'outsider update touches no card');

-- Coach 2 was invited: signing in joins them.
select pg_temp.as_user('00000000-0000-0000-0000-0000000000b2', 'coach2@example.org');
select pg_temp.check((select count(*) from public.team_invites) = 1, 'invitee sees their own invite');
select pg_temp.check(public.accept_invites('Coach Two') = 1, 'invite accepted');
select pg_temp.check((select count(*) from public.team_invites) = 0, 'invite used up');
select pg_temp.check((select data->>'play' from public.cards where id = 'card1') = 'Roy 11 Bang', 'teammate reads the card');
update public.cards set data = '{"play":"Rich 11 Bang"}' where id = 'card1';
select pg_temp.check((select updated_by from public.cards where id = 'card1') = auth.uid(), 'teammate edit stamped');
select pg_temp.check(pg_temp.affected($q$update public.team_settings set data = '{"roster":[]}' where team_id = current_setting('test.team')::uuid$q$) = 1, 'teammate updates settings');
do $$ begin
  update public.team_members set role = 'owner' where user_id = auth.uid();
  raise exception 'FAILED: coach promoted themself';
exception when insufficient_privilege then raise notice 'ok: coach cannot promote themself';
end $$;
select pg_temp.check(pg_temp.affected($q$delete from public.team_members where user_id = '00000000-0000-0000-0000-0000000000a1'$q$) = 0, 'coach cannot remove the owner');
do $$ begin
  delete from public.cards where id = 'card1';
  raise exception 'FAILED: hard delete allowed';
exception when insufficient_privilege then raise notice 'ok: no hard deletes';
end $$;

-- Owner can't leave a team with others still on it, until someone else owns it.
select pg_temp.as_user('00000000-0000-0000-0000-0000000000a1', 'coach1@example.org');
do $$ begin
  perform public.leave_team(current_setting('test.team')::uuid);
  raise exception 'FAILED: last owner left';
exception when raise_exception then
  if sqlerrm like 'FAILED%' then raise; end if;
  raise notice 'ok: last owner cannot strand the team';
end $$;
select public.make_owner(current_setting('test.team')::uuid, '00000000-0000-0000-0000-0000000000b2');
select public.leave_team(current_setting('test.team')::uuid);
select pg_temp.check((select count(*) from public.teams) = 0, 'after leaving, coach 1 sees no team');

-- Coach 2, now the owner, keeps the team and its cards.
select pg_temp.as_user('00000000-0000-0000-0000-0000000000b2', 'coach2@example.org');
select pg_temp.check((select role from public.team_members where user_id = auth.uid()) = 'owner', 'coach 2 is owner');
select pg_temp.check((select count(*) from public.cards) = 1, 'cards survive');

-- Anonymous visitors get nothing.
reset role;
set role anon;
do $$ begin
  perform count(*) from public.cards;
  raise exception 'FAILED: anon read cards';
exception when insufficient_privilege then raise notice 'ok: anon cannot read cards';
end $$;
reset role;
select 'ALL RLS CHECKS PASSED';
