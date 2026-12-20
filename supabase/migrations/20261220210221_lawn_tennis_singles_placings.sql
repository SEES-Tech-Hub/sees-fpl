-- =============================================================================
-- Lawn tennis singles: gold and bronze (silver to follow)
-- Owner: Tayo
--
-- From the officials:
--   Final        Faskid 2–1 Abbey
--   Third place  Feranmi 2–0 Adams
-- Faskid and Feranmi are Year 5. Abbey's and Adams's years aren't confirmed
-- yet, so this records gold (Faskid, Y5) and bronze (Feranmi, Y5) only;
-- Abbey's silver goes in with a later migration once the year is known.
--
-- As for table tennis singles (20261205231512): only the medals were sent,
-- not the round-by-round results, so they go in as placings with the
-- players' names, and the bracket fixtures still scheduled are cancelled.
-- Safe to run twice.
-- =============================================================================

insert into public.event_placings (event_id, team_id, position, athlete_name, note)
select e.id, t.id, v.position, v.athlete, v.note
from (values
  (5, 1, 'Faskid', 'Officials: won the final 2–1 against Abbey'),
  (5, 3, 'Feranmi', 'Officials: won the third-place match 2–0 against Adams')
) as v(year, position, athlete, note)
join public.events e on e.slug = 'lawn-tennis-singles'
join public.teams t on t.year = v.year
on conflict (event_id, team_id, (coalesce(athlete_name, ''))) do update
  set position = excluded.position, note = excluded.note;

update public.fixtures f
set status = 'cancelled'
from public.events e
where e.id = f.event_id and e.slug = 'lawn-tennis-singles'
  and f.status in ('scheduled', 'postponed')
  and not exists (select 1 from public.match_events m where m.fixture_id = f.id and m.voided_at is null);
