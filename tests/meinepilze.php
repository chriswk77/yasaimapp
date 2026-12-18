<?php
/**
 * Tests the import from the "Meine Pilze" app.
 *
 *   php tests/meinepilze.php        (from the project directory)
 *
 * WHAT IS TESTED HERE, and why exactly that:
 *
 *   THE ENCODING. The app writes Windows-1252 — "Schleimrübling" would
 *   otherwise become character salad, silently, in the middle of the
 *   notes.
 *
 *   THE NUMBER AND TIME FORMAT: comma coordinates, two-digit years. Both
 *   look harmless and are exactly the kind of detail on which an import
 *   would silently push all points to 0° or into the year 1924.
 *
 *   THE NAME REFERENCE, also for synonyms: Hymenopellis radicata stands
 *   in the DGFM as a synonym (taxnr ≠ sipnr) — before the extension of
 *   species_reference(), of all things the app's sample record would have got
 *   no reference.
 *
 *   And as with the Takeout: the dry run writes nothing, importing twice
 *   doubles nothing.
 *
 *   THE IMPORT LIST IS A PLAIN LIST, AND THE FINDS BECOME FINDS AFTERWARDS
 *   (step 4 of the list rebuild, decided 17.12.2026): what waits for the
 *   question „Sind das Funde?", what laying into a fixed species list
 *   does to a find — both lists, the name linked — and what it leaves
 *   alone: a find somebody has filed by hand, and the clock that stops a
 *   long run.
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
require_once __DIR__ . '/../includes/meinepilze.php';
require_once __DIR__ . '/../includes/point_species.php';

$failed = 0;
function check(bool $b, string $what): void
{
    global $failed;
    if ($b) { echo "  ok    $what\n"; } else { $failed++; echo "  FAILED: $what\n"; }
}

$pdo->prepare(
    "INSERT INTO map_users (email, password_hash, first_name, last_name, role, created_at)
     VALUES ('pruef-fungi@pruefung.local', '', 'PRUEF', 'Pilze', 'user', NOW())"
)->execute();
$userId = (int) $pdo->lastInsertId();

// A file as the app writes it: Windows-1252, semicolons, comma
// coordinates, two-digit year. The first record is the real sample find
// (DGFM synonym), the second an invented name, the third without
// coordinates, the fourth a blank line without a species name.
$csvPath = tempnam(sys_get_temp_dir(), 'pruef-fungi-') . '.csv';
$content =
    "Datum;Zeit;RefNr;Wiss.Name;Autor;Deut.Name;Finder;Bestimmer;Bemerkung;Breitengrad;Laengengrad;Genauigkeit;MTB\n"
  . "08.09.24;11:17:28;2524;Hymenopellis radicata;(Relhan 1786) R.H. Petersen 2010;Wurzelnder Schleimrübling;;;Bei der alten Eiche;50,169729;8,227692;5;MTB5815 Q1 MF9\n"
  . "09.09.24;;2525;PRUEF Fantasius nonexistens;;;Bruno;Anna;Übergangsmoor;50,2;8,3;12;\n"
  . "10.09.24;09:00:00;2526;Amanita muscaria;;;;;;;;;\n"
  . ";;;;;;;;;;;;\n";
file_put_contents($csvPath, mb_convert_encoding($content, 'Windows-1252', 'UTF-8'));

try {
    echo "Reading:\n";
    $data = pilze_read($csvPath);
    check(count($data['points']) === 2 && count($data['withoutPosition']) === 1,
        'two usable finds, one without coordinates');

    $first = $data['points'][0];
    check($first['title'] === 'Hymenopellis radicata'
          && $first['found_at'] === '2024-09-08 11:17:28',
        'two-digit year and time of day yield the find timestamp');
    check(abs($first['lat'] - 50.169729) < 1e-6 && abs($first['lon'] - 8.227692) < 1e-6,
        'comma coordinates have become numbers');
    check($first['accuracy_m'] === 5, 'the accuracy comes along in metres');
    check($first['note'] === 'Bei der alten Eiche',
        'the remark becomes the note — despite Windows-1252 in the file');

    $second = $data['points'][1];
    check($second['note'] === 'Übergangsmoor'
          && $second['finder'] === 'Bruno' && $second['bestimmer'] === 'Anna',
        'Finder and Bestimmer are their own entries, the note stays the remark — umlauts intact');
    check($second['found_at'] === '2024-09-09 00:00:00',
        'without a time of day it stays at the start of the day');

    echo "Name reference:\n";
    check(species_reference($pdo, 'Hymenopellis radicata', 'fungi') !== null,
        'the DGFM synonym gets its reference — the extension of species_reference takes effect');

    /* SOMEBODY ELSE'S FIND WAITS FOR ITS TICK (import_screen, 25./26.09.2026):
       the second find names „Bruno" as finder, and the account is „PRUEF
       Pilze" — without the tick it stays out, and the preview's table
       names it as „Anderer Finder" with its finder. The tick is the
       entry's place in the file, as the table sends it. */
    echo "Somebody else's find:\n";
    $held = pilze_import($pdo, $userId, $data, false);
    $chris = array_values(array_filter($held['screen']['rows'],
        static fn(array $r): bool => in_array('finder', $r['kinds'], true) && $r['finder'] === 'Bruno'));
    check($held['created'] === 1 && count($chris) === 1,
        'a find by someone else stays out until it is ticked, and the table names its finder');
    $take = ['take' => array_map(static fn(array $r): string => (string) $r['i'], $chris)];

    echo "Dry run:\n";
    $plan = pilze_import($pdo, $userId, $data, false, null, $take);
    check($plan['created'] === 2 && str_starts_with($plan['import'], 'Import '),
        'two finds announced, into an import list of their own');
    check(count($plan['withoutReference']) === 1
          && $plan['withoutReference'][0]['title'] === 'PRUEF Fantasius nonexistens',
        'the invented name already appears in the preview as "without name reference"');
    $points = (int) $pdo->query("SELECT COUNT(*) FROM map_points WHERE user_id = $userId")->fetchColumn();
    check($points === 0, 'the dry run wrote nothing');

    echo "Importing:\n";
    $run = pilze_import($pdo, $userId, $data, true, null, $take);
    check($run['created'] === 2, 'the real run does what the dry run announced');

    $list = $pdo->query(
        "SELECT id, is_species FROM map_lists WHERE user_id = $userId
          AND name = " . $pdo->quote($run['import'])
    )->fetch();
    check($list !== false && (int) $list['is_species'] === 0,
        'the import list is there and is a plain list — an import decides nothing about what its points are');

    $find = $pdo->query(
        "SELECT id, found_at, accuracy_m, extra, extra_species
           FROM map_points WHERE user_id = $userId AND title = 'Hymenopellis radicata'"
    )->fetch();
    check($find['found_at'] === '2024-09-08 11:17:28' && (int) $find['accuracy_m'] === 5,
        'find time and accuracy sit on the point');
    check(!array_key_exists('', json_decode((string) $find['extra'] ?: '{}', true)),
        'the empty field name stays out of the extra block');
    $titleReference = static function (int $pointId) use ($pdo): string {
        $references = json_decode((string) $pdo->query(
            "SELECT extra_species FROM map_points WHERE id = $pointId")->fetchColumn(), true);
        return (string) ($references['']['Hymenopellis radicata'] ?? '');
    };
    $species = $pdo->prepare("SELECT source, identifier, genus FROM map_point_species WHERE point_id = ? AND field = ''");
    $species->execute([(int) $find['id']]);
    check($titleReference((int) $find['id']) === '' && $species->fetch() === false,
        'in the plain import list the title is no species yet — no reference, no row in the species table');

    /* „SIND DAS FUNDE?" — the window after the import, here its two
       functions. Needs the fixed species lists of migration 0216: they
       are the answers. */
    require_once __DIR__ . '/../includes/imports.php';
    $firstImport = (int) $run['import_id'];
    if (!list_packages_ready($pdo)) {
        echo "  skip  „Sind das Funde?\" — the fixed species lists need migration 0216\n";
    } else {
        echo "Sind das Funde?\n";
        check(import_species_waiting($pdo, $userId) === [$firstImport => 2],
            'both finds of the import wait for the question');
        $pilze    = list_package_on($pdo, $userId, 'fungi');
        $flechten = list_package_on($pdo, $userId, 'lichens');

        // Filed by hand in the meantime: the invented name goes to „Flechten".
        $second = (int) $pdo->query(
            "SELECT id FROM map_points WHERE user_id = $userId AND title = 'PRUEF Fantasius nonexistens'")->fetchColumn();
        point_update($pdo, $userId, $second, ['lists' => [(int) $list['id'], $flechten]]);
        check(import_species_waiting($pdo, $userId) === [$firstImport => 1],
            'a find laid into a species list by hand no longer waits');

        try {
            import_species_lay($pdo, $userId, $firstImport, (int) $list['id']);
            check(false, 'a plain list is no answer to the question');
        } catch (InvalidArgumentException) {
            check(true, 'a plain list is no answer to the question');
        }

        $done = import_species_lay($pdo, $userId, $firstImport, $pilze);
        check($done === ['laid' => 1, 'left' => 0, 'list' => 'Pilze'],
            'laying in takes the one find that waited, and says where it went');
        $in = static fn(int $pointId): array => array_map('intval', $pdo->query(
            "SELECT list_id FROM map_point_lists WHERE point_id = $pointId ORDER BY list_id")->fetchAll(PDO::FETCH_COLUMN));
        $both = [(int) $list['id'], $pilze];
        sort($both);
        check($in((int) $find['id']) === $both,
            'the find lies in „Pilze" AND still in the import list');
        $hand = [(int) $list['id'], $flechten];
        sort($hand);
        check($in($second) === $hand,
            'the find filed by hand stays in „Flechten" — the answer does not move it');

        check(str_starts_with($titleReference((int) $find['id']), 'fungi:'),
            'now the title carries its name reference');
        $species->execute([(int) $find['id']]);
        $row = $species->fetch();
        check($row !== false && $row['source'] === 'fungi' && $row['identifier'] !== ''
              && $row['genus'] === 'Hymenopellis',
            'and the species table knows source, identifier and genus of the find');

        check(import_species_waiting($pdo, $userId) === [],
            'nothing waits any more');
        check(import_species_lay($pdo, $userId, $firstImport, $pilze)['laid'] === 0,
            'asked again, the answer does nothing a second time');
        check(import_species_message(['laid' => 0, 'left' => 0, 'list' => 'Pilze']) !== '',
            'and says so');
    }

    echo "Finder and Bestimmer sit in the find fields:\n";
    $extra = json_decode((string) $find['extra'] ?: '{}', true);
    check(($extra['Finder'] ?? null) === 'PRUEF Pilze',
        'an empty Finder becomes the importing user, with first and last name — not the login handle');
    $secondFind = $pdo->query(
        "SELECT extra, note FROM map_points WHERE user_id = $userId AND title = 'PRUEF Fantasius nonexistens'"
    )->fetch();
    $extra2 = json_decode((string) $secondFind['extra'], true);
    check(($extra2['Finder'] ?? null) === 'Bruno' && ($extra2['Bestimmer'] ?? null) === 'Anna',
        'Finder and Bestimmer from the file sit in the find fields — a ticked find keeps its finder');
    check($secondFind['note'] === 'Übergangsmoor',
        'the note carries nothing but the remark any more');

    echo "Once more — nothing doubles, this time with a chosen name:\n";
    $run2 = pilze_import($pdo, $userId, $data, true, 'PRUEF Altbestand vom Handy');
    check($run2['created'] === 0 && $run2['assigned'] === 2,
        'the same export a second time creates nothing');
    check($run2['import'] === 'PRUEF Altbestand vom Handy',
        'the chosen name replaces the date scheme');
    check((int) $pdo->query(
        "SELECT COUNT(*) FROM map_lists WHERE user_id = $userId
          AND name = 'PRUEF Altbestand vom Handy' AND deleted_at IS NULL"
    )->fetchColumn() === 1, 'the import list is called that too');

    echo "Renaming:\n";
    require_once __DIR__ . '/../includes/imports.php';
    $secondId = (int) $pdo->query(
        "SELECT id FROM map_imports WHERE user_id = $userId ORDER BY id DESC LIMIT 1"
    )->fetchColumn();
    import_rename($pdo, $userId, $secondId, 'PRUEF Umbenannt');
    check($pdo->query("SELECT name FROM map_imports WHERE id = $secondId")->fetchColumn() === 'PRUEF Umbenannt'
          && (int) $pdo->query("SELECT COUNT(*) FROM map_lists WHERE user_id = $userId
              AND name = 'PRUEF Umbenannt' AND deleted_at IS NULL")->fetchColumn() === 1,
        'renaming drags row and list along together');

    /* THE CLOCK STOPS A LONG RUN, and the next one goes on where it
       stopped: twenty-five more points under the second import, and no
       time at all — one portion of twenty is laid in, five are left. */
    if (list_packages_ready($pdo)) {
        echo "A long run in portions:\n";
        $secondList = (int) $pdo->query(
            "SELECT list_id FROM map_imports WHERE id = $secondId")->fetchColumn();
        for ($n = 0; $n < 25; $n++) {
            point_create($pdo, $userId, ['lat' => 50.3 + $n / 1000, 'lon' => 8.4, 'title' => 'PRUEF Reihe ' . $n,
                'found_at' => null, 'import_id' => $secondId, 'lists' => [$secondList]]);
        }
        $done = import_species_lay($pdo, $userId, $secondId, $pilze, 0.0);
        check($done['laid'] === 20 && $done['left'] === 5,
            'out of time after the first portion: twenty laid in, five left — ' . json_encode($done));
        check(import_species_waiting($pdo, $userId) === [$secondId => 5],
            'the five still wait');
        /* AND THE WINDOW COMES UP AGAIN WITH THE SAME LIST — what the
           import tab draws for a run the clock stopped (the apply case
           hands it the import and the list). The other species list
           stands there unchosen. */
        require_once __DIR__ . '/../includes/import_content.php';
        ob_start();
        $drawn  = import_species_windows($pdo, $userId, '#import', $secondId, $pilze);
        $window = (string) ob_get_clean();
        check($drawn === [$secondId => 5]
              && str_contains($window, 'id="import-species-' . $secondId . '" data-open-at-load')
              && str_contains($window, 'name="list" value="' . $pilze . '" checked')
              && str_contains($window, 'name="list" value="' . $flechten . '">'),
            'the window for the five opens by itself, „Pilze" chosen, „Flechten" beside it');
        $done = import_species_lay($pdo, $userId, $secondId, $pilze);
        check($done['laid'] === 5 && $done['left'] === 0,
            'the next run takes exactly those five');
    }

    echo "Undoing:\n";
    /* AN IMPORT FROM BEFORE 17.12.2026 CARRIES is_species ON ITS LIST —
       exactly that once made the undo fail: list_delete() protects
       species lists, and the protection stood in the way of its own
       clean-up. New imports are plain lists; the flag is set by hand
       here, so the test keeps pinning the old case down. The two finds of
       the FIRST import still live and hang in this list as assigned. */
    require_once __DIR__ . '/../includes/imports.php';
    $pdo->exec("UPDATE map_lists SET is_species = 1 WHERE user_id = $userId AND name = 'PRUEF Umbenannt'");
    $before = (int) $pdo->query(
        "SELECT COUNT(*) FROM map_points WHERE user_id = $userId AND import_id = $secondId AND deleted_at IS NULL")->fetchColumn();
    check(import_remove($pdo, $userId, $secondId) === $before
          && (int) $pdo->query("SELECT COUNT(*) FROM map_lists WHERE user_id = $userId
              AND name = 'PRUEF Umbenannt' AND deleted_at IS NULL")->fetchColumn() === 0,
        'an old import with a species list is taken back — despite the species flag and the finds assigned to it');
    if (list_packages_ready($pdo)) {
        check(list_package_of($pdo, $userId, $pilze) === 'fungi',
            'and „Pilze" stands as before: taking an import back never touches a fixed species list');
    }

    /* A FIXED SPECIES LIST LAID INTO AN IMPORT'S MAPPE BY HAND steps out
       when the import is taken back — it was never the import's. */
    if (list_packages_ready($pdo) && folders_exist($pdo) && column_exists($pdo, 'map_imports', 'folder_id')) {
        $several = import_create($pdo, $userId, 'kml', desiredName: 'PRUEF Mappe', several: true);
        $leaf = import_list($pdo, $userId, $several, 'PRUEF Blatt', '#8a6b3a');
        list_update($pdo, $userId, $flechten, ['folder_id' => $several['folder_id']]);
        import_remove($pdo, $userId, $several['id']);
        $kept = $pdo->query("SELECT folder_id, deleted_at FROM map_lists WHERE id = $flechten")->fetch();
        check($kept['deleted_at'] === null && $kept['folder_id'] === null
              && list_package_of($pdo, $userId, $flechten) === 'lichens',
            '„Flechten" in the import\'s Mappe steps out and stays, with its find');
        check((int) $pdo->query("SELECT COUNT(*) FROM map_lists WHERE id = $leaf AND deleted_at IS NULL")->fetchColumn() === 0,
            'the import\'s own list goes with it');
    }

    $firstId = (int) $pdo->query(
        "SELECT id FROM map_imports WHERE user_id = $userId ORDER BY id LIMIT 1"
    )->fetchColumn();
    /* THE ARCHIVE IS GONE (the decision, 25.08.2026): nothing is
       kept beside an import any more. What the cleanup must still do is
       take along what OLDER versions left lying there — so the file is
       placed by hand here, exactly as it would be found on a server that
       imported before this day. */
    $leftover = import_archive_path($firstId);
    if (!is_dir(dirname($leftover))) {
        mkdir(dirname($leftover), 0775, true);
    }
    file_put_contents($leftover, 'Originaldatei von früher');

    $inTrash = import_remove($pdo, $userId, $firstId);
    check($inTrash === 2, 'undoing puts both finds into the trash');
    check((int) $pdo->query(
        "SELECT COUNT(*) FROM map_lists WHERE user_id = $userId AND deleted_at IS NULL AND id = " . (int) $list['id']
    )->fetchColumn() === 0, 'the import list is gone');
    check(!is_file(import_archive_path($firstId)),
        'an archive file from before still goes when the import is taken back');
} finally {
    @unlink($csvPath);
    // Points, lists, species rows go with the account via ON DELETE CASCADE.
    $pdo->exec("DELETE FROM map_users WHERE id = $userId");
}

echo $failed === 0 ? "\nAll good.\n" : "\n$failed check(s) failed.\n";
exit($failed === 0 ? 0 : 1);
