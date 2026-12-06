<?php
/**
 * The growth picture, its description and the reasons at one spot, for
 * the map's layer „Wuchschance" (includes/growth.php makes the picture
 * once a day).
 *
 *   growth.php?what=png                  the picture, Web Mercator over RAIN_BOX
 *   growth.php?what=json                 {from, to, made} — rain window and day
 *   growth.php?what=at&lat=…&lon=…       the reasons there (growth_at), or {}
 *
 * NO LOGIN, as the rain's page (pages/rain.php): open weather data,
 * nothing of anybody's in it, and the excursion guest's map lays it on
 * too. A page rather than an API endpoint, so the service worker keeps
 * the last picture for the woods.
 */

declare(strict_types=1);

require_once __DIR__ . '/../includes/bootstrap.php';
require_once __DIR__ . '/../includes/growth.php';

session_write_close();

$what = $_GET['what'] ?? 'png';
$meta = growth_meta();

if ($what === 'json') {
    header('Content-Type: application/json; charset=utf-8');
    header('Cache-Control: no-cache');
    // The registry's description reader (layers.js imageMeta) speaks
    // from/to; here they are the day the weather week ends.
    echo json_encode($meta === null ? ['from' => null, 'to' => null, 'made' => null] : [
        'from' => (new DateTimeImmutable($meta['day']))->modify('-7 days')->format('Y-m-d'),
        'to' => (new DateTimeImmutable($meta['day']))->modify('-1 day')->format('Y-m-d'),
        'day' => $meta['day'],
        'made' => $meta['made'],
    ]);
    exit;
}

if ($what === 'at') {
    header('Content-Type: application/json; charset=utf-8');
    header('Cache-Control: no-cache');
    $lat = filter_var($_GET['lat'] ?? null, FILTER_VALIDATE_FLOAT);
    $lon = filter_var($_GET['lon'] ?? null, FILTER_VALIDATE_FLOAT);
    $at = ($lat === false || $lon === false) ? null : growth_at((float) $lon, (float) $lat);
    echo json_encode($at ?? new stdClass());
    exit;
}

$file = GROWTH_DIR . '/growth.png';
if (!is_file($file)) {
    http_response_code(404);
    exit;
}
$tag = '"' . md5((string) ($meta['made'] ?? filemtime($file))) . '"';
header('ETag: ' . $tag);
header('Cache-Control: public, max-age=86400');
if (($_SERVER['HTTP_IF_NONE_MATCH'] ?? '') === $tag) {
    http_response_code(304);
    exit;
}
header('Content-Type: image/png');
header('Content-Length: ' . filesize($file));
readfile($file);
