-- Run once in Supabase > SQL Editor on a database created before these fixes,
-- BEFORE deploying the matching code. Safe to run more than once.
begin;

-- 1. The public view must be read-only.
revoke all on public.event_public from anon, authenticated;
grant select on public.event_public to anon, authenticated;

-- 2. The importer needs a full (not partial) unique index to save events.
drop index if exists public.events_source_external_id_unique;
create unique index events_source_external_id_unique on public.events(source, external_id);

-- 3. Used to limit repeat "I'm going" votes from one connection.
alter table public.event_votes add column if not exists ip_hash text;

commit;
