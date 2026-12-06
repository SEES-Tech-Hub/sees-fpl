-- =============================================================================
-- FPL price changes, 6 Dec (the teams' updated price lists)
-- Owner: Tayo
--
-- From the Years 2 to 5 price lists (Year 2: its "final prices" list, Yasin 9.5), and Year 1: "remove 0.5 from all their
-- prices except Adejare and the keeper" (David "Adejare" and Inioluwa stay).
-- Only prices that differ are listed below. A migration isn't stopped by the
-- matchday-1 price lock (that guards the app); this is the organisers'
-- decision.
--
-- Not changed:
--   * Positions. The lists put Alvin and Success (Year 4) and Fame (Year 5)
--     under forwards; the site has them as midfielders. Moving a player would
--     break the GK/DEF/MID/FWD quota of every squad that owns him, so that
--     needs its own decision.
--   * Rere and Ahmad (Year 3), Zeus and Jaystar (Year 4) aren't on the lists;
--     they're already marked as left.
--
-- Squads are costed at current prices (there's no purchase price), so a
-- squad holding risers can go over the budget. A transfer is only refused if
-- the squad after it is over budget, so such a manager can still sell.
-- Safe to run twice.
-- =============================================================================

update public.players p
set price_tenths = v.price
from (values
  -- Year 2
  (2, 'Khaleelah', 60), (2, 'Odolf', 55), (2, 'Esosa', 65), (2, 'Koreed', 45), (2, 'Samuel Achunine', 50),
  (2, 'Cosy-Henry', 45), (2, 'Boye', 60), (2, 'Malik', 60), (2, 'Yasin', 95), (2, 'Samuel Azubuike', 65),
  (2, 'Damisi', 45),
  -- Year 3
  (3, 'Ayodeji', 50), (3, 'Ayobami', 45), (3, 'Khalaf', 50), (3, 'Savid', 55), (3, 'Adewale', 65),
  (3, 'Anix', 90), (3, 'Salahu', 60), (3, 'Azure', 55), (3, 'Muiz', 65),
  -- Year 4
  (4, 'Olamilekan', 45), (4, 'Dabby', 60), (4, 'Benz', 55), (4, 'Davidson', 50), (4, 'Son of Grace', 40),
  (4, 'Sadon', 60), (4, 'Rixxenn', 45), (4, 'Malik', 45), (4, 'Marshall', 110), (4, 'Hammex', 45),
  (4, 'Atom', 55), (4, 'Sulaimon', 55), (4, 'Toheeb', 95), (4, 'Alvin', 115), (4, 'Hamad', 65),
  (4, 'Success', 100), (4, 'Kodi', 50), (4, 'Chima', 55),
  -- Year 5
  (5, 'Jeager', 60), (5, 'Korede', 70), (5, 'Qudus', 50), (5, 'Nonso', 50), (5, 'Valentino', 40),
  (5, 'Tobe', 55), (5, 'AJ', 40), (5, 'Praise', 65), (5, 'Anifowoshe', 75), (5, 'Drey', 55),
  (5, 'Alvin', 60), (5, 'Micheal', 105), (5, 'Kolade', 65), (5, 'Ife', 70),
  -- Year 1: everyone 0.5 less, except David (Adejare) and the keeper (Inioluwa Shinayomi)
  (1, 'Bayo', 35), (1, 'Xenon', 35), (1, 'Testimony', 45), (1, 'Aderoju', 40), (1, 'Adabonyan', 45),
  (1, 'Ezekiel', 45), (1, 'Victor', 40), (1, 'Jude', 35), (1, 'Destiny', 35), (1, 'Solomon', 35),
  (1, 'Michael', 35), (1, 'Abdullah', 50), (1, 'Sulaiman', 50), (1, 'Oluwadamilola', 50), (1, 'Wahab', 50),
  (1, 'Douglas', 45), (1, 'Khalid', 45), (1, 'John', 45), (1, 'Seun', 35), (1, 'Joshua', 45),
  (1, 'Waliylahi', 55), (1, 'Oluwatooni', 50)
) as v(year, name, price)
join public.teams t on t.year = v.year
where p.team_id = t.id and p.display_name = v.name
  and p.price_tenths is distinct from v.price;

-- How many squads are now over the budget (shown in the SQL Editor's output).
do $$
declare
  v_over integer;
begin
  select count(*) into v_over
  from (
    select s.manager_id
    from public.squads s join public.players p on p.id = s.player_id
    group by s.manager_id
    having sum(p.price_tenths) > (select budget_tenths from public.fantasy_rules where id = 1)
  ) x;
  raise notice 'price changes 6 Dec: % squads now over the budget', v_over;
end;
$$;
