-- =============================================================================
-- Call of Duty Mobile and Mortal Kombat (men): official placings, and
-- athletes' names on placings
-- Owner: Tayo
--
-- From the organisers (the round-by-round results weren't sent):
--   Call of Duty Mobile   gold Year 3, silver Year 2, bronze Year 1
--   Mortal Kombat (men)   gold Fiyin (Y3), silver Demola (Y4), bronze Rahman (Y5)
--   Mortal Kombat (women) already in (gold Y5, silver Y4, bronze Y3); this adds
--                         the names: Chi Ife (Y5), Mobolade (Y4), Temi (Y3)
--
-- event_placings gets an athlete_name, and event_medals (copied from
-- 20261128191927_mortal_kombat_women_placings.sql) shows it, so the
-- championship breakdown says who won each Mortal Kombat medal. The unplayed
-- fixtures of both new events are cancelled (only those with no events), as
-- for the other events with placings. Safe to run twice.
-- =============================================================================

alter table public.event_placings add column if not exists athlete_name text;
comment on column public.event_placings.athlete_name is 'Who won it, for an individual event (shown with the medal).';

insert into public.event_placings (event_id, team_id, position, athlete_name, note)
select e.id, t.id, v.position, v.athlete, 'Organisers'' announced medals'
from (values
  ('mobile-games-codm',   3, 1, null),
  ('mobile-games-codm',   2, 2, null),
  ('mobile-games-codm',   1, 3, null),
  ('mortal-kombat-men',   3, 1, 'Fiyin'),
  ('mortal-kombat-men',   4, 2, 'Demola'),
  ('mortal-kombat-men',   5, 3, 'Rahman'),
  ('mortal-kombat-women', 5, 1, 'Chi Ife'),
  ('mortal-kombat-women', 4, 2, 'Mobolade'),
  ('mortal-kombat-women', 3, 3, 'Temi')
) as v(slug, year, position, athlete)
join public.events e on e.slug = v.slug
join public.teams t on t.year = v.year
on conflict (event_id, team_id) do update set position = excluded.position, athlete_name = excluded.athlete_name;

update public.fixtures f
set status = 'cancelled'
from public.events e
where e.id = f.event_id and e.slug in ('mobile-games-codm', 'mortal-kombat-men')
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
       pl.position::integer, pl.team_id, pl.athlete_name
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
