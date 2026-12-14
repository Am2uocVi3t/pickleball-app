-- One-time upgrade from invitation-access.sql. Never run during build.
-- Club rows are untouched. Only the requested user's Auth app metadata changes.
begin;
-- Set these two local settings here for the confirmed admin identity before use:
-- set local club.admin_email = '<admin email>';
-- set local club.admin_user_id = '<admin UUID>';

do $$
begin
  if (select count(*) from auth.users where id = current_setting('club.admin_user_id', true)::uuid
      and email = current_setting('club.admin_email', true) and email_confirmed_at is not null) <> 1 then
    raise exception 'Expected confirmed admin identity was not found';
  end if;
  if exists (select 1 from pg_policies where schemaname = 'public'
      and tablename in ('matches', 'funds')
      and policyname not in ('Public access for matches', 'Public access for funds', 'club_invitation_required')) then
    raise exception 'Unexpected policies exist: inspect before upgrading';
  end if;
end $$;

update auth.users
set raw_app_meta_data = coalesce(raw_app_meta_data, '{}'::jsonb) || '{"club_role":"admin"}'::jsonb
where id = current_setting('club.admin_user_id', true)::uuid and email = current_setting('club.admin_email', true);

create or replace function public.is_club_admin()
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (select 1 from auth.users where id = (select auth.uid())
    and email_confirmed_at is not null and raw_app_meta_data ->> 'club_role' = 'admin');
$$;

create or replace function public.can_edit_club()
returns boolean language sql stable security definer set search_path = ''
as $$ select public.is_club_admin() or public.is_club_member(); $$;

create or replace function public.club_access_role()
returns text language sql stable security definer set search_path = ''
as $$ select case when public.is_club_admin() then 'admin'
  when public.is_club_member() then 'editor' else 'viewer' end; $$;

revoke all on function public.is_club_admin(), public.can_edit_club(), public.club_access_role() from public;
grant execute on function public.is_club_admin(), public.can_edit_club(), public.club_access_role() to anon, authenticated;

alter table public.matches enable row level security;
alter table public.funds enable row level security;
drop policy "Public access for matches" on public.matches;
drop policy "Public access for funds" on public.funds;
drop policy club_invitation_required on public.matches;
drop policy club_invitation_required on public.funds;

create policy club_public_read on public.matches for select to anon, authenticated using (true);
create policy club_editor_insert on public.matches for insert to authenticated with check ((select public.can_edit_club()));
create policy club_editor_update on public.matches for update to authenticated using ((select public.can_edit_club())) with check ((select public.can_edit_club()));
create policy club_editor_delete on public.matches for delete to authenticated using ((select public.can_edit_club()));

create policy club_public_read on public.funds for select to anon, authenticated using (true);
create policy club_editor_insert on public.funds for insert to authenticated with check ((select public.can_edit_club()));
create policy club_editor_update on public.funds for update to authenticated using ((select public.can_edit_club())) with check ((select public.can_edit_club()));
create policy club_editor_delete on public.funds for delete to authenticated using ((select public.can_edit_club()));

revoke insert, update, delete on public.matches, public.funds from anon;
grant select on public.matches, public.funds to anon;
grant select, insert, update, delete on public.matches, public.funds to authenticated;
commit;
