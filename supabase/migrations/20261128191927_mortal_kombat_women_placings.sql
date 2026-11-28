-- =============================================================================
-- Mortal Kombat (women): official final placings
-- Owner: Tayo
--
-- The organisers announced the medals without the round-by-round results:
-- gold Year 5, silver Year 4, bronze Year 3. They go into event_placings
-- (20261128181053_league_medals.sql), which decides the event's medals.
-- Its unplayed knockout fixtures are cancelled, so they don't show as
-- upcoming (only those with no events).
--
-- event_medals now also skips the final/3rd-place results of an event with
-- placings, so medals can't be counted twice if a result is entered later.
-- Copied from 20261128181053_league_medals.sql with that one condition.
-- Safe to run twice.
-- =============================================================================

insert into public.event_placings (event_id, team_id, position, note)
select e.id, t.id, v.position, 'Organisers'' announced medals, 28 Nov'
from public.events e
cross join (values (5, 1), (4, 2), (3, 3)) as v(year, position)
join public.teams t on t.year = v.year
where e.slug = 'mortal-kombat-women'
on conflict (event_id, team_id) do update set position = excluded.position, note = excluded.note;

update public.fixtures f
set status = 'cancelled'
from public.events e
where e.id = f.event_id and e.slug = 'mortal-kombat-women'
  and f.status in ('scheduled', 'postponed')
  and not exists (select 1 from public.match_events m where m.fixture_id = f.id and m.voided_at is null);

create or replace view public.event_medals
with (security_invoker = true)
as
with team_results as (
  select f.event_id, f.id as fixture_id, f.stage, f.winner_team_id,
         case when f.winner_team_id = f.home_team_id then f.away_team_id else f.home_team_id end as loser_team_id
  from public.fixtures f
  join public.events ev on ev.id = f.event_id
  join public.sports s on s.id = ev.sport_id
  where s.result_format <> 'ranked'
    and f.stage in ('final', 'third_place')
    and f.status in ('full_time', 'walkover')
    and f.winner_team_id is not null
    -- Official placings, where an event has them, decide its medals instead.
    and not exists (select 1 from public.event_placings pl where pl.event_id = f.event_id)
)
select event_id, fixture_id, 'gold'::text as medal, 1 as place, winner_team_id as team_id, null::text as athlete_name
from team_results where stage = 'final'
union all
select event_id, fixture_id, 'silver', 2, loser_team_id, null::text
from team_results where stage = 'final'
union all
select event_id, fixture_id, 'bronze', 3, winner_team_id, null::text
from team_results where stage = 'third_place'
union all
select f.event_id, f.id, case r.position when 1 then 'gold' when 2 then 'silver' else 'bronze' end,
       r.position::integer, r.team_id, coalesce(p.display_name, r.athlete_name)
from public.race_entries r
left join public.players p on p.id = r.player_id
join public.fixtures f on f.id = r.fixture_id
join public.events ev on ev.id = f.event_id
join public.sports s on s.id = ev.sport_id
where s.result_format = 'ranked' and f.stage = 'final' and f.status = 'full_time'
  and r.outcome = 'finished' and r.position between 1 and 3
union all
-- Official placings (event_placings) decide the medals of their event.
select pl.event_id,
       (select f2.id from public.fixtures f2 where f2.event_id = pl.event_id
        order by f2.kickoff_at desc nulls last, f2.id desc limit 1),
       case pl.position when 1 then 'gold' when 2 then 'silver' else 'bronze' end,
       pl.position::integer, pl.team_id, null::text
from public.event_placings pl
where pl.position between 1 and 3
union all
-- League-only events (a round robin with no final, like chess): once every
-- league match is over, the top three of the table get the medals. Events
-- with a knockout stage keep getting theirs from the final and 3rd place.
select st.event_id,
       (select f2.id from public.fixtures f2
        where f2.event_id = st.event_id and f2.stage in ('league', 'group')
        order by f2.kickoff_at desc nulls last, f2.id desc limit 1),
       case st.position when 1 then 'gold' when 2 then 'silver' else 'bronze' end,
       st.position, st.team_id, null::text
from public.event_standings st
where st.position between 1 and 3
  and exists (
    select 1 from public.fixtures f where f.event_id = st.event_id and f.stage in ('league', 'group'))
  and not exists (select 1 from public.event_placings pl where pl.event_id = st.event_id)
  and not exists (
    select 1 from public.fixtures f where f.event_id = st.event_id and f.stage not in ('league', 'group'))
  and not exists (
    select 1 from public.fixtures f where f.event_id = st.event_id and f.stage in ('league', 'group')
      and f.status in ('scheduled', 'live', 'half_time', 'postponed'));

comment on view public.event_medals is
  'Gold, silver and bronze per event: official placings if any, else final and third-place results, places 1-3 in a race final, or the top three of a finished league with no knockouts.';

revoke insert, update, delete, truncate on public.event_medals from anon, authenticated;
grant select on public.event_medals to anon, authenticated;
