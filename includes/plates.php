<?php
/**
 * Plates — A4 compositions of a find's pictures (migration 0155).
 *
 * THE GOAL OF THE PHOTO VIEWER (06.10.2026, two plates of the
 * late Matthias Reul in hand): pictures cut to rectangles, edge to edge
 * with a fine line between them, every one with its own scale bar, a few
 * texts and a field with the find's details — one A4 page, sometimes two.
 * The editor is assets/js/plates.js; this file keeps what is stored and
 * who may touch it.
 *
 * THE LAYOUT IS A TREE PER PAGE, not free boxes. A split runs across its
 * whole parent, row or column, and its children share that parent without
 * a gap or an overlap — the shape of every plate Reul made, and what lets
 * two pictures side by side stay the same height whatever one drags
 * (on the draft: „ein gleich hohes Rechteck … oder zwei
 * Rechtecke, die zusammen die gleiche Höhe ergeben"). Free placement was
 * the discarded alternative: gaps and overlaps would have to be avoided by
 * hand, and the fine lines would never line up.
 *
 *   {v: 1, gutter: mm, gutterColor: '#ffffff'|'#000000',
 *    corner: mm, cornerEdge: 'open'|'margin'|'square' — the plate's round corners and what
 *            they do at the paper's edge (plateparts.js, cellCorners); BOTH ABSENT where it is square,
 *    pages: [{root: node}]}
 *   node  split {t: 'split', dir: 'row'|'col', kids: [node…], sizes: [share…]}
 *         cell  {t: 'cell', pic: 'photo:63'|'cloud:12'|null, z, cx, cy,
 *                bar: corner|'off', med: corner|'off', label: corner|'off', labelMarks: [mark…], info: details|null, block: block|null,
 *                items: [item…], notes: [layer…], measures: [layer…]}
 *   med       on a picture or row cell: the corner of the medium the picture lay in
 *             (its short labels, plateparts.js mediaGeometry) — 'off' unless
 *             asked for (06.11.2026)
 *   barOver   true where a row's bar lies over its pictures instead of a
 *             strip of its own (plateparts.js rowBarOver, 08.11.2026)
 *   medFull   true where the medium stands written out (media.js mediaLabel)
 *   labelShort  true where the label stands short — HDS, Cheilo —
 *             where its name has a short form (plateparts.js, labelWord,
 *             22.11.2026)
 *   labelDoubt  true where a question mark stands behind the label — a
 *             picture shown although it is doubtful (plateparts.js,
 *             pictureLabel, 04.12.2026)
 *   credit    on a picture or row cell: the corner naming the photographer of
 *             a photo that is not the plate maker's own (plateparts.js,
 *             creditOf); creditLine puts a row's into a line of its own.
 *             BOTH ABSENT where they are off, unlike all the others — a new
 *             field in every cell would have made every page kept in the
 *             cloud count as old (plates.js, pageHash)
 *   medLine, labelLine  on a row cell: true where the medium or the label
 *             stands in a strip of its own instead of over the pictures
 *             (plateparts.js rowStrips, 22.11.2026)
 *   ink       {bar, med, label, credit} → 'black' | 'white', each piece of writing
 *             on its own; absent means read off the picture. soft {bar,
 *             med, label} → true blurs the picture beneath it, fading out,
 *             false keeps it sharp; absent, medium and label are soft and
 *             the bar sharp (plate_writing, 09. and 20.11.2026)
 *   label     on a picture cell: the corner of the picture's name, labelMarks
 *             the marks of its measures shown with it
 *             (plateparts.js pictureLabel, 08.11.2026); on a row
 *             cell the layer's name, and behind it its marks or its part
 *             (rowLabel, 09.11.2026) — a row's medium: its pictures'
 *   notes     on a picture cell: the measuring layers whose texts, arrows
 *             and counting boxes it shows (plateannot.js)
 *   notePt    on a picture cell: the size of that writing and of its
 *             measures' numbers, in points (01.01.2027). ABSENT until it is
 *             set; then the layout's notePt holds, the one size for all
 *             pictures an older plate was given — nothing writes that any more
 *   measures  on a picture cell: the layers whose lines, bent lengths and
 *             length × breadth it draws with their numbers (30.10.2026),
 *             cleaned like notes — the same picture twice shows two layers
 *   item  {kind: 'text', s, x, y, pt, ground, groundOpacity}
 *         {kind: 'info', x, y, …details}
 *         {kind: 'values', layer, lines: ['range'|'qn'|'mean'|'spread'…], name, x, y, pt, ground, groundOpacity, straight, without}
 *           without: what it leaves out (PLATE_WITHOUT); absent where nothing
 *         {kind: 'keying', key_id, show: 'both'|'path'|'remark', label: 'both'|'book'|'key', x, y, pt, ground, groundOpacity}
 *           — a keying way of the find (point_keyings.php), named by the key it ends in
 *         each of them also frame: true where it wears a frame in the page's lines (plate_item_box)
 *   details {fields: [key…], labels, flow: 'lines'|'one', pt, ground, groundOpacity}
 *           groundOpacity: how much the ground covers a picture, 10–100 %, 100 unset
 *           on a 'grey' ground also shade, 5–95 % of black; on white, grey and black shadeInk
 *           'black'|'white' where the writing's colour was chosen (plate_shade)
 *           as a tile also x, y — where its words stand, null at the padding
 *   stacked   true where the items stack as they stand in the list, the
 *             last on top (the „Nach vorne" of plates.js); absent, soft
 *             grounds lie under insets and insets under words
 *   inset {kind: 'inset', x, y, w, h, frame, cell} — an item: a smaller window on a
 *         filled cell, its own cell inside (a picture or a block, no words);
 *         frame false where it goes without the frame in the page's lines
 *   block {kind: 'plot'|'row', layer, sort: 'L'|'B'|'Q'}
 *         a plot also: straight, ground 'white'|'black'|'grey'|'soft', groundOpacity, spread (the line under it); a row: air (% or null), gap (mm), gapColor, pad (mm),
 *         crop (a cutout name: its picture cutouts instead of measures, or null)
 *         count (true: its counting frames and sectors instead of measures)
 *   part      on a block: one part measure's curve or row („Keimporus"),
 *             null for the structure's; a values text ticks parts as
 *             'part:<name>' among its lines
 *   mark      on a values text and every block: null = all of the layer,
 *             '' = the unmarked ones, else one mark („Chrysozystide")
 *   straight  true|false — a layer's bent lengths read end to end or along
 *             the bend (measurestats.js, frameValues); null = as the
 *             photo window reads them for the viewer's account
 *
 * THE MEASURES' BLOCKS (step 3) NAME A LAYER, not numbers: „Werte",
 * „Verteilung" and „in Reihe" are reckoned from the find's measures every
 * time the plate is drawn (measurestats.js), so a spore measured tomorrow
 * stands in the row and the range tomorrow.
 *
 * A CELL NAMES ITS PICTURE, it does not copy it: the plate draws it from
 * where it lies, the scale bar from the picture's own calibration — a
 * recalibrated picture corrects every plate it stands in. z, cx and cy are
 * the cutout (zoom over cover-fit, the centre in fractions of the picture),
 * so a cutout survives the picture coming as preview or original. A key
 * the find no longer holds is dropped to an empty cell on saving instead
 * of refusing the plate: a picture deleted on another device while the
 * editor stood open must not cost the whole plate.
 *
 * WHO: EACH WHO WORKS ON THE FIND HAS ONE PLATE OF HIS OWN
 * (06.10.2026, after a shared plate had been built for an hour: „sollen wir
 * für jeden Mitbesitzer … eine eigene Tafel erstellen? Wenn irgendjemand
 * mal mit einem bestimmten Stil angefangen hat … nach seinen
 * Schriftgrößen, Farben, Formen, Vorstellungen an Ordnungen" — a plate is
 * a hand, and on a shared one everybody rewrites the other's). The holder
 * and every co-owner make at most one plate per find — its pages carry
 * what a second would —, with all the pictures of the circle in it
 * („dafür gibt es ja den gemeinsamen Besitzer"); only its maker
 * changes or deletes it. Whoever may see the find sees all its plates
 * (point_view_scope — the gate the pictures themselves pass). A save names
 * the version it began from: the same plate open on two devices does not
 * overwrite itself unseen.
 */

declare(strict_types=1);

require_once __DIR__ . '/point_owners.php';
// plate_writing lives with the hand it also cleans (photos.php).
require_once __DIR__ . '/photos.php';

const PLATE_PAGES_MAX = 6;
const PLATE_CELLS_MAX = 40;    // per page
const PLATE_DEPTH_MAX = 10;
const PLATE_ITEMS_MAX = 12;    // details, values and insets per cell
const PLATE_BYTES_MAX = 400000;
const PLATE_CORNERS   = ['br', 'bl', 'tr', 'tl', 'off'];
/* 'soft' (28.11.2026): no colour, the picture beneath blurred as under a
   picture's bar, medium and label (plateparts.js, softOnCanvas). */
const PLATE_GROUNDS   = ['none', 'white', 'black', 'grey', 'soft'];
const PLATE_BLOCKS    = ['plot', 'row'];
const PLATE_LINES     = ['range', 'qn', 'mean', 'spread'];
// What a values text may leave out: Q from every line, a cap's counts, their ratio (01.01.2027; plateparts.js, valuesRows).
// photos.php, plate_hand_clean, keeps the same list for the next text of the layer.
// Q, a cap's counts, and of Hebeloma's cystidia each span, average and ratio (measurestats.js, CYSTID_SHOWS).
const PLATE_WITHOUT   = ['q', 'count', 'lamellulae', 'ratio', 'range:L', 'range:parts', 'mean:L', 'mean:parts', 'A/M', 'A/B', 'B/M'];
const PLATE_SORTS     = ['L', 'B', 'Q'];
/* THE DETAILS A FIELD MAY SHOW, by key — the JavaScript twin is
   PLATE_DETAILS in assets/js/plates.js, which carries the labels and
   reads the values; a key added there is added here, or the server drops
   it on saving. */
const PLATE_DETAILS = [
    'species', 'number', 'date', 'place', 'place_full', 'place_name', 'mtb', 'gps', 'elevation', 'finder',
    'determiner', 'certainty', 'amount', 'substrate', 'vegetation', 'odour', 'taste', 'spore_print',
    'voucher', 'remark', 'note',
];
/* A LEERZEILE among them (plateparts.js, DETAIL_GAP, 09.11.2026): the one
   key that may stand more than once — each is half a line of air. */
const PLATE_DETAIL_GAP = 'gap';
const PLATE_DETAIL_GAPS_MAX = 10;

/** The details' keys in their order: known ones once each, Leerzeilen as often as set (up to a bound). */
function plate_detail_fields(mixed $fields): array
{
    $out = [];
    $gaps = 0;
    foreach (is_array($fields) ? $fields : [] as $f) {
        if ($f === PLATE_DETAIL_GAP) {
            if (++$gaps <= PLATE_DETAIL_GAPS_MAX) {
                $out[] = $f;
            }
        } elseif (is_string($f) && in_array($f, PLATE_DETAILS, true) && !in_array($f, $out, true)) {
            $out[] = $f;
        }
    }
    return $out;
}

function plates_ready(PDO $pdo): bool
{
    return table_exists($pdo, 'map_plates');
}

/** The pictures of a find, as the keys a cell names them by. @return array<string, true> */
function plate_pictures(PDO $pdo, int $pointId): array
{
    $keys = [];
    $stmt = $pdo->prepare('SELECT id FROM map_photos WHERE point_id = ?');
    $stmt->execute([$pointId]);
    foreach ($stmt->fetchAll(PDO::FETCH_COLUMN) as $id) {
        $keys['photo:' . (int) $id] = true;
    }
    if (table_exists($pdo, 'map_cloud_files')) {
        $stmt = $pdo->prepare('SELECT id FROM map_cloud_files WHERE point_id = ?');
        $stmt->execute([$pointId]);
        foreach ($stmt->fetchAll(PDO::FETCH_COLUMN) as $id) {
            $keys['cloud:' . (int) $id] = true;
        }
    }
    return $keys;
}

/** A number into its range, rounded — whatever came in. */
function plate_number(mixed $v, float $min, float $max, float $default, int $digits = 4): float
{
    $v = is_numeric($v) ? (float) $v : $default;
    if (!is_finite($v)) {
        $v = $default;
    }
    return round(min($max, max($min, $v)), $digits);
}

/** How much of a words' ground covers the picture, in per cent (plates.js,
 *  opacityControl): 10 to 100 in steps of five, 100 where it was never set. */
function plate_ground_opacity(array $item): int
{
    return (int) (round(plate_number($item['groundOpacity'] ?? 100, 10, 100, 100, 0) / 5) * 5);
}

/** What a white, grey or black ground says besides (plateparts.js, paperOf;
 *  01.01.2027): how dark a grey one is, and the writing's colour where one was
 *  chosen. Nothing on no ground or a soft one, and last of a thing's fields — the editor writes it there, and the
 *  autosave compares the two as text. photos.php, plate_hand_clean, keeps the
 *  same for the next text. */
function plate_shade(array $item): array
{
    $ground = $item['ground'] ?? '';
    if (!in_array($ground, ['white', 'grey', 'black'], true)) {
        return [];
    }
    return ($ground === 'grey' ? ['shade' => (int) (round(plate_number($item['shade'] ?? 50, 5, 95, 50, 0) / 5) * 5)] : [])
        + (in_array($item['shadeInk'] ?? '', ['black', 'white'], true) ? ['shadeInk' => $item['shadeInk']] : []);
}

/** How strongly a soft ground blurs, in per cent of the plain one
 *  (plateparts.js, softStrength): 5 to 100 in whole per cent, 100 unset —
 *  until 05.12.2026 it was 10 to 300 in fives; a stronger one stored now
 *  reads 100. */
function plate_soft_blur(array $item): int
{
    return (int) round(plate_number($item['softBlur'] ?? 100, 5, 100, 100, 0));
}

/** The width a text lying on a picture was pulled to, as a share of its
 *  cell (plates.js, itemResize) — null where it follows its words. */
function plate_item_width(array $item): ?float
{
    $w = $item['w'] ?? null;
    return is_numeric($w) && is_finite((float) $w) ? round(min(1, max(.02, (float) $w)), 4) : null;
}

/** A text's place in its pulled width: left unless it asks otherwise. */
function plate_item_align(array $item): string
{
    return in_array($item['align'] ?? '', ['center', 'right'], true) ? $item['align'] : 'left';
}

/** The height a text was pulled to, as a share of its cell — null where it follows its words. */
function plate_item_height(array $item): ?float
{
    $h = $item['h'] ?? null;
    return is_numeric($h) && is_finite((float) $h) ? round(min(1, max(.02, (float) $h)), 4) : null;
}

/** A text's place in its pulled height: at the top unless it asks otherwise. */
function plate_item_valign(array $item): string
{
    return in_array($item['valign'] ?? '', ['middle', 'bottom'], true) ? $item['valign'] : 'top';
}

/** A text lying on a picture: its width and height, its place in them, its soft ground's strength (28.11.2026).
 *  Its frame (01.01.2027) only where it has one, as the editor keeps it — a false in every text
 *  would have changed every stored plate's page. */
function plate_item_box(array $item): array
{
    return ['w' => plate_item_width($item), 'h' => plate_item_height($item), 'align' => plate_item_align($item),
        'valign' => plate_item_valign($item), 'softBlur' => plate_soft_blur($item)]
        + (($item['frame'] ?? false) === true ? ['frame' => true] : []);
}

/** A details field's settings; with $placed its position on the picture too. */
function plate_details(mixed $d, bool $placed): array
{
    $d = is_array($d) ? $d : [];
    $out = [
        'fields' => plate_detail_fields($d['fields'] ?? null),
        // A word, a sign ('icons', plateparts.js DETAIL_ICONS, 09.11.2026) or nothing in front.
        'labels' => ($d['labels'] ?? true) === 'icons' ? 'icons' : (bool) ($d['labels'] ?? true),
        'flow'   => ($d['flow'] ?? '') === 'one' ? 'one' : 'lines',
        'pt'     => (int) plate_number($d['pt'] ?? 9, 4, 72, 9, 0),
        'ground' => in_array($d['ground'] ?? '', PLATE_GROUNDS, true) ? $d['ground'] : 'none',
        'groundOpacity' => plate_ground_opacity($d),
    ];
    if ($placed) {
        $out = ['kind' => 'info', 'x' => plate_number($d['x'] ?? 0, 0, 1, 0), 'y' => plate_number($d['y'] ?? 0, 0, 1, 0)] + $out + plate_item_box($d);
    } else {
        // A tile's words: where they were moved to, or null — at the tile's padding.
        $out['x'] = is_numeric($d['x'] ?? null) ? plate_number($d['x'], 0, 1, 0) : null;
        $out['y'] = is_numeric($d['y'] ?? null) ? plate_number($d['y'], 0, 1, 0) : null;
        // In the middle of the tile, whatever its height (plateparts.js, tileMiddle). Absent on a plate of before — then absent it stays, and its page is not drawn anew.
        if (is_bool($d['mid'] ?? null)) {
            $out['mid'] = $d['mid'];
        }
    }
    return $out + plate_shade($d);
}

/** One node of a page's tree, cleaned; counts the cells into $cells. */
function plate_node(mixed $n, int $depth, array $pictures, int &$cells): array
{
    if (!is_array($n) || $depth > PLATE_DEPTH_MAX) {
        throw new InvalidArgumentException(t('Die Tafel ist beschädigt und lässt sich so nicht speichern.'));
    }
    if (($n['t'] ?? '') === 'split') {
        $kids  = is_array($n['kids'] ?? null) ? array_values($n['kids']) : [];
        $sizes = is_array($n['sizes'] ?? null) ? array_values($n['sizes']) : [];
        // Too many children is the cell count's to say, in its own words.
        if (count($kids) < 2) {
            throw new InvalidArgumentException(t('Die Tafel ist beschädigt und lässt sich so nicht speichern.'));
        }
        $out = [];
        $shares = [];
        foreach ($kids as $i => $kid) {
            $out[] = plate_node($kid, $depth + 1, $pictures, $cells);
            $shares[] = plate_number($sizes[$i] ?? 1, .01, 1000, 1);
        }
        // Shares, not sizes: whatever they summed to, they sum to one now.
        $sum = array_sum($shares);
        return [
            't'     => 'split',
            'dir'   => ($n['dir'] ?? '') === 'col' ? 'col' : 'row',
            'kids'  => $out,
            'sizes' => array_map(static fn(float $s): float => round($s / $sum, 5), $shares),
        ];
    }

    if (++$cells > PLATE_CELLS_MAX) {
        throw new InvalidArgumentException(t('Eine Seite hat höchstens %d Kacheln.', PLATE_CELLS_MAX));
    }
    $pic = is_string($n['pic'] ?? null) && isset($pictures[$n['pic']]) ? $n['pic'] : null;
    $items = [];
    foreach (is_array($n['items'] ?? null) ? array_values($n['items']) : [] as $item) {
        if (count($items) >= PLATE_ITEMS_MAX || !is_array($item)) {
            continue;
        }
        if (($item['kind'] ?? '') === 'info') {
            $items[] = plate_details($item, true);
            continue;
        }
        if (($item['kind'] ?? '') === 'inset') {
            $inset = plate_inset($item, $pictures);
            if ($inset !== null) {
                $items[] = $inset;
            }
            continue;
        }
        /* A KEYING WAY (plateparts.js, keyingRows; 09.11.2026): the key its
           confirmed way ends in, what of it shows, under which name. The way
           and its remark are read from the find's keyings when drawn —
           stored here is only which one and how. */
        if (($item['kind'] ?? '') === 'keying') {
            $keyId = mb_substr(trim((string) ($item['key_id'] ?? '')), 0, 120);
            if ($keyId === '') {
                continue;
            }
            $items[] = [
                'kind'   => 'keying',
                'key_id' => $keyId,
                'show'   => in_array($item['show'] ?? '', ['both', 'path', 'remark'], true) ? $item['show'] : 'both',
                // The book and the key by default since 09.11.2026; one of them alone where chosen.
                'label'  => in_array($item['label'] ?? '', ['book', 'key'], true) ? $item['label'] : 'both',
                'x'      => plate_number($item['x'] ?? 0, 0, 1, 0),
                'y'      => plate_number($item['y'] ?? 0, 0, 1, 0),
                'pt'     => (int) plate_number($item['pt'] ?? 9, 4, 72, 9, 0),
                'ground' => in_array($item['ground'] ?? '', PLATE_GROUNDS, true) ? $item['ground'] : 'none',
                'groundOpacity' => plate_ground_opacity($item),
            ] + plate_item_box($item) + plate_shade($item);
            continue;
        }
        if (($item['kind'] ?? '') === 'values') {
            $layer = plate_layer($item['layer'] ?? null);
            if ($layer === null) {
                continue;
            }
            // Absent where nothing is left out, as the editor keeps it: the autosave compares the two as text.
            $without = array_values(array_intersect(PLATE_WITHOUT, is_array($item['without'] ?? null) ? $item['without'] : []));
            $items[] = [
                'kind'   => 'values',
                'layer'  => $layer,
                'lines'  => plate_value_lines($item['lines'] ?? null),
                'name'   => (bool) ($item['name'] ?? true),
                'x'      => plate_number($item['x'] ?? 0, 0, 1, 0),
                'y'      => plate_number($item['y'] ?? 0, 0, 1, 0),
                'pt'     => (int) plate_number($item['pt'] ?? 9, 4, 72, 9, 0),
                'ground' => in_array($item['ground'] ?? '', PLATE_GROUNDS, true) ? $item['ground'] : 'none',
                'groundOpacity' => plate_ground_opacity($item),
                'straight' => is_bool($item['straight'] ?? null) ? $item['straight'] : null,
                'mark'   => plate_mark($item['mark'] ?? null),
            ] + plate_item_box($item) + ($without === [] ? [] : ['without' => $without]) + plate_shade($item);
            continue;
        }
        /* NOTHING ELSE LIES ON A CELL — the free text went on 09.11.2026
           (the maintainer: a plate „trägt keine weiteren Informationen" than
           what the find and its pictures hold). One stored before, or sent
           by a page still open from before, is dropped here. */
    }
    // A picture, a details tile and a block exclude each other — in that order.
    $info = $pic === null && is_array($n['info'] ?? null) ? plate_details($n['info'], false) : null;
    $block = $pic === null && $info === null ? plate_block($n['block'] ?? null) : null;
    /* MEDIUM AND LABEL on a picture and on a ROW (09.11.2026:
       „bei einer Reihe … auch Medium anzeigen lassen und das Label") — a
       row's medium is its pictures', its label its layer's name
       (plateparts.js, rowMediaLabel, rowLabel). */
    $named = $pic !== null || ($block['kind'] ?? '') === 'row';
    return [
        't'     => 'cell',
        'pic'   => $pic,
        'z'     => plate_number($n['z'] ?? 1, 1, 40, 1),
        'cx'    => plate_number($n['cx'] ?? .5, 0, 1, .5),
        'cy'    => plate_number($n['cy'] ?? .5, 0, 1, .5),
        'bar'   => in_array($n['bar'] ?? '', PLATE_CORNERS, true) ? $n['bar'] : 'br',
        'barOver' => ($n['barOver'] ?? false) === true,
        'med'   => $named && in_array($n['med'] ?? '', PLATE_CORNERS, true) ? $n['med'] : 'off',
        'medFull' => $named && ($n['medFull'] ?? false) === true,
        // A row's medium and label in a line of their own (22.11.2026; plateparts.js, rowStrips).
        'medLine'   => ($block['kind'] ?? '') === 'row' && ($n['medLine'] ?? false) === true,
        'labelLine' => ($block['kind'] ?? '') === 'row' && ($n['labelLine'] ?? false) === true,
        // The label short where its name has a short form (22.11.2026; plateparts.js, labelWord).
        'labelShort' => $named && ($n['labelShort'] ?? false) === true,
        // A question mark behind the label (04.12.2026; plateparts.js, pictureLabel).
        'labelDoubt' => $named && ($n['labelDoubt'] ?? false) === true,
        'label' => $named && in_array($n['label'] ?? '', PLATE_CORNERS, true) ? $n['label'] : 'off',
        'labelMarks' => $named ? plate_notes($n['labelMarks'] ?? null) : [],
        /* As objects, also when empty, so what is stored reads {}. Reading
           it back (plate_prepare, json_decode as arrays) still turns an
           empty one into [] — the editor's bare() takes both as one, or
           its autosave saves again every few seconds
           (09.11.2026). */
        'ink'   => (object) plate_writing($n['ink'] ?? null, 'ink'),
        'soft'  => (object) plate_writing($n['soft'] ?? null, 'soft'),
        'softBlur' => (object) plate_writing($n['softBlur'] ?? null, 'softBlur'),
        'notes' => $pic === null ? [] : plate_notes($n['notes'] ?? null),
        'measures' => $pic === null ? [] : plate_notes($n['measures'] ?? null),
        'info'  => $info,
        'block' => $block,
        'items' => $items,
        ...plate_credit($n, $named, ($block['kind'] ?? '') === 'row'),
        /* WHAT LIES ON THE CELL STACKS AS ITS ITEMS STAND (04.12.2026:
           „frei entscheiden … statt eine fixe Reihenfolge"): true once
           somebody brought one of them to the front — the last item lies
           on top, its soft ground beneath it and over the ones before.
           Absent, the old fixed order holds: soft grounds, insets, words
           (plateprint.js, drawCell). */
        'stacked' => ($n['stacked'] ?? false) === true,
        ...plate_note_pt($n, $pic),
    ];
}

/**
 * AN INSET — a picture or a block lying on a filled cell as a smaller
 * window of its own (07.10.2026: „wenn ich ein Bild in die
 * Mitte einer Kachel ziehe, dass es ein Inline-Bild wird … die
 * Ascusspitzen in ein größeres Bild einfügen, das einen Ascus zeigt").
 * Where it lies and how large, as shares of its cell; inside, a cell of
 * its own without words: a picture with its cutout and bar, or a block.
 * Null where it holds neither — a picture the find no longer has.
 */
function plate_inset(array $item, array $pictures): ?array
{
    $inner = is_array($item['cell'] ?? null) ? $item['cell'] : [];
    $pic = is_string($inner['pic'] ?? null) && isset($pictures[$inner['pic']]) ? $inner['pic'] : null;
    $block = $pic === null ? plate_block($inner['block'] ?? null) : null;
    if ($pic === null && $block === null) {
        return null;
    }
    $named = $pic !== null || ($block['kind'] ?? '') === 'row';
    // A hundredth: it keeps its size while its cell grows around it (plates.js, stayPut; 02.01.2027).
    $w = plate_number($item['w'] ?? .36, .01, 1, .36);
    $h = plate_number($item['h'] ?? .3, .01, 1, .3);
    return [
        'kind' => 'inset',
        // Its frame in the page's lines, unless switched off (09.11.2026).
        'frame' => ($item['frame'] ?? true) !== false,
        'x'    => plate_number($item['x'] ?? 0, 0, 1 - $w, 0),
        'y'    => plate_number($item['y'] ?? 0, 0, 1 - $h, 0),
        'w'    => $w,
        'h'    => $h,
        'cell' => [
            't'     => 'cell',
            'pic'   => $pic,
            'z'     => plate_number($inner['z'] ?? 1, 1, 40, 1),
            'cx'    => plate_number($inner['cx'] ?? .5, 0, 1, .5),
            'cy'    => plate_number($inner['cy'] ?? .5, 0, 1, .5),
            'bar'   => in_array($inner['bar'] ?? '', PLATE_CORNERS, true) ? $inner['bar'] : 'br',
            'barOver' => ($inner['barOver'] ?? false) === true,
            'med'   => $named && in_array($inner['med'] ?? '', PLATE_CORNERS, true) ? $inner['med'] : 'off',
            'medFull' => $named && ($inner['medFull'] ?? false) === true,
            'medLine'   => ($block['kind'] ?? '') === 'row' && ($inner['medLine'] ?? false) === true,
            'labelLine' => ($block['kind'] ?? '') === 'row' && ($inner['labelLine'] ?? false) === true,
            'labelShort' => $named && ($inner['labelShort'] ?? false) === true,
            'labelDoubt' => $named && ($inner['labelDoubt'] ?? false) === true,
            'label' => $named && in_array($inner['label'] ?? '', PLATE_CORNERS, true) ? $inner['label'] : 'off',
            'labelMarks' => $named ? plate_notes($inner['labelMarks'] ?? null) : [],
            'ink'   => (object) plate_writing($inner['ink'] ?? null, 'ink'),
            'soft'  => (object) plate_writing($inner['soft'] ?? null, 'soft'),
            'softBlur' => (object) plate_writing($inner['softBlur'] ?? null, 'softBlur'),
            'notes' => $pic === null ? [] : plate_notes($inner['notes'] ?? null),
            'measures' => $pic === null ? [] : plate_notes($inner['measures'] ?? null),
            'info'  => null,
            'block' => $block,
            'items' => [],
            ...plate_credit($inner, $named, ($block['kind'] ?? '') === 'row'),
            ...plate_note_pt($inner, $pic),
        ],
    ];
}

/** The photographer's corner of a cell, and a row's own line for him — nothing at all where it is off (the head of this file says why). */
function plate_credit(array $n, bool $named, bool $row): array
{
    $corner = $n['credit'] ?? null;
    if (!$named || $corner === 'off' || !in_array($corner, PLATE_CORNERS, true)) {
        return [];
    }
    return ['credit' => $corner] + ($row && ($n['creditLine'] ?? false) === true ? ['creditLine' => true] : []);
}

/** The size of the writing on a cell's picture — nothing at all where none was set (the head of this file). */
function plate_note_pt(array $n, ?string $pic): array
{
    return $pic !== null && is_numeric($n['notePt'] ?? null) ? ['notePt' => (int) plate_number($n['notePt'], 4, 72, 10, 0)] : [];
}

/** The layers whose writing a picture cell shows (08.10.2026): names, each once. */
function plate_notes(mixed $notes): array
{
    $out = [];
    foreach (is_array($notes) ? $notes : [] as $layer) {
        $layer = plate_layer($layer);
        if ($layer !== null && !in_array($layer, $out, true) && count($out) < 30) {
            $out[] = $layer;
        }
    }
    return $out;
}

/** A measures' layer by its name — a word the person chose, kept short. */
function plate_layer(mixed $layer): ?string
{
    // Room for a series' tick: a label, a line break, its mark (measureseries.js, seriesTick; 29.12.2026).
    $layer = is_string($layer) ? mb_substr(trim($layer), 0, 120) : '';
    return $layer === '' ? null : $layer;
}

/** A values text's lines: the structure's in their own order, then its
 *  part measures as 'part:<name>' (07.10.2026), each once. */
function plate_value_lines(mixed $lines): array
{
    $lines = is_array($lines) ? $lines : [];
    $parts = [];
    foreach ($lines as $key) {
        if (is_string($key) && str_starts_with($key, 'part:') && mb_strlen($key) > 5 && count($parts) < 20) {
            $parts[] = mb_substr($key, 0, 45);
        }
    }
    return [...array_values(array_intersect(PLATE_LINES, $lines)), ...array_values(array_unique($parts))];
}

/** Which of a label's measures a values text or a block shows: null all of
 *  them, '' the unnamed series, else the series of that mark
 *  (assets/js/measureseries.js). As long as photos.php lets a mark be. */
function plate_mark(mixed $mark): ?string
{
    return is_string($mark) ? mb_substr(trim($mark), 0, 60) : null;
}

/** A block from the measures — the distribution or the row of one layer. */
function plate_block(mixed $b): ?array
{
    if (!is_array($b) || !in_array($b['kind'] ?? '', PLATE_BLOCKS, true)) {
        return null;
    }
    $layer = plate_layer($b['layer'] ?? null);
    if ($layer === null) {
        return null;
    }
    $out = [
        'kind'  => $b['kind'],
        'layer' => $layer,
        'sort'  => in_array($b['sort'] ?? '', PLATE_SORTS, true) ? $b['sort'] : 'L',
        'mark'  => plate_mark($b['mark'] ?? null),
        // A part measure's block (07.10.2026): its curve, its row of lines.
        'part'  => plate_mark($b['part'] ?? null) ?: null,
    ];
    if ($b['kind'] === 'plot') {
        // Its lengths along the bend or straight — the plate's own choice, or none.
        $out['straight'] = is_bool($b['straight'] ?? null) ? $b['straight'] : null;
        // Its ground, white to black (plateparts.js, paperUnder) — or soft, as an inset (28.11.2026).
        $out['ground'] = in_array($b['ground'] ?? '', ['black', 'grey', 'soft'], true) ? $b['ground'] : 'white';
        // The line of count, spread and outliers under it — on unless switched off.
        $out['spread'] = ($b['spread'] ?? true) !== false;
        // How much its ground covers a picture beneath it, as an inset (plotGroundOpacity).
        $out['groundOpacity'] = plate_ground_opacity($b);
        // How strongly its soft ground blurs (plateparts.js, softStrength; 28.11.2026).
        $out['softBlur'] = plate_soft_blur($b);
        $out += plate_shade($b);
    }
    if ($b['kind'] === 'row') {
        /* The row's look (plateparts.js, rowLook): its own air or none —
           then the photo window's per layer —, the lines between the
           spores, their colour, the margin around them. */
        $air = $b['air'] ?? null;
        $out += [
            // A cutout row down to half its cut, every other row from 100 (plateparts.js, ROW_AIR_MIN_CROP).
            'air'      => is_numeric($air) && (int) $air >= (is_string($b['crop'] ?? null) ? 50 : 100) && (int) $air <= 300 ? (int) $air : null,
            'gap'      => plate_number($b['gap'] ?? .6, 0, 5, .6, 1),
            'gapColor' => ($b['gapColor'] ?? '') === '#000000' ? '#000000' : '#ffffff',
            // „schmal" is 0.6 mm since 07.10.2026, as wide as the fine lines
            // (plateparts.js, ROW_PAD_THIN); the 2 mm it was is read as it.
            'pad'      => (float) ($b['pad'] ?? null) === 2.0 ? 0.6 : plate_number($b['pad'] ?? .6, 0, 10, .6, 1),
            /* A ROW OF PICTURE CUTOUTS instead of measures (07.10.2026):
               the name the cutouts carry in this layer — '' for those
               without one —, null for a row of the layer's measures. */
            'crop'     => plate_mark($b['crop'] ?? null),
            /* A ROW OF COUNTS (18.11.2026): the layer's counting frames and
               sectors as photographed, instead of its measures
               (measurestats.js, countRows). */
            'count'    => ($b['count'] ?? false) === true,
        ];
    }
    return $out;
}

/**
 * A layout as the browser sent it, cleaned into the stored shape — every
 * number into its range, every key into its list, unknown pictures out.
 * Throws InvalidArgumentException with a sentence for the user where the
 * shape itself is broken or too big.
 *
 * @param array<string, true> $pictures the find's picture keys (plate_pictures)
 */
function plate_clean(mixed $layout, array $pictures): array
{
    if (!is_array($layout) || !is_array($layout['pages'] ?? null) || $layout['pages'] === []) {
        throw new InvalidArgumentException(t('Die Tafel ist beschädigt und lässt sich so nicht speichern.'));
    }
    if (count($layout['pages']) > PLATE_PAGES_MAX) {
        throw new InvalidArgumentException(t('Eine Tafel hat höchstens %d Seiten.', PLATE_PAGES_MAX));
    }
    $pages = [];
    foreach (array_values($layout['pages']) as $page) {
        $cells = 0;
        $pages[] = ['root' => plate_node(is_array($page) ? ($page['root'] ?? null) : null, 0, $pictures, $cells)];
    }
    $corner = plate_number($layout['corner'] ?? 0, 0, PLATE_CORNER_MAX, 0, 1);
    return [
        'v'           => 1,
        'gutter'      => plate_number($layout['gutter'] ?? .6, 0, 5, .6, 1),
        'gutterColor' => ($layout['gutterColor'] ?? '') === '#000000' ? '#000000' : '#ffffff',
        // An older plate's one size for the writing on its pictures (a cell's own goes before it); null follows the account's text size.
        'notePt'      => is_numeric($layout['notePt'] ?? null) ? (int) plate_number($layout['notePt'], 4, 72, 10, 0) : null,
    ] + ($corner > 0 ? [
        'corner'      => $corner,
        'cornerEdge'  => in_array($layout['cornerEdge'] ?? null, PLATE_CORNER_EDGES, true) ? $layout['cornerEdge'] : 'open',
    ] : []) + [
        'pages'       => $pages,
    ];
}

/** A stored row as the browser gets it. */
function plate_prepare(array $row, int $viewerId, bool $mayEdit, array $images = []): array
{
    $layout = json_decode((string) $row['layout'], true);
    return [
        // The pages drawn into the maker's cloud (plate_images.php): [{page, hash, width, height}].
        'images'     => $images,
        'id'         => (int) $row['id'],
        'point_id'   => (int) $row['point_id'],
        'user_id'    => (int) $row['user_id'],
        'maker'      => (string) ($row['maker'] ?? ''),
        'mine'       => (int) $row['user_id'] === $viewerId,
        'may_edit'   => $mayEdit,
        'layout'     => is_array($layout) ? $layout : ['v' => 1, 'pages' => []],
        'updated_at' => (string) $row['updated_at'],
    ];
}

/** The plates of a find the viewer may see — all of them, or none. */
function plates_for_point(PDO $pdo, int $viewerId, int $pointId): array
{
    if (!plates_ready($pdo) || point_view_scope($pdo, $viewerId, $pointId) === null) {
        return [];
    }
    $stmt = $pdo->prepare(
        'SELECT p.*, ' . sql_display_name() . ' AS maker
           FROM map_plates p JOIN map_users u ON u.id = p.user_id
          WHERE p.point_id = ?
          ORDER BY p.created_at, p.id'
    );
    $stmt->execute([$pointId]);
    $inCircle = point_in_circle($pdo, $viewerId, $pointId);
    $rows = $stmt->fetchAll();
    require_once __DIR__ . '/plate_images.php';
    $images = plate_images_of($pdo, array_map(static fn(array $r): int => (int) $r['id'], $rows));
    $plates = array_map(static fn(array $r): array => plate_prepare($r, $viewerId,
        $inCircle && (int) $r['user_id'] === $viewerId, $images[(int) $r['id']] ?? []), $rows);
    // The viewer's own first — the one he opens to work on.
    usort($plates, static fn(array $a, array $b): int => (int) $b['mine'] <=> (int) $a['mine']);
    return $plates;
}

/**
 * A save that would overwrite a version saved on another device since the
 * editor opened its own. Its own class, so the API answers 409 and the
 * editor ASKS which version stays (plates.js, saveRequest) — until
 * 13.12.2026 it only said „schließe sie und öffne sie neu", and whoever did
 * so lost everything this device had not yet got saved: „Jetzt ist meine
 * ganze Arbeit weg von der Tafel, weil auf dem anderen Gerät wurde ein
 * Anfangsstatus gespeichert … vielleicht ganz einfach nur mit Rückfrage".
 */
final class PlateConflict extends InvalidArgumentException
{
}

/**
 * Save a plate — a new one when $id is null. Returns it as the browser
 * gets it. Throws InvalidArgumentException for the user.
 *
 * @param ?string $since the updated_at the editor opened — a plate saved
 *        since on another device is not overwritten unasked (PlateConflict)
 * @param bool $force the user answered „keep this device's version": the
 *        newer one is overwritten
 */
function plate_save(PDO $pdo, int $userId, int $pointId, ?int $id, mixed $layout, ?string $since = null, bool $force = false): array
{
    if (!point_in_circle($pdo, $userId, $pointId)) {
        throw new InvalidArgumentException(t('Tafeln machen der Besitzer und die Mitbesitzer eines Funds.'));
    }
    if ($id !== null) {
        $stmt = $pdo->prepare('SELECT user_id, point_id, updated_at FROM map_plates WHERE id = ?');
        $stmt->execute([$id]);
        $row = $stmt->fetch();
        if ($row === false || (int) $row['user_id'] !== $userId || (int) $row['point_id'] !== $pointId) {
            throw new InvalidArgumentException(t('Diese Tafel ist nicht deine — oder es gibt sie nicht mehr.'));
        }
        if (!$force && $since !== null && $since !== (string) $row['updated_at']) {
            throw new PlateConflict(t('Die Tafel wurde inzwischen auf einem anderen Gerät gespeichert.'));
        }
    }
    /* ONE PLATE PER PERSON AND FIND (06.10.2026: „Wir haben
       immer nur eine Tafel pro Fund", then each co-owner his own) — its
       pages carry what a second plate would. Said here and not only by the
       window, which offers no second: two devices pressing „Neue Tafel
       erstellen" at once would otherwise both get one. */
    if ($id === null) {
        $stmt = $pdo->prepare('SELECT 1 FROM map_plates WHERE point_id = ? AND user_id = ? LIMIT 1');
        $stmt->execute([$pointId, $userId]);
        if ($stmt->fetchColumn() !== false) {
            throw new InvalidArgumentException(t('Du hast an diesem Fund schon eine Tafel.'));
        }
    }
    $clean = plate_clean($layout, plate_pictures($pdo, $pointId));
    $json = json_encode($clean, JSON_UNESCAPED_UNICODE);
    if ($json === false || strlen($json) > PLATE_BYTES_MAX) {
        throw new InvalidArgumentException(t('Die Tafel ist zu groß zum Speichern.'));
    }
    if ($id === null) {
        $pdo->prepare('INSERT INTO map_plates (point_id, user_id, layout, created_at, updated_at) VALUES (?, ?, ?, NOW(), NOW())')
            ->execute([$pointId, $userId, $json]);
        $id = (int) $pdo->lastInsertId();
    } else {
        $pdo->prepare('UPDATE map_plates SET layout = ?, updated_at = NOW() WHERE id = ?')->execute([$json, $id]);
    }
    // A page taken away takes its picture in the cloud along (plate_images.php).
    require_once __DIR__ . '/plate_images.php';
    plate_images_prune($pdo, $userId, $id, count($clean['pages']));
    $stmt = $pdo->prepare(
        'SELECT p.*, ' . sql_display_name() . ' AS maker FROM map_plates p JOIN map_users u ON u.id = p.user_id WHERE p.id = ?'
    );
    $stmt->execute([$id]);
    return plate_prepare($stmt->fetch(), $userId, true, plate_images_of($pdo, [$id])[$id] ?? []);
}

/**
 * A NAME OF PICTURE CUTOUTS RENAMED (22.11.2026: „Ausschnitte
 * nachträglich umbenennen … auch natürlich schon vergebene Namen"). A row
 * of cutouts on a plate knows its cutouts by their name
 * ({kind: 'row', layer: 'Ausschnitte', crop}; plate_crop_name reads an
 * older row), so when the photo window gives every cutout
 * of a name a new one, every plate of the find has to follow — or its row
 * would stand there empty. EVERY plate, not only the renamer's: the name is
 * the find's data, not a maker's hand, and a co-owner's row of the same
 * cutouts would be left empty just the same. A plate changed here counts as
 * saved (updated_at), so a device that still holds the old version is told
 * so rather than saving the old name back.
 *
 * @return int how many plates changed
 */
function plates_crop_rename(PDO $pdo, int $userId, int $pointId, string $layer, string $from, string $to): int
{
    if (!plates_ready($pdo)) {
        return 0;
    }
    plates_follow_check($pdo, $userId, $pointId);
    $layer = plate_layer($layer);
    $from = plate_mark($from);
    $to = plate_mark($to);
    if ($layer === null || $from === null || $to === null || $from === $to) {
        return 0;
    }
    return plates_each_node($pdo, $pointId, static fn(object $root): bool => plate_crop_rename_node($root, $layer, $from, $to));
}

/**
 * WHO MAY RENAME WHAT THE PLATES ASK FOR: the find's holder and co-owners —
 * and whoever a share allows to measure its pictures (01.01.2027). A friend
 * with that right names the cutouts and measures there, and the plates have to
 * follow, or such a renaming empties the owner's row. It changes the name and
 * nothing else of a plate; plate_save() keeps the makers' rule.
 */
function plates_follow_check(PDO $pdo, int $userId, int $pointId): void
{
    if (point_in_circle($pdo, $userId, $pointId)
        || in_array('measure', point_foreign_rights($pdo, $userId, $pointId)['rights'] ?? [], true)) {
        return;
    }
    throw new InvalidArgumentException(t('Tafeln machen der Besitzer und die Mitbesitzer eines Funds.'));
}

/**
 * Every page of every plate of a find through one change, stored where it
 * changed something — what follows a renaming in the photo window.
 *
 * @param callable(object): bool $change on a page's root node, true where it changed it
 * @return int how many plates changed
 */
function plates_each_node(PDO $pdo, int $pointId, callable $change): int
{
    $stmt = $pdo->prepare('SELECT id, layout FROM map_plates WHERE point_id = ?');
    $stmt->execute([$pointId]);
    $changed = 0;
    foreach ($stmt->fetchAll() as $row) {
        /* AS OBJECTS, NOT ARRAYS: an empty {} (a cell's ink, a field's
           labels) would come back as [] and change the stored shape. */
        $layout = json_decode((string) $row['layout']);
        if (!is_object($layout) || !is_array($layout->pages ?? null)) {
            continue;
        }
        $hit = false;
        foreach ($layout->pages as $page) {
            if (is_object($page) && is_object($page->root ?? null)) {
                $hit = $change($page->root) || $hit;
            }
        }
        if ($hit) {
            $pdo->prepare('UPDATE map_plates SET layout = ?, updated_at = NOW() WHERE id = ?')
                ->execute([json_encode($layout, JSON_UNESCAPED_UNICODE), (int) $row['id']]);
            $changed++;
        }
    }
    return $changed;
}

/**
 * A row of cutouts BY ITS NAME ALONE (29.11.2026, the twin of cropBlock()
 * in assets/js/measurestats.js): every cutout lives in „Ausschnitte" now,
 * and a row laid down when cutouts still sat on a structure's layer is
 * known by its name — or, without one, by that layer's name, as an unnamed
 * cutout of the layer is read. Matched so, the rename finds the old rows
 * too and writes them in today's shape.
 */
function plate_crop_name(object $block): string
{
    $crop = (string) $block->crop;
    $layer = $block->layer ?? null;
    if ($crop !== '' || !is_string($layer) || in_array($layer, ['Ausschnitte', 'Beschriftung'], true)) {
        return $crop;
    }
    return $layer;
}

/** One node of a page, its kids and the cells lying on it as insets — true where a row was renamed. */
function plate_crop_rename_node(object $n, string $layer, string $from, string $to): bool
{
    $hit = false;
    if (($n->t ?? '') === 'split') {
        foreach (is_array($n->kids ?? null) ? $n->kids : [] as $kid) {
            if (is_object($kid)) {
                $hit = plate_crop_rename_node($kid, $layer, $from, $to) || $hit;
            }
        }
        return $hit;
    }
    $block = $n->block ?? null;
    if (is_object($block) && is_string($block->crop ?? null) && plate_crop_name($block) === $from) {
        $block->layer = $layer;
        $block->crop = $to;
        $hit = true;
    }
    foreach (is_array($n->items ?? null) ? $n->items : [] as $item) {
        if (is_object($item) && ($item->kind ?? '') === 'inset' && is_object($item->cell ?? null)) {
            $hit = plate_crop_rename_node($item->cell, $layer, $from, $to) || $hit;
        }
    }
    return $hit;
}

/**
 * A SERIES OF MEASURES WAS RENAMED, joined into another, or stopped being the
 * only one of its label (29.12.2026) — every plate of the find follows, for
 * the reasons plates_crop_rename() gives. TWIN of plateSeriesFollow() in
 * assets/js/measureseries.js, which says what each step is for; the browser
 * does the same to the plate that is open.
 *
 * @param array{layer: string, mark: string} $from
 * @param array{layer: string, mark: string} $to
 * @param bool $alone the series was the only one of its label: a block that says „all of the label" now names it
 * @param ?string $part only what asks for this kind of measure follows — a part's name, or '' for the structures themselves
 * @return int how many plates changed
 */
function plates_series_follow(PDO $pdo, int $userId, int $pointId, array $from, array $to, bool $alone, ?string $part = null): int
{
    if (!plates_ready($pdo)) {
        return 0;
    }
    plates_follow_check($pdo, $userId, $pointId);
    $read = static function (array $s): ?array {
        $layer = plate_layer($s['layer'] ?? null);
        return $layer === null ? null : ['layer' => $layer, 'mark' => plate_mark($s['mark'] ?? '') ?? ''];
    };
    $from = $read($from);
    $to = $read($to);
    if ($from === null || $to === null) {
        return 0;
    }
    // As long as a line keeps it (photos.php).
    $part = $part === null ? null : mb_substr(trim($part), 0, 40);
    return plates_each_node($pdo, $pointId, static fn(object $root): bool => plate_series_follow($root, $from, $to, $alone, $part));
}

/**
 * THE LAST LINE OF A PART MEASURE IN ITS SERIES GOT ANOTHER NAME (01.01.2027)
 * — every plate of the find follows, as for the cutouts. TWIN of
 * platePartFollow() in assets/js/measureseries.js.
 *
 * @param bool $alone no series of the layer holds the old name any more
 * @return int how many plates changed
 */
function plates_part_rename(PDO $pdo, int $userId, int $pointId, string $layer, string $mark, string $from, string $to, bool $alone): int
{
    if (!plates_ready($pdo)) {
        return 0;
    }
    plates_follow_check($pdo, $userId, $pointId);
    $layer = plate_layer($layer);
    // As long as a line keeps it (photos.php).
    $from = mb_substr(trim($from), 0, 40);
    $to = mb_substr(trim($to), 0, 40);
    if ($layer === null || $from === '' || $to === '' || $from === $to) {
        return 0;
    }
    $mark = plate_mark($mark) ?? '';
    return plates_each_node($pdo, $pointId, static fn(object $root): bool => plate_part_follow($root, $layer, $mark, $from, $to, $alone));
}

/** One node of a page, its kids and the cells lying on it as insets — true where a part followed. */
function plate_part_follow(object $n, string $layer, string $mark, string $from, string $to, bool $alone): bool
{
    $hit = false;
    if (($n->t ?? '') === 'split') {
        foreach (is_array($n->kids ?? null) ? $n->kids : [] as $kid) {
            if (is_object($kid)) {
                $hit = plate_part_follow($kid, $layer, $mark, $from, $to, $alone) || $hit;
            }
        }
        return $hit;
    }
    $block = static function (mixed $d, ?object $cell = null) use ($layer, $mark, $from, $to, $alone, &$hit): void {
        if (!is_object($d) || !in_array($d->kind ?? '', ['values', 'plot', 'row'], true)
            || is_string($d->crop ?? null) || ($d->layer ?? null) !== $layer) {
            return;
        }
        $text = $d->kind === 'values';
        $own = $d->mark ?? null;
        if ($own !== $mark && !($alone && (!is_string($own) || ($text && $mark === '')))) {
            return;
        }
        if (!$text && ($d->part ?? null) === $from) {
            $d->part = $to;
            $hit = true;
            // „mit Keimporus" ticked for its label: the word lies in the cell.
            if ($cell !== null && is_array($cell->labelMarks ?? null)) {
                $cell->labelMarks = array_values(array_unique(array_map(
                    static fn(mixed $word): mixed => $word === $from ? $to : $word, $cell->labelMarks)));
            }
        } elseif ($text && is_array($d->lines ?? null) && in_array('part:' . $from, $d->lines, true)) {
            $d->lines = array_values(array_unique(array_map(
                static fn(mixed $key): mixed => $key === 'part:' . $from ? 'part:' . $to : $key, $d->lines)));
            $hit = true;
        }
    };
    $block($n->block ?? null, $n);
    foreach (is_array($n->items ?? null) ? $n->items : [] as $item) {
        if (is_object($item) && ($item->kind ?? '') === 'inset') {
            if (is_object($item->cell ?? null)) {
                $hit = plate_part_follow($item->cell, $layer, $mark, $from, $to, $alone) || $hit;
            }
        } else {
            $block($item);
        }
    }
    return $hit;
}

/** The entry of a picture cell's ticks for one series alone — seriesTick(). */
function plate_series_tick(array $series): string
{
    return $series['layer'] . "\n" . ($series['mark'] === '' ? '=' : $series['mark']);
}

/** One node of a page, its kids and the cells lying on it as insets — true where something followed. */
function plate_series_follow(object $n, array $from, array $to, bool $alone, ?string $part = null): bool
{
    $hit = false;
    if (($n->t ?? '') === 'split') {
        foreach (is_array($n->kids ?? null) ? $n->kids : [] as $kid) {
            if (is_object($kid)) {
                $hit = plate_series_follow($kid, $from, $to, $alone, $part) || $hit;
            }
        }
        return $hit;
    }
    // True where the block now names the other series.
    $block = static function (mixed $d) use ($from, $to, $alone, $part, &$hit): bool {
        if (!is_object($d) || !in_array($d->kind ?? '', ['values', 'plot', 'row'], true)
            || is_string($d->crop ?? null) || ($d->layer ?? null) !== $from['layer']) {
            return false;
        }
        $mark = $d->mark ?? null;
        if (is_string($mark) ? $mark !== $from['mark'] : !$alone) {
            return false;
        }
        if ($part !== null && ($d->part ?? '') !== $part) {
            return false;
        }
        if ($d->layer === $to['layer'] && $mark === $to['mark']) {
            return false;
        }
        $d->layer = $to['layer'];
        $d->mark = $to['mark'];
        $hit = true;
        return true;
    };
    $followed = $block($n->block ?? null);
    $old = plate_series_tick($from);
    $new = plate_series_tick($to);
    foreach ($part === null ? ['notes', 'measures'] : [] as $key) {
        if (!is_array($n->$key ?? null)) {
            continue;
        }
        $list = array_values(array_unique(array_map(
            static fn(mixed $entry): mixed => $entry === $old || ($alone && $entry === $from['layer']) ? $new : $entry, $n->$key)));
        if ($list !== $n->$key) {
            $n->$key = $list;
            $hit = true;
        }
    }
    // The bracket behind a name: the old word stays beside the new one, a word no measure carries is not shown.
    if (($followed || $part === null) && $from['mark'] !== '' && $to['mark'] !== '' && $from['mark'] !== $to['mark'] && is_array($n->labelMarks ?? null)
        && in_array($from['mark'], $n->labelMarks, true) && !in_array($to['mark'], $n->labelMarks, true)) {
        $n->labelMarks[] = $to['mark'];
        $hit = true;
    }
    foreach (is_array($n->items ?? null) ? $n->items : [] as $item) {
        if (is_object($item) && ($item->kind ?? '') === 'inset') {
            if (is_object($item->cell ?? null)) {
                $hit = plate_series_follow($item->cell, $from, $to, $alone, $part) || $hit;
            }
        } else {
            $block($item);
        }
    }
    return $hit;
}

/** Only the maker deletes his plate. */
function plate_delete(PDO $pdo, int $userId, int $id): bool
{
    if (!plates_ready($pdo)) {
        return false;
    }
    $stmt = $pdo->prepare('SELECT 1 FROM map_plates WHERE id = ? AND user_id = ?');
    $stmt->execute([$id, $userId]);
    if ($stmt->fetchColumn() === false) {
        return false;
    }
    // Its pages in the cloud go with it — the cloud's trash keeps them a while.
    require_once __DIR__ . '/plate_images.php';
    plate_images_prune($pdo, $userId, $id, 0);
    $stmt = $pdo->prepare('DELETE FROM map_plates WHERE id = ? AND user_id = ?');
    $stmt->execute([$id, $userId]);
    return $stmt->rowCount() > 0;
}
