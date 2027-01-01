<?php
/**
 * THE FIND BOOKS OF AN ACCOUNT — each a package on a homepage, with its own
 * key, its own settings, its own licence and its own releases (migration
 * 0210; the interface: docs/fundbuch-schnittstelle.md, the answer:
 * publication.php).
 *
 * „Mir schwebt irgendwie sowas vor, dass es mehrere Designs gibt, also
 * mehrere Fundbücher, die man einhängen kann. Für jedes Fundbuch einen
 * Schlüssel, eine URL … und die Fundbücher an sich über YASAIMAPP
 * konfigurierbar" (02.12.2026). An account has one, seldom two — so a tick
 * per find book in the find's head stays short.
 *
 * EVERYTHING IS DECIDED PER FIND BOOK: whether a plate is in it, which
 * other photographers agreed to it (a consent is to a use, not to every
 * homepage), under which licence, which fields of the find, how exact the
 * place. The licence's ADDITION stays on the plate (licence_note): it
 * describes the plate and holds wherever it stands.
 *
 * THE CODE GOES LIVE BEFORE THE MIGRATION. Until 0210 is applied the one
 * find book of map_publications is read as a book with every default
 * (`legacy`), releases come from map_plates.published_at, and nothing can be
 * set — find_books_ready() says which world this is.
 */

declare(strict_types=1);

require_once __DIR__ . '/plate_publish.php';
require_once __DIR__ . '/publication.php';

/** The licences a find book may carry (02.12.2026: „die 6 reichen erstmal"). code => [shown name, address]. */
const FIND_BOOK_LICENCES = [
    'CC BY 4.0'       => ['CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/deed.de'],
    'CC BY-SA 4.0'    => ['CC BY-SA 4.0', 'https://creativecommons.org/licenses/by-sa/4.0/deed.de'],
    'CC BY-NC 4.0'    => ['CC BY-NC 4.0', 'https://creativecommons.org/licenses/by-nc/4.0/deed.de'],
    'CC BY-NC-SA 4.0' => ['CC BY-NC-SA 4.0', 'https://creativecommons.org/licenses/by-nc-sa/4.0/deed.de'],
    'CC BY-NC-ND 4.0' => ['CC BY-NC-ND 4.0', 'https://creativecommons.org/licenses/by-nc-nd/4.0/deed.de'],
    'ARR'             => ['Alle Rechte vorbehalten', ''],
];
const FIND_BOOK_LICENCE_DEFAULT = 'CC BY-NC 4.0';

/**
 * WHAT EACH LICENCE ALLOWS, in one plain sentence behind its name
 * (02.12.2026: „ich kenne die nicht auswendig und ich schätze, viele
 * kennen die auch nicht auswendig"). Said from the side of whoever finds
 * the plate, because that is what the owner decides about.
 */
const FIND_BOOK_LICENCE_WORDS = [
    'CC BY 4.0'       => 'Jeder darf die Tafel nutzen und verändern, auch für Geld – wenn er dich als Urheber nennt.',
    'CC BY-SA 4.0'    => 'Wie CC BY. Wer die Tafel verändert, muss das Ergebnis aber unter dieselbe Lizenz stellen.',
    'CC BY-NC 4.0'    => 'Jeder darf die Tafel nutzen und verändern, wenn er dich nennt – aber nicht, um damit Geld zu verdienen.',
    'CC BY-NC-SA 4.0' => 'Wie CC BY-NC. Wer die Tafel verändert, muss das Ergebnis unter dieselbe Lizenz stellen.',
    'CC BY-NC-ND 4.0' => 'Jeder darf die Tafel unverändert weitergeben, wenn er dich nennt – nicht verändern, nicht für Geld.',
    'ARR'             => 'Niemand darf die Tafel ohne deine Erlaubnis verwenden. Ansehen ja, mitnehmen nein.',
];

/**
 * How open a licence is, for the warning when one plate stands in two find
 * books under different ones: the more open one is what everybody can get.
 * Higher is more open. SA and NC and ND each take something away; ARR all.
 */
const FIND_BOOK_LICENCE_OPENNESS = [
    'CC BY 4.0' => 5, 'CC BY-SA 4.0' => 4, 'CC BY-NC 4.0' => 3, 'CC BY-NC-SA 4.0' => 2, 'CC BY-NC-ND 4.0' => 1, 'ARR' => 0,
];

/**
 * THE PLACE IN THREE PARTS, EACH WITH A TICK AND A PRECISION OF ITS OWN
 * (01.01.2027: „Das sind 3 verschiedene Anzeigeformen und Bereiche. Das will
 * ich … für jeden Bereich einzeln die Genauigkeit festlegen"). Until then one
 * row of steps ran from the state to the coordinate, and nobody could show
 * the sheet without the municipality. Now: where it lies in words (`area`),
 * the map sheet (`sheet`), the coordinate. The coordinate has one precision,
 * the exact one — „dann brauchen wir nicht Koordinate noch zu runden".
 *
 * In the settings: area 0 (off) or a key of FIND_BOOK_AREAS, sheet null (off)
 * or the digits behind the sheet, coordinate true or false.
 */
const FIND_BOOK_AREAS = [
    1 => 'nur Land und Bundesland',
    2 => 'bis zur Gemeinde, zum Beispiel Wiesbaden',
    3 => 'bis zum Ortsteil, zum Beispiel Rambach',
    4 => 'bis zur Ortslage, zum Beispiel „bei Goldsteintal“',
];
/** The mappers' own names (mykis.php, MYKIS_PRECISIONS, says how we once got them wrong): one digit a Quadrant, two a Viertelquadrant, three a Sechzehntelquadrant. */
const FIND_BOOK_SHEETS = [
    0 => 'nur das Blatt: 5617 (etwa 11 × 12 km)',
    1 => 'Quadrant: 5617/3 (etwa 5,5 × 6 km)',
    2 => 'Viertelquadrant: 5617/32 (etwa 2,8 × 3 km)',
    3 => 'Sechzehntelquadrant: 5617/321 (etwa 1,4 × 1,5 km)',
];
/** What every find book showed before there was a choice — municipality and quadrant, as the DGfM shows its finds. */
const FIND_BOOK_PLACE_DEFAULT = ['area' => 2, 'sheet' => 1, 'coordinate' => false];

/**
 * The place settings as kept, whatever their age. A NUMBER IS THE OLD ROW OF
 * STEPS (until 01.01.2027) and becomes what it showed, NEVER MORE: step 5 was
 * the coordinate rounded to about a kilometre, which there is no longer — it
 * loses the coordinate rather than sharpening it unasked.
 *
 * @return array{area: int, sheet: ?int, coordinate: bool}
 */
function find_book_place(mixed $v): array
{
    if (is_int($v)) {
        [$area, $sheet, $coordinate] = [
            1 => [1, null, false], 2 => [2, null, false], 3 => [2, 0, false], 4 => [2, 1, false],
            7 => [2, 2, false], 8 => [2, 3, false], 5 => [3, 1, false], 6 => [3, 3, true],
        ][$v] ?? array_values(FIND_BOOK_PLACE_DEFAULT);
        return ['area' => $area, 'sheet' => $sheet, 'coordinate' => $coordinate];
    }
    if (!is_array($v)) {
        return FIND_BOOK_PLACE_DEFAULT;
    }
    $area = (int) ($v['area'] ?? 0);
    $sheet = is_numeric($v['sheet'] ?? null) ? (int) $v['sheet'] : null;
    return [
        'area'       => isset(FIND_BOOK_AREAS[$area]) ? $area : 0,
        'sheet'      => $sheet !== null && isset(FIND_BOOK_SHEETS[$sheet]) ? $sheet : null,
        'coordinate' => ($v['coordinate'] ?? false) === true,
    ];
}

/** The levels of certainty a find book shows unless told otherwise — the sure ones, as before 02.12.2026. */
const FIND_BOOK_CERTAIN_DEFAULT = ['makroskopisch sicher', 'mikroskopisch sicher', 'genetisch sicher'];

/**
 * The fields that live on the point itself, not in `extra` — each a tick of
 * its own like the fixed fields. THE NOTE IS THE ONE THAT STARTS OFF
 * (26.11.2026: „Notizen sind intern"); it may go out, but only on purpose.
 */
const FIND_BOOK_POINT_FIELDS = ['Höhe', 'Schutzgebiet', 'Fundnummer', 'Notiz'];
const FIND_BOOK_FIELDS_OFF = ['Notiz'];

/** What a package may say it supports — the list is ours, a package cannot invent a switch. */
const FIND_BOOK_SUPPORTS = ['facts', 'description', 'keyings', 'place', 'colours', 'operator', 'comments'];

/** Whether migration 0210 is applied — the world of several find books. */
function find_books_ready(PDO $pdo): bool
{
    static $ready = null;
    return $ready ??= table_exists($pdo, 'map_find_books') && plate_publish_ready($pdo);
}

/** Whether there is a find book at all on this server — old or new. */
function find_books_any_ready(PDO $pdo): bool
{
    return find_books_ready($pdo) || (table_exists($pdo, 'map_publications') && plate_publish_ready($pdo));
}

// ---------------------------------------------------------------------------
// The books
// ---------------------------------------------------------------------------

/**
 * A row as the code reads it: settings with every default filled in, the
 * package's word and the operator decoded, and `legacy` where it is still
 * the one find book of map_publications.
 */
function find_book_row(array $r, bool $legacy = false): array
{
    $json = static fn($v): ?array => is_string($v) && $v !== '' && is_array($d = json_decode($v, true)) ? $d : null;
    return [
        'id'            => $legacy ? 0 : (int) $r['id'],
        'user_id'       => (int) $r['user_id'],
        'site_url'      => (string) $r['site_url'],
        'key_hash'      => (string) $r['key_hash'],
        'package'       => $legacy ? null : $json($r['package'] ?? null),
        'settings'      => find_book_settings($legacy ? null : $json($r['settings'] ?? null)),
        'operator'      => $legacy ? null : $json($r['operator'] ?? null),
        'created_at'    => (string) $r['created_at'],
        'last_fetch_at' => $r['last_fetch_at'] !== null ? (string) $r['last_fetch_at'] : null,
        'legacy'        => $legacy,
    ];
}

/** @return list<array> the account's find books, oldest first */
function find_books_of(PDO $pdo, int $userId): array
{
    if (find_books_ready($pdo)) {
        $stmt = $pdo->prepare('SELECT * FROM map_find_books WHERE user_id = ? ORDER BY id');
        $stmt->execute([$userId]);
        return array_map('find_book_row', $stmt->fetchAll());
    }
    if (!find_books_any_ready($pdo)) {
        return [];
    }
    $stmt = $pdo->prepare('SELECT * FROM map_publications WHERE user_id = ?');
    $stmt->execute([$userId]);
    $r = $stmt->fetch();
    return $r ? [find_book_row($r, true)] : [];
}

/** One of the account's find books, or null. */
function find_book_get(PDO $pdo, int $userId, int $bookId): ?array
{
    foreach (find_books_of($pdo, $userId) as $b) {
        if ($b['id'] === $bookId) {
            return $b;
        }
    }
    return null;
}

/** The find book a key opens, or null. */
function find_book_by_key(PDO $pdo, string $key): ?array
{
    if ($key === '') {
        return null;
    }
    $hash = hash('sha256', $key);
    if (find_books_ready($pdo)) {
        $stmt = $pdo->prepare('SELECT * FROM map_find_books WHERE key_hash = ?');
        $stmt->execute([$hash]);
        $r = $stmt->fetch();
        return $r ? find_book_row($r) : null;
    }
    if (!find_books_any_ready($pdo)) {
        return null;
    }
    $stmt = $pdo->prepare('SELECT * FROM map_publications WHERE key_hash = ?');
    $stmt->execute([$hash]);
    $r = $stmt->fetch();
    return $r ? find_book_row($r, true) : null;
}

/** The moment the package asked, and — from version 2 on — what it said about itself. */
function find_book_touch(PDO $pdo, array $book, ?array $package): void
{
    if ($book['legacy']) {
        $pdo->prepare('UPDATE map_publications SET last_fetch_at = NOW() WHERE user_id = ?')->execute([$book['user_id']]);
        return;
    }
    if ($package === null) {
        $pdo->prepare('UPDATE map_find_books SET last_fetch_at = NOW() WHERE id = ?')->execute([$book['id']]);
        return;
    }
    $pdo->prepare('UPDATE map_find_books SET last_fetch_at = NOW(), package = ? WHERE id = ?')
        ->execute([json_encode($package, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES), $book['id']]);
}

/**
 * What a package said about itself (fundbuch.json), cleaned: only what this
 * side understands, every string short. null where it said nothing usable.
 */
function find_book_package_clean(mixed $said): ?array
{
    if (!is_array($said) || !is_string($said['package'] ?? null) || !preg_match('/^[a-z0-9-]{1,40}$/', $said['package'])) {
        return null;
    }
    $str = static fn($v, int $max): string => is_string($v) ? mb_substr(trim($v), 0, $max) : '';
    $list = static fn($v, array $known): array => is_array($v) ? array_values(array_intersect($known, $v)) : [];
    $homepage = $str($said['homepage'] ?? '', 250);
    return [
        'package'  => $said['package'],
        'name'     => $str($said['name'] ?? '', 80) ?: $said['package'],
        'version'  => $str($said['version'] ?? '', 20),
        'api'      => is_array($said['api'] ?? null) ? array_values(array_filter(array_map('intval', $said['api']))) : [],
        'homepage' => preg_match('~^https://~', $homepage) ? $homepage : '',
        'shows'    => $list($said['shows'] ?? [], ['plates', 'pictures']),
        'supports' => $list($said['supports'] ?? [], FIND_BOOK_SUPPORTS),
        // Where it can be told to fetch at once — a path below its own address, never another host (find_book_refresh_url).
        'refresh'  => is_string($said['refresh'] ?? null)
            && preg_match('~^[a-z0-9_-]+(?:[./][a-z0-9_-]+)*(?:\?[a-z0-9_=&-]+)?$~i', $said['refresh']) && strlen($said['refresh']) <= 120
            ? $said['refresh'] : '',
    ];
}

/**
 * Whether the find book's package understands a setting — so the settings
 * show only what it can do. A package that never spoke version 2 (or not
 * yet) has said nothing: then every setting stands, since the answer
 * honours them all anyway.
 */
function find_book_supports(array $book, string $what): bool
{
    return $book['package'] === null || in_array($what, $book['package']['supports'], true);
}

/** A new find book: its key is returned ONCE — only its hash is kept. */
function find_book_create(PDO $pdo, int $userId, string $typedUrl): string
{
    $url = publication_url($typedUrl);
    $key = bin2hex(random_bytes(32));
    $operator = find_book_operator_of($pdo, $userId);   // one for the account — see find_book_operator_of
    $pdo->beginTransaction();
    try {
        $pdo->prepare('INSERT INTO map_find_books (user_id, site_url, key_hash, operator, created_at) VALUES (?, ?, ?, ?, NOW())')
            ->execute([$userId, $url, hash('sha256', $key), $operator !== null ? json_encode($operator, JSON_UNESCAPED_UNICODE) : null]);
        $id = (int) $pdo->lastInsertId();
        $pdo->prepare("INSERT INTO map_find_book_licences (book_id, kind, licence, valid_from) VALUES (?, 'plates', ?, NOW())")
            ->execute([$id, FIND_BOOK_LICENCE_DEFAULT]);
        $pdo->commit();
    } catch (Throwable $e) {
        $pdo->rollBack();
        throw $e;
    }
    return $key;
}

/**
 * WHO RUNS THE HOMEPAGES — ONE FOR THE WHOLE ACCOUNT (02.12.2026: „Das
 * müsste doch im Prinzip für alle Fundbücher gleich sein"). Name, address,
 * phone and mail stand in every Impressum, and it is the same person on
 * every homepage. Kept in each find book's own column all the same, the
 * same value in every row: the answer of the API reads it from the book
 * as before, no migration was needed, and a new find book takes it over
 * from the others (find_book_create).
 *
 * @return ?array{name: string, address: string, phone: string, mail: string}
 */
function find_book_operator_of(PDO $pdo, int $userId): ?array
{
    foreach (find_books_of($pdo, $userId) as $b) {
        if ($b['operator'] !== null) {
            return $b['operator'];
        }
    }
    return null;
}

/**
 * Whether it is enough for an Impressum: name and address. An operator
 * typed halfway must not replace what the homepage shows — the form saves
 * field by field (01.01.2027) —, so until both are there nothing goes out.
 */
function find_book_operator_complete(?array $op): bool
{
    return trim((string) ($op['name'] ?? '')) !== '' && trim((string) ($op['address'] ?? '')) !== '';
}

/**
 * THE HOMEPAGE HANDS OVER WHAT IT KNOWS (01.01.2027: „sollte man nicht
 * einfach die Felder ausfüllen in dem, was da gerade schon drin steht?").
 * A package may carry its owner's name and address in its own files; the
 * form said „leave empty if it knows them" and could not show them. Now it
 * sends them along (fundbuch.json's `operator`), and they fill the fields
 * ONCE, while nothing stands here — what the owner typed is never touched.
 */
function find_book_operator_adopt(PDO $pdo, array $book, mixed $said): ?array
{
    if (!is_array($said) || $book['legacy'] || find_book_operator_of($pdo, (int) $book['user_id']) !== null) {
        return null;
    }
    $in = [];
    foreach (['name', 'address', 'phone', 'mail'] as $k) {
        $in['operator_' . $k] = is_string($said[$k] ?? null) ? $said[$k] : '';
    }
    if (!find_book_operator_complete(['name' => $in['operator_name'], 'address' => $in['operator_address']])) {
        return null;
    }
    try {
        find_book_operator_save($pdo, (int) $book['user_id'], $in);
    } catch (InvalidArgumentException) {
        return null;    // too long or no mail address: then the package keeps its own
    }
    return find_book_operator_of($pdo, (int) $book['user_id']);
}

/** Stores who runs the homepages, for every find book of the account. Throws InvalidArgumentException for the user. */
function find_book_operator_save(PDO $pdo, int $userId, array $in): void
{
    $op = [];
    foreach (['name' => 120, 'address' => 400, 'phone' => 60, 'mail' => 160] as $k => $max) {
        $v = trim(str_replace("\r", '', (string) ($in['operator_' . $k] ?? '')));
        if (mb_strlen($v) > $max) {
            throw new InvalidArgumentException(t('Eine Angabe für das Impressum ist zu lang.'));
        }
        $op[$k] = $v;
    }
    if ($op['mail'] !== '' && filter_var($op['mail'], FILTER_VALIDATE_EMAIL) === false) {
        throw new InvalidArgumentException(t('Die E-Mail-Adresse für das Impressum stimmt so nicht.'));
    }
    // An Impressum is never emptied by a field cleared in passing.
    if (!find_book_operator_complete($op) && find_book_operator_complete(find_book_operator_of($pdo, $userId))) {
        throw new InvalidArgumentException(t('Nicht gespeichert: Name und Anschrift müssen im Impressum stehen.'));
    }
    $pdo->prepare('UPDATE map_find_books SET operator = ? WHERE user_id = ?')
        ->execute([implode('', $op) !== '' ? json_encode($op, JSON_UNESCAPED_UNICODE) : null, $userId]);
}

/** A new key for a find book — the old one stops working that moment. Returns the key, shown once. */
function find_book_new_key(PDO $pdo, int $userId, int $bookId): string
{
    $key = bin2hex(random_bytes(32));
    $pdo->prepare('UPDATE map_find_books SET key_hash = ? WHERE id = ? AND user_id = ?')
        ->execute([hash('sha256', $key), $bookId, $userId]);
    return $key;
}

/** The find book ends: the key stops working, its ticks go. What lies on the homepage stays — it is the owner's webspace. */
function find_book_remove(PDO $pdo, int $userId, int $bookId): void
{
    $pdo->prepare('DELETE FROM map_find_books WHERE id = ? AND user_id = ?')->execute([$bookId, $userId]);
}

// ---------------------------------------------------------------------------
// The settings
// ---------------------------------------------------------------------------

/**
 * A find book's settings with every default filled in. Stored is only what
 * the owner set; a field he never ticked either way follows its default
 * (find_book_field_on), so a field that turns up later needs no migration.
 *
 * @return array{fields: array<string, bool>, description: bool, keyings: bool, place: array{area: int, sheet: ?int, coordinate: bool}, certainty: list<string>, open_names: bool, colours: ?array{ground: string, accent: string, text: string}, comments: bool}
 */
function find_book_settings(?array $s): array
{
    $s ??= [];
    $colours = null;
    if (is_array($s['colours'] ?? null)) {
        $c = $s['colours'];
        $ok = static fn($v): bool => is_string($v) && preg_match('/^#[0-9a-f]{6}$/i', $v) === 1;
        if ($ok($c['ground'] ?? null) && $ok($c['accent'] ?? null) && $ok($c['text'] ?? null)) {
            $colours = ['ground' => strtolower($c['ground']), 'accent' => strtolower($c['accent']), 'text' => strtolower($c['text'])];
        }
    }
    $fields = [];
    foreach (is_array($s['fields'] ?? null) ? $s['fields'] : [] as $name => $on) {
        if (is_string($name) && $name !== '') {
            $fields[$name] = (bool) $on;
        }
    }
    return [
        'fields'      => $fields,
        'description' => (bool) ($s['description'] ?? true),
        'keyings'     => (bool) ($s['keyings'] ?? true),
        'place'       => find_book_place($s['place'] ?? null),
        'certainty'   => is_array($s['certainty'] ?? null)
            ? array_values(array_filter($s['certainty'], 'is_string')) : FIND_BOOK_CERTAIN_DEFAULT,
        'open_names'  => (bool) ($s['open_names'] ?? false),
        'colours'     => $colours,
        'comments'    => (bool) ($s['comments'] ?? false),
    ];
}

/**
 * Whether a field of the find goes out in this find book. Set by the owner,
 * or by default: a fixed field or one of the point's goes out — except the
 * note —, a list's OWN field does not until it is ticked (02.12.2026: what
 * turns up new does not go out unasked).
 */
function find_book_field_on(array $settings, string $field): bool
{
    if (array_key_exists($field, $settings['fields'])) {
        return $settings['fields'][$field];
    }
    if (in_array($field, FIND_BOOK_FIELDS_OFF, true)) {
        return false;
    }
    return in_array($field, find_book_fixed_fields(), true);
}

/** The fields every find has: the fixed ones of find_fields.php, then the point's own. The description has a switch of its own. */
function find_book_fixed_fields(): array
{
    require_once __DIR__ . '/find_fields.php';
    static $names = null;
    // By their real names — find_field_names() lowercases them for its own comparisons.
    return $names ??= [...array_values(array_diff(array_column(find_fields(), 'name'), [FIND_DESCRIPTION])), ...FIND_BOOK_POINT_FIELDS];
}

/** The levels of „Bestimmungssicherheit" as the point window offers them, in its order. */
function find_book_certainty_levels(): array
{
    require_once __DIR__ . '/find_fields.php';
    foreach (find_fields() as $f) {
        if ($f['name'] === PUBLICATION_CERTAIN_FIELD) {
            return array_values((array) $f['options']);
        }
    }
    return FIND_BOOK_CERTAIN_DEFAULT;
}

/** The account's own fields — every name a list of his adds — for the settings' ticks. */
function find_book_own_fields(PDO $pdo, int $userId): array
{
    $stmt = $pdo->prepare('SELECT DISTINCT f.name FROM map_list_fields f JOIN map_lists l ON l.id = f.list_id
                            WHERE l.user_id = ? AND l.deleted_at IS NULL ORDER BY f.name');
    $stmt->execute([$userId]);
    $fixed = find_book_fixed_fields();
    return array_values(array_filter(array_map('strval', $stmt->fetchAll(PDO::FETCH_COLUMN)),
        static fn(string $n): bool => trim($n) !== '' && !in_array($n, $fixed, true) && $n !== FIND_DESCRIPTION));
}

/**
 * Store a find book's settings from the settings form. Only what the form
 * shows is touched: a setting the package does not understand keeps what it
 * had. Throws InvalidArgumentException for the user.
 */
function find_book_settings_save(PDO $pdo, int $userId, int $bookId, array $in): void
{
    $book = find_book_get($pdo, $userId, $bookId);
    if ($book === null || $book['legacy']) {
        throw new InvalidArgumentException(t('Diese Homepage ist nicht mehr verbunden.'));
    }
    // First of all: an address that is none refuses the whole save, or „nicht gespeichert" would be half true.
    $url = publication_url((string) ($in['site_url'] ?? $book['site_url']));
    $s = $book['settings'];
    if (find_book_supports($book, 'facts')) {
        $ticked = is_array($in['fields'] ?? null) ? $in['fields'] : [];
        $all = [...find_book_fixed_fields(), ...find_book_own_fields($pdo, $userId), ...array_keys($s['fields'])];
        foreach (array_unique($all) as $name) {
            $s['fields'][$name] = isset($ticked[$name]);
        }
    }
    if (find_book_supports($book, 'description')) {
        $s['description'] = !empty($in['description']);
    }
    if (find_book_supports($book, 'keyings')) {
        $s['keyings'] = !empty($in['keyings']);
    }
    if (find_book_supports($book, 'place')) {
        // The tick decides whether a part goes out, the radios under it how exactly.
        $s['place'] = find_book_place([
            'area'       => !empty($in['place_area_on']) ? ($in['place_area'] ?? 0) : 0,
            'sheet'      => !empty($in['place_sheet_on']) ? ($in['place_sheet'] ?? null) : null,
            'coordinate' => !empty($in['place_coordinate']),
        ]);
    }
    if (find_book_supports($book, 'comments')) {
        $s['comments'] = !empty($in['comments']);
    }
    $levels = find_book_certainty_levels();
    $s['certainty'] = array_values(array_intersect($levels, is_array($in['certainty'] ?? null) ? $in['certainty'] : []));
    $s['open_names'] = !empty($in['open_names']);
    if (find_book_supports($book, 'colours')) {
        $s['colours'] = !empty($in['own_colours']) ? find_book_settings(['colours' => [
            'ground' => (string) ($in['ground'] ?? ''), 'accent' => (string) ($in['accent'] ?? ''), 'text' => (string) ($in['text'] ?? ''),
        ]])['colours'] : null;
    }
    $pdo->prepare('UPDATE map_find_books SET settings = ? WHERE id = ? AND user_id = ?')
        ->execute([json_encode($s, JSON_UNESCAPED_UNICODE), $bookId, $userId]);

    $pdo->prepare('UPDATE map_find_books SET site_url = ? WHERE id = ? AND user_id = ?')->execute([$url, $bookId, $userId]);

    $licence = (string) ($in['licence_plates'] ?? '');
    if (isset(FIND_BOOK_LICENCES[$licence])) {
        find_book_licence_set($pdo, $bookId, 'plates', $licence);
    }
}

// ---------------------------------------------------------------------------
// The licence and its history
// ---------------------------------------------------------------------------

/** The licence that holds now for a kind (plates; pictures later): [code, name, url]. */
function find_book_licence(PDO $pdo, array $book, string $kind = 'plates'): array
{
    $code = FIND_BOOK_LICENCE_DEFAULT;
    if (!$book['legacy']) {
        $stmt = $pdo->prepare('SELECT licence FROM map_find_book_licences WHERE book_id = ? AND kind = ? ORDER BY valid_from DESC LIMIT 1');
        $stmt->execute([$book['id'], $kind]);
        $code = (string) ($stmt->fetchColumn() ?: FIND_BOOK_LICENCE_DEFAULT);
    }
    if (!isset(FIND_BOOK_LICENCES[$code])) {
        $code = FIND_BOOK_LICENCE_DEFAULT;
    }
    [$name, $url] = FIND_BOOK_LICENCES[$code];
    // `open`: how much it lets others do (FIND_BOOK_LICENCE_OPENNESS) — the find's head compares two books by it.
    return ['code' => $code, 'name' => $name, 'url' => $url, 'open' => FIND_BOOK_LICENCE_OPENNESS[$code]];
}

/** @return list<array{licence: string, from: string}> newest first */
function find_book_licence_history(PDO $pdo, array $book, string $kind = 'plates'): array
{
    if ($book['legacy']) {
        return [];
    }
    $stmt = $pdo->prepare('SELECT licence, valid_from FROM map_find_book_licences WHERE book_id = ? AND kind = ? ORDER BY valid_from DESC');
    $stmt->execute([$book['id'], $kind]);
    return array_map(static fn(array $r): array => ['licence' => (string) $r['licence'], 'from' => (string) $r['valid_from']], $stmt->fetchAll());
}

/** A new licence from now on — a new row of the history, never an overwrite. Nothing when it is the one that holds. */
function find_book_licence_set(PDO $pdo, int $bookId, string $kind, string $code): void
{
    $newest = static function () use ($pdo, $bookId, $kind): string {
        $stmt = $pdo->prepare('SELECT licence FROM map_find_book_licences WHERE book_id = ? AND kind = ? ORDER BY valid_from DESC LIMIT 1');
        $stmt->execute([$bookId, $kind]);
        return (string) $stmt->fetchColumn();
    };
    if ($newest() === $code) {
        return;
    }
    /* A LICENCE NO HOMEPAGE EVER FETCHED WAS NEVER GIVEN. Every click saves
       since 01.01.2027, so trying two would leave both in the history as if
       they had held; what was not picked up yet is simply replaced. */
    $pdo->prepare('DELETE l FROM map_find_book_licences l JOIN map_find_books b ON b.id = l.book_id
                    WHERE l.book_id = ? AND l.kind = ? AND (b.last_fetch_at IS NULL OR l.valid_from > b.last_fetch_at)')
        ->execute([$bookId, $kind]);
    if ($newest() === $code) {
        return;
    }
    $pdo->prepare('INSERT INTO map_find_book_licences (book_id, kind, licence, valid_from) VALUES (?, ?, ?, NOW())
                   ON DUPLICATE KEY UPDATE licence = VALUES(licence)')
        ->execute([$bookId, $kind, $code]);
}

/** Whether $to takes something away that $from gave — the change asks for the „already out stays free" warning. */
function find_book_licence_tighter(string $from, string $to): bool
{
    return (FIND_BOOK_LICENCE_OPENNESS[$to] ?? 0) < (FIND_BOOK_LICENCE_OPENNESS[$from] ?? 0);
}

// ---------------------------------------------------------------------------
// The release of a plate, per find book
// ---------------------------------------------------------------------------

/**
 * Where a plate stands in each of its maker's find books: ticked or not,
 * which other photographers agreed to THIS book, whether it shows there,
 * and the licence it carries there. The addition (`note`) is the plate's.
 *
 * @return array{note: string, others: list<array{id: int, name: string, full: string}>, credit: list<string>, gone: bool, books: list<array{id: int, site: string, published: bool, cleared: list<int>, shown: bool, licence: array}>}
 *         gone: a picture on it is no longer at the find, so no book shows it (plate_picture_gone)
 */
function find_book_plate_state(PDO $pdo, array $plate): array
{
    $maker = (int) $plate['user_id'];
    $people = plate_photographers($pdo, $plate);
    $others = [];
    $credit = [];
    foreach ($people as $id => $p) {
        if ($p['full'] !== '') {
            $credit[] = $p['full'];
        }
        if ($id !== $maker) {
            $others[] = $p;
        }
    }
    $rows = [];
    if (find_books_ready($pdo)) {
        $stmt = $pdo->prepare('SELECT book_id, cleared_users FROM map_find_book_plates WHERE plate_id = ?');
        $stmt->execute([(int) $plate['id']]);
        foreach ($stmt as $r) {
            $rows[(int) $r['book_id']] = array_map('intval', json_decode((string) ($r['cleared_users'] ?? ''), true) ?: []);
        }
    } elseif (($plate['published_at'] ?? null) !== null) {
        $rows[0] = array_map('intval', json_decode((string) ($plate['cleared_users'] ?? ''), true) ?: []);
    }
    $gone = plate_picture_gone($pdo, $plate);
    $books = [];
    foreach (find_books_of($pdo, $maker) as $book) {
        $published = array_key_exists($book['id'], $rows);
        $cleared = $published ? array_values(array_intersect(array_column($others, 'id'), $rows[$book['id']])) : [];
        $books[] = [
            'id'        => $book['id'],
            'site'      => publication_host($book['site_url']),
            'published' => $published,
            'cleared'   => $cleared,
            'shown'     => $published && !$gone && count($cleared) === count($others),
            'licence'   => find_book_licence($pdo, $book),
        ];
    }
    return [
        'note'   => (string) ($plate['licence_note'] ?? ''),
        'others' => array_values($others),
        'credit' => $credit,
        'gone'   => $gone,
        'books'  => $books,
    ];
}

/**
 * Tick or untick a plate in one find book, with the photographers who
 * agreed to it there. Its maker alone. Ticking with one of them missing is
 * refused, so the window cannot release what the site would hold back.
 * Throws InvalidArgumentException for the user.
 */
function find_book_plate_set(PDO $pdo, int $userId, int $bookId, int $plateId, bool $on, array $cleared): void
{
    $plate = find_book_own_plate($pdo, $userId, $plateId);
    if (find_book_get($pdo, $userId, $bookId) === null) {
        throw new InvalidArgumentException(t('Diese Homepage ist nicht mehr verbunden.'));
    }
    $others = array_keys(array_diff_key(plate_photographers($pdo, $plate), [$userId => true]));
    $cleared = array_values(array_intersect($others, array_map('intval', $cleared)));
    if ($on && count($cleared) < count($others)) {
        throw new InvalidArgumentException(t('Auf der Tafel sind Bilder von anderen. Bestätige erst, dass sie einverstanden sind.'));
    }
    if (!$on) {
        $pdo->prepare('DELETE FROM map_find_book_plates WHERE book_id = ? AND plate_id = ?')->execute([$bookId, $plateId]);
        return;
    }
    $pdo->prepare('INSERT INTO map_find_book_plates (book_id, plate_id, released_at, cleared_users) VALUES (?, ?, NOW(), ?)
                   ON DUPLICATE KEY UPDATE cleared_users = VALUES(cleared_users)')
        ->execute([$bookId, $plateId, $cleared !== [] ? json_encode($cleared) : null]);
}

/**
 * A photographer's consent for one find book, without touching the tick —
 * the find's head stores each box as it is clicked, and a consent may come
 * before the release.
 */
function find_book_plate_clear(PDO $pdo, int $userId, int $bookId, int $plateId, array $cleared): void
{
    $plate = find_book_own_plate($pdo, $userId, $plateId);
    $others = array_keys(array_diff_key(plate_photographers($pdo, $plate), [$userId => true]));
    $cleared = array_values(array_intersect($others, array_map('intval', $cleared)));
    $pdo->prepare('UPDATE map_find_book_plates SET cleared_users = ? WHERE book_id = ? AND plate_id = ?')
        ->execute([$cleared !== [] ? json_encode($cleared) : null, $bookId, $plateId]);
}

/** The licence's addition — the plate's, for every find book. */
function find_book_plate_note(PDO $pdo, int $userId, int $plateId, string $note): void
{
    find_book_own_plate($pdo, $userId, $plateId);
    $note = trim(preg_replace('/\s+/u', ' ', $note) ?? '');
    if (mb_strlen($note) > PLATE_LICENCE_NOTE_MAX) {
        throw new InvalidArgumentException(t('Der Zusatz ist zu lang.'));
    }
    $pdo->prepare('UPDATE map_plates SET licence_note = ? WHERE id = ?')->execute([$note !== '' ? $note : null, $plateId]);
}

function find_book_own_plate(PDO $pdo, int $userId, int $plateId): array
{
    $stmt = $pdo->prepare('SELECT * FROM map_plates WHERE id = ?');
    $stmt->execute([$plateId]);
    $plate = $stmt->fetch();
    if ($plate === false || (int) $plate['user_id'] !== $userId) {
        throw new InvalidArgumentException(t('Diese Tafel ist nicht deine — oder es gibt sie nicht mehr.'));
    }
    return $plate;
}
