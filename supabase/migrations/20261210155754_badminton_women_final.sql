-- =============================================================================
-- Badminton (women): Y3 2–0 Y4 in the final (11–9, 11–3)
-- Owner: Tayo
--
-- From the officials: best of three, Year 3 won both sets. Medals: gold
-- Year 3, silver Year 4, bronze Year 5. As for the men's final
-- (20261205065617): earlier rounds weren't recorded on the console, so the
-- final's teams are set here, its two sets go in as totals plus a set_end
-- each, and the medals come from event_placings. The officials' message
-- gave no time, so the sets sit at about 17:00 WAT on 9 Dec.
-- Safe to run twice: the final is left alone once it has events.
-- =============================================================================

do $$
declare
  v_event uuid := (select id from public.events where slug = 'badminton-women');
  v_y3 uuid := (select id from public.teams where year = 3);
  v_y4 uuid := (select id from public.teams where year = 4);
  v_fx public.fixtures%rowtype;
  v_at timestamptz := timestamptz '2026-12-09 15:30:00+00';
  v_set record;
begin
  if v_event is null then
    raise notice 'badminton-women: no event here; nothing to do';
    return;
  end if;

  if not exists (
    select 1 from public.match_events e join public.fixtures f on f.id = e.fixture_id
    where f.event_id = v_event and f.stage = 'final' and e.voided_at is null
  ) then
    perform public.live_fill_knockout_slot(v_event, 'final', v_y3, v_y4);
    select * into v_fx from public.fixtures where event_id = v_event and stage = 'final' limit 1;
    if v_fx.id is not null then
      for v_set in select * from (values (1, 11, 9), (2, 11, 3)) as s(n, y3, y4) loop
        insert into public.match_events (fixture_id, client_event_id, type, team_id, side, points, occurred_at)
        values
          (v_fx.id, gen_random_uuid(), 'point', v_y3, case when v_fx.home_team_id = v_y3 then 'home' else 'away' end, v_set.y3,
           v_at + make_interval(mins => v_set.n * 12 - 2)),
          (v_fx.id, gen_random_uuid(), 'point', v_y4, case when v_fx.home_team_id = v_y4 then 'home' else 'away' end, v_set.y4,
           v_at + make_interval(mins => v_set.n * 12 - 1));
        insert into public.match_events (fixture_id, client_event_id, type, occurred_at)
        values (v_fx.id, gen_random_uuid(), 'set_end', v_at + make_interval(mins => v_set.n * 12));
      end loop;
    end if;
  end if;

  insert into public.event_placings (event_id, team_id, position, note)
  select v_event, t.id, v.position, 'Officials'' final placings'
  from (values (3, 1), (4, 2), (5, 3)) as v(year, position)
  join public.teams t on t.year = v.year
  on conflict (event_id, team_id, (coalesce(athlete_name, ''))) do update set position = excluded.position, note = excluded.note;
end;
$$;
