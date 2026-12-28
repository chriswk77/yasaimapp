/**
 * Tests the grain of the places „Entfernen" filled (assets/js/grain.js).
 *
 *   node tests/grain.mjs
 *
 * WHAT IS TESTED HERE, and why exactly that:
 *
 *   The map is a picture that carries numbers, and it travels: into a PNG,
 *   into a cloud, back through a browser that may think of colours. So it
 *   must come back the same, and a value one step off must move a source
 *   by a hair and not across the picture.
 *
 *   No grain out of the hole. The source must lie clear of the place that
 *   is to go, or the removed branch comes back as its own texture.
 *
 *   The band is the picture's own. Read at the place itself it must give
 *   back exactly what the shrinking took — that is the whole promise —,
 *   and it must be silent where the drawing is no finer than the fill.
 */

import { grainPack, grainUnpack, grainMap, grainBand, grainNamed, grainWorth } from '../assets/js/grain.js';
import { sources } from '../assets/js/grainworker.js';

let failed = 0;
function check(b, what) {
    if (b) { console.log(`  ok    ${what}`); } else { failed++; console.log(`  FAILED: ${what}`); }
}

const N = 512;
let seed = 3;
const chance = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };

console.log('\nThe map as a picture');
const from = new Int32Array(N * N).fill(-1);
for (let i = 1000; i < 60000; i++) from[i] = (chance() * N * N) | 0;
from[7] = 0;
from[8] = N * N - 1;
const packed = grainPack(from);
check(grainUnpack(packed).every((v, i) => v === from[i]), 'every source comes back, the first and the last pixel too, and „none" stays none');
const bent = packed.map((v, i) => (i % 4 === 3 ? v : v + (i % 3) - 1));
const off = grainUnpack(bent);
let worst = 0;
for (let i = 1000; i < 60000; i++) worst = Math.max(worst, Math.abs(off[i] % N - from[i] % N), Math.abs(((off[i] / N) | 0) - ((from[i] / N) | 0)));
check(worst <= 2, `a colour one step off moves a source by two pixels at the most (${worst})`);
check(grainNamed('g0123456789abcdef') && !grainNamed('abcd1234ef567890'), 'a map is told from a patch by its name');
check(!grainWorth(512) && !grainWorth(600) && grainWorth(1000), 'a square of the model\'s own size needs none');

console.log('\nThe sources');
/* Left smooth, right rough, the same colour throughout; the hole lies in
   the right half. Only the roughness can tell where the grain belongs. */
const S = 1024, fine = new Uint8ClampedArray(S * S * 4), low = new Uint8ClampedArray(N * N * 4);
for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const v = 120 + (x > S / 2 ? ((x + y) & 1 ? 40 : -40) : 0);
    fine.set([v, v, v, 255], (y * S + x) * 4);
}
for (let i = 0; i < N * N; i++) low.set([120, 120, 120, 255], i * 4);
const hole = new Uint8Array(N * N);
for (let y = 200; y < 300; y++) for (let x = 340; x < 440; x++) hole[y * N + x] = 1;
const found = sources({ side: N, low, fill: low, hole, fine, w: S, h: S });
let inHole = 0, none = 0, rough = 0, count = 0, outside = 0;
for (let i = 0; i < N * N; i++) {
    if (!hole[i]) { if (found[i] >= 0) outside++; continue; }
    count++;
    if (found[i] < 0) { none++; continue; }
    if (hole[found[i]]) inHole++;
    if (found[i] % N > 258) rough++;
}
check(outside === 0 && none === 0, 'every pixel of the hole has a source, and no other pixel');
check(inHole === 0, 'no source lies in the hole');
check(rough / count > .95, `a rough place takes rough sources (${Math.round(rough / count * 100)} %)`);
hole.fill(1);
check(sources({ side: N, low, fill: low, hole, fine, w: S, h: S }).every((v) => v === -1), 'a hole without surroundings gets none, and nothing breaks');

console.log('\nThe band');
const W = 1280, T = new Uint8ClampedArray(W * W * 4);
for (let i = 0; i < W * W; i++) T.set([100 + chance() * 60, 90 + chance() * 60, 80 + chance() * 60, 255], i * 4);
const own = new Int32Array(N * N).fill(-1);
for (let y = 200; y < 260; y++) for (let x = 100; x < 180; x++) own[y * N + x] = y * N + x;
const band = grainBand(grainMap(own), T, W, W, 0, 0, W, W);
check(band.x <= 250 && band.y <= 500 && band.x + band.w >= 450 && band.y + band.h >= 650, 'it covers the hole and no more than its box');
/* Taken from itself, the band plus the shrunk picture is the picture: its
   mean is nothing, and it swings as much as the picture does. */
let mean = 0, swing = 0, there = 0;
for (let i = 0; i < band.data.length; i++) { mean += band.data[i]; swing += Math.abs(band.data[i]); }
mean /= band.data.length;
swing /= band.data.length;
for (let i = 0; i < band.data.length; i += 3) if (band.data[i] || band.data[i + 1] || band.data[i + 2]) there++;
check(Math.abs(mean) < .5, `it brightens and darkens nothing (${mean.toFixed(2)})`);
check(swing > 11 && swing < 16, `it carries the picture's own grain (${swing.toFixed(1)} of 15)`);
check(there / (band.w * band.h) > .95, 'and has no gaps');
const even = new Uint8ClampedArray(W * W * 4).fill(130);
check(grainBand(grainMap(own), even, W, W, 0, 0, W, W).data.every((v) => v === 0), 'an even picture has none');
check(grainBand(grainMap(own), T, W, W, 0, 0, 512, 512) === null, 'drawn no larger than the fill: nothing to add');
/* The viewer draws a part of the square (the input of the next place): a
   source outside it gives nothing, and nothing is read past the edge. */
const part = grainBand(grainMap(own), T.subarray(0, 300 * 600 * 4), 300, 600, 0, 0, W, W);
check(part && part.x + part.w <= 300 && part.y + part.h <= 600, 'a part of the square stays within itself');
check(grainBand(grainMap(new Int32Array(N * N).fill(-1)), T, W, W, 0, 0, W, W) === null, 'an empty map gives none');

console.log(failed ? `\n${failed} failed.` : '\nAll good.');
process.exit(failed ? 1 : 0);
