-- Read-only: inspect before applying invitation-access.sql.
select table_schema, table_name, column_name, data_type
from information_schema.columns
where (table_schema = 'auth' and table_name = 'users'
       and column_name in ('id', 'invited_at', 'email_confirmed_at'))
   or (table_schema = 'public' and table_name in ('matches', 'funds'))
order by table_schema, table_name, ordinal_position;

select schemaname, tablename, policyname, permissive, roles, cmd, qual, with_check
from pg_policies
where schemaname = 'public' and tablename in ('matches', 'funds')
order by tablename, policyname;

select n.nspname as schema_name, c.relname as table_name, c.relrowsecurity
from pg_class c join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public' and c.relname in ('matches', 'funds');

select count(*) as total_auth_users,
       count(*) filter (where invited_at is not null) as invited_users,
       count(*) filter (where invited_at is not null and email_confirmed_at is not null) as confirmed_invited_users
from auth.users;

select n.nspname as schema_name, p.proname, pg_get_userbyid(p.proowner) as owner,
       p.prosecdef as security_definer, pg_get_functiondef(p.oid) as definition
from pg_proc p join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public' and p.proname = 'is_club_member';
