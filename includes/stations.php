<?php
/**
 * The weather stations — the DWD's measuring stations as points on the
 * map, each with what it measured and what the map guesses at its spot.
 *
 * WHY (step three of the growth plan, 07.12.2026: „mache weiter mit
 * schritt 3"). The growth chance (includes/growth.php) reckons with a
 * weather model on a grid of some 25 km and with the radar; neither is a
 * measurement on the ground. A station is. Laid over the rain picture in
 * the rain picture's colours, a dot that stands out from the ground
 * around it says at one glance where radar and gauge disagree; a click
 * says by how much, for the rain, the frost, the ground's moisture and
 * its warmth. It is the yardstick for the fourth step — holding the
 * guess against the finds — and for anybody who wonders whether a pale
 * patch is true.
 *
 * WHY ONLY THE DWD (the same day). The private stations the plan hoped
 * for are not to be had cleanly: Ecowitt's map of other people's stations
 * sits behind its own login with an internal interface („Please login
 * first!", measured), its open interface reads only one's own devices,
 * and logging in as the maintainer from this server would be both
 * fragile and against what those people agreed to. Netatmo has an
 * official interface for public stations, but only through a developer
 * app the maintainer would have to set up — a later addition here, then.
 *
 * TWO OPEN SOURCES, one file per station each, both updated every
 * morning with the day before (CC BY 4.0):
 * - THE CLIMATE STATIONS (observations_germany/climate/daily/kl/recent,
 *   some 560 in service): the day's rain (RSK) and the night's lowest
 *   temperature two metres up (TNK) — the same two numbers the growth
 *   chance takes from the model, so the two can be held side by side. A
 *   zip of ~45 KB holding the last year and a half.
 * - THE SOIL STATIONS (derived_germany/soil/daily/recent, some 480): the
 *   DWD's soil model run with each station's own measurements — the
 *   moisture under grass in loamy silt, top ten centimetres (BFGL01_AG, in
 *   per cent of the usable field capacity, „% nFK"), and the ground's
 *   temperature five centimetres down (TS05). Nearly all of them are
 *   climate stations too; a gz text of ~15 KB.
 * Some 1,050 files a day, ~32 MB, fetched eight at a time — 130 to 200
 * seconds in all, measured twice the same evening; the five-minute bundle
 * gives it forty a call, so the day's points stand after four to six
 * calls, within half an hour of noon.
 *
 * ONCE A DAY, FROM NOON (STATIONS_FROM_HOUR): the DWD writes the day
 * before at about 09:50 UTC — measured on the listing, 07.12.2026. Before
 * noon the map keeps showing the day before's file.
 *
 * THE SAME WINDOWS AS THE GUESS: the rain of the fortnight ending a week
 * ago (rain_window, the rain picture's), the frost nights of the seven
 * days before today and the thirty days' rain, as growth_summary counts
 * them. The guess beside each value is growth_at() at the station's spot
 * — the radar's cell and the model's blend — read when the file is
 * written, so the map asks nothing more on a click.
 *
 * Kept on the server (data/stations/): the day's points (stations.json)
 * and, while a day is being fetched, what is done (progress.json).
 * pages/stations.php hands the points out.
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

/* THE GROUND IN WORDS, from % nFK: under 30 the plants are short of
   water, from 90 the ground is at its capacity. The map's guess speaks
   m³/m³ and has its own limits (growth.js, groundWord) — the words are
   what the two can be compared in. */
const STATIONS_GROUND = [30, 60, 90];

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

/**
 * The sum of one column over some days, or null when more than $missing
 * of them have no value — the radar's rule (rain_sum): too little rain
 * would be a lie, no value is not.
 */
function stations_sum(array $days, array $dates, int $column, int $missing): ?float
{
    $sum = 0.0;
    $gaps = 0;
    foreach ($dates as $date) {
        $v = $days[$date][$column] ?? null;
        if ($v === null) {
            $gaps++;
            continue;
        }
        $sum += $v;
    }
    return $gaps > $missing ? null : round($sum, 1);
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
 * What one station measured, in the growth chance's windows. Each value
 * null when the station did not measure it often enough.
 *
 * @param array    $kl     stations_parse_kl()
 * @param array    $soil   stations_parse_soil(), [] for a station without one
 * @param string[] $window the rain picture's fortnight
 */
function stations_summary(array $kl, array $soil, string $day, array $window): array
{
    $week = stations_days_before($day, 7);
    $known = array_filter($week, static fn(string $d): bool => ($kl[$d][1] ?? null) !== null);
    $nights = count($known) >= 5
        ? count(array_filter($known, static fn(string $d): bool => $kl[$d][1] < 0))
        : null;

    // The ground's moisture of the last day there is one, within the week.
    $moisture = null;
    foreach (array_reverse($week) as $d) {
        if (($soil[$d][0] ?? null) !== null) {
            $moisture = (int) round($soil[$d][0]);
            break;
        }
    }
    $warm = array_values(array_filter(array_map(static fn(string $d): ?float => $soil[$d][1] ?? null, $week),
        static fn(?float $v): bool => $v !== null));

    return [
        'rain'     => stations_sum($kl, $window, 0, 2),
        'rain30'   => stations_sum($kl, stations_days_before($day, GROWTH_DROUGHT_DAYS), 0, 3),
        'nights'   => $nights,
        'moisture' => $moisture,
        'soil'     => count($warm) >= 5 ? round(array_sum($warm) / count($warm), 1) : null,
        'last'     => array_key_last($kl),
    ];
}

/** The ground's word index (0 dry … 3 wet) for % nFK — see STATIONS_GROUND. */
function stations_ground_step(?int $moisture): ?int
{
    if ($moisture === null) {
        return null;
    }
    $step = 0;
    foreach (STATIONS_GROUND as $limit) {
        if ($moisture >= $limit) {
            $step++;
        }
    }
    return $step;
}

/**
 * The rain picture's colour for a fortnight's sum (rain_raster's steps,
 * RAIN_COLOURS), so a dot and the ground around it speak one scale.
 * Null without a sum.
 */
function stations_rain_colour(?float $mm): ?string
{
    if ($mm === null) {
        return null;
    }
    $index = 0;
    foreach (RAIN_STEPS as $limit) {
        if ($mm < $limit) {
            break;
        }
        $index++;
    }
    return RAIN_COLOURS[$index];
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

/** The day's points as pages/stations.php hands them out, or null. */
function stations_meta(): ?array
{
    $data = json_decode((string) @file_get_contents(STATIONS_DIR . '/stations.json'), true);
    return is_array($data) ? $data : null;
}

/**
 * The map's guess at a station's spot (growth_at), in the station's
 * words — or null without a growth picture of the same day.
 */
function stations_guess(float $lon, float $lat, string $day): ?array
{
    $at = growth_at($lon, $lat);
    if ($at === null || ($at['day'] ?? '') !== $day) {
        return null;
    }
    return [
        'rain'     => $at['rain'] === null ? null : round((float) $at['rain'], 1),
        'rain30'   => $at['rain30'],
        'nights'   => $at['nights'],
        'moisture' => $at['moisture'],
        'soil'     => $at['soil'],
    ];
}

/**
 * The cron job's body (cronjobs/_jobs.php 'stations', in the five-minute
 * bundle): from noon, fetch the day's files eight at a time and keep what
 * each says; when every station is done, write the day's points. A call
 * with the day's points written reads one small file and goes home.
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
    $window = rain_window(new DateTimeImmutable($day));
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
            $progress['done'][$id] = stations_summary(stations_parse_kl($text), $soil, $day, $window);
            $fetched++;
        }
        file_put_contents(STATIONS_DIR . '/progress.json', json_encode($progress), LOCK_EX);
    }

    $parts = $fetched > 0 ? ["$fetched Stationen geholt" . ($todo === [] ? '' : ', ' . count($todo) . ' offen')] : [];
    if ($todo !== []) {
        return ['parts' => $parts, 'open' => 1];
    }

    $points = [];
    foreach ($progress['done'] as $id => $measured) {
        // A station that measured none of it (a wind mast, an airfield's
        // eye) would be a dot with nothing to say.
        if (!is_array($measured) || !isset($progress['stations'][$id])
            || ($measured['rain'] === null && $measured['nights'] === null && $measured['moisture'] === null)) {
            continue;
        }
        [$name, $lat, $lon, $height] = $progress['stations'][$id];
        $points[] = ['id' => (int) $id, 'name' => $name, 'lat' => $lat, 'lon' => $lon, 'height' => $height]
            + $measured + ['color' => stations_rain_colour($measured['rain']), 'guess' => stations_guess($lon, $lat, $day)];
    }
    file_put_contents(STATIONS_DIR . '/stations.json.part', json_encode([
        'day'      => $day,
        'from'     => $window[0],
        'to'       => end($window),
        'made'     => date('c'),
        'stations' => $points,
    ], JSON_UNESCAPED_UNICODE), LOCK_EX);
    rename(STATIONS_DIR . '/stations.json.part', STATIONS_DIR . '/stations.json');
    @unlink(STATIONS_DIR . '/progress.json');
    $parts[] = count($points) . ' Stationen vom ' . $now->format('d.m.') . ' neu';
    return ['parts' => $parts, 'open' => 0];
}
