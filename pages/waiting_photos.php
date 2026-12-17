<?php
/**
 * ALL PHOTOS STILL WAITING ON THIS SERVER, AS ONE ZIP (18.12.2026:
 * „mit der Möglichkeit, alle Fotos downzuladen. Dann hat man sie wenigstens
 * lokal gesichert und kann sie dann später vielleicht, wenn alles geklärt
 * ist, manuell dem Fund zuordnen … dass man einmal downloaden klicken kann
 * und alle Fotos werden heruntergeladen").
 *
 * Only the caller's own photos whose way into the cloud has not worked
 * (photos_server_files, includes/photo_cloud.php) — every file named by
 * its find, so it can be laid back by hand. The map's daily window and
 * Einstellungen → Cloud link here. Nothing to wait for: an empty zip is
 * answered with a 404, a page with nothing on it would only puzzle.
 */

declare(strict_types=1);

require_once __DIR__ . '/../includes/bootstrap.php';
require_once __DIR__ . '/../includes/photo_cloud.php';
require_once __DIR__ . '/../includes/zipstream.php';

$me = login_required();
session_write_close();

$files = photos_server_files($pdo, (int) $me['id']);
if ($files === []) {
    http_response_code(404);
    exit;
}
// A zip of a few dozen photos may take longer than the default to hand over on a slow line.
@set_time_limit(300);
zip_stream(t('YASAIMAPP Fotos %s', date('Y-m-d')) . '.zip', $files);
