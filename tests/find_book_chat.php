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
$p = ['country' => 'DE', 'region' => 'HES', 'municipality' => 'Musterdorf', 'mtb' => '5617', 'mtb_quadrant' => '321', 'lat' => '50.123456', 'lon' => '8.654321', 'district' => 'Oberdorf'];
$p += ['locality' => 'Goldgrund'];
$out = static fn(int $area, ?int $sheet, bool $coordinate): string => json_encode(publication_find_place($p, compact('area', 'sheet', 'coordinate')), JSON_UNESCAPED_UNICODE);
check($out(0, null, false) === '[]', 'everything off: nothing goes out');
check($out(1, null, false) === '{"country":"Deutschland","state":"Hessen"}', 'the state alone');
check($out(4, null, false) === '{"country":"Deutschland","state":"Hessen","municipality":"Musterdorf","district":"Oberdorf","locality":"Goldgrund"}', 'down to the Ortslage, and no sheet with it');
check(!str_contains($out(2, null, false), 'Oberdorf') && !str_contains($out(3, null, false), 'Goldgrund'), 'each step keeps the finer ones back');
check([$out(0, 0, false), $out(0, 1, false), $out(0, 2, false), $out(0, 3, false)]
    === ['{"mtb":"5617"}', '{"mtb":"5617","quarter":"3"}', '{"mtb":"5617","quarter":"32"}', '{"mtb":"5617","quarter":"321"}'], 'the sheet alone, with its digits');
check($out(0, null, true) === '{"lat":50.123456,"lon":8.654321}', 'the coordinate alone, exact');
$sixteenth = ['area' => 0, 'sheet' => 3, 'coordinate' => false];
check(publication_find_place(['mtb_quadrant' => '3'] + $p, $sixteenth)['quarter'] === '3', 'a point that knows only its quadrant shows that');
check(publication_find_place(['country' => 'AT'] + $p, $sixteenth) === ['mtb' => '', 'quarter' => ''], 'outside Germany no sheet');
$old = array_map(static fn(int $step): string => implode('/', array_map(static fn($v): string => json_encode($v), find_book_place($step))), [1, 2, 3, 4, 7, 8, 5, 6]);
check($old === ['1/null/false', '2/null/false', '2/0/false', '2/1/false', '2/2/false', '2/3/false', '3/1/false', '3/3/true'],
    'the old steps show what they showed — the rounded coordinate is gone, not sharpened');
check(find_book_place(null) === FIND_BOOK_PLACE_DEFAULT && find_book_place(['area' => 9, 'sheet' => '7', 'coordinate' => 1]) === ['area' => 0, 'sheet' => null, 'coordinate' => false], 'nonsense never opens anything');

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
        $users[$who] = $copy('map_users', ['email' => $who . $mail, 'password_hash' => 'x', 'first_name' => '', 'last_name' => '',
            'role' => $who === 'a' ? 'admin' : 'user']);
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
    check(count($rooms) === 1 && $rooms[0]['key'] === $key && $rooms[0]['name'] === 'Homepage · Amanita muscaria' && $rooms[0]['personal'] === 1, 'a first comment opens one, named after the species, and lights the bubble');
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
    check(array_column(find_book_rooms($pdo, $users['a']), 'name') === ['Homepage · Amanita muscaria (T 2)', 'Homepage · Amanita muscaria (T 1)'], 'two finds of one species carry their numbers');

    echo "The answer:\n";
    $refused = static function (array $room, string $text) use ($pdo, $owner): ?string {
        try { find_book_answer($pdo, $owner, $room, $text); return null; } catch (InvalidArgumentException $e) { return $e->getMessage(); }
    };
    check(str_contains((string) $refused($room, 'Danke!'), 'nicht auf der Homepage'), 'refused while the find is not in the book');
    $now = date('Y-m-d H:i:s');
    $plateId = $copy('map_plates', ['user_id' => $users['a'], 'point_id' => $find, 'layout' => '{}']);
    $copy('map_plate_images', ['plate_id' => $plateId, 'page' => 1]);
    $copy('map_find_book_plates', ['book_id' => $bookId, 'plate_id' => $plateId, 'released_at' => $now]);
    $why = $refused($room, 'Danke! Siehe https://probe.example');
    $all = find_book_room_messages($pdo, $users['a'], $room)['messages'];
    $answer = end($all);
    check($why === null && $answer['user_id'] === $users['a'], 'taken once the find is shown — a link included' . ($why !== null ? ": $why" : ''));
    check($answer['display_name'] === 'Betreiber', 'an account without a name does not print its mail address');
    $out = find_book_comments_for($pdo, $book, [$find])[$find];
    check(array_column($out, 'answer', 'id') === [$answer['id'] => true] && count($out) === 3, 'the list marks the answer and nothing else');
    check(find_book_rooms($pdo, $users['a'])[1]['unread'] + find_book_rooms($pdo, $users['a'])[0]['personal'] === 1, 'one\'s own answer lights no dot');
    check($refused($room, str_repeat('a', 2001)) !== null && $refused($room, " \n") !== null, 'too long or empty is refused');
    $off = $room;
    $off['book']['settings']['comments'] = false;
    check(str_contains((string) $refused($off, 'Danke'), 'ausgeschaltet'), 'refused where comments are off');
    check(find_book_comments_open($pdo, $book) && !find_book_comments_open($pdo, ['user_id' => $users['b']] + $book),
        'switched on alone is not enough: for now only an administrator\'s homepage takes them');

    echo "The homepage's door:\n";
    $clean = static fn(string $path): string => find_book_package_clean(['refresh' => $path] + $package)['refresh'];
    check($clean('pull.php?now=1') === 'pull.php?now=1' && $clean('a/b.php') === 'a/b.php', 'a path of its own is taken');
    check($clean('//evil.example/x') . $clean('https://evil.example') . $clean('../x') . $clean('@evil.example') . $clean("x\ny") === '', 'another host or a way up is not');
    check(find_book_refresh_url(find_book_get($pdo, $users['a'], $bookId)) === 'https://probe.example/pull.php?now=1', 'put behind the book\'s own address');

    echo "Every click saves — the licence history stays true:\n";
    $licences = static fn(): array => array_column(find_book_licence_history($pdo, find_book_get($pdo, $users['a'], $bookId)), 'licence');
    $at = static fn(string $sql) => $pdo->exec("UPDATE map_find_books SET last_fetch_at = $sql WHERE id = $bookId");
    $pdo->exec("DELETE FROM map_find_book_licences WHERE book_id = $bookId");
    $pdo->exec("INSERT INTO map_find_book_licences (book_id, kind, licence, valid_from) VALUES ($bookId, 'plates', 'CC BY 4.0', NOW() - INTERVAL 1 DAY)");
    $at('NOW() - INTERVAL 1 HOUR');
    find_book_licence_set($pdo, $bookId, 'plates', 'CC BY-SA 4.0');
    find_book_licence_set($pdo, $bookId, 'plates', 'ARR');
    check($licences() === ['ARR', 'CC BY 4.0'], 'one tried and never fetched leaves no trace');
    find_book_licence_set($pdo, $bookId, 'plates', 'CC BY 4.0');
    check($licences() === ['CC BY 4.0'], 'back to the fetched one: as if nothing had been');

    echo "Who runs the homepage:\n";
    $fresh = static fn(): array => find_book_get($pdo, $users['a'], $bookId);
    $said = ['name' => 'Anna Beispiel', 'address' => "Weg 1\n12345 Dorf", 'phone' => '', 'mail' => 'anna@probe.example'];
    check(find_book_operator_adopt($pdo, $fresh(), ['name' => 'Anna Beispiel']) === null && find_book_operator_adopt($pdo, $fresh(), 'x') === null, 'half an answer is not taken over');
    check(find_book_operator_adopt($pdo, $fresh(), $said) === $said, 'what the homepage knows fills the empty fields');
    check(find_book_operator_adopt($pdo, $fresh(), ['name' => 'Eva'] + $said) === null && $fresh()['operator'] === $said, 'and never again');
    $emptied = null;
    try { find_book_operator_save($pdo, $users['a'], ['operator_address' => 'Weg 1']); } catch (InvalidArgumentException $e) { $emptied = $e->getMessage(); }
    check($emptied !== null && $fresh()['operator'] === $said, 'a name cleared in passing does not empty the Impressum');
} finally {
    $pdo->rollBack();
}

echo $failed === 0 ? "All good.\n" : "$failed failed.\n";
exit($failed === 0 ? 0 : 1);
