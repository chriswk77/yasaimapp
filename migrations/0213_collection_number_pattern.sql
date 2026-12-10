-- THE AUFSAMMLUNG'S NUMBER GETS A PATTERN OF ITS OWN (10.12.2026:
-- „genau das gleiche System wie bei Fundnummern, nur für Aufsammlungen").
-- Beside the find number's four columns (0070, 0072) the same four for the
-- box number: the pattern, the next running number, the restart per day,
-- month or year, and the section the counter counts in. Without a pattern
-- the old shape „CW-A-2026-01" stays (collection_number_mint).
--
-- AND THE NUMBER'S COLUMN GROWS FROM 20 TO 80, the find number's width: a
-- pattern may be 60 characters, and its rendering is cut at 80
-- (find_number_draw). Twenty were enough only for the fixed shape.

ALTER TABLE map_users
    ADD COLUMN collection_number_pattern VARCHAR(60) NULL
        COMMENT 'shape of minted Aufsammlung numbers; NULL = CW-A-YYYY-NN',
    ADD COLUMN collection_counter INT UNSIGNED NOT NULL DEFAULT 1
        COMMENT 'next running number of the Aufsammlung series',
    ADD COLUMN collection_number_restart TINYINT(1) NOT NULL DEFAULT 0,
    ADD COLUMN collection_counter_period VARCHAR(10) NULL;

ALTER TABLE map_points
    MODIFY COLUMN collection_number VARCHAR(80) NULL DEFAULT NULL
        COMMENT 'the Aufsammlung''s own number for the box — its user''s pattern or CW-A-YYYY-NN';
