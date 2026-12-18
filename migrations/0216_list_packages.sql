-- A SPECIES LIST IS A FIXED PACKAGE (decided 04. and 17.12.2026: „eine Art
-- in 2 Listen zu führen, ist problematisch, vor allem in 2 Artenlisten" —
-- and the species groups the name database already knows are the
-- packages). Until now a species list was any list with the tick
-- „Artenliste", and „Was enthält diese Liste?" said which groups its title
-- suggests from: two lists could both hold fungi, and one list several
-- groups. Now there is at most ONE species list per group and account —
-- „Pilze", „Flechten", „Vögel" … —, switched on and off in Einstellungen →
-- Arten, and an own list is never a species list.
--
-- THE KEY IS THE GROUP'S (species_groups_all() in includes/species.php:
-- fungi, lichens, plants and the animal groups of ANIMAL_GROUPS). NULL is
-- every other list. A species list WITHOUT a key stays what it was — the
-- tick of old, on installations that made their own — and keeps working;
-- it can only no longer be made (includes/list_packages.php).
--
-- UNIQUE PER ACCOUNT, and that is the point of a column instead of a rule
-- in the code: two devices switching the same package on in the same
-- second must not both get one. A deleted list gives its key back
-- (list_delete), so the row in the trash does not hold the place.

ALTER TABLE map_lists
    ADD COLUMN package VARCHAR(20) NULL
        COMMENT 'the species group this list is the fixed species list of, NULL for every other list'
        AFTER species_groups,
    ADD UNIQUE KEY uq_map_lists_package (user_id, package);

-- WHICH LIST BECOMES THE PACKAGE: a living species list that holds exactly
-- one group — and where an account has two of those for the same group,
-- the first in its sidebar (sort_order, then id). The others stay species
-- lists of the old kind. Measured on the live stock of 28.11.2026: every
-- account has exactly „Pilze", „Flechten" and „Pflanzen", each with its
-- one group, so there every species list becomes a package and none is
-- left over.
--
-- DISTINCT in the inner query is not decoration: without it MySQL merges
-- the derived table into the UPDATE and refuses to read the table it
-- writes (error 1093). The stored value is json_encode's — ["fungi"] —,
-- written by migration 0195 and list_species_groups_json() alike, so the
-- key stands between the third character and the last two.
UPDATE map_lists l
  JOIN (
        SELECT DISTINCT a.id
          FROM map_lists a
         WHERE a.is_species = 1 AND a.deleted_at IS NULL AND a.filter IS NULL
           AND a.species_groups IN ('["fungi"]', '["lichens"]', '["plants"]', '["insects"]',
                                    '["arachnids"]', '["molluscs"]', '["birds"]', '["mammals"]',
                                    '["reptiles"]', '["amphibians"]', '["fish"]', '["other_animals"]')
           AND NOT EXISTS (
                SELECT 1
                  FROM map_lists b
                 WHERE b.user_id = a.user_id AND b.is_species = 1 AND b.deleted_at IS NULL
                   AND b.filter IS NULL AND b.species_groups = a.species_groups
                   AND (b.sort_order < a.sort_order OR (b.sort_order = a.sort_order AND b.id < a.id))
               )
       ) first ON first.id = l.id
   SET l.package = SUBSTRING(l.species_groups, 3, CHAR_LENGTH(l.species_groups) - 4);

-- A PACKAGE IS CALLED LIKE ITS GROUP, and from now on its name is fixed
-- (list_update): the settings tick „Vögel", and the sidebar must show the
-- same word. Where the start lists kept their names — everywhere on the
-- live stock — nothing changes here; a renamed one gets its group's name
-- back. No folder follows: a species list's name stands in no cloud path.
UPDATE map_lists SET name = 'Pilze'        WHERE package = 'fungi'         AND name <> 'Pilze';
UPDATE map_lists SET name = 'Flechten'     WHERE package = 'lichens'       AND name <> 'Flechten';
UPDATE map_lists SET name = 'Pflanzen'     WHERE package = 'plants'        AND name <> 'Pflanzen';
UPDATE map_lists SET name = 'Insekten'     WHERE package = 'insects'       AND name <> 'Insekten';
UPDATE map_lists SET name = 'Spinnentiere' WHERE package = 'arachnids'     AND name <> 'Spinnentiere';
UPDATE map_lists SET name = 'Weichtiere'   WHERE package = 'molluscs'      AND name <> 'Weichtiere';
UPDATE map_lists SET name = 'Vögel'        WHERE package = 'birds'         AND name <> 'Vögel';
UPDATE map_lists SET name = 'Säugetiere'   WHERE package = 'mammals'       AND name <> 'Säugetiere';
UPDATE map_lists SET name = 'Reptilien'    WHERE package = 'reptiles'      AND name <> 'Reptilien';
UPDATE map_lists SET name = 'Amphibien'    WHERE package = 'amphibians'    AND name <> 'Amphibien';
UPDATE map_lists SET name = 'Fische'       WHERE package = 'fish'          AND name <> 'Fische';
UPDATE map_lists SET name = 'Übrige Tiere' WHERE package = 'other_animals' AND name <> 'Übrige Tiere';
