-- =============================================================================
-- Basketball walkovers: 20–0, not 3–0 (every basketball fixture)
-- Owner: Tayo
--
-- The admin's "Award a walkover" button never sent a score, so the database
-- used its default of 3 (football's 3–0). On 30 Nov we fixed Y1 v Y2 by hand
-- but not the button, so the 3 Dec walkover came out 3–0 again. A basketball
-- forfeit is 20–0 (FIBA). This voids any live basketball walkover that isn't
-- 20 and records the same team's walkover at 20, at the same moment. The
-- winner doesn't change. The app now sends 20 for basketball (corrections.ts).
-- Safe to run twice: a fixture already at 20 is left alone.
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
    where s.slug = 'basketball'
      and me.type = 'walkover' and me.voided_at is null and me.points <> 20
  loop
    update public.match_events
    set voided_at = now(), void_reason = 'A basketball walkover is 20–0, not 3–0'
    where id = v_old.id;

    insert into public.match_events (fixture_id, client_event_id, type, team_id, side, points, occurred_at)
    values (v_old.fixture_id, gen_random_uuid(), 'walkover', v_old.team_id, v_old.side, 20, v_old.occurred_at);

    raise notice 'basketball walkover % now 20–0', v_old.fixture_id;
  end loop;
end;
$$;
