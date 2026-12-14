-- REVIEWED DEPLOYMENT DRAFT. Not applied automatically.
-- Adds access controls only; never inserts, updates or deletes club data.
-- First export the current schema/policies and verify invited_at/email_confirmed_at.
-- Anyone relying on anonymous access will need to accept an invitation afterwards.
begin;

create or replace function public.is_club_member()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from auth.users
    where id = (select auth.uid())
      and invited_at is not null
      and email_confirmed_at is not null
  );
$$;

revoke all on function public.is_club_member() from public;
grant execute on function public.is_club_member() to anon, authenticated;

alter table public.matches enable row level security;
alter table public.funds enable row level security;

-- Restrictive policies are ANDed with existing permissive policies.
-- Preserve the existing policies so the change is easy to review and revert.
create policy club_invitation_required on public.matches
as restrictive for all to anon, authenticated
using ((select public.is_club_member()))
with check ((select public.is_club_member()));

create policy club_invitation_required on public.funds
as restrictive for all to anon, authenticated
using ((select public.is_club_member()))
with check ((select public.is_club_member()));

commit;
