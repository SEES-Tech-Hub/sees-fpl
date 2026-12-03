-- =============================================================================
-- Volleyball: Y1 v Y5 (walkover to Y5) and Y2 v Y3 (Y2 won 2–0)
-- Owner: Tayo
--
-- From the officials' results (3 Dec):
--   Y5 2–0 Y1  walkover to Year 5
--   Y2 2–0 Y3  15–7, 15–13
-- A sets walkover scores sets_to_win (2) to the side awarded it, as the
-- console does. Each set goes in as its two totals and a set_end; the match
-- finishes itself once Year 2 has won two sets.
--
-- Safe to run twice: a match that already has events is left alone (so if the
-- officials recorded it live, nothing changes).
-- =============================================================================

do $$
declare
  v_event uuid := (select id from public.events where slug = 'volleyball');
  v_fx public.fixtures%rowtype;
  v_y1 uuid := (select id from public.teams where year = 1);
  v_y2 uuid := (select id from public.teams where year = 2);
  v_y3 uuid := (select id from public.teams where year = 3);
  v_y5 uuid := (select id from public.teams where year = 5);
  v_at timestamptz;
  v_set record;
begin
  if v_event is null then
    raise notice 'volleyball: no volleyball event here; nothing to do';
    return;
  end if;

  -- Y1 v Y5: walkover to Year 5.
  select * into v_fx from public.fixtures
  where event_id = v_event and stage = 'group'
    and ((home_team_id = v_y1 and away_team_id = v_y5) or (home_team_id = v_y5 and away_team_id = v_y1));
  if v_fx.id is null then
    raise notice 'volleyball: no Y1 v Y5 fixture';
  elsif exists (select 1 from public.match_events where fixture_id = v_fx.id and voided_at is null) then
    raise notice 'volleyball: Y1 v Y5 already has events; left alone';
  else
    insert into public.match_events (fixture_id, client_event_id, type, team_id, side, points, occurred_at)
    values (v_fx.id, gen_random_uuid(), 'walkover', v_y5,
            case when v_fx.home_team_id = v_y5 then 'home' else 'away' end,
            coalesce((select sets_to_win from public.events where id = v_event), 2),
            coalesce(v_fx.kickoff_at, now()));
  end if;

  -- Y2 v Y3: Year 2 won 15–7, 15–13.
  v_fx := null;
  select * into v_fx from public.fixtures
  where event_id = v_event and stage = 'group'
    and ((home_team_id = v_y2 and away_team_id = v_y3) or (home_team_id = v_y3 and away_team_id = v_y2));
  if v_fx.id is null then
    raise notice 'volleyball: no Y2 v Y3 fixture';
  elsif exists (select 1 from public.match_events where fixture_id = v_fx.id and voided_at is null) then
    raise notice 'volleyball: Y2 v Y3 already has events; left alone';
  else
    v_at := coalesce(v_fx.kickoff_at, now());
    for v_set in select * from (values (1, 15, 7), (2, 15, 13)) as s(n, y2, y3) loop
      insert into public.match_events (fixture_id, client_event_id, type, team_id, side, points, occurred_at)
      values
        (v_fx.id, gen_random_uuid(), 'point', v_y2, case when v_fx.home_team_id = v_y2 then 'home' else 'away' end, v_set.y2,
         v_at + make_interval(mins => v_set.n * 20 - 2)),
        (v_fx.id, gen_random_uuid(), 'point', v_y3, case when v_fx.home_team_id = v_y3 then 'home' else 'away' end, v_set.y3,
         v_at + make_interval(mins => v_set.n * 20 - 1));
      insert into public.match_events (fixture_id, client_event_id, type, occurred_at)
      values (v_fx.id, gen_random_uuid(), 'set_end', v_at + make_interval(mins => v_set.n * 20));
    end loop;
  end if;
end;
$$;
