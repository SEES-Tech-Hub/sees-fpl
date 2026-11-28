-- =============================================================================
-- EA FC: the final and the 3rd-place match
-- Owner: Tayo
--
-- Semi-finals: Emmanuel (Y4) 8–2 Damisi (Y2); Alvin (Y5) 4–1 Show (Y2), as
-- the official recorded it. So:
--   Final        Emmanuel (Y4) v Alvin (Y5)   (fills the waiting final)
--   3rd place    Show (Y2) v Damisi (Y2)      (new; both Year 2, so the console
--                                              asks which side each point is)
-- Neither is played yet. The final's medals and the 3rd-place bronze come
-- from these two results (event_medals). Safe to run twice.
-- =============================================================================

do $$
declare
  v_event uuid := (select id from public.events where slug = 'mobile-games-ea-fc');
  v_final constant uuid := '5370514c-b46d-40e3-8e04-5acc64558551';
  y2 uuid := (select id from public.teams where year = 2);
  y5 uuid := (select id from public.teams where year = 5);
begin
  if v_event is null or not exists (select 1 from public.fixtures where id = v_final) then
    raise notice 'ea_fc_final: no EA FC final here; nothing to do';
    return;
  end if;

  -- Alvin into the final (only while it has no results).
  update public.fixtures
  set away_team_id = y5, away_entrant = 'Alvin'
  where id = v_final
    and not exists (select 1 from public.match_events e where e.fixture_id = v_final and e.voided_at is null);

  -- The 3rd-place match, alongside the final.
  insert into public.fixtures (id, event_id, stage, tie, kickoff_at, home_team_id, away_team_id, home_entrant, away_entrant)
  select '8be59ba6-23a2-47a2-a75a-35e02df4fba3', v_event, 'third_place', '3rd',
         (select kickoff_at from public.fixtures where id = v_final),
         y2, y2, 'Show', 'Damisi'
  on conflict (id) do nothing;
end;
$$;
