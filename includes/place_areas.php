<?php
/**
 * THE COORDINATORS' NAMES FOR AN AREA (16.12.2026). A coordinator of the
 * DGfM mapping returned the December delivery for Rheinland-Pfalz with
 * the Ortslage named anew — and the town where the find lies in another
 * than the municipality's part („Budenheim", „Mainz-Mombach"). The call:
 * „Ein Gebiet, das die Funddaten jetzt umschließt, das nennen wir ab
 * sofort so, wie [die Koordinatorin] es ausgewiesen hat." So a find of that state
 * inside — or near — such an area is delivered with those two words, in place of
 * the municipality and of the district with the nearest field name of
 * OpenStreetMap (mykis.php, mykis_town / mykis_place_name) — at every
 * step a finder may choose, as the Ortslage.
 *
 * WHAT STANDS HERE IS AN AREA, NOT A FIND: per name the box round the
 * finds that were named so, and nothing about them — no species, no date, no
 * finder, no count. Measured on the returned sheet: every one of its 382
 * finds with coordinates comes out of these boxes with exactly the name
 * the sheet gave it.
 *
 * THE NEAREST BOX WITHIN PLACE_AREA_REACH_M WINS; inside two (an area in
 * an area — „westlich Kellertsberg" within „Kellertsberg"), the smaller.
 * The reach carries a name to finds made a few hundred metres off, the way
 * a field name reaches (place_names.php); beyond it the old rule applies.
 * It reaches far enough for the five finds on the Rhine bank across from
 * the Rettbergsaue, which go to „Mittelgewann, nördlicher Teil" — the
 * Rettbergsaue is Wiesbaden's (PLACE_NAME_STATES).
 *
 * A NEW ANSWER OF A COORDINATOR becomes new lines here, under the state's
 * code (MYKIS_STATES): [town, Ortslage, [south, west, north, east]], the
 * box to four decimals.
 */

declare(strict_types=1);

/** How far beyond its box an area's name reaches, in metres. */
const PLACE_AREA_REACH_M = 400;

const PLACE_AREAS = [
    'RLP' => [
        ['Bettenfeld', 'Hinkelsmaar', [50.0876, 6.7764, 50.0879, 6.7783]],
        ['Bettenfeld', 'Mosenberg', [50.0813, 6.7771, 50.0862, 6.7801]],
        ['Braunweiler', 'nähe Sportplatz', [49.8688, 7.7325, 49.8734, 7.7369]],
        ['Budenheim', 'Am Gemeindewald', [50.0215, 8.1982, 50.0218, 8.1995]],
        ['Budenheim', 'Eichenwäldchen am südl. Ortsrand', [50.0181, 8.1718, 50.0184, 8.1728]],
        ['Budenheim', 'Pechborn', [50.0189, 8.1943, 50.0205, 8.1954]],
        ['Budenheim', 'Siebenschläferland', [50.0258, 8.1532, 50.0265, 8.1553]],
        ['Daun', 'Standortübungsplatz der Bundeswehr', [50.2158, 6.8191, 50.2159, 6.8192]],
        ['Dichtelbach', 'östlich', [50.0095, 7.7151, 50.0096, 7.7152]],
        ['Grafschaft', 'zwischen Holzweiler und Vettelhofen', [50.5670, 7.0586, 50.5671, 7.0587]],
        ['Hergenfeld', 'Windesheimer Wald', [49.9101, 7.7616, 49.9102, 7.7617]],
        ['Hohenfels-Essingen', 'Mühlenberg', [50.2523, 6.7371, 50.2550, 6.7400]],
        ['Homberg', 'Kellertsberg', [49.6541, 7.4992, 49.6569, 7.5074]],
        ['Homberg', 'westlich Kellertsberg', [49.6541, 7.4986, 49.6547, 7.4992]],
        ['Jugenheim in Rheinhessen', 'Wald beim Wochenendgebiet "Im Weidling"', [49.8906, 8.0702, 49.8907, 8.0703]],
        ['Kyllburg', 'südlich', [50.0361, 6.5873, 50.0362, 6.5875]],
        ['Mainz-Gonsenheim', 'Bornwald', [50.0088, 8.2022, 50.0089, 8.2023]],
        ['Mainz-Gonsenheim', 'Dreigemarkborn', [50.0163, 8.1956, 50.0187, 8.1986]],
        ['Mainz-Gonsenheim', 'Hinter dem Bornwald', [50.0100, 8.2005, 50.0101, 8.2006]],
        ['Mainz-Mombach', 'Der Fahrengrund', [50.0158, 8.1988, 50.0189, 8.2011]],
        ['Mainz-Mombach', 'Hinter dem Fatzer', [50.0206, 8.2041, 50.0214, 8.2048]],
        ['Mainz-Mombach', 'Hinterm Reckarsch', [50.0147, 8.2020, 50.0155, 8.2027]],
        ['Mainz-Mombach', 'Mittelgewann, nördlicher Teil', [50.0300, 8.2174, 50.0301, 8.2175]],
        ['Malberg', 'südöstlich Mohrweiler', [50.0528, 6.5849, 50.0561, 6.5895]],
        ['Perscheid', 'NSG Struth (Mitte)', [50.0583, 7.6617, 50.0597, 7.6648]],
        ['Perscheid', 'NSG Struth, nähe Wanderparkplatz', [50.0555, 7.6662, 50.0611, 7.6752]],
        ['Windesheim', 'Windesheimer Wald', [49.9077, 7.7641, 49.9078, 7.7642]],
        ['Üdersdorf', 'Kippscheid', [50.1438, 6.7852, 50.1464, 6.7908]],
        ['Üdersdorf', 'Nähe Stausee', [50.1436, 6.7913, 50.1460, 6.7973]],
    ],
];

/** Metres from a point to a box [south, west, north, east] — 0 inside it. */
function place_area_distance(float $lat, float $lon, array $box): float
{
    [$s, $w, $n, $e] = $box;
    $dy = max($s - $lat, 0.0, $lat - $n) * 111320;
    $dx = max($w - $lon, 0.0, $lon - $e) * 111320 * cos(deg2rad($lat));
    return sqrt($dx * $dx + $dy * $dy);
}

/**
 * The coordinator's town and Ortslage for a find of $region at the
 * coordinate, or null where no area of that state reaches it.
 *
 * @return array{town: string, place: string}|null
 */
function place_area_at(string $region, float $lat, float $lon): ?array
{
    $best = null;
    foreach (PLACE_AREAS[strtoupper(trim($region))] ?? [] as [$town, $place, $box]) {
        $d = place_area_distance($lat, $lon, $box);
        if ($d > PLACE_AREA_REACH_M) {
            continue;
        }
        $key = [round($d, 1), ($box[2] - $box[0]) * ($box[3] - $box[1])];
        if ($best === null || $key < $best[0]) {
            $best = [$key, ['town' => $town, 'place' => $place]];
        }
    }
    return $best[1] ?? null;
}
