-- =============================================================================
-- Connect Four: cancel the unplayed fixtures
-- Owner: Tayo
--
-- Connect Four's result is its official final placings (event_placings,
-- 20261128181053_league_medals.sql); the match-by-match results never came in.
-- Its 10 fixtures still show as upcoming, so the ones with no events are
-- cancelled, like Mortal Kombat (women). Safe to run twice.
-- =============================================================================

update public.fixtures f
set status = 'cancelled'
from public.events e
where e.id = f.event_id and e.slug = 'board-games-connect-four'
  and f.status in ('scheduled', 'postponed')
  and not exists (select 1 from public.match_events m where m.fixture_id = f.id and m.voided_at is null);
