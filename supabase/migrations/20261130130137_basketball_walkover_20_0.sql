-- =============================================================================
-- Basketball Y1 v Y2: walkover 20–0, not 3–0
-- Owner: Tayo
--
-- Year 2 didn't show up, so Year 1 got the walkover (30 Nov). The console
-- recorded it at the default 3–0 (football's score). A basketball forfeit is
-- 20–0 (FIBA), so the 3–0 walkover is voided and replaced with 20–0 at the
-- same moment. Year 1 still wins; only the score changes. Safe to run twice.
-- =============================================================================

do $$
declare
  v_fixture uuid := '7e84032b-ef1b-4834-a3b9-9713761a377f';
  v_old public.match_events%rowtype;
begin
  select * into v_old from public.match_events
  where fixture_id = v_fixture and type = 'walkover' and voided_at is null and points <> 20
  order by id desc limit 1;
  if not found then
    raise notice 'basketball_walkover: nothing to change';
    return;
  end if;

  update public.match_events
  set voided_at = now(), void_reason = 'A basketball walkover is 20–0, not 3–0'
  where id = v_old.id;

  insert into public.match_events (fixture_id, client_event_id, type, team_id, side, points, occurred_at)
  values (v_fixture, 'a3c1f0d2-5b7e-4c9a-8e21-7f4d6b0c9e13', 'walkover', v_old.team_id, v_old.side, 20, v_old.occurred_at)
  on conflict do nothing;
end;
$$;
