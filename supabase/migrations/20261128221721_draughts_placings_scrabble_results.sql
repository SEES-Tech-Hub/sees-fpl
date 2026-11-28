-- =============================================================================
-- Draughts: official placings. Scrabble: the matches played on 28 Nov.
-- Owner: Tayo
--
-- Draughts: the organisers announced the medals without match results:
-- gold Year 5, silver Year 4, bronze Year 3 (event_placings, as for Connect
-- Four and Mortal Kombat women). Its unplayed fixtures are cancelled.
--
-- Scrabble: not every game was played; the rest are on another date. From the
-- organisers' results sheet, the complete matches (H = home won the board,
-- A = away won it, D = drawn; home is the first-named year):
--   R1  Y1 v Y2  A A      Y3 v Y4  H D
--   R2  Y1 v Y3  A A      Y2 v Y5  A A
--   R3  Y3 v Y5  A H
-- Y4 v Y5 had only Board 1 played (Year 5 won it); it's left for the other
-- date with Y1 v Y4, Y2 v Y4, Y1 v Y5 and Y2 v Y3, so it doesn't sit "live".
-- Board points are stored doubled (a win 2, a draw 1) like every board game;
-- the sheet's 3-for-a-win scoring ranks the years the same way.
--
-- Safe to run twice: a match that already has events is left alone.
-- =============================================================================

-- Draughts
insert into public.event_placings (event_id, team_id, position, note)
select e.id, t.id, v.position, 'Organisers'' announced medals, 28 Nov'
from public.events e
cross join (values (5, 1), (4, 2), (3, 3)) as v(year, position)
join public.teams t on t.year = v.year
where e.slug = 'board-games-draughts'
on conflict (event_id, team_id) do update set position = excluded.position, note = excluded.note;

update public.fixtures f
set status = 'cancelled'
from public.events e
where e.id = f.event_id and e.slug = 'board-games-draughts'
  and f.status in ('scheduled', 'postponed')
  and not exists (select 1 from public.match_events m where m.fixture_id = f.id and m.voided_at is null);

-- Scrabble
do $$
declare
  v_event uuid := (select id from public.events where slug = 'board-games-scrabble');
  r record;
  v_fixture public.fixtures%rowtype;
  v_board int;
  v_result text;
begin
  if v_event is null then
    raise notice 'scrabble: no Scrabble event here; nothing to do';
    return;
  end if;

  for r in
    select * from (values
      (1, 2, 'A', 'A'), (3, 4, 'H', 'D'),
      (1, 3, 'A', 'A'), (2, 5, 'A', 'A'),
      (3, 5, 'A', 'H')
    ) as v(home_year, away_year, b1, b2)
  loop
    select f.* into v_fixture
    from public.fixtures f
    join public.teams h on h.id = f.home_team_id and h.year = r.home_year
    join public.teams a on a.id = f.away_team_id and a.year = r.away_year
    where f.event_id = v_event;

    if v_fixture.id is null then
      raise notice 'scrabble: no fixture Y% v Y%', r.home_year, r.away_year;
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
end;
$$;
