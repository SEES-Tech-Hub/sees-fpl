-- =============================================================================
-- Football 2 Dec: Y2 2–3 Y4 corrections, and Y3 5–0 Y1 entered
-- Owner: Tayo
--
-- Y2 v Y4 (Year 4 won 3–2), from the officials' sheet:
--   Yasin (Y2), no assist; Esosa (Y2), assist Samuel Achunine (not Azubuike);
--   Dabby (Y4), assist Success (not Israel); Alvin (Y4), assist Dabby (not
--   Toheeb); Success (Y4), assist Benz: the winner.
--   Success's goal and full time were entered about an hour after the match
--   (10:21 WAT), which also gave every player ~85 minutes. The goal goes to
--   the last minute of the second half and full time to 25 minutes after the
--   second half started. Wrong events are voided and replaced.
--
-- Y3 v Y1 (Year 3 won 5–0): nothing was recorded. From the sheet:
--   1st half: Joker (assist Azure).
--   2nd half: Savid (Sam), Anix (Salahu), Joel (Sam), Daniel (Joel).
--   Man of the match: Salahu.
--   No times were given: kickoff is set an hour after the scheduled time (as
--   the earlier match ran an hour late), 25-minute halves, goals spread out in
--   the order given. Replace with real times if they come.
--   No team sheets either: the eight Year 3 scorers and assisters are entered
--   as starters so they get their appearances; the rest of both line-ups is
--   still to come.
--
-- Fixed client event ids and existence checks: safe to run twice.
-- =============================================================================

do $$
declare
  f1 constant uuid := 'fcbc3ca6-8e37-4dc4-858c-0deea246fed3';  -- Y2 v Y4
  f2 constant uuid := 'eb1c9296-ec74-4cfc-b07b-44c6d217888a';  -- Y3 v Y1
  -- The years' teams, from the fixtures (Y2 home and Y4 away; Y3 home).
  y2 uuid := (select home_team_id from public.fixtures where id = 'fcbc3ca6-8e37-4dc4-858c-0deea246fed3');
  y4 uuid := (select away_team_id from public.fixtures where id = 'fcbc3ca6-8e37-4dc4-858c-0deea246fed3');
  y3 uuid := (select home_team_id from public.fixtures where id = 'eb1c9296-ec74-4cfc-b07b-44c6d217888a');
  v_second timestamptz;
  v_old public.match_events%rowtype;
  r record;
  k2 constant timestamptz := timestamptz '2026-12-02 08:30:00+00';  -- Y3 v Y1 kickoff (09:30 WAT)
begin
  -- --------------------------------------------------------------- Y2 v Y4
  if exists (select 1 from public.fixtures where id = f1) then
    select occurred_at into v_second from public.match_events
      where fixture_id = f1 and type = 'period_start' and period = 'second_half' and voided_at is null
      order by occurred_at limit 1;

    -- Goals with the wrong (or no) assist: void and record again with the right one.
    for r in
      select * from (values
        (y2, 'Esosa',   'Samuel Achunine', 'a27343d8-7067-4a85-8e66-d7815105691f'::uuid, null::interval),
        (y4, 'Dabby',   'Success',         'd2f03388-08cf-418b-bf35-8416565ada8d'::uuid, null::interval),
        (y4, 'Alvin',   'Dabby',           'd46ae3b5-adf7-4ce6-93a6-3545d367960a'::uuid, null::interval),
        (y4, 'Success', 'Benz',            'dfd12ae3-e259-48f2-abdf-5bda428767cd'::uuid, interval '24 minutes')
      ) as g(team, scorer, assister, cid, at_second_half)
    loop
      if exists (select 1 from public.match_events where client_event_id = r.cid) then
        continue;
      end if;
      select e.* into v_old from public.match_events e
      where e.fixture_id = f1 and e.type = 'goal' and e.voided_at is null and e.team_id = r.team
        and e.player_id = (select id from public.players where team_id = r.team and display_name = r.scorer)
      order by e.occurred_at limit 1;
      if not found then
        raise notice 'y2_y4: no goal by % to correct', r.scorer;
        continue;
      end if;
      update public.match_events set voided_at = now(),
        void_reason = format('Assist was %s (officials'' sheet)', r.assister)
      where id = v_old.id;
      insert into public.match_events (fixture_id, client_event_id, type, period, team_id, player_id, other_player_id,
                                       is_penalty, is_own_goal, points, occurred_at, side)
      values (f1, r.cid, 'goal', v_old.period, v_old.team_id, v_old.player_id,
              (select id from public.players where team_id = r.team and display_name = r.assister),
              v_old.is_penalty, false, v_old.points,
              case when r.at_second_half is not null and v_second is not null then v_second + r.at_second_half
                   else v_old.occurred_at end,
              v_old.side);
    end loop;

    -- Full time: when the second half ended, not when it was entered.
    if v_second is not null and not exists (
      select 1 from public.match_events where client_event_id = '50f40698-8804-41f4-85e7-227f300ad7bb') then
      update public.match_events set voided_at = now(), void_reason = 'Entered after the match; ended at 25 minutes'
      where fixture_id = f1 and type = 'full_time' and voided_at is null;
      insert into public.match_events (fixture_id, client_event_id, type, period, occurred_at)
      values (f1, '50f40698-8804-41f4-85e7-227f300ad7bb', 'full_time', 'second_half', v_second + interval '25 minutes 5 seconds');
    end if;
  end if;

  -- --------------------------------------------------------------- Y3 v Y1
  if exists (select 1 from public.fixtures where id = f2)
     and not exists (select 1 from public.match_events where fixture_id = f2 and voided_at is null) then

    insert into public.lineups (fixture_id, team_id, player_id, role)
    select f2, y3, p.id, 'starter'::public.lineup_role
    from public.players p
    where p.team_id = y3 and p.display_name in ('Joker', 'Azure', 'Savid', 'Sam', 'Anix', 'Salahu', 'Joel', 'Daniel')
    on conflict (fixture_id, player_id) do nothing;

    insert into public.match_events (fixture_id, client_event_id, type, period, occurred_at)
    values (f2, 'c1d58d82-c644-41bd-a833-ee267da2b9aa', 'period_start', 'first_half', k2);

    insert into public.match_events (fixture_id, client_event_id, type, period, team_id, player_id, other_player_id,
                                     is_penalty, is_own_goal, points, occurred_at, side)
    values (f2, '0d9af014-01c1-4406-bba5-d4cf3ecf9a40', 'goal', 'first_half', y3,
            (select id from public.players where team_id = y3 and display_name = 'Joker'),
            (select id from public.players where team_id = y3 and display_name = 'Azure'),
            false, false, 1, k2 + interval '15 minutes', 'home');

    insert into public.match_events (fixture_id, client_event_id, type, period, occurred_at)
    values (f2, '82b2059c-b151-4f89-bcb6-b38335b98c11', 'period_end', 'first_half', k2 + interval '25 minutes'),
           (f2, 'a0f75f3c-8ea2-4b5a-9c46-9ee67e7304a6', 'period_start', 'second_half', k2 + interval '30 minutes');

    insert into public.match_events (fixture_id, client_event_id, type, period, team_id, player_id, other_player_id,
                                     is_penalty, is_own_goal, points, occurred_at, side)
    select f2, g.cid, 'goal', 'second_half', y3,
           (select id from public.players where team_id = y3 and display_name = g.scorer),
           (select id from public.players where team_id = y3 and display_name = g.assister),
           false, false, 1, k2 + g.at, 'home'
    from (values
      ('19a6cbed-eb6c-409c-ae4a-6f2b5e8b3e72'::uuid, 'Savid',  'Sam',    interval '35 minutes'),
      ('4260b149-4e18-49f5-9a03-0eddcfe8bca0'::uuid, 'Anix',   'Salahu', interval '40 minutes'),
      ('55526100-bff2-4670-9ab7-1ebe1f1011ed'::uuid, 'Joel',   'Sam',    interval '45 minutes'),
      ('bc4a0d00-3ae9-42e2-a9e7-f72768cd1cb8'::uuid, 'Daniel', 'Joel',   interval '50 minutes')
    ) as g(cid, scorer, assister, at);

    insert into public.match_events (fixture_id, client_event_id, type, period, occurred_at)
    values (f2, '9c225c71-80be-435c-be92-6a4cfa8b4615', 'full_time', 'second_half', k2 + interval '55 minutes 5 seconds');

    insert into public.match_events (fixture_id, client_event_id, type, period, team_id, player_id, occurred_at, side)
    values (f2, 'e81ca076-729a-424e-9c60-0850430dd23e', 'man_of_the_match', 'second_half', y3,
            (select id from public.players where team_id = y3 and display_name = 'Salahu'),
            k2 + interval '56 minutes', 'home');
  end if;
end;
$$;
