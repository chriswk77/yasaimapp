<?php
/**
 * THE FUNDBUCH — one's released finds, handed to a small package on one's
 * own homepage (migration 0202, api/v1/publication.php).
 *
 * WHERE IT COMES FROM. The first public find book was built into this
 * installation: its pages read this database and this code directly and
 * therefore could stand only on the same server. On 25.11.2026 the question
 * was how OTHER users get one on their own homepage, and where the pictures
 * lie then: „Kann sich die externe Seite dann die Fotos aus der Cloud
 * holen? Über unseren Server, der den Schlüssel aufbewahrt …" — and the
 * call: „dann bau mal als Paket um und wir testen es dann direkt bei WK
 * Pilz."
 *
 * THE PACKAGE FETCHES, THIS SERVER HANDS OUT ONCE. A find book is a folder
 * of a few PHP files on anybody's webspace, without a database. It asks
 * this file for the list of released finds and for each plate page it does
 * not hold yet; this server fetches that page from the owner's cloud —
 * only it holds the cloud's key —, makes it ready and passes it through.
 * From then on the page lies on the owner's webspace: his pictures on his
 * site, under his Impressum, and no visitor of his ever reaches this
 * server. THREE ALTERNATIVES WERE DISCARDED: hosting everybody's find book
 * here (the pictures would lie on this server — against „no cloud, no
 * copy" —, every page view would land here, and the operator would be the
 * host of other people's public pages); relaying each picture per visitor
 * (slow, and the clouds throttle it); public cloud links in the page (they
 * expire or are blocked). NOTHING IS KEPT HERE on the way: the bytes pass
 * through the request („ein Auslieferungsordner … danach werden die Bilder
 * wieder gelöscht" was the first thought; passing through needs no folder
 * and leaves nothing to sweep).
 *
 * ITS OWN KEY. The package carries a key in a file on a web server, so it
 * is NOT a device token (map_tokens is the whole account): it reads what
 * its owner released and nothing else. Only its hash is kept; the key is
 * shown once, in the settings (publication_content.php).
 *
 * WHAT IS PUBLIC — decided here, once, for every find book:
 *   - a find of the owner, not in the trash, whose plate he RELEASED in
 *     the find's head (plate_publish.php) and whose other photographers he
 *     confirmed;
 *   - with a species reference on its title — which leaves out open names,
 *     „cf.", „s. l.", „spec." (20.11.2026: „so lassen") — and a
 *     „Bestimmungssicherheit" that says sicher (the same positive list the
 *     picture stamps use);
 *   - THE PLATE IS THE PICTURE (20.11.2026: „zeig mir nur die Tafeln und
 *     nur Funde mit Tafeln"): it carries the edits already, drawn by the
 *     plate editor; no single photo goes out;
 *   - of the place: the municipality, state, country and the
 *     Messtischblatt with its QUARTER, about 5.5 × 5.5 km (21.11.2026:
 *     „Das macht die DGFM auch mit ihren Funden. Das passt schon an
 *     Grobheit") — never the finer parts, never a coordinate. What a PLATE
 *     prints is its maker's choice and goes out as it is (20.11.2026:
 *     „nicht aussortieren. Das ist dann bewusst gewählt").
 *
 * A CONTRACT: the package is a client on somebody else's server and cannot
 * be redeployed with a push. Fields are added, never renamed; `v` says the
 * version.
 */

declare(strict_types=1);

require_once __DIR__ . '/plate_publish.php';
require_once __DIR__ . '/find_book_comments.php';
require_once __DIR__ . '/homepage_package.php';

/**
 * The newest version this server answers in (docs/fundbuch-schnittstelle.md).
 * 1: one find book per account, everything fixed (25.11.2026). 2: several
 * find books, each with its settings, its licence and its ticks, and a
 * package that says what it is (02.12.2026). A GET without the package's
 * word is still answered in 1.
 */
const PUBLICATION_VERSION = 2;
/** Long edge of a tile, and the most a plate page keeps — it is text and lines, so it stays large. */
const PUBLICATION_EDGE_SMALL = 720;
const PUBLICATION_EDGE_LARGE = 2600;
const PUBLICATION_JPEG_QUALITY = 84;
/**
 * Part of every picture's name. Raised when the way a picture is made
 * changes, so every find book fetches its pictures anew.
 */
const PUBLICATION_FORMAT = 1;

/* ONLY WHAT IS SURELY NAMED (20.11.2026, after a bare genus stood on the
   page: „steht bestimmt auf unbestimmt statt auf makroskopisch,
   mikroskopisch oder genetisch sicher"). A genus resolves to a species
   reference as well, so the reference alone let it through; the find's own
   „Bestimmungssicherheit" is what says it is done. */
const PUBLICATION_CERTAIN_FIELD = 'Bestimmungssicherheit';
const PUBLICATION_CERTAIN_LEVELS = ['makroskopisch sicher', 'mikroskopisch sicher', 'genetisch sicher'];

const PUBLICATION_STATE_NAMES = [
    'BAW' => 'Baden-Württemberg', 'BAY' => 'Bayern', 'BLN' => 'Berlin',
    'BRB' => 'Brandenburg', 'BRM' => 'Bremen', 'HAM' => 'Hamburg',
    'HES' => 'Hessen', 'MVP' => 'Mecklenburg-Vorpommern', 'NDS' => 'Niedersachsen',
    'NRW' => 'Nordrhein-Westfalen', 'RLP' => 'Rheinland-Pfalz', 'SAL' => 'Saarland',
    'SAC' => 'Sachsen', 'SAH' => 'Sachsen-Anhalt', 'SLH' => 'Schleswig-Holstein',
    'THU' => 'Thüringen',
];
const PUBLICATION_COUNTRY_NAMES = [
    'DE' => 'Deutschland', 'AT' => 'Österreich', 'CH' => 'Schweiz', 'IT' => 'Italien',
    'FR' => 'Frankreich', 'NL' => 'Niederlande', 'BE' => 'Belgien', 'LU' => 'Luxemburg',
    'DK' => 'Dänemark', 'PL' => 'Polen', 'CZ' => 'Tschechien', 'ES' => 'Spanien',
    'PT' => 'Portugal', 'SE' => 'Schweden', 'NO' => 'Norwegen', 'FI' => 'Finnland',
    'SI' => 'Slowenien', 'HR' => 'Kroatien', 'GB' => 'Vereinigtes Königreich',
];

// ---------------------------------------------------------------------------
// The registration — whose find book stands where
// ---------------------------------------------------------------------------

function publication_ready(PDO $pdo): bool
{
    return find_books_any_ready($pdo);
}

/** The account's find book, or null. */
function publication_of(PDO $pdo, int $userId): ?array
{
    if (!publication_ready($pdo)) {
        return null;
    }
    $stmt = $pdo->prepare('SELECT * FROM map_publications WHERE user_id = ?');
    $stmt->execute([$userId]);
    return $stmt->fetch() ?: null;
}

/** The find book a key opens, or null — and the moment it asked is noted. */
function publication_by_key(PDO $pdo, string $key): ?array
{
    if ($key === '' || !publication_ready($pdo)) {
        return null;
    }
    $stmt = $pdo->prepare('SELECT * FROM map_publications WHERE key_hash = ?');
    $stmt->execute([hash('sha256', $key)]);
    return $stmt->fetch() ?: null;
}

/**
 * Where this account's finds go public, as the find's head names it
 * („example.org") — or null: he has no find book, and nothing about
 * publishing is shown to him.
 */
function publication_site_label(PDO $pdo, ?array $user): ?string
{
    if ($user === null) {
        return null;
    }
    // Several since 0210 — the first names them; the find's head lists each.
    $book = find_books_of($pdo, (int) $user['id'])[0] ?? null;
    return $book !== null ? publication_host($book['site_url']) : null;
}

/** The site's host as the find's head names it („example.org"). */
function publication_host(string $siteUrl): string
{
    return preg_replace('/^www\./', '', (string) parse_url($siteUrl, PHP_URL_HOST));
}

/**
 * A homepage's address as it is kept: https://host/path/ — with the scheme
 * added where it was left out and one slash at the end, so „impressum.php"
 * can be hung on. Throws InvalidArgumentException for the user.
 */
function publication_url(string $typed): string
{
    $url = trim($typed);
    if ($url !== '' && !preg_match('~^https?://~i', $url)) {
        $url = 'https://' . $url;
    }
    $p = parse_url($url);
    if ($p === false || empty($p['host']) || !str_contains($p['host'], '.') || isset($p['query']) || isset($p['fragment'])
        || isset($p['user']) || strlen($url) > 250) {
        throw new InvalidArgumentException(t('Das ist keine Adresse einer Homepage. Ein Beispiel: https://beispiel.de/'));
    }
    return strtolower($p['scheme']) . '://' . strtolower($p['host']) . (isset($p['port']) ? ':' . $p['port'] : '')
        . rtrim($p['path'] ?? '', '/') . '/';
}

/**
 * Set up the account's find book, or give it a new address. A NEW KEY is
 * minted the first time and whenever $newKey asks — the old one stops
 * working that moment. Returns the key where one was minted, else null:
 * it cannot be shown again later, only its hash is kept.
 */
function publication_save(PDO $pdo, int $userId, string $typedUrl, bool $newKey = false): ?string
{
    $url = publication_url($typedUrl);
    $has = publication_of($pdo, $userId);
    if ($has !== null && !$newKey) {
        $pdo->prepare('UPDATE map_publications SET site_url = ? WHERE user_id = ?')->execute([$url, $userId]);
        return null;
    }
    $key = bin2hex(random_bytes(32));
    $pdo->prepare('INSERT INTO map_publications (user_id, site_url, key_hash, created_at) VALUES (?, ?, ?, NOW())
                   ON DUPLICATE KEY UPDATE site_url = VALUES(site_url), key_hash = VALUES(key_hash)')
        ->execute([$userId, $url, hash('sha256', $key)]);
    return $key;
}

/** The find book ends: the key stops working. What lies on the homepage stays there — it is the owner's webspace. */
function publication_remove(PDO $pdo, int $userId): void
{
    $pdo->prepare('DELETE FROM map_publications WHERE user_id = ?')->execute([$userId]);
}

// ---------------------------------------------------------------------------
// What is public
// ---------------------------------------------------------------------------

/**
 * The finds a find book shows, read from the database alone — no cloud —,
 * in the shape of version 2 (docs/fundbuch-schnittstelle.md, 6.1): only
 * what is ticked for THIS book and switched on in ITS settings. What is off
 * is not in the answer at all, so a package cannot show it.
 *
 * Each plate page carries the name its files have at the find book (`k`, a
 * hash of WHICH page in WHICH state under WHICH credit and licence: a
 * redrawn plate, a changed addition, a new licence make a new name, so no
 * visitor's browser keeps the old picture — and nothing in it says where
 * the page lies in the cloud) and the id to ask this server for it (`id`).
 *
 * `notes` say to the owner why a TICKED find is missing; an unticked one is
 * not missing, it was never meant.
 *
 * @return array{finds: list<array>, notes: list<string>, points?: array<string, int>} points: the public id of each find → its point
 */
function publication_plan(PDO $pdo, array $book): array
{
    require_once __DIR__ . '/species.php';
    require_once __DIR__ . '/point_keyings.php';
    require_once __DIR__ . '/place_names.php';

    $userId = $book['user_id'];
    $settings = $book['settings'];
    $siteUrl = $book['site_url'];
    $licence = find_book_licence($pdo, $book, 'plates');
    $notes = [];
    $hasDistrict = column_exists($pdo, 'map_points', 'district');
    $q = $pdo->prepare(
        'SELECT p.id, p.title, p.found_at, p.municipality, p.region, p.country, p.mtb, p.find_number, p.extra_species, p.extra,
                p.mtb_quadrant, p.elevation_m, p.protected_area, p.note, p.lat, p.lon' . ($hasDistrict ? ', p.district' : '') . '
           FROM map_points p
          WHERE p.user_id = ? AND p.deleted_at IS NULL
            AND EXISTS (SELECT 1 FROM map_plates pl JOIN map_plate_images i ON i.plate_id = pl.id
                         WHERE pl.point_id = p.id AND pl.user_id = p.user_id)'
    );
    $q->execute([$userId]);
    $points = [];
    foreach ($q as $row) {
        $points[(int) $row['id']] = $row;
    }
    /* A PLATE TICKED BUT WITH NO PAGE IN THE CLOUD (13.12.2026). The book
       takes a plate as the page the editor laid into the cloud; until one
       lies there the find is left out above — and was left out without a
       word, while the globe stood green. Named here, so the round's report
       says why. */
    $q = $pdo->prepare(
        'SELECT pl.*, p.find_number, p.title AS point_title
           FROM map_plates pl JOIN map_points p ON p.id = pl.point_id
          WHERE pl.user_id = ? AND p.user_id = pl.user_id AND p.deleted_at IS NULL
            AND NOT EXISTS (SELECT 1 FROM map_plate_images i WHERE i.plate_id = pl.id)'
    );
    $q->execute([$userId]);
    foreach ($q as $plate) {
        foreach (find_book_plate_state($pdo, $plate)['books'] as $b) {
            if ($b['id'] === $book['id'] && $b['published']) {
                $notes[] = sprintf('%s „%s": Tafel liegt noch nicht als Bild in der Cloud — erst dann wird sie gezeigt.',
                    publication_find_label(['id' => $plate['point_id'], 'find_number' => $plate['find_number']]),
                    trim((string) $plate['point_title']));
            }
        }
    }
    if ($points === []) {
        return ['finds' => [], 'notes' => [...$notes, 'Keine Funde mit Tafel gefunden.']];
    }
    $ids = array_keys($points);
    $in  = implode(',', array_fill(0, count($ids), '?'));

    /* ONLY WHAT IS TICKED FOR THIS BOOK, UNDER ITS LICENCE (find_books.php).
       Asked anew on every call, so a friend's picture added after the
       release takes the plate out until he agrees to this book too. */
    $rights = [];
    $q = $pdo->prepare("SELECT * FROM map_plates WHERE user_id = ? AND point_id IN ($in)");
    $q->execute([$userId, ...$ids]);
    foreach ($q as $plate) {
        $state = find_book_plate_state($pdo, $plate);
        $here = null;
        foreach ($state['books'] as $b) {
            if ($b['id'] === $book['id']) {
                $here = $b;
            }
        }
        if ($here === null || !$here['published']) {
            continue;
        }
        $point = $points[(int) $plate['point_id']];
        if ($state['gone']) {
            $notes[] = sprintf('%s „%s": Auf der Tafel ist ein Foto, das nicht mehr bei diesem Fund liegt. Nimm es in der Tafel heraus.',
                publication_find_label($point), trim((string) $point['title']));
            continue;
        }
        if (!$here['shown']) {
            $waiting = array_map(static fn(array $o): string => $o['name'],
                array_filter($state['others'], static fn(array $o): bool => !in_array($o['id'], $here['cleared'], true)));
            $notes[] = sprintf('%s „%s": Tafel wartet auf das Einverständnis von %s.',
                publication_find_label($point), trim((string) $point['title']), implode(', ', $waiting));
            continue;
        }
        $rights[(int) $plate['id']] = [
            'by' => $state['credit'], 'licence' => $licence['name'], 'code' => $licence['code'],
            'url' => $licence['url'], 'note' => $state['note'],
        ];
    }

    // The plate pages, in the plate's own order.
    $plates = [];
    $q = $pdo->prepare("SELECT pl.id AS plate_id, pl.point_id, i.page, i.fileid, i.hash, i.width, i.height, i.updated_at
                          FROM map_plates pl JOIN map_plate_images i ON i.plate_id = pl.id
                         WHERE pl.user_id = ? AND pl.point_id IN ($in)
                         ORDER BY pl.id, i.page");
    $q->execute([$userId, ...$ids]);
    foreach ($q as $r) {
        $right = $rights[(int) $r['plate_id']] ?? null;
        if ($right === null) {
            continue;
        }
        $plates[(int) $r['point_id']][] = [
            'id' => 't' . $r['plate_id'] . '-' . $r['page'],
            'k'  => publication_picture_key($r, $right, $siteUrl),
            'w'  => (int) $r['width'],
            'h'  => (int) $r['height'],
            'credit' => $right['by'],
            'note'   => $right['note'],
        ];
    }

    // German names in one sweep.
    $refs = [];
    foreach ($points as $id => $p) {
        $points[$id] += publication_find_basis($p);
        $ref = $points[$id]['ref'];
        if ($ref !== '') {
            $refs[] = $ref;
        }
    }
    $german = $refs === [] ? [] : species_german_names($pdo, array_values(array_unique($refs)));

    $finds = [];
    $pointOf = [];
    foreach ($points as $id => $p) {
        $title = trim((string) $p['title']);
        if (($plates[$id] ?? []) === []) {
            continue;
        }
        /* WHICH FINDS — a setting of the book since 02.12.2026 („Die
           Bestimmungssicherheit machen wir als Einstellung"). Without a
           species reference the name is open (a genus alone, „cf.",
           „s. l."); those need „auch offene Namen". */
        $refusal = publication_find_refusal($p, $settings);
        if ($refusal === 'open') {
            $notes[] = sprintf('%s „%s": kein Name bis zur Art — auf dieser Homepage nicht gezeigt.', publication_find_label($p), $title);
            continue;
        }
        if ($refusal === 'certainty') {
            $notes[] = sprintf('%s „%s": Bestimmungssicherheit „%s" — auf dieser Homepage nicht gezeigt.',
                publication_find_label($p), $title, $p['certainty'] === '' ? 'leer' : $p['certainty']);
            continue;
        }
        $day = substr((string) ($p['found_at'] ?? ''), 0, 10);
        $find = [
            'id'     => find_book_field_on($settings, 'Fundnummer') ? publication_find_label($p) : 'f' . $id,
            'name'   => $title,
            'german' => $german[$p['ref']] ?? '',
            'genus'  => strtok($title, ' ') ?: $title,
            'date'   => preg_match('/^\d{4}-\d{2}-\d{2}$/', $day) ? $day : '',
            'place'  => publication_find_place(
                $settings['place']['area'] >= 4 ? ['locality' => publication_find_locality($pdo, $p)] + $p : $p, $settings['place']),
            'facts'  => publication_find_facts($p, $settings),
            'plates' => $plates[$id],
        ];
        // The find number as a value of its own, so a package need not guess it out of `id`.
        if (find_book_field_on($settings, 'Fundnummer') && trim((string) ($p['find_number'] ?? '')) !== '') {
            $find['number'] = trim((string) $p['find_number']);
        }
        $description = publication_find_description($p);
        if ($settings['description'] && $description !== '') {
            $find['description'] = $description;
        }
        if ($settings['keyings']) {
            $find['keyings'] = publication_find_keyings($pdo, $userId, (int) $id);
        }
        $finds[] = $find;
        $pointOf[$find['id']] = (int) $id;
    }
    /* THE VISITORS' COMMENTS (find_book_comments.php) — under every find,
       an empty list included, so a package can tell „none yet" from „not
       switched on". Only where the book takes them. */
    if ($finds !== [] && find_book_comments_open($pdo, $book)) {
        $comments = find_book_comments_for($pdo, $book, array_values($pointOf));
        foreach ($finds as $i => $f) {
            $finds[$i]['comments'] = $comments[$pointOf[$f['id']]] ?? [];
        }
    }
    usort($finds, static fn(array $a, array $b): int => [$b['date'], $b['id']] <=> [$a['date'], $a['id']]);
    return ['finds' => $finds, 'notes' => $notes, 'points' => $pointOf];
}

/**
 * The same finds in the shape of version 1 — for a package that never
 * learnt version 2 (a GET without its self-description). The book's
 * settings hold here too, as far as version 1 can carry them: a field that
 * is off is missing from `details`, the place stops at the sheet's quarter.
 */
function publication_plan_v1(PDO $pdo, array $book, array $plan): array
{
    $licence = find_book_licence($pdo, $book, 'plates');
    $finds = [];
    foreach ($plan['finds'] as $f) {
        $details = [];
        $certainty = '';
        foreach ($f['facts'] as $fact) {
            if ($fact[0] === PUBLICATION_CERTAIN_FIELD) {
                $certainty = $fact[1];
                continue;
            }
            $details[] = $fact;
        }
        if (isset($f['description'])) {
            $details[] = [FIND_DESCRIPTION, $f['description']];
        }
        $first = $f['plates'][0];
        $finds[] = [
            'id' => $f['id'], 'name' => $f['name'], 'german' => $f['german'], 'genus' => $f['genus'], 'date' => $f['date'],
            'place'   => $f['place']['municipality'] ?? '',
            'state'   => $f['place']['state'] ?? '',
            'country' => $f['place']['country'] ?? '',
            'certainty' => $certainty,
            'mtb'     => $f['place']['mtb'] ?? '',
            'quarter' => substr($f['place']['quarter'] ?? '', 0, 1),
            'details' => $details,
            'keyings' => $f['keyings'] ?? [],
            'plates'  => array_map(static fn(array $pg): array => ['id' => $pg['id'], 'k' => $pg['k'], 'w' => $pg['w'], 'h' => $pg['h']], $f['plates']),
            'rights'  => ['by' => $first['credit'], 'licence' => $licence['name'], 'url' => $licence['url'], 'note' => $first['note']],
        ];
    }
    return $finds;
}

/**
 * The place as the book lets it out (find_books.php, find_book_place): each of
 * the three parts alone, and only what its precision allows is in the answer.
 * The SHEET exists only in Germany, where the grid is; `quarter` holds as many
 * digits of the stored quadrant (1 NW, 2 NE, 3 SW, 4 SE) as the setting says:
 * „3", „32" or „321". `locality` is the Ortslage, the nearest name within a
 * kilometre (publication_find_locality) — near the find, not around it.
 *
 * @param array{area: int, sheet: ?int, coordinate: bool} $set
 */
function publication_find_place(array $p, array $set): array
{
    $country = strtoupper(trim((string) ($p['country'] ?? '')));
    $place = [];
    if ($set['area'] >= 1) {
        $place['country'] = PUBLICATION_COUNTRY_NAMES[$country] ?? $country;
        $place['state'] = PUBLICATION_STATE_NAMES[strtoupper(trim((string) ($p['region'] ?? '')))] ?? '';
    }
    foreach ([2 => 'municipality', 3 => 'district', 4 => 'locality'] as $from => $part) {
        if ($set['area'] >= $from) {
            $place[$part] = trim((string) ($p[$part] ?? ''));
        }
    }
    if ($set['sheet'] !== null) {
        $sheet = trim((string) ($p['mtb'] ?? ''));
        $inGrid = $country === 'DE' && preg_match('/^\d{4}$/', $sheet) === 1;
        $place['mtb'] = $inGrid ? $sheet : '';
        if ($set['sheet'] > 0) {
            $place['quarter'] = $inGrid && preg_match('/^[1-4]{1,' . $set['sheet'] . '}/', trim((string) ($p['mtb_quadrant'] ?? '')), $m) ? $m[0] : '';
        }
    }
    if ($set['coordinate'] && $p['lat'] !== null && $p['lon'] !== null) {
        $place['lat'] = round((float) $p['lat'], 6);
        $place['lon'] = round((float) $p['lon'], 6);
    }
    return $place;
}

/**
 * The Ortslage of a find: the nearest field name, hamlet, wood or peak
 * (place_names.php). Looked up with the find's state rather than read from
 * map_points.place_name, which knows no state — a name barred for one
 * (PLACE_NAME_STATES) must not stand on a homepage either.
 */
function publication_find_locality(PDO $pdo, array $p): string
{
    if (!place_names_ready($pdo) || !is_numeric($p['lat'] ?? null) || !is_numeric($p['lon'] ?? null)) {
        return '';
    }
    return place_name_at($pdo, (float) $p['lat'], (float) $p['lon'], (string) ($p['region'] ?? ''));
}

/** The name of a page's files at the find book — see publication_plan. $page: a row of map_plate_images. */
function publication_picture_key(array $page, array $rights, string $siteUrl): string
{
    return substr(hash('sha256', implode('|', [
        'fundbuch', PUBLICATION_FORMAT, $page['plate_id'], $page['page'], $page['fileid'], $page['hash'], $page['updated_at'],
        // Without the licence's code: its name says the same, and the names stay what version 1 made of them — no page is fetched twice for it.
        json_encode(array_diff_key($rights, ['code' => true]), JSON_UNESCAPED_UNICODE), $siteUrl,
    ])), 0, 20);
}

/* EVERY FIELD THE FIND HAS, EACH ONLY WHERE THE BOOK LETS IT OUT
   (20.11.2026: „Einfach alles, was wir haben"; 02.12.2026: „Das muss alles
   als Einstellungen immer pro Fundbuch einzeln freigegeben werden
   können"). Every field as it is kept in `extra` — the fixed ones in the
   order the point window shows them, then whatever a list adds of its own
   — and the point's own: the height, the protected area, the note. Each
   goes through find_book_field_on(): by default the fixed and the point's
   ones go out except the note („Notizen sind intern", 26.11.2026), a list's
   own field only once it is ticked. THE COORDINATE is not a field: it goes
   with the place's step (publication_find_place). The find number is not a
   row either: it is the find's `id`. THE DESCRIPTION has a switch and a
   key of its own (publication_find_description): it is prose and stands
   last (26.11.2026: „oben einfach die kurzen Daten haben zum Fund. Und
   unten unsere Fundbeschreibung"). */
const PUBLICATION_DETAIL_ORDER = ['Finder', 'Bestimmer', PUBLICATION_CERTAIN_FIELD, 'Anzahl / Menge', 'Substrat / Wirt',
    'Begleitvegetation', 'Geruch', 'Geschmack', 'Sporenpulverfarbe', 'Beleg-Nr.', 'Beleg aufbewahrt'];

/** The find's fields as one value each — a list joined, a yes/no in words. */
function publication_field_text(mixed $v): string
{
    if (is_bool($v)) return $v ? 'ja' : 'nein';
    if (is_array($v)) return implode(', ', array_filter(array_map(static fn($x) => is_scalar($x) ? trim((string) $x) : '', $v)));
    return is_scalar($v) ? trim((string) $v) : '';
}

/** The find's `extra`, with the description under its present name (find_fields.php). */
function publication_find_extra(array $p): array
{
    require_once __DIR__ . '/find_fields.php';
    $extra = json_decode((string) ($p['extra'] ?? ''), true);
    $extra = is_array($extra) ? find_extra_carry($extra) : [];
    // Until migration 0203 a carried description stands under both keys — the old one is not said twice.
    if (array_key_exists(FIND_DESCRIPTION, $extra) && !find_description_moved()) {
        unset($extra[FIND_DESCRIPTION_FORMER]);
    }
    return $extra;
}

/** @return list<array{0: string, 1: string, 2?: string}> label, value, and for the spore print its colour */
function publication_find_facts(array $p, array $settings): array
{
    $extra = publication_find_extra($p);
    unset($extra[FIND_DESCRIPTION]);
    $out = [];
    $keys = [...array_intersect(PUBLICATION_DETAIL_ORDER, array_keys($extra)), ...array_diff(array_keys($extra), PUBLICATION_DETAIL_ORDER)];
    foreach ($keys as $key) {
        $key = (string) $key;
        $value = publication_field_text($extra[$key]);
        if ($value === '' || !find_book_field_on($settings, $key)) continue;
        // The spore print is stored as „group: words #rrggbb" (findtraits.js) — the words, and the colour as a square.
        if ($key === 'Sporenpulverfarbe' && preg_match('/^(.+?):\s*(.*?)\s*(#[0-9a-f]{6})$/i', $value, $m)) {
            $out[] = [$key, trim($m[2]) !== '' ? trim($m[2]) : trim($m[1]), strtoupper($m[3])];
            continue;
        }
        $out[] = [$key, $value];
    }
    if ($p['elevation_m'] !== null && $p['elevation_m'] !== '' && find_book_field_on($settings, 'Höhe')) {
        $out[] = ['Höhe', (int) round((float) $p['elevation_m']) . ' m'];
    }
    if (trim((string) ($p['protected_area'] ?? '')) !== '' && find_book_field_on($settings, 'Schutzgebiet')) {
        $out[] = ['Schutzgebiet', trim((string) $p['protected_area'])];
    }
    if (trim((string) ($p['note'] ?? '')) !== '' && find_book_field_on($settings, 'Notiz')) {
        $out[] = ['Notiz', trim((string) $p['note'])];
    }
    return $out;
}

/** The find's description, or '' — whether it goes out is the book's switch. */
function publication_find_description(array $p): string
{
    return publication_field_text(publication_find_extra($p)[FIND_DESCRIPTION] ?? null);
}

/**
 * THE KEY WAYS — the confirmed ones, as a plate gets them
 * (point_keyings_plate): book, key, the couplets walked („1a → 4b"), the
 * result and the remarks written on the way. Numbers and names only, no
 * text of the book. Another keyer's way carries his name. A way confirmed
 * with reservation says so in `doubt`, only then (01.01.2027: „Eine bestätigte
 * Art grün, eine mit Vorbehalt bestätigte Art … Orange"): the mark in the
 * name alone would not do, for a key may end in an „agg." one is sure of.
 */
function publication_find_keyings(PDO $pdo, int $userId, int $pointId): array
{
    if (!function_exists('point_keyings_plate')) return [];
    try {
        $ways = point_keyings_plate($pdo, $userId, $pointId);
    } catch (Throwable $e) {
        return [];
    }
    $out = [];
    foreach ($ways as $w) {
        $keys = array_values(array_filter(array_map(static fn($k) => trim((string) ($k['title'] ?? '')), (array) ($w['keys'] ?? []))));
        $out[] = [
            'book'    => trim((string) ($w['book'] ?? '')),
            ...(!empty($w['year']) ? ['year' => (int) $w['year']] : []),   // when the book appeared; missing where the tool does not know
            'keys'    => $keys !== [] ? $keys : array_values(array_filter([trim((string) ($w['key'] ?? ''))])),
            'steps'   => array_values(array_map(static fn($s) => trim((string) ($s['label'] ?? '')) . (empty($s['sure']) ? '?' : ''), (array) ($w['steps'] ?? []))),
            'result'  => trim((string) ($w['result'] ?? '')),
            ...(!empty($w['doubt']) ? ['doubt' => (string) $w['doubt']] : []),
            'remarks' => array_values(array_filter(array_map(static fn($r) => trim((string) ($r['text'] ?? '')), (array) ($w['remarks'] ?? [])))),
            'by'      => empty($w['mine']) ? trim((string) ($w['by'] ?? '')) : '',
        ];
    }
    return $out;
}

/** The find's public label — its number („Y-00033"), or a neutral one built from the id. */
/**
 * What a find book judges a find by: its species reference (empty for an
 * open name — a genus alone, „cf.", „s. l.") and its certainty.
 *
 * @return array{ref: string, certainty: string}
 */
function publication_find_basis(array $p): array
{
    $species = json_decode((string) ($p['extra_species'] ?? ''), true);
    $extra = json_decode((string) ($p['extra'] ?? ''), true);
    return [
        'ref'       => is_array($species[''] ?? null) ? (string) (array_values($species[''])[0] ?? '') : '',
        'certainty' => trim((string) (is_array($extra) ? ($extra[PUBLICATION_CERTAIN_FIELD] ?? '') : '')),
    ];
}

/**
 * Whether the book's „Welche Funde" leaves a find out: 'open' (no name to
 * the species, open names off), 'certainty' (not among the book's levels)
 * or null. ONE RULE FOR THE ROUND AND THE GLOBE (13.12.2026): the plan
 * leaves the find out by it, and the find's globe menu says it before the
 * homepage fetches — a ticked plate that never arrived, with a green globe
 * over it, was the reason (publication_find_verdict).
 *
 * @param array{ref: string, certainty: string} $basis
 */
function publication_find_refusal(array $basis, array $settings): ?string
{
    if ($basis['ref'] === '' && !$settings['open_names']) {
        return 'open';
    }
    if (!in_array($basis['certainty'], $settings['certainty'], true)) {
        return 'certainty';
    }
    return null;
}

/**
 * Why a find book leaves the find of a ticked plate out, as a sentence for
 * its maker — or null where nothing of the find's own keeps it off. The
 * consents and the page in the cloud are said by the menu itself
 * (findpublish.js); these are the rest of publication_plan's filters.
 */
function publication_find_verdict(PDO $pdo, array $book, array $plate): ?string
{
    $q = $pdo->prepare('SELECT id, user_id, deleted_at, extra_species, extra FROM map_points WHERE id = ?');
    $q->execute([(int) $plate['point_id']]);
    $p = $q->fetch();
    if ($p === false || $p['deleted_at'] !== null) {
        return t('Noch nicht zu sehen: Der Fund liegt im Papierkorb.');
    }
    // The plan reads the book owner's own finds only — a plate on a find somebody else holds stays out.
    if ((int) $p['user_id'] !== (int) $plate['user_id']) {
        return t('Noch nicht zu sehen: Deine Homepage zeigt nur Funde, die in deiner eigenen Liste liegen. Dieser Fund gehört jemand anderem.');
    }
    if (plate_picture_gone($pdo, $plate)) {
        return t('Noch nicht zu sehen: Auf der Tafel ist ein Foto, das nicht mehr bei diesem Fund liegt. Öffne die Tafel und nimm das Foto heraus, oder setze ein anderes ein.');
    }
    $basis = publication_find_basis($p);
    return match (publication_find_refusal($basis, $book['settings'])) {
        'open' => t('Noch nicht zu sehen: Der Name geht nicht bis zur Art. Diese Homepage zeigt nur Arten. Das kannst du in den Einstellungen unter „Homepage“ ändern, bei „Welche Funde werden gezeigt?“.'),
        'certainty' => t('Noch nicht zu sehen: Die Bestimmungssicherheit ist „%s“. Diese Homepage zeigt nur: %s. Das kannst du in den Einstellungen unter „Homepage“ ändern, bei „Welche Funde werden gezeigt?“.',
            $basis['certainty'] === '' ? t('leer') : $basis['certainty'], implode(', ', $book['settings']['certainty'])),
        default => null,
    };
}

function publication_find_label(array $p): string
{
    $n = trim((string) ($p['find_number'] ?? ''));
    return $n !== '' ? $n : 'fund-' . (int) $p['id'];
}

// ---------------------------------------------------------------------------
// One plate page, made ready and passed through
// ---------------------------------------------------------------------------

/**
 * One released plate page for the find book: fetched from the owner's
 * cloud, made ready, returned — and kept nowhere here.
 *
 * THE LARGE ONE AS IT LIES IN THE CLOUD (25.11.2026: „nimm die Datei
 * unverändert aus der Cloud"). A page is drawn at 200 dpi, 1654 × 2339,
 * under PUBLICATION_EDGE_LARGE — fitting it would change no pixel count and
 * only compress it a second time, which softens small print. So a JPEG that
 * needs no shrinking and no turning goes out byte for byte in its picture
 * data, only without its metadata blocks (publication_jpeg_plain). The
 * small one is shrunk for the tiles. Both carry the names and the licence
 * (publication_xmp).
 *
 * @param string $id  „t<plate>-<page>" as the plan names it
 * @return array{k: string, large: string, small: string}|null  null: no such released page of this account
 */
function publication_picture(PDO $pdo, array $book, string $id): ?array
{
    $userId = $book['user_id'];
    $siteUrl = $book['site_url'];
    if (!preg_match('/^t(\d+)-(\d+)$/', $id, $m)) {
        return null;
    }
    $stmt = $pdo->prepare('SELECT * FROM map_plates WHERE id = ? AND user_id = ?');
    $stmt->execute([(int) $m[1], $userId]);
    $plate = $stmt->fetch();
    if ($plate === false) {
        return null;
    }
    // Ticked for THIS book and everybody agreed to it — else this book does not get it.
    $state = find_book_plate_state($pdo, $plate);
    $shown = false;
    foreach ($state['books'] as $b) {
        $shown = $shown || ($b['id'] === $book['id'] && $b['shown']);
    }
    if (!$shown) {
        return null;
    }
    $stmt = $pdo->prepare('SELECT i.*, i.plate_id FROM map_plate_images i WHERE i.plate_id = ? AND i.page = ?');
    $stmt->execute([(int) $m[1], (int) $m[2]]);
    $page = $stmt->fetch();
    if ($page === false) {
        return null;
    }
    $stmt = $pdo->prepare('SELECT title, found_at FROM map_points WHERE id = ? AND user_id = ? AND deleted_at IS NULL');
    $stmt->execute([(int) $plate['point_id'], $userId]);
    $point = $stmt->fetch();
    if ($point === false) {
        return null;
    }

    require_once __DIR__ . '/cloud.php';
    $storage = cloud_storage_for($pdo, $userId, (string) ($page['provider'] ?: 'pcloud'));
    if ($storage === null) {
        throw new RuntimeException('Die Cloud ist nicht verbunden.');
    }
    $bytes = storage_file_bytes($storage, (string) $page['fileid'], 120_000_000);

    $licence = find_book_licence($pdo, $book, 'plates');
    $rights = ['by' => $state['credit'], 'licence' => $licence['name'], 'code' => $licence['code'],
               'url' => $licence['url'], 'note' => $state['note']];
    /* WHERE TO ASK FOR MORE: our own Fundbuch has the terms on its Impressum;
       a homepage somebody built himself (includes/homepage_guide.txt) need
       not have such a file, so there it is the homepage itself. */
    $ours = ($book['package']['package'] ?? HOMEPAGE_PACKAGE) === HOMEPAGE_PACKAGE;
    $xmp = publication_xmp($rights, trim((string) $point['title']), substr((string) $point['found_at'], 0, 4),
        $siteUrl . ($ours ? 'impressum.php#lizenz' : ''));
    ['large' => $large, 'small' => $small] = publication_picture_make($bytes, $xmp);
    return ['k' => publication_picture_key($page, $rights, $siteUrl), 'large' => $large, 'small' => $small];
}

/**
 * The two files of a picture from its original bytes.
 *
 * @return array{large: string, small: string}
 */
function publication_picture_make(string $bytes, string $xmp): array
{
    // thumb_upright, picture_icc and jpeg_with_icc; PICTURE_DECODE_PIXELS.
    require_once __DIR__ . '/thumbs.php';
    require_once __DIR__ . '/picture_fence.php';
    @ini_set('memory_limit', '1024M');
    $info = @getimagesizefromstring($bytes);
    if (!is_array($info) || $info[0] < 1) {
        throw new RuntimeException('Kein lesbares Bild.');
    }
    $mime = (string) $info['mime'];
    if (!in_array($mime, ['image/jpeg', 'image/png', 'image/webp'], true)) {
        throw new RuntimeException('Bildformat ' . $mime . ' wird nicht verarbeitet.');
    }
    if ($info[0] * $info[1] > PICTURE_DECODE_PIXELS) {
        throw new RuntimeException('Das Bild ist zu groß zum Verkleinern.');
    }
    $image = @imagecreatefromstring($bytes);
    if ($image === false) {
        throw new RuntimeException('Das Bild ließ sich nicht öffnen.');
    }
    $image = thumb_upright($image, $bytes, $mime);
    $icc = picture_icc($bytes, $mime);

    $asIs = $mime === 'image/jpeg' && max($info[0], $info[1]) <= PUBLICATION_EDGE_LARGE
        && publication_jpeg_upright($bytes) ? publication_jpeg_plain($bytes) : null;

    $large = publication_image_fit($image, PUBLICATION_EDGE_LARGE);
    imagedestroy($image);
    $small = publication_image_fit($large, PUBLICATION_EDGE_SMALL);
    $out = [];
    foreach (['large' => $large, 'small' => $small] as $size => $img) {
        if ($size === 'large' && $asIs !== null) {
            $jpeg = $asIs;
        } else {
            ob_start();
            imageinterlace($img, true);
            imagejpeg($img, null, PUBLICATION_JPEG_QUALITY);
            $jpeg = (string) ob_get_clean();
            if ($icc !== null) {
                $jpeg = jpeg_with_icc($jpeg, $icc);
            }
        }
        $out[$size] = $xmp !== '' ? publication_jpeg_with_xmp($jpeg, $xmp) : $jpeg;
    }
    imagedestroy($small);
    imagedestroy($large);
    return $out;
}

/**
 * WHOSE IT IS AND UNDER WHAT LICENCE, INSIDE THE FILE (25.11.2026). A plate
 * saved from a find book and passed on keeps its names and its licence, as
 * the licence asks of everybody who passes it on. XMP, the block every
 * picture program reads: the photographers as creators, a rights line, the
 * licence's address, and — as Creative Commons provides for it — where to
 * ask for more ($more): the find book's Impressum („dass kommerzielle Nutzung
 * nicht von vornherein ausgeschlossen ist, sondern ich darüber halt
 * Bescheid wissen will und das dann von Fall zu Fall selbst freigeben
 * will"). No place, no coordinate.
 */
function publication_xmp(array $rights, string $title, string $year, string $more): string
{
    $x = static fn(string $s): string => htmlspecialchars($s, ENT_XML1 | ENT_QUOTES, 'UTF-8');
    $names = implode(', ', $rights['by']);
    /* THE TERMS FOLLOW THE BOOK'S LICENCE (find_books.php, 02.12.2026).
       A licence that keeps money out says where to ask for it — the
       maintainer's own wish for his CC BY-NC; „Alle Rechte vorbehalten"
       says where to ask at all; an open one needs no asking. */
    $code = (string) ($rights['code'] ?? '');
    $terms = $rights['licence'] . ($rights['url'] !== '' ? ' — ' . $rights['url'] : '')
        . (str_contains($code, '-NC') ? '. Kommerzielle Nutzung auf Anfrage: ' . $more
            : ($rights['url'] === '' ? '. Nutzung auf Anfrage: ' . $more : ''))
        . ($rights['note'] !== '' ? '. ' . $rights['note'] : '');
    $creators = implode('', array_map(static fn(string $n): string => '<rdf:li>' . $x($n) . '</rdf:li>', $rights['by']));
    return '<?xpacket begin="' . "\u{FEFF}" . '" id="W5M0MpCehiHzreSzNTczkc9d"?>'
        . '<x:xmpmeta xmlns:x="adobe:ns:meta/"><rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#">'
        . '<rdf:Description rdf:about="" xmlns:dc="http://purl.org/dc/elements/1.1/"'
        . ' xmlns:xmpRights="http://ns.adobe.com/xap/1.0/rights/" xmlns:cc="http://creativecommons.org/ns#">'
        . '<dc:title><rdf:Alt><rdf:li xml:lang="x-default">' . $x($title) . '</rdf:li></rdf:Alt></dc:title>'
        . '<dc:creator><rdf:Seq>' . $creators . '</rdf:Seq></dc:creator>'
        . '<dc:rights><rdf:Alt><rdf:li xml:lang="x-default">' . $x('© ' . ($year !== '' ? $year . ' ' : '') . $names . ' · ' . $rights['licence']) . '</rdf:li></rdf:Alt></dc:rights>'
        . '<xmpRights:Marked>True</xmpRights:Marked>'
        . ($rights['url'] !== '' ? '<xmpRights:WebStatement>' . $x($rights['url']) . '</xmpRights:WebStatement>' : '')
        . '<xmpRights:UsageTerms><rdf:Alt><rdf:li xml:lang="x-default">' . $x($terms) . '</rdf:li></rdf:Alt></xmpRights:UsageTerms>'
        . ($rights['url'] !== '' ? '<cc:license rdf:resource="' . $x($rights['url']) . '"/>' : '')
        . '<cc:attributionName>' . $x($names) . '</cc:attributionName>'
        . '<cc:morePermissions rdf:resource="' . $x($more) . '"/>'
        . '</rdf:Description></rdf:RDF></x:xmpmeta><?xpacket end="w"?>';
}

/** An XMP packet into a JPEG, right after its JFIF block (or its start) — the place readers look first. */
function publication_jpeg_with_xmp(string $jpeg, string $xmp): string
{
    $segment = "http://ns.adobe.com/xap/1.0/\0" . $xmp;
    if (strlen($segment) + 2 > 0xFFFF || substr($jpeg, 0, 2) !== "\xFF\xD8") {
        return $jpeg;
    }
    $at = 2;
    if (substr($jpeg, 2, 2) === "\xFF\xE0") {
        $at = 4 + ((ord($jpeg[4]) << 8) | ord($jpeg[5]));
    }
    return substr($jpeg, 0, $at) . "\xFF\xE1" . pack('n', strlen($segment) + 2) . $segment . substr($jpeg, $at);
}

/**
 * A JPEG without its metadata, the picture data untouched — or null when
 * the file does not parse as the plain marker sequence it should be (then
 * the caller re-encodes). KEPT: APP0 (JFIF, the dpi), APP2 (the colour
 * profile, or the colours change), APP14 (Adobe, says how the colours are
 * coded) and everything that IS the picture — tables, frame, scan. GONE:
 * APP1 (EXIF and XMP, where a GPS position lives), the other APPn and
 * comments. A file turned by an EXIF orientation never comes here
 * (publication_jpeg_upright), since without its EXIF it would stand on its side.
 */
function publication_jpeg_plain(string $bytes): ?string
{
    $n = strlen($bytes);
    if ($n < 4 || substr($bytes, 0, 2) !== "\xFF\xD8") {
        return null;
    }
    $out = "\xFF\xD8";
    $i = 2;
    while ($i + 4 <= $n) {
        if ($bytes[$i] !== "\xFF") {
            return null;
        }
        $marker = ord($bytes[$i + 1]);
        if ($marker === 0xFF) {          // fill byte before a marker
            $i++;
            continue;
        }
        if ($marker === 0xDA) {          // start of scan: the rest is the picture
            return $out . substr($bytes, $i);
        }
        $len = (ord($bytes[$i + 2]) << 8) | ord($bytes[$i + 3]);
        if ($len < 2 || $i + 2 + $len > $n) {
            return null;
        }
        $isMeta = $marker === 0xFE || ($marker >= 0xE1 && $marker <= 0xEF && $marker !== 0xE2 && $marker !== 0xEE);
        if (!$isMeta) {
            $out .= substr($bytes, $i, 2 + $len);
        }
        $i += 2 + $len;
    }
    return null;
}

/** Whether a JPEG stands as stored — no EXIF orientation that turns or mirrors it (thumb_upright's question). */
function publication_jpeg_upright(string $bytes): bool
{
    if (!function_exists('exif_read_data')) {
        return true;    // then thumb_upright turns nothing either
    }
    $exif = @exif_read_data('data://image/jpeg;base64,' . base64_encode($bytes));
    return (int) ($exif['Orientation'] ?? 1) <= 1;
}

/** A copy fitted into $edge — or the picture itself when it is already smaller. */
function publication_image_fit(GdImage $image, int $edge): GdImage
{
    $w = imagesx($image);
    $h = imagesy($image);
    $scale = min(1.0, $edge / max($w, $h));
    $tw = max(1, (int) round($w * $scale));
    $th = max(1, (int) round($h * $scale));
    $out = imagecreatetruecolor($tw, $th);
    imagefill($out, 0, 0, imagecolorallocate($out, 255, 255, 255));
    imagecopyresampled($out, $image, 0, 0, 0, 0, $tw, $th, $w, $h);
    return $out;
}
