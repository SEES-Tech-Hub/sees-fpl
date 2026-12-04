-- =============================================================================
-- Y4 v Y3 (4 Dec): Benz didn't start
-- Owner: Tayo
--
-- The team sheet listed Benz in Year 4's XI, but he arrived late and came on
-- for Davidson at 08:35 WAT (the console's substitution was right). Year 4
-- started with ten. Removing his starter row gives him minutes from 08:35.
-- Safe to run twice.
-- =============================================================================

delete from public.lineups l
using public.players p
where l.fixture_id = '8736cf48-5b5a-4656-a028-da912613ca89'
  and l.player_id = p.id
  and p.team_id = l.team_id
  and p.display_name = 'Benz';
