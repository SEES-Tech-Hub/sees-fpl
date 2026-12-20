-- =============================================================================
-- Athletics: 100m men, the mixed relay, and the women's sprints
-- Owner: Tayo
--
-- From the officials' list (levels are years: 200L = Year 2, 500L = Year 5):
--   100m men        Demilade (Y5), MoyoSola (Y5), Allison (Y3)
--   4×100m mixed    Year 2, Year 5, Year 3
--   100m women      Nimat (Y2), Nezim (Y5), Opeyemi (Y2)
--   200m women      Nimat (Y2), Nezim (Y5), Mitchelle (year to confirm)
--   400m women      Opeyemi (Y2), Amaka and Mitchelle (years to confirm)
-- The men's 200m and 400m were timed on the console on 9 Dec and stay as
-- recorded (Tayo: keep the console over the list for the 400m).
--
-- The 100m, 200m and 400m were set up as one event each; they become the
-- men's races, and the women's races are added as events of their own, so
-- they count in the championship (34 events become 37). Medals we have go in
-- as placings, as for the other individual events; Mitchelle's and Amaka's
-- follow once their years are confirmed. Opeyemi in the 400m is taken to be
-- the Year 2 Opeyemi of the 100m.
--
-- Only the medals were sent, so the unplayed heats and finals are cancelled
-- (each event keeps its medals). Safe to run twice.
-- =============================================================================

-- The existing sprints are the men's.
update public.events set name = v.name
from (values ('athletics-100m', '100m (men)'), ('athletics-200m', '200m (men)'), ('athletics-400m', '400m (men)')) as v(slug, name)
where events.slug = v.slug;

-- The women's sprints: set up like the men's 100m, with a final on 9 Dec.
insert into public.events (sport_id, slug, name, period_minutes, period_count, extra_period_minutes, sets_to_win, set_points, final_set_points, set_win_by, set_points_cap, win_points, draw_points, loss_points, qualifiers_per_heat, boards, rank_by_score)
select t.sport_id, v.slug, v.name, t.period_minutes, t.period_count, t.extra_period_minutes, t.sets_to_win, t.set_points, t.final_set_points, t.set_win_by, t.set_points_cap, t.win_points, t.draw_points, t.loss_points, t.qualifiers_per_heat, t.boards, t.rank_by_score
from public.events t
cross join (values
  ('athletics-100m-women', '100m (women)'),
  ('athletics-200m-women', '200m (women)'),
  ('athletics-400m-women', '400m (women)')
) as v(slug, name)
where t.slug = 'athletics-100m'
on conflict (sport_id, slug) do nothing;

insert into public.fixtures (event_id, stage, kickoff_at, venue)
select e.id, 'final', timestamptz '2026-12-09 13:00 Africa/Lagos', 'UNILAG Sports Centre'
from public.events e
where e.slug in ('athletics-100m-women', 'athletics-200m-women', 'athletics-400m-women')
  and not exists (select 1 from public.fixtures f where f.event_id = e.id);

-- The medals.
insert into public.event_placings (event_id, team_id, position, athlete_name, note)
select e.id, t.id, v.position, v.athlete, 'Officials'' results list'
from (values
  ('athletics-100m',               5, 1, 'Demilade'),
  ('athletics-100m',               5, 2, 'MoyoSola'),
  ('athletics-100m',               3, 3, 'Allison'),
  ('athletics-4x100m-relay-mixed', 2, 1, null),
  ('athletics-4x100m-relay-mixed', 5, 2, null),
  ('athletics-4x100m-relay-mixed', 3, 3, null),
  ('athletics-100m-women',         2, 1, 'Nimat'),
  ('athletics-100m-women',         5, 2, 'Nezim'),
  ('athletics-100m-women',         2, 3, 'Opeyemi'),
  ('athletics-200m-women',         2, 1, 'Nimat'),
  ('athletics-200m-women',         5, 2, 'Nezim'),
  ('athletics-400m-women',         2, 1, 'Opeyemi')
) as v(slug, year, position, athlete)
join public.events e on e.slug = v.slug
join public.teams t on t.year = v.year
on conflict (event_id, team_id, (coalesce(athlete_name, ''))) do update
  set position = excluded.position, note = excluded.note;

-- Unplayed heats and finals: cancelled, unless anything was recorded on them.
update public.fixtures f
set status = 'cancelled'
from public.events e
where e.id = f.event_id
  and e.slug in ('athletics-100m', 'athletics-200m', 'athletics-400m', 'athletics-4x100m-relay-mixed',
                 'athletics-100m-women', 'athletics-200m-women', 'athletics-400m-women')
  and f.status in ('scheduled', 'postponed')
  and not exists (select 1 from public.match_events m where m.fixture_id = f.id and m.voided_at is null)
  and not exists (select 1 from public.race_entries r where r.fixture_id = f.id);
