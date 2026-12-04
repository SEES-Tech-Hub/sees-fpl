-- =============================================================================
-- Y4 v Y3 (4 Dec): Man of the Match, Alvin (Year 4), from the officials.
-- Owner: Tayo. Safe to run twice (fixed client event id, skipped if a Man of
-- the Match is already picked).
-- =============================================================================

insert into public.match_events (fixture_id, client_event_id, type, period, team_id, player_id, occurred_at, side)
select f.id, 'd3dd3ad0-46f1-4e04-902a-b4d10b311a88', 'man_of_the_match', 'second_half', f.home_team_id, p.id,
       timestamptz '2026-12-04 08:01:00+00', 'home'
from public.fixtures f
join public.players p on p.team_id = f.home_team_id and p.display_name = 'Alvin'
where f.id = '8736cf48-5b5a-4656-a028-da912613ca89'
  and not exists (select 1 from public.match_events e
                  where e.fixture_id = f.id and e.type = 'man_of_the_match' and e.voided_at is null)
on conflict do nothing;
