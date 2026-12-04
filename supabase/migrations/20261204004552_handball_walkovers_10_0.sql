-- =============================================================================
-- Handball walkovers: 10–0, not 3–0 (every handball fixture)
-- Owner: Tayo
--
-- The admin's "Award a walkover" button never sent a score, so the database
-- used its default of 3 (football's 3–0). Basketball was fixed on 4 Dec, along
-- with the button. The 1 Dec handball walkover is still 3–0. A handball
-- forfeit is 10–0 (IHF). This voids any live handball walkover that isn't
-- 10 and records the same team's walkover at 10, at the same moment. The
-- winner doesn't change. The app now sends 10 for handball (corrections.ts).
-- Safe to run twice: a fixture already at 10 is left alone.
-- =============================================================================

do $$
declare
  v_old public.match_events%rowtype;
begin
  for v_old in
    select me.* from public.match_events me
    join public.fixtures f on f.id = me.fixture_id
    join public.events e on e.id = f.event_id
    join public.sports s on s.id = e.sport_id
    where s.slug = 'handball'
      and me.type = 'walkover' and me.voided_at is null and me.points <> 10
  loop
    update public.match_events
    set voided_at = now(), void_reason = 'A handball walkover is 10–0, not 3–0'
    where id = v_old.id;

    insert into public.match_events (fixture_id, client_event_id, type, team_id, side, points, occurred_at)
    values (v_old.fixture_id, gen_random_uuid(), 'walkover', v_old.team_id, v_old.side, 10, v_old.occurred_at);

    raise notice 'handball walkover % now 10–0', v_old.fixture_id;
  end loop;
end;
$$;
