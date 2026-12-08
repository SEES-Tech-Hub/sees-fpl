-- =============================================================================
-- Handball final and third place (7 Dec), and swimming 25m freestyle (5 Dec)
-- Owner: Tayo
--
-- From the organisers:
--   Handball third place  Y4 v Y2: Year 2 didn't play, walkover to Year 4
--                         (10–0). Bronze Year 4.
--   Handball final        Y3 5–8 Y5. Gold Year 5, silver Year 3. Only the
--                         score was sent, so the goals sit in the first half
--                         (as for the semi-finals).
--   Swimming (SEES channel, 5 Dec): "Female winners" Aminat (Y5) gold,
--                         Oyindamola (Y4) silver; "Male winners" Gospel (Y4)
--                         gold, Emmanuel (Y1) silver, Tito (Y5) bronze. Named
--                         swimmers, so the individual 25m freestyle races;
--                         the relays weren't mentioned and are left alone.
--                         They go in as placings with the swimmers' names
--                         (no times were sent), and the two 25m finals that
--                         were never recorded are cancelled.
--
-- Medals come from the final and third-place results (handball) and from
-- event_placings (swimming). Safe to run twice.
-- =============================================================================

do $$
declare
  y2 uuid := (select id from public.teams where year = 2);
  y3 uuid := (select id from public.teams where year = 3);
  y4 uuid := (select id from public.teams where year = 4);
  y5 uuid := (select id from public.teams where year = 5);
  v_hb uuid := (select id from public.events where slug = 'handball');
  v_fx public.fixtures%rowtype;
  v_at timestamptz;
  i int;
begin
  if v_hb is null then
    raise notice 'handball: no event here; nothing to do';
    return;
  end if;

  perform public.live_fill_knockout_slot(v_hb, 'third_place', y4, y2);
  perform public.live_fill_knockout_slot(v_hb, 'final', y3, y5);

  select * into v_fx from public.fixtures where event_id = v_hb and stage = 'third_place' order by kickoff_at limit 1;
  if v_fx.id is not null and not exists (select 1 from public.match_events where fixture_id = v_fx.id and voided_at is null) then
    insert into public.match_events (fixture_id, client_event_id, type, team_id, side, points, occurred_at)
    values (v_fx.id, gen_random_uuid(), 'walkover', y4, 'home', 10, coalesce(v_fx.kickoff_at, now()));
  end if;

  select * into v_fx from public.fixtures where event_id = v_hb and stage = 'final' order by kickoff_at limit 1;
  if v_fx.id is not null and not exists (select 1 from public.match_events where fixture_id = v_fx.id and voided_at is null) then
    v_at := coalesce(v_fx.kickoff_at, now());
    insert into public.match_events (fixture_id, client_event_id, type, period, occurred_at)
    values (v_fx.id, gen_random_uuid(), 'period_start', 'first_half', v_at);
    for i in 1..8 loop
      insert into public.match_events (fixture_id, client_event_id, type, period, team_id, side, points, occurred_at)
      values (v_fx.id, gen_random_uuid(), 'goal', 'first_half', y5, 'away', 1, v_at + make_interval(mins => i));
    end loop;
    for i in 1..5 loop
      insert into public.match_events (fixture_id, client_event_id, type, period, team_id, side, points, occurred_at)
      values (v_fx.id, gen_random_uuid(), 'goal', 'first_half', y3, 'home', 1, v_at + make_interval(mins => i, secs => 30));
    end loop;
    insert into public.match_events (fixture_id, client_event_id, type, period, occurred_at)
    values
      (v_fx.id, gen_random_uuid(), 'period_end',   'first_half',  v_at + interval '15 minutes'),
      (v_fx.id, gen_random_uuid(), 'period_start', 'second_half', v_at + interval '20 minutes'),
      (v_fx.id, gen_random_uuid(), 'full_time',    'second_half', v_at + interval '35 minutes');
  end if;
end;
$$;

insert into public.event_placings (event_id, team_id, position, athlete_name, note)
select e.id, t.id, v.position, v.athlete, 'SEES channel: swimming winners (5 Dec)'
from (values
  ('swimming-female-25m-freestyle', 5, 1, 'Aminat'),
  ('swimming-female-25m-freestyle', 4, 2, 'Oyindamola'),
  ('swimming-male-25m-freestyle',   4, 1, 'Gospel'),
  ('swimming-male-25m-freestyle',   1, 2, 'Emmanuel'),
  ('swimming-male-25m-freestyle',   5, 3, 'Tito')
) as v(slug, year, position, athlete)
join public.events e on e.slug = v.slug
join public.teams t on t.year = v.year
on conflict (event_id, team_id, (coalesce(athlete_name, ''))) do update
  set position = excluded.position, note = excluded.note;

update public.fixtures f
set status = 'cancelled'
from public.events e
where e.id = f.event_id and e.slug in ('swimming-female-25m-freestyle', 'swimming-male-25m-freestyle')
  and f.status in ('scheduled', 'postponed')
  and not exists (select 1 from public.match_events m where m.fixture_id = f.id and m.voided_at is null)
  and not exists (select 1 from public.race_entries r where r.fixture_id = f.id);
