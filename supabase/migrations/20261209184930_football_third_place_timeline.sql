-- =============================================================================
-- Football (men) third place, 9 Dec: Y2 1–1 Y3, Year 3 won 4–2 on penalties
-- Owner: Tayo
--
-- The second half and the shootout were entered after the match, so the
-- timeline was wrong: Muiz's equaliser and the final whistle showed at 50+26',
-- and all the kicks landed within ten seconds, out of turn (Y2 Y2 Y3 Y3 Y3 Y3
-- Y2). From the organisers: Year 2 kicked first, and Year 2 also missed a
-- fourth kick that wasn't recorded.
--
-- Events are never edited, so this voids the late ones and records them again:
--   * Muiz's goal at about 38' (12 minutes into the second half; the real
--     minute isn't known), the whistle at 50'.
--   * Penalties alternating from Year 2: Y2 ✓, Y3 ✓, Y2 ✓, Y3 ✓, Y2 ✗, Y3 ✓,
--     Y2 ✗ (the missing kick), Y3 ✓. Year 3 win 4–2, settled after the eighth.
--   * Full time and man of the match (Samuel Azubuike) after the shootout.
-- The score, the result and the bronze don't change.
--
-- Safe to run twice: it stops once the new events are there.
-- =============================================================================

do $$
declare
  v_fx uuid := 'af3880dc-7da7-4b22-beea-2a25e6da5821';
  y2 uuid := (select id from public.teams where year = 2);
  y3 uuid := (select id from public.teams where year = 3);
  v_half timestamptz;
  v_goal bigint;
  v_motm bigint;
  v_y2 bigint[];
  v_y3 bigint[];
  v_order bigint[];
  v_ids uuid[] := array[
    'a6c1e3f0-3b1d-4c55-9e0a-7f2d10000001', 'a6c1e3f0-3b1d-4c55-9e0a-7f2d10000002',
    'a6c1e3f0-3b1d-4c55-9e0a-7f2d10000003', 'a6c1e3f0-3b1d-4c55-9e0a-7f2d10000004',
    'a6c1e3f0-3b1d-4c55-9e0a-7f2d10000005', 'a6c1e3f0-3b1d-4c55-9e0a-7f2d10000006',
    'a6c1e3f0-3b1d-4c55-9e0a-7f2d10000007', 'a6c1e3f0-3b1d-4c55-9e0a-7f2d10000008',
    'a6c1e3f0-3b1d-4c55-9e0a-7f2d10000009', 'a6c1e3f0-3b1d-4c55-9e0a-7f2d10000010',
    'a6c1e3f0-3b1d-4c55-9e0a-7f2d10000011', 'a6c1e3f0-3b1d-4c55-9e0a-7f2d10000012',
    'a6c1e3f0-3b1d-4c55-9e0a-7f2d10000013', 'a6c1e3f0-3b1d-4c55-9e0a-7f2d10000014'
  ]::uuid[];
  i int;
begin
  if not exists (select 1 from public.fixtures where id = v_fx) then
    raise notice 'third place: no such fixture here; nothing to do';
    return;
  end if;
  if exists (select 1 from public.match_events where client_event_id = v_ids[1]) then
    raise notice 'third place: timeline already fixed';
    return;
  end if;

  select occurred_at into v_half from public.match_events
   where fixture_id = v_fx and voided_at is null and type = 'period_start' and period = 'second_half'
   order by occurred_at desc limit 1;
  select id into v_goal from public.match_events
   where fixture_id = v_fx and voided_at is null and type = 'goal' and period = 'second_half' and team_id = y3
   order by occurred_at limit 1;
  select id into v_motm from public.match_events
   where fixture_id = v_fx and voided_at is null and type = 'man_of_the_match' limit 1;
  select array_agg(id order by occurred_at, id) into v_y2 from public.match_events
   where fixture_id = v_fx and voided_at is null and type = 'shootout_kick' and team_id = y2;
  select array_agg(id order by occurred_at, id) into v_y3 from public.match_events
   where fixture_id = v_fx and voided_at is null and type = 'shootout_kick' and team_id = y3;

  if v_half is null or v_goal is null or coalesce(array_length(v_y2, 1), 0) <> 3 or coalesce(array_length(v_y3, 1), 0) <> 4 then
    raise notice 'third place: the recorded events are not as expected; nothing changed';
    return;
  end if;

  -- Void everything from the equaliser on.
  update public.match_events
     set voided_at = now(), void_reason = 'Entered late: timeline corrected (20261209 third place)'
   where fixture_id = v_fx and voided_at is null
     and (id = v_goal or id = v_motm or id = any (v_y2) or id = any (v_y3)
          or (type = 'period_end' and period = 'second_half')
          or (type = 'period_start' and period = 'penalties')
          or type = 'full_time');

  -- Muiz's equaliser, about 38', and the whistle at 50'.
  insert into public.match_events (fixture_id, client_event_id, type, period, team_id, side, player_id, other_player_id, is_penalty, is_own_goal, points, occurred_at)
  select fixture_id, v_ids[1], type, period, team_id, side, player_id, other_player_id, is_penalty, is_own_goal, points, v_half + interval '12 minutes'
    from public.match_events where id = v_goal;
  insert into public.match_events (fixture_id, client_event_id, type, period, occurred_at) values
    (v_fx, v_ids[2], 'period_end', 'second_half', v_half + interval '24 minutes 50 seconds'),
    (v_fx, v_ids[3], 'period_start', 'penalties', v_half + interval '28 minutes');

  -- Kicks in turn from Year 2; null is the unrecorded Year 2 miss.
  v_order := array[v_y2[1], v_y3[1], v_y2[2], v_y3[2], v_y2[3], v_y3[3], null, v_y3[4]];
  for i in 1..8 loop
    if v_order[i] is null then
      insert into public.match_events (fixture_id, client_event_id, type, period, team_id, side, scored, occurred_at)
      select fixture_id, v_ids[3 + i], type, period, team_id, side, false, v_half + interval '28 minutes' + make_interval(mins => i)
        from public.match_events where id = v_y2[3];
    else
      insert into public.match_events (fixture_id, client_event_id, type, period, team_id, side, player_id, scored, occurred_at)
      select fixture_id, v_ids[3 + i], type, period, team_id, side, player_id, scored, v_half + interval '28 minutes' + make_interval(mins => i)
        from public.match_events where id = v_order[i];
    end if;
  end loop;

  insert into public.match_events (fixture_id, client_event_id, type, period, occurred_at)
  values (v_fx, v_ids[12], 'full_time', 'penalties', v_half + interval '37 minutes');
  if v_motm is not null then
    insert into public.match_events (fixture_id, client_event_id, type, period, team_id, player_id, occurred_at)
    select fixture_id, v_ids[13], type, period, team_id, player_id, v_half + interval '38 minutes'
      from public.match_events where id = v_motm;
  end if;
end;
$$;
