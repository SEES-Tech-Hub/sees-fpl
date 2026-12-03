-- =============================================================================
-- Ludo and Monopoly: the organisers' final placings
-- Owner: Tayo
--
-- From the organisers (3 Dec):
--   Ludo      gold Year 3, silver Year 4, bronze Year 2
--   Monopoly  gold Year 5, silver Year 4, bronze Year 3
-- (Their Scrabble placings, gold Y5, silver Y3, bronze Y2, are already in
-- from 20261202164604.)
--
-- Monopoly was played but was never set up in the app, so it's added as a
-- board game. Both take their medals from event_placings, as Connect Four,
-- Draughts and Scrabble do. Safe to run twice.
-- =============================================================================

insert into public.events (sport_id, slug, name)
select s.id, 'board-games-monopoly', 'Monopoly'
from public.sports s
where s.slug = 'board-games'
  and not exists (select 1 from public.events e where e.slug = 'board-games-monopoly');

insert into public.event_placings (event_id, team_id, position, note)
select e.id, t.id, v.position, 'Organisers'' final placings (3 Dec)'
from (values
  ('board-games-ludo', 3, 1), ('board-games-ludo', 4, 2), ('board-games-ludo', 2, 3),
  ('board-games-monopoly', 5, 1), ('board-games-monopoly', 4, 2), ('board-games-monopoly', 3, 3)
) as v(slug, year, position)
join public.events e on e.slug = v.slug
join public.teams t on t.year = v.year
on conflict (event_id, team_id) do update set position = excluded.position, note = excluded.note;
