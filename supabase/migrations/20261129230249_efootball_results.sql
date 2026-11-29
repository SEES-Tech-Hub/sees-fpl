-- =============================================================================
-- eFootball (29 Nov): the knockout as it was played
-- Owner: Tayo
--
-- eFootball was set up as a two-leg bracket (two-leg qualifiers, quarter-
-- finals and semis), but every tie was one match. The organisers' results
-- (players for their year; names are the entrants):
--   Qualifier 1  hm zeek (Y1) 4–12 Cr7 (Y3)
--   Qualifier 2  Pedri (Y2) 11–2 Oluwadamilola (Y1; year not given, he's a
--                Year 1 player)
--   QF1  Mutech (Y2) 5–7 Sharafa (Y4)      QF2  Newton Lawal (Y5) 6–3 Cr7 (Y3)
--   QF3  Manuel (Y5) 5–2 Pedri (Y2)        QF4  Alvin (Y4) 6–7 D'l Angelo (Y3)
--   SF1  Newton Lawal (Y5) 3–10 Sharafa (Y4)
--   SF2  D'l Angelo (Y3) 5–7 Manuel (Y5)
--   3rd  D'l Angelo (Y3) 1–3 Newton Lawal (Y5): bronze Year 5
--   Final  Sharafa (Y4) v Manuel (Y5): not played yet (for the console)
--
-- The empty placeholder fixtures (no events) are replaced. Medals follow from
-- the 3rd-place match and, once played, the final. Fixed ids: safe to run twice.
-- =============================================================================

do $$
declare
  v_event uuid := (select id from public.events where slug = 'mobile-games-efootball');
  v_day   timestamptz := timestamptz '2026-11-29 11:00:00+00';
  m record;
  v_keep uuid[];
begin
  if v_event is null then
    raise notice 'efootball_results: no eFootball event here; nothing to do';
    return;
  end if;

  create temporary table efootball_matches (
    id uuid, stage text, tie text, mins int,
    home_year int, home_name text, away_year int, away_name text,
    home_goals int, away_goals int
  ) on commit drop;

  insert into efootball_matches values
    ('8b6ddfd8-cf21-4300-9e2f-19018ef3ae6e', 'eliminator',    'Q1',    0, 1, 'hm zeek',      3, 'Cr7',           4, 12),
    ('00529664-2f4f-47d9-a7fb-2a80fd0f8f99', 'eliminator',    'Q2',    0, 2, 'Pedri',        1, 'Oluwadamilola', 11, 2),
    ('777ed719-91f1-4a54-ba64-04036674c413', 'quarter_final', 'QF1',  30, 2, 'Mutech',       4, 'Sharafa',       5, 7),
    ('2a3ff0a5-f0c0-44de-9f07-36774667a5d3', 'quarter_final', 'QF2',  30, 5, 'Newton Lawal', 3, 'Cr7',           6, 3),
    ('58eb535d-2f63-4473-b448-4490e4216b6b', 'quarter_final', 'QF3',  30, 5, 'Manuel',       2, 'Pedri',         5, 2),
    ('b905799a-8980-4d36-9a31-de2263cff054', 'quarter_final', 'QF4',  30, 4, 'Alvin',        3, 'D''l Angelo',   6, 7),
    ('238566e2-120b-4510-b32c-91773ef34031', 'semi_final',    'SF1',  90, 5, 'Newton Lawal', 4, 'Sharafa',       3, 10),
    ('91c25d0d-d577-4219-b247-88e7edc7f6f6', 'semi_final',    'SF2',  90, 3, 'D''l Angelo',  5, 'Manuel',        5, 7),
    ('7dd4d899-821a-42f6-86ec-ed092aec3a9a', 'third_place',   '3rd', 150, 3, 'D''l Angelo',  5, 'Newton Lawal',  1, 3),
    ('4fb36384-1805-4144-b6b1-6af14bd96478', 'final',         'Final', 150, 4, 'Sharafa',    5, 'Manuel',        null, null);

  select array_agg(id) into v_keep from efootball_matches;
  delete from public.fixtures f
  where f.event_id = v_event and not (f.id = any (v_keep))
    and not exists (select 1 from public.match_events e where e.fixture_id = f.id)
    and not exists (select 1 from public.lineups l where l.fixture_id = f.id);

  insert into public.fixtures (id, event_id, stage, tie, kickoff_at, home_team_id, away_team_id, home_entrant, away_entrant)
  select x.id, v_event, x.stage, x.tie, v_day + make_interval(mins => x.mins),
         (select id from public.teams where year = x.home_year),
         (select id from public.teams where year = x.away_year),
         x.home_name, x.away_name
  from efootball_matches x
  on conflict (id) do nothing;

  for m in select * from efootball_matches where home_goals is not null loop
    if exists (select 1 from public.match_events where fixture_id = m.id and voided_at is null) then
      continue;
    end if;
    if m.home_goals > 0 then
      insert into public.match_events (fixture_id, client_event_id, type, team_id, side, points, occurred_at)
      values (m.id, gen_random_uuid(), 'point', (select id from public.teams where year = m.home_year), 'home',
              m.home_goals, v_day + make_interval(mins => m.mins + 20));
    end if;
    if m.away_goals > 0 then
      insert into public.match_events (fixture_id, client_event_id, type, team_id, side, points, occurred_at)
      values (m.id, gen_random_uuid(), 'point', (select id from public.teams where year = m.away_year), 'away',
              m.away_goals, v_day + make_interval(mins => m.mins + 20, secs => 1));
    end if;
    insert into public.match_events (fixture_id, client_event_id, type, occurred_at)
    values (m.id, gen_random_uuid(), 'full_time', v_day + make_interval(mins => m.mins + 25));
  end loop;
end;
$$;
