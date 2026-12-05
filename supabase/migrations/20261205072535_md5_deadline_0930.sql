-- =============================================================================
-- Matchday 5 deadline: 09:30 WAT, 30 minutes before Y4 v Y5's new kickoff.
-- Owner: Tayo
--
-- Y4 v Y5 (football) moved to Sat 5 Dec, 10:00 WAT, but the matchday's
-- deadline stayed at 09:00, as moving a fixture doesn't recompute it. The rule
-- is 30 minutes before the matchday's first kickoff. Only moves a deadline
-- that hasn't passed. Safe to run twice.
-- =============================================================================

update public.matchdays
set deadline_at = timestamptz '2026-12-05 08:30:00+00'
where id = 'd0dac466-3bcd-4282-995a-54dfa40efde3'
  and status = 'upcoming'
  and deadline_at > now();
