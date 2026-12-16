<?php
/**
 * THE ORTSLAGE: the nearest named place below the municipality — a field
 * name, a hamlet, a named wood, a peak — for the MykIS column
 * BASIS_ortslage (migration 0205).
 *
 * WHY OPENSTREETMAP. A coordinator missed the Ortslage (27.11.2026), and
 * below the municipality there seemed to be nothing free to ask — no
 * cadastral map, no gazetteer. But OpenStreetMap carries the field names
 * as place=locality: some 14,400 in Hessen alone, one per 1.5 km², beside
 * 1,400 hamlets and single farms, 781 named woods and 3,745 peaks — and
 * 71 % of the finds there have one of them within a kilometre. MykIS takes
 * the Ortslage as free text (it keeps no list of Germany's woods and
 * fields).
 *
 * BUILT AT THE DESK, UPLOADED AS A FILE. The plan was the server fetching
 * the names state by state from Overpass. Measured the same day, a state
 * took Overpass one to three minutes and Bayern did not finish at all —
 * more than a web request or the hosting's 120-second cron may last. So
 * admin/place_names_build.php fetches Germany in one-degree tiles on a
 * desk computer, where waiting costs nothing, and writes one gzipped
 * file; the administration (tab DGfM-Kartierung) takes it in, the same
 * way as MykIS' host list. A find's coordinate never leaves the server
 * for this, and the lookup is a query of our own. OpenStreetMap's data
 * (ODbL) wants its source named: the coordinator's mail does it.
 *
 * THE FILE, gzipped, one name per line, tab-separated:
 *   # YASAIMAPP Ortslagen 2026-11-27
 *   locality<TAB>Am Hirschberg<TAB>50.12345<TAB>8.67890
 *
 * FOR EVERY FINDER (16.12.2026). From 27.11.2026 only finders at the
 * Sechzehntelquadrant or exact had it, since a field name within a
 * kilometre tells the place about as precisely as that step. The call
 * that ended it: „Alle sollen die Ortslage bekommen. Auch die gröber
 * kartieren. Die ganzen Landeskoordinatoren werden sie sonst händisch
 * nachtragen müssen … Das weist immer noch nicht die genaue Fundstelle
 * aus, nur ein großes Gebiet."
 */

declare(strict_types=1);

const PLACE_NAME_URL = 'https://overpass-api.de/api/interpreter';

/** How far a name may lie from the find and still be its Ortslage. */
const PLACE_NAME_RADIUS_M = 1000;

/* A NAME THAT BELONGS TO ONE STATE (16.12.2026: „die Redbergsaue ist
   eine Insel … mitten auf dem Rhein und die gehört halt definitiv zu
   Hessen. Also bitte die Redbergsaue nicht mehr als Namen vorschlagen für
   rheinland-pfälzische Funde"). The names carry no state, and the nearest
   one may lie across a border river: finds on the Mainz bank were given
   the Wiesbaden island. A name listed here is skipped for a find of any
   other state (MYKIS_STATES' codes), and the next one within reach is
   taken. */
const PLACE_NAME_STATES = [
    'Rettbergsaue' => 'HES',
];

/** The sentence the coordinator's mail carries for OpenStreetMap's licence. */
const PLACE_NAME_CREDIT = '© OpenStreetMap-Mitwirkende';

/** Whether migration 0205 is in — the code goes live before it. */
function place_names_ready(PDO $pdo): bool
{
    return table_exists($pdo, 'map_place_names');
}

/**
 * The database the sheet's rows look names up in — set by whoever builds
 * a sheet (export, delivery, sample), because mykis_row() is a function of
 * the find alone and has no connection of its own. Unset, or before the
 * migration, the column stays empty.
 */
function place_names_source(?PDO $pdo = null, bool $set = false): ?PDO
{
    static $source = null;
    if ($set) {
        $source = $pdo !== null && place_names_ready($pdo)
            && $pdo->query('SELECT 1 FROM map_place_names LIMIT 1')->fetchColumn() !== false
            ? $pdo : null;
    }
    return $source;
}

/** Metres between two points — near enough on a kilometre's scale. */
function place_name_distance(float $lat1, float $lon1, float $lat2, float $lon2): float
{
    $x = deg2rad($lon2 - $lon1) * cos(deg2rad(($lat1 + $lat2) / 2));
    $y = deg2rad($lat2 - $lat1);
    return sqrt($x * $x + $y * $y) * 6371000;
}

/**
 * The nearest of the candidates within the radius, or ''.
 *
 * @param list<array{name: string, lat: float|string, lon: float|string}> $candidates
 */
function place_name_nearest(array $candidates, float $lat, float $lon, float $radius = PLACE_NAME_RADIUS_M, string $region = ''): string
{
    $best = '';
    $bestDistance = $radius;
    foreach ($candidates as $c) {
        $only = PLACE_NAME_STATES[trim((string) $c['name'])] ?? null;
        if ($only !== null && $region !== '' && $only !== strtoupper($region)) {
            continue;
        }
        $d = place_name_distance($lat, $lon, (float) $c['lat'], (float) $c['lon']);
        if ($d <= $bestDistance) {
            [$best, $bestDistance] = [(string) $c['name'], $d];
        }
    }
    return $best;
}

/** The Ortslage of a coordinate, from map_place_names, or '' — for a find of $region, without names of another state (PLACE_NAME_STATES). */
function place_name_at(PDO $pdo, float $lat, float $lon, string $region = ''): string
{
    // A box around the point first — the index on lat narrows it, the
    // exact distance decides among the few left.
    $dLat = PLACE_NAME_RADIUS_M / 111320;
    $dLon = $dLat / max(0.1, cos(deg2rad($lat)));
    $stmt = $pdo->prepare('SELECT name, lat, lon FROM map_place_names
                            WHERE lat BETWEEN ? AND ? AND lon BETWEEN ? AND ?');
    $stmt->execute([$lat - $dLat, $lat + $dLat, $lon - $dLon, $lon + $dLon]);
    return place_name_nearest($stmt->fetchAll(PDO::FETCH_ASSOC), $lat, $lon, PLACE_NAME_RADIUS_M, $region);
}

/**
 * Overpass' answer (tab-separated: type, lat, lon, name, place, natural,
 * landuse) as rows to keep. A wood's coordinate is its centre.
 *
 * @return list<array{kind: string, name: string, lat: float, lon: float}>
 */
function place_names_parse(string $tsv): array
{
    $rows = [];
    foreach (preg_split('/\R/u', $tsv) ?: [] as $line) {
        $cells = explode("\t", $line);
        if (count($cells) < 7 || !is_numeric($cells[1]) || !is_numeric($cells[2])) {
            continue;
        }
        [, $lat, $lon, $name, $place, $natural, $landuse] = $cells;
        $name = trim($name);
        // A wood may carry a place tag of its own (an islet); what it was
        // fetched as decides.
        $kind = in_array($place, ['locality', 'hamlet', 'isolated_dwelling'], true) ? $place
            : ($natural === 'peak' ? 'peak' : ($natural === 'wood' || $landuse === 'forest' ? 'wood' : ''));
        if ($name === '' || $kind === '') {
            continue;
        }
        $rows[] = ['kind' => $kind, 'name' => mb_substr($name, 0, 200), 'lat' => (float) $lat, 'lon' => (float) $lon];
    }
    return $rows;
}

/**
 * Germany in one-degree tiles — south and west edge of each. The border
 * tiles carry the neighbours' names too; a find near the border may take
 * the nearest across it, which is still where it lies.
 *
 * @return list<array{0: int, 1: int}>
 */
function place_name_tiles(): array
{
    $tiles = [];
    for ($south = 47; $south < 55; $south++) {
        for ($west = 5; $west < 15; $west++) {
            $tiles[] = [$south, $west];
        }
    }
    return $tiles;
}

/**
 * One tile's names from Overpass.
 *
 * @return list<array{kind: string, name: string, lat: float, lon: float}>
 * @throws RuntimeException when Overpass does not answer usefully
 */
function place_names_fetch_tile(int $south, int $west, string $agent): array
{
    $query = '[out:csv(::type,::lat,::lon,name,place,natural,landuse;false;"\t")][timeout:300]'
        . '[bbox:' . $south . ',' . $west . ',' . ($south + 1) . ',' . ($west + 1) . '];('
        . 'node["place"~"^(locality|hamlet|isolated_dwelling)$"]["name"];'
        . 'node["natural"="peak"]["name"];'
        . 'way["landuse"="forest"]["name"];way["natural"="wood"]["name"];'
        . 'relation["landuse"="forest"]["name"];relation["natural"="wood"]["name"];'
        . ');out center;';
    $answer = @file_get_contents(PLACE_NAME_URL, false, stream_context_create(['http' => [
        'method'        => 'POST',
        'header'        => 'User-Agent: ' . $agent . "\r\nContent-Type: application/x-www-form-urlencoded\r\n",
        'content'       => http_build_query(['data' => $query]),
        'timeout'       => 330,
        'ignore_errors' => true,
    ]]));
    $status = (int) preg_replace('/^\S+ (\d+).*$/', '$1', (string) ($http_response_header[0] ?? ''));
    // Overpass reports a timeout INSIDE a 200 answer, as a remark line —
    // half a tile must not pass for a whole one.
    if ($answer === false || $status !== 200 || str_contains($answer, 'runtime error')) {
        throw new RuntimeException('Overpass ' . ($status ?: 'no answer') . " for tile $south/$west");
    }
    return place_names_parse($answer);
}

/**
 * An uploaded file taken in, in place of everything before — read line by
 * line, because Germany's quarter of a million names would not fit in a
 * request's memory as one array. A file that is not ours, or too small to
 * be Germany, is refused and nothing touched.
 *
 * @return int|null  how many names, null when refused
 */
function place_names_import(PDO $pdo, string $path): ?int
{
    $file = @gzopen($path, 'rb');
    if ($file === false) {
        return null;
    }
    $head = (string) gzgets($file);
    if (!preg_match('/^# YASAIMAPP Ortslagen (\d{4}-\d{2}-\d{2})\s*$/', $head, $m)) {
        gzclose($file);
        return null;
    }
    $count = 0;
    $pdo->beginTransaction();
    try {
        $pdo->exec('DELETE FROM map_place_names');
        $chunk = [];
        $flush = static function () use (&$chunk, $pdo): void {
            if ($chunk === []) {
                return;
            }
            $pdo->prepare('INSERT INTO map_place_names (kind, name, lat, lon) VALUES '
                . implode(',', array_fill(0, count($chunk) / 4, '(?, ?, ?, ?)')))->execute($chunk);
            $chunk = [];
        };
        while (($line = gzgets($file)) !== false) {
            $cells = explode("\t", rtrim($line, "\r\n"));
            if (count($cells) !== 4 || $cells[0] === '' || $cells[1] === '' || !is_numeric($cells[2]) || !is_numeric($cells[3])) {
                continue;
            }
            array_push($chunk, mb_substr($cells[0], 0, 20), mb_substr($cells[1], 0, 200), (float) $cells[2], (float) $cells[3]);
            $count++;
            if (count($chunk) >= 4000) {
                $flush();
            }
        }
        $flush();
        if ($count < 10000) {
            $pdo->rollBack();
            gzclose($file);
            return null;
        }
        $pdo->prepare('INSERT INTO map_place_name_imports (imported_at, made, names) VALUES (NOW(), ?, ?)')
            ->execute([$m[1], $count]);
        $pdo->commit();
    } catch (Throwable $e) {
        $pdo->rollBack();
        gzclose($file);
        throw $e;
    }
    gzclose($file);
    return $count;
}

/**
 * The last file taken in, or null.
 *
 * @return array{made: string, names: int, imported_at: string}|null
 */
function place_names_state(PDO $pdo): ?array
{
    $row = $pdo->query('SELECT made, names, imported_at FROM map_place_name_imports ORDER BY id DESC LIMIT 1')->fetch(PDO::FETCH_ASSOC);
    return $row ? ['made' => (string) $row['made'], 'names' => (int) $row['names'], 'imported_at' => (string) $row['imported_at']] : null;
}

/*
 * THE ORTSLAGE AT EVERY FIND (migration 0206, 27.11.2026: „nicht nur für
 * die DGFM interessant"). map_points.place_name keeps the name looked up
 * here, so the map, the plates and the search read a column instead of
 * asking 450,000 names for every point on every load.
 *
 * NULL IS „NOT LOOKED UP", '' IS „NOTHING WITHIN A KILOMETRE". The two must
 * differ, or a town-centre find would be looked up again on every run.
 * Three ways fill it: a find created or moved (point_save, at once — the
 * lookup is a query of our own, no outside service to wait for), every
 * upload of the Ortslagen file (all finds afresh, because a newer file
 * knows other names), and the five-minute cron for whatever came in past
 * point_save — imports, a file taken in while the upload's time ran out.
 *
 * updated_at STAYS: like the municipality (municipality_record), the
 * Ortslage is derived on the side and must not win a sync against the
 * user's own edit.
 */

/** Whether migration 0206 is in. */
function place_names_point_ready(PDO $pdo): bool
{
    return column_exists($pdo, 'map_points', 'place_name');
}

/** Whether there is anything to look names up in — 0205, 0206 and a file. */
function place_names_fillable(PDO $pdo): bool
{
    return place_names_ready($pdo) && place_names_point_ready($pdo)
        && $pdo->query('SELECT 1 FROM map_place_names LIMIT 1')->fetchColumn() !== false;
}

/** One find's Ortslage looked up and kept. Quiet when there is nothing to look in. */
function place_name_record(PDO $pdo, int $pointId): void
{
    if (!place_names_fillable($pdo)) {
        return;
    }
    $stmt = $pdo->prepare('SELECT lat, lon FROM map_points WHERE id = ?');
    $stmt->execute([$pointId]);
    $p = $stmt->fetch(PDO::FETCH_ASSOC);
    if ($p === false || !is_numeric($p['lat']) || !is_numeric($p['lon'])) {
        return;
    }
    $pdo->prepare('UPDATE map_points SET place_name = ? WHERE id = ?')
        ->execute([place_name_at($pdo, (float) $p['lat'], (float) $p['lon']), $pointId]);
}

/** How many finds still wait for their lookup. */
function place_names_pending(PDO $pdo): int
{
    return place_names_fillable($pdo)
        ? (int) $pdo->query('SELECT COUNT(*) FROM map_points WHERE place_name IS NULL')->fetchColumn()
        : 0;
}

/**
 * The finds without a lookup, filled until the deadline — the loop the
 * upload and the cron share. A thousand finds take a second or two; the
 * deadline is for the stock of a whole installation after a new file.
 *
 * @return array{looked: int, named: int}
 */
function place_names_fill_run(PDO $pdo, float $deadline): array
{
    $looked = 0;
    $named = 0;
    if (!place_names_fillable($pdo)) {
        return ['looked' => 0, 'named' => 0];
    }
    $update = $pdo->prepare('UPDATE map_points SET place_name = ? WHERE id = ?');
    while (microtime(true) < $deadline) {
        $rows = $pdo->query('SELECT id, lat, lon FROM map_points WHERE place_name IS NULL ORDER BY id LIMIT 500')
            ->fetchAll(PDO::FETCH_ASSOC);
        if ($rows === []) {
            break;
        }
        foreach ($rows as $r) {
            // A point without a usable coordinate gets '' — or it would
            // stand first in every round and never let the loop move on.
            $name = is_numeric($r['lat']) && is_numeric($r['lon'])
                ? place_name_at($pdo, (float) $r['lat'], (float) $r['lon']) : '';
            $update->execute([$name, $r['id']]);
            $looked++;
            $named += $name !== '' ? 1 : 0;
            if (microtime(true) >= $deadline) {
                break;
            }
        }
    }
    return ['looked' => $looked, 'named' => $named];
}

/** After a new file: every find is looked up afresh, as many now as the time allows. */
function place_names_refill(PDO $pdo, float $deadline): array
{
    if (!place_names_fillable($pdo)) {
        return ['looked' => 0, 'named' => 0];
    }
    $pdo->exec('UPDATE map_points SET place_name = NULL');
    return place_names_fill_run($pdo, $deadline);
}
