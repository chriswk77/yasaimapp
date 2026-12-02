-- THE DISTRICT AT EVERY FIND (02.12.2026: „Ortsteil fände ich sogar
-- interessant, wenn der mir mit angezeigt würde"). The municipality is the
-- administrative body — „Wiesbaden", „Taunusstein" —, often far larger than
-- the village one was in. The district is the Ortsteil inside it —
-- „Rambach", „Wehen" —, asked of Nominatim by its boundary
-- (includes/municipality.php, district_get).
--
--   NULL  not asked yet (the five-minute run fills new finds first, then
--         the stock; a moved find goes back to NULL)
--   ''    asked, and nothing finer than the municipality itself
--
-- SHOWN AFTER THE MUNICIPALITY and the first part of the DGfM Ortslage;
-- never part of a folder or a picture's name.
--
-- THE CODE CAN GO LIVE FIRST: column_exists() asks, and until then no find
-- carries one.

ALTER TABLE map_points
    ADD COLUMN district VARCHAR(120) NULL DEFAULT NULL
        COMMENT 'Ortsteil inside the municipality (Nominatim zoom 13); NULL = not asked, empty = none'
        AFTER municipality;
