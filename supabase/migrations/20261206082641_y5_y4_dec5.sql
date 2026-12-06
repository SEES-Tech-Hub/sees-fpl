-- =============================================================================
-- Football 5 Dec: Y5 1–1 Y4, entered from the officials and the SEES channel
-- Owner: Tayo
--
-- Nothing was recorded on the console. From the officials and the channel:
--   First half: Drey scores for Year 5 from the rebound of Omosh's free kick
--   (Omosh gets the assist, FPL's rule for a rebound), then Alvin levels for
--   Year 4, assist Marshall. 1–1 at half time, and at full time.
--   Man of the match: Marshall (Year 4).
-- Exact minutes aren't known: kick-off 10:00 WAT, Drey 12', Alvin 20'.
--
-- Year 5's XI from the team sheet: Jeager, Korede, Basit, Manuel, Alvin,
-- Drey, AJ (Joyner), Omosh, Praise ("Key"), Fame, and "Newton" (Lateef), who
-- isn't in Year 5's squad on the site, so he's left out (10 starters).
-- Second-half subs (times unknown, so at the start of the half):
--   Basit off, Wizz on; AJ off, Anifowoshe on; Fame off, Ife on.
--
-- Year 4's XI: Olamilekan, Sarafa ("Daniel"), Son of Grace, Davidson, Dabby
-- ("Anyoku"), Morale, Marshall, Israel, Toheeb, Alvin, Success.
-- First-half sub (time unknown, put at 15'): Son of Grace off, Kamsi on.
--
-- Both teams have a player called Alvin, so every name is looked up within
-- its own team. Fixed client event ids: safe to run twice.
-- =============================================================================

do $$
declare
  f  constant uuid := '58108bf7-80d2-4c72-8127-a8bdb7467df2';  -- Y5 v Y4
  y5 uuid;
  y4 uuid;
  r  record;
  v_player uuid;
  v_other  uuid;
begin
  select home_team_id, away_team_id into y5, y4 from public.fixtures where id = f;
  if y5 is null then
    raise notice 'y5_y4: fixture not found';
    return;
  end if;
  if exists (select 1 from public.match_events where client_event_id = '70c3b5ed-cf29-4e48-89ab-94aed47a1c5b') then
    raise notice 'y5_y4: already entered';
    return;
  end if;

  insert into public.lineups (fixture_id, team_id, player_id, role)
  select f, p.team_id, p.id, 'starter'::public.lineup_role
  from public.players p
  where (p.team_id = y5 and p.display_name in ('Jeager', 'Korede', 'Basit', 'Manuel', 'Alvin', 'Drey', 'AJ',
                                               'Omosh', 'Praise', 'Fame'))
     or (p.team_id = y4 and p.display_name in ('Olamilekan', 'Sarafa', 'Son of Grace', 'Davidson', 'Dabby', 'Morale',
                                               'Marshall', 'Israel', 'Toheeb', 'Alvin', 'Success'))
  on conflict (fixture_id, player_id) do nothing;

  insert into public.match_events (fixture_id, client_event_id, type, period, occurred_at)
  values (f, '9cde1bfa-d33b-4f89-9080-458ce2b29df4', 'period_start', 'first_half', timestamptz '2026-12-05 09:00:00+00');

  for r in
    select * from (values
      ('8c05ac48-877b-41ac-a650-01b09f90bfbb'::uuid, 'goal',         'first_half',  'Y5', 'Drey',         'Omosh',      timestamptz '2026-12-05 09:12:00+00'),
      ('8aa4604a-4805-4236-bbad-6ac024681b3f'::uuid, 'substitution', 'first_half',  'Y4', 'Son of Grace', 'Kamsi',      timestamptz '2026-12-05 09:15:00+00'),
      ('dba790a8-1b02-4ed6-a718-0a0350d3bc06'::uuid, 'goal',         'first_half',  'Y4', 'Alvin',        'Marshall',   timestamptz '2026-12-05 09:20:00+00'),
      ('91488fec-515d-43e4-9c54-46a0590ee281'::uuid, 'substitution', 'second_half', 'Y5', 'Basit',        'Wizz',       timestamptz '2026-12-05 09:31:00+00'),
      ('dd6e6306-5e26-455f-8e35-940f5da375f4'::uuid, 'substitution', 'second_half', 'Y5', 'AJ',           'Anifowoshe', timestamptz '2026-12-05 09:31:15+00'),
      ('fb2469d3-0822-4040-9997-d919bf1ac6c8'::uuid, 'substitution', 'second_half', 'Y5', 'Fame',         'Ife',        timestamptz '2026-12-05 09:31:30+00')
    ) as v(cid, kind, period, year, who, other, at)
    order by at
  loop
    if r.period = 'second_half' and not exists (
      select 1 from public.match_events where client_event_id = '50bcc1d1-2185-41c4-b3e4-6863b1f4384c') then
      insert into public.match_events (fixture_id, client_event_id, type, period, occurred_at)
      values (f, '7238c20d-194e-4592-8981-f0e6eab97960', 'period_end',   'first_half',  timestamptz '2026-12-05 09:26:00+00'),
             (f, '50bcc1d1-2185-41c4-b3e4-6863b1f4384c', 'period_start', 'second_half', timestamptz '2026-12-05 09:30:00+00');
    end if;

    v_player := (select id from public.players
                 where team_id = case r.year when 'Y5' then y5 else y4 end and display_name = r.who);
    v_other  := (select id from public.players
                 where team_id = case r.year when 'Y5' then y5 else y4 end and display_name = r.other);
    if v_player is null or v_other is null then
      raise exception 'y5_y4: player not found: % / %', r.who, r.other;
    end if;

    insert into public.match_events (fixture_id, client_event_id, type, period, team_id, player_id, other_player_id,
                                     is_penalty, is_own_goal, points, occurred_at, side)
    values (f, r.cid, r.kind::public.match_event_type, r.period::public.match_period,
            case r.year when 'Y5' then y5 else y4 end, v_player, v_other,
            false, false, case when r.kind = 'goal' then 1 end, r.at,
            case r.year when 'Y5' then 'home' else 'away' end);
  end loop;

  insert into public.match_events (fixture_id, client_event_id, type, period, occurred_at)
  values (f, '8ee989f8-179c-41fb-b317-af89b4ce7682', 'full_time', 'second_half', timestamptz '2026-12-05 09:57:00+00');

  insert into public.match_events (fixture_id, client_event_id, type, period, team_id, player_id, occurred_at, side)
  values (f, '70c3b5ed-cf29-4e48-89ab-94aed47a1c5b', 'man_of_the_match', 'second_half', y4,
          (select id from public.players where team_id = y4 and display_name = 'Marshall'),
          timestamptz '2026-12-05 09:58:00+00', 'away');
end;
$$;
