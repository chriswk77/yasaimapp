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
 * lies.
 */

import { commonColour, rowEnd } from '../assets/js/plateparts.js';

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

console.log(failed === 0 ? '\nAll good.' : `\n${failed} check(s) failed.`);
process.exit(failed === 0 ? 0 : 1);
