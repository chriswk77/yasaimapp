<?php
/**
 * Tests the find book's comments as conversations in the chat (migration
 * 0219, includes/find_book_comments.php) and the place a find book shows.
 *
 *   php tests/find_book_chat.php        (from the project directory)
 *
 * WHAT IS TESTED HERE, and why exactly that:
 *
 *   THE ROOM IS THE OWNER'S ALONE. find_book_room() is the whole access
 *   check; every read, answer, release and deletion goes through it.
 *
 *   AN ANSWER IS PUBLIC, so it must never carry a mail address as its name,
 *   and it is refused where nobody would see it.
 *
 *   THE DOTS: a visitor's comment lights the bubble, a caught one only the
 *   quiet dot, one's own answer none.
 *
 *   THE PLACE: a level must never give away more digits of the sheet than
 *   it says — what went out is out.
 *
 * Everything happens in one transaction that is rolled back at the end.
 */

// @for includes/find_book_comments.php | find_book_
// @for includes/publication.php | publication_find_place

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

echo "How much of the place goes out:\n";
$p = ['country' => 'DE', 'region' => 'HE', 'municipality' => 'Musterdorf', 'mtb' => '5617', 'mtb_quadrant' => '321', 'lat' => '50.123456', 'lon' => '8.654321', 'district' => 'Oberdorf'];
$shown = [];
foreach (array_keys(FIND_BOOK_PLACE_LEVELS) as $level) {
    $place = publication_find_place($p, $level);
    $shown[$level] = ($place['mtb'] ?? '-') . '/' . ($place['quarter'] ?? '-') . ' ' . ($place['lat'] ?? '-');
}
check($shown === [1 => '-/- -', 2 => '-/- -', 3 => '5617/- -', 4 => '5617/3 -', 7 => '5617/32 -', 8 => '5617/321 -', 5 => '5617/3 50.12', 6 => '5617/321 50.123456'],
    'every level its digits, a coordinate only in the last two: ' . json_encode($shown, JSON_UNESCAPED_SLASHES));
check(publication_find_place(['mtb_quadrant' => '3'] + $p, 8)['quarter'] === '3', 'a point that knows only its quarter shows that');
check(publication_find_place(['country' => 'AT'] + $p, 8)['quarter'] === '', 'outside Germany no sheet');

if (!find_book_chat_ready($pdo)) {
    echo "  —     migration 0219 is not applied — the chat is unmeasured\n";
    echo $failed === 0 ? "All good.\n" : "$failed failed.\n";
    exit($failed === 0 ? 0 : 1);
}

$pdo->beginTransaction();
try {
    $copy = static function (string $table, array $row) use ($pdo): int {
        // What the table insists on and the test does not care about.
        foreach ($pdo->query("SHOW COLUMNS FROM $table")->fetchAll() as $c) {
            if (!isset($row[$c['Field']]) && $c['Null'] === 'NO' && $c['Default'] === null && !str_contains($c['Extra'], 'auto_increment')) {
                $row[$c['Field']] = match (true) {
                    str_starts_with($c['Type'], 'date') => date('Y-m-d H:i:s'),
                    str_starts_with($c['Type'], 'enum') => explode("'", $c['Type'])[1],
                    default => '1',
                };
            }
        }
        $pdo->prepare("INSERT INTO $table (" . implode(',', array_keys($row)) . ') VALUES (' . implode(',', array_fill(0, count($row), '?')) . ')')->execute(array_values($row));
        return (int) $pdo->lastInsertId();
    };
    $mail = 'bookchat-' . bin2hex(random_bytes(4)) . '@test.invalid';
    $users = [];
    foreach (['a', 'b'] as $who) {
        $users[$who] = $copy('map_users', ['email' => $who . $mail, 'password_hash' => 'x', 'first_name' => '', 'last_name' => '']);
    }
    $owner = $pdo->query('SELECT * FROM map_users WHERE id = ' . $users['a'])->fetch();
    $point = static fn(string $number): int => $copy('map_points', ['user_id' => $users['a'], 'title' => 'Amanita muscaria', 'find_number' => $number, 'lat' => 50.1, 'lon' => 8.6,
        'extra' => json_encode(['Bestimmungssicherheit' => 'makroskopisch sicher'])]);
    $find = $point('T 1');
    $package = ['package' => 'tafelbuch', 'name' => 'T', 'version' => '1', 'api' => [2], 'supports' => ['comments'], 'shows' => ['plates'], 'refresh' => 'pull.php?now=1'];
    $bookId = $copy('map_find_books', ['user_id' => $users['a'], 'site_url' => 'https://probe.example/', 'key_hash' => hash('sha256', $mail), 'created_at' => date('Y-m-d H:i:s'),
        'package' => json_encode($package), 'settings' => json_encode(['comments' => true, 'open_names' => true])]);
    $book = find_book_get($pdo, $users['a'], $bookId);

    echo "The rooms:\n";
    check(find_book_rooms($pdo, $users['a']) === [], 'no comment, no conversation');
    $first = find_book_comment_add($pdo, $book, $find, 'Anna', 'Schöner Fund!')['comment']['id'];
    $rooms = find_book_rooms($pdo, $users['a']);
    $key = "$bookId-$find";
    check(count($rooms) === 1 && $rooms[0]['key'] === $key && $rooms[0]['name'] === 'Fundbuch · Amanita muscaria' && $rooms[0]['personal'] === 1, 'a first comment opens one, named after the species, and lights the bubble');
    check(find_book_rooms($pdo, $users['b']) === [] && find_book_room($pdo, $users['b'], $key) === null, 'nobody else sees it or gets in');
    check(find_book_room($pdo, $users['a'], "$bookId-999999999") === null && find_book_room($pdo, $users['a'], "$key OR 1") === null, 'a made-up key opens nothing');

    $room = find_book_room($pdo, $users['a'], $key);
    find_book_room_seen($pdo, $room, $first);
    check(find_book_rooms($pdo, $users['a'])[0]['unread'] === 0, 'seen: the dot is out');
    $word = trim((string) array_key_first(find_book_comment_lists()));   // whatever stands first on the lists
    $held = find_book_comment_add($pdo, $book, $find, 'Bot', $word);
    $r = find_book_rooms($pdo, $users['a'])[0];
    check($held['caught'] && $r['unread'] === 1 && $r['personal'] === 0, 'a caught one lights the quiet dot only');
    $messages = find_book_room_messages($pdo, $users['a'], $room)['messages'];
    check(array_column($messages, 'kind') === ['chat', 'held'] && str_contains($messages[1]['reason'], $word) && $messages[0]['user_id'] === 0, 'the window gets both, the caught one with its reason');
    find_book_comment_release($pdo, $users['a'], $messages[1]['id']);
    check(find_book_room_comment($pdo, $users['a'], $room, $messages[1]['id'])['kind'] === 'chat', 'released, it is a comment like any other');

    $second = $point('T 2');
    find_book_comment_add($pdo, $book, $second, 'Ben', 'Auch schön');
    check(array_column(find_book_rooms($pdo, $users['a']), 'name') === ['Fundbuch · Amanita muscaria (T 2)', 'Fundbuch · Amanita muscaria (T 1)'], 'two finds of one species carry their numbers');

    echo "The answer:\n";
    $refused = static function (array $room, string $text) use ($pdo, $owner): ?string {
        try { find_book_answer($pdo, $owner, $room, $text); return null; } catch (InvalidArgumentException $e) { return $e->getMessage(); }
    };
    check(str_contains((string) $refused($room, 'Danke!'), 'nicht im Fundbuch'), 'refused while the find is not in the book');
    $now = date('Y-m-d H:i:s');
    $plateId = $copy('map_plates', ['user_id' => $users['a'], 'point_id' => $find, 'layout' => '{}']);
    $copy('map_plate_images', ['plate_id' => $plateId, 'page' => 1]);
    $copy('map_find_book_plates', ['book_id' => $bookId, 'plate_id' => $plateId, 'released_at' => $now]);
    $why = $refused($room, 'Danke! Siehe https://probe.example');
    $all = find_book_room_messages($pdo, $users['a'], $room)['messages'];
    $answer = end($all);
    check($why === null && $answer['user_id'] === $users['a'], 'taken once the find is shown — a link included' . ($why !== null ? ": $why" : ''));
    check($answer['display_name'] === 'Fundbuch', 'an account without a name does not print its mail address');
    $out = find_book_comments_for($pdo, $book, [$find])[$find];
    check(array_column($out, 'answer', 'id') === [$answer['id'] => true] && count($out) === 3, 'the list marks the answer and nothing else');
    check(find_book_rooms($pdo, $users['a'])[1]['unread'] + find_book_rooms($pdo, $users['a'])[0]['personal'] === 1, 'one\'s own answer lights no dot');
    check($refused($room, str_repeat('a', 2001)) !== null && $refused($room, " \n") !== null, 'too long or empty is refused');
    $off = $room;
    $off['book']['settings']['comments'] = false;
    check(str_contains((string) $refused($off, 'Danke'), 'ausgeschaltet'), 'refused where comments are off');

    echo "The homepage's door:\n";
    $clean = static fn(string $path): string => find_book_package_clean(['refresh' => $path] + $package)['refresh'];
    check($clean('pull.php?now=1') === 'pull.php?now=1' && $clean('a/b.php') === 'a/b.php', 'a path of its own is taken');
    check($clean('//evil.example/x') . $clean('https://evil.example') . $clean('../x') . $clean('@evil.example') . $clean("x\ny") === '', 'another host or a way up is not');
    check(find_book_refresh_url(find_book_get($pdo, $users['a'], $bookId)) === 'https://probe.example/pull.php?now=1', 'put behind the book\'s own address');
} finally {
    $pdo->rollBack();
}

echo $failed === 0 ? "All good.\n" : "$failed failed.\n";
exit($failed === 0 ? 0 : 1);
