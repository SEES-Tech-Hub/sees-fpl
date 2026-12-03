-- =============================================================================
-- Football Y3 v Y1 (2 Dec): three more Year 3 starters
-- Owner: Tayo
--
-- The match went in from the officials' sheet with no team sheet, so only
-- the eight Year 3 scorers and assisters were in the line-up
-- (20261202160921). Year 3 say Adewale and Muiz also played (30+ minutes)
-- and Ayodeji ("Deji") started. They go in as starters so they get their
-- appearance and minutes.
--
-- Still to come: the goalkeeper, who replaced Ayodeji and when, any other
-- subs, and Year 1's whole team sheet. Adds only; safe to run twice.
-- =============================================================================

do $$
declare
  f  constant uuid := 'eb1c9296-ec74-4cfc-b07b-44c6d217888a';  -- Y3 v Y1
  y3 uuid;
begin
  select home_team_id into y3 from public.fixtures where id = f;
  if y3 is null then
    raise notice 'y3_y1_more_starters: no such fixture here; nothing to do';
    return;
  end if;

  insert into public.lineups (fixture_id, team_id, player_id, role)
  select f, y3, p.id, 'starter'::public.lineup_role
  from public.players p
  where p.team_id = y3 and p.display_name in ('Adewale', 'Muiz', 'Ayodeji')
  on conflict (fixture_id, player_id) do nothing;
end;
$$;
