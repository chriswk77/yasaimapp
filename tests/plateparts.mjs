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

import { CYSTID_SHOWS, framePast } from '../assets/js/measurestats.js';
import { tileMiddle, tileTextAt, tileWidth, besideMiddle, catchHeld, stayPut, styleShown, findShown, commonColour, rowEnd, creditOf, pictureCredit, rowCredit, creditGeometry, rowStrips, pictureLabel, rowLabel, blockName, valuesRows, countKeysOf, insetFrame, textFrame, pageMargin, PAGE_EDGES, kidEdges, cellCorners, boxCorners, cornersInside, roundPath, rimPath, paperPath, frameSides, insetContent, paperOf, paperUnder, contrastOf, blockPlotInner, plotEvenSize, plotIsEven, insetBoxOn, isBoxed, joinBoxes, frameOut, itemPad, typeAir, LABEL_AIR, WORDS_EDGE, catchLine, barGeometry, mediaGeometry, labelGeometry, BOX_PAD_X, BOX_PAD_Y } from '../assets/js/plateparts.js';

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
const nearly = (a, b) => Math.abs(a - b) < 1e-9;
check(alone && nearly(alone.y, 1.5) && nearly(alone.x + alone.w, 100 - 2.6), 'alone it stands in its corner at the others\' distance from the edge');
/* ONE LINE FOR ALL WORDS AND THE BAR, to what one SEES (01.01.2027) */
const foot = (g) => g.y + g.h - LABEL_AIR.b * g.font, top = (g) => g.y + LABEL_AIR.t * g.font;
const bars = { b: barGeometry({ bar: 'br' }, 100, 80, 1, 1), t: barGeometry({ bar: 'tl' }, 100, 80, 1, 1) };
const meds = ['tl', 'bl'].map(med => mediaGeometry({ med }, 100, 80, 1, 'KOH', null)), labs = ['tr', 'br'].map(label => labelGeometry({ label }, 100, 80, 1, 'Sporen', null, null));
check([bars.b.y + bars.b.boxH, foot(meds[1]), foot(labs[1])].every(v => nearly(v, 80 - WORDS_EDGE.b)), 'below, the bar\'s line and the words\' feet stand on the line a text catches on');
check([top(meds[0]), top(labs[0]), top(alone)].every(v => nearly(v, WORDS_EDGE.t)) && nearly(meds[0].y, 1.5) && nearly(bars.t.y, 1.5), 'above, their capitals do — 1.5 mm from the edge with the line\'s air');
check(nearly(alone.font / 25.4 * 72, 8), 'their letters are 8 pt — a size a text can have');
const label = { y: 70, h: 3.3 }, bar = { y: 74, boxH: 4 };
check(at({ credit: 'br', bar: 'br', label: 'br' }, bar, null, label).y < label.y - alone.h + 1e-9, 'sharing the corner it lies beyond bar and label, over neither');
check(at({ credit: 'br', bar: 'bl', label: 'tl' }, bar, null, label).y === at({ credit: 'br' }).y, '… and at the edge where they stand elsewhere');
const strips = (cell) => rowStrips(cell, 1, 'KOH', 'Sporen', false, '© Ben');
const none = strips({ bar: 'off', med: 'off', label: 'bl', labelLine: true, credit: 'br' });
const both = strips({ bar: 'off', med: 'off', label: 'bl', labelLine: true, credit: 'br', creditLine: true });
check(none.at.credit === undefined && both.at.credit?.side === 'b' && both.at.credit.off > both.at.label.off && both.bottom > none.bottom, 'in a line of its own it takes a strip beyond the label\'s, and the row gives up its height');

console.log('\nWhat a moved side catches on (catchLine)');
const rim = { at: 0, rim: true }, margin = { at: 4 }, label4 = { at: 4, near: 30 }, photo5 = { at: 5, near: 10 };
const caught = (v, lines, twin = 3) => catchLine(v, lines, 6, twin)?.at ?? null;
check(caught(3, [rim, margin]) === 4 && caught(1, [rim, margin]) === 0 && caught(11, [rim, margin]) === null, 'the nearest line within reach, beyond it none');
check(caught(3, [rim, margin, photo5]) === 5, 'two lines the hand cannot tell apart: the photo beside it says which, not the margin');
check(caught(6, [rim, margin, { ...label4, near: 2 }, photo5]) === 4 && caught(3, [rim, margin, label4, photo5]) === 5, '… and between a label and a photo, the nearer of the two');
check(caught(3.9, [rim, margin, label4, photo5], .5) === 4 && caught(5.1, [rim, margin, label4, photo5], .5) === 5, 'zoomed in, where they part, the hand chooses');
check(caught(.5, [rim, { at: 2, near: 0 }]) === 0, 'the cell\'s edge gives way to no neighbour');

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

console.log('\nHebeloma\'s cystidia as a text (01.01.2027)');
const heb = [[40, 6, 4, 9], [60, 8, 4, 10]].map(([L, A, M, B]) => ({ L, B: null, Q: null, profile: 'hebeloma', parts: { L, A, M, B }, ratios: { 'A/M': A / M, 'A/B': A / B, 'B/M': B / M } }));
const hebRows = (without, rows = heb, lines = ['range', 'qn', 'mean']) => valuesRows({ layer: 'Cheilozystiden', lines, name: false, without }, rows).map(r => (r.gap ? '~ ' : '') + r.map(x => x.s).join(''));
const reads = (a, b, what) => check(a.join(' | ') === b.join(' | '), `${what}: ${a.join(' | ')}`);
const AVERAGES = ['Ø L 50 µm', 'Ø A 7 · M 4 · B 9,5 µm'], RATIOS = 'Q A/M ≈ 1,75 · A/B ≈ 0,73 · B/M ≈ 2,38';
reads(hebRows([]), ['L 40 – 60 µm', 'A 6 – 8 µm', 'M 4 µm', 'B 9 – 10 µm', 'N = 2', `~ ${AVERAGES[0]}`, AVERAGES[1], `~ ${RATIOS}`], 'three sections, the averages of A, M and B in one line');
reads(hebRows(['range:parts']), ['L 40 – 60 µm', 'N = 2', `~ ${AVERAGES[0]}`, AVERAGES[1], `~ ${RATIOS}`], 'without the spans of A, M and B');
reads(hebRows(['range:parts', 'range:L']), ['N = 2', ...AVERAGES, `~ ${RATIOS}`], 'without a span the count stands over the averages');
reads(hebRows(['range:parts', 'mean:L', 'A/B', 'B/M']), ['L 40 – 60 µm', 'N = 2', `~ ${AVERAGES[1]}`, '~ Q A/M ≈ 1,75'], 'one average and one ratio left out of it');
reads(hebRows([], heb, ['mean']), [...AVERAGES, `~ ${RATIOS}`], 'a line of every text unticked takes all of its own along');
reads(hebRows(['range:parts'], heb.slice(0, 1)), ['L 40 µm', 'A 6 · M 4 · B 9 µm', '~ Q A/M ≈ 1,5 · A/B ≈ 0,67 · B/M ≈ 2,25'], 'a single cystidium: its values, without the sign of an average');
check(hebRows([...CYSTID_SHOWS.range, ...CYSTID_SHOWS.mean], heb, ['range', 'mean']).length === 0, 'nothing ticked, nothing said');

console.log('\nThe middle of a details tile (01.01.2027)');
{
    const mm = 10, H = 8.89 * mm, info = { pt: 11 }, em = 11 * .3528 * mm, line = 1.3 * em, air = typeAir(1.3);
    const top = tileMiddle(info, H, line, mm), over = top + air.t * em, under = H - top - line + air.b * em;
    check(Math.abs(over - under) < .01 && Math.abs(over - 3.05 * mm) < .1, `as much paper over the capitals as under the feet: ${(over / mm).toFixed(2)} and ${(under / mm).toFixed(2)} mm`);
    check(tileMiddle(info, 3 * mm, line, mm) === 0, 'words higher than their tile begin at its top');
    // Two pixels to the millimetre: the margins' lines lie two pixels either side of the middle and used to take it in turns.
    const lines = [{ at: 0, rim: true }, { at: 4.2 }, { at: 6.4, near: 0, mid: true }, { at: 8.4 }];
    check([2.5, 4.2, 5, 6.4, 8.4, 12].every(v => catchLine(v, lines, 6, 3)?.mid) && catchLine(1, lines, 6, 3).rim, 'in a low tile the middle goes before the margins beside it, the edge stays');

    // And the edges: five places within thirty pixels were four too many (01.01.2027: „Er flattert hin und her").
    const low = [{ at: 0, rim: true }, { at: 6.3 }, { at: 12.5 }, { at: 18.9, rim: true }], high = [{ at: 0, rim: true }, { at: 6 }, { at: 90 }, { at: 96, rim: true }];
    check(besideMiddle(low, 9.4, 20).length === 1 && besideMiddle(low, 9.4, 20)[0].mid, 'a low tile has its middle and nothing else');
    check(besideMiddle(high, 48, 20).map(l => l.at).join() === '6,90,48', 'a high one its margins too, its edges never');
    check(besideMiddle(low, 9.4, 20, false).map(l => l.at).join() === '6.3,12.5' && besideMiddle(high, 48, 20, false).length === 3, 'a list keeps its margins, and has the middle where there is room for it');
    const place = besideMiddle(high, 48, 20);
    let held = null;
    const walk = [60, 53, 57, 59, 61, 57, 53].map(v => (held = catchHeld(held, v, place, 6, 3, 12))?.at ?? null);
    check(walk.join() === ',48,48,48,,,48', `caught within 6, held up to 12, and caught again only within 6: ${walk.join()}`);
    // A footer's line set flush with the label's margin: .4 mm inside the padding it kept falling in two.
    const at = tileTextAt({ x: (200 - 2.6 - 60) / 200, y: .1 }, 200 * mm, H, mm);
    check(tileWidth(at, 60 * mm) >= 60 * mm && tileWidth(at, 61 * mm) >= 61 * mm && tileWidth(at, 70 * mm) === at.width, 'words that reach the margin do not break, nor in the print that measures them wider; longer ones do as before');
    const fresh = tileTextAt({ x: null, y: null }, 200 * mm, H, mm);
    check(fresh.room === fresh.width, 'and nothing changes for words nobody moved');
}

console.log('\nWhat lies on a cell while its edge is pulled (02.01.2027)');
{
    // A photo 100 px wide, 60 px into a cell that began at 1000 and was 300 wide; the margin 8.
    const photo = { at: 1060, size: 100, gaps: [8, 8] }, at = (start, room, t = photo) => Object.values(stayPut(t, start, room)).map(v => Math.round(v * 10) / 10).join();
    check(at(1000, 300) === '60,100' && at(1000, 500) === '60,100' && at(1000, 200) === '60,100', 'it stays where it is and as large as it is, whether the cell grows or shrinks');
    check(at(960, 340) === '100,100' && at(1030, 270) === '30,100', 'on the page: where the cell begins elsewhere, its place in it changes instead');
    check(at(1000, 168) === '60,100' && at(1000, 150) === '42,100' && at(1060, 240) === '8,100', 'an edge that comes closer than the margin takes it along, from either side');
    check(at(1000, 100) === '8,84', 'and it grows narrower only where there is no room left');
    check(at(1000, 150, { ...photo, gaps: [8, 2] }) === '48,100', 'what stood closer to the edge than the margin keeps that');
    check(at(1000, 80, { ...photo, least: 100 }) === '0,100', 'words keep their width');
}

console.log('\nWhat a page takes from the account\'s style (02.01.2027)');
{
    const style = { line_color: '#000000', seam_color: '#ffffff', spore_air: { Sporen: 200, Asci: 150 }, straight_length: ['Sporen'], part_direction: {},
        photo_titles: ['Hauptmotiv'], plate: { corner: 0, text_pt: 10 }, export: { file_name: '{Motiv}' } };
    const same = (root, other, layout = {}) => JSON.stringify(styleShown(root, layout, style)) === JSON.stringify(styleShown(root, layout, { ...style, ...other }));
    const photo = { t: 'cell', pic: 'cloud:1', items: [] }, row = { t: 'cell', block: { kind: 'row', layer: 'Sporen' }, items: [] };
    const page = { t: 'split', kids: [photo, row] };
    check(same(page, { plate: { corner: 3, text_pt: 12 }, photo_titles: [], export: {} }), 'the hand for the next new plate, the names and the export are none of its business');
    check(!same(page, { spore_air: { Sporen: 250 } }) && same(page, { spore_air: { Sporen: 200, Asci: 250 } }), 'the air of its own row is, another layer\'s is not');
    check(same({ ...page, kids: [photo, { ...row, block: { ...row.block, air: 180 } }] }, { spore_air: {} }), 'nor the account\'s where the row has its own');
    check(!same(page, { straight_length: [] }), 'how its lengths are read');
    const noted = { ...photo, notes: ['Sporen'] };
    check(!same(noted, { line_color: '#ff0000' }) && same(photo, { line_color: '#ff0000' }), 'the lines\' colour only where measures are written on a photo');
    check(!same(noted, { plate: { text_pt: 12 } }) && same(noted, { plate: { text_pt: 12 } }, { notePt: 8 }), 'the writing\'s size only where the plate has none of its own');
    const set = (cell) => ({ ...photo, items: [{ kind: 'inset', cell }, { kind: 'values', layer: 'Asci' }] });
    check(!same(set(row), { spore_air: {} }) && !same(set(photo), { straight_length: ['Asci'] }), 'and what lies on a photo counts as well');
}

console.log('\nWhat a page shows of its find (02.01.2027)');
{
    const scale = { line: [[0, 0], [1000, 0]], um: 100, width: 1000, name: '40x', corner: 'br' };
    const spore = (x, more = {}) => ({ type: 'rect', label: 'Sporen', width: 1000, points: [[x, 100], [x, 200], [x - 30, 150], [x + 30, 150]], ...more });
    const find = (over = {}) => ({
        pics: new Map([
            ['a', { key: 'a', w: 1000, h: 800, scale, measures: [], title: 'Hauptmotiv', ...over.a }],
            ['b', { key: 'b', w: 1000, h: 800, scale, measures: [spore(200), { type: 'text', label: 'Beschriftung', width: 1000, points: [[5, 5]], text: 'Apex' }], ...over.b }],
            ['c', { key: 'c', w: 1000, h: 800, scale, measures: [], ...over.c }],
        ]),
        values: { species: 'Boletus edulis', note: 'nass', spore_print: 'ocker', spore_print_color: '#aa8800', keyings: [{ key_id: 7, book: 'Buch', key: 'A', path: '1a → 2b', remark: '' }], ...over.values }, style: {} });
    const cell = (more) => ({ t: 'cell', items: [], ...more });
    const says = (root, over) => JSON.stringify(findShown(root, find(over)).data), moved = (root, over) => says(root, over) !== says(root);
    const photo = cell({ pic: 'a' }), row = cell({ block: { kind: 'row', layer: 'Sporen' } }), plot = cell({ block: { kind: 'plot', layer: 'Sporen' } });
    const info = cell({ info: { fields: ['species', 'gap', 'spore_print'] } }), text = { ...photo, items: [{ kind: 'values', layer: 'Sporen', lines: ['range'] }] };

    check(!moved(photo, { values: { note: 'trocken' }, b: { measures: [] }, c: { scale: null } }), 'a page with one photo cares for no note, and for no other photo\'s measures');
    check(moved(photo, { a: { scale: { ...scale, um: 120 } } }) && !moved(photo, { a: { scale: { ...scale, name: '63x' } } }), 'its own photo\'s scale it does, not what the scale is called');
    check(!moved(info, { values: { note: 'trocken' } }) && moved(info, { values: { species: 'Boletus' } }) && moved(info, { values: { spore_print_color: '#000000' } }), 'the details it names, the spore print\'s colour with it');
    const keyed = { ...photo, items: [{ kind: 'keying', key_id: 7 }] };
    check(moved(keyed, { values: { keyings: [] } }) && !moved(photo, { values: { keyings: [] } }), 'a keying way where it stands');
    const more = { measures: [spore(200), spore(500)] };
    check([row, plot, text, { ...photo, items: [{ kind: 'inset', cell: row }] }].every(root => moved(root, { c: { measures: [spore(300)] } }) && moved(root, { b: more })), 'one more spore in a row, a distribution, a values text — on whichever photo');
    check([row, plot, text].every(root => !moved(root, { b: { measures: [spore(200), spore(500, { label: 'Asci' })] } })), 'another structure\'s is none of theirs');
    const series = (mark) => cell({ block: { kind: 'row', layer: 'Sporen', mark } });
    check(!moved(series(''), { b: { measures: [spore(200), spore(500, { mark: '=Große' })] } }) && moved(series('=Große'), { c: { measures: [spore(500, { mark: '=Große' })] } }), 'nor another series\'');
    const pore = { type: 'line', label: 'Sporen', part: 'Keimporus', width: 1000, points: [[0, 0], [20, 0]] };
    const named = { ...photo, items: [{ kind: 'values', layer: 'Sporen', mark: '=Große', lines: ['part:Keimporus'] }] };
    check(moved(named, { c: { measures: [pore] } }), 'an unnamed part measure speaks for a named series too');
    const noted = cell({ pic: 'b', notes: ['Beschriftung'] });
    check(!moved(noted, { b: { measures: [find().pics.get('b').measures[1]] } }) && moved(noted, { b: { measures: [spore(200)] } }), 'on a photo only the layers ticked there');
    const marked = cell({ pic: 'b', label: 'tl', labelMarks: ['=Große'] });
    check(moved(marked, { b: { measures: [spore(200, { mark: '=Große' })] } }) && !moved(marked, { b: more }), 'the series written beside its name');
    const hand = { measures: [spore(200.04, { mark: '', mirror: null, angle: 0 }), find().pics.get('b').measures[1]] };
    check(!moved(row, { b: hand }) && moved(row, { b: { measures: [spore(200.1)] } }), 'a measure just drawn reads as it comes back from the server');
    const seen = (root) => [...findShown(root, find()).photos].join();
    check(seen(photo) === 'a' && seen(row) === 'b' && seen(plot) === '' && seen({ t: 'split', kids: [photo, row] }) === 'a,b', 'the photos one sees: a distribution shows none');
}

console.log('\nA tile past its picture\'s edge (framePast, 02.01.2027)');
{
    const img = { naturalWidth: 1000, naturalHeight: 800 }, past = (x, y, turn = 0, zoom = 1) => framePast(img, x, y, { W: 100, H: 200 }, zoom, turn);
    check(!past(500, 400) && !past(52, 400) && past(50, 400) && past(40, 400), 'upright: half its width from the side');
    check(past(52, 400, Math.PI / 2) && !past(102, 400, Math.PI / 2), 'lying: half its height');
    check(!past(500, 102) && past(500, 99) && past(960, 400) && past(500, 720), 'every side is asked');
    check(past(150, 400, 0, .25) && !past(150, 400, 0, .5), 'drawn smaller, it shows more of the picture');
}

console.log('\nThe frame inside its box (01.01.2027)');
const MM = 10, fine = { gutter: .6, gutterColor: '#000000' }, same = (a, b) => Math.abs(a - b) < 1e-9;
const framed = insetContent({ x: .1, y: .1, w: .4, h: .4 }, 1000, 1000, insetFrame(fine, MM), MM);
check(framed.frame === 6 && framed.x === 106 && framed.y === 106 && same(framed.w, 388) && same(framed.h, 388), 'the content is the box less the frame, on all four sides');
const bare = insetContent({ x: .1, y: .1, w: .4, h: .4, frame: false }, 1000, 1000, insetFrame(fine, MM), MM);
check(bare.frame === 0 && bare.x === 100 && bare.w === 400, 'without one it is the box: the edges stand where they stood');
const corner = frameSides(0, 600, 400, 400, 1000, 1000, 6, MM);
check(corner.l === 0 && corner.b === 0 && corner.t === 6 && corner.r === 6, 'no frame on a side that lies on the cell\'s edge');
check(insetContent({ x: .1, y: .1, w: .4, h: .4 }, 1000, 1000, insetFrame({ gutter: 0 }, MM), MM).frame === 0 && textFrame({ gutter: 0 }, MM).w === 6, 'a page without lines: no frame for an inset, the fine one for a text');
const pads = (item, gutter = .6) => itemPad(item, MM, textFrame({ gutter }, MM));
check(pads({ ground: 'none' }).join() === '0,0' && pads({ ground: 'white' }).join() === [BOX_PAD_X * MM, BOX_PAD_Y * MM].join(), 'bare words have no paper, a ground gives them some');
check(pads({ ground: 'white', frame: true }).join() === pads({ ground: 'white' }).join() && pads({ ground: 'none', frame: true }).join() === pads({ ground: 'white' }).join(), 'the fine frame stands in that paper and moves no word');
check(pads({ ground: 'white', frame: true }, 1.5).every((p, i) => p > 15 + [7, 3][i]), 'a broad one leaves air before the words');
check(same(typeAir(1.25).t, .2555) && same(typeAir(1.25).b, .2785) && same(typeAir(1.25).t + .716 + typeAir(1.25).b, 1.25), 'the air of a line: over the capitals, under the feet');

console.log('\nThings set edge to edge share one frame (joinBoxes)');
const at4 = (l, t, r, b, rim = 6, words = false) => ({ l, t, r, b, rim, words });
const shares = (boxes) => joinBoxes(boxes, MM).map(j => j.share);
const pair = shares([at4(100, 100, 300, 300), at4(300, 100, 500, 300)]);
check(pair[0].r === .5 && pair[1].l === .5 && pair[0].l === 1 && pair[1].r === 1 && pair[0].t === 1, 'two photos of one size: the line stands on their common edge, the outer sides keep theirs');
const two = { x: .1, y: .1, w: .2, h: .2 }, next = { x: .3, y: .1, w: .2, h: .2 }, rim6 = insetFrame(fine, MM);
const [c1, c2] = joinBoxes([two, next].map(i => insetBoxOn(i, 1000, 1000, rim6)), MM).map((j, i) => insetContent([two, next][i], 1000, 1000, rim6, MM, j));
check(same(c2.x - (c1.x + c1.w), 6) && same(c1.w, c2.w) && c1.frame === 6, `between them one line as wide as any (${c2.x - c1.x - c1.w}), and both show equally much`);
const tall = shares([at4(100, 100, 300, 500), at4(300, 100, 500, 300), at4(300, 300, 500, 500)]);
check(tall[0].r === 1 && tall[1].l === 0 && tall[2].l === 0 && tall[1].b === .5 && tall[2].t === .5, 'a tall one beside two: its frame is the line, its edge stays where it is');
const grid = shares([at4(0, 0, 200, 200), at4(200, 0, 400, 200), at4(0, 200, 200, 400), at4(200, 200, 400, 400)]);
check(grid[0].r === .5 && grid[0].b === .5 && grid[3].l === .5 && grid[3].t === .5, 'four in a square: one cross');
check(shares([at4(100, 100, 300, 300), at4(300, 100, 500, 300, 0)])[0].r === 1, 'beside one without a frame the whole line stays in its own');
check(shares([at4(100, 100, 300, 300), at4(326, 100, 500, 300)]).every(s => s.r === 1 && s.l === 1) && shares([at4(100, 100, 300, 300), at4(300, 300, 500, 500)]).every(s => Object.values(s).every(v => v === 1)), 'at a distance, or only corner to corner, nothing is shared');
const loose = joinBoxes([at4(100, 100, 300.4, 300, 0), at4(300, 100, 500, 300, 0)], MM);
check(loose[1].l === loose[0].r, 'a rounding between them is closed: both edges on one place');
const words = joinBoxes([at4(100, 100, 300, 300), at4(100, 303, 300, 380, 6, true)], MM);
check(words[1].share.t === .5 && words[1].t === 300 && frameOut({ l: 6, t: 3, r: 6, b: 6 }, words[1].share).t === 3, 'a framed text under a photo joins it too');
check(isBoxed({ kind: 'inset' }) && isBoxed({ kind: 'info', ground: 'white' }) && isBoxed({ kind: 'info', ground: 'none', frame: true }) && !isBoxed({ kind: 'info', ground: 'none' }) && !isBoxed(undefined), 'bare words have no edge to join');

console.log('\nRound corners (cellCorners, boxCorners)');
const two2 = { corner: 2 }, round = (layout, edges, w = 1000, h = 800) => cellCorners(layout, edges, w, h, MM).join();
const topLeft = kidEdges(kidEdges(PAGE_EDGES, 'col', 0, 2), 'row', 0, 2);
check(round({}, PAGE_EDGES) === '0,0,0,0' && round({ corner: 2, cornerEdge: 'margin' }, PAGE_EDGES) === '20,20,20,20', 'a plate without them is square, one with a margin round all about');
check(round(two2, PAGE_EDGES) === '0,0,0,0' && round(two2, topLeft) === '0,20,20,20' && round({ corner: 2, cornerEdge: 'round' }, topLeft) === '0,20,20,20', 'without a margin only the paper\'s own corners stay square');
check(topLeft.l && topLeft.t && !topLeft.r && !topLeft.b && round({ corner: 2, cornerEdge: 'square' }, topLeft) === '0,0,20,0', 'square at the paper\'s edge: the top left tile keeps only its inner corner round');
check(round({ corner: 2, cornerEdge: 'square' }, { l: false, t: false, r: false, b: false }) === '20,20,20,20', 'a tile in the middle is round on all four');
check(round({ corner: 5, cornerEdge: 'margin' }, PAGE_EDGES, 900, 60) === '20,20,20,20', 'a flat footer takes a third of its height, no half circle');
check(pageMargin({ corner: 2, cornerEdge: 'margin', gutter: 1.5 }) === 1.5 && pageMargin({ corner: 2, cornerEdge: 'margin', gutter: 0 }) === .6
    && pageMargin({ corner: 2, cornerEdge: 'round', gutter: 1.5 }) === 0 && pageMargin({ corner: 2, cornerEdge: 'square', gutter: 1.5 }) === 0 && pageMargin({ cornerEdge: 'margin', gutter: 1.5 }) === 0, 'the margin is a line wide, and only where the corners are round');
const turned = (boxes, layout = two2) => joinBoxes(boxes, MM).map(j => boxCorners(layout, j, 1000, 1000, MM).map(Number).join());
check(turned([at4(100, 100, 300, 300)])[0] === '20,20,20,20' && turned([at4(0, 100, 200, 300)])[0] === '0,20,20,0', 'a thing alone is round, but not where it lies on the cell\'s edge');
check(turned([at4(100, 100, 300, 300), at4(300, 100, 500, 300), at4(100, 300, 300, 500), at4(300, 300, 500, 500)]).join(' ') === '20,0,0,0 0,20,0,0 0,0,0,20 0,0,20,0', 'four in a square: the block\'s own four corners');
check(turned([at4(100, 100, 500, 300), at4(200, 300, 400, 400)]).join(' ') === '20,20,20,20 0,0,20,20', 'a text under the middle of a photo: the photo keeps its corners, the text only its lower ones');
check(turned([at4(100, 100, 500, 300), at4(110, 300, 400, 400)])[0] === '20,20,20,0', 'one reaching nearly to the corner takes it: no notch between the two');
check(cornersInside([20, 20, 0, 4], 6).join() === '14,14,0,0', 'inside a frame the arcs keep one centre');
check(roundPath(0, 0, 100, 50, [0, 0, 0, 0]) === 'M0 0H100V50H0V0z' && roundPath(0, 0, 100, 50, [5, 0, 0, 0]) === 'M5 0H100V50H0V5A5 5 0 0 1 5 0z', 'square it is the plain box, a round corner one arc');
const ends = (path) => path.match(/-?[\d.]+/g).map(Number);
check(Math.min(...ends(paperPath(100, 100, 200, 100, [0, 0, 0, 0], { l: 6, t: 6, r: 6, b: 0 }))) === 103 && rimPath(100, 100, 200, 100, [20, 20, 20, 20], { l: 6, t: 6, r: 6, b: 6 }, 6, null).includes('A14 14'), 'a framed text\'s paper ends under its line');

console.log('\nThe paper from white to black (paperOf)');
const paper = (ground, shade, shadeInk) => paperOf({ ground, shade, shadeInk });
check(paper('white').fill === '#ffffff' && paper('white').ink === 'black' && paper('black').fill === '#000000' && paper('black').ink === 'white', 'white and black as ever, the writing the other one');
check(paperOf({ ground: 'none' }) === null && paperOf({ ground: 'soft' }) === null && paperUnder({ ground: 'soft' }).fill === '#ffffff', 'no ground and a soft one are no paper; where nothing lies beneath they are white');
check(paper('white', null, 'white').ink === 'white' && paper('grey', 20, 'white').ink === 'white' && paper('black', null, 'black').ink === 'black' && paper('white', null, 'grün').ink === 'black', 'on every paper the ink one chose');
check(paper('grey', 50).ink === 'black' && paper('grey', 50, 'white').ink === 'white' && paper('grey', 55).ink === 'white' && paper('grey', 55, 'black').ink === 'black', 'by itself the better one');
const against = (shade, ink) => contrastOf(ink, paper('grey', shade).fill);
check([...Array(19)].every((_, i) => { const p = paper('grey', 5 + 5 * i); return against(p.shade, p.ink === 'white' ? '#ffffff' : '#000000') >= 4.4; }), 'the chosen-by-itself ink reads on every grey');
const cloud = [...Array(8)].map((_, i) => ({ L: 10 + i % 4, B: 5 + i % 3, Q: 2 }));
const inksOn = (ground, shade) => [...new Set(blockPlotInner({ kind: 'plot', spread: false, ground, shade }, cloud, 400, 300, 5).match(/#[0-9a-f]{3,6}\b/g))];
check(inksOn('white').sort().join() === '#2a7a4b,#555,#666' && inksOn('black').sort().join() === '#8cc8ff,#a8a8a8,#b8b8b8', 'a distribution on white and on black keeps its colours');
check([...Array(19)].every((_, i) => inksOn('grey', 5 + 5 * i).every(c => against(5 + 5 * i, c) >= 2.9)), 'on every grey its axes, dots and words read');
const veil = (ground, groundOpacity, shadeInk, shade) => [...new Set(blockPlotInner({ kind: 'plot', spread: false, ground, groundOpacity, shadeInk, shade }, cloud, 400, 300, 5).match(/#[0-9a-f]{3,6}\b/g))].sort().join();
check(veil('white', 10, 'white') === '#8cc8ff,#a8a8a8,#b8b8b8' && veil('black', 10, 'black') === '#2a7a4b,#555,#666', 'an ink chosen for the picture under a thin veil keeps its colours');
check(veil('grey', 100, 'white', 40).split(',').every(c => contrastOf(c, '#999999') >= 2.2 && c > '#a'), 'on a grey that covers, the chosen white ones go as far as they must');

console.log('\nA distribution with both axes in one scale (plotEvenSize, plotIsEven)');
const many = Array.from({ length: 80 }, (_, i) => ({ L: 9 + 1.6 * Math.sin(i * 7.3) * Math.cos(i), B: 5 + .8 * Math.sin(i * 3.1) * Math.cos(i * 1.7) }));
const evenH = plotEvenSize({ kind: 'plot' }, many, 2, { width: 300 }), evenW = plotEvenSize({ kind: 'plot' }, many, 2, { height: evenH });
check(evenH > 60 && Math.abs(evenW - 300) < .01, 'the height for a width and the width for that height are one size');
check(plotIsEven({ kind: 'plot' }, many, 300, evenH, 2) && !plotIsEven({ kind: 'plot' }, many, 300, evenH + 8, 2) && !plotIsEven({ kind: 'plot' }, many, 300, evenH - 8, 2), 'there it is even, eight pixels off it is not');
check(!plotIsEven({ kind: 'plot', spread: false }, many, 300, evenH, 2), 'without the line under the cloud another size is the even one');
check(!plotIsEven({ kind: 'plot', part: 'x' }, many, 300, evenH, 2) && !plotIsEven({ kind: 'plot' }, many.slice(0, 1), 300, evenH, 2), 'a curve and a single dot have none');
// The core is looked for once, not at every step of the pull (measurestats.js, cloudCore): without that, 200 ms each.
const began = performance.now();
for (let w = 250; w < 300; w++) plotEvenSize({ kind: 'plot' }, many, 2, { width: w });
check(performance.now() - began < 1000, 'fifty steps of a pull with eighty spores take no second');

console.log(failed === 0 ? '\nAll good.' : `\n${failed} check(s) failed.`);
process.exit(failed === 0 ? 0 : 1);
