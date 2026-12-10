-- =============================================================================
-- Athletics 4×100m relay (men): cancelled
-- Owner: Tayo
--
-- The organisers cancelled it. Its final is marked cancelled, and the
-- championship progress no longer counts an event whose fixtures are all
-- cancelled (lib/live/race.ts), so "24 of 35 decided" becomes "of 34".
--
-- Safe to run twice; leaves the fixture alone if anything was recorded on it.
-- =============================================================================

update public.fixtures f
set status = 'cancelled'
from public.events e
where e.id = f.event_id and e.slug = 'athletics-4x100m-relay-men'
  and f.status in ('scheduled', 'postponed')
  and not exists (select 1 from public.match_events m where m.fixture_id = f.id and m.voided_at is null)
  and not exists (select 1 from public.race_entries r where r.fixture_id = f.id);
