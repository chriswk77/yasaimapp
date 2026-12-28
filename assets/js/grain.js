/**
 * „Entfernen" — THE GRAIN OF A FILLED PLACE (28.12.2026: „bau die Körnung
 * in ‚Entfernen' ein").
 *
 * THE FAULT IT MENDS. The model answers with 512 × 512 pixels. A branch
 * across the picture is a square of three thousand, so its fill is
 * enlarged six times: rightly composed and soft, a smooth band across
 * sharp wood. Giving the model more pixels was tried first and is WORSE —
 * at 1024 and beyond a large hole comes back as an even grey-brown mush,
 * the model cannot see across it any more (26 real things in real photos,
 * the same day). So was laying whole pieces of the photo into the hole:
 * blocks and smears.
 *
 * WHAT IT DOES. The fill stays exactly as it is. Added is only what the
 * shrinking had taken away — the finest band, photo minus the photo shrunk
 * to the model's size and enlarged again —, and it comes from the place in
 * the surroundings that looks most like the fill there. The composition
 * cannot change by it, and no model has to be fetched.
 *
 * WHAT IS KEPT IS THE MAP, NOT THE PIXELS: for each pixel of the hole, at
 * the model's 512 × 512, where its grain is taken from. The band itself is
 * read out of the picture on drawing, at whatever size it is drawn — so
 * the file in the cloud stays one more small PNG and not twenty megabytes,
 * and a thumbnail, smaller than the model's square, needs none of it.
 *
 *   grainFind(low, fill, hole, fine) -> the map as ImageData, or null
 *   grainRead(image)                 -> the map to draw with
 *   grainBand(…)                     -> the band of one piece
 */

/** The map's side: the model's (AI_SIDE in develop.js, inpaint.SIDE). */
const SIDE = 512;

/** Is there anything to add when a square of `size` pixels is filled with SIDE? Below, the fill is as sharp as the picture. */
export const grainWorth = (size) => size > SIDE * 1.2;

/* THE NAME SAYS WHICH IT IS. The maps lie in the cloud beside the patches,
   as PNGs of the same size under the same kind of name — nothing on the
   server had to learn a second kind of file. Patches are named in hex; a
   „g" in front marks a map. It has to be known on FETCHING: a map's
   colours are numbers and must be read as they stand, without the
   browser fitting them to the screen's colours. */
export const grainNamed = (id) => String(id).startsWith('g');

/* THE NUMBERS AS COLOURS, able to bear a little damage: red and green are
   the coordinates halved, so one step wrong is a source two pixels
   further on, which nobody sees; the two odd bits stand in blue with 64
   steps between them. No source: transparent. */
export function grainPack(from) {
    const data = new Uint8ClampedArray(SIDE * SIDE * 4);
    for (let i = 0; i < from.length; i++) {
        if (from[i] < 0) continue;
        const x = from[i] % SIDE, y = (from[i] / SIDE) | 0;
        data[i * 4] = x >> 1;
        data[i * 4 + 1] = y >> 1;
        data[i * 4 + 2] = 32 + 64 * ((x & 1) | ((y & 1) << 1));
        data[i * 4 + 3] = 255;
    }
    return data;
}

/** The colours back into sources: y * SIDE + x for each pixel, −1 for none. */
export function grainUnpack(data) {
    const from = new Int32Array(SIDE * SIDE);
    for (let i = 0; i < from.length; i++) {
        const odd = data[i * 4 + 2] >> 6;
        from[i] = data[i * 4 + 3] < 255 ? -1 : (data[i * 4 + 1] * 2 + (odd >> 1)) * SIDE + data[i * 4] * 2 + (odd & 1);
    }
    return from;
}

const read = new WeakMap();          // canvas or bitmap -> its sources and the box they fill
/** A map as fetched or just made (canvas, ImageBitmap), read once: { from, box: [x0, y0, x1, y1] }. */
export function grainRead(image) {
    let one = read.get(image);
    if (!one) {
        const c = document.createElement('canvas');
        c.width = c.height = SIDE;
        const ctx = c.getContext('2d', { willReadFrequently: true });
        ctx.drawImage(image, 0, 0);
        one = grainMap(grainUnpack(ctx.getImageData(0, 0, SIDE, SIDE).data));
        read.set(image, one);
    }
    return one;
}

/** Sources with the box they fill. */
export function grainMap(from) {
    let x0 = SIDE, y0 = SIDE, x1 = 0, y1 = 0;
    for (let i = 0; i < from.length; i++) {
        if (from[i] < 0) continue;
        const x = i % SIDE, y = (i / SIDE) | 0;
        if (x < x0) x0 = x;
        if (x >= x1) x1 = x + 1;
        if (y < y0) y0 = y;
        if (y >= y1) y1 = y + 1;
    }
    return { from, box: [x0, y0, x1, y1] };
}

/**
 * The band of one piece, for a picture drawn at any size. `T` holds the
 * pixels tw × th of what is drawn; the piece's square stands in it at
 * (X, Y), BW × BH large — it may reach beyond T (the viewer making the
 * input of the next place draws only a part): a source out there gives
 * nothing. Yields { x, y, w, h, data } — the box in T and three signed
 * bytes a pixel — or null where the drawing is no finer than the fill.
 */
export function grainBand(map, T, tw, th, X, Y, BW, BH) {
    if (!grainWorth(Math.max(BW, BH)) || map.box[2] <= map.box[0]) return null;
    const { from, box } = map, fx = BW / SIDE, fy = BH / SIDE;
    const bx0 = Math.max(0, Math.floor(X + box[0] * fx)), by0 = Math.max(0, Math.floor(Y + box[1] * fy));
    const bx1 = Math.min(tw, Math.ceil(X + box[2] * fx)), by1 = Math.min(th, Math.ceil(Y + box[3] * fy));
    const w = bx1 - bx0, h = by1 - by0;
    if (w <= 0 || h <= 0) return null;

    /* What the model could see of the picture: T averaged over cells as
       large as the model's pixels, in arithmetic of our own and not by the
       browser's shrinking — every browser smooths differently, and the
       same place must come out alike in all of them. */
    const lw = Math.ceil(tw / fx) + 1, lh = Math.ceil(th / fy) + 1;
    const low = new Float32Array(lw * lh * 3), count = new Uint32Array(lw * lh);
    for (let y = 0, i = 0; y < th; y++) {
        const row = ((y / fy) | 0) * lw;
        for (let x = 0; x < tw; x++, i += 4) {
            const c = row + ((x / fx) | 0), k = c * 3;
            low[k] += T[i];
            low[k + 1] += T[i + 1];
            low[k + 2] += T[i + 2];
            count[c]++;
        }
    }
    let lastX = 0, lastY = 0;
    for (let c = 0; c < count.length; c++) {
        if (!count[c]) continue;
        for (let k = c * 3; k < c * 3 + 3; k++) low[k] /= count[c];
        lastX = Math.max(lastX, c % lw);
        lastY = Math.max(lastY, (c / lw) | 0);
    }
    // Where each column and row lies between two cells — the same for every pixel, so worked out once.
    const between = (length, f, last) => {
        const at = new Int32Array(length), part = new Float32Array(length);
        for (let i = 0; i < length; i++) {
            const v = Math.min(last, Math.max(0, (i + .5) / f - .5));
            at[i] = Math.min(Math.max(0, last - 1), v | 0);
            part[i] = Math.min(1, v - at[i]);
        }
        return { at, part };
    };
    const cx = between(tw, fx, lastX), cy = between(th, fy, lastY);
    const right = lastX ? 3 : 0, down = lastY ? lw * 3 : 0;

    const data = new Int8Array(w * h * 3), sum = [0, 0, 0];
    const add = (sx, sy, weight) => {
        const i = (sy * tw + sx) * 4, k = (cy.at[sy] * lw + cx.at[sx]) * 3, u = cx.part[sx], v = cy.part[sy];
        const a = (1 - u) * (1 - v), b = u * (1 - v), c = (1 - u) * v, d = u * v;
        for (let o = 0; o < 3; o++) {
            sum[o] += (T[i + o] - (low[k + o] * a + low[k + right + o] * b + low[k + down + o] * c + low[k + right + down + o] * d)) * weight;
        }
    };
    for (let y = 0; y < h; y++) {
        const ly = (by0 + y + .5 - Y) / fy - .5, y0 = Math.floor(ly), v = ly - y0;
        for (let x = 0; x < w; x++) {
            const lx = (bx0 + x + .5 - X) / fx - .5, x0 = Math.floor(lx), u = lx - x0;
            sum[0] = sum[1] = sum[2] = 0;
            let weight = 0;
            /* The four pixels of the map around this one, each with its own
               source: where they come from one stretch, all four are the
               same pixel; where two stretches meet, they pass into one
               another. */
            for (let k = 0; k < 4; k++) {
                const px = x0 + (k & 1), py = y0 + (k >> 1);
                if (px < 0 || py < 0 || px >= SIDE || py >= SIDE) continue;
                const q = from[py * SIDE + px];
                if (q < 0) continue;
                const sx = bx0 + x + Math.round((q % SIDE - px) * fx), sy = by0 + y + Math.round((((q / SIDE) | 0) - py) * fy);
                if (sx < 0 || sy < 0 || sx >= tw || sy >= th) continue;
                const g = ((k & 1) ? u : 1 - u) * ((k >> 1) ? v : 1 - v);
                add(sx, sy, g);
                weight += g;
            }
            if (weight <= 0) continue;
            const at = (y * w + x) * 3;
            for (let o = 0; o < 3; o++) data[at + o] = Math.max(-127, Math.min(127, Math.round(sum[o] / weight)));
        }
    }
    return { x: bx0, y: by0, w, h, data };
}

let worker = null, next = 0;
const waiting = new Map();
function workerGet() {
    if (worker) return worker;
    let address;
    // Through the import map, so the worker comes with its version tag (as inpaint.js, workerUrl).
    try { address = import.meta.resolve('./grainworker.js'); } catch { address = new URL('./grainworker.js', import.meta.url).href; }
    worker = new Worker(address, { type: 'module' });
    worker.addEventListener('message', ({ data: m }) => {
        waiting.get(m.id)?.(m.from ?? null);
        waiting.delete(m.id);
    });
    worker.addEventListener('error', (e) => {
        e.preventDefault?.();
        for (const done of waiting.values()) done(null);
        waiting.clear();
        worker.terminate();
        worker = null;
    });
    return worker;
}

/**
 * Seek the sources. `low`, `fill` and `fine` as ImageData (fine: the same
 * square, sharper), `hole` as aiHole gives it. Null where it could not be
 * done: the place is then filled without grain, as it was before there was
 * any — never a reason to lose the fill.
 */
export async function grainFind(low, fill, hole, fine) {
    try {
        const from = await new Promise((done) => {
            const id = ++next;
            waiting.set(id, done);
            workerGet().postMessage({ id, side: SIDE, low: low.data, fill: fill.data, hole, fine: fine.data, w: fine.width, h: fine.height },
                [fine.data.buffer]);
        });
        return from ? new ImageData(grainPack(from), SIDE, SIDE) : null;
    } catch (error) {
        console.warn('Entfernen, Körnung:', error);
        return null;
    }
}
