<?php
/**
 * Tests the growth picture (includes/growth.php).
 *
 *   php tests/growth.php
 *
 * WHAT CAN GO WRONG UNSEEN: the factors (a limit turned round paints a
 * frozen week green), the maintainer's three rules (four frost nights,
 * a month of drought, a fortnight's way back — one day off and the map
 * greens a week early), the days (Open-Meteo's answer runs into today's
 * forecast, which must not count), the blend at the coast (a missing corner must
 * hand its weight on, not count as dry), the kept rain sum (one byte off
 * and every pixel reads its neighbour's rain), and the registry's legend.
 * The last block asks Open-Meteo for one place; without network it is
 * skipped, not failed.
 */

declare(strict_types=1);

if (PHP_SAPI !== 'cli') {
    http_response_code(404);
    exit;
}

require_once __DIR__ . '/../includes/bootstrap.php';
require_once __DIR__ . '/../includes/growth.php';
require_once __DIR__ . '/../includes/map_layers.php';

$failed = 0;
$skipped = 0;
function check(bool $b, string $what): void
{
    global $failed;
    if ($b) { echo "  ok    $what\n"; } else { $failed++; echo "  FAILED: $what\n"; }
}
$near = static fn(float $a, float $b): bool => abs($a - $b) < 1e-6;

echo "The factors, against hand-computed numbers:\n";
// [moisture, soil °C, frost nights, rain7, ET₀7, wind, rain30, since frost, since drought]
$best = growth_factors([0.33, 12.0, 0.0, 20.0, 5.0, 10.0, 60.0, 44.0, 44.0]);
check($best === ['moisture' => 1.0, 'drying' => 1.0, 'warmth' => 1.0, 'frost' => 1.0, 'recovery' => 1.0],
    'a wet, mild, frost-free week long after any frost or drought: every factor full');
$f = growth_factors([0.21, 7.0, 2.0, 2.0, 17.0, 20.0, 30.0, 44.0, 44.0]);
check($near($f['moisture'], 0.5), 'moisture 0.21 is halfway between 0.12 and 0.30');
check($near($f['warmth'], 0.5), 'the ground at 7 °C is halfway between 3 and 11 °C');
check($near($f['frost'], 0.6), 'two frost nights take two fifths');
check($near($f['drying'], 0.4 + 0.6 * 0.5), '15 mm short of the evaporation: halfway');
check(growth_factors([0.3, 5, 4.0, 0, 0, 0, 0, 44, 44])['frost'] === 0.0, 'the fourth frost night: nothing (the rule)');
$hot = growth_factors([0.30, 20.5, 0.0, 0.0, 40.0, 30.0, 0.0, 44.0, 44.0]);
check($near($hot['warmth'], 0.5), 'the ground at 20.5 °C is halfway down from 17 to 24 °C');
check($near($hot['drying'], 0.4), 'a hot, windy week 40 mm short: 0.4, never nothing');
foreach ([0 => 0.0, 7 => 0.0, 8 => 1 / 7, 14 => 1.0, 30 => 1.0] as $since => $want) {
    check($near(growth_factors([0.3, 12, 0, 0, 0, 0, 50, $since, 44])['recovery'], $want),
        "the way back, $since days after: $want");
}
check($near(growth_factors([0.3, 12, 0, 0, 0, 0, 50, 44, 10])['recovery'], 3 / 7), 'after a drought just the same');
check(growth_factors([0.3, 12, 0, 0, 0, 0, 50, 20, 3])['recovery'] === 0.0, 'the later of the two counts');
check($near(growth_rain_factor(22.5), 0.5) && growth_rain_factor(3) === 0.0 && growth_rain_factor(80) === 1.0,
    'the fortnight\'s rain: 5 mm nothing, 40 mm all, 22.5 halfway');
check($near(growth_chance(1.0, 0.0, 1.0), 0.4) && $near(growth_chance(0.0, 1.0, 1.0), 0.6),
    'the water: the fortnight\'s rain weighs 0.4, the ground\'s moisture 0.6');
check(growth_step(growth_chance(1.0, 1.0, 1.0)) === 4, 'everything at its best: „sehr gut"');
check(growth_step(growth_chance(1.0, 1.0, 0.05)) === 0, 'the wettest fortnight in a frozen week: „sehr gering"');
check(growth_step(0.15) === 1 && growth_step(0.149) === 0, 'a step begins at its limit');

echo "The summary out of the store — the maintainer's three rules:\n";
// A store of 44 mild, wet days before the 6th of December: [night °C, rain, ET₀, wind, moisture, soil °C]
$store = static function (?callable $change = null): array {
    $days = [];
    for ($back = 44; $back >= 1; $back--) {
        $date = (new DateTimeImmutable('2026-12-06'))->modify("-$back days")->format('Y-m-d');
        $days[$date] = $change ? $change($back, [5.0, 3.0, 0.5, 12.0, 0.31, 9.0]) : [5.0, 3.0, 0.5, 12.0, 0.31, 9.0];
    }
    return $days;
};
$s = growth_summary($store(), '2026-12-06');
check($s === [0.31, 9.0, 0.0, 21.0, 3.5, 12.0, 90.0, 44.0, 44.0], 'six weeks of mild rain: no nothing-day anywhere (' . json_encode($s) . ')');
check(growth_summary(array_slice($store(), 0, 43, true), '2026-12-06') === null, 'yesterday not in the store: no summary');

// Frost nights from the 20th to the 23rd of November (13 … 16 days back), then mild.
$frost = static fn(array $from) => static fn(int $back, array $d) => in_array($back, $from, true) ? [-2.0] + $d : $d;
$s = growth_summary($store($frost([13, 14, 15, 16])), '2026-12-06');
check($s[7] === 12.0, 'four frost nights, the last 13 days back: the way back began 12 days ago (' . $s[7] . ')');
$s = growth_summary($store($frost([4, 6, 8])), '2026-12-06');
check($s[7] === 44.0 && $s[2] === 2.0, 'three frost nights in a week are no nothing-day; the week before yesterday holds two');
$s = growth_summary($store($frost([1, 2, 3, 5])), '2026-12-06');
check($s[7] === 0.0 && $s[2] === 4.0, 'the fourth frost night yesterday: nothing, from today');
check(growth_factors($s)['recovery'] === 0.0, 'and the way back has not begun');

// Under 10 mm in thirty days: from 44 to 15 days back nearly dry, then rain.
$dry = static fn(int $back, array $d) => $back >= 15 ? [$d[0], 0.3, 2.0, $d[3], 0.12, 14.0] : $d;
$s = growth_summary($store($dry), '2026-12-06');
check($s[8] === 14.0, 'a month of drought ending 15 days back: its last day, 14 days ago, counts (' . $s[8] . ')');
$wet = static fn(int $back, array $d) => $back >= 20 ? [$d[0], 0.3, 2.0, $d[3], 0.12, 14.0] : $d;
check(growth_summary($store($wet), '2026-12-06')[8] === 44.0, 'twenty-five dry days are no month of drought');
$short = array_slice($store(static fn(int $back, array $d) => [$d[0], 0.0] + $d), 30, null, true);
check(growth_summary($short, '2026-12-06')[8] === 44.0, 'a month the store does not hold proves no drought');

echo "The days out of Open-Meteo's answer:\n";
$hours = $days = [];
$start = new DateTimeImmutable('2026-12-03');
for ($d = 0; $d < 4; $d++) {
    $days[] = $start->modify("+$d days")->format('Y-m-d');
    for ($h = 0; $h < 24; $h++) {
        $hours[] = $start->modify("+$d days")->format('Y-m-d') . sprintf('T%02d:00', $h);
    }
}
$moist = array_map(static fn($i) => $i % 24 === 23 ? 0.25 : 0.1, range(0, 95));
$answer = [
    'hourly' => ['time' => $hours, 'soil_temperature_6cm' => array_map(static fn($i) => intdiv($i, 24) + 0.0, range(0, 95)),
                 'soil_moisture_3_to_9cm' => $moist, 'soil_moisture_9_to_27cm' => $moist],
    'daily' => ['time' => $days, 'temperature_2m_min' => [-1, 0.5, null, 9],
                'precipitation_sum' => [1, 2, 3, 50], 'et0_fao_evapotranspiration' => [0.5, 0.4, 0.3, 9],
                'wind_speed_10m_max' => [10, 20, 30, 99]],
];
$got = growth_days($answer, '2026-12-06');
check(array_keys($got) === ['2026-12-03', '2026-12-04'], 'the whole days before today; a day with a gap is left out');
check($got['2026-12-04'] === [0.5, 2.0, 0.4, 20.0, 0.25, 1.0], 'a day: night, rain, ET₀, wind, moisture at 23:00, soil mean');
$sea = $answer;
$sea['hourly']['soil_moisture_3_to_9cm'] = array_fill(0, 96, null);
check(growth_days($sea, '2026-12-06') === false, 'no ground at all (the sea): false, never asked again');

echo "What a place still needs, and what that costs:\n";
check(growth_need(null, '2026-12-06') === GROWTH_FILL_DAYS, 'an empty place: the whole span');
check(growth_need($store(), '2026-12-06') === null, 'a full store: nothing');
check(growth_need(array_slice($store(), 0, 43, true), '2026-12-06') === GROWTH_REFRESH_DAYS, 'only yesterday missing: seven days');
check(growth_need(array_slice($store(), 30, null, true), '2026-12-06') === GROWTH_FILL_DAYS, 'two weeks only: the whole span');
check(growth_need(false, '2026-12-06') === null, 'the sea: nothing');
check(growth_cost(100, 7) === 100.0 && $near(growth_cost(100, 45), 100 * 46 / 14), 'a call a place, a long period in fortnights');

echo "The blend between the grid places:\n";
[$lon, $lat] = growth_place(10, 10);
check($near($lon, 4.5) && $near($lat, 49.5), 'place 10,10 lies at 4.5° E, 49.5° N');
$values = ['10,10' => 0.0, '11,10' => 1.0, '10,11' => 0.0, '11,11' => 1.0];
check($near(growth_blend($values, 4.5 + 0.0625, 49.6), 0.25), 'a quarter of the way east: a quarter');
$coast = ['10,10' => 0.8, '11,10' => null, '10,11' => 0.8];
check($near(growth_blend($coast, 4.6, 49.6), 0.8), 'a missing corner hands its weight on — the coast does not fade');
check(growth_blend(['10,10' => null], 4.55, 49.55) === null, 'no corner with a value: nothing');
$pair = growth_blend(['10,10' => [0.0, 10.0], '11,10' => [1.0, 20.0], '10,11' => [0.0, 10.0], '11,11' => [1.0, 20.0]], 4.625, 49.6);
check(is_array($pair) && $near($pair[0], 0.5) && $near($pair[1], 15.0), 'records blend value by value');

echo "The grid asked for:\n";
$places = growth_places();
check(count($places) > 1200 && count($places) < 1800, count($places) . ' places, at 400 a run some five runs');
check(isset($places['32,16']) && count($places) < GROWTH_COLUMNS * GROWTH_ROWS, 'Germany is in, the box\'s corners off the radar\'s grid are not');

echo "The kept rain sum:\n";
$sum = new SplFixedArray(RADOLAN_SIZE * RADOLAN_SIZE);
for ($c = 0; $c < $sum->getSize(); $c++) {
    $sum[$c] = 0;
}
$sum[0] = 123;
$sum[901] = -1;
$sum[810000 - 1] = 70000;
$packed = rain_sum_pack($sum);
check(strlen($packed) === 1620000, 'two bytes a cell');
check(rain_sum_at($packed, 0) === 12.3, 'tenths become millimetres (12.3)');
check(rain_sum_at($packed, 901) === null, 'no value stays no value');
check(rain_sum_at($packed, 809999) === 6553.4, 'a sum beyond the word is held below the „no value" mark');
$cell = rain_cell(10.0, 51.0);
[$gx, $gy] = rain_grid_point(10.0, 51.0);
check($cell === (int) floor($gy) * RADOLAN_SIZE + (int) floor($gx), 'rain_cell is the pixel loop\'s own cell');
check(rain_cell(-20.0, 51.0) === null, 'off the grid: none');

echo "The picture:\n";
$png = growth_png("\0" . "\0\1\2\3\4\5", 6, 1);
$size = @getimagesizefromstring($png);
check(is_array($size) && $size[0] === 6 && $size[1] === 1 && $size['mime'] === 'image/png', 'the PNG is a PNG of 6 × 1');

echo "The registry speaks the same box and steps:\n";
$entry = array_values(array_filter(map_layers_for_js(), static fn($l) => $l['id'] === 'growth'))[0] ?? null;
check($entry !== null && $entry['box'] === [RAIN_BOX['west'], RAIN_BOX['south'], RAIN_BOX['east'], RAIN_BOX['north']], 'the rain picture\'s box');
check($entry !== null && count($entry['legend']) === count(GROWTH_COLOURS) && $entry['legend'][4]['color'] === GROWTH_COLOURS[4],
    'a legend line per colour, built from GROWTH_COLOURS');
check(count(GROWTH_NAMES) === count(GROWTH_COLOURS) && count(GROWTH_STEPS) === count(GROWTH_COLOURS) - 1, 'names, colours and limits fit');
$js = (string) file_get_contents(__DIR__ . '/../assets/js/growth.js');
check(str_contains($js, "['" . implode("', '", GROWTH_NAMES) . "']"), 'growth.js names the steps as GROWTH_NAMES does');

echo "Open-Meteo for one place:\n";
$answer = growth_fetch([[10.0, 51.0]], 7);
if ($answer === null || isset($answer['retry'])) {
    $skipped++;
    echo "  ----  skipped (no network, the service did not answer, or its allowance is spent)\n";
} else {
    $land = growth_days($answer['answers'][0], (new DateTimeImmutable('today', new DateTimeZone('Europe/Berlin')))->format('Y-m-d'));
    $last = is_array($land) ? end($land) : null;
    check(is_array($land) && count($land) === 7 && $last[4] > 0.02 && $last[4] < 0.6 && $last[5] > -15 && $last[5] < 40,
        'a place in Hesse: seven whole days with plausible numbers (' . json_encode($last) . ')');
    check($answer['remaining'] !== null, 'the answer tells the minute\'s allowance (X-RateLimit-Remaining)');
}

echo $failed ? "\n$failed check(s) failed.\n" : "\nAll good." . ($skipped ? " ($skipped skipped)" : '') . "\n";
exit($failed ? 1 : 0);
