/**
 * Tests what the plate's parts work out without a browser
 * (assets/js/plateparts.js) — for now the empty end of a row's last line
 * and the plain colour it takes (20.12.2026: „den allgemeinen Hintergrund
 * ermitteln der anderen Ausschnitte … und das in dieser Farbe füllen").
 *
 *   node tests/plateparts.mjs
 *
 * The reading off the canvas (rowEdges) and the fill itself need a canvas
 * and are looked at in the browser; what can go wrong on paper is tested
 * here: WHICH colour counts as the common one, and WHERE the empty end
 * lies. And since 28.12.2026 whose photo a plate names, and where the name
 * stands beside bar, medium and label.
 */

// What the geometry measures its words with — half the size per letter, as good as any here.
globalThis.document ??= { createElement: () => ({ getContext: () => ({ font: '', measureText: (s) => ({ width: 50 * String(s).length }) }) }) };

import { commonColour, rowEnd, creditOf, pictureCredit, rowCredit, creditGeometry, rowStrips, pictureLabel, rowLabel, blockName, valuesRows, countKeysOf } from '../assets/js/plateparts.js';

let failed = 0;
function check(b, what) {
    if (b) { console.log(`  ok    ${what}`); } else { failed++; console.log(`  FAILED: ${what}`); }
}

/** n pixels of one colour, as getImageData gives them. */
const px = (n, [r, g, b], a = 255) => {
    const d = new Uint8ClampedArray(n * 4);
    for (let i = 0; i < n; i++) d.set([r, g, b, a], i * 4);
    return d;
};
/** A ground with a little noise round its colour — every pixel within ±spread. */
const noisy = (n, [r, g, b], spread) => {
    const d = new Uint8ClampedArray(n * 4);
    for (let i = 0; i < n; i++) {
        const k = (i * 7919) % (2 * spread + 1) - spread;   // deterministic, no random in a test
        d.set([r + k, g - k, b + (k >> 1), 255], i * 4);
    }
    return d;
};
const near = (c, [r, g, b], by = 0) => c !== null
    && Math.abs(c[0] - r) <= by && Math.abs(c[1] - g) <= by && Math.abs(c[2] - b) <= by;

console.log('The colour most of the pixels share');
const GROUND = [201, 198, 186], SPORE = [96, 70, 44];
check(near(commonColour([px(600, GROUND)]), GROUND), 'one plain ground is its own colour');
check(near(commonColour([px(600, GROUND), px(250, SPORE)]), GROUND),
    'spores in the ring do not tint it — their mean with the ground would be a colour no frame shows');
check(near(commonColour([px(100, GROUND), px(100, SPORE), px(120, GROUND), px(90, SPORE), px(150, GROUND)]), GROUND),
    'it counts over all the runs, not run by run');
check(near(commonColour([noisy(900, GROUND, 6), px(300, SPORE)]), GROUND, 2),
    'a ground with sensor noise comes out at its middle');
// 127…129 lies across the wall between two colour cubes (128 is a multiple of 16).
check(near(commonColour([px(300, [127, 127, 127]), px(300, [129, 129, 129]), px(200, [20, 20, 20])]), [128, 128, 128], 1),
    'a ground lying across a cube\'s wall is not cut in half by it');
const MELZER = [214, 190, 120];
check(near(commonColour([px(500, GROUND), px(300, MELZER)]), GROUND),
    'two preparations in one row: the ground of the most pixels, not a tint between the two');
check(near(commonColour([px(300, GROUND), px(500, MELZER)]), MELZER), '… whichever of them that is');
check(near(commonColour([px(400, GROUND), px(900, [0, 0, 0], 0)]), GROUND),
    'pixels nothing was drawn on are not counted — else an unread strip would paint the end black');
check(commonColour([px(900, [0, 0, 0], 0)]) === null, 'nothing but undrawn pixels: no colour, the row\'s ground stays');
check(commonColour([]) === null && commonColour([px(5, GROUND)]) === null, 'no pixels, or a handful: no colour');
const got = commonColour([px(600, GROUND), px(250, SPORE)]);
check(Array.isArray(got) && got.length === 3 && got.every(Number.isInteger), 'three whole numbers, ready for rgb()');

console.log('\nWhere the empty end of the last line lies');
// Four columns, frames 50 × 40, lines of 2 between them, the grid 10 in from the left and 6 from the top.
const GEO = { cols: 4, fw: 50, fh: 40, gap: 2, x0: 10, y0: 6 };
check(rowEnd(GEO, 8) === null && rowEnd(GEO, 4) === null, 'a full last line has none');
check(rowEnd(GEO, 0) === null, 'nor has a row without pictures');
let end = rowEnd(GEO, 10);
check(end && end.x === 10 + 2 * 52 && end.y === 6 + 2 * 42 && end.h === 40, 'ten pictures in four columns: it begins at the third field of the third line');
check(end && end.x + end.w === 10 + 4 * 50 + 3 * 2, '… and ends at the grid\'s right edge');
check(end && end.w === 2 * 50 + 2, '… one area over both empty fields, the line between them included');
end = rowEnd(GEO, 3);
check(end && end.y === 6 && end.w === 50, 'three pictures: the one free field of the first line');
end = rowEnd({ ...GEO, cols: 1 }, 5);
check(end === null, 'a single column never has a free field');

console.log('\nWhose photo it is');
const ANNA = { id: 10, name: 'Anna Musterfrau' }, BEN = { id: 11, name: 'Ben Beispiel' };
const own = { author: 'Anna Musterfrau', author_id: 10 }, bens = { author: 'Ben Beispiel', author_id: 11 };
const as = (pic, maker) => ({ ...pic, ...creditOf(pic, maker) });
check(pictureCredit(as(own, ANNA)) === '' && pictureCredit(as(bens, ANNA)) === '© Ben Beispiel', 'the maker\'s own photo names nobody, a friend\'s names him in full');
check(pictureCredit(as(bens, BEN)) === '' && pictureCredit(as(own, BEN)) === '© Anna Musterfrau', 'on Ben\'s plate it is the other way round — the maker counts, not the viewer');
check(pictureCredit(as({ author: 'Carla Test', author_id: null }, ANNA)) === '© Carla Test', 'somebody named at the upload, without an account, is named');
check(pictureCredit(as({ author: 'Anna Musterfrau', author_id: null }, ANNA)) === '', '… unless it is the maker\'s own name');
check(pictureCredit(as({ author: 'ben@demo.local', author_id: 11 }, ANNA)) === '' && pictureCredit(as({ author: null, author_id: 11 }, ANNA)) === '', 'an e-mail address is never written on a plate, nor a missing name');
const rowOf = (...pics) => pics.map(p => ({ obj: as(p, ANNA) }));
check(rowCredit(rowOf(own, own)) === '' && rowCredit(rowOf(own, bens, own)) === '© Anna Musterfrau, Ben Beispiel', 'a row names everybody once one of its photos is somebody else\'s, each once');

const at = (cell, bar, med, lab) => creditGeometry(cell, 100, 80, 1, '© Ben', bar, med, lab);
check(at({ credit: 'off' }) === null && at({}) === null && creditGeometry({ credit: 'tr' }, 100, 80, 1, '', null, null, null) === null, 'no corner or no name: nothing to draw');
const alone = at({ credit: 'tr' });
check(alone && alone.y === 1.5 && Math.abs(alone.x + alone.w - (100 - 2.6)) < 1e-9, 'alone it stands in its corner at the others\' distance from the edge');
const label = { y: 70, h: 3.3 }, bar = { y: 74, boxH: 4 };
check(at({ credit: 'br', bar: 'br', label: 'br' }, bar, null, label).y < label.y - 3.3 + 1e-9, 'sharing the corner it lies beyond bar and label, over neither');
check(at({ credit: 'br', bar: 'bl', label: 'tl' }, bar, null, label).y === alone.y + 80 - 3 - 3.3, '… and at the edge where they stand elsewhere');
const strips = (cell) => rowStrips(cell, 1, 'KOH', 'Sporen', false, '© Ben');
const none = strips({ bar: 'off', med: 'off', label: 'bl', labelLine: true, credit: 'br' });
const both = strips({ bar: 'off', med: 'off', label: 'bl', labelLine: true, credit: 'br', creditLine: true });
check(none.at.credit === undefined && both.at.credit?.side === 'b' && both.at.credit.off > both.at.label.off && both.bottom > none.bottom, 'in a line of its own it takes a strip beyond the label\'s, and the row gives up its height');

console.log('\nA series in the label (29.12.2026): one phrase, no brackets');
const labelled = (title, marks, short = false) => pictureLabel({ title, measures: marks.map(([label, mark]) => ({ type: 'rect', label, mark })) },
    { labelShort: short, labelMarks: marks.map(([, mark]) => mark) });
for (const [title, marks, shown, short] of [
    ['Sporen', [], 'Spores'],
    ['Sporen', [['Sporen', '=Spores without perispore']], 'Spores without perispore'],
    ['Sporen', [['Sporen', '=mature spores']], 'mature spores'],
    ['Sporen', [['Sporen', '=Spores with perispore'], ['Sporen', '=Spores without perispore']], 'Spores with perispore, Spores without perispore'],
    ['Sporen', [['Asci', '=Asci large']], 'Spores, Asci large'],
    ['Hymenium', [['Sporen', '=Spores large']], 'Hymenium, Spores large'],
    ['Cheilozystiden', [['Cheilozystiden', '=Cheilocystidia with crystals']], 'Cheilocystidia with crystals', true],
    ['Cheilozystiden', [['Zystiden', '=Lamprozystiden']], 'Cheilocystidia, Lamprocystidia'],
    ['Sporen', [['Sporen', 'without perispore']], 'Spores without perispore'],
    ['Cheilozystiden', [['Cheilozystiden', 'Lamprozystide']], 'Cheilo · Lamprocystidium', true],
]) { const got = labelled(title, marks, short); check(got === shown, `„${shown}"${got === shown ? '' : ` — got „${got}"`}`); }
const namedRow = (d, ticked = []) => rowLabel({ layer: 'Sporen', ...d }, [], { labelMarks: ticked });
check(namedRow({ mark: '=Spores without perispore' }) === 'Spores without perispore', 'a row by the name of its series');
check(namedRow({ mark: 'without perispore' }, ['without perispore']) === 'Spores without perispore', '… of before too');
check(namedRow({ mark: '=Spores large', part: 'Keimporus' }, ['Keimporus']).startsWith('Spores large · '), 'its part behind a dot');
check(blockName({ layer: 'Sporen', mark: '=Spores large' }) === 'Spores large', 'the tile says the same');

console.log('\nWhat a values text leaves out (01.01.2027)');
const textOf = (d, rows, pics = null) => valuesRows({ layer: 'Basidien', lines: ['range', 'qn', 'mean'], name: false, ...d }, rows, pics).map(r => r.map(x => x.s).join(''));
const basidia = [[30, 8], [34, 9], [32, 10]].map(([L, B]) => ({ L, B, Q: L / B }));
const withQ = textOf({}, basidia), noQ = textOf({ without: ['q'] }, basidia);
check(withQ[1].startsWith('Q = ') && withQ[2].includes('Q ≈') && noQ.length === 3 && !noQ.join().includes('Q'), `Q goes from every line: ${noQ.join(' | ')}`);
check(noQ[1] === 'N = 3' && noQ[2] === withQ[2].split(' · ')[0], 'the count and the plain average stay');
check(!textOf({ without: ['q'] }, basidia.slice(0, 1)).join().includes('Q'), 'a single one too');
const cap = { type: 'sector', label: 'Lamellen', points: [[1000, 1000], [1400, 1000], [1000, 1400]], arc: [0, 90], count: [[1, 1], [2, 2]], lamellulae: [[3, 3], [4, 4], [5, 5]] };
const capPics = new Map([['c1', { measures: [cap], scale: null }]]);
const counted = (without) => textOf({ layer: 'Lamellen', without }, [], capPics);
check(countKeysOf(capPics, 'Lamellen').join() === 'count,lamellulae,ratio', 'a cap offers its two counts and the ratio');
check(counted([]).length === 3 && counted(['count', 'lamellulae']).join() === 'L/l ≈ 1 : 1,5' && counted(['ratio']).length === 2, `the ratio alone, or the counts alone: ${counted([]).join(' | ')}`);

console.log(failed === 0 ? '\nAll good.' : `\n${failed} check(s) failed.`);
process.exit(failed === 0 ? 0 : 1);
