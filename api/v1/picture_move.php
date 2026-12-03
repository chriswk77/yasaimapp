<?php
/**
 * Pictures into another find (includes/picture_move.php says what and why).
 *
 *   POST {from: <point>, to: <point>, pictures: ["photo:63", "cloud:12", …]}
 *        → { moved: [keys], refused: [{key, reason}] }
 *
 * 422 with a sentence where the move as a whole cannot be done — a find
 * that is not one's own, shared with others, or the same on both sides.
 */

declare(strict_types=1);

require __DIR__ . '/_start.php';
require_once __DIR__ . '/../../includes/picture_move.php';

if ($me === null) {
    json_error(t('Dafür musst du angemeldet sein.'), 403);
}
if ($method !== 'POST') {
    json_error(t('Methode nicht unterstützt.'), 405);
}
if (!photos_ready($pdo)) {
    json_error(t('Die Fotoverwaltung ist auf diesem Server noch nicht eingerichtet.'), 503);
}

try {
    json_response(pictures_move($pdo, (int) $me['id'], (int) ($input['from'] ?? 0), (int) ($input['to'] ?? 0),
        is_array($input['pictures'] ?? null) ? $input['pictures'] : []));
} catch (InvalidArgumentException $e) {
    json_error(error_for_user($e), 422);
}
