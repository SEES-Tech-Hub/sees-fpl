-- =============================================================================
-- Y4 v Y3 (4 Dec): "Schmiel" is Calm. Year 3 sub at 08:59 WAT: Calm on,
-- Savid off (officials' log). Owner: Tayo. Safe to run twice.
-- =============================================================================

insert into public.match_events (fixture_id, client_event_id, type, period, team_id, player_id, other_player_id, occurred_at, side)
select f.id, '98b1a4ce-8777-40fc-82de-8939b49a6d67', 'substitution', 'second_half', f.away_team_id, off_.id, on_.id,
       timestamptz '2026-12-04 07:59:30+00', 'away'
from public.fixtures f
join public.players off_ on off_.team_id = f.away_team_id and off_.display_name = 'Savid'
join public.players on_  on on_.team_id  = f.away_team_id and on_.display_name  = 'Calm'
where f.id = '8736cf48-5b5a-4656-a028-da912613ca89'
on conflict do nothing;
