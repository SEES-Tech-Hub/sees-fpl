-- =============================================================================
-- Football 4 Dec: Y4 3–1 Y3, the rest of the second half
-- Owner: Tayo
--
-- The console recorded up to 08:36 WAT (Y4 1–1 Y3, second half), then the
-- site went down (Vercel paused it) and the clock kept running to 240+
-- minutes. From the officials' WhatsApp log (message times, WAT):
--   08:46  Y3 sub: Elijah on, Adewale off
--   08:49  Y4 goal: Alvin
--   08:53  Y4 goal: Success, assist Dabby
--   08:54  Y4 sub: Chima on, Success off
--   08:56  Y4 yellow: Sarafa (the log says "Sharafa")
--   08:59  Y4 sub: Atom on, Alvin off
--   08:59  Y3 sub: "Schmiel" on, Savid off  -- NOT entered: no Schmiel in
--          Year 3's squad. Add it once we know who that is.
--   09:00  Full time, 3–1
-- Starting XIs (none were set on the console), from the team sheets:
--   Y4: Toheeb, Hamad, Success, Alvin (C), Kaba, Sadon, Dabby, Benz, Sarafa,
--       Davidson, Olamilekan (GK)
--   Y3: Muiz, Joker, Anix, Salahu, Adewale, Ojay, Ayodeji (C), Khalaf,
--       Ayobami, Sam, Charles (GK)
-- Substitutes get their minutes from the substitution events.
--
-- Fixed client event ids: safe to run twice. Any full time an official
-- entered later is voided, as the match ended at 09:00.
-- =============================================================================

do $$
declare
  f  constant uuid := '8736cf48-5b5a-4656-a028-da912613ca89';  -- Y4 v Y3
  y4 uuid;
  y3 uuid;
  r  record;
  v_player uuid;
  v_other  uuid;
begin
  select home_team_id, away_team_id into y4, y3 from public.fixtures where id = f;
  if y4 is null then
    raise notice 'y4_y3: fixture not found';
    return;
  end if;
  insert into public.lineups (fixture_id, team_id, player_id, role)
  select f, p.team_id, p.id, 'starter'::public.lineup_role
  from public.players p
  where (p.team_id = y4 and p.display_name in ('Toheeb', 'Hamad', 'Success', 'Alvin', 'Kaba', 'Sadon', 'Dabby',
                                               'Benz', 'Sarafa', 'Davidson', 'Olamilekan'))
     or (p.team_id = y3 and p.display_name in ('Muiz', 'Joker', 'Anix', 'Salahu', 'Adewale', 'Ojay', 'Ayodeji',
                                               'Khalaf', 'Ayobami', 'Sam', 'Charles'))
  on conflict (fixture_id, player_id) do nothing;

  if exists (select 1 from public.match_events where client_event_id = 'ca09eda5-4143-4f36-966e-68acc1a4d544') then
    raise notice 'y4_y3: already entered';
    return;
  end if;

  update public.match_events set voided_at = now(), void_reason = 'Full time was 09:00 WAT (officials'' log)'
  where fixture_id = f and type = 'full_time' and voided_at is null;

  for r in
    select * from (values
      ('ac1b551d-d38a-4117-ae0a-a0950a28011a'::uuid, 'substitution', 'Y3', 'Adewale', 'Elijah', null,     timestamptz '2026-12-04 07:46:00+00'),
      ('d96130af-e34d-4e4e-a0c7-63cd40658b94'::uuid, 'goal',         'Y4', 'Alvin',   null,     null,     timestamptz '2026-12-04 07:49:00+00'),
      ('e6a4f904-1151-4f31-a27b-3eca6743466b'::uuid, 'goal',         'Y4', 'Success', 'Dabby',  null,     timestamptz '2026-12-04 07:53:00+00'),
      ('2f8778af-a3bf-4cbd-bef7-827ea039bdaf'::uuid, 'substitution', 'Y4', 'Success', 'Chima',  null,     timestamptz '2026-12-04 07:54:00+00'),
      ('6701596a-d1e8-47e1-ab57-3e17c9c1add0'::uuid, 'card',         'Y4', 'Sarafa',  null,     'yellow', timestamptz '2026-12-04 07:56:00+00'),
      ('daa4b851-538c-4d4e-8af4-754efe3c0026'::uuid, 'substitution', 'Y4', 'Alvin',   'Atom',   null,     timestamptz '2026-12-04 07:59:00+00')
    ) as v(cid, kind, year, player, other, colour, at)
  loop
    v_player := (select id from public.players
                 where team_id = case r.year when 'Y4' then y4 else y3 end and display_name = r.player);
    v_other  := (select id from public.players
                 where team_id = case r.year when 'Y4' then y4 else y3 end and display_name = r.other);
    if v_player is null or (r.other is not null and v_other is null) then
      raise exception 'y4_y3: player not found: % / %', r.player, r.other;
    end if;

    insert into public.match_events (fixture_id, client_event_id, type, period, team_id, player_id, other_player_id,
                                     card, is_penalty, is_own_goal, points, occurred_at, side)
    values (f, r.cid, r.kind::public.match_event_type, 'second_half',
            case r.year when 'Y4' then y4 else y3 end, v_player, v_other,
            r.colour::public.card_colour, false, false,
            case when r.kind = 'goal' then 1 end, r.at,
            case r.year when 'Y4' then 'home' else 'away' end);
  end loop;

  insert into public.match_events (fixture_id, client_event_id, type, period, occurred_at)
  values (f, 'ca09eda5-4143-4f36-966e-68acc1a4d544', 'full_time', 'second_half', timestamptz '2026-12-04 08:00:00+00');
end;
$$;
