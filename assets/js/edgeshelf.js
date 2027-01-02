/**
 * THE PLATE'S FILLED EDGES, KEPT ON THE DEVICE (27.12.2026: „es wäre
 * wahrscheinlich besser, wenn wir sie einzeln speichern würden … Statt dass
 * man sie irgendwo mal zwischenspeichert und nur neu rechnet, wenn sich
 * wirklich die Fenstergröße oder die Ausschnittsgröße ändert").
 *
 * edgefill.js computes what a row's tile shows past its picture's edge —
 * up to that day anew after every load of the page, and twice where the
 * editor draws the preview and the finished page the original. Here each
 * fill is laid down and found again. Once for each of the two it stays:
 * the preview's would be quick for the page too and softer than the photo
 * beside it (02.01.2027: „Die Live-Bearbeitung muss schneller gehen,
 * deswegen rechnen wir hier mit den Vorschaubildern. Während das eigentliche
 * Rendern … die Originalbilder heranziehen sollte").
 *
 * ON THE DEVICE, NOT IN THE CLOUD as the patches of „Entfernen" are
 * (develop_patches.php). Those belong to the picture: chosen by its
 * photographer, made nowhere else again. An edge can be computed anew at any
 * time, there is one per tile, and each fetched on its own through the
 * server would cost about what computing it does. Phone and friends need
 * none: they see the finished page, and the edges are in it.
 *
 * A FILL FITS WHILE THE PICTURE UNDER IT LOOKS THE SAME. It is kept by its
 * place (the square in the picture's pixels, and which size of the picture)
 * together with a small sign of what the model saw there: the mean colours
 * of 16 × 16 fields (signOf). A picture developed anew, a crumb removed, a
 * preview made again — the sign differs, the fill is computed and takes the
 * old one's place. The alternative, a name out of file size and settings,
 * would have to hear of every way a picture can change; the sign sees it.
 * And it allows a little (NEAR): the same JPEG unpacked by another browser
 * version may differ by a step nobody sees.
 *
 * ONE PARCEL PER PICTURE, not one entry per fill: the store's index lies in
 * localStorage, and thousands of fills would crowd out the settings beside
 * it. It lies in the desk's store of full pictures (originalcache.js), under
 * its tick, its size and its order of use — one decision in Offline-Daten.
 */

import { asideKeep, asidePeek } from './originalcache.js';

/** Fields per side of the sign, and its length: one mean colour per field. */
const FIELDS = 16;
const SIGN_BYTES = FIELDS * FIELDS * 3;
/** How far a field's mean may lie from the kept one, of 255. */
const NEAR = 4;
/** The most fills kept of one picture — what is used least recently goes; a measure moved about leaves its old places behind.
 *  A photo with fifty spores needs its preview's and its original's: too few here, and each drawing throws out what the next one asks for. */
const SHELF_MAX = 96;
const MAGIC = 'EDGE1';

/** The sign of a square: the mean colour of each of its fields. `image` is ImageData, its side a multiple of 16. */
export function signOf(image) {
    const { data, width } = image;
    const field = width / FIELDS;
    const sums = new Float64Array(SIGN_BYTES);
    for (let y = 0, i = 0; y < width; y++) {
        const row = Math.floor(y / field) * FIELDS;
        for (let x = 0; x < width; x++, i += 4) {
            const at = (row + Math.floor(x / field)) * 3;
            sums[at] += data[i];
            sums[at + 1] += data[i + 1];
            sums[at + 2] += data[i + 2];
        }
    }
    return Uint8Array.from(sums, (v) => Math.round(v / (field * field)));
}

/** Whether two signs show the same picture. */
export const signNear = (a, b) => a.length === b.length && a.every((v, i) => Math.abs(v - b[i]) <= NEAR);

/* The parcel: MAGIC, the length of the list, the list as JSON ([{place, bytes}]),
   then for each its sign and its PNG. */
function pack(fills) {
    const list = new TextEncoder().encode(JSON.stringify([...fills].map(([place, f]) => ({ place, bytes: f.png.size }))));
    const head = new Uint8Array(MAGIC.length + 4);
    head.set(new TextEncoder().encode(MAGIC));
    new DataView(head.buffer).setUint32(MAGIC.length, list.length);
    return new Blob([head, list, ...[...fills.values()].flatMap((f) => [f.sign, f.png])], { type: 'application/octet-stream' });
}
/** What a parcel holds — nothing where it is none, or cut short. */
async function unpack(blob) {
    const fills = new Map();
    if (!blob) return fills;
    try {
        const from = MAGIC.length + 4;
        const head = await blob.slice(0, from).arrayBuffer();
        if (new TextDecoder().decode(head.slice(0, MAGIC.length)) !== MAGIC) return fills;
        const length = new DataView(head).getUint32(MAGIC.length);
        const list = JSON.parse(await blob.slice(from, from + length).text());
        let at = from + length;
        for (const { place, bytes } of list) {
            const png = at + SIGN_BYTES;
            if (png + bytes > blob.size) break;
            fills.set(place, {
                sign: new Uint8Array(await blob.slice(at, png).arrayBuffer()),
                png: blob.slice(png, png + bytes, 'image/png'),
            });
            at = png + bytes;
        }
    } catch { /* unreadable: computed again, and written over */ }
    return fills;
}

const shelves = new Map();   // picture -> Promise<Map(place -> {sign, png})>, the least recently used first
function shelfOf(picture) {
    if (!shelves.has(picture)) shelves.set(picture, asidePeek(picture).then(unpack, () => new Map()));
    return shelves.get(picture);
}

/** The kept fill of a place, as a PNG — or null: none there, or the picture looks different by now. */
export async function shelfTake(picture, place, sign) {
    const fills = await shelfOf(picture);
    const there = fills.get(place);
    if (!there || !signNear(there.sign, sign)) return null;
    fills.delete(place);   // used now: to the end of the line
    fills.set(place, there);
    return there.png;
}

/** Lay a fill down for the next time. */
export async function shelfLay(picture, place, sign, png) {
    const fills = await shelfOf(picture);
    fills.delete(place);
    fills.set(place, { sign, png });
    await write(picture, fills);
}

/* ONE WRITING PER PICTURE AT A TIME, and what was laid down meanwhile goes
   with the next. READ AGAIN BEFORE IT IS WRITTEN: the desk holds several
   pages side by side (shell.js), and another one may have laid fills of the
   same picture down since. */
const writing = new Map();   // picture -> {again: boolean, done: Promise}
function write(picture, fills) {
    const now = writing.get(picture);
    if (now) {
        now.again = true;
        return now.done;
    }
    const job = { again: false };
    writing.set(picture, job);
    job.done = (async () => {
        do {
            job.again = false;
            const all = await unpack(await asidePeek(picture));
            for (const [place, f] of fills) {
                all.delete(place);
                all.set(place, f);
            }
            await asideKeep(picture, pack(new Map([...all].slice(-SHELF_MAX))));
        } while (job.again);
    })().catch(() => { /* the store said no: computed again next time */ }).finally(() => writing.delete(picture));
    return job.done;
}
