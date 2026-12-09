-- =============================================================================
-- Football (women) final, 8 Dec: Y3 0–0 Y5, Year 5 won 2–0 on penalties
-- Owner: Tayo
--
-- Nothing was recorded on the console, so the final still showed TBD v TBD.
-- Year 3 reached it by winning round 1 (Y3 1–0 Y4), Year 5 through the
-- semi-final. From the organisers: no goals in normal time; penalties
-- Year 5 X X G G, Year 3 X X X.
--
-- A rough timeline (kick-off 12:00 WAT, 25-minute halves), straight to
-- penalties: whether extra time was played wasn't sent, and it doesn't
-- change anything. Kicks alternate with Year 5 first, the only order that
-- fits four Year 5 kicks and three Year 3 ones. Kickers weren't named.
-- Medals: gold Year 5, silver Year 3 (there's no third-place match).
--
-- Safe to run twice: the final is left alone once it has events.
-- =============================================================================

do $$
declare
  v_ev uuid := (select id from public.events where slug = 'football-women');
  y3 uuid := (select id from public.teams where year = 3);
  y5 uuid := (select id from public.teams where year = 5);
  v_fx public.fixtures%rowtype;
  v_at timestamptz;
  k record;
begin
  if v_ev is null then
    raise notice 'football-women: no event here; nothing to do';
    return;
  end if;

  perform public.live_fill_knockout_slot(v_ev, 'final', y3, y5);
  select * into v_fx from public.fixtures where event_id = v_ev and stage = 'final' order by kickoff_at limit 1;
  if v_fx.id is null then
    raise notice 'football-women: no final fixture';
    return;
  end if;
  if exists (select 1 from public.match_events where fixture_id = v_fx.id and voided_at is null) then
    raise notice 'football-women final: already entered';
    return;
  end if;

  v_at := coalesce(v_fx.kickoff_at, timestamptz '2026-12-08 11:00:00+00');
  insert into public.match_events (fixture_id, client_event_id, type, period, occurred_at)
  values
    (v_fx.id, gen_random_uuid(), 'period_start', 'first_half',  v_at),
    (v_fx.id, gen_random_uuid(), 'period_end',   'first_half',  v_at + interval '25 minutes'),
    (v_fx.id, gen_random_uuid(), 'period_start', 'second_half', v_at + interval '30 minutes'),
    (v_fx.id, gen_random_uuid(), 'period_end',   'second_half', v_at + interval '55 minutes'),
    (v_fx.id, gen_random_uuid(), 'period_start', 'penalties',   v_at + interval '58 minutes');

  for k in
    select * from (values
      (1, 'Y5', false), (2, 'Y3', false), (3, 'Y5', false), (4, 'Y3', false),
      (5, 'Y5', true),  (6, 'Y3', false), (7, 'Y5', true)
    ) as v(n, year, scored)
  loop
    insert into public.match_events (fixture_id, client_event_id, type, period, team_id, side, scored, occurred_at)
    values (v_fx.id, gen_random_uuid(), 'shootout_kick', 'penalties',
            case k.year when 'Y5' then y5 else y3 end,
            case when (case k.year when 'Y5' then y5 else y3 end) = v_fx.home_team_id then 'home' else 'away' end,
            k.scored, v_at + interval '58 minutes' + make_interval(mins => k.n));
  end loop;

  insert into public.match_events (fixture_id, client_event_id, type, period, occurred_at)
  values (v_fx.id, gen_random_uuid(), 'full_time', 'penalties', v_at + interval '67 minutes');
end;
$$;
