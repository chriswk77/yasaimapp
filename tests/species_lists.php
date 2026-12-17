<?php
/**
 * Tests that a find lies in at most one species list.
 *
 *   php tests/species_lists.php        (from the project directory)
 *
 * WHAT IS TESTED HERE, and why exactly that:
 *
 *   The rule of 17.12.2026 (point_lists_one_species in data.php): plain
 *   lists overlap as they always did, species lists exclude each other.
 *   Every filing ends in point_lists_set(), so that is where it is held —
 *   by the three ways a second species list can arrive:
 *
 *   - a NEW point with two of them (a tab from before the rule): one stays,
 *     the first in the sidebar's order;
 *   - an EXISTING find that gets another one: the added list wins, because
 *     laying a find elsewhere is a move — the trap would be the opposite,
 *     a find that silently stays where it was;
 *   - a find that stood in two BEFORE the rule: left alone as long as the
 *     request adds none. Trimming it on any save would take a find out of
 *     a list while somebody corrects a title.
 *
 *   And the one path where „the added list wins" would do harm: an import
 *   mentions a find that exists already. Its import list may be a species
 *   list, and the find must not leave its own for it (takeout_list_add).
 *
 * Everything created is removed again at the end.
 */

declare(strict_types=1);

if (PHP_SAPI !== 'cli') {
    http_response_code(404);
    exit;
}

require_once __DIR__ . '/../includes/bootstrap.php';
require_once __DIR__ . '/../includes/data.php';
require_once __DIR__ . '/../includes/takeout.php';

$failed = 0;
function check(bool $b, string $what): void
{
    global $failed;
    if ($b) { echo "  ok    $what\n"; } else { $failed++; echo "  FAILED: $what\n"; }
}

/** The lists a point stands in, sorted. */
function listsOf(PDO $pdo, int $pointId): array
{
    $stmt = $pdo->prepare('SELECT list_id FROM map_point_lists WHERE point_id = ? ORDER BY list_id');
    $stmt->execute([$pointId]);
    return array_map('intval', $stmt->fetchAll(PDO::FETCH_COLUMN));
}

/** The same ids, sorted — for comparing with listsOf(). */
function sorted(int ...$ids): array
{
    sort($ids);
    return $ids;
}

if (!column_exists($pdo, 'map_lists', 'is_species')) {
    echo "  (skipped — the schema knows no species lists)\n\n";
    exit(0);
}

$pdo->prepare("INSERT INTO map_users (email, password_hash, first_name, last_name, role, created_at)
               VALUES ('pruef-artenliste@pruefung.local', '', 'PRUEF', 'Artenliste', 'user', NOW())")->execute();
$userId = (int) $pdo->lastInsertId();

try {
    $fungi   = list_create($pdo, $userId, ['name' => 'PRUEF Pilze',    'is_species' => true]);
    $lichens = list_create($pdo, $userId, ['name' => 'PRUEF Flechten', 'is_species' => true]);
    $plants  = list_create($pdo, $userId, ['name' => 'PRUEF Pflanzen', 'is_species' => true]);
    $habitat = list_create($pdo, $userId, ['name' => 'PRUEF Habitate']);
    $burnt   = list_create($pdo, $userId, ['name' => 'PRUEF Brandstellen']);

    echo "A new point:\n";
    $a = point_create($pdo, $userId, ['lat' => 50.1, 'lon' => 8.1, 'title' => 'PRUEF a',
        'lists' => [$lichens, $habitat, $fungi]]);
    check(listsOf($pdo, $a) === sorted($fungi, $habitat),
        'two species lists asked for, one stays — the first in the sidebar\'s order, the plain list beside it');

    $b = point_create($pdo, $userId, ['lat' => 50.2, 'lon' => 8.2, 'title' => 'PRUEF b',
        'lists' => [$fungi, $habitat, $burnt]]);
    check(listsOf($pdo, $b) === sorted($fungi, $habitat, $burnt),
        'one species list and two plain ones all stay');

    echo "\nAn existing find:\n";
    point_update($pdo, $userId, $b, ['lists' => [$fungi, $habitat, $burnt, $lichens]]);
    check(listsOf($pdo, $b) === sorted($lichens, $habitat, $burnt),
        'another species list added: the find moves there, its plain lists stay');

    point_update($pdo, $userId, $b, ['lists' => [$lichens, $habitat]]);
    check(listsOf($pdo, $b) === sorted($lichens, $habitat), 'a plain list taken out changes nothing else');

    point_update($pdo, $userId, $b, ['lists' => [$habitat]]);
    check(listsOf($pdo, $b) === [$habitat], 'a find may leave its species list for none');

    point_update($pdo, $userId, $b, ['lists' => [$habitat, $plants, $fungi]]);
    check(listsOf($pdo, $b) === sorted($fungi, $habitat), 'two added at once: the first in the sidebar\'s order');

    echo "\nA double filing from before the rule:\n";
    $pdo->prepare('INSERT INTO map_point_lists (point_id, list_id) VALUES (?, ?)')->execute([$b, $lichens]);
    point_update($pdo, $userId, $b, ['title' => 'PRUEF b neu']);
    check(listsOf($pdo, $b) === sorted($fungi, $lichens, $habitat), 'a save without lists leaves it alone');

    point_update($pdo, $userId, $b, ['lists' => [$fungi, $lichens, $habitat, $burnt]]);
    check(listsOf($pdo, $b) === sorted($fungi, $lichens, $habitat, $burnt),
        'a save that adds only a plain list leaves it alone too');

    point_update($pdo, $userId, $b, ['lists' => [$fungi, $lichens, $habitat, $burnt, $plants]]);
    check(listsOf($pdo, $b) === sorted($plants, $habitat, $burnt), 'the first species list chosen anew ends it');

    echo "\nAn import that mentions a find again:\n";
    $speciesImport = list_create($pdo, $userId, ['name' => 'PRUEF Import Funde', 'is_species' => true]);
    $plainImport   = list_create($pdo, $userId, ['name' => 'PRUEF Import Orte']);

    takeout_list_add($pdo, $userId, $a, $speciesImport);
    check(listsOf($pdo, $a) === sorted($fungi, $habitat), 'the find stays in its own species list');

    takeout_list_add($pdo, $userId, $a, $plainImport);
    check(listsOf($pdo, $a) === sorted($fungi, $habitat, $plainImport), 'a plain import list is added as before');

    $c = point_create($pdo, $userId, ['lat' => 50.3, 'lon' => 8.3, 'title' => 'PRUEF c', 'lists' => [$habitat]]);
    takeout_list_add($pdo, $userId, $c, $speciesImport);
    check(listsOf($pdo, $c) === sorted($habitat, $speciesImport),
        'a point in no species list is laid into the import\'s');
} finally {
    $pdo->exec("DELETE pl FROM map_point_lists pl JOIN map_points p ON p.id = pl.point_id WHERE p.user_id = $userId");
    $pdo->exec("DELETE FROM map_points WHERE user_id = $userId");
    $pdo->exec("DELETE FROM map_lists WHERE user_id = $userId");
    $pdo->exec("DELETE FROM map_users WHERE id = $userId");
}

echo $failed === 0 ? "\nAll good.\n" : "\n$failed check(s) failed.\n";
exit($failed === 0 ? 0 : 1);
