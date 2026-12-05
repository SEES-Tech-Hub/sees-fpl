-- =============================================================================
-- Semi-finals, 5 Dec: volleyball, basketball and handball
-- Owner: Tayo
--
-- Nothing was recorded on the console. From the SEES channel and the
-- organisers' messages (5 Dec):
--
-- Volleyball
--   SF A  Y4 beat Y2 2–1. The set scores weren't sent, so only the teams go
--         in; the result waits for them.
--   SF B  Y5 2–0 Y3 (15–4, 15–12). The organisers put Year 5 in the group
--         winner's slot.
--   Final Y4 v Y5, third place Y2 v Y3.
--
-- Basketball
--   SF A  Y4 v Y5: Year 4 didn't play, walkover to Year 5 (20–0).
--   SF B  Y3 28–24 Y1. Only the final score is known, so it goes in as
--         two-pointers in the first quarter (as for Y2 v Y3 on 3 Dec).
--   Final Y5 v Y3, third place Y4 v Y1.
--
-- Handball
--   SF A  Y4 5–5 Y3, Year 3 won 2–1 on penalties. No scorers or halves were
--         sent, so the goals sit in the first half; only the penalties that
--         went in are recorded (how many were missed isn't known).
--   SF B  Y2 v Y5: Year 2 didn't play, walkover to Year 5 (10–0). Year 2 is
--         the group's 1st on score difference, so it has the home slot.
--   Final Y3 v Y5, third place Y4 v Y2.
--
-- The group games still unplayed (handball Y2 v Y3, Y1 v Y5 and the best
-- loser) are left as they are: the organisers went straight to the semis.
--
-- Safe to run twice: a fixture that already has events is left alone, and
-- filling a slot with the team already in it does nothing.
-- =============================================================================

do $$
declare
  y1 uuid := (select id from public.teams where year = 1);
  y2 uuid := (select id from public.teams where year = 2);
  y3 uuid := (select id from public.teams where year = 3);
  y4 uuid := (select id from public.teams where year = 4);
  y5 uuid := (select id from public.teams where year = 5);
  v_vb uuid := (select id from public.events where slug = 'volleyball');
  v_bb uuid := (select id from public.events where slug = 'basketball');
  v_hb uuid := (select id from public.events where slug = 'handball');
  v_fx public.fixtures%rowtype;
  v_at timestamptz;
  v_set record;
  i int;
begin
  if v_vb is null or v_bb is null or v_hb is null then
    raise notice 'semi-finals 5 Dec: events not found; nothing to do';
    return;
  end if;

  -- ---------------------------------------------------------------- volleyball
  perform public.live_fill_knockout_slot(v_vb, 'semi_final_a', y4, y2);
  perform public.live_fill_knockout_slot(v_vb, 'semi_final_b', y5, y3);

  select * into v_fx from public.fixtures where event_id = v_vb and stage = 'semi_final_b' order by kickoff_at limit 1;
  if v_fx.id is not null and not exists (select 1 from public.match_events where fixture_id = v_fx.id and voided_at is null) then
    v_at := coalesce(v_fx.kickoff_at, now());
    for v_set in select * from (values (1, 15, 4), (2, 15, 12)) as s(n, y5, y3) loop
      insert into public.match_events (fixture_id, client_event_id, type, team_id, side, points, occurred_at)
      values
        (v_fx.id, gen_random_uuid(), 'point', y5, 'home', v_set.y5, v_at + make_interval(mins => v_set.n * 20 - 2)),
        (v_fx.id, gen_random_uuid(), 'point', y3, 'away', v_set.y3, v_at + make_interval(mins => v_set.n * 20 - 1));
      insert into public.match_events (fixture_id, client_event_id, type, occurred_at)
      values (v_fx.id, gen_random_uuid(), 'set_end', v_at + make_interval(mins => v_set.n * 20));
    end loop;
  end if;

  perform public.live_fill_knockout_slot(v_vb, 'final', y4, y5);
  perform public.live_fill_knockout_slot(v_vb, 'third_place', y2, y3);

  -- ---------------------------------------------------------------- basketball
  perform public.live_fill_knockout_slot(v_bb, 'semi_final_a', y4, y5);
  perform public.live_fill_knockout_slot(v_bb, 'semi_final_b', y3, y1);

  select * into v_fx from public.fixtures where event_id = v_bb and stage = 'semi_final_a' order by kickoff_at limit 1;
  if v_fx.id is not null and not exists (select 1 from public.match_events where fixture_id = v_fx.id and voided_at is null) then
    insert into public.match_events (fixture_id, client_event_id, type, team_id, side, points, occurred_at)
    values (v_fx.id, gen_random_uuid(), 'walkover', y5, 'away', 20, coalesce(v_fx.kickoff_at, now()));
  end if;

  select * into v_fx from public.fixtures where event_id = v_bb and stage = 'semi_final_b' order by kickoff_at limit 1;
  if v_fx.id is not null and not exists (select 1 from public.match_events where fixture_id = v_fx.id and voided_at is null) then
    v_at := coalesce(v_fx.kickoff_at, now());
    insert into public.match_events (fixture_id, client_event_id, type, period, occurred_at)
    values (v_fx.id, gen_random_uuid(), 'period_start', 'first_quarter', v_at);
    for i in 1..14 loop
      insert into public.match_events (fixture_id, client_event_id, type, period, team_id, side, points, occurred_at)
      values (v_fx.id, gen_random_uuid(), 'goal', 'first_quarter', y3, 'home', 2, v_at + make_interval(secs => i * 20));
    end loop;
    for i in 1..12 loop
      insert into public.match_events (fixture_id, client_event_id, type, period, team_id, side, points, occurred_at)
      values (v_fx.id, gen_random_uuid(), 'goal', 'first_quarter', y1, 'away', 2, v_at + make_interval(secs => i * 20 + 10));
    end loop;
    insert into public.match_events (fixture_id, client_event_id, type, period, occurred_at)
    values
      (v_fx.id, gen_random_uuid(), 'period_end',   'first_quarter',  v_at + interval '10 minutes'),
      (v_fx.id, gen_random_uuid(), 'period_start', 'second_quarter', v_at + interval '12 minutes'),
      (v_fx.id, gen_random_uuid(), 'period_end',   'second_quarter', v_at + interval '22 minutes'),
      (v_fx.id, gen_random_uuid(), 'period_start', 'third_quarter',  v_at + interval '27 minutes'),
      (v_fx.id, gen_random_uuid(), 'period_end',   'third_quarter',  v_at + interval '37 minutes'),
      (v_fx.id, gen_random_uuid(), 'period_start', 'fourth_quarter', v_at + interval '39 minutes'),
      (v_fx.id, gen_random_uuid(), 'full_time',    'fourth_quarter', v_at + interval '49 minutes');
  end if;

  perform public.live_fill_knockout_slot(v_bb, 'final', y5, y3);
  perform public.live_fill_knockout_slot(v_bb, 'third_place', y4, y1);

  -- ------------------------------------------------------------------ handball
  perform public.live_fill_knockout_slot(v_hb, 'semi_final_a', y4, y3);
  perform public.live_fill_knockout_slot(v_hb, 'semi_final_b', y2, y5);

  select * into v_fx from public.fixtures where event_id = v_hb and stage = 'semi_final_a' order by kickoff_at limit 1;
  if v_fx.id is not null and not exists (select 1 from public.match_events where fixture_id = v_fx.id and voided_at is null) then
    v_at := coalesce(v_fx.kickoff_at, now());
    insert into public.match_events (fixture_id, client_event_id, type, period, occurred_at)
    values (v_fx.id, gen_random_uuid(), 'period_start', 'first_half', v_at);
    for i in 1..5 loop
      insert into public.match_events (fixture_id, client_event_id, type, period, team_id, side, points, occurred_at)
      values
        (v_fx.id, gen_random_uuid(), 'goal', 'first_half', y4, 'home', 1, v_at + make_interval(mins => i * 2)),
        (v_fx.id, gen_random_uuid(), 'goal', 'first_half', y3, 'away', 1, v_at + make_interval(mins => i * 2, secs => 30));
    end loop;
    insert into public.match_events (fixture_id, client_event_id, type, period, occurred_at)
    values
      (v_fx.id, gen_random_uuid(), 'period_end',   'first_half',  v_at + interval '15 minutes'),
      (v_fx.id, gen_random_uuid(), 'period_start', 'second_half', v_at + interval '20 minutes'),
      (v_fx.id, gen_random_uuid(), 'period_end',   'second_half', v_at + interval '35 minutes'),
      (v_fx.id, gen_random_uuid(), 'period_start', 'penalties',   v_at + interval '37 minutes');
    insert into public.match_events (fixture_id, client_event_id, type, period, team_id, side, scored, occurred_at)
    values
      (v_fx.id, gen_random_uuid(), 'shootout_kick', 'penalties', y3, 'away', true, v_at + interval '37 minutes 30 seconds'),
      (v_fx.id, gen_random_uuid(), 'shootout_kick', 'penalties', y4, 'home', true, v_at + interval '38 minutes'),
      (v_fx.id, gen_random_uuid(), 'shootout_kick', 'penalties', y3, 'away', true, v_at + interval '38 minutes 30 seconds');
    insert into public.match_events (fixture_id, client_event_id, type, period, occurred_at)
    values (v_fx.id, gen_random_uuid(), 'full_time', 'penalties', v_at + interval '40 minutes');
  end if;

  select * into v_fx from public.fixtures where event_id = v_hb and stage = 'semi_final_b' order by kickoff_at limit 1;
  if v_fx.id is not null and not exists (select 1 from public.match_events where fixture_id = v_fx.id and voided_at is null) then
    insert into public.match_events (fixture_id, client_event_id, type, team_id, side, points, occurred_at)
    values (v_fx.id, gen_random_uuid(), 'walkover', y5, 'away', 10, coalesce(v_fx.kickoff_at, now()));
  end if;

  perform public.live_fill_knockout_slot(v_hb, 'final', y3, y5);
  perform public.live_fill_knockout_slot(v_hb, 'third_place', y4, y2);
end;
$$;
