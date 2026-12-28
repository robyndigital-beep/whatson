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
