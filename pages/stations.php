<?php
/**
 * The weather stations' points for the map's layer „Wetterstationen"
 * (includes/stations.php writes them once a day, from noon).
 *
 *   stations.php   {day, from, to, made, stations: [...]} — or the same
 *                  with an empty list before the first day is written
 *
 * NO LOGIN, as the rain's page (pages/rain.php): the DWD's open data and
 * the map's own guess, nothing of anybody's in it. A page rather than an
 * API endpoint, so the service worker keeps the last answer for the woods.
 */

declare(strict_types=1);

require_once __DIR__ . '/../includes/bootstrap.php';
require_once __DIR__ . '/../includes/stations.php';

session_write_close();

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-cache');
$file = STATIONS_DIR . '/stations.json';
if (!is_file($file)) {
    echo json_encode(['day' => null, 'from' => null, 'to' => null, 'made' => null, 'stations' => []]);
    exit;
}
$tag = '"' . md5((string) filemtime($file)) . '"';
header('ETag: ' . $tag);
if (($_SERVER['HTTP_IF_NONE_MATCH'] ?? '') === $tag) {
    http_response_code(304);
    exit;
}
readfile($file);
