<?php
/**
 * COMMENTS ON A FIND BOOK (02.12.2026, stage 2; migration 0211, the
 * contract in docs/fundbuch-schnittstelle.md section 9). A visitor of the
 * homepage writes a name and a text under a find; the package hands it on
 * through api/v1/publication.php?comment, and it goes out again with the
 * next list, under that find.
 *
 * PUBLIC AT ONCE, AND THE OWNER HAS THE LAST WORD („Ja, öffentlich, aber
 * für mich natürlich editierbar, löschbar"). No queue to approve: a
 * comment that passes the checks below stands on the page right away; the
 * owner corrects or deletes it in Einstellungen → Fundbuch.
 *
 * THE CHECKS, in two weights:
 * - REFUSED, with a sentence the visitor reads: a link or a mail address
 *   („keine Internetlinks posten"), an empty or overlong field. A real
 *   person can rephrase; a robot learns nothing new.
 * - CAUGHT, without a word to the visitor beyond „wird geprüft": a whole
 *   word from one of the lists in comment_words/ (SOURCES.txt says whose).
 *   Not deleted — kept under „Abgefangen" for 30 days, because a list of
 *   rude words cannot tell a mushroom from an insult. Phallus impudicus.
 *   WHOLE WORDS ONLY: the spam list is written for WordPress, which matches
 *   inside words — „_casino" there catches „mycasino"; here it catches the
 *   word „casino". allow.txt keeps the trade's words („Stiel nackt", „in
 *   Rosetten") from ever being a reason.
 *
 * THE OWNER ANSWERS IN THE CHAT (01.01.2027, migration 0219): every find with
 * a comment is a conversation in his chat list — at the end of this file.
 *
 * THE VISITOR'S ADDRESS NEVER REACHES THIS SERVER. The brake per visitor
 * lives in the package, which sees the address anyway; here a comment is a
 * name, a text and a time.
 */

declare(strict_types=1);

require_once __DIR__ . '/find_books.php';

const FIND_BOOK_COMMENT_NAME_MAX = 60;
const FIND_BOOK_COMMENT_TEXT_MAX = 2000;
const FIND_BOOK_COMMENT_CAUGHT_DAYS = 30;
/** The word lists and the name each gives as the reason. */
const FIND_BOOK_COMMENT_LISTS = ['spam.txt' => 'Spamliste', 'rude-de.txt' => 'Schimpfwörter', 'rude-en.txt' => 'Schimpfwörter (englisch)', 'own.txt' => 'eigene Liste'];

/** Whether migration 0211 is applied. */
function find_book_comments_ready(PDO $pdo): bool
{
    static $ready = null;
    return $ready ??= find_books_ready($pdo) && table_exists($pdo, 'map_find_book_comments');
}

/** Whether this find book takes comments: its package can show them and its owner switched them on. */
function find_book_comments_open(PDO $pdo, array $book): bool
{
    return find_book_comments_ready($pdo) && !$book['legacy']
        && $book['package'] !== null && in_array('comments', $book['package']['supports'], true)
        && $book['settings']['comments'];
}

/** A text as the lists are held against it: lower case, words parted by one space, a space at both ends. */
function find_book_comment_words_of(string $s): string
{
    $s = preg_replace('/[^\p{L}\p{N}]+/u', ' ', mb_strtolower($s)) ?? '';
    return ' ' . trim($s) . ' ';
}

/**
 * Why a comment is refused, in a sentence for the visitor — or null.
 * Links and mail addresses: written out, as „www.", or as a name with a
 * common ending („beispiel.de"); a scientific abbreviation like „s. l."
 * or „cf." has no such ending.
 */
function find_book_comment_refusal(string $name, string $text): ?string
{
    if ($name === '' || $text === '') {
        return 'Bitte gib deinen Namen und einen Text ein.';
    }
    if (mb_strlen($name) > FIND_BOOK_COMMENT_NAME_MAX) {
        return sprintf('Der Name darf höchstens %d Zeichen lang sein.', FIND_BOOK_COMMENT_NAME_MAX);
    }
    if (mb_strlen($text) > FIND_BOOK_COMMENT_TEXT_MAX) {
        return sprintf('Der Kommentar darf höchstens %d Zeichen lang sein.', FIND_BOOK_COMMENT_TEXT_MAX);
    }
    $both = $name . "\n" . $text;
    if (preg_match('~[a-z][a-z0-9+.-]*://|\bwww\.|[^\s@]+@[^\s@]+\.[a-z]{2,}~i', $both)
        || preg_match('~\b[a-z0-9-]{2,}\.(?:com|net|org|info|biz|de|at|ch|eu|ru|io|co|uk|us|xyz|top|online|site|shop|store|club|pl|nl|fr|it|es|cn|me|ly|gl|link|click)\b~i', $both)) {
        return 'Bitte keine Links und keine E-Mail-Adressen.';
    }
    return null;
}

/**
 * The lists as phrases in the form find_book_comment_words_of makes,
 * each with its reason. A single word of one or two letters is left out:
 * the spam list holds fragments like „_e/" that would catch every „e".
 *
 * @return array<string, string> phrase => list name
 */
function find_book_comment_lists(): array
{
    static $lists = null;
    if ($lists !== null) {
        return $lists;
    }
    $dir = __DIR__ . '/comment_words/';
    $allow = [];
    foreach (file($dir . 'allow.txt', FILE_IGNORE_NEW_LINES | FILE_SKIP_EMPTY_LINES) ?: [] as $line) {
        if (!str_starts_with($line, '#')) {
            $allow[find_book_comment_words_of($line)] = true;
        }
    }
    $lists = [];
    foreach (FIND_BOOK_COMMENT_LISTS as $file => $why) {
        foreach (file($dir . $file, FILE_IGNORE_NEW_LINES | FILE_SKIP_EMPTY_LINES) ?: [] as $line) {
            /* PLAIN WORDS ONLY. Most of the spam list are pieces of web
               addresses — „-fund-", „/foto.", „.ru/best" — written for a
               match inside a link. Links are refused before the lists are
               asked; as words those pieces caught „Fund" and „Foto" in
               every second find text of the maintainer's (measured
               02.12.2026: 3,300 of 7,200). */
            if (str_starts_with($line, '#') || !preg_match('/^[\p{L}\p{N} \'’]+$/u', $line)) {
                continue;
            }
            $phrase = find_book_comment_words_of($line);
            if (trim($phrase) === '' || isset($allow[$phrase]) || (!str_contains(trim($phrase), ' ') && mb_strlen(trim($phrase)) < 3)) {
                continue;
            }
            $lists[$phrase] ??= $why;
        }
    }
    return $lists;
}

/** What a list caught in a comment — „Spamliste: casino" — or null. */
function find_book_comment_catch(string $name, string $text): ?string
{
    $words = find_book_comment_words_of($name . ' ' . $text);
    foreach (find_book_comment_lists() as $phrase => $why) {
        if (str_contains($words, $phrase)) {
            return $why . ': ' . trim($phrase);
        }
    }
    return null;
}

/** The caught ones past their 30 days go — asked on every write and every look at the list, so no cron job is needed. */
function find_book_comments_sweep(PDO $pdo): void
{
    $pdo->prepare('DELETE FROM map_find_book_comments WHERE caught_at IS NOT NULL AND caught_at < NOW() - INTERVAL ? DAY')
        ->execute([FIND_BOOK_COMMENT_CAUGHT_DAYS]);
}

/**
 * A visitor's comment, checked and stored.
 *
 * @return array{refused: ?string, caught: bool, comment: ?array{id: int, name: string, text: string, date: string}}
 */
function find_book_comment_add(PDO $pdo, array $book, int $pointId, string $name, string $text): array
{
    $name = trim(preg_replace('/\s+/u', ' ', $name) ?? '');
    // Line breaks stay — a visitor may write in paragraphs —, but never more than one empty line.
    $text = trim(preg_replace("/\n{3,}/", "\n\n", str_replace("\r", '', $text)) ?? '');
    $refused = find_book_comment_refusal($name, $text);
    if ($refused !== null) {
        return ['refused' => $refused, 'caught' => false, 'comment' => null];
    }
    find_book_comments_sweep($pdo);
    $caught = find_book_comment_catch($name, $text);
    $pdo->prepare('INSERT INTO map_find_book_comments (book_id, point_id, name, text, created_at, caught_at, caught_reason)
                   VALUES (?, ?, ?, ?, NOW(), ' . ($caught !== null ? 'NOW()' : 'NULL') . ', ?)')
        ->execute([$book['id'], $pointId, $name, $text, $caught !== null ? mb_substr($caught, 0, 160) : null]);
    $id = (int) $pdo->lastInsertId();
    return [
        'refused' => null,
        'caught'  => $caught !== null,
        'comment' => $caught !== null ? null : ['id' => $id, 'name' => $name, 'text' => $text, 'date' => date('c')],
    ];
}

/**
 * The shown comments of a find book, oldest first, per point — what goes
 * out with the list.
 *
 * @param list<int> $pointIds
 * @return array<int, list<array{id: int, name: string, text: string, date: string, answer?: true}>>
 */
function find_book_comments_for(PDO $pdo, array $book, array $pointIds): array
{
    if ($pointIds === [] || !find_book_comments_ready($pdo)) {
        return [];
    }
    $in = implode(',', array_fill(0, count($pointIds), '?'));
    $answer = find_book_chat_ready($pdo) ? 'answer' : '0 AS answer';
    $q = $pdo->prepare("SELECT id, point_id, name, text, created_at, $answer FROM map_find_book_comments
                         WHERE book_id = ? AND caught_at IS NULL AND point_id IN ($in) ORDER BY created_at, id");
    $q->execute([$book['id'], ...$pointIds]);
    $out = [];
    foreach ($q as $r) {
        $out[(int) $r['point_id']][] = [
            'id' => (int) $r['id'], 'name' => (string) $r['name'], 'text' => (string) $r['text'],
            'date' => date('c', strtotime((string) $r['created_at'])),
        ] + ((int) $r['answer'] === 1 ? ['answer' => true] : []);
    }
    return $out;
}

/**
 * The comments of one of the account's find books for the settings, newest
 * first, with the find's title — shown or caught.
 *
 * @return list<array{id: int, point_id: int, title: string, name: string, text: string, created_at: string, edited_at: ?string, caught_reason: ?string, answer: bool}>
 */
function find_book_comments_of(PDO $pdo, int $userId, int $bookId, bool $caught, int $limit = 100): array
{
    if (!find_book_comments_ready($pdo)) {
        return [];
    }
    $q = $pdo->prepare('SELECT c.id, c.point_id, p.title, c.name, c.text, c.created_at, c.edited_at, c.caught_reason, ' . (find_book_chat_ready($pdo) ? 'c.answer' : '0') . ' AS answer
                          FROM map_find_book_comments c
                          JOIN map_find_books b ON b.id = c.book_id
                          JOIN map_points p ON p.id = c.point_id
                         WHERE b.user_id = ? AND c.book_id = ? AND c.caught_at IS ' . ($caught ? 'NOT NULL' : 'NULL') . '
                         ORDER BY c.created_at DESC, c.id DESC
                         LIMIT ' . max(1, $limit));
    $q->execute([$userId, $bookId]);
    return array_map(static fn(array $r): array => [
        'id' => (int) $r['id'], 'point_id' => (int) $r['point_id'], 'title' => trim((string) $r['title']),
        'name' => (string) $r['name'], 'text' => (string) $r['text'], 'created_at' => (string) $r['created_at'],
        'edited_at' => $r['edited_at'] !== null ? (string) $r['edited_at'] : null,
        'caught_reason' => $r['caught_reason'] !== null ? (string) $r['caught_reason'] : null,
        'answer' => (int) $r['answer'] === 1,
    ], $q->fetchAll());
}

/** How many comments a find book holds, shown and caught. @return array{shown: int, caught: int} */
function find_book_comments_count(PDO $pdo, int $bookId): array
{
    if (!find_book_comments_ready($pdo)) {
        return ['shown' => 0, 'caught' => 0];
    }
    $q = $pdo->prepare('SELECT SUM(caught_at IS NULL), SUM(caught_at IS NOT NULL) FROM map_find_book_comments WHERE book_id = ?');
    $q->execute([$bookId]);
    $r = $q->fetch(PDO::FETCH_NUM);
    return ['shown' => (int) ($r[0] ?? 0), 'caught' => (int) ($r[1] ?? 0)];
}

/**
 * The owner's hand: correct, release, delete. Only on a comment of one of
 * his own find books — the join says whose.
 */
function find_book_comment_edit(PDO $pdo, int $userId, int $commentId, string $name, string $text): void
{
    $name = trim(preg_replace('/\s+/u', ' ', $name) ?? '');
    $text = trim(str_replace("\r", '', $text));
    if ($name === '' || $text === '') {
        throw new InvalidArgumentException(t('Name und Text dürfen nicht leer sein. Zum Entfernen gibt es den Papierkorb.'));
    }
    $pdo->prepare('UPDATE map_find_book_comments c JOIN map_find_books b ON b.id = c.book_id
                      SET c.name = ?, c.text = ?, c.edited_at = NOW()
                    WHERE c.id = ? AND b.user_id = ?')
        ->execute([mb_substr($name, 0, 80), $text, $commentId, $userId]);
}

function find_book_comment_release(PDO $pdo, int $userId, int $commentId): void
{
    $pdo->prepare('UPDATE map_find_book_comments c JOIN map_find_books b ON b.id = c.book_id
                      SET c.caught_at = NULL, c.caught_reason = NULL
                    WHERE c.id = ? AND b.user_id = ?')
        ->execute([$commentId, $userId]);
}

function find_book_comment_delete(PDO $pdo, int $userId, int $commentId): void
{
    $pdo->prepare('DELETE c FROM map_find_book_comments c JOIN map_find_books b ON b.id = c.book_id
                    WHERE c.id = ? AND b.user_id = ?')
        ->execute([$commentId, $userId]);
}

// ---------------------------------------------------------------------------
// The conversations in the chat (01.01.2027, migration 0219)
//
// „Wollen wir das in yasaimapp wie ein Chat behandeln? … dort könnte ich dann
// direkt über den Chat auch antworten." A commented find is a ROOM like a
// friend's or a list's (api/v1/chat.php, assets/js/chat.js), named „Fundbuch ·
// Gamundia xerophila", and the visitors are its authors. NO USER IS MADE UP
// for a find or a visitor: an account would turn up among the friends, in the
// shares, in every list of people — a room needs only a key.
//
// THE KEY IS „book-point", both numbers: the same find may stand in two find
// books, and each has its own comments.
//
// WHAT THE OWNER WRITES IS PUBLIC. A visitor leaves a name and nothing one
// could write to, so there is no private answer; the window says so above its
// field.
// ---------------------------------------------------------------------------

/** Whether migration 0219 is applied. */
function find_book_chat_ready(PDO $pdo): bool
{
    static $ready = null;
    return $ready ??= find_book_comments_ready($pdo) && column_exists($pdo, 'map_find_book_comments', 'answer');
}

/**
 * The account's conversations, the latest first. `personal` counts what a
 * visitor wrote and lights the bubble in full; a CAUGHT comment counts as
 * `unread` only and lights the quiet dot — it is most often spam, but a real
 * one among them should not go unseen for its 30 days.
 *
 * Runs with the map's every load and with the poll, so one query for all.
 *
 * @return list<array{key: string, name: string, unread: int, personal: int, latest: int}>
 */
function find_book_rooms(PDO $pdo, int $userId): array
{
    if (!find_book_chat_ready($pdo)) {
        return [];
    }
    $q = $pdo->prepare('SELECT c.book_id, c.point_id, b.site_url, p.title, p.find_number, MAX(c.id) AS latest,
                               SUM(c.answer = 0 AND c.seen_at IS NULL) AS unread,
                               SUM(c.answer = 0 AND c.seen_at IS NULL AND c.caught_at IS NULL) AS personal
                          FROM map_find_books b
                          JOIN map_find_book_comments c ON c.book_id = b.id
                          JOIN map_points p ON p.id = c.point_id AND p.deleted_at IS NULL
                         WHERE b.user_id = ?
                         GROUP BY c.book_id, c.point_id, b.site_url, p.title, p.find_number
                         ORDER BY latest DESC');
    $q->execute([$userId]);
    $rows = $q->fetchAll();
    $several = count(array_unique(array_column($rows, 'book_id'))) > 1;
    $title = static fn(array $r): string => trim((string) $r['title']) ?: (string) $r['find_number'];
    $same = array_count_values(array_map(static fn(array $r): string => $r['book_id'] . ' ' . $title($r), $rows));
    return array_map(static function (array $r) use ($several, $title, $same): array {
        // Two finds of one species are told apart by their numbers, two find books by their addresses.
        $find = $title($r);
        $number = trim((string) $r['find_number']);
        if ($same[$r['book_id'] . ' ' . $find] > 1 && $number !== '' && $number !== $find) {
            $find .= ' (' . $number . ')';
        }
        return [
            'key'      => $r['book_id'] . '-' . $r['point_id'],
            'name'     => ($several ? (string) parse_url((string) $r['site_url'], PHP_URL_HOST) : t('Fundbuch')) . ' · ' . $find,
            'unread'   => (int) $r['unread'],
            'personal' => (int) $r['personal'],
            'latest'   => (int) $r['latest'],
        ];
    }, $rows);
}

/**
 * The room a key names, if it is the account's and holds a comment — or
 * null, which is the whole access check: every call below goes through it.
 *
 * @return ?array{book: array, point: int}
 */
function find_book_room(PDO $pdo, int $userId, string $key): ?array
{
    if (!find_book_chat_ready($pdo) || !preg_match('/^(\d+)-(\d+)$/', $key, $m)) {
        return null;
    }
    $book = find_book_get($pdo, $userId, (int) $m[1]);
    if ($book === null || $book['legacy']) {
        return null;
    }
    $q = $pdo->prepare('SELECT 1 FROM map_find_book_comments c JOIN map_points p ON p.id = c.point_id AND p.deleted_at IS NULL
                         WHERE c.book_id = ? AND c.point_id = ? LIMIT 1');
    $q->execute([$book['id'], (int) $m[2]]);
    return $q->fetchColumn() ? ['book' => $book, 'point' => (int) $m[2]] : null;
}

/**
 * A row as the chat window draws it (the shape of friend_chat_messages).
 * A visitor has no account: user_id 0. `held` = caught, not on the homepage.
 */
function find_book_room_message(array $r, int $userId): array
{
    return [
        'id'           => (int) $r['id'],
        'user_id'      => (int) $r['answer'] === 1 ? $userId : 0,
        'text'         => (string) $r['text'],
        'created_at'   => (string) $r['created_at'],
        'display_name' => (string) $r['name'],
        'kind'         => $r['caught_at'] !== null ? 'held' : 'chat',
    ] + ($r['caught_at'] !== null ? ['reason' => (string) $r['caught_reason']] : []);
}

/** @return array{messages: list<array>, latest: int} */
function find_book_room_messages(PDO $pdo, int $userId, array $room, int $since = 0): array
{
    $q = $pdo->prepare('SELECT * FROM map_find_book_comments WHERE book_id = ? AND point_id = ? ORDER BY id');
    $q->execute([$room['book']['id'], $room['point']]);
    $rows = $q->fetchAll();
    return [
        'messages' => array_map(static fn(array $r): array => find_book_room_message($r, $userId),
            array_values(array_filter($rows, static fn(array $r): bool => (int) $r['id'] > $since))),
        'latest'   => $rows === [] ? 0 : (int) end($rows)['id'],
    ];
}

/** Seen up to this comment — the dot goes out. */
function find_book_room_seen(PDO $pdo, array $room, int $upTo): void
{
    $pdo->prepare('UPDATE map_find_book_comments SET seen_at = NOW()
                    WHERE book_id = ? AND point_id = ? AND id <= ? AND seen_at IS NULL')
        ->execute([$room['book']['id'], $room['point'], $upTo]);
}

/**
 * The name under an answer. NEVER THE MAIL ADDRESS: everywhere inside the
 * application an account without a name is shown by it (sql_display_name),
 * but this one is printed on a homepage.
 */
function find_book_answer_name(array $user, array $book): string
{
    $name = user_full_name($user) ?: trim((string) ($book['operator']['name'] ?? '')) ?: 'Fundbuch';
    return mb_substr($name, 0, 80);
}

/**
 * The owner's answer: a comment with the mark, public like the others. The
 * checks for a visitor do not apply — a link of his own he may post.
 *
 * REFUSED WHERE NOBODY WOULD SEE IT: a find taken out of the book or a book
 * with its comments switched off would swallow it without a word.
 */
function find_book_answer(PDO $pdo, array $user, array $room, string $text): array
{
    $text = trim(preg_replace("/\n{3,}/", "\n\n", str_replace("\r", '', $text)) ?? '');
    if ($text === '') {
        throw new InvalidArgumentException(t('Die Nachricht ist leer.'));
    }
    if (mb_strlen($text) > FIND_BOOK_COMMENT_TEXT_MAX) {
        throw new InvalidArgumentException(t('Die Antwort darf höchstens %d Zeichen lang sein.', FIND_BOOK_COMMENT_TEXT_MAX));
    }
    if (!find_book_comments_open($pdo, $room['book'])) {
        throw new InvalidArgumentException(t('Kommentare sind in diesem Fundbuch ausgeschaltet. Deine Antwort wäre dort nicht zu sehen.'));
    }
    require_once __DIR__ . '/publication.php';
    if (!in_array($room['point'], publication_plan($pdo, $room['book'])['points'] ?? [], true)) {
        throw new InvalidArgumentException(t('Dieser Fund steht gerade nicht im Fundbuch. Deine Antwort wäre dort nicht zu sehen.'));
    }
    $pdo->prepare('INSERT INTO map_find_book_comments (book_id, point_id, name, text, answer, created_at, seen_at)
                   VALUES (?, ?, ?, ?, 1, NOW(), NOW())')
        ->execute([$room['book']['id'], $room['point'], find_book_answer_name($user, $room['book']), $text]);
    $id = (int) $pdo->lastInsertId();
    find_book_room_seen($pdo, $room, $id);
    return find_book_room_messages($pdo, (int) $user['id'], $room, $id - 1)['messages'][0];
}

/** One comment of a room, as the window draws it, or null. */
function find_book_room_comment(PDO $pdo, int $userId, array $room, int $commentId): ?array
{
    foreach (find_book_room_messages($pdo, $userId, $room)['messages'] as $m) {
        if ($m['id'] === $commentId) return $m;
    }
    return null;
}

/**
 * Where the homepage is told to fetch now, or null. THE OWNER'S BROWSER
 * KNOCKS THERE, NOT THIS SERVER: the address is typed by whoever sets up a
 * find book, and a server that calls addresses others typed can be sent
 * anywhere. Only a package that names a path of its own (fundbuch.json,
 * `refresh`) is knocked at; every other brings the answer with its next round.
 */
function find_book_refresh_url(array $book): ?string
{
    $path = (string) ($book['package']['refresh'] ?? '');
    return $path === '' ? null : rtrim($book['site_url'], '/') . '/' . $path;
}
