-- =============================================================================
-- Swimming relays: cancelled (female 50m, male 50m, mixed 100m)
-- Owner: Tayo
--
-- The organisers confirmed the three relays didn't hold. Their finals are
-- marked cancelled, so championship progress stops counting them
-- (lib/live/race.ts leaves out an event whose fixtures are all cancelled).
--
-- Safe to run twice; leaves a fixture alone if anything was recorded on it.
-- =============================================================================

update public.fixtures f
set status = 'cancelled'
from public.events e
where e.id = f.event_id
  and e.slug in ('swimming-female-50m-relay', 'swimming-male-50m-relay', 'swimming-mixed-100m-relay')
  and f.status in ('scheduled', 'postponed')
  and not exists (select 1 from public.match_events m where m.fixture_id = f.id and m.voided_at is null)
  and not exists (select 1 from public.race_entries r where r.fixture_id = f.id);
