-- A GATHERING LIST: AN AUTO LIST THAT COLLECTS THE FINDS OF SEVERAL PEOPLE
-- (decided 17.12.2026, step 6 of the list rebuild: „das gemeinsame
-- Weiterarbeiten von gefilterten Listen"). An auto list is a saved filter
-- — „Pilze inside this outline" — and until now it held only its owner's
-- points. Shared as a gathering list it also takes the finds of the
-- friends who were invited and have AGREED: whatever of theirs passes the
-- same filter, out of their own species list of the same group. Nobody
-- lays a point in by hand, and every find stays in its finder's species
-- list; the auto list only gathers. It is the way to map a forest
-- together — the joint lists of 0110 stay the small working lists they
-- are (CLAUDE.md).
--
-- THREE COLUMNS, and each says one thing:
--
-- gathers      on the share row, beside `joint` — the list of this share
--              takes its recipients' finds too. It is also the LOCK: once
--              it stands, nobody is added to the share any more („other
--              area or other people = a new list"). The filter itself
--              never could be changed after an auto list was made.
--
-- agreed_at    on the recipient row — when this friend said yes. NULL is
--              „invited": he sees nothing of the list and gives nothing
--              into it. Outside a gathering list the column stays NULL and
--              is never read.
--
-- own_rights   on the recipient row — what the OTHERS may do to HIS finds
--              in the list, the same keys as `rights` (which keeps saying
--              what he may do to the owner's finds). Each side decides
--              about its own finds: „jede Seite setzt die Rechte an ihren
--              eigenen Funden".
--
-- NOTHING IS FILLED. No share gathers until its owner sends an invitation,
-- and the code reads every column behind gather_ready()
-- (includes/gather.php), so it runs before this migration as it did.

ALTER TABLE map_container_lists
    ADD COLUMN gathers TINYINT(1) NOT NULL DEFAULT 0
        COMMENT 'the list of this share is an auto list that also gathers the finds of the recipients who agreed'
        AFTER joint;

ALTER TABLE map_container_members
    ADD COLUMN agreed_at DATETIME NULL DEFAULT NULL
        COMMENT 'gathering list: when this friend agreed to take part; NULL = invited, not yet agreed',
    ADD COLUMN own_rights TEXT NULL DEFAULT NULL
        COMMENT 'gathering list: what the others may do to this friend''s finds in the list, JSON like rights';
