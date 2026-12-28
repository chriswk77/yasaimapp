/**
 * „Entfernen" — where the grain of a filled place comes from, sought beside
 * the page (28.12.2026; grain.js says what the grain is and why).
 *
 * The model's answer is 512 pixels a side. For every pixel of the hole this
 * looks for the pixel of the SURROUNDINGS whose neighbourhood looks most
 * like the fill's there — both in the model's 512 × 512 —, and answers with
 * the map of these sources. PatchMatch: start with chance, then let each
 * pixel try what its neighbours found, continued by one, and a few places
 * around its own; eight rounds are enough.
 *
 * IN A WORKER because it is one to two seconds of plain arithmetic, and the
 * page has one thread. NO IMPORTS, for the reason inpaintworker.js gives.
 *
 * In:  { id, side, low, fill, hole, fine, w, h }
 *        low    the picture as the model saw it, side × side RGBA
 *        fill   the model's answer, the same size
 *        hole   non-zero where the model invented
 *        fine   the same square of the picture at w × h, sharper than `low`
 * Out: { id, from: Int32Array }   side × side, the source of each pixel of
 *        the hole as y * side + x, −1 where there is none
 */

/** Half a patch: 7 × 7 pixels are compared. */
const R = 3;
/** What a difference in roughness counts against one in colour — by eye on 26 real things (28.12.2026). */
const ROUGH_WEIGHT = 9000;
/** What each neighbour counts whose source lies elsewhere (LARGE PIECES below): at 300 the grid still showed, at 1500 its traces. */
const ALONE = 4000;

/** The colours of an RGBA square, softened a little: the search shall follow shapes, not the noise of single pixels. */
function soften(a, n) {
    const out = new Float32Array(n * n * 3);
    for (let y = 0; y < n; y++) {
        for (let x = 0; x < n; x++) {
            for (let c = 0; c < 3; c++) {
                let sum = 0, weight = 0;
                for (let dy = -1; dy <= 1; dy++) {
                    for (let dx = -1; dx <= 1; dx++) {
                        const X = x + dx, Y = y + dy;
                        if (X < 0 || Y < 0 || X >= n || Y >= n) continue;
                        const g = (2 - Math.abs(dx)) * (2 - Math.abs(dy));
                        sum += a[(Y * n + X) * 4 + c] * g;
                        weight += g;
                    }
                }
                out[(y * n + x) * 3 + c] = sum / weight;
            }
        }
    }
    return out;
}

/** A running mean of 2r + 1 along both axes, twice; what `skip` marks counts for nothing. */
function mean(values, n, r, skip) {
    for (let round = 0; round < 2; round++) {
        for (const [step, line] of [[1, n], [n, 1]]) {
            const out = new Float32Array(n * n);
            for (let y = 0; y < n; y++) {
                let sum = 0, count = 0;
                for (let x = -r; x < n; x++) {
                    const come = y * line + (x + r) * step, go = y * line + (x - r - 1) * step;
                    if (x + r < n && !skip[come]) { sum += values[come]; count++; }
                    if (x - r - 1 >= 0 && !skip[go]) { sum -= values[go]; count--; }
                    if (x >= 0) out[y * line + x * step] = count > 0 ? sum / count : values[y * line + x * step];
                }
            }
            values = out;
        }
    }
    return values;
}

/**
 * How much of the picture is lost in the shrinking, place by place: a leaf
 * out of focus loses nothing, moss loses much. Inside the hole nobody
 * knows, so it is carried in from the rim — a sharp source must not land
 * in a blurred background (that was the first thing to go wrong).
 */
function roughness(low, fine, w, h, n, bad) {
    const fx = w / n, fy = h / n;
    let rough = new Float32Array(n * n);
    const count = new Float32Array(n * n);
    for (let y = 0; y < h; y += 2) {
        const v = Math.max(0, Math.min(n - 1.001, (y + .5) / fy - .5)), y0 = v | 0, ky = v - y0;
        for (let x = 0; x < w; x += 2) {
            const u = Math.max(0, Math.min(n - 1.001, (x + .5) / fx - .5)), x0 = u | 0, kx = u - x0;
            const i = (y0 * n + x0) * 4 + 1;
            const back = (low[i] * (1 - kx) + low[i + 4] * kx) * (1 - ky) + (low[i + n * 4] * (1 - kx) + low[i + n * 4 + 4] * kx) * ky;
            const cell = Math.min(n - 1, (y / fy) | 0) * n + Math.min(n - 1, (x / fx) | 0);
            rough[cell] += Math.abs(fine[(y * w + x) * 4 + 1] - back);
            count[cell]++;
        }
    }
    for (let i = 0; i < rough.length; i++) rough[i] = Math.log2(rough[i] / Math.max(1, count[i]) + .3);
    rough = mean(rough, n, 3, bad);
    const inside = [];
    let sum = 0, rim = 0;
    for (let y = 1; y < n - 1; y++) {
        for (let x = 1; x < n - 1; x++) {
            const i = y * n + x;
            if (bad[i]) inside.push(i);
            else if (bad[i - 1] | bad[i + 1] | bad[i - n] | bad[i + n]) { sum += rough[i]; rim++; }
        }
    }
    for (const i of inside) rough[i] = sum / Math.max(1, rim);
    for (let k = 0; k < 300; k++) {
        for (const i of inside) rough[i] += 1.7 * ((rough[i - 1] + rough[i + 1] + rough[i - n] + rough[i + n]) / 4 - rough[i]);
    }
    return rough;
}

export function sources({ side: n, low, fill, hole, fine, w, h }) {
    // The same picture gives the same grain, whoever computes it again.
    let seed = 7;
    const chance = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };

    // No source whose patch, or the pixel beside it, touches the hole: there lies the thing that is to go.
    const bad = new Uint8Array(n * n);
    for (let y = 0; y < n; y++) {
        for (let x = 0; x < n; x++) {
            if (!hole[y * n + x]) continue;
            for (let Y = Math.max(0, y - R - 1); Y <= Math.min(n - 1, y + R + 1); Y++) {
                for (let X = Math.max(0, x - R - 1); X <= Math.min(n - 1, x + R + 1); X++) bad[Y * n + X] = 1;
            }
        }
    }
    const from = new Int32Array(n * n).fill(-1);
    const wanted = [], good = [];
    for (let y = R; y < n - R; y++) {
        for (let x = R; x < n - R; x++) {
            const i = y * n + x;
            if (hole[i]) wanted.push(i);
            if (!bad[i]) good.push(i);
        }
    }
    if (!good.length) return from;

    const rough = roughness(low, fine, w, h, n, bad);
    const theirs = soften(low, n), ours = soften(fill, n);
    for (let i = 0; i < n * n; i++) {
        if (!hole[i]) for (let c = 0; c < 3; c++) ours[i * 3 + c] = theirs[i * 3 + c];
    }
    const distance = (p, q, best) => {
        const e = rough[p] - rough[q];
        let d = e * e * ROUGH_WEIGHT;
        for (let dy = -R; dy <= R && d < best; dy++) {
            let i = (p + dy * n - R) * 3, j = (q + dy * n - R) * 3;
            for (let k = 0; k < (2 * R + 1) * 3; k++, i++, j++) {
                const v = ours[i] - theirs[j];
                d += v * v;
            }
        }
        return d;
    };

    /* LARGE PIECES, NOT SINGLE PIXELS. In an even dark place a hundred
       sources are equally good, and with colour alone every pixel took the
       same one: its speck stood there a hundred times, in a grid (seen the
       same day under a removed leaf). So a source is cheaper where it goes
       on what the four neighbours have — then the picture's own grain runs
       on, and only where the picture changes does it jump. */
    const alone = (p, q) => {
        let count = 0;
        for (const o of [-1, 1, -n, n]) if (from[p + o] >= 0 && from[p + o] !== q + o) count++;
        return count * ALONE;
    };
    for (const p of wanted) from[p] = good[(chance() * good.length) | 0];
    const far = new Float32Array(n * n);
    for (const p of wanted) far[p] = distance(p, from[p], Infinity);
    for (let round = 0; round < 8; round++) {
        const back = round & 1, step = back ? 1 : -1;
        for (let k = 0; k < wanted.length; k++) {
            const p = wanted[back ? wanted.length - 1 - k : k];
            let best = from[p], cost = far[p] + alone(p, best);
            const attempt = (q) => {
                const x = q % n;
                if (q === best || q < R * n || q >= (n - R) * n || x < R || x >= n - R || bad[q]) return;
                const extra = alone(p, q);
                if (extra >= cost) return;
                const d = distance(p, q, cost - extra);
                if (d + extra < cost) { best = q; cost = d + extra; far[p] = d; }
            };
            // The neighbours' sources, each continued to here.
            for (const o of [step, step * n]) if (from[p + o] >= 0) attempt(from[p + o] - o);
            for (let r = n; r >= 1; r >>= 1) {
                const x = (best % n) + Math.round((chance() * 2 - 1) * r), y = ((best / n) | 0) + Math.round((chance() * 2 - 1) * r);
                if (x >= R && y >= R && x < n - R && y < n - R) attempt(y * n + x);
            }
            from[p] = best;
        }
    }
    return from;
}

if (typeof self !== 'undefined' && typeof self.postMessage === 'function' && typeof document === 'undefined') {
    self.addEventListener('message', ({ data: m }) => {
        try {
            const from = sources(m);
            self.postMessage({ id: m.id, from }, [from.buffer]);
        } catch (error) {
            self.postMessage({ id: m.id, message: String(error?.message ?? error) });
        }
    });
}
