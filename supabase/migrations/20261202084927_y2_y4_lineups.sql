-- =============================================================================
-- Football Y2 v Y4 (2 Dec): the team sheets the official didn't enter
-- Owner: Tayo
--
-- No lineups were set before kickoff, so nobody got appearance points. From
-- the team sheets:
--   Year 2: Samuel Achunine (GK); Odolf, Khaleelah, Esosa, Roberts; Sayf,
--           Habeeb Aloba, Malik, Pedri; Boye, Koreed.
--           Bench: Yasin, Shelby, Samuel Azubuike, Deo, Cosy-Henry, Zeke,
--           Damisi (booked during the match).
--   Year 4: Olamilekan (GK), Dabby, Benz, Sarafa, Davidson, Sulaimon, Sadon,
--           Alvin, Success, Toheeb, Kaba. Bench: the rest of the squad.
-- The subs already recorded (Yasin for Pedri, Hamad for Kaba) need both
-- players in the line-up, which this gives them. Replaces whatever line-up
-- the fixture had for each team. Safe to run twice.
-- =============================================================================

do $$
declare
  f  constant uuid := 'fcbc3ca6-8e37-4dc4-858c-0deea246fed3';
  y2 constant uuid := 'fd9cac79-01f8-455f-9fe8-940de36e2412';
  y4 constant uuid := 'bdb62d74-cb6a-47aa-a4bd-4417b3e487bc';
begin
  if not exists (select 1 from public.fixtures where id = f) then
    raise notice 'y2_y4_lineups: no such fixture here; nothing to do';
    return;
  end if;

  delete from public.lineups where fixture_id = f;

  insert into public.lineups (fixture_id, team_id, player_id, role)
  select f, y2, p.id, s.role::public.lineup_role
  from (values
    ('Samuel Achunine', 'starter'), ('Odolf', 'starter'), ('Khaleelah', 'starter'), ('Esosa', 'starter'),
    ('Roberts', 'starter'), ('Sayf', 'starter'), ('Habeeb Aloba', 'starter'), ('Malik', 'starter'),
    ('Pedri', 'starter'), ('Boye', 'starter'), ('Koreed', 'starter'),
    ('Yasin', 'bench'), ('Shelby', 'bench'), ('Samuel Azubuike', 'bench'), ('Deo', 'bench'),
    ('Cosy-Henry', 'bench'), ('Zeke', 'bench'), ('Damisi', 'bench')
  ) as s(name, role)
  join public.players p on p.team_id = y2 and p.display_name = s.name;

  insert into public.lineups (fixture_id, team_id, player_id, role)
  select f, y4, p.id,
         case when p.display_name in ('Olamilekan', 'Dabby', 'Benz', 'Sarafa', 'Davidson', 'Sulaimon',
                                      'Sadon', 'Alvin', 'Success', 'Toheeb', 'Kaba')
              then 'starter' else 'bench' end::public.lineup_role
  from public.players p
  where p.team_id = y4;
end;
$$;
