/**
 * Tests what an exported photo's file works out without a browser
 * (assets/js/photoexport.js, exportnotes.js): the scale bar's length and
 * place, where the measures and the writing lie on the file, and the names
 * of several files.
 *
 *   node tests/photoexport.mjs
 *
 * THE LENGTH IS THE POINT (29.12.2026). A bar that is wrong looks exactly
 * like a right one, and the file goes to people who cannot ask the
 * original: so the µm are reckoned by hand here, for the photo whole, made
 * smaller, cut, and calibrated on its preview. The same holds for a number
 * beside a spore: it is read off the FILE's pixels, so it is only right
 * while the way from the original to the file is.
 */

// @for assets/js/photoexport.js assets/js/exportmark.js assets/js/exportwindow.js assets/js/exportnotes.js assets/js/plateparts.js assets/js/plateannot.js assets/js/measuredraw.js

// What the geometry measures its words with — half the size per letter, as good as any here.
globalThis.document ??= {
    createElement: () => ({ getContext: () => ({ font: '', measureText: (s) => ({ width: 50 * String(s).length }) }) }),
    addEventListener() {}, getElementById: () => null, querySelector: () => null, querySelectorAll: () => [],
};
globalThis.window ??= globalThis;
globalThis.addEventListener ??= () => {};
globalThis.matchMedia ??= () => ({ matches: true, addEventListener() {} });
// api.js and originalcache.js read the page's address the moment they are loaded.
globalThis.START_DATA ??= { baseUrl: '' };
globalThis.location ??= { origin: 'http://localhost', href: 'http://localhost/', hash: '', search: '' };

const { exportBar, barKnown, drawnKnown, nameFree, photoExporter } = await import('../assets/js/photoexport.js');
const { exportName } = await import('../assets/js/exportwindow.js');
const { subjectWord, FILE_NAME_DEFAULT } = await import('../assets/js/exportmark.js');
const { exportNotes, measuresKnown, notesKnown, boxPoints } = await import('../assets/js/exportnotes.js');

let failed = 0;
function check(b, what) {
    if (b) { console.log(`  ok    ${what}`); } else { failed++; console.log(`  FAILED: ${what}`); }
}
/** The bar's words as µm. */
const um = (b) => { const [n, unit] = b.label.split(/\s/); return Number(n.replace(',', '.')) * (unit === 'mm' ? 1000 : 1); };
const near = (a, b) => Math.abs(a - b) < 1e-6 * Math.max(1, Math.abs(b));

console.log('The bar is as long as it says');
// 100 µm over 1000 px, drawn on the original of 4000 px: 0.1 µm a pixel.
const photo = { width: 4000, scale: { line: [[0, 0], [1000, 0]], um: 100, width: 4000, corner: 'br' } };
const whole = exportBar(photo, 4000, 4000, 4000, 3000);
check(near(whole.len * .1, um(whole)), `whole: ${whole.label} is ${whole.len} px`);
const small = exportBar(photo, 4000, 4000, 1000, 750);
check(near(small.len * .4, um(small)), `a quarter of the size: ${small.label} is ${small.len} px`);
check(um(small) === um(whole), 'made smaller, the bar says the same length');
const cut = exportBar(photo, 4000, 1000, 1000, 750);
check(near(cut.len * .1, um(cut)) && um(cut) < um(whole), `cut to a quarter of the width: ${cut.label} is ${cut.len} px`);
// The same photo calibrated on its preview of 2000 px: the line is half as long there.
const preview = { width: 4000, scale: { line: [[0, 0], [500, 0]], um: 100, width: 2000 } };
check(near(exportBar(preview, 4000, 4000, 4000, 3000).len, whole.len), 'calibrated on the preview: the same bar');
// The first day's calibrations name no width: they were drawn on the stored size.
const old = { width: 4000, scale: { line: [[0, 0], [1000, 0]], um: 100 } };
check(near(exportBar(old, 4000, 4000, 4000, 3000).len, whole.len), 'without a width of its own: the photo\'s');
check(whole.len >= .1 * 4000 && whole.len <= .25 * 4000, 'between a tenth and a quarter of the photo wide');

console.log('Where there is none');
check(exportBar({ width: 4000, scale: null }, 4000, 4000, 4000, 3000) === null && !barKnown({ scale: null }) && !barKnown(null), 'no scale, no bar');
check(barKnown(photo) && barKnown(old), 'a calibrated photo is known');
check(exportBar({ width: 4000, scale: { line: [[0, 0], [4000, 0]], um: .5 } }, 4000, 4000, 4000, 3000) === null, 'not one µm across the photo: none');

console.log('It stands in its corner, beyond the watermark');
const inside = (b, W, H) => b.x >= 0 && b.y >= 0 && b.x + b.len <= W && b.y + b.boxH <= H;
for (const corner of ['tl', 'tr', 'bl', 'br']) {
    const b = exportBar({ ...photo, scale: { ...photo.scale, corner } }, 4000, 4000, 1000, 750);
    check(inside(b, 1000, 750) && (corner[0] === 't') === (b.y < 375) && (corner[1] === 'l') === (b.x < 500), corner);
}
const apart = (b, m) => b.x + b.len <= m.x || m.x + m.w <= b.x || b.y + b.boxH <= m.y || m.y + m.h <= b.y;
const line = { x: 700, y: 710, w: 280, h: 25 }, logo = { x: 850, y: 640, w: 130, h: 60 };
const over = exportBar(photo, 4000, 4000, 1000, 750, { taken: [line] });
check(apart(over, line) && over.y < small.y && inside(over, 1000, 750), 'above the copyright line in the same corner');
const two = exportBar(photo, 4000, 4000, 1000, 750, { taken: [logo, line] });
check(apart(two, line) && apart(two, logo) && inside(two, 1000, 750), 'above line and logo');
check(exportBar(photo, 4000, 4000, 1000, 750, { taken: [{ x: 20, y: 710, w: 200, h: 25 }] }).y === small.y, 'a line in the other corner moves nothing');
check(exportBar(photo, 4000, 4000, 1000, 750, { taken: [{ x: 0, y: 0, w: 1000, h: 750 }] }).y === small.y, 'no room at all: it keeps its corner');

console.log('The file is called what its pattern says, and nothing twice');
/* The name that started it (29.12.2026): the recording's own name in the
   cloud holds species, day, place and number — {Motiv} is the subject alone. */
const find = { id: 7, title: 'Asco 1', found_at: '2026-12-24 11:00:00', country: 'DE', region: 'HES', municipality: 'Schwalbach am Taunus' };
const sporen = { id: 9, title: 'Sporen', name: 'Unbestimmt 2026-12-24 DE,HES, Schwalbach am Taunus 11 Sporen.jpg' };
const maker = photoExporter({ start: { user: { name: 'Anna' } }, measureStyle: {}, status() {} });
const called = (pattern, kind, subject) => exportName(pattern, maker.values({ kind, subject }, find, true), 'jpg');
const asked = '{Art} {Datum} {Ort} {Motiv}';
check(called(asked, 'cloud', sporen) === 'Asco 1 2026-12-24 DE,HES, Schwalbach am Taunus Sporen.jpg', called(asked, 'cloud', sporen));
check(called(asked, 'photo', { id: 3, title: 'Sporen' }) === called(asked, 'cloud', sporen), 'a voucher photo and a recording alike');
check(called(FILE_NAME_DEFAULT, 'cloud', sporen) === 'Asco 1 2026-12-24 Sporen bearbeitet.jpg', `never chosen: ${called(FILE_NAME_DEFAULT, 'cloud', sporen)}`);
check(called(asked, 'cloud', { ...sporen, title: null }).endsWith('Taunus Foto.jpg'), 'without a subject name: „Foto", not the file\'s name');
check(maker.values({ kind: 'cloud', subject: { ...sporen, title: null } }, find).Motiv === '', 'on the photo itself: nothing');
check(subjectWord('Sporen 10/100') === 'Sporen 10-100' && subjectWord('Hut 1.25') === 'Hut 1.25' && subjectWord('IMG_12.JPG') === 'IMG_12', 'a slash is a hyphen, a number keeps its dot');

console.log('No two files of one name');
const names = new Set();
check(nameFree('Sporen.jpg', names) === 'Sporen.jpg', 'the first as it is');
check(nameFree('Sporen.jpg', names) === 'Sporen 2.jpg' && nameFree('Sporen.jpg', names) === 'Sporen 3.jpg', 'then 2 and 3');
check(nameFree('sporen.JPG', names) === 'sporen 4.JPG', 'large and small letters are one name to a computer');
check(nameFree('Sporen 2.jpg', names) === 'Sporen 2 2.jpg', 'a name given on the way is taken too');

console.log('The measures lie where they were taken, and say what they said');
const N = { w: 4000, h: 3000 }, all = { measures: true, notes: true };
const same = (p, q, by = 1e-6) => Math.hypot(p[0] - q[0], p[1] - q[1]) <= by;
const of = (o, kind) => o.shapes.filter((s) => s.kind === kind);
const spore = { type: 'line', label: 'Sporen', points: [[1000, 1000], [1000, 1080]], width: 4000 };   // 80 px = 8 µm
const with_ = (...measures) => ({ ...photo, measures });
let o = exportNotes(with_(spore), N, {}, 4000, 3000, all);
check(same(of(o, 'stroke')[0].pts[0], [1000, 1000]) && same(of(o, 'stroke')[0].pts[1], [1000, 1080]), 'whole: the line where it was drawn');
check(of(o, 'label')[0].text === '8 µm', `whole: ${of(o, 'label')[0].text}`);
o = exportNotes(with_(spore), N, {}, 1000, 750, all);
check(same(of(o, 'stroke')[0].pts[1], [250, 270]) && of(o, 'label')[0].text === '8 µm', 'a quarter of the size: a quarter of the way, the same number');
o = exportNotes(with_({ ...spore, points: [[500, 500], [500, 540]], width: 2000 }), N, {}, 4000, 3000, all);
check(same(of(o, 'stroke')[0].pts[1], [1000, 1080]) && of(o, 'label')[0].text === '8 µm', 'measured on the preview: the same line');
// Cut to the 1000 × 1000 px round (1000, 1000), the file made half as large.
const cutTo = { geo: { crop: { x: .25, y: 1000 / 3000, w: .25, h: .25 } } };
o = exportNotes(with_(spore), N, cutTo, 500, 500, all);
check(same(of(o, 'stroke')[0].pts[0], [250, 250]) && same(of(o, 'stroke')[0].pts[1], [250, 290]) && of(o, 'label')[0].text === '8 µm', 'cut and shrunk');
// Turned by 90° the point (x, y) lies at (3000 - y, x).
o = exportNotes(with_(spore), N, { geo: { turn: 90 } }, 3000, 4000, all);
check(same(of(o, 'stroke')[0].pts[0], [2000, 1000], 1) && same(of(o, 'stroke')[0].pts[1], [1920, 1000], 1) && of(o, 'label')[0].text === '8 µm', 'turned');
check(Math.abs(of(o, 'label')[0].angle) < 1e-6, 'its number lies level there, on its feet');
o = exportNotes(with_(spore), N, { geo: { flip: 'h' } }, 4000, 3000, all);
check(same(of(o, 'stroke')[0].pts[0], [3000, 1000], 1) && of(o, 'label')[0].text === '8 µm', 'mirrored');
check(of(exportNotes({ width: 4000, scale: null, measures: [spore] }, N, {}, 4000, 3000, all), 'label').length === 0, 'without a scale: the line, no number');
const rect = { type: 'rect', label: 'Sporen', points: [[2000, 2000], [2100, 2000], [2050, 1980], [2050, 2020]], width: 4000 };
check(of(exportNotes(with_(rect), N, {}, 4000, 3000, all), 'label').map((l) => l.text).join() === '10 µm,4 µm', 'length and breadth of a rectangle');

console.log('What belongs there and what does not');
const text = { type: 'text', label: 'Beschriftung', points: [[100, 200]], text: 'Schnalle', size: 60, width: 4000 };
const arrow = { type: 'arrow', label: 'Beschriftung', points: [[100, 200], [300, 400]], width: 4000 };
const part = { ...spore, part: 'Stiel' }, crop = { type: 'crop', points: rect.points, width: 4000 };
const kinds = (want, ...m) => exportNotes(with_(...m), N, {}, 4000, 3000, want).shapes.map((s) => s.kind).join();
check(kinds({ measures: true }, spore, text, arrow) === 'stroke,label', 'measures alone');
check(kinds({ notes: true }, spore, text, arrow) === 'text,arrow', 'writing alone');
check(kinds(all, part, crop) === '' && !measuresKnown(with_(part, crop)), 'no part lines and no cutouts');
check(!notesKnown(with_({ ...text, text: ' ' })) && notesKnown(with_(text)) && !measuresKnown(with_(text)), 'an empty text is no writing');
check(JSON.stringify(drawnKnown([photo, with_(spore), with_(text), { scale: null, measures: [spore, arrow] }])) === '{"bar":3,"measures":2,"notes":2}', 'counted over several photos');

console.log('Letters, boxes and sectors');
const big = { ...text, size: 120, points: [[100, 500]] };
o = exportNotes(with_(text, big), N, {}, 2000, 1500, all);
check(near(of(o, 'text')[0].px, 30) && near(of(o, 'text')[1].px, 60), 'every text in the size it was written in');
check(near(of(exportNotes(with_(big), N, cutTo, 500, 500, all), 'text')[0].px, 60), 'on a cut photo too');
const box = { type: 'box', label: 'Poren', points: [[1000, 1000]], um: [20, 10], count: [[5, 2.5], [-10, -5]], width: 4000 };
o = exportNotes(with_(box), N, {}, 4000, 3000, all);
check(same(of(o, 'box')[0].corners[0], [900, 950]) && same(of(o, 'box')[0].corners[2], [1100, 1050]), 'a box of 20 × 10 µm is 200 × 100 px');
check(same(boxPoints(of(o, 'box')[0])[0], [1050, 1025]) && same(boxPoints(of(o, 'box')[0])[1], [900, 950]), 'its counted points stand in it');
check(/2/.test(of(o, 'box')[0].label.text.replace(/^20 × 10 µm/, '')), `and are named: ${of(o, 'box')[0].label.text}`);
check(!notesKnown({ width: 4000, scale: null, measures: [box] }), 'without a scale a box has no size and is left out');
const sector = { type: 'sector', label: 'Lamellen', points: [[1000, 1000], [1400, 1000], [1000, 1200]], arc: [10, 40], rim: [0, 200], stem: [900, 1000], count: [[1200, 1050]], width: 4000 };
let s = exportNotes(with_(sector), N, cutTo, 500, 500, all).sectors[0];
const seen = (q) => q.map((v) => v * s.across);
check(same(seen(s.m.points[0]), [250, 250]) && same(seen(s.m.stem), [200, 250]) && same(seen(s.m.count[0]), [350, 275]), 'a sector is cut along: middle, stem, points');
s = exportNotes(with_(sector), N, { geo: { flip: 'h' } }, 4000, 3000, all).sectors[0];
check(s.m.arc.join() === '-10,-40' && s.m.rim.join() === '0,-200' && same(s.m.stem, [3100, 1000], 1), 'mirrored: slice and rim run the other way');
check(near(exportNotes(with_({ ...sector, points: sector.points.map(([x, y]) => [x / 2, y / 2]), width: 2000 }), N, {}, 4000, 3000, all).sectors[0].across, 2), 'set on the preview: twice as far');

console.log('The numbers keep apart');
const crowd = Array.from({ length: 12 }, (_, i) => ({ ...rect, points: rect.points.map(([x, y]) => [x + i * 30, y + (i % 3) * 12]) }));
const labels = of(exportNotes(with_(...crowd), N, {}, 1600, 1200, all), 'label');
const half = (l) => [l.text.length * l.px * .5 / 2, l.px * .5];
let met = 0;
labels.forEach((a, i) => labels.slice(i + 1).forEach((b) => {
    if (Math.abs(a.angle) > 1 || Math.abs(b.angle) > 1) return;
    if (Math.abs(a.x - b.x) < half(a)[0] + half(b)[0] && Math.abs(a.y - b.y) < half(a)[1] + half(b)[1]) met++;
}));
check(labels.length === 24 && met === 0, `twelve spores side by side: ${labels.length} numbers, ${met} of them on one another`);

console.log(failed === 0 ? '\nAll good.' : `\n${failed} FAILED`);
process.exit(failed === 0 ? 0 : 1);
