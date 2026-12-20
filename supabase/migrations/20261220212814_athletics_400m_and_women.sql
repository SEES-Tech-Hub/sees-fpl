-- =============================================================================
-- Athletics: the men's 400m silver and bronze, and the rest of the women's medals
-- Owner: Tayo
--
-- 400m (men), timed on the console on 9 Dec: two runners were entered under
-- the wrong name and year. The officials confirmed their list is right:
--   2nd  "Manuel" (Year 2)  is Emmanuel, Year 5 (500L)
--   3rd  "Oreofe" (Year 3)  is Joshua, Year 2 (200L)
-- Their console entries are corrected (times and places kept), so Year 5
-- gets the silver and Year 2 the bronze. This was a data-entry slip on the
-- day, not a code fault, so there's nothing to fix in the console.
--
-- Years now confirmed: Mitchelle is Year 2, Amaka is Year 4.
--   200m (women)  bronze Mitchelle (Y2)
--   400m (women)  silver Amaka (Y4), bronze Mitchelle (Y2)
--
-- Safe to run twice.
-- =============================================================================

update public.race_entries r
set team_id = t.id, athlete_name = v.athlete
from (values ('Manuel', 5, 'Emmanuel'), ('Oreofe', 2, 'Joshua')) as v(was, year, athlete)
join public.teams t on t.year = v.year,
     public.fixtures f
join public.events e on e.id = f.event_id
where r.fixture_id = f.id and e.slug = 'athletics-400m' and f.stage = 'final'
  and r.athlete_name = v.was;

insert into public.event_placings (event_id, team_id, position, athlete_name, note)
select e.id, t.id, v.position, v.athlete, 'Officials'' results list'
from (values
  ('athletics-200m-women', 2, 3, 'Mitchelle'),
  ('athletics-400m-women', 4, 2, 'Amaka'),
  ('athletics-400m-women', 2, 3, 'Mitchelle')
) as v(slug, year, position, athlete)
join public.events e on e.slug = v.slug
join public.teams t on t.year = v.year
on conflict (event_id, team_id, (coalesce(athlete_name, ''))) do update
  set position = excluded.position, note = excluded.note;
