-- =============================================================================
-- Championship points: the officials' scoring
-- Owner: Tayo
--
-- The officials decide the championship on points, not golds first:
--   gold 5, silver 3, bronze 1;
--   a team sport's medals count three times (gold 15, silver 9, bronze 3).
--   Team sports: football, basketball, volleyball, handball.
-- Points level: more golds, then silvers, then bronzes.
--
-- sports.championship_multiplier holds the ×3 (1 for every other sport), and
-- medal_table (copied from 20261123065000_live_phase3_formats.sql) now adds up
-- each medal's points times its sport's multiplier. Safe to run twice.
-- =============================================================================

alter table public.sports
  add column if not exists championship_multiplier smallint not null default 1;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'sports_championship_multiplier_check') then
    alter table public.sports
      add constraint sports_championship_multiplier_check check (championship_multiplier between 1 and 10);
  end if;
end;
$$;

comment on column public.sports.championship_multiplier is
  'How many times this sport''s medals count towards the championship points (team sports count 3 times).';

update public.sports set championship_multiplier = 3
where slug in ('football', 'basketball', 'volleyball', 'handball') and championship_multiplier <> 3;

update public.championship_settings
set rank_by = 'points', gold_points = 5, silver_points = 3, bronze_points = 1, updated_at = now()
where id;

create or replace view public.medal_table
with (security_invoker = true)
as
with weighted as (
  select m.team_id, m.medal, coalesce(sp.championship_multiplier, 1) as multiplier
  from public.event_medals m
  left join public.events e on e.id = m.event_id
  left join public.sports sp on sp.id = e.sport_id
),
counts as (
  select t.id as team_id,
         count(w.medal) filter (where w.medal = 'gold')::integer   as gold,
         count(w.medal) filter (where w.medal = 'silver')::integer as silver,
         count(w.medal) filter (where w.medal = 'bronze')::integer as bronze,
         coalesce(sum(w.multiplier) filter (where w.medal = 'gold'), 0)::integer   as gold_weight,
         coalesce(sum(w.multiplier) filter (where w.medal = 'silver'), 0)::integer as silver_weight,
         coalesce(sum(w.multiplier) filter (where w.medal = 'bronze'), 0)::integer as bronze_weight
  from public.teams t
  left join weighted w on w.team_id = t.id
  group by t.id
),
scored as (
  select c.team_id, c.gold, c.silver, c.bronze, c.gold + c.silver + c.bronze as total,
         (c.gold_weight * s.gold_points + c.silver_weight * s.silver_points + c.bronze_weight * s.bronze_points)::integer as points,
         s.rank_by
  from counts c cross join public.championship_settings s
)
select
  rank() over (
    order by case when sc.rank_by = 'points' then sc.points else 0 end desc,
             sc.gold desc, sc.silver desc, sc.bronze desc
  )::integer as position,
  sc.team_id,
  t.name       as team_name,
  t.short_name as team_short_name,
  t.year       as team_year,
  sc.gold,
  sc.silver,
  sc.bronze,
  sc.total,
  sc.points,
  sc.rank_by
from scored sc
join public.teams t on t.id = sc.team_id;

comment on view public.medal_table is
  'Overall championship: medals and points per year (each medal''s points times its sport''s championship_multiplier), ranked by the admin''s championship setting.';

revoke insert, update, delete, truncate on public.medal_table from anon, authenticated;
grant select on public.medal_table to anon, authenticated;
