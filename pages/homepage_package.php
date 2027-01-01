<?php
/**
 * The ready-made Fundbuch as a zip (includes/homepage_package.php).
 *
 *   GET            the package alone — a newer version for a homepage that
 *                  has its key already
 *   POST key=…     the package with address and key inside, from the window
 *                  that shows a new key (publication_content.php)
 *
 * THE KEY COMES BY POST AND ONLY FROM ITS OWNER: in the address it would
 * stand in the access log. It is looked up again here, so nobody gets a
 * file with a key that opens nothing, or somebody else's.
 */

declare(strict_types=1);

require_once __DIR__ . '/../includes/bootstrap.php';
require_once __DIR__ . '/../includes/publication.php';

login_required();

$key = null;
if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    csrf_check();
    $key = trim((string) ($_POST['key'] ?? ''));
    $book = find_book_by_key($pdo, $key);
    if ($book === null || $book['user_id'] !== (int) (user_current()['id'] ?? 0)) {
        http_response_code(403);
        header('Content-Type: text/plain; charset=utf-8');
        exit(t('Dieser Schlüssel gilt nicht mehr. Erzeuge in den Einstellungen unter „Homepage“ einen neuen.'));
    }
}

$zip = homepage_package_zip($key);
if ($zip === null) {
    http_response_code(404);
    header('Content-Type: text/plain; charset=utf-8');
    exit(t('Das fertige Fundbuch gibt es auf diesem Server nicht.'));
}

header('Content-Type: application/zip');
header('Content-Disposition: attachment; filename="Fundbuch.zip"');
header('Content-Length: ' . strlen($zip));
header('Cache-Control: no-store');
echo $zip;
