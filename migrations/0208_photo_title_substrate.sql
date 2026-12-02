-- The picture name „Standort" is called „Substrat" (02.12.2026).
--
-- Asked what told „Habitat" from „Standort", nothing written down did: in
-- mushroom German the two words mean the same. What was meant is the wide
-- picture of the surroundings against the near one of the find on what it
-- grows on, and „Substrat" says the second without being taken for the
-- first („benenne Standort in Substrat um"; includes/photos.php,
-- PHOTO_TITLES_MACRO; saved lists carry the old word over on reading,
-- PHOTO_TITLES_RENAMED).
--
-- WHAT THIS DOES, as 0197 did: every picture that carries the old word
-- gets the new one — voucher photos and cloud recordings alike — and its
-- find is put on the names worker's list (map_cloud_names_due), so the
-- five-minute bundle renames the files in the cloud. Nothing else
-- changes. Before it runs, such pictures simply keep the old word.
INSERT INTO map_cloud_names_due (point_id, due_at)
    SELECT DISTINCT point_id, NOW(6) FROM map_photos
     WHERE title = 'Standort' AND point_id IS NOT NULL
    ON DUPLICATE KEY UPDATE due_at = NOW(6);
INSERT INTO map_cloud_names_due (point_id, due_at)
    SELECT DISTINCT point_id, NOW(6) FROM map_cloud_files
     WHERE title = 'Standort' AND point_id IS NOT NULL
    ON DUPLICATE KEY UPDATE due_at = NOW(6);
UPDATE map_photos SET title = 'Substrat' WHERE title = 'Standort';
UPDATE map_cloud_files SET title = 'Substrat' WHERE title = 'Standort';
