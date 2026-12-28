-- End dates for events that run over several days. Safe to run more than once.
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

revoke all on public.event_public from anon, authenticated;
grant select on public.event_public to anon, authenticated;
