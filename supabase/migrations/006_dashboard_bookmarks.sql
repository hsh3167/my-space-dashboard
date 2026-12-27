-- Private, per-owner cloud copy of the general bookmark library and link usage counts.
-- Run once in the Supabase SQL Editor (after 001 and 004). Safe to re-run.
begin;
create table if not exists public.dashboard_bookmarks (
  owner_id uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  links jsonb not null default '{}'::jsonb check (jsonb_typeof(links)='object' and octet_length(links::text) <= 300000),
  usage jsonb not null default '{}'::jsonb check (jsonb_typeof(usage)='object' and octet_length(usage::text) <= 100000),
  links_updated_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.dashboard_bookmarks enable row level security;
alter table public.dashboard_bookmarks force row level security;
revoke all on public.dashboard_bookmarks from public, anon;
grant select,insert,update,delete on public.dashboard_bookmarks to authenticated;
drop policy if exists dashboard_bookmarks_owner_only on public.dashboard_bookmarks;
create policy dashboard_bookmarks_owner_only on public.dashboard_bookmarks for all to authenticated
using ((select public.asset_access_allowed()) and owner_id=(select auth.uid()))
with check ((select public.asset_access_allowed()) and owner_id=(select auth.uid()));
notify pgrst, 'reload schema';
commit;
