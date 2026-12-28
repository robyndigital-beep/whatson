-- Run this whole file in Supabase Dashboard > SQL Editor.
create extension if not exists pgcrypto;

create table if not exists public.events (
  id uuid primary key default gen_random_uuid(),
  source text not null default 'admin',
  external_id text,
  name text not null,
  description text,
  start_at timestamptz not null,
  end_at timestamptz,
  venue text,
  area text,
  category text,
  price_min numeric,
  price_max numeric,
  currency text default 'GBP',
  is_free boolean not null default false,
  age_min integer,
  age_label text not null default 'Check with organiser',
  ticket_url text,
  image_url text,
  status text not null default 'active',
  is_visible boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint events_age_min_check check (age_min is null or age_min >= 0)
);
create unique index if not exists events_source_external_id_unique
  on public.events(source, external_id);

create table if not exists public.event_votes (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete cascade,
  device_hash text not null,
  created_at timestamptz not null default now(),
  unique(event_id, device_hash)
);
alter table public.event_votes add column if not exists ip_hash text;
create index if not exists event_votes_event_id_idx on public.event_votes(event_id);

alter table public.events add column if not exists end_at timestamptz;

-- Public read-only projection: never exposes device hashes.
create or replace view public.event_public as
select e.id,e.name,e.description,e.start_at,e.venue,e.area,e.category,
       e.price_min,e.price_max,e.currency,e.is_free,e.age_min,e.age_label,
       e.ticket_url,e.image_url,
       (select count(*)::integer from public.event_votes v where v.event_id=e.id) as going_count,
       e.end_at
from public.events e
where e.is_visible=true and e.status='active' and coalesce(e.end_at, e.start_at) > now();

alter table public.events enable row level security;
alter table public.event_votes enable row level security;

-- No direct public table access. App reads only the safe view.
revoke all on public.events from anon, authenticated;
revoke all on public.event_votes from anon, authenticated;
-- Supabase grants write access on new views by default, so remove it first.
revoke all on public.event_public from anon, authenticated;
grant select on public.event_public to anon, authenticated;

-- The service role key is server-only and bypasses RLS. Never expose it to browser code.

-- Safe to run more than once.
create table if not exists public.event_sources (
  id uuid primary key default gen_random_uuid(),
  url text not null unique,
  category text not null default 'Other',
  age_min integer check (age_min is null or age_min >= 0),
  enabled boolean not null default true,
  last_run_at timestamptz,
  last_result text
);
alter table public.event_sources enable row level security;
revoke all on public.event_sources from anon, authenticated;

create table if not exists public.venues (
  id uuid primary key default gen_random_uuid(),
  source text not null,
  external_id text not null,
  name text not null,
  venue_type text not null check (venue_type in ('Nightclub','Bar','Pub','Sports')),
  area text,
  website_url text,
  source_url text not null,
  entry_age_policy text not null default 'Not verified — check with venue',
  is_visible boolean not null default true,
  updated_at timestamptz not null default now(),
  unique (source, external_id)
);
alter table public.venues drop constraint if exists venues_venue_type_check;
alter table public.venues add constraint venues_venue_type_check check (venue_type in ('Nightclub','Bar','Pub','Sports'));
alter table public.venues enable row level security;
revoke all on public.venues from anon, authenticated;
grant select on public.venues to anon, authenticated;
drop policy if exists "Public can read visible venues" on public.venues;
create policy "Public can read visible venues" on public.venues for select using (is_visible);

-- The server-only role needs access to run imports, voting and the admin page.
grant usage on schema public to service_role;
grant select, insert, update, delete on public.events, public.event_votes, public.event_sources, public.venues to service_role;
