-- =============================================================================
-- Volleyball best-loser match (4 Dec): Y3 2–0 Y1 (15–9, 15–10)
-- Owner: Tayo
--
-- The group's 3rd and 4th (Years 3 and 1, both without a win) play for the
-- last semi-final place. The fixture had no teams yet (advance_knockouts
-- needs a signed-in admin), so they're set here, the result goes in as set
-- totals plus a set_end each (as on 3 Dec), and Year 3 takes the away slot
-- of semi-final B. Semi-final B's home team (group winner, Year 2 or Year 5)
-- is left for the admin's "fill knockouts" once the organisers decide it.
--
-- Safe to run twice: a match that already has events is left alone.
-- =============================================================================

do $$
declare
  v_event uuid := (select id from public.events where slug = 'volleyball');
  v_y1 uuid := (select id from public.teams where year = 1);
  v_y3 uuid := (select id from public.teams where year = 3);
  v_fx public.fixtures%rowtype;
  v_at timestamptz;
  v_set record;
begin
  if v_event is null then
    raise notice 'volleyball: no volleyball event here; nothing to do';
    return;
  end if;

  perform public.live_fill_knockout_slot(v_event, 'best_loser', v_y3, v_y1);

  select * into v_fx from public.fixtures where event_id = v_event and stage = 'best_loser' limit 1;
  if v_fx.id is null then
    raise notice 'volleyball: no best-loser fixture';
    return;
  end if;

  if not exists (select 1 from public.match_events where fixture_id = v_fx.id and voided_at is null) then
    v_at := coalesce(v_fx.kickoff_at, now());
    for v_set in select * from (values (1, 15, 9), (2, 15, 10)) as s(n, y3, y1) loop
      insert into public.match_events (fixture_id, client_event_id, type, team_id, side, points, occurred_at)
      values
        (v_fx.id, gen_random_uuid(), 'point', v_y3, case when v_fx.home_team_id = v_y3 then 'home' else 'away' end, v_set.y3,
         v_at + make_interval(mins => v_set.n * 20 - 2)),
        (v_fx.id, gen_random_uuid(), 'point', v_y1, case when v_fx.home_team_id = v_y1 then 'home' else 'away' end, v_set.y1,
         v_at + make_interval(mins => v_set.n * 20 - 1));
      insert into public.match_events (fixture_id, client_event_id, type, occurred_at)
      values (v_fx.id, gen_random_uuid(), 'set_end', v_at + make_interval(mins => v_set.n * 20));
    end loop;
  end if;

  perform public.live_fill_knockout_slot(v_event, 'semi_final_b', null, v_y3);
end;
$$;
