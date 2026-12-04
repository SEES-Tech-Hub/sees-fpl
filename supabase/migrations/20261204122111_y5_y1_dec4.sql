-- =============================================================================
-- Football 4 Dec: Y5 4–1 Y1, entered from the officials and the SEES channel
-- Owner: Tayo
--
-- Nothing was recorded on the console (the site was down). From the
-- officials' notes and the channel's live commentary (message times, WAT):
--   09:55  "about to start"            -> kick-off 09:57
--   10:07  Praise ("Key"), assist Manuel           1–0  (1–0 at half time)
--   10:21  David (Adejare), Y1, assist John         1–1  (second half)
--   10:24  Kolade, rebound off the bar from Omosh's shot: Omosh gets the
--          assist (FPL's rule for a rebound off the woodwork)      2–1
--   10:26  Anifowoshe, assist Manuel                3–1
--   10:31  Penalty, won by Fame (fouled: FPL gives him the assist), scored
--          by Micheal ("Phenomenal")                     4–1
--   10:32  Full time. Man of the match: Manuel.
-- Half-time times aren't known: first half ends 10:15, second starts 10:17.
-- Fame came on for Ife, and Omosh for Wizz; the times aren't known, so both
-- are at the start of the second half (Omosh had to be on before 10:24).
--
-- Year 5's XI from the team sheet: Jeager ("Jaeger"), Valentino, Tobe,
-- Qudus, Manuel, Anifowoshe, Wizz, Praise, Kolade, Ife and Micheal
-- ("Phenomenal").
--
-- Still to come (asked of the officials):
--   * Omosh also went off later in the second half: when, and for whom, isn't
--     known, so he's left on to full time.
--   * Year 1's XI. Without it, David and John count as starters.
--
-- Fixed client event ids: safe to run twice.
-- =============================================================================

do $$
declare
  f  constant uuid := 'a15d6553-11ba-42f2-9c85-6dece18839b9';  -- Y5 v Y1
  y5 uuid;
  y1 uuid;
  r  record;
  v_player uuid;
  v_other  uuid;
begin
  select home_team_id, away_team_id into y5, y1 from public.fixtures where id = f;
  if y5 is null then
    raise notice 'y5_y1: fixture not found';
    return;
  end if;
  if exists (select 1 from public.match_events where client_event_id = '67f4569d-034c-4b03-a401-1948173525c9') then
    raise notice 'y5_y1: already entered';
    return;
  end if;

  insert into public.lineups (fixture_id, team_id, player_id, role)
  select f, y5, p.id, 'starter'::public.lineup_role
  from public.players p
  where p.team_id = y5 and p.display_name in ('Jeager', 'Valentino', 'Tobe', 'Qudus', 'Manuel', 'Anifowoshe',
                                              'Wizz', 'Praise', 'Kolade', 'Ife', 'Micheal')
  on conflict (fixture_id, player_id) do nothing;

  insert into public.match_events (fixture_id, client_event_id, type, period, occurred_at)
  values (f, '71ec6506-4a1d-4f2e-9bc1-8e05034e83ca', 'period_start', 'first_half',  timestamptz '2026-12-04 08:57:00+00');

  for r in
    select * from (values
      ('e3eabbd4-0133-4c0d-8f75-52be9c658683'::uuid, 'first_half',  'Y5', 'Praise',     'Manuel', false, timestamptz '2026-12-04 09:07:00+00'),
      ('16541322-2eab-40aa-a5dd-c2b109159e6a'::uuid, 'second_half', 'Y1', 'David',      'John',   false, timestamptz '2026-12-04 09:20:30+00'),
      ('b7d31c6d-27d9-4927-9866-b8e54f3717a9'::uuid, 'second_half', 'Y5', 'Kolade',     'Omosh',  false, timestamptz '2026-12-04 09:23:30+00'),
      ('adc5a073-76b3-46f9-9737-bf3e9b537174'::uuid, 'second_half', 'Y5', 'Anifowoshe', 'Manuel', false, timestamptz '2026-12-04 09:25:30+00'),
      ('8927566d-fc7e-4d58-aa3e-34ccf253dd13'::uuid, 'second_half', 'Y5', 'Micheal',    'Fame',   true,  timestamptz '2026-12-04 09:30:30+00')
    ) as v(cid, period, year, scorer, assister, pen, at)
  loop
    if r.period = 'second_half' and not exists (
      select 1 from public.match_events where client_event_id = 'f701c298-e564-4b30-86a9-df1cbd02a076') then
      insert into public.match_events (fixture_id, client_event_id, type, period, occurred_at)
      values (f, '0246d4ba-8d53-40e7-8294-2beac3842ecc', 'period_end',   'first_half',  timestamptz '2026-12-04 09:15:00+00'),
             (f, 'f701c298-e564-4b30-86a9-df1cbd02a076', 'period_start', 'second_half', timestamptz '2026-12-04 09:17:00+00');
      insert into public.match_events (fixture_id, client_event_id, type, period, team_id, player_id, other_player_id, occurred_at, side)
      values (f, '0c0a24e7-2cd2-4bfa-b05e-739cbef2692e', 'substitution', 'second_half', y5,
              (select id from public.players where team_id = y5 and display_name = 'Ife'),
              (select id from public.players where team_id = y5 and display_name = 'Fame'),
              timestamptz '2026-12-04 09:17:30+00', 'home');
      insert into public.match_events (fixture_id, client_event_id, type, period, team_id, player_id, other_player_id, occurred_at, side)
      values (f, '45839def-b082-4734-980a-d9874c7c1b50', 'substitution', 'second_half', y5,
              (select id from public.players where team_id = y5 and display_name = 'Wizz'),
              (select id from public.players where team_id = y5 and display_name = 'Omosh'),
              timestamptz '2026-12-04 09:17:45+00', 'home');
    end if;

    v_player := (select id from public.players
                 where team_id = case r.year when 'Y5' then y5 else y1 end and display_name = r.scorer);
    v_other  := (select id from public.players
                 where team_id = case r.year when 'Y5' then y5 else y1 end and display_name = r.assister);
    if (r.scorer is not null and v_player is null) or (r.assister is not null and v_other is null) then
      raise exception 'y5_y1: player not found: % / %', r.scorer, r.assister;
    end if;

    insert into public.match_events (fixture_id, client_event_id, type, period, team_id, player_id, other_player_id,
                                     is_penalty, is_own_goal, points, occurred_at, side)
    values (f, r.cid, 'goal', r.period::public.match_period,
            case r.year when 'Y5' then y5 else y1 end, v_player, v_other,
            r.pen, false, 1, r.at, case r.year when 'Y5' then 'home' else 'away' end);
  end loop;

  insert into public.match_events (fixture_id, client_event_id, type, period, occurred_at)
  values (f, 'ac507a3a-f594-4350-98da-82f6f8ca7374', 'full_time', 'second_half', timestamptz '2026-12-04 09:32:00+00');

  insert into public.match_events (fixture_id, client_event_id, type, period, team_id, player_id, occurred_at, side)
  values (f, '67f4569d-034c-4b03-a401-1948173525c9', 'man_of_the_match', 'second_half', y5,
          (select id from public.players where team_id = y5 and display_name = 'Manuel'),
          timestamptz '2026-12-04 09:33:00+00', 'home');
end;
$$;
