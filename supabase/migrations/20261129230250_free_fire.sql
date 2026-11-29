-- =============================================================================
-- Free Fire: a new mobile games event, with its results
-- Owner: Tayo
--
-- Free Fire was played but was never set up in the app. One player per year,
-- each match best of three rounds; the score shown is rounds won. From the
-- organisers' results (played 29 Nov, the mobile games day; the exact time
-- wasn't given):
--   First round  Y1 v Y4: Y4 2–0 (6:2, 6:2)
--                Y2 v Y5: Y5 didn't play: walkover to Y2
--                Y3 went straight to the semi-finals; Y1 also went through to
--                make four.
--   Semi-final 1  Y1 v Y3: Y3 2–0 (6:0, 6:0)
--   Semi-final 2  Y2 v Y4: Y4 2–0 (6:1, 6:2)
--   3rd place     Y1 v Y2: Y1 2–1 (Y2 6:5, Y1 6:4, Y1 6:3): bronze Year 1
--   Final         Y3 v Y4: Y3 2–0 (6:2, 6:0): gold Year 3, silver Year 4
-- Fixed ids: safe to run twice.
-- =============================================================================

insert into public.events (sport_id, slug, name)
select s.id, 'mobile-games-free-fire', 'Free Fire'
from public.sports s
where s.slug = 'mobile-games'
  and not exists (select 1 from public.events e where e.sport_id = s.id and e.slug = 'mobile-games-free-fire');

do $$
declare
  v_event uuid := (select id from public.events where slug = 'mobile-games-free-fire');
  v_day   timestamptz := timestamptz '2026-11-29 15:00:00+00';
  m record;
begin
  if v_event is null then
    raise notice 'free_fire: no mobile games sport here; nothing to do';
    return;
  end if;

  create temporary table free_fire_matches (
    id uuid, stage text, tie text, mins int,
    home_year int, away_year int, home_rounds int, away_rounds int, walkover_to int
  ) on commit drop;

  insert into free_fire_matches values
    ('c9919cf6-7056-4a75-b26f-bfff1c6f1ab0', 'eliminator',  'M1',    0, 1, 4, 0, 2, null),
    ('8b1b6f33-008d-431e-860d-0ed5c52d1566', 'eliminator',  'M2',    0, 2, 5, null, null, 2),
    ('2511d8b6-2eda-4132-9bb1-61fcdb911d36', 'semi_final',  'SF1',  30, 1, 3, 0, 2, null),
    ('51da6f8f-a97e-4d5b-9cad-344e8c862fc5', 'semi_final',  'SF2',  30, 2, 4, 0, 2, null),
    ('bebfb1fe-fa61-4382-ae71-ba51a26b9ea3', 'third_place', '3rd',  60, 1, 2, 2, 1, null),
    ('28dae521-39df-4c15-8679-329bd3a50a9d', 'final',       'Final', 60, 3, 4, 2, 0, null);

  insert into public.fixtures (id, event_id, stage, tie, kickoff_at, home_team_id, away_team_id)
  select x.id, v_event, x.stage, x.tie, v_day + make_interval(mins => x.mins),
         (select id from public.teams where year = x.home_year),
         (select id from public.teams where year = x.away_year)
  from free_fire_matches x
  on conflict (id) do nothing;

  for m in select * from free_fire_matches loop
    if exists (select 1 from public.match_events where fixture_id = m.id and voided_at is null) then
      continue;
    end if;
    if m.walkover_to is not null then
      insert into public.match_events (fixture_id, client_event_id, type, team_id, side, points, occurred_at)
      values (m.id, gen_random_uuid(), 'walkover', (select id from public.teams where year = m.walkover_to),
              case when m.walkover_to = m.home_year then 'home' else 'away' end, 2,
              v_day + make_interval(mins => m.mins + 5));
      continue;
    end if;
    if m.home_rounds > 0 then
      insert into public.match_events (fixture_id, client_event_id, type, team_id, side, points, occurred_at)
      values (m.id, gen_random_uuid(), 'point', (select id from public.teams where year = m.home_year), 'home',
              m.home_rounds, v_day + make_interval(mins => m.mins + 20));
    end if;
    if m.away_rounds > 0 then
      insert into public.match_events (fixture_id, client_event_id, type, team_id, side, points, occurred_at)
      values (m.id, gen_random_uuid(), 'point', (select id from public.teams where year = m.away_year), 'away',
              m.away_rounds, v_day + make_interval(mins => m.mins + 20, secs => 1));
    end if;
    insert into public.match_events (fixture_id, client_event_id, type, occurred_at)
    values (m.id, gen_random_uuid(), 'full_time', v_day + make_interval(mins => m.mins + 25));
  end loop;
end;
$$;
