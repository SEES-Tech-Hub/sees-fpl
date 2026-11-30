-- =============================================================================
-- Volleyball: sets to 15
-- Owner: Tayo
--
-- The event was set up with sets to 25 (deciding set 15), win by 2, but the
-- festival plays every set to 15. The first match (Y5 v Y3, 30 Nov) stood at
-- 15–10 with no way to end the set: the console offers "End set" and the
-- database accepts it only once a set is won under these rules. Best of three
-- and win by 2 are unchanged. Safe to run twice.
-- =============================================================================

update public.events
set set_points = 15, final_set_points = 15
where slug = 'volleyball';
