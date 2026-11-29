-- THE FIND FIELD „WUCHSSTELLE" IS GONE, ITS VALUES TOO (29.11.2026: „die
-- Wuchsstelle gefällt mir doch nicht … überall keine Wuchsstellen mehr.
-- Das machen wir wieder komplett weg" — and then „bau die Migration, die
-- alle Wuchsstellen löscht"). The field lived from 27.11. to 29.11.2026
-- as a fixed find field; the code took it out first, and since then a
-- value still stored showed in the point window as a field no list knows.
--
-- A FIELD'S NAME IS ITS STORED KEY, so the value lives in four places:
--
--   map_points.extra           "Wuchsstelle"
--   map_points.field_times     "extra.Wuchsstelle"
--   map_points.original        the rescue anchor, the same key
--   map_point_overwritten      field 'extra.Wuchsstelle'
--   rights of list shares      "field:Wuchsstelle", a tick per field
--
-- NOT EVERY „WUCHSSTELLE" WAS THE FIXED FIELD. A list may have a field of
-- its own by that name (map_list_fields), from before or after — its
-- values sit under the same key. A point in such a list keeps everything,
-- and so does a share of such a list.
--
-- Written for MySQL 8 and MariaDB alike; the key with a dot is quoted in
-- the path ('$."extra.Wuchsstelle"').

UPDATE map_points p
   SET p.extra = JSON_REMOVE(p.extra, '$.Wuchsstelle')
 WHERE p.extra LIKE '%"Wuchsstelle"%'
   AND JSON_CONTAINS_PATH(p.extra, 'one', '$.Wuchsstelle')
   AND NOT EXISTS (SELECT 1 FROM map_point_lists pl JOIN map_list_fields f ON f.list_id = pl.list_id
                    WHERE pl.point_id = p.id AND f.name = 'Wuchsstelle');

UPDATE map_points p
   SET p.field_times = JSON_REMOVE(p.field_times, '$."extra.Wuchsstelle"')
 WHERE p.field_times LIKE '%"extra.Wuchsstelle"%'
   AND JSON_CONTAINS_PATH(p.field_times, 'one', '$."extra.Wuchsstelle"')
   AND NOT EXISTS (SELECT 1 FROM map_point_lists pl JOIN map_list_fields f ON f.list_id = pl.list_id
                    WHERE pl.point_id = p.id AND f.name = 'Wuchsstelle');

UPDATE map_points p
   SET p.original = JSON_REMOVE(p.original, '$."extra.Wuchsstelle"')
 WHERE p.original LIKE '%"extra.Wuchsstelle"%'
   AND JSON_CONTAINS_PATH(p.original, 'one', '$."extra.Wuchsstelle"')
   AND NOT EXISTS (SELECT 1 FROM map_point_lists pl JOIN map_list_fields f ON f.list_id = pl.list_id
                    WHERE pl.point_id = p.id AND f.name = 'Wuchsstelle');

DELETE o FROM map_point_overwritten o
 WHERE o.field = 'extra.Wuchsstelle'
   AND NOT EXISTS (SELECT 1 FROM map_point_lists pl JOIN map_list_fields f ON f.list_id = pl.list_id
                    WHERE pl.point_id = o.point_id AND f.name = 'Wuchsstelle');

-- The share ticks: a list share's recipients, and the old boxes' hung-in
-- lists. A tick stands once in its array.
UPDATE map_container_members m
  JOIN map_containers c ON c.id = m.container_id
   SET m.rights = JSON_REMOVE(m.rights, JSON_UNQUOTE(JSON_SEARCH(m.rights, 'one', 'field:Wuchsstelle')))
 WHERE m.rights LIKE '%"field:Wuchsstelle"%'
   AND JSON_SEARCH(m.rights, 'one', 'field:Wuchsstelle') IS NOT NULL
   AND NOT EXISTS (SELECT 1 FROM map_list_fields f WHERE f.list_id = c.list_id AND f.name = 'Wuchsstelle');

UPDATE map_container_lists cl
   SET cl.rights = JSON_REMOVE(cl.rights, JSON_UNQUOTE(JSON_SEARCH(cl.rights, 'one', 'field:Wuchsstelle')))
 WHERE cl.rights LIKE '%"field:Wuchsstelle"%'
   AND JSON_SEARCH(cl.rights, 'one', 'field:Wuchsstelle') IS NOT NULL
   AND NOT EXISTS (SELECT 1 FROM map_list_fields f WHERE f.list_id = cl.list_id AND f.name = 'Wuchsstelle');
