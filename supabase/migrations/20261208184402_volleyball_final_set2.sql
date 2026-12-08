-- =============================================================================
-- Volleyball final (8 Dec): set 2 was 25–20, not 22–20
-- Owner: Tayo
--
-- The final, Y4 2–0 Y5, was recorded live on the console. Set 1 (25–23) is
-- right, but set 2 was ended at 22–20: Year 4's last three points weren't
-- tapped. From the officials: 25–23, 25–20, both to Year 4. This adds those
-- three points just before set 2's set_end, so the set reads 25–20. The
-- result (Y4 2–0) doesn't change.
-- Fixed client event ids: safe to run twice.
-- =============================================================================

do $$
declare
  f constant uuid := 'c44a5be2-e6fa-40f4-8478-f32764da7c66';  -- volleyball final, Y4 v Y5
  v_home uuid;
  v_end  timestamptz;
begin
  select home_team_id into v_home from public.fixtures where id = f;
  if v_home is null then
    raise notice 'volleyball final: fixture not found';
    return;
  end if;
  if exists (select 1 from public.match_events where client_event_id = '417e320b-2fe1-4ddd-8c7d-1e0bc2f8cd2b') then
    raise notice 'volleyball final: already fixed';
    return;
  end if;

  -- set 2's end: the second set_end
  select occurred_at into v_end from public.match_events
  where fixture_id = f and type = 'set_end' and voided_at is null
  order by occurred_at offset 1 limit 1;
  if v_end is null then
    raise notice 'volleyball final: set 2 has no end';
    return;
  end if;

  insert into public.match_events (fixture_id, client_event_id, type, team_id, side, points, occurred_at)
  values
    (f, '417e320b-2fe1-4ddd-8c7d-1e0bc2f8cd2b', 'point', v_home, 'home', 1, v_end - interval '300 milliseconds'),
    (f, '9d9fead2-11af-4fac-ad06-fc10b1a3377c', 'point', v_home, 'home', 1, v_end - interval '200 milliseconds'),
    (f, '331f82b5-6ac2-4058-a39a-c48ae3f9439a', 'point', v_home, 'home', 1, v_end - interval '100 milliseconds');
end;
$$;
