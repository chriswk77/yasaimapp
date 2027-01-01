<?php
/**
 * WHAT A FIND BOOK FETCHES — the released finds of one account, and each
 * plate page once (includes/publication.php says what a find book is, what
 * is public, and why the pictures pass through here instead of lying here).
 *
 *   POST publication.php                   the finds of this find book in
 *                                          version 2 — the request's body is
 *                                          the package's fundbuch.json
 *     → {v: 2, book: {url, settings: {colours, comments}, operator,
 *        licences: {plates: {code, name, url}}}, finds: [{id, name, german,
 *        genus, date, place: {…}, facts, description?, keyings?, plates:
 *        [{id, k, w, h, credit, note}], comments?: [{id, name, text,
 *        date}]}], notes: [string]}
 *   GET publication.php                    the same in version 1, for a
 *                                          package that never learnt 2
 *     → {v: 1, site, finds: [{id, name, german, genus, date, place, state,
 *        country, certainty, mtb, quarter, details, keyings, rights,
 *        plates: [{id, k, w, h}]}], notes: [string]}
 *   POST publication.php?comment           a visitor's comment, the body
 *                                          {find, name, text} — never the
 *                                          visitor's address
 *     → {ok: true, comment: {id, name, text, date}}   shown at once
 *     → {ok: true, held: true}                         caught, waits for the owner
 *     → 422 {error}                                    refused, the sentence is for the visitor
 *   GET publication.php?file=<plate id>    one plate page, both sizes in
 *                                          one answer: the small file's
 *                                          length as ten digits and a line
 *                                          feed, the small file, the large
 *                                          file. The header X-Fundbuch-File
 *                                          repeats the page's `k`.
 *
 * The whole contract: docs/fundbuch-schnittstelle.md — and, for whoever connects a
 * site of his own, includes/homepage_guide.txt. It is a promise to strangers since
 * 01.01.2027: a change here goes into the guide in the same step.
 *
 * THE KEY COMES IN A HEADER — „X-Fundbuch-Key: …" — or as „Authorization:
 * Bearer …"; ?key= stays for a host whose PHP can send neither. A header
 * of its own first, because many hosts take „Authorization" away before
 * PHP sees it. In the address the key would land in every access log.
 *
 * NOT A LOGIN. This file does not go through _start.php: the key opens the
 * released finds and nothing else, there is no $me, and no other endpoint
 * knows this key. A wrong key and a missing find book answer alike.
 *
 * BOTH SIZES IN ONE ANSWER, because both are made from the one original:
 * asked for one at a time, every page would be fetched from the cloud
 * twice. Nothing is written to this server on the way — the bytes pass
 * through.
 *
 * A CONTRACT (the package cannot be redeployed with a push): fields are
 * added, never renamed.
 */

declare(strict_types=1);

/* NO SESSION FOR A MACHINE. bootstrap.php starts one for every request;
   a find book asks every hour and for every page, and each call would
   leave a session file behind. A handler that keeps nothing. */
session_set_save_handler(new class implements SessionHandlerInterface {
    public function open(string $path, string $name): bool { return true; }
    public function close(): bool { return true; }
    public function read(string $id): string|false { return ''; }
    public function write(string $id, string $data): bool { return true; }
    public function destroy(string $id): bool { return true; }
    public function gc(int $max_lifetime): int|false { return 0; }
}, true);

require_once __DIR__ . '/../../includes/bootstrap.php';
require_once __DIR__ . '/../../includes/publication.php';

header('Cache-Control: no-store');
header_remove('Set-Cookie');

$method = strtoupper($_SERVER['REQUEST_METHOD'] ?? 'GET');
if ($method !== 'GET' && $method !== 'POST') {
    json_error('Methode nicht unterstützt.', 405);
}
if (!publication_ready($pdo)) {
    json_error('Homepages lassen sich auf diesem Server noch nicht verbinden.', 503);
}

$key = (string) ($_SERVER['HTTP_X_FUNDBUCH_KEY'] ?? token_from_request() ?? $_GET['key'] ?? '');
// hash_equals is not needed: the key is looked up by its hash, and a wrong one finds no row.
$book = find_book_by_key($pdo, trim($key));
if ($book === null) {
    json_error('Kein oder falscher Schlüssel.', 403);
}

$file = (string) ($_GET['file'] ?? '');
if ($file !== '') {
    try {
        $picture = publication_picture($pdo, $book, $file);
    } catch (Throwable $e) {
        error_log('publication ' . $file . ': ' . $e->getMessage());
        json_error('Die Tafel ließ sich nicht aus der Cloud holen.', 502);
    }
    if ($picture === null) {
        json_error('Diese Tafel ist nicht freigegeben — oder es gibt sie nicht mehr.', 404);
    }
    header('Content-Type: application/octet-stream');
    header('X-Fundbuch-File: ' . $picture['k']);
    header('Content-Length: ' . (11 + strlen($picture['small']) + strlen($picture['large'])));
    echo sprintf('%010d', strlen($picture['small'])), "\n", $picture['small'], $picture['large'];
    exit;
}

/* A VISITOR'S COMMENT (find_book_comments.php). Asked before the list:
   its body is the comment, not the package's word. Only on a find this
   book shows right now — the plan says which, so a find taken back or a
   made-up id gets nothing. */
if (isset($_GET['comment'])) {
    if ($method !== 'POST') {
        json_error('Methode nicht unterstützt.', 405);
    }
    if (!find_book_comments_open($pdo, $book)) {
        json_error('Kommentare sind für diese Homepage ausgeschaltet.', 403);
    }
    $in = json_decode((string) file_get_contents('php://input', false, null, 0, 20_000), true);
    $plan = publication_plan($pdo, $book);
    $pointId = is_array($in) ? ($plan['points'][(string) ($in['find'] ?? '')] ?? null) : null;
    if ($pointId === null) {
        json_error('Diesen Fund gibt es hier nicht.', 404);
    }
    $result = find_book_comment_add($pdo, $book, $pointId, (string) ($in['name'] ?? ''), (string) ($in['text'] ?? ''));
    if ($result['refused'] !== null) {
        json_error($result['refused'], 422);
    }
    json_response($result['caught'] ? ['ok' => true, 'held' => true] : ['ok' => true, 'comment' => $result['comment']]);
}

/* THE PACKAGE SAYS WHAT IT IS — its fundbuch.json as the body of a POST.
   Kept with the book, so the settings show only what it can do; and only a
   package that names version 2 gets it. A body that is no such word is
   taken as silence, not as an error: version 1 still answers. */
$package = null;
if ($method === 'POST') {
    $raw = (string) file_get_contents('php://input', false, null, 0, 20_000);
    $said = json_decode($raw, true);
    $package = find_book_package_clean($said);
}
find_book_touch($pdo, $book, $package);
// Who runs it, as the homepage knows it — taken over once, while nothing stands here.
if ($package !== null && in_array('operator', $package['supports'], true)) {
    $book['operator'] = find_book_operator_adopt($pdo, $book, $said['operator'] ?? null) ?? $book['operator'];
}
if ($package !== null) {
    $book['package'] = $package;    // what it said just now, not what it said last time
}
$plan = publication_plan($pdo, $book);

if ($package === null || !in_array(2, $package['api'], true)) {
    json_response([
        'v'     => 1,
        'site'  => $book['site_url'],
        'finds' => publication_plan_v1($pdo, $book, $plan),
        'notes' => $plan['notes'],
    ]);
}
$licence = find_book_licence($pdo, $book, 'plates');
json_response([
    'v'    => 2,
    'book' => [
        'url'      => $book['site_url'],
        'settings' => (object) array_filter([
            'colours'  => find_book_supports($book, 'colours') ? $book['settings']['colours'] : null,
            'comments' => find_book_supports($book, 'comments') ? $book['settings']['comments'] && find_book_comments_offered($pdo, $book['user_id']) : null,
        ], static fn($v): bool => $v !== null),
        // Only what the owner filled in, and only once it is enough; without it the package keeps its own.
        'operator' => find_book_operator_complete($book['operator']) ? $book['operator'] : null,
        'licences' => ['plates' => $licence],
    ],
    'finds' => $plan['finds'],
    'notes' => $plan['notes'],
]);
