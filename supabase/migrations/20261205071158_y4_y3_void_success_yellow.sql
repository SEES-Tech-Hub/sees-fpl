-- =============================================================================
-- Y4 v Y3 (4 Dec): Success's first-half yellow card shouldn't stand.
-- Owner: Tayo
--
-- Recorded on the console at 08:23 WAT (his only card). Voided, not deleted:
-- the event stays in the history with the reason, and fantasy points drop
-- the yellow. Safe to run twice.
-- =============================================================================

update public.match_events
set voided_at = now(), void_reason = 'Yellow card removed (organisers, 5 Dec)'
where client_event_id = '74f5638b-360f-477f-8362-ee7a69bb9c97'
  and type = 'card'
  and voided_at is null;
