-- =============================================================================
-- Table tennis singles: the organisers' medals, and two medals for one year
-- Owner: Tayo
--
-- From the organisers (5 Dec):
--   Men's singles    gold Israel (Y3), silver Abe (Y2),
--                    bronze Aloma (Y3) and Sean (Y4)
--   Women's singles  gold Ope (Y2), silver Kareemah (Y4),
--                    bronze Tolu (Y3) and Florence (Y3)
-- No third-place match: both losing semi-finalists get bronze.
--
-- event_placings had one row per year per event (primary key event_id,
-- team_id), which is right for team sports but not for singles, where one
-- year can win two medals (Year 3: gold and bronze in the men's; both
-- bronzes in the women's). The key becomes one row per year and athlete:
-- team events (no athlete name) still get one row per year. Every placing
-- counts in the medal table, so Year 3 gets both bronzes.
--
-- The round-by-round results weren't sent, so the singles fixtures still
-- scheduled (semi-finals, third place and final on 7 Dec) are cancelled,
-- as for the other events with placings. Safe to run twice.
-- =============================================================================

alter table public.event_placings add column if not exists id uuid not null default gen_random_uuid();

do $$
begin
  if exists (
    select 1 from pg_constraint
    where conrelid = 'public.event_placings'::regclass and contype = 'p'
      and conname = 'event_placings_pkey'
      and cardinality(conkey) = 2
  ) then
    alter table public.event_placings drop constraint event_placings_pkey;
    alter table public.event_placings add constraint event_placings_pkey primary key (id);
  end if;
end;
$$;

create unique index if not exists event_placings_event_team_athlete_key
  on public.event_placings (event_id, team_id, (coalesce(athlete_name, '')));
create index if not exists event_placings_event_id_idx on public.event_placings (event_id);

comment on table public.event_placings is
  'Official final placings for an event, when only a final table is known. They decide its medals (event_medals). One row per year, or per year and athlete in an individual event.';

insert into public.event_placings (event_id, team_id, position, athlete_name, note)
select e.id, t.id, v.position, v.athlete, 'Organisers'' announced medals (5 Dec)'
from (values
  ('table-tennis-mens-singles',   3, 1, 'Israel'),
  ('table-tennis-mens-singles',   2, 2, 'Abe'),
  ('table-tennis-mens-singles',   3, 3, 'Aloma'),
  ('table-tennis-mens-singles',   4, 3, 'Sean'),
  ('table-tennis-womens-singles', 2, 1, 'Ope'),
  ('table-tennis-womens-singles', 4, 2, 'Kareemah'),
  ('table-tennis-womens-singles', 3, 3, 'Tolu'),
  ('table-tennis-womens-singles', 3, 3, 'Florence')
) as v(slug, year, position, athlete)
join public.events e on e.slug = v.slug
join public.teams t on t.year = v.year
on conflict (event_id, team_id, (coalesce(athlete_name, ''))) do update
  set position = excluded.position, note = excluded.note;

update public.fixtures f
set status = 'cancelled'
from public.events e
where e.id = f.event_id and e.slug in ('table-tennis-mens-singles', 'table-tennis-womens-singles')
  and f.status in ('scheduled', 'postponed')
  and not exists (select 1 from public.match_events m where m.fixture_id = f.id and m.voided_at is null);
