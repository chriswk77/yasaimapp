<?php
/**
 * The weather stations — the DWD's measuring stations, read every day and
 * VERRECHNET INTO THE GROWTH CHANCE (includes/growth.php). No layer of
 * their own any more.
 *
 * WHY (19.12.2026: „Den sollst du nur benutzen, die Wetterstationen, um
 * mit den restlichen Daten der Wuchschance abzugleichen. Sie verrechnen.
 * Einen extra Layer Wetterstationen brauche ich nicht."). From 07.12.2026
 * they stood on the map as dots beside the guess; that was a yardstick
 * for reading, and the maintainer wanted the yardstick used instead. The
 * growth chance reckons with a weather model on a grid of a quarter
 * degree; a station is a measurement on the ground. Where one stands,
 * its measurement now moves the model's values, and the picture shows
 * the corrected chance.
 *
 * WHAT IS CORRECTED, AND WHAT IS NOT (measured 07.12.2026 at 461–480
 * stations against the model at their spots):
 * - THE NIGHT'S LOWEST TEMPERATURE, day by day: station and model agree
 *   in the mean (frost nights 4.47 and 4.47 a week) but not place by
 *   place — at 173 of 461 stations they differ by one night or more, and
 *   the fourth night is the maintainer's rule. Corrected per DAY, not per
 *   week, so the rule and the way back after it (growth_summary) run on
 *   the corrected nights alike.
 * - THE GROUND'S WARMTH at 5 cm, day by day: r 0.84 with the model, but
 *   0.7 °C apart on average. Corrected WITHOUT THE SHIFT OF THE WHOLE: the
 *   day's mean difference of all stations is taken off first. The warmth's
 *   limits were calibrated on finds against the MODEL's values
 *   (growth_factors); moving every place by the stations' mean would move
 *   the scale under those limits. What the stations bring is where the
 *   model is wrong HERE.
 * - NOT THE GROUND'S MOISTURE: the stations' value is itself a model (the
 *   DWD's soil model under grass in one soil, in % of the field
 *   capacity) and agreed with Open-Meteo's at r 0.17 that day. Pressed
 *   onto m³/m³ it would pull every place towards the average rather than
 *   towards the truth.
 * - NOT THE RAIN: the radar's daily sums the map uses are already
 *   adjusted to these very gauges by the DWD (rain.php), and they met
 *   them at a median ratio of 1.04.
 *
 * HOW A STATION REACHES A PLACE: its difference to the model at its own
 * spot, carried to the grid places around it with a weight that falls
 * with the distance (STATIONS_REACH_KM, STATIONS_CUTOFF_KM). Several
 * stations share by their weights; one station right on a place counts
 * fully, one far off only a part, the model keeps the rest. HEIGHT IS
 * TAKEN OUT FIRST: a station on a summit is colder than the model's
 * place below it for the height alone, and that is no error to carry
 * into the valley. Both sides are brought to sea level (STATIONS_LAPSE)
 * — the model's place by the height Open-Meteo answers for it
 * (growth_elevations), the station by its own.
 *
 * WHAT IT BRINGS, MEASURED (19.12.2026, the 44 days before 07.12.2026,
 * ~460 stations in five folds: each fifth held back and predicted from
 * the other four fifths, so no station judges its own correction):
 * - the night's lowest temperature 0.96 °C off on average with the model
 *   alone, 0.84 with the stations (the model 0.5 °C too warm, now 0.0);
 * - the ground's warmth 0.65 °C off, 0.49 with the stations;
 * - the frost nights of the week right at 309 of 463 stations before,
 *   315 after, the rule of four nights right at 411 and 425. Around 0 °C
 *   a tenth of a degree decides a night, so the count gains less than
 *   the temperature.
 * Tried and left: a reach of 15, 25 and 40 km, the textbook lapse of
 * 0.65 °C per 100 m (worse at night, when cold air lies in the valleys),
 * a station far off counting less than its weight says.
 *
 * WHY ONLY THE DWD (07.12.2026). The private stations the plan hoped for
 * are not to be had cleanly: Ecowitt's map of other people's stations
 * sits behind its own login with an internal interface („Please login
 * first!", measured), its open interface reads only one's own devices,
 * and logging in as the maintainer from this server would be both
 * fragile and against what those people agreed to. Netatmo has an
 * official interface for public stations, but only through a developer
 * app the maintainer would have to set up.
 *
 * TWO OPEN SOURCES, one file per station each, both updated every
 * morning with the day before (CC BY 4.0):
 * - THE CLIMATE STATIONS (observations_germany/climate/daily/kl/recent,
 *   some 560 in service): the night's lowest temperature two metres up
 *   (TNK) — the same number the model gives. A zip of ~45 KB holding the
 *   last year and a half.
 * - THE SOIL STATIONS (derived_germany/soil/daily/recent, some 480): the
 *   ground's temperature five centimetres down (TS05). Nearly all of them
 *   are climate stations too; a gz text of ~15 KB.
 * Some 1,050 files a day, ~32 MB, fetched eight at a time — 130 to 200
 * seconds in all, measured twice; the five-minute bundle gives it forty a
 * call, so the day's file stands after four to six calls, within half an
 * hour of noon.
 *
 * ONCE A DAY, FROM NOON (STATIONS_FROM_HOUR): the DWD writes the day
 * before at about 09:50 UTC — measured on the listing, 07.12.2026. The
 * growth picture drawn after midnight uses the stations of the day
 * before, and is drawn once more when the day's stations are in
 * (growth_run): a day of the week the stations have not measured yet
 * stays the model's.
 *
 * Kept on the server (data/stations/): the stations' days (stations.json)
 * and, while a day is being fetched, what is done (progress.json).
 */

declare(strict_types=1);

require_once __DIR__ . '/growth.php';

const STATIONS_DIR = PROJECT_PATH . '/data/stations';
const STATIONS_KL = 'https://opendata.dwd.de/climate_environment/CDC/observations_germany/climate/daily/kl/recent/';
const STATIONS_SOIL = 'https://opendata.dwd.de/climate_environment/CDC/derived_germany/soil/daily/recent/';
const STATIONS_FROM_HOUR = 12;
const STATIONS_PARALLEL = 8;

/* AT MOST THIS MUCH OF A FIVE-MINUTE CALL (cronjobs/_jobs.php): the whole
   day takes 130 to 200 seconds (measured 07.12.2026, 558 stations), and
   the bundle's budget of 100 is shared with the jobs behind this one. */
const STATIONS_SECONDS = 40;

/* A station that last reported more than this many days ago is out of
   service — the list keeps every station that ever was. */
const STATIONS_STALE_DAYS = 4;

/* HOW FAR A STATION REACHES: its weight is exp(-(d / REACH)²) — full on
   the spot, half at 25 km, a tenth at 45, none from CUTOFF. The grid's
   places lie some 18 × 28 km apart, so a station speaks for the places
   around it and little for the next ring. 30 km measured best between
   the night's frost (40 better) and the ground (25 better). */
const STATIONS_REACH_KM = 30.0;
const STATIONS_CUTOFF_KM = 75.0;

/* THE HEIGHT, taken out before two temperatures are compared: °C per
   metre. 0.4 °C per 100 m, not the textbook's 0.65 — measured: on
   frosty nights the cold air lies in the valleys, and the steeper fall
   made the corrected nights worse than the model alone. */
const STATIONS_LAPSE = 0.004;

/* WHAT IS CORRECTED: the day's field in the growth store (GROWTH_DAY_FIELDS)
   and whether the stations' mean difference is taken off first (see the
   head). */
const STATIONS_FIELDS = [
    'tmin' => ['field' => 0, 'whole' => true],
    'soil' => ['field' => 5, 'whole' => false],
];

/**
 * The climate stations in service on $day: id => [name, lat, lon, height].
 * The DWD's list is fixed-width Latin-1; the name and the state may hold
 * spaces, so the columns are read by their pattern.
 */
function stations_parse_list(string $text, string $day): array
{
    $text = (string) mb_convert_encoding($text, 'UTF-8', 'ISO-8859-1');
    $stale = (new DateTimeImmutable($day))->modify('-' . STATIONS_STALE_DAYS . ' days')->format('Ymd');
    $out = [];
    foreach (preg_split('/\R/', $text) as $row) {
        if (!preg_match('/^(\d{5})\s+(\d{8})\s+(\d{8})\s+(-?\d+)\s+(-?[\d.]+)\s+(-?[\d.]+)\s+(.+?)\s{2,}/', $row, $m)) {
            continue;
        }
        if ($m[3] < $stale) {
            continue;
        }
        $out[(int) $m[1]] = [trim($m[7]), (float) $m[5], (float) $m[6], (int) $m[4]];
    }
    return $out;
}

/** The soil stations' ids, from their own list (semicolons, Latin-1). */
function stations_parse_soil_list(string $text): array
{
    $ids = [];
    foreach (preg_split('/\R/', $text) as $row) {
        if (preg_match('/^\s*(\d+)\s*;/', $row, $m)) {
            $ids[] = (int) $m[1];
        }
    }
    return $ids;
}

/**
 * The days of a station's climate file: 'Y-m-d' => [rain mm, lowest °C],
 * null where the value is missing (the DWD writes -999).
 */
function stations_parse_kl(string $text): array
{
    $days = [];
    $columns = null;
    foreach (preg_split('/\R/', $text) as $row) {
        $cells = array_map('trim', explode(';', $row));
        if ($columns === null) {
            $columns = array_flip($cells);
            continue;
        }
        if (!isset($cells[1], $columns['RSK'], $columns['TNK']) || !preg_match('/^\d{8}$/', $cells[1])) {
            continue;
        }
        $value = static fn(string $v): ?float => ($v === '' || (float) $v <= -999) ? null : (float) $v;
        $date = substr($cells[1], 0, 4) . '-' . substr($cells[1], 4, 2) . '-' . substr($cells[1], 6, 2);
        $days[$date] = [$value($cells[$columns['RSK']] ?? ''), $value($cells[$columns['TNK']] ?? '')];
    }
    return $days;
}

/** The days of a station's soil file: 'Y-m-d' => [moisture % nFK, ground °C at 5 cm]. */
function stations_parse_soil(string $text): array
{
    $days = [];
    $columns = null;
    foreach (preg_split('/\R/', $text) as $row) {
        $cells = array_map('trim', explode(';', $row));
        if ($columns === null) {
            $columns = array_flip($cells);
            continue;
        }
        if (!isset($cells[1], $columns['BFGL01_AG'], $columns['TS05']) || !preg_match('/^\d{8}$/', $cells[1])) {
            continue;
        }
        $value = static fn(string $v): ?float => ($v === '' || (float) $v <= -999) ? null : (float) $v;
        $date = substr($cells[1], 0, 4) . '-' . substr($cells[1], 4, 2) . '-' . substr($cells[1], 6, 2);
        $days[$date] = [$value($cells[$columns['BFGL01_AG']] ?? ''), $value($cells[$columns['TS05']] ?? '')];
    }
    return $days;
}

/** The $n days before $day, oldest first. */
function stations_days_before(string $day, int $n): array
{
    $end = new DateTimeImmutable($day);
    $out = [];
    for ($i = $n; $i >= 1; $i--) {
        $out[] = $end->modify("-$i days")->format('Y-m-d');
    }
    return $out;
}

/**
 * What one station measured over the growth store's span before $day:
 * ['tmin' => date => °C, 'soil' => date => °C], only the days it has.
 *
 * @param array $kl   stations_parse_kl()
 * @param array $soil stations_parse_soil(), [] for a station without one
 */
function stations_series(array $kl, array $soil, string $day): array
{
    $out = ['tmin' => [], 'soil' => []];
    foreach (stations_days_before($day, GROWTH_HISTORY_DAYS) as $d) {
        if (($kl[$d][1] ?? null) !== null) {
            $out['tmin'][$d] = $kl[$d][1];
        }
        if (($soil[$d][1] ?? null) !== null) {
            $out['soil'][$d] = $soil[$d][1];
        }
    }
    return $out;
}

/** Fetch several addresses at once: url => body or null. */
function stations_fetch(array $urls): array
{
    $multi = curl_multi_init();
    $handles = [];
    foreach ($urls as $url) {
        $curl = curl_init($url);
        curl_setopt_array($curl, [
            CURLOPT_RETURNTRANSFER => true,
            CURLOPT_FOLLOWLOCATION => true,
            CURLOPT_CONNECTTIMEOUT => 10,
            CURLOPT_TIMEOUT        => 30,
            CURLOPT_USERAGENT      => 'YASAIMAPP weather stations',
        ]);
        curl_multi_add_handle($multi, $curl);
        $handles[$url] = $curl;
    }
    do {
        $status = curl_multi_exec($multi, $running);
        if ($running) {
            curl_multi_select($multi, 1.0);
        }
    } while ($running && $status === CURLM_OK);
    $out = [];
    foreach ($handles as $url => $curl) {
        $body = curl_multi_getcontent($curl);
        $out[$url] = ((int) curl_getinfo($curl, CURLINFO_RESPONSE_CODE) === 200 && is_string($body) && $body !== '') ? $body : null;
        curl_multi_remove_handle($multi, $curl);
        curl_close($curl);
    }
    curl_multi_close($multi);
    return $out;
}

/** The text of the product file inside a climate station's zip, or null. */
function stations_unzip(string $zip): ?string
{
    $path = tempnam(sys_get_temp_dir(), 'kl');
    file_put_contents($path, $zip);
    $archive = new ZipArchive();
    $text = null;
    if ($archive->open($path) === true) {
        for ($i = 0; $i < $archive->numFiles; $i++) {
            if (str_starts_with((string) $archive->getNameIndex($i), 'produkt_klima_tag_')) {
                $text = $archive->getFromIndex($i);
                break;
            }
        }
        $archive->close();
    }
    @unlink($path);
    return is_string($text) ? $text : null;
}

function stations_kl_url(int $id): string
{
    return STATIONS_KL . sprintf('tageswerte_KL_%05d_akt.zip', $id);
}

function stations_soil_url(int $id): string
{
    return STATIONS_SOIL . "derived_germany_soil_daily_recent_v2_$id.txt.gz";
}

/** The stations' days as the job last wrote them, or null. */
function stations_meta(): ?array
{
    $data = json_decode((string) @file_get_contents(STATIONS_DIR . '/stations.json'), true);
    return is_array($data) ? $data : null;
}

/** Kilometres between two spots — flat, which is close enough at this reach. */
function stations_km(float $lon1, float $lat1, float $lon2, float $lat2): float
{
    $dx = ($lon2 - $lon1) * 111.32 * cos(deg2rad(($lat1 + $lat2) / 2));
    $dy = ($lat2 - $lat1) * 110.57;
    return sqrt($dx * $dx + $dy * $dy);
}

/**
 * Each station's difference to the model at its spot, per kind and day:
 * kind => date => station id => °C, at sea level on both sides. Where a
 * kind is corrected without the shift of the whole, the day's mean of
 * all stations is already taken off. A station off the model's grid, or
 * a day the store does not hold around it, has none.
 *
 * @param array $history     the growth store, "column,row" => date => day
 * @param array $elevations  "column,row" => metres (growth_elevations)
 * @param array $stations    stations_meta()['stations']
 */
function stations_residuals(array $history, array $elevations, array $stations): array
{
    $out = [];
    foreach (STATIONS_FIELDS as $kind => ['field' => $field, 'whole' => $whole]) {
        // The model's field at sea level, per day: "column,row" => °C.
        $level = [];
        foreach ($history as $key => $days) {
            if (!is_array($days) || !isset($elevations[$key])) {
                continue;
            }
            foreach ($days as $date => $values) {
                $level[$date][$key] = $values[$field] + STATIONS_LAPSE * $elevations[$key];
            }
        }
        $out[$kind] = [];
        foreach ($stations as $station) {
            foreach ($station[$kind] ?? [] as $date => $measured) {
                if (!isset($level[$date])) {
                    continue;
                }
                $model = growth_blend($level[$date], (float) $station['lon'], (float) $station['lat']);
                if ($model === null) {
                    continue;
                }
                $out[$kind][$date][(int) $station['id']] = $measured + STATIONS_LAPSE * $station['height'] - $model;
            }
        }
        if (!$whole) {
            foreach ($out[$kind] as $date => $byStation) {
                $mean = array_sum($byStation) / count($byStation);
                foreach ($byStation as $id => $r) {
                    $out[$kind][$date][$id] = $r - $mean;
                }
            }
        }
    }
    return $out;
}

/**
 * The stations' weights at each grid place: "column,row" => id => weight,
 * only those within STATIONS_CUTOFF_KM.
 */
function stations_weights(array $places, array $stations): array
{
    $out = [];
    foreach ($places as $key => [$lon, $lat]) {
        foreach ($stations as $station) {
            $km = stations_km($lon, $lat, (float) $station['lon'], (float) $station['lat']);
            if ($km < STATIONS_CUTOFF_KM) {
                $out[$key][(int) $station['id']] = exp(-($km / STATIONS_REACH_KM) ** 2);
            }
        }
    }
    return $out;
}

/**
 * THE CORRECTION: the growth store with the stations' differences laid
 * on, day by day and place by place. At a place the stations around it
 * share by their weights, and the sum of the weights counts at most as
 * one — so one station on the spot moves the model all the way, one far
 * off a part. The store is returned unchanged without stations or
 * without the places' heights (the first day after they are asked for).
 *
 * @return array the corrected store, same shape
 */
function stations_correct(array $history, array $elevations, ?array $stations): array
{
    if ($stations === null || $stations === [] || $elevations === []) {
        return $history;
    }
    $residuals = stations_residuals($history, $elevations, $stations);
    $weights = stations_weights(growth_places(), $stations);
    foreach ($history as $key => $days) {
        if (!is_array($days) || !isset($elevations[$key], $weights[$key])) {
            continue;
        }
        foreach ($days as $date => $values) {
            foreach (STATIONS_FIELDS as $kind => ['field' => $field]) {
                $sum = $total = 0.0;
                foreach ($residuals[$kind][$date] ?? [] as $id => $r) {
                    $w = $weights[$key][$id] ?? 0.0;
                    $sum += $w * $r;
                    $total += $w;
                }
                if ($total > 0) {
                    $values[$field] = round($values[$field] + $sum / max(1.0, $total), 1);
                }
            }
            $history[$key][$date] = $values;
        }
    }
    return $history;
}

/**
 * The nearest station that counts at a spot, for the window's line:
 * ['name' => …, 'km' => …] or null when none lies within reach.
 */
function stations_nearest(float $lon, float $lat): ?array
{
    $best = null;
    foreach (stations_meta()['stations'] ?? [] as $station) {
        $km = stations_km($lon, $lat, (float) $station['lon'], (float) $station['lat']);
        if ($km < STATIONS_CUTOFF_KM && ($best === null || $km < $best['km'])) {
            $best = ['name' => $station['name'], 'km' => $km];
        }
    }
    return $best === null ? null : ['name' => $best['name'], 'km' => (int) round($best['km'])];
}

/**
 * The cron job's body (cronjobs/_jobs.php 'stations', in the five-minute
 * bundle): from noon, fetch the day's files eight at a time and keep what
 * each measured; when every station is done, write the day's file. A
 * call with it written reads one small file and goes home.
 *
 * @return array{parts: string[], open: int}
 */
function stations_run(float $deadline, ?DateTimeImmutable $now = null): array
{
    $now ??= new DateTimeImmutable('now', new DateTimeZone('Europe/Berlin'));
    $day = $now->format('Y-m-d');
    if ((stations_meta()['day'] ?? '') === $day || (int) $now->format('G') < STATIONS_FROM_HOUR) {
        return ['parts' => [], 'open' => 0];
    }

    @mkdir(STATIONS_DIR, 0775, true);
    $progress = json_decode((string) @file_get_contents(STATIONS_DIR . '/progress.json'), true);
    if (!is_array($progress) || ($progress['day'] ?? '') !== $day) {
        $lists = stations_fetch([STATIONS_KL . 'KL_Tageswerte_Beschreibung_Stationen.txt',
                                 STATIONS_SOIL . 'derived_germany_soil_daily_recent_stations_list.txt']);
        $list = array_values($lists);
        if ($list[0] === null) {
            return ['parts' => ['Der Deutsche Wetterdienst antwortet nicht'], 'open' => 1];
        }
        $progress = [
            'day'      => $day,
            'stations' => stations_parse_list($list[0], $day),
            'soil'     => $list[1] === null ? [] : stations_parse_soil_list($list[1]),
            'done'     => [],
        ];
    }

    $soilIds = array_flip($progress['soil']);
    $todo = array_values(array_diff(array_keys($progress['stations']), array_map('intval', array_keys($progress['done']))));
    $fetched = 0;
    while ($todo !== [] && microtime(true) < $deadline) {
        $batch = array_splice($todo, 0, STATIONS_PARALLEL);
        $urls = [];
        foreach ($batch as $id) {
            $urls[] = stations_kl_url($id);
            if (isset($soilIds[$id])) {
                $urls[] = stations_soil_url($id);
            }
        }
        $bodies = stations_fetch($urls);
        foreach ($batch as $id) {
            $zip = $bodies[stations_kl_url($id)] ?? null;
            $text = $zip === null ? null : stations_unzip($zip);
            if ($text === null) {
                // Marked done without values: a missing file is asked for
                // again tomorrow, not in every run of today.
                $progress['done'][$id] = null;
                continue;
            }
            $gz = $bodies[stations_soil_url($id)] ?? null;
            $soil = $gz === null ? [] : stations_parse_soil((string) @gzdecode($gz));
            $progress['done'][$id] = stations_series(stations_parse_kl($text), $soil, $day);
            $fetched++;
        }
        file_put_contents(STATIONS_DIR . '/progress.json', json_encode($progress), LOCK_EX);
    }

    $parts = $fetched > 0 ? ["$fetched Stationen geholt" . ($todo === [] ? '' : ', ' . count($todo) . ' offen')] : [];
    if ($todo !== []) {
        return ['parts' => $parts, 'open' => 1];
    }

    $kept = [];
    foreach ($progress['done'] as $id => $measured) {
        // A station that measured neither (a wind mast, a rain gauge
        // alone) has nothing to correct with.
        if (!is_array($measured) || !isset($progress['stations'][$id]) || ($measured['tmin'] === [] && $measured['soil'] === [])) {
            continue;
        }
        [$name, $lat, $lon, $height] = $progress['stations'][$id];
        $kept[] = ['id' => (int) $id, 'name' => $name, 'lat' => $lat, 'lon' => $lon, 'height' => $height] + $measured;
    }
    file_put_contents(STATIONS_DIR . '/stations.json.part', json_encode([
        'day'      => $day,
        'made'     => date('c'),
        'stations' => $kept,
    ], JSON_UNESCAPED_UNICODE), LOCK_EX);
    rename(STATIONS_DIR . '/stations.json.part', STATIONS_DIR . '/stations.json');
    @unlink(STATIONS_DIR . '/progress.json');
    $parts[] = count($kept) . ' Stationen vom ' . $now->format('d.m.') . ' neu';
    return ['parts' => $parts, 'open' => 0];
}
