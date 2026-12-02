-- =============================================================================
-- Scrabble: the last five matches, and the official placings
-- Owner: Tayo
--
-- From the organisers' results sheet (H = home won the board, A = away won
-- it, D = drawn; home is the first-named year). Walkovers count as wins; a
-- board where neither side turned up is a draw.
--   R3  Y1 v Y4  A D   (Board 1 walkover to Y4; Board 2 both walked over)
--   R4  Y2 v Y4  A H   (Board 2 walkover to Y2)
--   R4  Y1 v Y5  A A   (both walkovers to Y5)
--   R5  Y2 v Y3  A A
--   R5  Y4 v Y5  A A   (Board 2 walkover to Y5)
-- The first five matches went in with 20261128221721.
--
-- Final table (the sheet's 3 a win, 1 a draw): Y5 21, Y3 19, Y2 9, Y4 8,
-- Y1 1. With the app's doubled board points (2 a win, 1 a draw) Y2 and Y4
-- would tie for bronze, so the organisers' placings go in event_placings
-- (as for Connect Four and Draughts): gold Year 5, silver Year 3, bronze
-- Year 2.
--
-- Safe to run twice: a match that already has events is left alone.
-- =============================================================================

do $$
declare
  v_event uuid := (select id from public.events where slug = 'board-games-scrabble');
  r record;
  v_fixture public.fixtures%rowtype;
  v_board int;
  v_result text;
begin
  if v_event is null then
    raise notice 'scrabble_final: no Scrabble event here; nothing to do';
    return;
  end if;

  for r in
    select * from (values
      (1, 4, 'A', 'D'),
      (2, 4, 'A', 'H'),
      (1, 5, 'A', 'A'),
      (2, 3, 'A', 'A'),
      (4, 5, 'A', 'A')
    ) as v(home_year, away_year, b1, b2)
  loop
    v_fixture := null;
    select f.* into v_fixture
    from public.fixtures f
    join public.teams h on h.id = f.home_team_id and h.year = r.home_year
    join public.teams a on a.id = f.away_team_id and a.year = r.away_year
    where f.event_id = v_event;

    if v_fixture.id is null then
      raise notice 'scrabble_final: no fixture Y% v Y%', r.home_year, r.away_year;
      continue;
    end if;
    if exists (select 1 from public.match_events where fixture_id = v_fixture.id and voided_at is null) then
      continue;
    end if;

    for v_board in 1..2 loop
      v_result := case v_board when 1 then r.b1 else r.b2 end;
      if v_result in ('H', 'D') then
        insert into public.match_events (fixture_id, client_event_id, type, team_id, side, points, board, occurred_at)
        values (v_fixture.id, gen_random_uuid(), 'point', v_fixture.home_team_id, 'home',
                case when v_result = 'H' then 2 else 1 end, v_board,
                coalesce(v_fixture.kickoff_at, now()) + make_interval(mins => 40 + v_board));
      end if;
      if v_result in ('A', 'D') then
        insert into public.match_events (fixture_id, client_event_id, type, team_id, side, points, board, occurred_at)
        values (v_fixture.id, gen_random_uuid(), 'point', v_fixture.away_team_id, 'away',
                case when v_result = 'A' then 2 else 1 end, v_board,
                coalesce(v_fixture.kickoff_at, now()) + make_interval(mins => 40 + v_board));
      end if;
    end loop;

    insert into public.match_events (fixture_id, client_event_id, type, occurred_at)
    values (v_fixture.id, gen_random_uuid(), 'full_time', coalesce(v_fixture.kickoff_at, now()) + interval '50 minutes');
  end loop;

  insert into public.event_placings (event_id, team_id, position, note)
  select v_event, t.id, v.position, 'Organisers'' final score table (3 a win, 1 a draw)'
  from (values (5, 1), (3, 2), (2, 3)) as v(year, position)
  join public.teams t on t.year = v.year
  on conflict (event_id, team_id) do update set position = excluded.position, note = excluded.note;
end;
$$;
