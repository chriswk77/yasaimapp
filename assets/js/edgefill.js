/**
 * The plate's rows past the picture's edge, filled (22.11.2026: „Einige
 * Reihen, Bildausschnitte, Messungen et cetera, stoßen ja an den Bildrand
 * … In der Tafel sähe es natürlich schöner aus, wenn diese hart
 * abgeschnittenen Bildkanten gefüllt wären … Aber nur für die Tafel", and
 * to the question switch or not: „Automatisch").
 *
 * A tile of a row (a spore, a part, a picture cutout) shows the picture
 * round its measure with some air. Where that air reaches past the
 * picture's edge there are no pixels, and the tile stood with a hard edge
 * and the row's ground behind it. Here the quick model of „Entfernen"
 * (inpaint.js, LaMa) fills exactly that part — never a pixel the picture
 * has: the fill is drawn clipped to what lies outside the picture, on top
 * of the picture drawn as always. The measured thing itself cannot reach
 * past the edge — it was clicked on the picture.
 *
 * ONLY ON THE PLATE. The photo window, the statistics' tiles and the
 * strip's small previews draw as before; nothing goes into the picture or
 * its edits.
 *
 * IN THE PICTURE'S PIXELS, NOT THE TILE'S. A patch is a square of the
 * picture round the measure's middle, its side rounded up to a few fixed
 * sizes (SIDES) — so a tile that grows or shrinks with the plate's layout
 * finds the patch it had and nothing is computed again. One per picture
 * element (a preview and the original are different pixels), kept for as
 * long as that element lives (WeakMap).
 *
 * AND ON THE DEVICE, since 27.12.2026 (edgeshelf.js says why there and not
 * in the cloud): a square is asked for there before the model is, so a page
 * loaded anew finds the fills of the last visit and the engine does not even
 * start. Which picture an element shows, edgeOf says.
 *
 * AN ORIGINAL IS KNOWN BY ITS NAME (edgeNamed, 26.12.2026). The printed
 * page loads an original anew for every drawing and lets it go, so by its
 * element it was a stranger each time and every edge of a row was computed
 * again — seconds per tile, for the same pixels. Reported that day: „Gerade
 * wurde sie gerendert, nach 2 Minuten."
 *
 * AUTOMATIC, BUT NEVER A DOWNLOAD FROM HERE: whoever has the model on the
 * device gets the fill; whoever has not sees the rows as before — this
 * file fetches nothing, 95 MB do not come because a plate was drawn.
 *
 * BUT IT SAYS SO, since 20.12.2026 („Es kann sein, dass vergessen wird,
 * das KI-Tool zu laden. Es also erst funktioniert mit dem Füllen, wenn ich
 * einmal im Bildbearbeitungsbereich das KI-Tool manuell geladen habe"):
 * until then the fill stayed away without a word on a device where
 * „Entfernen" had never been used, and nothing on the plate said why its
 * corners were white. edgePatch takes a `missing` callback and calls it
 * where a fill was WANTED and the model is not here; the plate's editor
 * answers with the question to load it (plates.js, edgeAsk). The print and
 * the read-only views pass none and stay silent. When the files arrive —
 * through that question, „Entfernen" or Offline-Daten — everything given
 * up for want of the model is forgotten (inpaint.onArrive) and the next
 * drawing asks again.
 *
 * Fills stand in the engine's one line (inpaint.fillPlanes), one after
 * the other.
 */

import * as inpaint from './inpaint.js';
import { shelfLay, shelfTake, signOf } from './edgeshelf.js';

/* The patch's side in picture pixels — the next of these at or above the
   circle the tile can reach. */
const SIDES = [64, 96, 128, 192, 256, 384, 512, 768, 1024, 1536, 2048];
/* The model's seam: the hole is widened this far into the picture (in the
   model's 512 square), so it blends into a band it painted itself; that
   band is never drawn — only what lies outside the picture is. */
const SEAM = 3;
// How far the fill reaches under the picture's edge, in picture pixels (patchMake).
const TUCK = 2;

/* img -> Map(key -> {canvas, x, y, side} | {waiting: Set<fn>, missing: Set<fn>} | {none: true, absent?: true}).
   `absent`: given up only because the model was not here — said again to
   every later caller that wants to know (edgePatch's `missing`), since
   the first to ask for a patch may have been a view that does not. */
let patches = new WeakMap();
/* The same for pictures that carry a name: name -> Map, the oldest name
   first. Bounded by the pixels it holds (NAMED_MAX, about a hundred
   megabytes); the oldest names go whole. */
let named = new Map();
let names = new WeakMap();       // img -> its name
const NAMED_MAX = 24e6;
/* NOT WHAT A PRINT IS ABOUT TO DRAW (01.01.2027). The print asks for every
   patch its row needs, waits for them and draws once. In a row whose patches
   together passed NAMED_MAX the last to come pushed the first out again, and
   the exported page showed white corners where the editor showed them filled —
   the editor draws again with every patch, the print does not. So it holds
   its pictures' names until it has drawn. name -> how many prints hold it. */
const held = new Map();
/** Keep these pictures' fills until the returned function is called. */
export function edgeHold(images) {
    const mine = [...new Set(images.map((img) => names.get(img)).filter((name) => name !== undefined))];
    for (const name of mine) held.set(name, (held.get(name) ?? 0) + 1);
    return () => {
        for (const name of mine.splice(0)) {
            if (held.get(name) > 1) held.set(name, held.get(name) - 1);
            else held.delete(name);
        }
        namedTrim();
    };
}
const pictures = new WeakMap();  // img -> the picture it shows, in whatever state (edgeOf)
/* PART OF A KEPT FILL'S ADDRESS: raise the number when patchMake asks the
   model differently, or what lies on the devices goes on being shown. A
   model exchanged says so by its bytes. */
const RECIPE = `1-${inpaint.TOTAL_BYTES}`;
let model = null;                // null: not asked yet; a promise of whether the files lie here
let here = null;                 // its answer once it came — for whoever cannot wait (edgeModelNow)

/* THE TOOL STOPPED ANSWERING (edgeFillsDone ran out of patience): for the
   rest of the visit the plate draws without it, instead of waiting for it
   again at every page. The next visit, or the files coming anew, tries again. */
let gaveUp = false;

inpaint.onRemove(() => {
    model = null;
    here = false;
});
/* The files have come: ask again whether they are here, and forget every
   „no fill" — a WeakMap cannot be emptied, so a new one takes its place.
   Patches already computed go with it; there are none, the model was away. */
inpaint.onArrive(() => {
    model = null;
    here = true;
    gaveUp = false;
    patches = new WeakMap();
    named = new Map();
});

/** Whether the quick model lies on this device — asked once per visit. */
function modelHere() {
    model ??= inpaint.stored().then((s) => s.complete, () => false).then((answer) => (here = answer));
    return model;
}

/**
 * WHETHER A PAGE DRAWN HERE GETS ITS EDGES FILLED — for the plate's kept
 * pages (plates.js, pageHash), which must tell a page drawn with the model
 * from one drawn without: the second is laid down again as soon as a
 * device that has the model sees it. `edgeModelNow` answers at once —
 * true, false, or null while nobody has asked yet —, `edgeModelAsked`
 * waits for the answer.
 */
export const edgeModelNow = () => (gaveUp ? false : here);
export const edgeModelAsked = () => (gaveUp ? Promise.resolve(false) : modelHere());

/**
 * Say which picture an element shows, in which state: two elements of one
 * name hold the same pixels, and share their fills.
 */
export function edgeNamed(img, name) {
    names.set(img, name);
}
/** Say which picture an element shows ('photo:12', 'cloud:34') — in what state does not matter, the kept fills see that themselves. */
export function edgeOf(img, picture) {
    if (picture) pictures.set(img, picture);
}
/** The patches of a picture — by its name where it has one, else by its element. */
function patchesOf(img) {
    const name = names.get(img);
    const store = name === undefined ? patches : named;
    const key = name ?? img;
    let mine = store.get(key);
    if (!mine) mine = new Map();
    else if (name === undefined) return mine;
    else named.delete(name);   // used now: it goes to the end of the line
    store.set(key, mine);
    return mine;
}
function namedTrim() {
    const size = (m) => [...m.values()].reduce((sum, e) => sum + (e.canvas ? e.side * e.side : 0), 0);
    let total = [...named.values()].reduce((sum, m) => sum + size(m), 0);
    for (const [name, m] of named) {
        if (total <= NAMED_MAX || named.size === 1) return;
        if (held.has(name)) continue;
        total -= size(m);
        named.delete(name);
    }
}

/**
 * The fill for the square of `img` round (cx, cy) that a tile reaching
 * `reach` picture pixels needs — or null: nothing is missing there, the
 * model is not here, or it is still being computed (then `ready` runs once
 * it is done, so the caller draws again). Synchronous, for a drawing that
 * cannot wait; `edgeFillsDone` waits for all that were asked.
 *
 * `missing` runs where a fill was wanted and the model is not on this
 * device — possibly on every drawing; whoever asks the user keeps count
 * himself.
 *
 * @returns {?{canvas: HTMLCanvasElement, x: number, y: number, side: number}}
 */
export function edgePatch(img, cx, cy, reach, ready = null, missing = null) {
    const nw = img.naturalWidth, nh = img.naturalHeight;
    if (!nw || !nh) return null;
    const want = 2 * reach;
    const side = SIDES.find((s) => s >= want) ?? Math.ceil(want);
    const x = Math.round(cx - side / 2), y = Math.round(cy - side / 2);
    // The whole square inside the picture: nothing to fill.
    if (x >= 0 && y >= 0 && x + side <= nw && y + side <= nh) return null;
    const mine = patchesOf(img);
    const key = `${x},${y},${side}`;
    const there = mine.get(key);
    if (there?.canvas) return there;
    /* `missing` ONLY WHERE THE TILE ITSELF REACHES PAST THE PICTURE. The
       square above is rounded up to the next of SIDES and crosses the edge
       long before the tile does; a question asked for it would come with
       no white corner on the page to explain it. The tile's corners lie on
       the circle of `reach` round its middle, so that circle is asked. */
    if (missing && cx - reach >= 0 && cy - reach >= 0 && cx + reach <= nw && cy + reach <= nh) missing = null;
    if (there?.none) {
        if (there.absent) missing?.();
        return null;
    }
    if (there?.waiting) {
        if (ready) there.waiting.add(ready);
        if (missing) there.missing.add(missing);
        return null;
    }
    if (gaveUp) return null;
    const entry = { waiting: new Set(ready ? [ready] : []), missing: new Set(missing ? [missing] : []) };
    mine.set(key, entry);
    entry.done = modelHere().then(async (here) => {
        if (!here) {
            mine.set(key, { none: true, absent: true });
            for (const fn of entry.missing) fn();
            return;
        }
        const patch = await patchMake(img, x, y, side);
        mine.set(key, patch ?? { none: true });
        namedTrim();
        if (patch) for (const fn of entry.waiting) fn();
    }).catch(() => { mine.set(key, { none: true }); });
    pending.set(entry.done, img);
    entry.done.finally(() => pending.delete(entry.done));
    return null;
}

const pending = new Map();   // a fill on its way -> the picture it is for
/* HOW LONG THE TOOL MAY BE SILENT, between one fill and the next: the first
   one starts the engine, and on a processor alone a square takes its time. */
const SILENT_MS = 90000;
/**
 * Wait for every fill asked for so far for these pictures — the printed
 * page draws once they are in; what the editor asked for its own drawing
 * is not its business. BUT NOT FOR EVER (26.12.2026): a graphics card that goes away
 * under the model answers nothing at all, no error either, and the page
 * waited behind it without end while the overview showed the one from
 * before. False where the tool fell silent; the page is then drawn without
 * what is missing, and the plate does without it for this visit (gaveUp).
 */
export async function edgeFillsDone(images) {
    const mine = new Set(images);
    while ([...pending.values()].some((img) => mine.has(img))) {
        let timer;
        // Any fill that comes is a sign of life: they stand in one line, and ours may be behind another's.
        const answered = await Promise.race([
            Promise.race([...pending.keys()]).then(() => true),
            new Promise((resolve) => { timer = setTimeout(() => resolve(false), SILENT_MS); }),
        ]);
        clearTimeout(timer);
        if (!answered) {
            gaveUp = true;
            pending.clear();
            return false;
        }
    }
    return true;
}

/** One patch: the square kept on the device, else out of the model — drawn only where the picture is not.
 *  Only with the model on the device — edgePatch has asked. */
async function patchMake(img, x, y, side) {
    const S = inpaint.SIDE;
    const nw = img.naturalWidth, nh = img.naturalHeight;
    const square = document.createElement('canvas');
    square.width = square.height = S;
    const sg = square.getContext('2d', { willReadFrequently: true });
    const k = S / side;
    // Only the part of the square that lies on the picture — the rest stays empty for the model.
    const ix0 = Math.max(0, x), iy0 = Math.max(0, y);
    const ix1 = Math.min(nw, x + side), iy1 = Math.min(nh, y + side);
    if (ix1 <= ix0 || iy1 <= iy0) return null;
    sg.drawImage(img, ix0, iy0, ix1 - ix0, iy1 - iy0, (ix0 - x) * k, (iy0 - y) * k, (ix1 - ix0) * k, (iy1 - iy0) * k);
    const image = sg.getImageData(0, 0, S, S);

    /* Back at the picture's scale, and only outside the picture — but
       reaching TUCK picture pixels under its edge: the picture is drawn
       turned and smoothed, its last row of pixels half transparent, and
       with the fill ending exactly there the row's ground shone through
       both as a fine light line along the edge. Under the picture the
       fill is never seen; the picture covers it. */
    const patchCut = () => {
        const canvas = document.createElement('canvas');
        canvas.width = canvas.height = side;
        const g = canvas.getContext('2d');
        const tuck = (a, b) => (a > b ? TUCK : 0);
        const ex0 = ix0 - x + tuck(ix0, x), ey0 = iy0 - y + tuck(iy0, y);
        const ex1 = ix1 - x - tuck(x + side, ix1), ey1 = iy1 - y - tuck(y + side, iy1);
        g.beginPath();
        g.rect(0, 0, side, side);
        if (ex1 > ex0 && ey1 > ey0) g.rect(ex0, ey0, ex1 - ex0, ey1 - ey0);
        g.clip('evenodd');
        g.imageSmoothingQuality = 'high';
        g.drawImage(square, 0, 0, side, side);
        return { canvas, x, y, side };
    };

    const picture = pictures.has(img) ? `${pictures.get(img)}/${RECIPE}` : null;
    const place = [x, y, side, nw, nh].join();
    const sign = picture && signOf(image);
    if (picture) {
        try {
            const kept = await shelfTake(picture, place, sign);
            if (kept) {
                const drawn = await createImageBitmap(kept);
                sg.clearRect(0, 0, S, S);
                sg.drawImage(drawn, 0, 0);
                drawn.close();
                return patchCut();
            }
        } catch { /* a kept one that cannot be read is computed again */ }
    }

    // The picture's rectangle in the model's square, shrunk by the seam.
    const px0 = (ix0 - x) * k + (ix0 > x ? SEAM : 0), py0 = (iy0 - y) * k + (iy0 > y ? SEAM : 0);
    const px1 = (ix1 - x) * k - (ix1 < x + side ? SEAM : 0), py1 = (iy1 - y) * k - (iy1 < y + side ? SEAM : 0);
    const hole = new Uint8Array(S * S);
    for (let j = 0; j < S; j++) {
        for (let i = 0; i < S; i++) {
            if (i + .5 < px0 || i + .5 > px1 || j + .5 < py0 || j + .5 > py1) hole[j * S + i] = 1;
        }
    }
    const filled = await inpaint.fill(image, hole);
    /* OPAQUE: the model gives colour only — where the square lay past the
       picture its pixels had none, and fill() keeps a pixel's own alpha. */
    for (let i = 3; i < filled.data.length; i += 4) filled.data[i] = 255;
    sg.putImageData(filled, 0, 0);
    const patch = patchCut();

    /* LAID DOWN FOR THE NEXT TIME — without the picture's own part of the
       square, which is most of it and stands in the picture. What stays
       reaches far enough under the edge that the drawing above, smoothed
       from it, comes out pixel for pixel the same. In the background: the
       plate waits for the fill, not for its keeping. */
    if (picture) {
        const under = (TUCK + 4) * k + 8;
        const cx0 = Math.ceil((ix0 - x) * k + (ix0 > x ? under : 0)), cy0 = Math.ceil((iy0 - y) * k + (iy0 > y ? under : 0));
        const cx1 = Math.floor((ix1 - x) * k - (ix1 < x + side ? under : 0)), cy1 = Math.floor((iy1 - y) * k - (iy1 < y + side ? under : 0));
        if (cx1 > cx0 && cy1 > cy0) sg.clearRect(cx0, cy0, cx1 - cx0, cy1 - cy0);
        square.toBlob((png) => { if (png) shelfLay(picture, place, sign, png).catch(() => {}); }, 'image/png');
    }
    return patch;
}
