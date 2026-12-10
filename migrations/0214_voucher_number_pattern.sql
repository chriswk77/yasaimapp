-- THE VOUCHER NUMBER GETS A SERIES OF ITS OWN, AND THE AUFSAMMLUNG A CHOICE
-- (10.12.2026). Whoever keeps a running exsiccatum number apart from the
-- find numbers sets its pattern beside the others in the tab Fundnummer
-- („so dass man quasi auch eine fortlaufende Exsikkat-Nummer pflegen kann,
-- ohne sie immer manuell nachzuschlagen"); without one the tick „Beleg
-- aufbewahrt" goes on taking the find number. The same four columns as the
-- find number's (0070, 0072) and the Aufsammlung's (0213). The number
-- itself stays the find field „Beleg-Nr." in extra — no column on the point.
--
-- AND WHERE AN AUFSAMMLUNG TAKES ITS NUMBER FROM: 'own' — its own series
-- (0213, or „CW-A-2026-01" without a pattern) — or 'find' — the next number
-- of the find series, as the maintainer offered the choice the same day.

ALTER TABLE map_users
    ADD COLUMN voucher_number_pattern VARCHAR(60) NULL
        COMMENT 'shape of minted voucher numbers; NULL = the find number',
    ADD COLUMN voucher_counter INT UNSIGNED NOT NULL DEFAULT 1
        COMMENT 'next running number of the voucher series',
    ADD COLUMN voucher_number_restart TINYINT(1) NOT NULL DEFAULT 0,
    ADD COLUMN voucher_counter_period VARCHAR(10) NULL,
    ADD COLUMN collection_number_source ENUM('own', 'find') NOT NULL DEFAULT 'own'
        COMMENT 'an Aufsammlung''s number: its own series, or the find series';
