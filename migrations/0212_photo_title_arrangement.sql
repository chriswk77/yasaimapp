-- The picture name „Kollektion" is called „Arrangement" (03.12.2026).
--
-- In mushroom German a Kollektion is what one gathered — but the picture
-- meant is the group laid out by hand: one standing, one turned over to
-- show its underside, one cut through, the whole find on one picture
-- („Eine Kollektion ist ja eine Aufsammlung. Aber was ich damit eigentlich
-- zeigen will, ist quasi eine Gruppe Pilze, die kann gestellt sein";
-- includes/photos.php, PHOTO_TITLES_MACRO; saved lists carry the old word
-- over on reading, PHOTO_TITLES_RENAMED).
--
-- WHAT THIS DOES, as 0197 and 0208 did: every picture that carries the old
-- word gets the new one — voucher photos and cloud recordings alike — and
-- its find is put on the names worker's list (map_cloud_names_due), so the
-- five-minute bundle renames the files in the cloud. Nothing else
-- changes. Before it runs, such pictures simply keep the old word.
INSERT INTO map_cloud_names_due (point_id, due_at)
    SELECT DISTINCT point_id, NOW(6) FROM map_photos
     WHERE title = 'Kollektion' AND point_id IS NOT NULL
    ON DUPLICATE KEY UPDATE due_at = NOW(6);
INSERT INTO map_cloud_names_due (point_id, due_at)
    SELECT DISTINCT point_id, NOW(6) FROM map_cloud_files
     WHERE title = 'Kollektion' AND point_id IS NOT NULL
    ON DUPLICATE KEY UPDATE due_at = NOW(6);
UPDATE map_photos SET title = 'Arrangement' WHERE title = 'Kollektion';
UPDATE map_cloud_files SET title = 'Arrangement' WHERE title = 'Kollektion';
