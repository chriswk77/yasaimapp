<?php
/**
 * Tests the plates (includes/plates.php, migration 0155).
 *
 *   php tests/plates.php
 *
 * The stored shape first — every number into its range, every key into its
 * list, a picture the find does not hold dropped to an empty cell, a broken
 * or oversized tree refused with a sentence. Then who: the holder and a
 * co-owner each make one plate of their own, with each other's pictures;
 * only the maker changes or deletes his; a second plate of the same person
 * is refused, and so is a save from an older version; a stranger sees none
 * and touches none. The test users,
 * find and rows are removed at the end.
 */

declare(strict_types=1);

if (PHP_SAPI !== 'cli') {
    http_response_code(404);
    exit;
}

require_once __DIR__ . '/../includes/bootstrap.php';
require_once __DIR__ . '/../includes/plates.php';

$failed = 0;
function check(bool $b, string $what): void
{
    global $failed;
    if ($b) { echo "  ok    $what\n"; } else { $failed++; echo "  FAILED: $what\n"; }
}
function refused(callable $f): string
{
    try {
        $f();
    } catch (InvalidArgumentException $e) {
        return $e->getMessage();
    }
    return '';
}

echo "\nThe stored shape\n";
$pictures = ['photo:1' => true, 'cloud:2' => true];
$clean = plate_clean([
    'gutter' => 9, 'gutterColor' => 'red',
    'pages' => [['root' => [
        't' => 'split', 'dir' => 'diagonal', 'sizes' => [3, 1, 'x'],
        'kids' => [
            ['t' => 'cell', 'pic' => 'photo:1', 'z' => 99, 'cx' => -1, 'cy' => .3, 'bar' => 'middle', 'id' => 7,
             'items' => [
                 ['kind' => 'text', 's' => '  Sporen: 74–79 (83) × 32–36 (40) µm ', 'x' => .4, 'y' => 2, 'pt' => 300, 'ground' => 'pink'],
                 ['kind' => 'text', 's' => '   '],
                 ['kind' => 'info', 'x' => .1, 'y' => .1, 'fields' => ['species', 'number', 'password', 'species'], 'flow' => 'one'],
             ]],
            ['t' => 'cell', 'pic' => 'photo:999', 'info' => ['fields' => ['gps']]],
            ['t' => 'cell', 'pic' => 'cloud:2', 'info' => ['fields' => ['gps']]],
        ],
    ]]],
], $pictures);
$root = $clean['pages'][0]['root'];
check($clean['gutter'] === 5.0 && $clean['gutterColor'] === '#ffffff', 'the line\'s width into 0–5 mm, its colour white or black');
// ROUND CORNERS (01.01.2027; plateparts.js, cellCorners): absent where the plate is square, or every page kept in the cloud would count as old.
$corners = fn(array $l): array => array_intersect_key(plate_clean($l + ['pages' => [['root' => ['t' => 'cell', 'pic' => null]]]], $pictures), ['corner' => 1, 'cornerEdge' => 1]);
check(!array_key_exists('corner', $clean) && $corners(['corner' => 0, 'cornerEdge' => 'margin']) === []
      && $corners(['corner' => 2.5, 'cornerEdge' => 'margin']) === ['corner' => 2.5, 'cornerEdge' => 'margin']
      && $corners(['corner' => 80, 'cornerEdge' => 'wavy']) === ['corner' => 5.0, 'cornerEdge' => 'open'],
    'round corners into 0–5 mm, at the paper\'s edge one of three, and nothing where there are none');
check($root['dir'] === 'row' && abs(array_sum($root['sizes']) - 1) < 1e-4 && round($root['sizes'][0], 3) === 0.6,
    'a split runs row or column, its shares sum to one (3 : 1 : 1)');
$a = $root['kids'][0];
check($a['z'] === 40.0 && $a['cx'] === 0.0 && $a['cy'] === 0.3 && $a['bar'] === 'br' && !isset($a['id']),
    'a cell\'s zoom, centre and bar corner into their ranges, the editor\'s id not kept');
$medKids = plate_clean(['pages' => [['root' => ['t' => 'split', 'dir' => 'row', 'kids' => [
    ['t' => 'cell', 'pic' => 'cloud:2', 'med' => 'tl'],
    ['t' => 'cell', 'pic' => 'cloud:2', 'med' => 'everywhere'],
    ['t' => 'cell', 'pic' => null, 'med' => 'br'],
]]]]], $pictures)['pages'][0]['root']['kids'];
check($a['med'] === 'off' && $medKids[0]['med'] === 'tl' && $medKids[1]['med'] === 'off' && $medKids[2]['med'] === 'off',
    'the medium\'s corner: off unless asked for, a corner kept, an unknown one off, no medium on a cell without a picture');
// THE PHOTOGRAPHER'S CORNER (28.12.2026; plateparts.js, creditOf): absent where it is off, or every page kept in the cloud would count as old.
$creditKids = plate_clean(['pages' => [['root' => ['t' => 'split', 'dir' => 'row', 'kids' => [
    ['t' => 'cell', 'pic' => 'cloud:2', 'credit' => 'tr', 'creditLine' => true, 'ink' => ['credit' => 'white'], 'soft' => ['credit' => false], 'softBlur' => ['credit' => 40]],
    ['t' => 'cell', 'pic' => 'cloud:2', 'credit' => 'off'],
    ['t' => 'cell', 'pic' => null, 'credit' => 'tr'],
    ['t' => 'cell', 'block' => ['kind' => 'row', 'layer' => 'Sporen'], 'credit' => 'bl', 'creditLine' => true],
    ['t' => 'cell', 'pic' => 'cloud:2', 'items' => [['kind' => 'inset', 'cell' => ['pic' => 'photo:1', 'credit' => 'br']]]],
]]]]], $pictures)['pages'][0]['root']['kids'];
check($creditKids[0]['credit'] === 'tr' && !isset($creditKids[0]['creditLine'])
      && (array) $creditKids[0]['ink'] === ['credit' => 'white'] && (array) $creditKids[0]['soft'] === ['credit' => false] && (array) $creditKids[0]['softBlur'] === ['credit' => 40],
    'a photo keeps the photographer\'s corner with its ink, soft ground and strength; a line of its own is a row\'s');
check(!array_key_exists('credit', $a) && !array_key_exists('credit', $creditKids[1]) && !array_key_exists('credit', $creditKids[2]),
    'off, or without a photo, the cell says nothing of it');
check($creditKids[3]['credit'] === 'bl' && $creditKids[3]['creditLine'] === true && $creditKids[4]['items'][0]['cell']['credit'] === 'br',
    'a row keeps it, in a line of its own; an inset keeps it too');
$creditHand = plate_hand_clean(['pic' => ['credit' => 'tl', 'creditAt' => 'tl'], 'rowCell' => ['credit' => 'nowhere', 'creditAt' => 'off', 'creditLine' => true]]);
check($creditHand === ['rowCell' => ['creditLine' => true], 'pic' => ['credit' => 'tl', 'creditAt' => 'tl']],
    'the hand remembers it for the next friend\'s photo');
check(count($a['items']) === 1,
    'a free text is dropped, filled or empty — the plate carries none since 09.11.2026');
check($a['items'][0]['kind'] === 'info' && $a['items'][0]['fields'] === ['species', 'number'] && $a['items'][0]['flow'] === 'one',
    'a details box keeps only the details it knows, each once');
check($root['kids'][1]['pic'] === null && $root['kids'][1]['info']['fields'] === ['gps'],
    'a picture the find does not hold becomes an empty cell — here a details tile');
check($root['kids'][1]['info']['x'] === null && plate_details(['x' => 2, 'y' => .25], false)['x'] === 1.0
      && plate_details(['x' => 2, 'y' => .25], false)['y'] === .25,
    'a tile\'s words stand at its padding until moved, then where they were put, inside the cell');
check(!array_key_exists('mid', $root['kids'][1]['info']) && plate_details(['mid' => true], false)['mid'] === true
      && plate_details(['mid' => false], false)['mid'] === false && !array_key_exists('mid', plate_details(['mid' => true, 'x' => 0], true)),
    'the middle of its tile is kept as a yes or no; a plate of before says nothing of it and stays word for word what it was');
check($root['kids'][2]['pic'] === 'cloud:2' && $root['kids'][2]['info'] === null, 'a picture and a details tile exclude each other: the picture wins');

$blocks = plate_clean(['pages' => [['root' => ['t' => 'split', 'dir' => 'col', 'kids' => [
    ['t' => 'cell', 'block' => ['kind' => 'row', 'layer' => '  Sporen ', 'sort' => 'Z'],
     'items' => [['kind' => 'values', 'layer' => 'Sporen', 'lines' => ['mean', 'range', 'median'], 'x' => .1, 'y' => .2]]],
    ['t' => 'cell', 'block' => ['kind' => 'chart', 'layer' => 'Sporen']],
    ['t' => 'cell', 'pic' => 'photo:1', 'block' => ['kind' => 'plot', 'layer' => 'Basidien'],
     'items' => [['kind' => 'values', 'layer' => '   ']]],
]]]]], $pictures)['pages'][0]['root']['kids'];
check($blocks[0]['block'] === ['kind' => 'row', 'layer' => 'Sporen', 'sort' => 'L', 'mark' => null, 'part' => null, 'air' => null, 'gap' => 0.6, 'gapColor' => '#ffffff', 'pad' => 0.6, 'crop' => null, 'count' => false],
    'a row block keeps its layer, trimmed; an unknown order falls back to length; its look starts at the defaults');
$counted = plate_clean(['pages' => [['root' => ['t' => 'cell', 'block' => ['kind' => 'row', 'layer' => 'Lamellen', 'count' => true]]]]], $pictures)
    ['pages'][0]['root']['block'];
$notCounted = plate_clean(['pages' => [['root' => ['t' => 'cell', 'block' => ['kind' => 'row', 'layer' => 'Lamellen', 'count' => 'yes']]]]], $pictures)
    ['pages'][0]['root']['block'];
check($counted['count'] === true && $notCounted['count'] === false,
    'a row of counts keeps its switch; anything but true is a row of measures');
check(plate_block(['kind' => 'row', 'layer' => 'Asci', 'crop' => ' Ascusspitzen Jod '])['crop'] === 'Ascusspitzen Jod'
      && plate_block(['kind' => 'row', 'layer' => 'Asci', 'crop' => ''])['crop'] === ''
      && !array_key_exists('crop', plate_block(['kind' => 'plot', 'layer' => 'Asci', 'crop' => 'x'])),
    'a row of picture cutouts keeps their name, an empty one for the unnamed; only a row carries one');
$insetPictures = ['photo:1' => true];
$inset = plate_inset(['kind' => 'inset', 'x' => .9, 'y' => -1, 'w' => .3, 'h' => 2, 'cell' => ['pic' => 'photo:1', 'z' => 3, 'items' => [['kind' => 'text', 's' => 'x']]]], $insetPictures);
check($inset !== null && $inset['w'] === .3 && $inset['h'] === 1.0 && $inset['x'] === .7 && $inset['y'] === 0.0
      && $inset['cell']['pic'] === 'photo:1' && $inset['cell']['z'] === 3.0 && $inset['cell']['items'] === [],
    'an inset keeps its picture and cutout, lies wholly in its cell and carries no words of its own');
// The writing a picture cell shows (08.10.2026): layer names, each once, only on a picture.
check(plate_notes(['Beschriftung', ' Zahlen ', 'Beschriftung', '', 7, ['x']]) === ['Beschriftung', 'Zahlen']
      && plate_notes('no') === [] && count(plate_notes(array_map(fn($i) => "L$i", range(1, 50)))) === 30,
    'the layers of a cell\'s writing are names, each once, at most thirty');
$cells0 = 0;
$noted = plate_node(['t' => 'cell', 'pic' => 'photo:1', 'notes' => ['Zahlen']], 0, $insetPictures, $cells0);
$blank = plate_node(['t' => 'cell', 'pic' => 'photo:9', 'notes' => ['Zahlen']], 0, $insetPictures, $cells0);
check($noted['notes'] === ['Zahlen'] && $blank['notes'] === [], 'a picture cell keeps its writing, an emptied one loses it');
$measured = plate_node(['t' => 'cell', 'pic' => 'photo:1', 'measures' => ['Sporen', 'Sporen', ' Cheilozystiden ']], 0, $insetPictures, $cells0);
$unmeasured = plate_node(['t' => 'cell', 'pic' => 'photo:9', 'measures' => ['Sporen']], 0, $insetPictures, $cells0);
check($measured['measures'] === ['Sporen', 'Cheilozystiden'] && $unmeasured['measures'] === [],
      'a picture cell keeps the layers whose measures it shows, an emptied one loses them');
$sized = plate_clean(['pages' => [['root' => ['t' => 'cell']]], 'notePt' => 200], []);
$unsized = plate_clean(['pages' => [['root' => ['t' => 'cell']]]], []);
check($sized['notePt'] === 72 && $unsized['notePt'] === null, 'an older plate\'s one size for its writing is a number in points, or none');
$large = plate_node(['t' => 'cell', 'pic' => 'photo:1', 'notePt' => '14'], 0, $insetPictures, $cells0);
$gone  = plate_node(['t' => 'cell', 'pic' => 'photo:9', 'notePt' => 14], 0, $insetPictures, $cells0);
check($large['notePt'] === 14 && !array_key_exists('notePt', $gone) && !array_key_exists('notePt', $noted)
      && plate_inset(['cell' => ['pic' => 'photo:1', 'notePt' => 14]], $insetPictures)['cell']['notePt'] === 14,
    'a picture\'s writing has its own size, in an inset too; unset or without a picture the cell says nothing of it');
$lying = plate_node(['t' => 'cell', 'pic' => null, 'items' => [['kind' => 'inset', 'x' => .1, 'y' => .2, 'w' => .3, 'h' => .3, 'cell' => ['pic' => 'photo:1']]]], 0, $insetPictures, $cells0);
check($lying['pic'] === null && count($lying['items']) === 1 && $lying['items'][0]['x'] === .1, 'what lay on a picture stays where it was once the picture is taken away');
check(plate_inset(['cell' => ['pic' => 'photo:9']], $insetPictures) === null
      && plate_inset(['cell' => ['block' => ['kind' => 'row', 'layer' => 'Asci', 'crop' => 'Spitzen']]], $insetPictures)['cell']['block']['crop'] === 'Spitzen',
    'an inset of a picture the find no longer has goes; one of a row of cutouts stays');
$look = plate_block(['kind' => 'row', 'layer' => 'Sporen', 'air' => 250, 'gap' => 1.5, 'gapColor' => '#000000', 'pad' => 99]);
check($look['air'] === 250 && $look['gap'] === 1.5 && $look['gapColor'] === '#000000' && $look['pad'] === 10.0
      && plate_block(['kind' => 'row', 'layer' => 'Sporen', 'air' => 50])['air'] === null,
    'a row keeps its own air, lines, colour and margin, each in its range; an air out of range follows the photo window');
// A cutout row may stand larger than its cut, down to half of it (22.11.2026); a spore row may not.
check(plate_block(['kind' => 'row', 'layer' => 'Sporen', 'crop' => 'Spitzen', 'air' => 60])['air'] === 60
      && plate_block(['kind' => 'row', 'layer' => 'Sporen', 'crop' => 'Spitzen', 'air' => 40])['air'] === null
      && plate_block(['kind' => 'row', 'layer' => 'Sporen', 'air' => 60])['air'] === null,
    'a cutout row keeps an air down to 50 %, a measured row only from 100 %');
check($blocks[0]['items'][0]['lines'] === ['range', 'mean'] && $blocks[0]['items'][0]['name'] === true,
    'a values text keeps the lines it knows, in their own order, and its name in front');
check($blocks[1]['block'] === null, 'a block of a kind nobody knows is dropped');
// The length along the bend or straight (07.10.2026): the plate's own
// choice where it made one, else none — then the photo window's.
check($blocks[0]['items'][0]['straight'] === null
      && plate_block(['kind' => 'plot', 'layer' => 'Sporen', 'straight' => true])['straight'] === true
      && plate_block(['kind' => 'plot', 'layer' => 'Sporen', 'straight' => 'ja'])['straight'] === null
      && !array_key_exists('straight', plate_block(['kind' => 'row', 'layer' => 'Sporen', 'straight' => true])),
    'a values text and a distribution keep their own length reading or none; a row has none to keep');
// The soft ground (28.11.2026): kept for a distribution, white for anything unknown.
check(plate_block(['kind' => 'plot', 'layer' => 'Sporen', 'ground' => 'soft'])['ground'] === 'soft'
      && plate_block(['kind' => 'plot', 'layer' => 'Sporen', 'ground' => 'pink'])['ground'] === 'white'
      && in_array('soft', PLATE_GROUNDS, true),
    'a distribution and words on a picture may stand on a soft ground');
// A pulled width, its alignment and the soft ground's strength (28.11.2026;
// since 05.12.2026 5 to 100 in whole per cent, it was 10 to 300 in fives).
$box = plate_item_box(['w' => 1.7, 'align' => 'center', 'softBlur' => 7.4]);
check($box === ['w' => 1.0, 'h' => null, 'align' => 'center', 'valign' => 'top', 'softBlur' => 7]
      && plate_item_box([]) === ['w' => null, 'h' => null, 'align' => 'left', 'valign' => 'top', 'softBlur' => 100]
      && plate_item_box(['h' => .25, 'valign' => 'bottom'])['h'] === .25
      && plate_item_box(['h' => .25, 'valign' => 'bottom'])['valign'] === 'bottom'
      && plate_item_box(['w' => 'breit', 'align' => 'justify', 'softBlur' => 2])['softBlur'] === 5
      && plate_block(['kind' => 'plot', 'layer' => 'Sporen', 'softBlur' => 400])['softBlur'] === 100
      && plate_writing(['bar' => 6, 'med' => 'stark', 'label' => 150, 'x' => 3], 'softBlur') === ['bar' => 6],
    'a text\'s pulled width into the cell, its alignment left unless asked, every soft ground\'s strength 5–100 %');
// A grey ground (01.01.2027): its darkness in fives; the writing's colour where chosen, on white, grey and black alike.
check(plate_shade(['ground' => 'grey', 'shade' => 47, 'shadeInk' => 'white']) === ['shade' => 45, 'shadeInk' => 'white']
      && plate_shade(['ground' => 'grey', 'shade' => 400, 'shadeInk' => 'grün']) === ['shade' => 95]
      && plate_shade(['ground' => 'grey']) === ['shade' => 50]
      && plate_shade(['ground' => 'white', 'shade' => 40]) === []
      && plate_shade(['ground' => 'white', 'shade' => 40, 'shadeInk' => 'white']) === ['shadeInk' => 'white']
      && plate_shade(['ground' => 'soft', 'shadeInk' => 'white']) === []
      && array_slice(plate_details(['ground' => 'grey', 'shade' => 30, 'frame' => true], true), -2) === ['frame' => true, 'shade' => 30]
      && array_slice(plate_block(['kind' => 'plot', 'layer' => 'Sporen', 'ground' => 'grey', 'shade' => 30]), -1) === ['shade' => 30]
      && plate_hand_clean(['plot' => ['ground' => 'grey', 'shade' => 30], 'info' => ['ground' => 'grey', 'shade' => 60, 'shadeInk' => 'black'], 'values' => ['ground' => 'black', 'shade' => 60, 'shadeInk' => 'black']])
         === ['info' => ['ground' => 'grey', 'shade' => 60, 'shadeInk' => 'black'], 'values' => ['ground' => 'black', 'shadeInk' => 'black'], 'plot' => ['ground' => 'grey', 'shade' => 30]],
    'a grey ground keeps its tone, every paper the writing chosen on it, in the plate and in the hand');
// A text's own frame (01.01.2027): kept where ticked, absent otherwise — in the plate and in the hand.
check(plate_item_box(['frame' => true])['frame'] === true && !array_key_exists('frame', plate_item_box(['frame' => false])) && !array_key_exists('frame', plate_item_box(['frame' => 'ja']))
      && plate_details(['frame' => true], true)['frame'] === true && !array_key_exists('frame', plate_details(['frame' => true], false))
      && plate_hand_clean(['values' => ['frame' => true], 'info' => ['frame' => false]]) === ['values' => ['frame' => true]],
    'a text on a picture keeps its frame, a tile of details has none');
// A row of cutouts by its name alone (29.11.2026), an older row read as its layer's cutouts are.
$cropNode = (object) ['t' => 'cell', 'block' => (object) ['kind' => 'row', 'layer' => 'Asci', 'crop' => '']];
check(plate_crop_name((object) ['layer' => 'Asci', 'crop' => 'Spitzen']) === 'Spitzen'
      && plate_crop_name((object) ['layer' => 'Asci', 'crop' => '']) === 'Asci'
      && plate_crop_name((object) ['layer' => 'Ausschnitte', 'crop' => '']) === ''
      && plate_crop_name((object) ['layer' => 'Beschriftung', 'crop' => '']) === ''
      && plate_crop_rename_node($cropNode, 'Ausschnitte', 'Asci', 'Ascusspitzen')
      && $cropNode->block->layer === 'Ausschnitte' && $cropNode->block->crop === 'Ascusspitzen'
      && !plate_crop_rename_node($cropNode, 'Ausschnitte', 'Asci', 'X'),
    'a cutout row is known by its name; an unnamed old one by its layer, renamed into „Ausschnitte"');
// A series of measures renamed, or no longer the only one of its label (29.12.2026) — the same cases as tests/measureseries.mjs.
$seriesPage = static fn(): object => json_decode(json_encode(['t' => 'split', 'kids' => [
    ['t' => 'cell', 'block' => ['kind' => 'row', 'layer' => 'Sporen', 'mark' => null, 'part' => null, 'crop' => null], 'items' => [
        ['kind' => 'values', 'layer' => 'Sporen', 'mark' => ''], ['kind' => 'inset', 'cell' => ['t' => 'cell', 'block' => ['kind' => 'plot', 'layer' => 'Sporen', 'mark' => 'large']]]]],
    ['t' => 'cell', 'pic' => 'photo:1', 'block' => null, 'notes' => ['Beschriftung'], 'measures' => ['Sporen', "Asci\nlarge"], 'labelMarks' => ['large'], 'items' => []],
    ['t' => 'cell', 'block' => ['kind' => 'row', 'layer' => 'Ausschnitte', 'crop' => 'Sporen'], 'items' => []],
]]));
$seriesFrom = ['layer' => 'Sporen', 'mark' => ''];
$seriesTo = ['layer' => 'Sporen', 'mark' => 'without Perispor'];
$sp = $seriesPage();
check(plate_series_follow($sp, $seriesFrom, $seriesTo, true)
      && $sp->kids[0]->block->mark === 'without Perispor' && $sp->kids[0]->items[0]->mark === 'without Perispor'
      && $sp->kids[0]->items[1]->cell->block->mark === 'large'
      && $sp->kids[1]->measures === ["Sporen\nwithout Perispor", "Asci\nlarge"] && $sp->kids[1]->notes === ['Beschriftung']
      && $sp->kids[2]->block->crop === 'Sporen',
    'the only series renamed: a row of the whole label, the unnamed values and the picture\'s tick follow, another mark and the cutouts stay');
$sp = $seriesPage();
check(plate_series_follow($sp, $seriesFrom, $seriesTo, false)
      && $sp->kids[0]->block->mark === null && $sp->kids[0]->items[0]->mark === 'without Perispor' && $sp->kids[1]->measures[0] === 'Sporen',
    'one of several renamed: what shows the whole label goes on showing all of it');
$sp = $seriesPage();
check(plate_series_follow($sp, $seriesFrom, $seriesFrom, true)
      && $sp->kids[0]->block->mark === '' && $sp->kids[1]->measures[0] === "Sporen\n="
      && !plate_series_follow($sp, $seriesFrom, $seriesFrom, true),
    'a second series beside the only one: „all of it" becomes „this one", and once is enough');
$sp = $seriesPage();
check(plate_series_follow($sp, ['layer' => 'Sporen', 'mark' => 'large'], ['layer' => 'Sporen', 'mark' => '=Macrospores'], false)
      && $sp->kids[0]->items[1]->cell->block->mark === '=Macrospores' && $sp->kids[1]->labelMarks === ['large', '=Macrospores'],
    'an inset\'s block follows, and the bracket behind a picture\'s name gets the new word beside the old');
// The last of one kind left its series, the series goes on („Gehört zu: …", 01.01.2027) — the same cases.
$kindPage = static fn(): object => json_decode(json_encode(['t' => 'split', 'kids' => [
    ['t' => 'cell', 'labelMarks' => ['large', 'Keimporus'], 'block' => ['kind' => 'row', 'layer' => 'Sporen', 'mark' => 'large', 'part' => 'Keimporus', 'crop' => null], 'items' => [
        ['kind' => 'values', 'layer' => 'Sporen', 'mark' => 'large', 'lines' => ['range', 'part:Keimporus']], ['kind' => 'plot', 'layer' => 'Sporen', 'mark' => null, 'part' => 'Keimporus']]],
    ['t' => 'cell', 'block' => ['kind' => 'plot', 'layer' => 'Sporen', 'mark' => 'large', 'part' => null], 'items' => []],
    ['t' => 'cell', 'pic' => 'photo:1', 'block' => null, 'notes' => [], 'measures' => ["Sporen\nlarge"], 'labelMarks' => ['large'], 'items' => []],
]]));
$kindsNow = static fn(object $p): array => [$p->kids[0]->block->mark, $p->kids[0]->items[0]->mark, $p->kids[0]->items[1]->mark, $p->kids[1]->block->mark,
    $p->kids[2]->measures[0], $p->kids[0]->labelMarks, $p->kids[2]->labelMarks];
$kindFrom = ['layer' => 'Sporen', 'mark' => 'large'];
$kindTo = ['layer' => 'Sporen', 'mark' => 'small'];
$kp = $kindPage();
check(plate_series_follow($kp, $kindFrom, $kindTo, false, 'Keimporus')
      && $kindsNow($kp) === ['small', 'large', null, 'large', "Sporen\nlarge", ['large', 'Keimporus', 'small'], ['large']],
    'the last germ pore left: its row follows, the spores\' curve, the numbers and the picture stay');
$kp = $kindPage();
check(plate_series_follow($kp, $kindFrom, $kindTo, false, '')
      && $kindsNow($kp) === ['large', 'small', null, 'small', "Sporen\nlarge", ['large', 'Keimporus'], ['large']],
    'the last spore left: curve and numbers follow, the germ pore\'s row stays');
$kp = $kindPage();
check(plate_series_follow($kp, $kindFrom, ['layer' => 'Konidien', 'mark' => ''], true, 'Keimporus')
      && [$kp->kids[0]->block->layer, $kp->kids[0]->items[1]->layer, $kp->kids[0]->items[1]->mark, $kp->kids[1]->block->layer] === ['Konidien', 'Konidien', '', 'Sporen'],
    'into another label, and none of its kind left: what shows all of the label follows too');
// The last line of a part measure renamed (01.01.2027) — the same cases as tests/measureseries.mjs.
$partPage = static fn(): object => json_decode(json_encode(['t' => 'split', 'kids' => [
    ['t' => 'cell', 'labelMarks' => ['large', 'Keimporus'], 'block' => ['kind' => 'row', 'layer' => 'Sporen', 'mark' => null, 'part' => 'Keimporus', 'crop' => null], 'items' => [
        ['kind' => 'values', 'layer' => 'Sporen', 'mark' => 'large', 'lines' => ['range', 'part:Keimporus', 'part:Apikulus']],
        ['kind' => 'inset', 'cell' => ['t' => 'cell', 'block' => ['kind' => 'plot', 'layer' => 'Sporen', 'mark' => '', 'part' => 'Keimporus']]]]],
    ['t' => 'cell', 'labelMarks' => ['Keimporus'], 'block' => ['kind' => 'row', 'layer' => 'Asci', 'mark' => null, 'part' => 'Keimporus'], 'items' => []],
    ['t' => 'cell', 'block' => ['kind' => 'row', 'layer' => 'Sporen', 'mark' => '', 'part' => null], 'items' => []],
]]));
$partsNow = static fn(object $p): array => [$p->kids[0]->block->part, $p->kids[0]->items[1]->cell->block->part,
    array_slice($p->kids[0]->items[0]->lines, 1), $p->kids[1]->block->part, $p->kids[2]->block->part];
$pp = $partPage();
check(plate_part_follow($pp, 'Sporen', '', 'Keimporus', 'Porus', true)
      && $partsNow($pp) === ['Porus', 'Porus', ['part:Porus', 'part:Apikulus'], 'Keimporus', null]
      && $pp->kids[0]->labelMarks === ['large', 'Porus'] && $pp->kids[1]->labelMarks === ['Keimporus'],
    'the last line of a part in the layer renamed: the series\' own, what shows all of the layer, a text that borrowed it and the label\'s word follow, another layer stays');
$pp = $partPage();
check(plate_part_follow($pp, 'Sporen', '', 'Keimporus', 'Porus', false)
      && $partsNow($pp) === ['Keimporus', 'Porus', ['part:Keimporus', 'part:Apikulus'], 'Keimporus', null],
    'another series still holds it: only the series\' own follows');
$pp = $partPage();
check(plate_part_follow($pp, 'Sporen', 'large', 'Keimporus', 'Apikulus', false)
      && $partsNow($pp) === ['Keimporus', 'Keimporus', ['part:Apikulus'], 'Keimporus', null]
      && !plate_part_follow($pp, 'Sporen', '', 'Ornament', 'Porus', true),
    'joined into a part the text shows already it stands there once; a part no plate shows changes nothing');
// Which of the layer's measures (07.10.2026): all, the unmarked, or one mark.
check($blocks[0]['items'][0]['mark'] === null
      && plate_block(['kind' => 'row', 'layer' => 'Pleurozystiden', 'mark' => ' Chrysozystide '])['mark'] === 'Chrysozystide'
      && plate_block(['kind' => 'plot', 'layer' => 'Pleurozystiden', 'mark' => ''])['mark'] === ''
      && plate_block(['kind' => 'plot', 'layer' => 'Pleurozystiden', 'mark' => 3])['mark'] === null,
    'a values text and every block show all, the unmarked or one mark — anything else is all');
// Part measures (07.10.2026): a block names its part, a values text ticks parts among its lines.
check(plate_block(['kind' => 'plot', 'layer' => 'Sporen', 'part' => ' Keimporus '])['part'] === 'Keimporus'
      && plate_block(['kind' => 'row', 'layer' => 'Sporen', 'part' => ''])['part'] === null,
    'a block keeps the part measure it shows, or none');
check(plate_value_lines(['part:Keimporus', 'mean', 'part:Keimporus', 'range', 'part:', 'nonsense', 7])
      === ['range', 'mean', 'part:Keimporus'],
    'a values text keeps its lines in their order and each part once after them');
// What a values text leaves out (01.01.2027) — and what the next one of the layer starts with.
$leaving = static fn(mixed $without): array => plate_clean(['pages' => [['root' => ['t' => 'cell', 'info' => ['fields' => ['name']],
    'items' => [['kind' => 'values', 'layer' => 'Basidien', 'lines' => ['mean'], 'without' => $without]]]]]], [])['pages'][0]['root']['items'][0];
check($leaving(['ratio', 'nonsense', 'q', 7])['without'] === ['q', 'ratio'] && !isset($leaving([])['without']) && !isset($leaving('q')['without']),
    'a values text keeps what it leaves out, and says nothing where that is nothing');
check(plate_hand_clean(['values' => ['without' => ['Basidien' => ['q', 'nonsense'], 'hebeloma' => [], 'Lamellen' => ['count', 'lamellulae']]]])['values']['without']
      === ['Basidien' => ['q'], 'hebeloma' => [], 'Lamellen' => ['count', 'lamellulae']] && !isset(plate_hand_clean(['values' => ['without' => []]])['values']['without']),
    'the hand keeps it per layer, and „nothing" too');
check($leaving(['B/M', 'range:parts', 'A/X'])['without'] === ['range:parts', 'B/M'],
    'and of a Hebeloma\'s cystidia the spans, averages and ratios it does not show');
check($blocks[2]['block'] === null && $blocks[2]['items'] === [],
    'a picture wins over a block; a values text without a layer is dropped');

check(refused(fn() => plate_clean(['pages' => []], $pictures)) !== '', 'a plate without a page is refused');
check(refused(fn() => plate_clean(['pages' => array_fill(0, 7, ['root' => ['t' => 'cell']])], $pictures)) === 'Eine Tafel hat höchstens 6 Seiten.',
    'seven pages are refused with a sentence');
$many = ['t' => 'split', 'dir' => 'row', 'kids' => array_fill(0, 41, ['t' => 'cell'])];
check(refused(fn() => plate_clean(['pages' => [['root' => $many]]], $pictures)) === 'Eine Seite hat höchstens 40 Kacheln.',
    'forty-one cells on a page are refused');
$deep = ['t' => 'cell'];
for ($i = 0; $i < 12; $i++) {
    $deep = ['t' => 'split', 'dir' => 'row', 'kids' => [$deep, ['t' => 'cell']]];
}
check(refused(fn() => plate_clean(['pages' => [['root' => $deep]]], $pictures)) !== '', 'a tree twelve splits deep is refused');
check(refused(fn() => plate_clean(['pages' => [['root' => ['t' => 'split', 'kids' => [['t' => 'cell']]]]]], $pictures)) !== '',
    'a split with one child is refused — it would be a cell');

// THE SOFT GROUND, a tick for all three since 20.11.2026 (plateparts.js, softWanted):
// the bar's true and a medium's or label's false are kept, nothing else.
check(plate_writing(['bar' => true, 'med' => false, 'label' => 'ja'], 'soft') === ['bar' => true, 'med' => false],
    'soft keeps true and false per piece, drops a word');
check(plate_writing(true, 'soft') === ['bar' => true, 'med' => true, 'label' => true],
    'the one bool of the first build still counts for all three');
check(plate_writing(['bar' => false, 'med' => 'white'], 'ink') === ['med' => 'white'],
    'ink keeps only black or white');

if (!plates_ready($pdo)) {
    echo "\n  (migration 0155 not applied — who may do what is not tested)\n";
    echo $failed === 0 ? "\nAll good.\n" : "\n$failed check(s) failed.\n";
    exit($failed === 0 ? 0 : 1);
}

echo "\nWho\n";
$users = [];
foreach (['Holder', 'Mitbesitzer', 'Fremder'] as $name) {
    $pdo->prepare("INSERT INTO map_users (email, password_hash, first_name, last_name, role, created_at)
                   VALUES (?, '', 'PRUEF', ?, 'user', NOW())")
        ->execute(['pruef-tafel-' . strtolower($name) . '@pruefung.local', $name]);
    $users[$name] = (int) $pdo->lastInsertId();
}
['Holder' => $holder, 'Mitbesitzer' => $co, 'Fremder' => $stranger] = $users;
$pdo->prepare('INSERT INTO map_points (user_id, lat, lon, title, created_at, updated_at) VALUES (?, 50.1, 8.6, "Boletus edulis", NOW(), NOW())')
    ->execute([$holder]);
$find = (int) $pdo->lastInsertId();
try {
    $pdo->prepare('INSERT INTO map_photos (user_id, point_id, filename, width, height, created_at) VALUES (?, ?, "a.jpg", 1600, 1200, NOW())')
        ->execute([$holder, $find]);
    $holderPhoto = 'photo:' . (int) $pdo->lastInsertId();
    $pdo->prepare('INSERT INTO map_cloud_files (user_id, point_id, provider, fileid, name, uploaded_at) VALUES (?, ?, "pcloud", "77", "b.jpg", NOW())')
        ->execute([$co, $find]);
    $coPicture = 'cloud:' . (int) $pdo->lastInsertId();
    $pdo->prepare('INSERT INTO map_point_owners (point_id, user_id) VALUES (?, ?)')->execute([$find, $co]);

    $layout = ['pages' => [['root' => ['t' => 'split', 'dir' => 'row', 'sizes' => [1, 1],
        'kids' => [['t' => 'cell', 'pic' => $holderPhoto], ['t' => 'cell', 'pic' => $coPicture]]]]]];
    check(plate_pictures($pdo, $find) === [$holderPhoto => true, $coPicture => true], 'the find\'s pictures: the holder\'s photo and the co-owner\'s recording');

    $mine = plate_save($pdo, $holder, $find, null, $layout);
    check($mine['mine'] && $mine['maker'] === 'PRUEF Holder'
          && array_column($mine['layout']['pages'][0]['root']['kids'], 'pic') === [$holderPhoto, $coPicture],
        'the holder makes a plate with his photo and the co-owner\'s recording');
    check(refused(fn() => plate_save($pdo, $holder, $find, null, $layout)) === 'Du hast an diesem Fund schon eine Tafel.',
        'one plate per person and find: the holder makes no second one');
    check(refused(fn() => plate_save($pdo, $stranger, $find, null, $layout)) !== '', 'a stranger makes none');

    // EACH CO-OWNER HIS OWN — with the pictures of the whole circle.
    $theirs = plate_save($pdo, $co, $find, null, $layout);
    check($theirs['user_id'] === $co && $theirs['mine'] && $theirs['may_edit'], 'the co-owner makes his own plate beside it');
    check(refused(fn() => plate_save($pdo, $co, $find, $mine['id'], $layout)) !== '', 'the co-owner does not change the holder\'s plate');

    $layout['gutter'] = 1.5;
    $changed = plate_save($pdo, $holder, $find, $mine['id'], $layout, $mine['updated_at']);
    check($changed['id'] === $mine['id'] && $changed['layout']['gutter'] === 1.5, 'the maker changes his own');

    // The same plate open on two devices: the older one does not overwrite the newer.
    $pdo->prepare('UPDATE map_plates SET updated_at = updated_at + INTERVAL 7 SECOND WHERE id = ?')->execute([$mine['id']]);
    check(str_starts_with(refused(fn() => plate_save($pdo, $holder, $find, $mine['id'], $layout, $changed['updated_at'])), 'Die Tafel wurde inzwischen'),
        'a save from an older version is refused instead of overwriting the newer one');
    check(refused(fn() => plate_save($pdo, $holder, $find, $mine['id'], $layout, $changed['updated_at'])) !== ''
        && (function () use ($pdo, $holder, $find, $mine, $layout, $changed) {
            try { plate_save($pdo, $holder, $find, $mine['id'], $layout, $changed['updated_at']); } catch (PlateConflict) { return true; }
            return false;
        })(), 'the refusal is a PlateConflict, which the API answers with 409 and the editor asks about');
    $layout['gutter'] = 2.5;
    $kept = plate_save($pdo, $holder, $find, $mine['id'], $layout, $changed['updated_at'], true);
    check($kept['layout']['gutter'] === 2.5, '„Den Stand hier behalten" (force) overwrites the newer version');
    $layout['gutter'] = 1.5;

    $seen = plates_for_point($pdo, $co, $find);
    check(count($seen) === 2 && $seen[0]['id'] === $theirs['id'] && $seen[0]['may_edit'] && !$seen[1]['may_edit'],
        'the co-owner sees both, his own first and his alone to work on');
    check(plates_for_point($pdo, $stranger, $find) === [], 'the stranger sees none');

    check(!plate_delete($pdo, $holder, $theirs['id']), 'the holder does not delete the co-owner\'s plate');
    check(plate_delete($pdo, $co, $theirs['id']) && count(plates_for_point($pdo, $holder, $find)) === 1, 'its maker does');

    $pdo->prepare('DELETE FROM map_cloud_files WHERE point_id = ?')->execute([$find]);
    $after = plate_save($pdo, $holder, $find, $mine['id'], $layout);
    check(array_column($after['layout']['pages'][0]['root']['kids'], 'pic') === [$holderPhoto, null],
        'a recording deleted meanwhile leaves an empty cell when the plate is saved again');
} finally {
    $pdo->prepare('DELETE FROM map_plates WHERE point_id = ?')->execute([$find]);
    $pdo->prepare('DELETE FROM map_point_owners WHERE point_id = ?')->execute([$find]);
    $pdo->prepare('DELETE FROM map_cloud_files WHERE point_id = ?')->execute([$find]);
    $pdo->prepare('DELETE FROM map_photos WHERE point_id = ?')->execute([$find]);
    $pdo->prepare('DELETE FROM map_points WHERE id = ?')->execute([$find]);
    foreach ($users as $id) {
        $pdo->prepare('DELETE FROM map_users WHERE id = ?')->execute([$id]);
    }
}

echo $failed === 0 ? "\nAll good.\n" : "\n$failed check(s) failed.\n";
exit($failed === 0 ? 0 : 1);
