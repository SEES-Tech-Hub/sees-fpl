-- =============================================================================
-- eFootball final: Manuel (Y5) 4–2 Sharafa (Y4)
-- Owner: Tayo
--
-- The final set up in 20261129230249_efootball_results.sql, from the
-- organisers: Sharafa (Year 4, home) 2, Manuel (Year 5, away) 4. Gold Year 5,
-- silver Year 4 (event_medals). Skipped if the fixture already has a result
-- (for example one entered in the console), so it's safe to run twice.
-- =============================================================================

do $$
declare
  v_fixture uuid := '4fb36384-1805-4144-b6b1-6af14bd96478';
  v_at timestamptz := timestamptz '2026-11-29 13:30:00+00';
begin
  if not exists (select 1 from public.fixtures where id = v_fixture) then
    raise notice 'efootball_final: no final fixture here; nothing to do';
    return;
  end if;
  if exists (select 1 from public.match_events where fixture_id = v_fixture and voided_at is null) then
    raise notice 'efootball_final: the final already has a result; left as it is';
    return;
  end if;

  insert into public.match_events (fixture_id, client_event_id, type, team_id, side, points, occurred_at) values
    (v_fixture, gen_random_uuid(), 'point', (select id from public.teams where year = 4), 'home', 2, v_at + interval '20 minutes'),
    (v_fixture, gen_random_uuid(), 'point', (select id from public.teams where year = 5), 'away', 4, v_at + interval '20 minutes 1 second');
  insert into public.match_events (fixture_id, client_event_id, type, occurred_at)
  values (v_fixture, gen_random_uuid(), 'full_time', v_at + interval '25 minutes');
end;
$$;
