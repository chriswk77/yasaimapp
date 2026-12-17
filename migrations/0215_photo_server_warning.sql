-- A PHOTO WAITING ON THIS SERVER FOR ITS CLOUD IS KEPT ONLY SO LONG
-- (18.12.2026: „wenn wir das Ding natürlich irgendwann mal live stellen …
-- müssen wir hier eine maximale Aufbewahrungszeit festlegen. Danach werden
-- die Fotos einfach gelöscht. Sonst müllt der Server zu. Bei nicht mehr
-- funktionierenden Cloud-Verbindungen. Ich schätze, eine Woche").
-- When the owner was told that the photo will be deleted (mail and the
-- map's daily window, includes/photo_cloud.php, photos_server_purge). The
-- deletion waits for this mark and for four days after it, so nobody loses
-- a photo he was never warned about — also a photo that lay here for
-- months before its owner connected a cloud. NULL: not warned (yet).

ALTER TABLE map_photos
    ADD COLUMN server_warned_at DATETIME NULL
        COMMENT 'when the owner was warned this photo will be deleted from the server';
