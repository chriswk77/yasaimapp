<?php
/**
 * Tests the fixed species lists — one per species group and account.
 *
 *   php tests/list_packages.php        (from the project directory)
 *
 * WHAT IS TESTED HERE, and why exactly that:
 *
 *   includes/list_packages.php and its doors in data.php (migration 0216,
 *   decided 04. and 17.12.2026). The rule has three sentences, and each
 *   has a way to break without anybody noticing:
 *
 *   - AN ACCOUNT HAS EACH PACKAGE ONCE. Asked for twice, the list that
 *     stands is the answer; and where two requests get past that look at
 *     the same moment, the unique key decides — so the key is tried
 *     directly, behind the function's back.
 *   - WHAT IS FIXED STAYS FIXED, WITHOUT AN ERROR. The list window sends
 *     everything it holds with every save. A name it never touched must
 *     not cost it the colour it did change — so one call carries both, and
 *     the colour has to arrive while the name stays.
 *   - A PACKAGE WITH FINDS STAYS ON; an empty one goes, gives its key back
 *     and can come again. A find in the trash is no find here — otherwise
 *     nobody could ever switch off what he once used.
 *
 *   And the old kind: no list BECOMES a species list any more, while one
 *   that is — an import's, another installation's own — keeps working and
 *   can still be made plain. That half runs before the migration too.
 *
 * Everything created is removed again at the end.
 */

declare(strict_types=1);

if (PHP_SAPI !== 'cli') {
    http_response_code(404);
    exit;
}

require_once __DIR__ . '/../includes/bootstrap.php';
require_once __DIR__ . '/../includes/auth.php';
require_once __DIR__ . '/../includes/data.php';

$failed = 0;
function check(bool $b, string $what): void
{
    global $failed;
    if ($b) { echo "  ok    $what\n"; } else { $failed++; echo "  FAILED: $what\n"; }
}

/** One list row as the browser gets it. */
function listRow(PDO $pdo, int $userId, int $listId): ?array
{
    foreach (lists_load($pdo, $userId) as $l) {
        if ($l['id'] === $listId) {
            return $l;
        }
    }
    return null;
}

if (!column_exists($pdo, 'map_lists', 'is_species')) {
    echo "  (skipped — the schema knows no species lists)\n\n";
    exit(0);
}

$pdo->prepare("INSERT INTO map_users (email, password_hash, first_name, last_name, role, created_at)
               VALUES ('pruef-paket@pruefung.local', '', 'PRUEF', 'Paket', 'user', NOW())")->execute();
$userId = (int) $pdo->lastInsertId();
$born   = 0;

try {
    // ---------------------------------------------------------------------
    echo "The old kind — whatever the schema\n";

    $plain = list_create($pdo, $userId, ['name' => 'PRUEF Wegmarken']);
    list_update($pdo, $userId, $plain, ['is_species' => true, 'color' => '#123456']);
    $row = listRow($pdo, $userId, $plain);
    check($row['is_species'] === false, 'no list becomes a species list any more');
    check($row['color'] === '#123456', '… and the colour sent along with the flag is kept');

    $old = list_create($pdo, $userId, ['name' => 'PRUEF Import', 'is_species' => true]);
    list_update($pdo, $userId, $old, ['is_species' => true, 'name' => 'PRUEF Import 2']);
    $row = listRow($pdo, $userId, $old);
    check($row['is_species'] === true && $row['name'] === 'PRUEF Import 2',
        'a species list of the old kind stays one and keeps its own name');
    list_update($pdo, $userId, $old, ['is_species' => false]);
    check(listRow($pdo, $userId, $old)['is_species'] === false, '… and can still be made a plain list');

    if (!list_packages_ready($pdo)) {
        $birds = list_create($pdo, $userId, ['package' => 'birds']);
        $row = listRow($pdo, $userId, $birds);
        check($row['name'] === 'Vögel' && $row['is_species'] === true,
            'before 0216 a package is born as a species list of its group, the old way');
        echo "  (the rest skipped — migration 0216 has not run)\n";
    } else {
        // -----------------------------------------------------------------
        echo "\nSwitching on\n";

        $birds = list_package_on($pdo, $userId, 'birds');
        $row   = listRow($pdo, $userId, $birds);
        check($row['package'] === 'birds' && $row['name'] === 'Vögel', 'the list is called like its group');
        check($row['is_species'] === true && $row['species_groups'] === ['birds'],
            'it is a species list of exactly its group');
        check($row['color'] === species_group_color('birds') && $row['symbol'] === species_group_shape('birds'),
            'it starts in the group\'s colour and shape');
        check(list_package_on($pdo, $userId, 'birds') === $birds, 'switched on twice, it is the same list');
        check(list_create($pdo, $userId, ['package' => 'birds', 'color' => '#000000']) === $birds,
            'list_create asked for a package that stands answers with it');

        $threw = false;
        try {
            list_package_on($pdo, $userId, 'dragons');
        } catch (InvalidArgumentException) {
            $threw = true;
        }
        check($threw, 'a group that does not exist is refused');

        /* Behind the function's back: the second row of the same package.
           This is what two devices at the same moment would write. */
        $twin = list_create($pdo, $userId, ['name' => 'PRUEF Zwilling']);
        $code = '';
        try {
            $pdo->prepare('UPDATE map_lists SET package = ? WHERE id = ?')->execute(['birds', $twin]);
        } catch (PDOException $e) {
            $code = (string) $e->getCode();
        }
        check($code === '23000', 'the key refuses a second list of the same package');
        list_delete($pdo, $userId, $twin);

        // -----------------------------------------------------------------
        echo "\nWhat is fixed\n";

        list_update($pdo, $userId, $birds, [
            'name' => 'PRUEF Meine Vogelwelt', 'is_species' => false, 'species_groups' => ['fish'], 'color' => '#abcdef',
        ]);
        $row = listRow($pdo, $userId, $birds);
        check($row['name'] === 'Vögel', 'a package keeps its name');
        check($row['is_species'] === true && $row['species_groups'] === ['birds'], '… its flag and its group');
        check($row['color'] === '#abcdef', '… and the colour sent in the same save arrives');
        check(list_package_of($pdo, $userId, $birds) === 'birds' && list_package_of($pdo, $userId, $plain) === null,
            'list_package_of tells a package from a plain list');

        // -----------------------------------------------------------------
        echo "\nWhere a new one goes\n";

        $folder = folder_create($pdo, $userId, ['name' => 'PRUEF Mappe']);
        list_update($pdo, $userId, $birds, ['folder_id' => $folder]);
        $fish = list_package_on($pdo, $userId, 'fish');
        check(listRow($pdo, $userId, $fish)['folder_id'] === $folder,
            'into the Mappe the other packages lie in');
        list_update($pdo, $userId, $fish, ['folder_id' => null]);
        $frogs = list_package_on($pdo, $userId, 'amphibians');
        check(listRow($pdo, $userId, $frogs)['folder_id'] === null,
            'loose, as soon as the packages lie in more than one place');

        // -----------------------------------------------------------------
        echo "\nSwitching off\n";

        $point = point_create($pdo, $userId, [
            'title' => 'PRUEF Buteo buteo', 'lat' => 50.1, 'lon' => 8.2, 'lists' => [$birds],
        ]);
        $done = list_packages_set($pdo, $userId, ['fish']);
        check($done['kept'] === ['birds'], 'a package that holds a find stays on, and is named');
        check($done['off'] === ['amphibians'], 'an empty one goes in the same save');
        check(isset(list_packages_of($pdo, $userId)['birds']), '… and the one with the find still stands');
        check(str_contains(list_packages_message($done), 'Vögel') && str_contains(list_packages_message($done), 'Amphibien'),
            'the answer names both by their group');

        $threw = false;
        try {
            list_delete($pdo, $userId, $birds);
        } catch (InvalidArgumentException) {
            $threw = true;
        }
        check($threw, 'deleting it by hand is refused as well');

        point_delete($pdo, $userId, $point);
        $done = list_packages_set($pdo, $userId, ['fish']);
        check($done['off'] === ['birds'], 'with its find in the trash it goes');
        $stmt = $pdo->prepare('SELECT package, deleted_at IS NOT NULL FROM map_lists WHERE id = ?');
        $stmt->execute([$birds]);
        check($stmt->fetch(PDO::FETCH_NUM) === [null, 1], 'the deleted list gave its key back');

        $again = list_package_on($pdo, $userId, 'birds');
        check($again !== $birds && listRow($pdo, $userId, $again)['package'] === 'birds',
            'and the package can be switched on again — a new list');
        check(list_packages_message(['on' => [], 'off' => [], 'kept' => []]) === t('Nichts geändert.'),
            'a save that changed nothing says so');

        // -----------------------------------------------------------------
        echo "\nA new account\n";

        $born = account_create('pruef-paket-neu@pruefung.local', 'PRUEF-' . bin2hex(random_bytes(8)),
            ['first_name' => 'PRUEF', 'last_name' => 'Neu'], null);
        $start = list_packages_of($pdo, $born);
        $keys  = array_keys($start);
        sort($keys);
        check($keys === ['fungi', 'lichens', 'plants'], 'it starts with Pilze, Flechten and Pflanzen as its packages');
        $names = [];
        foreach (lists_load($pdo, $born) as $l) {
            $names[$l['package'] ?? ''] = $l['name'];
        }
        check(($names['fungi'] ?? '') === 'Pilze' && ($names['lichens'] ?? '') === 'Flechten'
            && ($names['plants'] ?? '') === 'Pflanzen', '… each under its group\'s name');
    }
} finally {
    foreach (array_filter([$userId, $born]) as $id) {
        $pdo->exec("DELETE pl FROM map_point_lists pl JOIN map_points p ON p.id = pl.point_id WHERE p.user_id = $id");
        $pdo->exec("DELETE FROM map_points WHERE user_id = $id");
        $pdo->exec("DELETE FROM map_lists WHERE user_id = $id");
        if (table_exists($pdo, 'map_list_folders')) {
            $pdo->exec("DELETE FROM map_list_folders WHERE user_id = $id");
        }
        $pdo->exec("DELETE FROM map_users WHERE id = $id");
    }
}

echo $failed === 0 ? "\nAll good.\n" : "\n$failed check(s) failed.\n";
exit($failed === 0 ? 0 : 1);
