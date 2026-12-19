<?php
/**
 * The growth chance — one picture of Germany a day that puts the rain of
 * the week before last together with the ground, the warmth, the frost
 * and the drying wind.
 *
 * WHY (06.12.2026, the answer to the rain layer's reminder): „ich hätte
 * gerne eine kombinierte ansicht der wuchswahrscheinlichkeit, also
 * bodenfeuchte temperatur wind sollten mit eingerechnet werden". The rain
 * alone says nothing in a frosty week, and a wet fortnight followed by a
 * dry wind is half of what it looks like.
 *
 * FOR ALL FUNGI, NOT FOR THE KITCHEN (the same evening): „gehen wir nicht
 * nach gängigen Speisepilzen … es gibt für alle Wetterlagen Spezialisten
 * … Dennoch müssen wir halt irgendeinen Mittelweg finden." The middle way
 * he set, and which the code keeps word for word:
 * - FOUR FROST NIGHTS IN A WEEK AND THE CHANCE IS NOTHING („ab 4
 *   Frostnächten oder Dauerfrosttagen ist die Chance 0"). A frost night is
 *   a night under 0 °C two metres up; a day of lasting frost always has
 *   one, so it counts with them. One to three frost nights only lower it.
 * - A MONTH OF DROUGHT AND IT IS NOTHING („1 Monat Trockenheit und die
 *   Chance ist auf jeden Fall 0"): under 10 mm of rain in thirty days.
 * - AND IT COMES BACK SLOWLY („braucht es mindestens 1 Woche, bis die
 *   Chance wieder gestiegen ist … Oftmals ist es dann erst nach 2 Wochen
 *   guten Bedingungen ein Hoch … Pilze wachsen nicht über Nacht"). After
 *   such a day the chance stays at nothing for seven days, then rises,
 *   and stands at its full height after fourteen.
 * So the job keeps a STORE OF THE LAST WEEKS per place (history.json):
 * the drought looks back thirty days from each of the last fourteen.
 *
 * BEYOND THOSE RULES NO VALIDATED MODEL STANDS BEHIND IT. The softer
 * factors below are a reasoned guess, written so that each one can be
 * argued with: rain starts the fruiting, a moist ground carries it, a
 * warm ground lets it happen, wind and sun dry the litter. The fourth
 * step of the plan is to hold them against the finds themselves —
 * thousands with a day and a place — and to move the limits where the
 * finds say.
 *
 * TWO SOURCES, TWO RESOLUTIONS:
 * - THE RAIN OF THE FORTNIGHT is the rain picture's own (includes/rain.php):
 *   the DWD's radar, fourteen days ending a week ago, on its kilometre
 *   grid. It is read from the sum rain_run keeps (sum.bin), so both
 *   pictures always speak of the same fortnight.
 * - EVERYTHING ELSE comes from Open-Meteo (open-meteo.com, CC BY 4.0, free
 *   for non-commercial use): the weather model's soil moisture, soil
 *   temperature, night frost, rain and evaporation, day by day, on a grid
 *   of a quarter degree (about 28 × 18 km). The drought's thirty days are
 *   the model's rain too — the radar's day files are kept for its own
 *   fortnight only. The DWD's own grids were measured the day before and
 *   are no use for „now": the soil moisture comes as a monthly package up
 *   to five weeks late, temperature and wind as NetCDF files PHP cannot
 *   read, the wind five weeks late as well. Soil and warmth change slowly
 *   over the land; a quarter degree carries them, the picture blends
 *   between the points.
 *
 * WHERE THE WIND GOES IN: in the evaporation (ET₀, FAO Penman-Monteith),
 * which the model computes from wind, warmth, sun and air humidity — the
 * one number that says how fast the ground dries. Against the week's rain
 * it gives the drying factor. A wind term of its own would count the
 * same wind twice; the wind itself is shown among the reasons.
 *
 * WHAT IT COSTS AT OPEN-METEO (measured 06.12.2026: five places in one
 * request answered X-RateLimit-Cost: 5). Every place is a call, a period
 * longer than two weeks counts as more (46 days as 3.3), 600 a minute,
 * 10,000 a day. The grid has some 1,600 places. ONCE, to fill the store,
 * every place is asked for 46 days — some 5,500 calls, a request of a
 * hundred places per five-minute run. The hour's 5,000 end it after some
 * fifteen requests (measured: a 429 with Retry-After, kept in wait.json
 * so no run knocks before), and the rest follows in the next hour. AFTER THAT each
 * day asks for the last seven days only (the model's analysis is revised
 * for a day or two), one call a place: four runs after midnight, some 16
 * per cent of the daily allowance.
 *
 * THE STATIONS CORRECT THE MODEL (19.12.2026): before the day's
 * summaries are made, the DWD's measured night temperatures and ground
 * warmth are laid on the store (stations_correct, includes/stations.php
 * says what and how). The store itself stays the model's, so tomorrow's
 * correction starts from it again.
 *
 * Kept on the server (data/growth/): the store (history.json), the
 * places' heights as Open-Meteo answers them (elevations.json, for the
 * stations' correction), the day's summary per place
 * (grid-YYYY-MM-DD.json), the picture and its description (growth.png,
 * growth.json). pages/growth.php hands them out
 * and answers the map's question „why here?".
 */

declare(strict_types=1);

require_once __DIR__ . '/rain.php';
require_once __DIR__ . '/stations.php';

const GROWTH_SOURCE = 'https://api.open-meteo.com/v1/forecast';
const GROWTH_DIR = PROJECT_PATH . '/data/growth';

/* THE GRID in degrees: the rain picture's box in quarter degrees. A place
   is asked for only when it or a neighbour lies on the radar's grid
   (growth_places) — the sea west of Brittany is nobody's growth chance. */
const GROWTH_STEP = 0.25;
const GROWTH_WEST = 2.0;
const GROWTH_SOUTH = 47.0;
const GROWTH_COLUMNS = 56;     // 2.0 … 15.75
const GROWTH_ROWS = 32;        // 47.0 … 54.75

/* THE STORE: how far back a place must reach — thirty days of drought
   looked at from each of the last fourteen — and how far it is asked
   back when it does not (a day more, for the edge). */
const GROWTH_HISTORY_DAYS = 44;
const GROWTH_FILL_DAYS = 45;
const GROWTH_REFRESH_DAYS = 7;

/** Places per request, and calls per run of the five-minute bundle (below 600 a minute). */
const GROWTH_PER_REQUEST = 100;
const GROWTH_COST_PER_RUN = 400;

/* WHAT THE DRAWING NEEDS of the call: some 20 seconds locally since the
   stations' correction joined it (19.12.2026: 7 for the correction, 13
   for the picture). With less left the next run draws — the hoster cuts
   a call at 120 seconds, mid-file. */
const GROWTH_DRAW_SECONDS = 35;

/* THE MAINTAINER'S RULES (06.12.2026, see above). */
const GROWTH_FROST_NIGHTS = 4;         // in seven days: the chance is nothing
const GROWTH_DROUGHT_DAYS = 30;
const GROWTH_DROUGHT_MM = 10.0;        // less in those days: the chance is nothing
const GROWTH_RECOVERY_START = 7;       // days after such a day it begins to rise …
const GROWTH_RECOVERY_FULL = 14;       // … and stands full

/* THE STEPS of the chance, 0 … 1, and their colours — a depiction, not a
   surface. They separate by LIGHTNESS first (pale to dark green), the way
   the eye tells a map's steps apart, and only then by hue. The legend in
   the registry spells the same names. */
const GROWTH_STEPS = [0.15, 0.35, 0.55, 0.75];
const GROWTH_NAMES = ['sehr gering', 'gering', 'mittel', 'gut', 'sehr gut'];
const GROWTH_COLOURS = ['#eee8da', '#c9d67a', '#8fbf55', '#4b9a3c', '#1e6a2e'];

/** A value pressed between 0 and 1 along a straight line from $from to $to. */
function growth_ramp(float $v, float $from, float $to): float
{
    return max(0.0, min(1.0, ($v - $from) / ($to - $from)));
}

/* ONE DAY IN THE STORE, a list of six numbers:
   [coldest night °C, rain mm, ET₀ mm, strongest wind km/h,
    soil moisture m³/m³ at 23:00, soil at 6 cm °C as the day's mean]. */
const GROWTH_DAY_FIELDS = 6;

/**
 * A place's summary for one day — what the picture blends and the window
 * explains, nine numbers:
 *
 *   0 soil moisture the evening before, m³/m³
 *   1 soil at 6 cm, the week's mean, °C
 *   2 frost nights in the week
 *   3 the week's rain, mm
 *   4 the week's evaporation, mm
 *   5 the week's wind, mean of the days' strongest, km/h
 *   6 the thirty days' rain, mm
 *   7 days since the last frost day that set the chance to nothing
 *   8 days since the last drought day that did (both GROWTH_RECOVERY_FULL
 *     and more when there was none)
 *
 * THE WEEK ENDS AT MIDNIGHT: the seven whole days before $day. Null when
 * the store lacks the last day.
 *
 * A NOTHING-DAY IS THE DAY THE RULE IS MET, not every day its window
 * still holds it: four frost nights from Monday to Thursday make
 * Thursday the last one, and the mild Friday is the first day of the
 * way back — a window of seven would otherwise keep the frost a week
 * longer than it lasted.
 *
 * @param array<string, float[]> $days date => day (GROWTH_DAY_FIELDS)
 * @return float[]|null
 */
function growth_summary(array $days, string $day): ?array
{
    $end = new DateTimeImmutable($day);
    $at = static fn(int $back): ?array => $days[$end->modify("-$back days")->format('Y-m-d')] ?? null;
    $yesterday = $at(1);
    if ($yesterday === null) {
        return null;
    }
    $week = array_values(array_filter(array_map($at, range(1, 7))));
    $col = static fn(array $list, int $k): array => array_map(static fn(array $d): float => (float) $d[$k], $list);

    // The nothing-days of the last weeks, counted back from yesterday.
    $sinceFrost = $sinceDrought = GROWTH_HISTORY_DAYS;
    for ($back = 1; $back <= GROWTH_HISTORY_DAYS - GROWTH_DROUGHT_DAYS + 1; $back++) {
        $d = $at($back);
        if ($d === null) {
            continue;
        }
        if ($sinceFrost === GROWTH_HISTORY_DAYS && $d[0] < 0) {
            $nights = 0;
            for ($k = $back; $k < $back + 7; $k++) {
                $nights += (($at($k)[0] ?? 1) < 0) ? 1 : 0;
            }
            if ($nights >= GROWTH_FROST_NIGHTS) {
                $sinceFrost = $back - 1;
            }
        }
        if ($sinceDrought === GROWTH_HISTORY_DAYS) {
            $rain = 0.0;
            $known = 0;
            for ($k = $back; $k < $back + GROWTH_DROUGHT_DAYS; $k++) {
                $r = $at($k);
                if ($r !== null) {
                    $rain += $r[1];
                    $known++;
                }
            }
            // A month the store does not hold is no proof of a drought.
            if ($known >= GROWTH_DROUGHT_DAYS - 2 && $rain < GROWTH_DROUGHT_MM) {
                $sinceDrought = $back - 1;
            }
        }
    }
    $month = 0.0;
    for ($back = 1; $back <= GROWTH_DROUGHT_DAYS; $back++) {
        $month += $at($back)[1] ?? 0.0;
    }

    return [
        round((float) $yesterday[4], 3),
        round(array_sum($col($week, 5)) / count($week), 1),
        (float) count(array_filter($col($week, 0), static fn(float $t): bool => $t < 0)),
        round(array_sum($col($week, 1)), 1),
        round(array_sum($col($week, 2)), 1),
        round(array_sum($col($week, 3)) / count($week), 1),
        round($month, 1),
        (float) min($sinceFrost, GROWTH_HISTORY_DAYS),
        (float) min($sinceDrought, GROWTH_HISTORY_DAYS),
    ];
}

/**
 * THE FACTORS of a place, each 0 … 1 — where the guess lives, beside the
 * maintainer's rules.
 *
 * - MOISTURE: the model's water in the top 27 cm, m³/m³. Measured against
 *   the model on 06.12.2026: a dry July day 0.11–0.15, a wet October one
 *   0.30–0.36. Below 0.12 nothing, from 0.30 all.
 * - DRYING: the week's rain minus the week's evaporation. A balance at or
 *   above nothing dries nothing; 30 mm short (a sunny, windy summer
 *   week) leaves 40 per cent.
 * - WARMTH: the ground at 6 cm, the week's mean. Full between 11 and
 *   17 °C, nothing below 3 °C or above 24 °C. CALIBRATED 07.12.2026 on
 *   2,209 fresh finds of 2023–2026 (woody and perennial genera left out)
 *   against the model's past weather at their places: per outing the
 *   finds peak at 10–14 °C, fall away above 18 and are rare below 6. The
 *   first guess (1–8 rising, 8–16 full, down to 26) let cold weeks of
 *   early spring and late autumn look as good as October.
 * - FROST: each frost night of the week takes a fifth, the fourth all
 *   (the rule).
 * - RECOVERY: nothing for seven days after a nothing-day, full after
 *   fourteen (the rule) — after frost or drought, whichever was later.
 *
 * @param float[] $s a summary (growth_summary)
 * @return array{moisture: float, drying: float, warmth: float, frost: float, recovery: float}
 */
function growth_factors(array $s): array
{
    [$moisture, $soil, $nights, $rain, $et0] = $s;
    $warmth = $soil < 11 ? growth_ramp($soil, 3, 11) : ($soil > 17 ? 1 - growth_ramp($soil, 17, 24) : 1.0);
    return [
        'moisture' => growth_ramp($moisture, 0.12, 0.30),
        'drying'   => 0.4 + 0.6 * growth_ramp($rain - $et0, -30, 0),
        'warmth'   => $warmth,
        'frost'    => $nights >= GROWTH_FROST_NIGHTS ? 0.0 : max(0.0, 1 - 0.2 * $nights),
        'recovery' => growth_ramp(min($s[7], $s[8]), GROWTH_RECOVERY_START, GROWTH_RECOVERY_FULL),
    ];
}

/**
 * THE RAIN'S FACTOR: the fortnight's sum, below 5 mm nothing, from 40 mm
 * all — the rain picture's third step is where it begins to count.
 */
function growth_rain_factor(float $mm): float
{
    return growth_ramp($mm, 5, 40);
}

/**
 * THE CHANCE: water times the rest. The water is the fortnight's rain and
 * the ground's moisture, the MOISTURE WEIGHING MORE since 07.12.2026. The
 * first guess had it the other way round (rain sets the fruiting off, a
 * moist ground only carries it), but against the finds the ground's
 * moisture sorted them clearly and the fortnight's rain hardly at all —
 * the moisture already holds the rain that soaked in. Not further than
 * 40/60: the calibration had only the MODEL's rain, which ran about 12 %
 * short of the gauges, while the map sums the radar, which met them
 * (median ratio 1.04) — a rain measured worse weighed less in the test
 * than it deserves here. Warmth, frost, drying and
 * the way back multiply, because each alone can stop it: the wettest
 * fortnight grows nothing in a frozen week.
 */
function growth_chance(float $rainFactor, float $moisture, float $rest): float
{
    return (0.4 * $rainFactor + 0.6 * $moisture) * $rest;
}

/** The step of a chance, 0 … 4. */
function growth_step(float $chance): int
{
    $step = 0;
    foreach (GROWTH_STEPS as $limit) {
        if ($chance < $limit) {
            break;
        }
        $step++;
    }
    return $step;
}

/** A grid place's degrees: [longitude, latitude]. */
function growth_place(int $column, int $row): array
{
    return [GROWTH_WEST + $column * GROWTH_STEP, GROWTH_SOUTH + $row * GROWTH_STEP];
}

/**
 * The places of the grid asked for: those on the radar's grid, and their
 * neighbours, so the blending at the grid's edge has something on both
 * sides. Keys "column,row".
 *
 * @return array<string, array{0: float, 1: float}>
 */
function growth_places(): array
{
    $on = [];
    for ($c = 0; $c < GROWTH_COLUMNS; $c++) {
        for ($r = 0; $r < GROWTH_ROWS; $r++) {
            [$lon, $lat] = growth_place($c, $r);
            $on[$c][$r] = rain_cell($lon, $lat) !== null;
        }
    }
    $places = [];
    for ($c = 0; $c < GROWTH_COLUMNS; $c++) {
        for ($r = 0; $r < GROWTH_ROWS; $r++) {
            $near = false;
            for ($dc = -1; $dc <= 1 && !$near; $dc++) {
                for ($dr = -1; $dr <= 1 && !$near; $dr++) {
                    $near = $on[$c + $dc][$r + $dr] ?? false;
                }
            }
            if ($near) {
                $places["$c,$r"] = growth_place($c, $r);
            }
        }
    }
    return $places;
}

/**
 * The whole days in one entry of Open-Meteo's answer, before $day (today
 * is only forecast): date => day (GROWTH_DAY_FIELDS). FALSE where the
 * model has no ground at all — the sea, asked once and never again. A day
 * with a gap is left out; the store keeps what it had for it.
 *
 * @return array<string, float[]>|false
 */
function growth_days(array $answer, string $day): array|false
{
    $hours = $answer['hourly']['time'] ?? [];
    $hourAt = array_flip($hours);
    $m1 = $answer['hourly']['soil_moisture_3_to_9cm'] ?? [];
    $m2 = $answer['hourly']['soil_moisture_9_to_27cm'] ?? [];
    if ($m1 !== [] && count(array_filter($m1, static fn($v): bool => $v !== null)) === 0) {
        return false;
    }
    $soil = $answer['hourly']['soil_temperature_6cm'] ?? [];
    $out = [];
    foreach ($answer['daily']['time'] ?? [] as $i => $date) {
        if ($date >= $day) {
            continue;
        }
        $late = $hourAt[$date . 'T23:00'] ?? null;
        $first = $hourAt[$date . 'T00:00'] ?? null;
        if ($late === null || $first === null || $late - $first !== 23) {
            continue;
        }
        $temps = array_slice($soil, $first, 24);
        $values = [
            $answer['daily']['temperature_2m_min'][$i] ?? null,
            $answer['daily']['precipitation_sum'][$i] ?? null,
            $answer['daily']['et0_fao_evapotranspiration'][$i] ?? null,
            $answer['daily']['wind_speed_10m_max'][$i] ?? null,
            $m1[$late] ?? null,
            $m2[$late] ?? null,
        ];
        if (in_array(null, $values, true) || count($temps) !== 24 || in_array(null, $temps, true)) {
            continue;
        }
        $out[$date] = [
            (float) $values[0],
            (float) $values[1],
            (float) $values[2],
            (float) $values[3],
            round(($values[4] + $values[5]) / 2, 3),
            round(array_sum($temps) / 24, 1),
        ];
    }
    return $out;
}

/** The request for a batch of places (lon/lat pairs), so many days back. */
function growth_url(array $places, int $pastDays): string
{
    $lats = $lons = [];
    foreach ($places as [$lon, $lat]) {
        $lats[] = $lat;
        $lons[] = $lon;
    }
    return GROWTH_SOURCE . '?' . http_build_query([
        'latitude' => implode(',', $lats),
        'longitude' => implode(',', $lons),
        'hourly' => 'soil_moisture_3_to_9cm,soil_moisture_9_to_27cm,soil_temperature_6cm',
        'daily' => 'temperature_2m_min,precipitation_sum,et0_fao_evapotranspiration,wind_speed_10m_max',
        'past_days' => $pastDays,
        'forecast_days' => 1,
        'timezone' => 'Europe/Berlin',
    ]);
}

/**
 * What a request will cost in calls, by Open-Meteo's rule: a place each,
 * times the period in fortnights where it is longer (seven variables stay
 * under the ten that would count double).
 */
function growth_cost(int $places, int $pastDays): float
{
    return $places * max(1.0, ($pastDays + 1) / 14);
}

/**
 * One request. Its answer per place (in the order asked) and how many
 * calls the minute still allows; ['retry' => seconds] when Open-Meteo
 * says the hour's or the day's allowance is spent (429 with Retry-After);
 * null when the line or the service failed — the next run asks again.
 *
 * @return array{answers: array[], remaining: ?float}|array{retry: int}|null
 */
function growth_fetch(array $places, int $pastDays): ?array
{
    $headers = [];
    $curl = curl_init(growth_url($places, $pastDays));
    curl_setopt_array($curl, [
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_CONNECTTIMEOUT => 10,
        CURLOPT_TIMEOUT        => 40,
        CURLOPT_USERAGENT      => 'YASAIMAPP growth map',
        CURLOPT_HEADERFUNCTION => static function ($curl, string $line) use (&$headers): int {
            $parts = explode(':', $line, 2);
            if (count($parts) === 2) {
                $headers[strtolower(trim($parts[0]))] = trim($parts[1]);
            }
            return strlen($line);
        },
    ]);
    $body = curl_exec($curl);
    $status = (int) curl_getinfo($curl, CURLINFO_RESPONSE_CODE);
    curl_close($curl);
    if ($status === 429) {
        return ['retry' => max(60, (int) ($headers['retry-after'] ?? 3600))];
    }
    if ($status !== 200 || !is_string($body)) {
        return null;
    }
    $answers = json_decode($body, true);
    // One place answers with an object, several with a list of them.
    if (is_array($answers) && isset($answers['latitude'])) {
        $answers = [$answers];
    }
    if (!is_array($answers) || count($answers) !== count($places)) {
        return null;
    }
    $remaining = $headers['x-ratelimit-remaining'] ?? null;
    return ['answers' => array_values($answers), 'remaining' => $remaining === null ? null : (float) $remaining];
}

/** The store: "column,row" => (date => day) or false for the sea. */
function growth_history(): array
{
    $history = json_decode((string) @file_get_contents(GROWTH_DIR . '/history.json'), true);
    return is_array($history) ? $history : [];
}

function growth_history_save(array $history): void
{
    @mkdir(GROWTH_DIR, 0775, true);
    file_put_contents(GROWTH_DIR . '/history.json.part', json_encode($history), LOCK_EX);
    rename(GROWTH_DIR . '/history.json.part', GROWTH_DIR . '/history.json');
}

/**
 * What a place still needs for $day: nothing (null) when the store holds
 * yesterday and enough of the weeks before, the seven days when only the
 * last days are missing, the whole span when the weeks are.
 */
function growth_need(array|false|null $days, string $day): ?int
{
    if ($days === false) {
        return null;                               // the sea
    }
    $days ??= [];
    $end = new DateTimeImmutable($day);
    $held = 0;
    for ($back = 1; $back <= GROWTH_HISTORY_DAYS; $back++) {
        $held += isset($days[$end->modify("-$back days")->format('Y-m-d')]) ? 1 : 0;
    }
    if (isset($days[$end->modify('-1 day')->format('Y-m-d')]) && $held >= GROWTH_HISTORY_DAYS - 2) {
        return null;
    }
    // Seven days fill what is missing only when the rest is there.
    return $held >= GROWTH_HISTORY_DAYS - GROWTH_REFRESH_DAYS ? GROWTH_REFRESH_DAYS : GROWTH_FILL_DAYS;
}

/** The places' heights in metres: "column,row" => m — the model's ground there. */
function growth_elevations(): array
{
    $elevations = json_decode((string) @file_get_contents(GROWTH_DIR . '/elevations.json'), true);
    return is_array($elevations) ? $elevations : [];
}

/** The day's summaries: "column,row" => summary or null. */
function growth_grid(string $day): array
{
    $grid = json_decode((string) @file_get_contents(GROWTH_DIR . '/grid-' . $day . '.json'), true);
    return is_array($grid['places'] ?? null) ? $grid['places'] : [];
}

/** The picture's description as last written, or null. */
function growth_meta(): ?array
{
    $meta = json_decode((string) @file_get_contents(GROWTH_DIR . '/growth.json'), true);
    return is_array($meta) ? $meta : null;
}

/**
 * THE BLEND between the four grid places around a spot, value by value:
 * $values maps "column,row" to a number or a list of numbers (or null
 * where the place has none — the sea). A missing corner gives its weight
 * to the others, so the coast does not fade out; null when none of the
 * four has a value.
 *
 * @return float|float[]|null
 */
function growth_blend(array $values, float $lon, float $lat): float|array|null
{
    $x = ($lon - GROWTH_WEST) / GROWTH_STEP;
    $y = ($lat - GROWTH_SOUTH) / GROWTH_STEP;
    $c = (int) floor($x);
    $r = (int) floor($y);
    $fx = $x - $c;
    $fy = $y - $r;
    $sum = null;
    $weight = 0.0;
    foreach ([[0, 0, (1 - $fx) * (1 - $fy)], [1, 0, $fx * (1 - $fy)], [0, 1, (1 - $fx) * $fy], [1, 1, $fx * $fy]] as [$dc, $dr, $w]) {
        $v = $values[($c + $dc) . ',' . ($r + $dr)] ?? null;
        if ($v === null || $w <= 0) {
            continue;
        }
        if (is_array($v)) {
            $sum ??= array_fill(0, count($v), 0.0);
            foreach ($v as $k => $x1) {
                $sum[$k] += $w * $x1;
            }
        } else {
            $sum = ($sum ?? 0.0) + $w * $v;
        }
        $weight += $w;
    }
    if ($sum === null || $weight < 1e-6) {
        return null;
    }
    return is_array($sum) ? array_map(static fn(float $s): float => $s / $weight, $sum) : $sum / $weight;
}

/**
 * The grid's two numbers per place that the picture blends: the moisture
 * factor and the product of the rest. Blending them rather than the
 * summaries keeps the 1.3 million pixels cheap; growth_at() blends the
 * SAME two for the step it names, so the window and the picture agree.
 *
 * @return array{moisture: array<string, ?float>, rest: array<string, ?float>}
 */
function growth_surfaces(array $grid): array
{
    $moisture = $rest = [];
    foreach ($grid as $key => $summary) {
        if (!is_array($summary)) {
            $moisture[$key] = $rest[$key] = null;
            continue;
        }
        $f = growth_factors($summary);
        $moisture[$key] = $f['moisture'];
        $rest[$key] = $f['drying'] * $f['warmth'] * $f['frost'] * $f['recovery'];
    }
    return ['moisture' => $moisture, 'rest' => $rest];
}

/** The picture: palette index per pixel — 0 transparent, 1 … 5 the steps. */
function growth_raster(array $grid, string $sum): string
{
    ['moisture' => $moisture, 'rest' => $rest] = growth_surfaces($grid);
    return rain_pixels(static function (int $cell, float $lon, float $lat) use ($sum, $moisture, $rest): int {
        $rain = rain_sum_at($sum, $cell);
        if ($rain === null) {
            return 0;                          // outside the radars' reach, as in the rain picture
        }
        $m = growth_blend($moisture, $lon, $lat);
        $p = growth_blend($rest, $lon, $lat);
        if ($m === null || $p === null) {
            return 0;
        }
        return 1 + growth_step(growth_chance(growth_rain_factor($rain), $m, $p));
    });
}

/** An indexed PNG in the growth colours (the rain's writer, another palette). */
function growth_png(string $rows, int $width, int $height): string
{
    $chunk = static function (string $type, string $data): string {
        return pack('N', strlen($data)) . $type . $data . pack('N', crc32($type . $data));
    };
    $palette = "\0\0\0";
    foreach (GROWTH_COLOURS as $hex) {
        $palette .= pack('C3', hexdec(substr($hex, 1, 2)), hexdec(substr($hex, 3, 2)), hexdec(substr($hex, 5, 2)));
    }
    return "\x89PNG\r\n\x1a\n"
        . $chunk('IHDR', pack('NNCCCCC', $width, $height, 8, 3, 0, 0, 0))
        . $chunk('PLTE', $palette)
        . $chunk('tRNS', "\0" . str_repeat("\xFF", count(GROWTH_COLOURS)))
        . $chunk('IDAT', (string) gzcompress($rows, 9))
        . $chunk('IEND', '');
}

/**
 * „Why here?" — the reasons at one spot, for the map's window: the values
 * blended from the grid, the rain of the radar cell, the step the picture
 * shows there and what holds it back most. Null where the picture has
 * nothing (off the grid, the sea, no picture yet).
 */
function growth_at(float $lon, float $lat): ?array
{
    $meta = growth_meta();
    $kept = rain_sum_kept();
    $cell = rain_cell($lon, $lat);
    if ($meta === null || $kept === null || $cell === null) {
        return null;
    }
    $grid = growth_grid($meta['day']);
    $rain = rain_sum_at($kept['sum'], $cell);
    $summary = growth_blend($grid, $lon, $lat);
    ['moisture' => $moisture, 'rest' => $rest] = growth_surfaces($grid);
    $m = growth_blend($moisture, $lon, $lat);
    $p = growth_blend($rest, $lon, $lat);
    if ($rain === null || !is_array($summary) || $m === null || $p === null) {
        return null;
    }
    $factors = growth_factors($summary);
    $rainFactor = growth_rain_factor($rain);
    $chance = growth_chance($rainFactor, $m, $p);

    // What holds it back most: the water (rain and ground together), or
    // one of those that multiply. The way back after frost or drought is
    // named by what it follows.
    $since = (int) round(min($summary[7], $summary[8]));
    $after = $summary[7] <= $summary[8] ? 'frost' : 'drought';
    $brakes = [
        'water'    => growth_chance($rainFactor, $factors['moisture'], 1.0),
        'drying'   => $factors['drying'],
        'warmth'   => $factors['warmth'],
        'frost'    => $factors['frost'],
        'recovery' => $factors['recovery'],
    ];
    asort($brakes);
    $brake = array_key_first($brakes);

    return [
        'day'      => $meta['day'],
        'from'     => $kept['from'],
        'to'       => $kept['to'],
        'step'     => growth_step($chance),
        'rain'     => $rain,
        'moisture' => round($summary[0], 2),
        'soil'     => round($summary[1], 1),
        'nights'   => (int) round($summary[2]),
        'rain7'    => round($summary[3], 1),
        'et0'      => round($summary[4], 1),
        'wind'     => (int) round($summary[5]),
        'rain30'   => (int) round($summary[6]),
        // Days since the chance was last set to nothing, and by what —
        // null when that lies further back than the way back is long.
        'since'    => $since < GROWTH_RECOVERY_FULL ? $since : null,
        'after'    => $since < GROWTH_RECOVERY_FULL ? $after : null,
        // Nothing holds back when every factor stands near its best.
        'brake'    => $brakes[$brake] < 0.7 ? $brake : null,
        // The nearest station whose measurements went in, when they did.
        'station'  => isset($meta['stations']) ? stations_nearest($lon, $lat) : null,
    ];
}

/**
 * The cron job's body (cronjobs/_jobs.php 'growth', in the five-minute
 * bundle): fill the store a request at a time, then sum the places up
 * and draw when every place is ready and the picture is not of this day
 * and this rain yet. A call with nothing to do reads two small files and
 * goes home.
 *
 * @return array{parts: string[], open: int}
 */
function growth_run(float $deadline, ?DateTimeImmutable $today = null): array
{
    $today ??= new DateTimeImmutable('today', new DateTimeZone('Europe/Berlin'));
    $day = $today->format('Y-m-d');
    $meta = growth_meta();
    $kept = rain_sum_kept();
    /* DRAWN AGAIN WHEN THE STATIONS COME: after midnight with the stations
       of the day before, around noon with the day's (stations_run). The
       stations' day is all the check needs — their file is read whole only
       for the drawing. */
    $stations = stations_meta();
    $stationsDay = $stations['day'] ?? null;
    if ($meta !== null && ($meta['day'] ?? '') === $day && $kept !== null && ($meta['rain_to'] ?? '') === $kept['to']
        && ($meta['stations_day'] ?? null) === $stationsDay) {
        return ['parts' => [], 'open' => 0];
    }

    /* THE HOUR'S ALLOWANCE (5,000 calls) is spent by the first fill after
       some fifteen requests — measured 06.12.2026, the answer a 429 with
       Retry-After. Until then a run does not knock: the wait is written
       down and read first. */
    $wait = json_decode((string) @file_get_contents(GROWTH_DIR . '/wait.json'), true);
    if (is_array($wait) && ($wait['until'] ?? 0) > time()) {
        return ['parts' => [], 'open' => 1];
    }

    $places = growth_places();
    $history = growth_history();
    $needs = static function () use (&$history, $places, $day): array {
        $by = [];
        foreach ($places as $key => $place) {
            $need = growth_need($history[$key] ?? null, $day);
            if ($need !== null) {
                $by[$need][$key] = $place;
            }
        }
        return $by;
    };
    $spent = 0.0;
    $asked = 0;
    $parts = [];
    $elevations = growth_elevations();
    $by = $needs();
    while ($by !== [] && microtime(true) < $deadline) {
        // The cheap refreshes first: a day with a filled store is done in minutes.
        ksort($by);
        $pastDays = array_key_first($by);
        $batch = array_slice($by[$pastDays], 0, GROWTH_PER_REQUEST, true);
        $cost = growth_cost(count($batch), $pastDays);
        if ($spent > 0 && $spent + $cost > GROWTH_COST_PER_RUN) {
            break;
        }
        $answer = growth_fetch(array_values($batch), $pastDays);
        if ($answer === null) {
            $parts[] = 'Open-Meteo antwortet nicht';
            break;
        }
        if (isset($answer['retry'])) {
            @mkdir(GROWTH_DIR, 0775, true);
            file_put_contents(GROWTH_DIR . '/wait.json', json_encode(['until' => time() + $answer['retry']]), LOCK_EX);
            $parts[] = 'Open-Meteo: Kontingent verbraucht, weiter ab ' . date('H:i', time() + $answer['retry']);
            break;
        }
        $oldest = $today->modify('-' . (GROWTH_HISTORY_DAYS + 3) . ' days')->format('Y-m-d');
        foreach (array_keys($batch) as $k => $key) {
            if (isset($answer['answers'][$k]['elevation'])) {
                $elevations[$key] = (float) $answer['answers'][$k]['elevation'];
            }
            $days = growth_days($answer['answers'][$k], $day);
            if ($days === false) {
                $history[$key] = false;
                continue;
            }
            $merged = array_filter($days + (is_array($history[$key] ?? null) ? $history[$key] : []),
                static fn(string $date): bool => $date >= $oldest, ARRAY_FILTER_USE_KEY);
            ksort($merged);
            // A place the model answers without a single whole day stays
            // as it was; marked as tried, it would be asked again forever.
            $history[$key] = $merged === [] ? false : $merged;
        }
        $spent += $cost;
        $asked += count($batch);
        growth_history_save($history);
        file_put_contents(GROWTH_DIR . '/elevations.json', json_encode($elevations), LOCK_EX);
        $by = $needs();
        // The minute's allowance is shared by everybody on this server's
        // address: leave the rest of it to the next run.
        if ($answer['remaining'] !== null && $answer['remaining'] < GROWTH_PER_REQUEST + 50) {
            break;
        }
    }
    $open = array_sum(array_map('count', $by));
    if ($asked > 0) {
        $parts[] = "$asked Orte geholt" . ($open === 0 ? '' : ", $open offen");
    }

    if ($open === 0 && $kept !== null && microtime(true) + GROWTH_DRAW_SECONDS < $deadline) {
        // A file of the old kind (before 19.12.2026: summaries, no days)
        // has nothing to lay on; the next noon writes the new one.
        $used = isset($stations['stations'][0]['tmin']) && $elevations !== [];
        $measured = $used ? stations_correct($history, $elevations, $stations['stations']) : $history;
        $grid = [];
        foreach (array_keys($places) as $key) {
            $grid[$key] = is_array($measured[$key] ?? null) ? growth_summary($measured[$key], $day) : null;
        }
        @mkdir(GROWTH_DIR, 0775, true);
        file_put_contents(GROWTH_DIR . '/grid-' . $day . '.json', json_encode(['day' => $day, 'places' => $grid]), LOCK_EX);
        file_put_contents(GROWTH_DIR . '/growth.png.part', growth_png(growth_raster($grid, $kept['sum']), RAIN_WIDTH, rain_height()), LOCK_EX);
        rename(GROWTH_DIR . '/growth.png.part', GROWTH_DIR . '/growth.png');
        file_put_contents(GROWTH_DIR . '/growth.json', json_encode([
            'day' => $day,
            'rain_from' => $kept['from'],
            'rain_to' => $kept['to'],
            'places' => count(array_filter($grid, 'is_array')),
            // The stations' day looked at, and whether their measurements
            // went in — not while the places' heights are unknown.
            'stations_day' => $stationsDay,
            'stations' => $used ? $stationsDay : null,
            'made' => date('c'),
        ]), LOCK_EX);
        $parts[] = 'Bild vom ' . $today->format('d.m.') . ' neu';
    }

    // Summaries older than three days go: nothing reads them any more.
    $oldest = $today->modify('-3 days')->format('Y-m-d');
    foreach (glob(GROWTH_DIR . '/grid-*.json') ?: [] as $file) {
        if (preg_match('/grid-(\d{4}-\d{2}-\d{2})\.json$/', $file, $m) && $m[1] < $oldest) {
            @unlink($file);
        }
    }
    return ['parts' => $parts, 'open' => $open === 0 ? 0 : 1];
}
