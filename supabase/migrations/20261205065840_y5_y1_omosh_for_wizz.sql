-- =============================================================================
-- Y5 v Y1 (4 Dec): Omosh on for Wizz, at the start of the second half.
-- Owner: Tayo
--
-- 20261204122111_y5_y1_dec4.sql was applied before this sub was added to it,
-- and it skips a match that's already entered, so the sub goes in here. Same
-- client event id as in that file: safe to run twice, and harmless if the
-- newer version of that file was the one applied.
-- =============================================================================

insert into public.match_events (fixture_id, client_event_id, type, period, team_id, player_id, other_player_id, occurred_at, side)
select f.id, '45839def-b082-4734-980a-d9874c7c1b50', 'substitution', 'second_half', f.home_team_id, off_.id, on_.id,
       timestamptz '2026-12-04 09:17:45+00', 'home'
from public.fixtures f
join public.players off_ on off_.team_id = f.home_team_id and off_.display_name = 'Wizz'
join public.players on_  on on_.team_id  = f.home_team_id and on_.display_name  = 'Omosh'
where f.id = 'a15d6553-11ba-42f2-9c85-6dece18839b9'
on conflict do nothing;
