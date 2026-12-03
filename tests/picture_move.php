<?php
/**
 * Tests moving pictures into another find (includes/picture_move.php).
 *
 *   php tests/picture_move.php        (from the project directory)
 *
 * WHAT IS TESTED HERE, and why exactly that:
 *
 *   What goes along. The row keeps its id, its name, scale and medium —
 *   the reason the tool exists is that nothing has to be set again — and
 *   lands at the end of the new find's row, in the order it stood in.
 *
 *   What stays. A picture on a plate of the old find, one somebody else
 *   took, one that is no longer on the find: each named with its reason,
 *   while the others move.
 *
 *   What is refused whole. Another person's find on either side, a find
 *   shared with a co-owner, the trash as a target, the same find twice.
 *
 *   What follows. Both finds are marked for the names worker, so the cloud
 *   files wander into the new folder.
 *
 * Against the demodata fixture (php admin/demodata.php --new): Anna's and
 * Ben's accounts. Two finds of Anna's are made for the test and removed
 * again with everything on them.
 */

declare(strict_types=1);

if (PHP_SAPI !== 'cli') {
    http_response_code(404);
    exit;
}

require_once __DIR__ . '/../includes/bootstrap.php';
require_once __DIR__ . '/../includes/data.php';
require_once __DIR__ . '/../includes/picture_move.php';

$failed = 0;
function check(bool $b, string $what): void
{
    global $failed;
    echo ($b ? '  ok   ' : '  FAIL ') . $what . "\n";
    if (!$b) {
        $failed++;
    }
}

$id = static fn(string $mail): int => (int) $pdo->query('SELECT id FROM map_users WHERE email = ' . $pdo->quote($mail))->fetchColumn();
[$anna, $ben] = [$id('anna@demo.local'), $id('ben@demo.local')];
if (!$anna || !$ben || !cloud_files_sortable($pdo)) {
    echo "The demodata fixture or the migrations up to 0148 are missing (php admin/demodata.php --new).\n";
    exit(1);
}

$points = [];
$point = static function (int $user, string $title) use ($pdo, &$points): int {
    $p = point_create($pdo, $user, ['lat' => 50.5, 'lon' => 9.5, 'title' => $title]);
    $points[] = $p;
    return $p;
};
$photo = static function (int $user, int $pointId, int $order, ?string $title = null) use ($pdo): string {
    $pdo->prepare('INSERT INTO map_photos (user_id, point_id, filename, original_name, width, height, bytes, title, sort_order, created_at)
                   VALUES (?, ?, ?, "probe.jpg", 800, 600, 4321, ?, ?, NOW())')
        ->execute([$user, $pointId, bin2hex(random_bytes(8)), $title, $order]);
    return 'photo:' . (int) $pdo->lastInsertId();
};
$recording = static function (int $user, int $pointId, int $order, ?string $title, ?string $scale = null, ?string $media = null) use ($pdo): string {
    $pdo->prepare('INSERT INTO map_cloud_files (user_id, point_id, provider, fileid, name, width, height, title, sort_order, scale, media, uploaded_at)
                   VALUES (?, ?, "pcloud", ?, "probe.jpg", 2592, 1944, ?, ?, ?, ?, NOW())')
        ->execute([$user, $pointId, 'probe-' . bin2hex(random_bytes(6)), $title, $order, $scale, $media]);
    return 'cloud:' . (int) $pdo->lastInsertId();
};
$where = static function (string $key) use ($pdo): array {
    [$kind, $rid] = explode(':', $key);
    $table = $kind === 'photo' ? 'map_photos' : 'map_cloud_files';
    $extra = $kind === 'cloud' ? ', scale, media' : '';
    return $pdo->query("SELECT point_id, sort_order, title$extra FROM $table WHERE id = " . (int) $rid)->fetch() ?: [];
};
$refusedReason = static fn(array $r, string $key): ?string
    => array_values(array_filter($r['refused'], static fn(array $x): bool => $x['key'] === $key))[0]['reason'] ?? null;
$throws = static function (callable $f): string {
    try {
        $f();
    } catch (InvalidArgumentException $e) {
        return $e->getMessage();
    }
    return '';
};

try {
    $from = $point($anna, 'PRUEF Falsche Art');
    $to = $point($anna, 'PRUEF Richtige Art');
    $already = $photo($anna, $to, 0, 'Hauptmotiv');
    $scale = '{"line":[[0,0],[1000,0]],"um":125,"corner":"br","name":"40x","width":2592}';
    $s1 = $recording($anna, $from, 3, 'Sporen', $scale, '["water"]');
    $s2 = $recording($anna, $from, 1, 'Sporen', $scale, '["water"]');
    $voucher = $photo($anna, $from, 2, 'Sporen');
    $plated = $recording($anna, $from, 4, 'Sporen');
    $bens = $recording($ben, $from, 5, 'Sporen');
    $stays = $recording($anna, $from, 0, 'Hauptmotiv');
    $pdo->prepare('INSERT INTO map_plates (point_id, user_id, layout, created_at, updated_at) VALUES (?, ?, ?, NOW(), NOW())')
        ->execute([$from, $anna, json_encode(['t' => 'cell', 'pic' => $plated])]);

    echo "What goes along\n";
    $pdo->prepare('DELETE FROM map_cloud_names_due WHERE point_id IN (?, ?)')->execute([$from, $to]);
    $r = pictures_move($pdo, $anna, $from, $to, [$s1, $s2, $voucher, $plated, $bens, 'cloud:999999999']);
    check($r['moved'] === [$s2, $voucher, $s1], 'the three free pictures move, in the order they stood in (1, 2, 3)');
    check($where($s1)['point_id'] == $to && $where($s2)['point_id'] == $to && $where($voucher)['point_id'] == $to,
        'their rows belong to the new find');
    check([$where($s2)['sort_order'], $where($voucher)['sort_order'], $where($s1)['sort_order']] === [1, 2, 3],
        'they stand behind the picture the find already had, in their order');
    check($where($s1)['scale'] === $scale && $where($s1)['media'] === '["water"]' && $where($s1)['title'] === 'Sporen',
        'name, scale and medium come along untouched');
    $due = $pdo->query("SELECT COUNT(*) FROM map_cloud_names_due WHERE point_id IN ($from, $to)")->fetchColumn();
    check((int) $due === 2, 'both finds are marked for the names worker');

    echo "\nWhat stays, and says why\n";
    check($where($plated)['point_id'] == $from && str_contains((string) $refusedReason($r, $plated), 'Tafel'),
        'a picture on a plate of the old find stays and is named');
    check($where($bens)['point_id'] == $from && str_contains((string) $refusedReason($r, $bens), 'jemand anderes'),
        'a picture somebody else took stays');
    check($refusedReason($r, 'cloud:999999999') !== null, 'a picture that is not on the find is named, not an error');
    check($where($stays)['point_id'] == $from, 'what was not chosen stays where it was');
    // „cloud:4567" on the plate is no „cloud:456".
    check(picture_move_on_plates($pdo, $from, [substr($plated, 0, -1)]) === [] && picture_move_on_plates($pdo, $from, [$plated]) !== [],
        'the plate names one picture — a key it merely begins with is not taken for it');

    echo "\nWhat is refused whole\n";
    check($throws(fn() => pictures_move($pdo, $anna, $from, $from, [$stays])) !== '', 'not into the same find');
    $bensFind = $point($ben, 'PRUEF Bens Fund');
    check($throws(fn() => pictures_move($pdo, $anna, $from, $bensFind, [$stays])) !== '', 'not into somebody else\'s find');
    check($throws(fn() => pictures_move($pdo, $anna, $bensFind, $to, [$stays])) !== '', 'not out of somebody else\'s find');
    $trashed = $point($anna, 'PRUEF Im Papierkorb');
    $pdo->prepare('UPDATE map_points SET deleted_at = NOW() WHERE id = ?')->execute([$trashed]);
    check($throws(fn() => pictures_move($pdo, $anna, $from, $trashed, [$stays])) !== '', 'not into the trash');
    if (point_owners_ready($pdo)) {
        $pdo->prepare('INSERT INTO map_point_owners (point_id, user_id, since) VALUES (?, ?, NOW())')->execute([$to, $ben]);
        check(str_contains($throws(fn() => pictures_move($pdo, $anna, $from, $to, [$stays])), 'mit anderen'),
            'not into a find shared with a co-owner');
        check(str_contains($throws(fn() => pictures_move($pdo, $anna, $to, $from, [$s1])), 'mit anderen'),
            'not out of one');
        $pdo->prepare('DELETE FROM map_point_owners WHERE point_id = ?')->execute([$to]);
    }
    check($throws(fn() => pictures_move($pdo, $anna, $from, $to, ['photo:abc', ''])) !== '', 'nothing usable chosen: refused');
    check($where($stays)['point_id'] == $from, 'a refused move changed nothing');
} finally {
    foreach ($points as $p) {
        $pdo->prepare('DELETE FROM map_plates WHERE point_id = ?')->execute([$p]);
        $pdo->prepare('DELETE FROM map_photos WHERE point_id = ?')->execute([$p]);
        $pdo->prepare('DELETE FROM map_cloud_files WHERE point_id = ?')->execute([$p]);
        $pdo->prepare('DELETE FROM map_cloud_names_due WHERE point_id = ?')->execute([$p]);
        if (point_owners_ready($pdo)) {
            $pdo->prepare('DELETE FROM map_point_owners WHERE point_id = ?')->execute([$p]);
        }
        $pdo->prepare('DELETE FROM map_points WHERE id = ?')->execute([$p]);
    }
}

echo "\n" . ($failed === 0 ? 'All good.' : "$failed check(s) failed.") . "\n";
exit($failed === 0 ? 0 : 1);
