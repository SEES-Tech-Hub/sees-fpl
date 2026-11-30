-- =============================================================================
-- Mortal Kombat (men): corrected placings
-- Owner: Tayo
--
-- The organisers corrected the medals in 20261130090922_codm_mk_men_placings.sql:
-- gold Fiyin (Y3), silver Year 2, bronze Rahman (Y5). Year 4 has no medal.
-- The silver medallist's name wasn't given, so it's left blank. Safe to run twice.
-- =============================================================================

delete from public.event_placings pl
using public.events e, public.teams t
where e.id = pl.event_id and t.id = pl.team_id
  and e.slug = 'mortal-kombat-men' and t.year = 4;

insert into public.event_placings (event_id, team_id, position, athlete_name, note)
select e.id, t.id, v.position, v.athlete, 'Organisers'' corrected medals'
from (values (3, 1, 'Fiyin'), (2, 2, null), (5, 3, 'Rahman')) as v(year, position, athlete)
join public.events e on e.slug = 'mortal-kombat-men'
join public.teams t on t.year = v.year
on conflict (event_id, team_id) do update
  set position = excluded.position, athlete_name = excluded.athlete_name, note = excluded.note;
