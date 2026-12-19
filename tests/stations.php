<?php
/**
 * Tests the weather stations (includes/stations.php) and their
 * correction of the growth chance.
 *
 *   php tests/stations.php
 *
 * WHAT CAN GO WRONG UNSEEN: the DWD's files (a column read by position
 * instead of its name, -999 counted as a temperature, a station list
 * whose names hold spaces), the series (a day off and station and model
 * speak of different nights), and the correction itself (a summit's
 * height carried into the valley as an error, the warmth's scale moved
 * under its calibrated limits, a station far off overruling the model,
 * the store left changed for tomorrow). The last block fetches one real
 * station; without network it is skipped, not failed.
 */

declare(strict_types=1);

if (PHP_SAPI !== 'cli') {
    http_response_code(404);
    exit;
}

require_once __DIR__ . '/../includes/bootstrap.php';
require_once __DIR__ . '/../includes/stations.php';

$failed = 0;
$skipped = 0;
function check(bool $b, string $what): void
{
    global $failed;
    if ($b) { echo "  ok    $what\n"; } else { $failed++; echo "  FAILED: $what\n"; }
}

echo "The station list:\n";
$list = "Stations_id von_datum bis_datum Stationshoehe geoBreite geoLaenge Stationsname Bundesland Abgabe\n"
    . "----------- --------- --------- ------------- --------- --------- ----------------------------------------- ---------- ------\n"
    . "00003 18910101 20110331            202     50.7827    6.0941 Aachen                                   Nordrhein-Westfalen                      Frei   \n"
    . "01420 19490101 20261206            100     50.0259    8.5213 Frankfurt/Main                           Hessen                                   Frei   \n"
    . mb_convert_encoding("01424 19490101 20261205            121     50.1269    8.6694 Frankfurt/Main-Westend Süd                Hessen                                   Frei   \n", 'ISO-8859-1', 'UTF-8');
$stations = stations_parse_list($list, '2026-12-07');
check(array_keys($stations) === [1420, 1424], 'only the stations in service, by number (' . implode(', ', array_keys($stations)) . ')');
check(($stations[1424][0] ?? '') === 'Frankfurt/Main-Westend Süd', 'a name with spaces and an umlaut, from Latin-1');
check(($stations[1420] ?? null) === ['Frankfurt/Main', 50.0259, 8.5213, 100], 'name, latitude, longitude, height');
check(stations_parse_soil_list("Stationsindex; Höhe in m;Breite\n           44;        44;    52.93\n         1420;       100;    50.03\n") === [44, 1420],
    'the soil stations\' numbers');

echo "A climate file, read by its column names:\n";
$kl = "STATIONS_ID;MESS_DATUM;QN_3;  FX;  FM;QN_4; RSK;RSKF; SDK;SHK_TAG;  NM; VPM;  PM; TMK; UPM; TXK; TNK; TGK;eor\n";
$from = new DateTimeImmutable('2026-11-01');
for ($i = 0; $i < 36; $i++) {
    $d = $from->modify("+$i days")->format('Ymd');
    $rain = $d === '20261120' ? '-999' : '2.0';         // one gap inside the fortnight
    $low = $i >= 30 ? '-1.5' : '3.0';                   // frost from the 1st of December
    $kl .= "       1420;$d;   10;  14.2;   5.7;    9;   $rain;   6;    4.4;   0;   7.3;  13.8;  999.60;   7.5;   70.00;   10.8;   $low;   1.5;eor\n";
}
$days = stations_parse_kl($kl);
check(count($days) === 36 && $days['2026-11-02'] === [2.0, 3.0], 'rain and the night\'s lowest per day');
check($days['2026-11-20'][0] === null, '-999 is no value, not minus 999 mm');

echo "The series over the growth store's span:\n";
$soil = ['2026-12-05' => [72.0, 2.0], '2026-12-06' => [105.0, null], '2026-10-01' => [70.0, 9.0]];
$series = stations_series($days, $soil, '2026-12-07');
check(count($series['tmin']) === 36 && $series['tmin']['2026-12-06'] === -1.5 && $series['tmin']['2026-11-01'] === 3.0,
    'every night the file holds within the span, by date');
check($series['soil'] === ['2026-12-05' => 2.0], 'the ground: only days with a value, none before the span (' . json_encode($series['soil']) . ')');
check(stations_series($days, [], '2026-12-07')['soil'] === [], 'a station without a soil file has no ground values');

echo "The correction:\n";
check(abs(stations_km(8.0, 50.0, 8.0, 51.0) - 110.57) < 0.01 && abs(stations_km(8.0, 50.0, 9.0, 50.0) - 71.55) < 0.1,
    'kilometres: a degree north, a degree east at 50°');
// Two grid places side by side at 50° N, 8.0° and 8.25° E, both 100 m up;
// the model says 2 °C at night and 5 °C in the ground on every day.
$c0 = (int) round((8.0 - GROWTH_WEST) / GROWTH_STEP);
$r0 = (int) round((50.0 - GROWTH_SOUTH) / GROWTH_STEP);
$a = "$c0,$r0";
$b = ($c0 + 1) . ",$r0";
$store = [$a => ['2026-12-06' => [2.0, 1.0, 0.5, 10.0, 0.3, 5.0]], $b => ['2026-12-06' => [2.0, 1.0, 0.5, 10.0, 0.3, 5.0]], 'sea' => false];
$heights = [$a => 100.0, $b => 100.0];
$station = static fn(int $id, float $lon, float $height, array $tmin, array $soilT = []): array =>
    ['id' => $id, 'name' => "S$id", 'lat' => 50.0, 'lon' => $lon, 'height' => $height, 'tmin' => $tmin, 'soil' => $soilT];

$on = [$station(1, 8.0, 100.0, ['2026-12-06' => -1.0])];
$fixed = stations_correct($store, $heights, $on);
check($fixed[$a]['2026-12-06'][0] === -1.0, 'a station on the place moves its night all the way: 2 → -1 °C');
$far = exp(-(stations_km(8.25, 50.0, 8.0, 50.0) / STATIONS_REACH_KM) ** 2);
check(abs($fixed[$b]['2026-12-06'][0] - round(2.0 - 3.0 * $far, 1)) < 1e-9,
    'the place 18 km off by its weight (' . round($far, 2) . '): ' . $fixed[$b]['2026-12-06'][0] . ' °C');
check(array_slice($fixed[$a]['2026-12-06'], 1) === [1.0, 0.5, 10.0, 0.3, 5.0], 'rain, evaporation, wind and moisture stay the model\'s');
check($fixed['sea'] === false, 'the sea stays the sea');

$summit = [$station(1, 8.0, 600.0, ['2026-12-06' => 2.0 - 500 * STATIONS_LAPSE])];
check(stations_correct($store, $heights, $summit)[$a]['2026-12-06'][0] === 2.0,
    'a station 500 m higher, colder by the height alone: no error, nothing moves');

$both = [$station(1, 8.0, 100.0, ['2026-12-06' => -1.0]), $station(2, 8.0, 100.0, ['2026-12-06' => 1.0])];
check(stations_correct($store, $heights, $both)[$a]['2026-12-06'][0] === 0.0, 'two stations on the spot share: -3 and -1 make -2');

$ground = [$station(1, 8.0, 100.0, [], ['2026-12-06' => 7.0]), $station(2, 8.25, 100.0, [], ['2026-12-06' => 5.0])];
$g = stations_correct($store, $heights, $ground);
check($g[$a]['2026-12-06'][5] > 5.0 && $g[$b]['2026-12-06'][5] < 5.0 && abs($g[$a]['2026-12-06'][5] - 5.0 + ($g[$b]['2026-12-06'][5] - 5.0)) < 0.11,
    'the ground: only the difference between the stations moves it, not their common warmth (' . $g[$a]['2026-12-06'][5] . ', ' . $g[$b]['2026-12-06'][5] . ')');

$lone = [$station(1, 8.0 + STATIONS_CUTOFF_KM / 71.55 + 0.3, 100.0, ['2026-12-06' => -10.0])];
check(stations_correct($store, $heights, $lone) === $store, 'a station beyond the reach changes nothing');
check(stations_correct($store, [], $on) === $store && stations_correct($store, $heights, null) === $store,
    'without the places\' heights or without stations: the model as it is');
$copy = $store;
stations_correct($copy, $heights, $on);
check($copy === $store, 'the store handed in is left as it was — tomorrow starts from the model again');

echo "One real station of the DWD:\n";
$bodies = stations_fetch([stations_kl_url(1420), stations_soil_url(1420)]);
if (in_array(null, $bodies, true)) {
    $skipped++;
    echo "  ----  skipped (no network, or the DWD did not answer)\n";
} else {
    $text = stations_unzip($bodies[stations_kl_url(1420)]);
    $real = $text === null ? [] : stations_parse_kl($text);
    $last = array_key_last($real);
    check($last !== null && $last >= (new DateTimeImmutable('-4 days'))->format('Y-m-d'), "Frankfurt's climate file reaches the last days ($last)");
    $soilReal = stations_parse_soil((string) gzdecode($bodies[stations_soil_url(1420)]));
    $lastSoil = $soilReal === [] ? null : end($soilReal);
    check(is_array($lastSoil) && $lastSoil[0] > 0 && $lastSoil[0] < 150 && $lastSoil[1] > -20 && $lastSoil[1] < 40,
        'and its soil file plausible numbers (' . json_encode($lastSoil) . ')');
}

echo $failed ? "\n$failed check(s) failed.\n" : "\nAll good." . ($skipped ? " ($skipped skipped)" : '') . "\n";
exit($failed ? 1 : 0);
