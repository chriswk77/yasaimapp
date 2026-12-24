<?php
/**
 * Tests which finds the trash restores and removes (includes/trash_content.php).
 *
 *   php tests/trash.php
 *
 * WHY THIS TEST EXISTS. Rows and tick boxes of the trash share one form, so
 * a row's button always sends the ticked rows along. Until 24.12.2026 the
 * ticks were read first: „Endgültig" at one row removed the TICKED finds,
 * for good, while the question had named the row's own. Two halves hold it
 * now, and both are looked at here: the processing (`id` outranks `ids[]`),
 * and the page (only a row's button sends an `id`, the bulk buttons none).
 *
 * It really removes, so it works on finds of its own in ben's demo account
 * and needs the demodata fixture. Everything created is removed again.
 */

declare(strict_types=1);

if (PHP_SAPI !== 'cli') {
    http_response_code(404);
    exit;
}

require __DIR__ . '/../includes/bootstrap.php';
require_once PROJECT_PATH . '/includes/page.php';
require_once PROJECT_PATH . '/includes/trash_content.php';

$failed = 0;
function check(bool $b, string $what): void
{
    global $failed;
    echo '  ', $b ? 'ok    ' : 'FAIL  ', $what, "\n";
    if (!$b) $failed++;
}

$ben = (int) $pdo->query("SELECT id FROM map_users WHERE email = 'ben@demo.local'")->fetchColumn();
if (!$ben) {
    echo "The demodata fixture is missing — run php admin/demodata.php --new first.\n";
    exit(1);
}
$_SESSION = ['user_id' => $ben, 'csrf' => 'trash-test'];

/** A fresh find of ben's, already in the trash. */
$make = static function (string $title) use ($pdo, $ben): int {
    $pdo->prepare('INSERT INTO map_points (user_id, lat, lon, title, created_at, updated_at, deleted_at)
                   VALUES (?, 51.3, 9.9, ?, NOW(), NOW(), NOW())')->execute([$ben, "Papierkorbtest $title"]);
    return (int) $pdo->lastInsertId();
};
/** What became of the finds: t(rash), a(live), g(one) — one letter each. */
$fate = static function (int ...$ids) use ($pdo): string {
    $out = '';
    foreach ($ids as $id) {
        $q = $pdo->prepare('SELECT IF(deleted_at IS NULL, "a", "t") FROM map_points WHERE id = ?');
        $q->execute([$id]);
        $out .= $q->fetchColumn() ?: 'g';
    }
    return $out;
};
/** One submit of the form, as the browser sends it. */
$send = static function (array $fields) use ($pdo, $ben): ?array {
    $_SERVER['REQUEST_METHOD'] = 'POST';
    $_POST = ['csrf' => 'trash-test', 'section' => 'trash'] + $fields;
    return trash_process($pdo, $ben);
};

try {
    echo "\nWhich finds a submit means\n\n";
    check(trash_ids(['id' => '7', 'ids' => ['1', '2']]) === [7], 'the row\'s button outranks the ticks');
    check(trash_ids(['ids' => ['1', '2', '2']]) === [1, 2], 'without an id the ticks count, each once');
    check(trash_ids(['id' => '7']) === [7], 'a row\'s button with nothing ticked');
    check(trash_ids(['id' => '', 'ids' => ['1']]) === [], 'an empty id means nothing, not the ticks');
    check(trash_ids(['id' => ['7'], 'ids' => ['1']]) === [], 'an id that is no number neither');
    check(trash_ids([]) === [], 'nothing sent, nothing meant');

    echo "\nA row's button while other rows are ticked\n\n";
    [$a, $b, $c] = [$make('A'), $make('B'), $make('C')];
    $r = $send(['ids' => [(string) $a, (string) $b], 'id' => (string) $c, 'action' => 'purge']);
    check($fate($a, $b, $c) === 'ttg', '„Endgültig" removes the row\'s own find and leaves the ticked ones');
    check(($r[0] ?? '') === 'success' && $r[1] === t('Punkt endgültig entfernt.'), 'and says it was one');
    $c = $make('C');
    $send(['ids' => [(string) $a, (string) $b], 'id' => (string) $c, 'action' => 'restore']);
    check($fate($a, $b, $c) === 'tta', '„Zurückholen" brings back the row\'s own find and leaves the ticked ones');

    echo "\nThe bulk buttons\n\n";
    [$d, $e, $f] = [$make('D'), $make('E'), $make('F')];
    $r = $send(['ids' => [(string) $a, (string) $b], 'action' => 'restore']);
    check($fate($a, $b, $d, $e, $f) === 'aattt', '„Ausgewählte zurückholen" brings back exactly the ticked ones');
    check(($r[1] ?? '') === t('%d Punkte zurückgeholt.', 2), 'and counts them');
    $r = $send(['ids' => [(string) $d, (string) $e], 'action' => 'purge']);
    check($fate($d, $e, $f) === 'ggt', '„Ausgewählte endgültig entfernen" removes exactly the ticked ones');
    check(($r[1] ?? '') === t('%d Punkte endgültig entfernt.', 2), 'and counts them');

    echo "\nWhat the page can send\n\n";
    ob_start();
    trash_render($pdo, $ben, null);
    $html = (string) ob_get_clean();
    $doc = new DOMDocument();
    @$doc->loadHTML('<?xml encoding="utf-8"?>' . $html);
    $x = new DOMXPath($doc);
    $count = static fn(string $path): int => $x->query($path)->length;
    check($count("//*[@id='bulk-bar']//button[@type='submit']") === 2, 'the bulk bar has its two buttons');
    check($count("//*[@id='bulk-bar']//button[@name]") === 0, 'and neither of them carries a name');
    check($count("//form[@id='bulk-form']//button[@name='id' and @value='$f']") === 2, 'a row\'s two buttons carry its id');
    check($count("//form[@id='bulk-form']//*[@name='id' and not(self::button)]") === 0,
        'nothing else in the form is called id — it would travel with every bulk action');
    check(!preg_match('/\.name\s*=\s*[\'"]id[\'"]/', $html), 'and the script hangs no such field in');
} finally {
    $pdo->prepare("DELETE FROM map_points WHERE user_id = ? AND title LIKE 'Papierkorbtest %'")->execute([$ben]);
}

echo $failed === 0 ? "\nAll good.\n" : "\n$failed check(s) failed.\n";
exit($failed === 0 ? 0 : 1);
