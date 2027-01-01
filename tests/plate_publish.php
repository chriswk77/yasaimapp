<?php
/**
 * Tests what keeps a plate off a homepage for the sake of whoever took its
 * pictures (includes/plate_publish.php, find_books.php).
 *
 *   php tests/plate_publish.php        (from the project directory)
 *
 * WHAT IS TESTED HERE, and why exactly that:
 *
 *   A FRIEND'S PICTURE NEEDS HIS CONSENT, and ticking without it is refused.
 *
 *   DELETING THE PICTURE DOES NOT REPLACE THE CONSENT. The finished page in
 *   the cloud still shows it, so the plate waits until it is drawn without —
 *   also where the friend had agreed.
 *
 * Everything happens in one transaction that is rolled back at the end.
 */

// @for includes/plate_publish.php
// @for includes/find_books.php | find_book_plate_state
// @for includes/publication.php | publication_plan

declare(strict_types=1);

if (PHP_SAPI !== 'cli') {
    http_response_code(404);
    exit;
}

require_once __DIR__ . '/../includes/bootstrap.php';
require_once __DIR__ . '/../includes/publication.php';

$failed = 0;
function check(bool $b, string $what): void
{
    global $failed;
    echo '  ', $b ? 'ok    ' : 'FAIL  ', $what, "\n";
    if (!$b) $failed++;
}

if (!find_books_ready($pdo)) {
    exit("Migration 0210 is not applied — nothing to measure.\n");
}
$person = static fn(string $mail): int => (int) $pdo->query('SELECT id FROM map_users WHERE email = ' . $pdo->quote($mail))->fetchColumn();
[$maker, $friend] = [$person('ben@demo.local'), $person('anna@demo.local')];
if ($maker === 0 || $friend === 0) {
    exit("The fixture is missing: php admin/demodata.php --new\n");
}

$pdo->beginTransaction();
try {
    $insert = static function (string $table, array $row) use ($pdo): int {
        // What the table insists on and the test does not care about.
        foreach ($pdo->query("SHOW COLUMNS FROM $table")->fetchAll() as $c) {
            if ($c['Null'] === 'NO' && $c['Default'] === null && !str_contains($c['Extra'], 'auto_increment') && !array_key_exists($c['Field'], $row)) {
                $row[$c['Field']] = preg_match('/int|decimal|float|double/', $c['Type']) ? 0 : (str_contains($c['Type'], 'date') ? '2027-01-01 00:00:00' : 'x');
            }
        }
        $pdo->prepare("INSERT INTO $table (" . implode(', ', array_keys($row)) . ') VALUES (' . implode(', ', array_fill(0, count($row), '?')) . ')')
            ->execute(array_values($row));
        return (int) $pdo->lastInsertId();
    };
    $point = (int) $pdo->query("SELECT id FROM map_points WHERE user_id = $maker AND deleted_at IS NULL AND extra_species IS NOT NULL LIMIT 1")->fetchColumn();
    $own = $insert('map_photos', ['user_id' => $maker, 'point_id' => $point]);
    $his = $insert('map_photos', ['user_id' => $friend, 'point_id' => $point]);
    $plateId = $insert('map_plates', ['user_id' => $maker, 'point_id' => $point,
        'layout' => json_encode(['pages' => [['root' => ['kind' => 'split', 'children' => [['pic' => "photo:$own"], ['pic' => "photo:$his"]]]]]])]);
    $insert('map_plate_images', ['plate_id' => $plateId, 'page' => 1, 'provider' => 'pcloud', 'width' => 1654, 'height' => 2339]);
    // By hand: find_book_create opens a transaction of its own.
    $bookId = $insert('map_find_books', ['user_id' => $maker, 'site_url' => 'https://beispiel.de/', 'key_hash' => str_repeat('0', 64)]);
    $book = find_book_get($pdo, $maker, $bookId);
    $plate = static fn(): array => find_book_own_plate($pdo, $maker, $plateId);
    $shown = static function () use ($pdo, $plate, $book): bool {
        foreach (find_book_plate_state($pdo, $plate())['books'] as $b) {
            if ($b['id'] === $book['id']) return $b['shown'];
        }
        return false;
    };

    echo "A friend's picture on the plate:\n";
    $refused = false;
    try {
        find_book_plate_set($pdo, $maker, $book['id'], $plateId, true, []);
    } catch (InvalidArgumentException) {
        $refused = true;
    }
    check($refused && !$shown(), 'without his consent the plate cannot be released');
    find_book_plate_set($pdo, $maker, $book['id'], $plateId, true, [$friend]);
    check($shown(), 'with it the plate is shown');

    echo "The picture goes:\n";
    $pdo->exec("DELETE FROM map_photos WHERE id = $his");
    $state = find_book_plate_state($pdo, $plate());
    check($state['gone'] && !$shown(), 'deleted, it takes the plate down');
    find_book_plate_set($pdo, $maker, $book['id'], $plateId, false, []);
    find_book_plate_set($pdo, $maker, $book['id'], $plateId, true, []);
    check(!$shown(), 'and nobody releases it again as if the picture had never been there');
    check(str_contains((string) publication_find_verdict($pdo, $book, $plate()), 'nicht mehr bei diesem Fund'), 'the globe says why');
    $plan = publication_plan($pdo, $book);
    check($plan['finds'] === [] && str_contains(implode("\n", $plan['notes']), 'nicht mehr bei diesem Fund'), 'the homepage does not get it, and the notes say why');

    echo "Drawn without it:\n";
    $clean = plate_clean(json_decode((string) $plate()['layout'], true), plate_pictures($pdo, $point));
    check(!str_contains(json_encode($clean), "photo:$his"), 'saving the plate drops the picture');
    $pdo->prepare('UPDATE map_plates SET layout = ? WHERE id = ?')->execute([json_encode(['pages' => [['root' => ['pic' => "photo:$own"]]]]), $plateId]);
    check($shown(), 'then the plate is shown again');
    $other = (int) $pdo->query("SELECT id FROM map_points WHERE user_id = $maker AND id <> $point LIMIT 1")->fetchColumn();
    $pdo->exec("UPDATE map_photos SET point_id = $other WHERE id = $own");
    check(!$shown(), 'a picture moved to another find counts as gone too');
} finally {
    if ($pdo->inTransaction()) $pdo->rollBack();
}

echo $failed === 0 ? "All good.\n" : "$failed failed.\n";
exit($failed === 0 ? 0 : 1);
