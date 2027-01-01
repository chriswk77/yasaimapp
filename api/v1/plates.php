<?php
/**
 * Plates of a find (migration 0155) — see includes/plates.php.
 *
 *   GET  plates.php?point=<find>                        the plates one may see
 *   POST plates.php {point_id, id?, since?, force?, layout}  save (new without id; 409 when saved elsewhere since)
 *   POST plates.php {action: delete, id}                the maker takes it down
 *   POST plates.php {action: publish, id, on, note, cleared: [user id…]}
 *                                                       release the plate on the
 *                                                       public site or take it back
 *                                                       (plate_publish.php, owner of
 *                                                       the site only)
 *   POST plates.php {action: crop_rename, point_id, layer, from, to}
 *                                                       a cutout name renamed in
 *                                                       every plate of the find
 *   POST plates.php {action: part_rename, point_id, layer, mark, from, to, alone}
 *                                                       the last line of a part measure
 *                                                       got another name, the same
 *   POST plates.php multipart {action: image, id, page, hash, since?, image}
 *                                                       one drawn page into the
 *                                                       maker's cloud (plate_images.php);
 *                                                       {stored: false, stale: true} when
 *                                                       the plate was saved after `since`
 *
 * Online only, like the editor that sends it: a plate is made at the desk
 * with the pictures loaded, never in the woods — the queue has nothing to
 * hold here.
 */

declare(strict_types=1);

require __DIR__ . '/_start.php';
require_once __DIR__ . '/../../includes/plates.php';

if ($me === null) {
    json_error(t('Dafür musst du angemeldet sein.'), 403);
}
$userId = (int) $me['id'];

/* RELEASING FOR ONE'S FIND BOOKS (find_books.php; one per account from
   25.11.2026, several since 02.12.2026) — only for an account that has
   one, and only on its own plates; for everybody else the answer carries no
   `publish` and the find's head shows nothing (findpublish.js). `publish`
   holds the plate's addition, its other photographers, and per find book
   its tick, the consents for it, whether it shows there and its licence. */
require_once __DIR__ . '/../../includes/publication.php';
$publishSite = publication_site_label($pdo, $me);
$publishing = $publishSite !== null;

if ($method === 'GET') {
    $pointId = (int) ($_GET['point'] ?? 0);
    require_once __DIR__ . '/../../includes/plate_images.php';
    $plates = $pointId > 0 ? plates_for_point($pdo, $userId, $pointId) : [];
    if ($publishing) {
        foreach ($plates as &$plate) {
            if ($plate['mine']) {
                $stmt = $pdo->prepare('SELECT * FROM map_plates WHERE id = ?');
                $stmt->execute([$plate['id']]);
                $row = $stmt->fetch();
                $plate['publish'] = find_book_plate_state($pdo, $row);
                require_once __DIR__ . '/../../includes/find_books.php';
                // What else of the find keeps it off each book — the plan's own rules (publication_find_verdict).
                foreach ($plate['publish']['books'] as &$b) {
                    $book = find_book_get($pdo, $userId, $b['id']);
                    $b['refusal'] = $book !== null ? publication_find_verdict($pdo, $book, $row) : null;
                }
                unset($b);
            }
        }
        unset($plate);
    }
    json_response([
        'plates' => $plates,
        'ready'  => plates_ready($pdo),
        // Whether a drawn page has somewhere to go: the viewer's cloud for pictures,
        // and the table that remembers it (migration 0169).
        'cloud'  => plate_images_ready($pdo) && cloud_pictures_ready($pdo, $userId),
    ]);
}
if ($method !== 'POST') {
    json_error(t('Methode nicht unterstützt.'), 405);
}
if (!plates_ready($pdo)) {
    json_error(t('Tafeln brauchen die Migration 0155 — sie ist noch nicht eingespielt.'), 503);
}

/* ONE DRAWN PAGE INTO THE MAKER'S CLOUD (13.10.2026): the bytes as a
   file field — a 200 dpi page is a megabyte, and JSON would carry it as
   a third more. */
if (($input['action'] ?? '') === 'image') {
    require_once __DIR__ . '/../../includes/plate_images.php';
    if (!plate_images_ready($pdo)) {
        json_response(['stored' => false]);
    }
    $file = $_FILES['image'] ?? null;
    if (!is_array($file) || ($file['error'] ?? UPLOAD_ERR_NO_FILE) !== UPLOAD_ERR_OK || !is_uploaded_file($file['tmp_name'])) {
        json_error(t('Die Seite kam nicht als Bild an.'), 422);
    }
    /* THE SESSION LETS GO BEFORE THE CLOUD WORK (22.11.2026). PHP holds
       a session locked for the whole request, and handing a page to the
       cloud takes seconds. Every other request of the same login waited
       behind it — the editor's next save among them, until its twelve
       seconds ran out (api.js, TIMEOUT). The browser then called the save
       failed while the server, its turn come, stored it all the same, and
       from then on every save was refused as one from „another device"
       (the editor sent the updated_at from before). Nothing below writes
       to the session; reading it stays possible. */
    if (session_status() === PHP_SESSION_ACTIVE) {
        session_write_close();
    }
    try {
        $answer = plate_image_store($pdo, $userId, (int) ($input['id'] ?? 0), (int) ($input['page'] ?? 0),
            (string) ($input['hash'] ?? ''), (string) file_get_contents($file['tmp_name']), null,
            is_string($input['since'] ?? null) && $input['since'] !== '' ? $input['since'] : null);
    } catch (InvalidArgumentException $e) {
        json_error(error_for_user($e), 422);
    } catch (RuntimeException $e) {
        error_log('plate image: ' . $e->getMessage());
        json_error(t('Die Cloud hat die Seite gerade nicht angenommen.'), 502);
    }
    json_response($answer);
}

if (($input['action'] ?? '') === 'publish') {
    if (!$publishing) {
        json_error(t('Veröffentlichen gibt es hier nicht.'), 403);
    }
    $plateId = (int) ($input['id'] ?? 0);
    $cleared = is_array($input['cleared'] ?? null) ? $input['cleared'] : [];
    try {
        if (find_books_ready($pdo)) {
            find_book_plate_set($pdo, $userId, (int) ($input['book'] ?? 0), $plateId, (bool) ($input['on'] ?? false), $cleared);
        } else {
            // Before migration 0210: the one find book, released on the plate itself — its addition kept as it is.
            $plate = find_book_own_plate($pdo, $userId, $plateId);
            plate_publish_set($pdo, $userId, $plateId, (bool) ($input['on'] ?? false), (string) ($plate['licence_note'] ?? ''), $cleared);
        }
    } catch (InvalidArgumentException $e) {
        json_error(error_for_user($e), 422);
    }
    json_response(['publish' => find_book_plate_state($pdo, find_book_own_plate($pdo, $userId, $plateId))]);
}

// The licence's addition — the plate's, in every find book.
if (($input['action'] ?? '') === 'publish_note') {
    if (!$publishing) {
        json_error(t('Veröffentlichen gibt es hier nicht.'), 403);
    }
    $plateId = (int) ($input['id'] ?? 0);
    try {
        find_book_plate_note($pdo, $userId, $plateId, (string) ($input['note'] ?? ''));
    } catch (InvalidArgumentException $e) {
        json_error(error_for_user($e), 422);
    }
    json_response(['publish' => find_book_plate_state($pdo, find_book_own_plate($pdo, $userId, $plateId))]);
}

/* A NAME OF PICTURE CUTOUTS RENAMED in the photo window (22.11.2026) —
   every plate of the find follows (plates_crop_rename); the answer hands
   back the plates as they are now, so an editor open on the page can take
   their new version. */
if (($input['action'] ?? '') === 'crop_rename') {
    $pointId = (int) ($input['point_id'] ?? 0);
    try {
        $changed = plates_crop_rename($pdo, $userId, $pointId, (string) ($input['layer'] ?? ''),
            (string) ($input['from'] ?? ''), (string) ($input['to'] ?? ''));
    } catch (InvalidArgumentException $e) {
        json_error(error_for_user($e), 422);
    }
    json_response(['changed' => $changed, 'plates' => plates_for_point($pdo, $userId, $pointId)]);
}

/* A SERIES OF MEASURES RENAMED there, no longer the only one of its label
   (29.12.2026, assets/js/measureseries.js), or left by its last measure
   (01.01.2027) — the same, for the values, the distributions and the rows of
   measures (plates_series_follow). */
if (($input['action'] ?? '') === 'series_follow') {
    $pointId = (int) ($input['point_id'] ?? 0);
    try {
        $changed = plates_series_follow($pdo, $userId, $pointId, (array) ($input['from'] ?? []),
            (array) ($input['to'] ?? []), ($input['alone'] ?? false) === true,
            is_string($input['part'] ?? null) ? $input['part'] : null);
    } catch (InvalidArgumentException $e) {
        json_error(error_for_user($e), 422);
    }
    json_response(['changed' => $changed, 'plates' => plates_for_point($pdo, $userId, $pointId)]);
}

/* A PART MEASURE'S LAST LINE RENAMED there (01.01.2027) — its curve, its row
   and its line among the values (plates_part_rename). */
if (($input['action'] ?? '') === 'part_rename') {
    $pointId = (int) ($input['point_id'] ?? 0);
    try {
        $changed = plates_part_rename($pdo, $userId, $pointId, (string) ($input['layer'] ?? ''), (string) ($input['mark'] ?? ''),
            (string) ($input['from'] ?? ''), (string) ($input['to'] ?? ''), ($input['alone'] ?? false) === true);
    } catch (InvalidArgumentException $e) {
        json_error(error_for_user($e), 422);
    }
    json_response(['changed' => $changed, 'plates' => plates_for_point($pdo, $userId, $pointId)]);
}

if (($input['action'] ?? '') === 'delete') {
    $id = (int) ($input['id'] ?? 0);
    if (!plate_delete($pdo, $userId, $id)) {
        json_error(t('Diese Tafel ist nicht deine — oder es gibt sie nicht mehr.'), 404);
    }
    json_response(['deleted' => $id]);
}

$pointId = (int) ($input['point_id'] ?? 0);
$id      = (int) ($input['id'] ?? 0);
if ($pointId <= 0) {
    json_error(t('Kein Punkt angegeben.'));
}
try {
    $since = is_string($input['since'] ?? null) ? $input['since'] : null;
    // „Den Stand hier behalten", answered in the editor (plates.js, saveRequest).
    $force = ($input['force'] ?? false) === true;
    $plate = plate_save($pdo, $userId, $pointId, $id > 0 ? $id : null, $input['layout'] ?? null, $since, $force);
} catch (PlateConflict $e) {
    // Its own status: the editor asks which version stays instead of showing the sentence.
    json_error(error_for_user($e), 409);
} catch (InvalidArgumentException $e) {
    json_error(error_for_user($e), 422);
}
json_response(['plate' => $plate], $id > 0 ? 200 : 201);
