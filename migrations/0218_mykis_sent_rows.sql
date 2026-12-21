-- WHAT THE COORDINATOR HOLDS OF A FIND — the first step towards the
-- correction list (decided 21.12.2026: „Wir sollten den Koordinatoren
-- Korrekturen auch mitsenden, vielleicht in einer eigenen Korrekturliste,
-- und diese eben zu den halbjährlichen Terminen gesammelt … Bei Sachen,
-- die wir schon gesendet haben und die korrigiert wurden, sagen wir das
-- explizit dem Landeskoordinator").
--
-- Until now a delivery was a find's id and a date. That was enough for
-- „a find goes out once"; it is not enough to TELL a correction. The
-- coordinator's record carries no number of ours — he finds it by finder,
-- day, map sheet and the OLD name, so the server has to know what it
-- sent. Nothing kept that: not the bookkeeping, not the mail (it leaves
-- through mail() and is gone).
--
-- sent_row      the sheet row as it went — the filled columns by their
--               names, as JSON (mykis_sent_pack). When a correction has
--               been told, it holds the corrected row: always what the
--               coordinator has now.
--
-- sent_step     the step of precision the row went at (q4 … exact). A
--               later comparison is made AT THIS STEP: a finder who
--               chooses a finer step tomorrow has corrected nothing, and
--               without the step every one of his finds would come out
--               changed. '' where no row could be taken. NULL means
--               „not looked at yet" — the index is for exactly that
--               question, asked once an hour.
--
-- sent_assumed  1: the row was taken AFTERWARDS, from the find as it was
--               on the day of the taking — the deliveries of December
--               2026, which went before this migration
--               (mykis_sent_backfill). It is our best knowledge of what
--               the coordinator holds, not a record of it.
--
-- sent_changed  for an assumed row: the fields a field time says were
--               changed between the delivery and the taking (title,
--               found_at, position, extra.…). For those the row already
--               carries the new value, and the old one is lost — the
--               correction list can only say THAT it changed. Empty for a
--               row that is what went.
--
-- Not a table of its own: one row per find is what the bookkeeping
-- already is (the primary key), and a second table could only contradict
-- the first.

ALTER TABLE map_mykis_deliveries
    ADD COLUMN sent_row     TEXT         NULL COMMENT 'the sheet row the coordinator holds, JSON column => value',
    ADD COLUMN sent_step    VARCHAR(8)   NULL COMMENT 'the precision step it went at; NULL: not looked at yet',
    ADD COLUMN sent_assumed TINYINT(1)   NOT NULL DEFAULT 0 COMMENT '1: taken afterwards, a delivery from before 0218',
    ADD COLUMN sent_changed VARCHAR(255) NULL COMMENT 'assumed rows: fields changed between delivery and taking',
    ADD KEY idx_mykis_deliveries_sent_step (sent_step);
