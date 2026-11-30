-- =============================================================================
-- Football Y1 v Y4 (30 Nov): Sarafa started, not Benz
-- Owner: Tayo
--
-- The official put Benz in Year 4's starting line-up, but he arrived late and
-- Sarafa started in his place. Benz goes to the bench and Sarafa starts, so
-- fantasy appearance points go to the right player. If Benz comes on later,
-- the official records it as a normal substitution. Safe to run twice; does
-- nothing where the fixture doesn't exist.
-- =============================================================================

do $$
declare
  v_fixture constant uuid := '81715ecf-0aa9-4ad2-9571-fbf543748267';
  v_benz    constant uuid := '7ff1ffb9-f2a2-44bc-b2a9-ff549e314ad4';
  v_sarafa  constant uuid := '255a494e-3ed2-42d7-bd75-47639c9ff590';
begin
  if not exists (select 1 from public.fixtures where id = v_fixture) then
    raise notice 'y1_y4_sarafa_started: no such fixture here; nothing to do';
    return;
  end if;

  update public.lineups set role = 'bench'
  where fixture_id = v_fixture and player_id = v_benz and role <> 'bench';

  update public.lineups set role = 'starter'
  where fixture_id = v_fixture and player_id = v_sarafa and role <> 'starter';
end;
$$;
