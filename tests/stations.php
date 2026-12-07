<?php
/**
 * Tests the weather stations (includes/stations.php).
 *
 *   php tests/stations.php
 *
 * WHAT CAN GO WRONG UNSEEN: the DWD's files (a column read by position
 * instead of its name, -999 counted as rain, a station list whose names
 * hold spaces), the windows (a day off and the station and the guess
 * speak of different fortnights), the gaps (too little rain is a lie, no
 * value is not), and the colours (a dot one step off the ground around
 * it reads as a disagreement that is none). The last block fetches one
 * real station; without network it is skipped, not failed.
 */

declare(strict_types=1);

if (PHP_SAPI !== 'cli') {
    http_response_code(404);
    exit;
}

require_once __DIR__ . '/../includes/bootstrap.php';
require_once __DIR__ . '/../includes/stations.php';
require_once __DIR__ . '/../includes/map_layers.php';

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

echo "The windows of the growth chance:\n";
$window = rain_window(new DateTimeImmutable('2026-12-07'));
$soil = ['2026-12-05' => [72.0, 2.0], '2026-12-06' => [105.0, 1.0], '2026-12-04' => [70.0, 3.0],
         '2026-12-03' => [70.0, 3.0], '2026-12-02' => [70.0, 3.0], '2026-12-01' => [70.0, 4.0]];
$s = stations_summary($days, $soil, '2026-12-07', $window);
check($s['rain'] === 26.0, 'the fortnight 16.–29.11.: thirteen days of 2 mm, one gap allowed (' . json_encode($s['rain']) . ')');
check($s['nights'] === 6, 'frost nights: the six days of December before the 7th (' . json_encode($s['nights']) . ')');
check($s['rain30'] === 58.0, 'thirty days back from the 6th, with one gap (' . json_encode($s['rain30']) . ')');
check($s['moisture'] === 105 && $s['soil'] === 2.7, 'the ground: the last day\'s moisture, the week\'s mean warmth (' . json_encode([$s['moisture'], $s['soil']]) . ')');
check($s['last'] === '2026-12-06', 'measured up to the 6th');
$gappy = $days;
foreach (['2026-11-21', '2026-11-22'] as $d) {
    $gappy[$d][0] = null;
}
check(stations_summary($gappy, [], '2026-12-07', $window)['rain'] === null, 'three gaps in the fortnight: no value rather than too little rain');
$none = stations_summary($days, [], '2026-12-07', $window);
check($none['moisture'] === null && $none['soil'] === null, 'a station without a soil file has no ground values');

echo "Words and colours:\n";
check(array_map('stations_ground_step', [10, 30, 59, 60, 90, 110, null]) === [0, 1, 1, 2, 3, 3, null], 'the ground\'s four words at 30, 60 and 90 % nFK');
check(stations_rain_colour(null) === null && stations_rain_colour(2.0) === RAIN_COLOURS[0]
    && stations_rain_colour((float) RAIN_STEPS[0]) === RAIN_COLOURS[1] && stations_rain_colour(500.0) === RAIN_COLOURS[6],
    'a sum takes the rain picture\'s colour for its step');
$js = (string) file_get_contents(__DIR__ . '/../assets/js/stations.js');
check(str_contains($js, 'percent < ' . STATIONS_GROUND[0]) && str_contains($js, 'percent < ' . STATIONS_GROUND[2]),
    'stations.js says the ground in words at the same limits');

echo "The registry:\n";
$entry = array_values(array_filter(map_layers_for_js(), static fn($l) => $l['id'] === 'stations'))[0] ?? null;
check($entry !== null && $entry['type'] === 'stations' && $entry['url'] === 'pages/stations.php', 'the layer asks pages/stations.php');
check($entry !== null && count($entry['legend']) === count(RAIN_COLOURS), 'its legend is the rain picture\'s');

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
