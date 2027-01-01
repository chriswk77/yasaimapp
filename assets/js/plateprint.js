/**
 * THE PLATE ON PAPER — a page drawn fine enough for A3, as JPEG and as PDF
 * (06.10.2026, step 2 of the plates; the editor is plates.js).
 *
 * THE SAME PAGE, NOT A SECOND ONE: every cutout, bar and line of details
 * comes from plateparts.js, the arithmetic the screen draws from — only
 * the target differs, a canvas of 3508 × 4961 pixels instead of the DOM.
 * What one laid out is what the printer gets.
 *
 * ONE FILE, AND THAT ONE SHARP (28.12.2026: „Die Bilder sind verwaschen,
 * die sonst im Original scharf waren. Und ich möchte beim Export auswählen
 * können, ob A4 oder A3", and a moment later „eventuell brauchen wir auch
 * nur eine Version, aber die dann halt schön scharf mit vielen
 * Bildpunkten"). So there is no choice of paper: the page carries the
 * pixels A3 wants at 300 dpi, and on A4 the same file is simply finer
 * than a printer needs. Three things had made it soft, measured on six
 * photos of 14 to 20 megapixels in Firefox and Chromium:
 *  - THE PREVIEW STOOD IN FOR THE ORIGINAL wherever it had just enough
 *    pixels. A cloud's preview of a 4:3 photo is 1365 wide, made small and
 *    compressed by somebody else: in a cell of 1240 it held 60 to 70 per
 *    cent of the fine detail the original gives there.
 *  - ONE JUMP FROM 5000 PIXELS TO 1200: Firefox reads four pixels for
 *    each one it draws and skips the rest — the picture shimmers. Now it
 *    is halved step by step (finer).
 *  - NOTHING WAS SHARPENED. A picture averaged down looks soft; the photo
 *    export has sharpened after shrinking since its first day, the plate
 *    had not.
 *
 * EVERY PAGE IS BUILT FROM THE ORIGINALS, NEVER FROM A PREVIEW (the same
 * day: „die Vorschau soll nicht genommen werden. Die Tafel soll aus den
 * Originalen gebaut werden … Wir verkleinern selber. Wir verlassen uns
 * nicht auf pCloud oder andere Vorschauen … wir haben noch andere
 * Cloud-Services … Das ist unsicher"). How sharp a provider's preview is,
 * is the provider's affair and differs from one to the next. That was said
 * of the export; the pages laid into the cloud in the background (plates.js,
 * imagesDraw) went on taking a preview half as large again as its place,
 * to be done sooner, until the question was put: „Ja, auch die Tafelbilder
 * in der Cloud aus den Originalen bauen".
 *
 * An original that does not come leaves its cell white, and the editor
 * says so; the one exception is a file no browser can open (TIFF, HEIC):
 * there the preview is the only picture there is, and the export says that
 * too (`coarse`).
 *
 * An original is let go again as soon as its cell is drawn: a 6000-pixel
 * stack decodes to about a hundred megabytes, and ten of them held at once
 * would bring the tab down.
 *
 * DECODED ONE BY ONE, BUT FETCHED TOGETHER (26.12.2026: „Gerade wurde sie
 * gerendert, nach 2 Minuten … Ich will … nicht warten müssen"). Every
 * original was asked for only when its cell's turn came, over the network
 * each time — a row of spores from twelve recordings was twelve downloads
 * in single file, and the next drawing the same twelve again. Now a page
 * asks for all it will need at the start (fetchAhead), a few at a time,
 * and holds them as files, which are small; unpacked they are still one by
 * one. And they come from the desk's store of originals where they lie
 * there (originalcache.js), the one the photo window fills and reads.
 *
 * THE PDF IS WRITTEN HERE, by hand — one JPEG per A4 page, a few hundred
 * bytes of structure around them. A library for that would be a
 * dependency the project does not want (no build step, no package.json),
 * and the format for „a picture filling a page" is small and old.
 */

import { t } from './i18n.js';
import {
    notePtOf, PT_MM, LINE_ITEM, LINE_TILE, insetFrame, textFrame, frameSides, insetContent, insetBoxOn, isBoxed, joinBoxes, paperPath, rimPath, itemPad, PAGE_FONT,
    pageMargin, PAGE_EDGES, kidEdges, cellCorners, boxCorners, cornersInside, roundPath,
    loadForDone, developImage, lacksPatch, aspectOf, inkAt, umPerShownPx, cutout, barGeometry, mediaGeometry, labelGeometry, pictureLabel, creditGeometry, pictureCredit, rowMediaLabel, rowLabel, drawMedia, detailsRows,
    rowsFor, valuesRows, keyingRows, blockPlotInner, paperOf, paperUnder, plotGroundRect, plotGroundOpacity, rowGeometry, rowStripsOf, rowTexts, drawSporeRow, drawBar, rowLook, rowInk, rowBarOver, inkOnCanvas, tileTextAt, tileMiddle, TYPE_FOOT, writeOnCanvas, rowWriting,
    DETAIL_ICONS, EDGE_MM, softRect, softOnCanvas, plotSoft, softStrength,
} from './plateparts.js';
import { icon } from './icons.js';
import { sporeImagePxPerUm } from './measurestats.js';
import { edgePatch, edgeFillsDone, edgeHold, edgeNamed, edgeOf } from './edgefill.js';
import { originalBlob } from './originalcache.js';
import { mediaLabel } from './media.js';
import { noteShapes, drawNotes } from './plateannot.js';
import { sharpenCanvas } from './exportmark.js';
import { developFile } from './develop.js';

/** The page's pixels per inch of A4: what A3 has at 300 — 3508 × 4961 (see the head of this file). */
export const DPI = 300 * Math.SQRT2;
/* SHARPENED AFTER SHRINKING, as the photo export does ('light' there is .4,
   'strong' .8): in full only where a picture was made clearly smaller, less
   towards its own size, nothing where it is blown up — there was no detail
   averaged away, and only the noise would gain. */
const SHARPEN = .5;
const sharpenFor = (ratio) => SHARPEN * Math.min(1, Math.max(0, (ratio - 1) / .5));
/** The renderer behind the plates works at most this wide (develop.js, EDGE_MAX). */
const DEVELOPED_EDGE = 4096;
/** No canvas larger than this for a drawing on its way to being made smaller — twice an A3 page each way still fits. */
const FINE_PIXELS = 80e6;
const A4_PT = [595.28, 841.89];   // A4 in PDF points

/* NO PICTURE IS WAITED FOR WITHOUT END (26.12.2026). A download that hangs
   gives neither a picture nor an error, and one of them held the page back
   for good. After this long it counts as one that did not come. */
const PATIENCE_MS = 60000;
/* …BUT ORIGINALS ARE LARGE, and a page of twelve waits in one queue for
   them (FETCH_LINES): counted is the time since the last piece of one of
   them came (work.arrived), or a slow line would leave the last cells white
   although everything was on its way. */
const PATIENCE_ORIGINALS_MS = 120000;
/** `job`, or null where nothing has moved for `patience` — counted from now, or from `alive()` where that is later. */
function within(job, patience = PATIENCE_MS, alive = () => 0) {
    const since = performance.now();
    let timer;
    return Promise.race([job, new Promise((resolve) => {
        const look = () => {
            const left = Math.max(since, alive()) + patience - performance.now();
            if (left <= 0) resolve(null);
            else timer = setTimeout(look, left);
        };
        look();
    })]).finally(() => clearTimeout(timer));
}

/**
 * Draw one page into a canvas at `dpi`.
 *
 * `missing` counts the cells whose pictures did not come, `lost` names
 * those pictures; `coarse` counts the pictures whose original no browser
 * opens and that stand there from their preview all the same; `filled` is
 * false where the AI tool fell silent and the rows' edges stayed bare; `times` says where the seconds went. `whole`:
 * a page with a hole is of no use to the caller — it stops at the first.
 * `stopped`: asked between the cells whether the drawing is still wanted;
 * where it is not, null comes back. `say` hears how the page stands
 * (standing below), at every cell and with every piece of a download. At a
 * cell's start (`step`) what it returns is waited for, so the caller can
 * have its bar painted before the next stretch of work holds the page.
 *
 * @param {{layout: object, page: object, pics: Map, values: object, style: ?object,
 *          say?: (state: {share: number, cell: number, cells: number, came: number, pictures: number, edges?: boolean}, step?: boolean) => ?Promise, whole?: boolean, stopped?: () => boolean}} o
 * @returns {Promise<?{canvas: HTMLCanvasElement, missing: number, lost: object[], coarse: number, filled: boolean, times: object}>}
 */
export async function renderPage({ layout, page, pics, values, style = null, dpi = DPI, say = () => {}, whole = false, stopped = () => false }) {
    const mm = dpi / 25.4;
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(210 * mm);
    canvas.height = Math.round(297 * mm);
    const g = canvas.getContext('2d');
    g.imageSmoothingEnabled = true;
    g.imageSmoothingQuality = 'high';
    g.textBaseline = 'middle';
    // The lines between the cells are the page's ground showing through.
    g.fillStyle = layout.gutterColor ?? '#ffffff';
    g.fillRect(0, 0, canvas.width, canvas.height);

    const boxes = [];
    const margin = pageMargin(layout) * mm;
    place(page.root, margin, margin, canvas.width - 2 * margin, canvas.height - 2 * margin, (layout.gutter ?? 0) * mm, PAGE_EDGES, boxes);
    for (const box of boxes) box.radii = cellCorners(layout, box.edges, box.w, box.h, mm);
    await detailIconsReady();
    let missing = 0;
    // What frames an inset and a text: the lines between the cells (plateparts.js, insetFrame).
    const frame = insetFrame(layout, mm), textRim = textFrame(layout, mm);
    // What the cells share while the page is drawn: the originals on their way, and what came of it.
    const work = { arrived: 0, lost: new Set(), coarse: new Set(), unreadable: new Set(), filled: true, times: { pictures: 0, edges: 0 } };
    let cell = 0;
    const originals = originalsFetch(() => {
        work.arrived = performance.now();
        say(standing(originals.load, cell, boxes.length));
    });
    work.originals = originals.get;
    // The AI tool at a row's edges, the one stretch inside a cell that can take long (drawBlock).
    work.edging = (on) => say({ ...standing(originals.load, cell, boxes.length), edges: on });
    const at = { layout, pics, values, style, mm, frame, textRim, work };
    fetchAhead(boxes, at);
    for (const [i, box] of boxes.entries()) {
        cell = i;
        await say(standing(originals.load, i, boxes.length), true);
        if (stopped()) return null;
        if (!await drawCell(g, box, at)) missing++;
        if (missing > 0 && whole) break;
    }
    if (stopped()) return null;
    return { canvas, missing, lost: [...work.lost], coarse: work.coarse.size, filled: work.filled, times: work.times };
}

/* HOW MUCH OF A PAGE IS DONE, as a share. Two thirds of it are the
   originals, counted in bytes: over a network they are nearly all of the
   wait. The cells are the rest — with the originals on the device the
   first two thirds are there at once, and the cells carry the bar. */
const LOAD_SHARE = 2 / 3;
/** A picture whose size nobody knows counts as this many bytes. */
const SIZE_GUESS = 8e6;
/** What `say` hears: the share done, the cell in work, and how many of the originals have come. */
function standing(load, cell, cells) {
    let all = 0, got = 0, came = 0;
    for (const one of load.values()) {
        all += one.size;
        got += one.done ? one.size : Math.min(one.got, one.size);
        if (one.done) came++;
    }
    return { share: LOAD_SHARE * (all > 0 ? got / all : 1) + (1 - LOAD_SHARE) * cell / cells, cell: cell + 1, cells, came, pictures: load.size };
}

/* A FEW AT A TIME: the browser opens about six lines to one server, and the
   page's previews want some of them too. */
const FETCH_LINES = 4;
/**
 * The page's originals as files — each fetched once, in the order asked,
 * and asked for a second time where the first did not bring it: a cloud's
 * hiccup must not cost the page a picture. `get` resolves with the Blob, or
 * null; `load` says how each download stands, and `moved` is called
 * whenever one of them got further.
 */
function originalsFetch(moved) {
    const jobs = new Map();   // address -> Promise<?Blob>
    const load = new Map();   // address -> {size, got, done}
    const waiting = [];
    let running = 0;
    const next = () => {
        while (running < FETCH_LINES && waiting.length > 0) {
            running++;
            waiting.shift()().finally(() => { running--; next(); });
        }
    };
    const get = (pic) => {
        if (!jobs.has(pic.original)) {
            const one = { size: pic.size > 0 ? pic.size : SIZE_GUESS, got: 0, done: false };
            load.set(pic.original, one);
            jobs.set(pic.original, new Promise((resolve) => {
                const [kind, id] = String(pic.key).split(':');
                const ask = () => originalBlob({ id: Number(id), size: pic.size }, pic.original, kind, (bytes) => {
                    // A second try starts over; the bar does not go back for it.
                    one.got = Math.max(one.got, bytes);
                    moved();
                });
                waiting.push(() => ask().catch(ask).then(resolve, () => resolve(null)).finally(() => {
                    one.done = true;
                    moved();
                }));
                next();
            }));
        }
        return jobs.get(pic.original);
    };
    return { get, load };
}

/**
 * Ask for every original the page will need, before the first cell is
 * drawn. It draws nothing; what it misses is fetched when its cell's turn
 * comes.
 */
function fetchAhead(boxes, at) {
    const cell = ({ cell, w, h, x, y }) => {
        if (cell.info) return;
        if (cell.block) {
            if (cell.block.kind === 'plot') return;
            const { rows, geo } = rowPlan(cell, w, h, at);
            if (!geo) return;
            for (const r of rows) if (r.obj.original) at.work.originals(r.obj);
        } else if (at.pics.get(cell.pic)?.original) {
            at.work.originals(at.pics.get(cell.pic));
        }
        for (const item of cell.items ?? []) if (item.kind === 'inset') box(insetBox({ x, y, w, h }, item, at));
    };
    const box = (b) => {
        try {
            cell(b);
        } catch { /* the drawing itself says what is wrong with a cell */ }
    };
    boxes.forEach(box);
}

/**
 * The cells' rectangles — the flexbox of the screen in numbers: a split
 * shares what its gaps leave over by its shares. Each edge is rounded
 * ONCE, where two neighbours meet, so no hairline of the ground shows
 * between two cells that touch. `edges`: which of the paper's edges the
 * node lies on (plateparts.js, cellCorners).
 */
function place(node, x, y, w, h, gap, edges, out) {
    if (node.t === 'cell') {
        const x0 = Math.round(x), y0 = Math.round(y);
        out.push({ cell: node, edges, x: x0, y: y0, w: Math.round(x + w) - x0, h: Math.round(y + h) - y0 });
        return;
    }
    const across = node.dir === 'row';
    const sum = node.sizes.reduce((a, b) => a + b, 0) || 1;
    const room = (across ? w : h) - gap * (node.kids.length - 1);
    let at = across ? x : y;
    node.kids.forEach((kid, i) => {
        const size = room * node.sizes[i] / sum;
        const on = kidEdges(edges, node.dir, i, node.kids.length);
        if (across) place(kid, at, y, size, h, gap, on, out);
        else place(kid, x, at, w, size, gap, on, out);
        at += size + gap;
    });
}

/* ROUND CORNERS ARE PUT BACK, NOT CUT OUT. Cells are drawn square, and what
   stood under their corners before is laid over them again. A round clip
   would be simpler and leaves a pale hair along every arc: the paper and the
   picture on it are each mixed with the ground at the arc's pixels, and the
   white between them shines through. */
/** What stands under a box's round corners: [{patch, x, y, arc}] — `arc` the piece outside the arc. Nothing where they are square. */
function cornersKeep(g, x, y, w, h, radii) {
    return (radii ?? []).flatMap((r, i) => {
        if (!(r > 0)) return [];
        const right = i === 1 || i === 2, low = i > 1, size = Math.ceil(r) + 1;
        const px = right ? x + w - size : x, py = low ? y + h - size : y;
        const patch = document.createElement('canvas');
        patch.width = patch.height = size;
        patch.getContext('2d').drawImage(g.canvas, px, py, size, size, 0, 0, size, size);
        const cx = right ? x + w : x, cy = low ? y + h : y;
        return [{ patch, x: px, y: py, arc: `M${cx} ${cy}h${right ? -r : r}A${r} ${r} 0 0 ${i % 2} ${cx} ${cy + (low ? -r : r)}z` }];
    });
}
function cornersBack(g, kept) {
    for (const { patch, x, y, arc } of kept) {
        g.save();
        g.clip(new Path2D(arc));
        g.drawImage(patch, x, y);
        g.restore();
        patch.width = 0;
    }
}

/** One cell: paper, picture, bar, items — in its round corners (box.radii). False when its picture would not load. */
async function drawCell(g, box, at) {
    const { pics, values, mm } = at;
    const { cell, x, y, w, h } = box;
    let ok = true;
    const kept = cornersKeep(g, x, y, w, h, box.radii);
    g.save();
    g.beginPath();
    g.rect(x, y, w, h);
    g.clip();
    // Paper — except under a distribution whose own ground lets the picture through (plotGroundOpacity, plotSoft).
    if (!(cell.block?.kind === 'plot' && (plotGroundOpacity(cell.block) < 1 || plotSoft(cell.block, at.beneath)))) {
        g.fillStyle = '#fff';
        g.fillRect(x, y, w, h);
    }

    let picture = null;
    let geo = null;
    if (cell.info) {
        detailsTile(g, cell.info, values, box, mm);
    } else if (cell.block) {
        ok = await drawBlock(g, cell, box, at);
    } else if (cell.pic && pics.has(cell.pic)) {
        const pic = pics.get(cell.pic);
        picture = await fileOf(pic, at.work, (use) => use.w >= cutout(cell, w, h, aspectOf(pic, use)).pw);
        if (picture) {
            geo = cutout(cell, w, h, aspectOf(pic, picture));
            drawPicture(g, picture, geo, x, y);
            const toFile = (px, py) => [(px - geo.left) / geo.pw * picture.w, (py - geo.top) / geo.ph * picture.h];
            const b = barGeometry(cell, w, h, mm, umPerShownPx(pic, geo.pw, picture));
            if (cell.notes?.length || cell.measures?.length) {
                // The measures and the writing of the ticked layers: the plate's size, the picture's places.
                const shapes = noteShapes(pic, cell.notes, geo, umPerShownPx(pic, geo.pw, picture), notePtOf(cell, at.layout, at.style) * PT_MM * mm, cell.measures);
                drawNotes(g, shapes, { line_color: '#000000', seam_color: '#ffffff', ...(at.style ?? {}) }, Math.max(1, .15 * mm), x, y);
            }
            // The medium as the page draws it (plates.js, layoutCell).
            const m = mediaGeometry(cell, w, h, mm, mediaLabel(pic.media, cell.medFull), b);
            // The label the same way, beyond bar and medium where it shares their corner.
            const lab = labelGeometry(cell, w, h, mm, pictureLabel(pic, cell), b, m);
            // And whose photo it is, where it is not the plate maker's own.
            const cred = creditGeometry(cell, w, h, mm, pictureCredit(pic), b, m, lab);
            /* Their ink the cell's or the picture's, a soft ground under each
               where the cell asks for one (plateparts.js, writeOnCanvas) —
               in the page's places, so the cell's offset joins the boxes. */
            const auto = (bx, by, bw, bh) => () => inkAt(picture, ...toFile(bx, by), ...toFile(bx + bw, by + bh));
            const parts = [];
            if (b) parts.push({ key: 'bar', x: x + b.x, y: y + b.y, w: b.len, h: b.boxH, auto: auto(b.x, b.y, b.len, b.boxH), draw: ink => drawBar(g, b, ink, x, y) });
            for (const [key, tx] of [['med', m], ['label', lab], ['credit', cred]]) {
                if (tx) parts.push({ key, x: x + tx.x, y: y + tx.y, w: tx.w, h: tx.h, auto: auto(tx.x, tx.y, tx.w, tx.h), draw: ink => drawMedia(g, tx, ink, x, y) });
            }
            writeOnCanvas(g, cell, mm, parts);
            const inkOf = (bx, by, bw, bh) => inkAt(picture, ...toFile(bx - x, by - y), ...toFile(bx - x + bw, by - y + bh));
            // What lies on the cell, over the picture and its writing (drawLying).
            if (!await drawLying(g, box, at, inkOf)) ok = false;
        } else {
            ok = false;
            at.work.lost.add(pic);
        }
    }
    // Items stand on paper where there is no picture to read.
    if (!picture && !await drawLying(g, box, at, () => '#000')) ok = false;
    // An original fetched for this cell alone is let go at once.
    letGo(picture);
    g.restore();
    cornersBack(g, kept);
    return ok;
}

/**
 * WHAT LIES ON A CELL, in its order. A cell stacked by hand (plates.js,
 * bringFront, 04.12.2026) draws its items as they stand, the last on top,
 * each with its soft ground just before it — so a soft ground blurs what
 * lies under it, insets included. One never stacked keeps the fixed order
 * of before: the words' soft grounds, the insets, the words. False where
 * a picture would not load.
 */
async function drawLying(g, box, at, inkOf) {
    const items = box.cell.items;
    const joined = joinedOn(g, box, at);
    let ok = true;
    if (box.cell.stacked) {
        for (const item of items) {
            if (item.kind === 'inset') {
                if (!await drawInset(g, box, at, item, joined.get(item))) ok = false;
            } else {
                drawItem(g, item, at, box, inkOf, 'all', joined.get(item));
            }
        }
        return ok;
    }
    /* THREE LAYERS, as the editor stacks them (plates.css: .plate-soft
       under .plate-inset under .plate-item; 04.12.2026: „beim fertigen
       Bild … unscharf gezeichnet … beim Bauen … noch scharf"). Until that
       day the print blurred the words' grounds after the insets, and an
       inset reaching into a values text's soft ground came out unsharp
       where the editor had shown it sharp. */
    for (const item of items) if (item.kind !== 'inset') drawItem(g, item, at, box, inkOf, 'soft');
    for (const item of items) if (item.kind === 'inset' && !await drawInset(g, box, at, item, joined.get(item))) ok = false;
    for (const item of items) if (item.kind !== 'inset') drawItem(g, item, at, box, inkOf, 'words', joined.get(item));
    return ok;
}

/** What lies edge to edge on a cell (plateparts.js, joinBoxes): item → its box in the cell and what of its frame lies in it. */
function joinedOn(g, box, at) {
    const shown = [], boxes = [];
    // Insets first, as in the editor: a text goes to a photo's edge, not the photo to the text's.
    for (const item of [...box.cell.items].sort((a, b) => (a.kind === 'inset' ? 0 : 1) - (b.kind === 'inset' ? 0 : 1))) {
        if (!isBoxed(item)) continue;
        if (item.kind === 'inset') {
            boxes.push(insetBoxOn(item, box.w, box.h, at.frame));
        } else {
            const m = itemMeasure(g, item, at, box);
            if (!m) continue;
            boxes.push({ l: m.x - box.x, t: m.y - box.y, r: m.x - box.x + m.w, b: m.y - box.y + m.h, rim: item.frame ? at.textRim.w : 0, words: true });
        }
        shown.push(item);
    }
    return new Map(joinBoxes(boxes, at.mm).map((j, i) => [shown[i], j]));
}

/** Where an inset's content stands on the page — its box less its frame
 *  (plateparts.js, insetContent), whose width it carries. */
function insetBox(box, item, at, joined = null) {
    const c = insetContent(item, box.w, box.h, at.frame, at.mm, joined);
    const x = Math.round(box.x + c.x), y = Math.round(box.y + c.y);
    return { cell: item.cell, x, y, w: Math.round(box.x + c.x + c.w) - x, h: Math.round(box.y + c.y + c.h) - y, frame: Math.round(c.frame) };
}

/**
 * An INSET (07.10.2026): a cell of its own in a smaller box, drawn by
 * drawCell itself, in a frame of the colour and width of the page's
 * lines. False where its picture would not load.
 */
async function drawInset(g, box, at, item, joined) {
    const inner = insetBox(box, item, at, joined);
    /* A distribution on a soft ground (plateparts.js, plotSoft): its ink
       read off the picture first, then the picture blurred under it as
       under a bar — the box's own frame stays sharp around it. */
    let beneath = null;
    if (item.cell?.block?.kind === 'plot' && item.cell.block.ground === 'soft') {
        beneath = inkOnCanvas(g, inner.x, inner.y, inner.x + inner.w, inner.y + inner.h);
        softOnCanvas(g, softRect(inner.x, inner.y, inner.w, inner.h, at.mm), at.mm, softStrength(item.cell.block.softBlur));
    }
    /* Its frame where it keeps one (item.frame, 09.11.2026) — A RING, after
       the blur (01.01.2027): a filled box lay under a distribution whose
       ground lets the picture through, and the page showed the frame's
       colour there, where the editor showed the picture. */
    const f = inner.frame, radii = boxCorners(at.layout, joined, box.w, box.h, at.mm);
    inner.radii = cornersInside(radii, f);
    const kept = f > 0 ? cornersKeep(g, inner.x - f, inner.y - f, inner.w + 2 * f, inner.h + 2 * f, radii) : [];
    if (f > 0) {
        // In the corners the ring reaches a little under the content, or its inner arc would let the picture beneath through.
        g.fillStyle = at.frame.color;
        g.fill(new Path2D(roundPath(inner.x - f, inner.y - f, inner.w + 2 * f, inner.h + 2 * f, [0, 0, 0, 0])
            + roundPath(inner.x, inner.y, inner.w, inner.h, inner.radii.map(r => (r > 0 ? r + 3 : 0)))), 'evenodd');
    }
    const ok = await drawCell(g, inner, { ...at, beneath });
    cornersBack(g, kept);
    return ok;
}

/**
 * DRAWN FINER AND MADE SMALLER: `draw` lays its picture into a canvas of
 * w × h times a power of two — the finest at which it is still shrunk, not
 * blown up —, and halving brings it down, so every pixel of the file is
 * read along the way. `ratio` is how many of the file's pixels come to
 * one of the page. The caller lets the canvas go (width 0).
 * @param {(g: CanvasRenderingContext2D) => void} draw  in the page's pixels, from 0, 0
 */
function finer(w, h, ratio, draw) {
    let steps = Math.max(0, Math.floor(Math.log2(Math.max(1, ratio))));
    while (steps > 0 && w * h * 4 ** steps > FINE_PIXELS) steps--;
    let canvas = null;
    for (let k = 2 ** steps; k >= 1; k /= 2) {
        const next = document.createElement('canvas');
        next.width = w * k;
        next.height = h * k;
        const g = next.getContext('2d');
        g.imageSmoothingEnabled = true;
        g.imageSmoothingQuality = 'high';
        if (canvas) {
            g.drawImage(canvas, 0, 0, next.width, next.height);
            canvas.width = canvas.height = 0;
        } else {
            g.scale(k, k);
            draw(g);
        }
        canvas = next;
    }
    return canvas;
}

/** A cell's cutout onto the page: as it is where it is blown up, else shrunk cleanly and sharpened (finer, sharpenFor). */
function drawPicture(g, picture, geo, x, y) {
    const ratio = picture.w / geo.pw;
    if (!(ratio > 1)) {
        g.drawImage(picture.img, x + geo.left, y + geo.top, geo.pw, geo.ph);
        return;
    }
    // Only the part the cell shows — a cutout zoomed in would otherwise push the whole file through every step.
    const k = picture.w / geo.pw, l = picture.h / geo.ph;
    const canvas = finer(geo.W, geo.H, ratio, (c) =>
        c.drawImage(picture.img, -geo.left * k, -geo.top * l, geo.W * k, geo.H * l, 0, 0, geo.W, geo.H));
    g.drawImage(sharpenCanvas(canvas, sharpenFor(ratio)), x, y);
    canvas.width = canvas.height = 0;
}

/**
 * A picture for the page: its original, or null where it did not come —
 * and only where no browser opens the file, its preview. A voucher photo
 * has no `original`: its `src` is the file itself. `enough` says whether a
 * developed picture's pixels do for its place (developedOnce).
 */
async function fileOf(pic, work, enough) {
    if (!pic.original) return loadedOf(pic, work);
    const made = await originalOf(pic, work, enough);
    if (made || !work.unreadable.has(pic.original)) return made;
    const preview = await loadedOf(pic, work);
    if (preview) work.coarse.add(pic.original);
    return preview;
}

/** What the page has loaded of a picture (pic.src), or null where it does not come. */
async function loadedOf(pic, work) {
    const since = performance.now();
    const there = await within(loadForDone(pic, pic.src));
    work.times.pictures += performance.now() - since;
    if (!there?.ready) return null;
    edgeOf(there.img, pic.key);
    return there;
}
/** A picture's original for this one drawing, developed where it is — or null. `enough` says whether its pixels do for the place. */
async function originalOf(pic, work, enough) {
    const since = performance.now();
    const made = await within((async () => {
        const file = await work.originals(pic);
        const loaded = await loadOnce(file);
        if (file && !loaded) work.unreadable.add(pic.original);
        const use = await developedOnce(pic, loaded, enough);
        /* ITS NAME, so the edges a row filled at the last drawing serve this
           one (edgefill.js). Not while a removed place still lacks its patch:
           those pixels are not the picture's last word. */
        if (use) edgeOf(use.img, pic.key);
        if (use && !lacksPatch(use.img)) edgeNamed(use.img, JSON.stringify([pic.original, pic.size ?? 0, use.w, use.h, pic.develop ?? null]));
        return use;
    })().catch(() => null), PATIENCE_ORIGINALS_MS, () => work.arrived);
    work.times.pictures += performance.now() - since;
    return made;
}

/**
 * A picture loaded for one drawing, its development laid over it where it
 * has one. The plates' renderer works at 4096 pixels at most; a cutout that
 * wants more — a strongly cropped photo across the page — is rendered once
 * more at the file's own pixels, as the photo export does (developFile).
 */
async function developedOnce(pic, loaded, enough = () => true) {
    if (!loaded || !pic.develop) return loaded;
    const img = await developImage(loaded.img, pic.develop, pic.key);
    if (!img) return loaded;
    const use = { img, ready: true, w: img.naturalWidth, h: img.naturalHeight, temporary: true };
    if (Math.max(loaded.w, loaded.h) > DEVELOPED_EDGE && !lacksPatch(img) && !enough(use)) {
        const file = await developFile(loaded.img, pic.develop, { quality: .95, of: pic.key }).catch(() => null);
        const own = file && await loadOnce(file.blob);
        if (own) {
            letGo(use);
            letGo(loaded);
            return own;
        }
    }
    letGo(loaded);
    return use;
}

/** An original unpacked for one drawing, given back at once — its pixels and its file. */
function letGo(e) {
    if (!e?.temporary || !e.img) return;
    URL.revokeObjectURL(e.img.src);
    e.img.src = '';
    e.img = null;
}

/** A file unpacked for one drawing only — not kept in the page's store. */
function loadOnce(blob) {
    if (!blob) return null;
    return new Promise((resolve) => {
        const img = new Image();
        const url = URL.createObjectURL(blob);
        img.decoding = 'async';
        img.onload = () => {
            URL.revokeObjectURL(url);
            resolve({ img, ready: true, w: img.naturalWidth, h: img.naturalHeight, temporary: true });
        };
        img.onerror = () => {
            URL.revokeObjectURL(url);
            resolve(null);
        };
        img.src = url;
    });
}

/** What a row of measures lays into w × h: its measures, its dress, its places — null as `geo` where there is nothing to lay. */
function rowPlan(cell, w, h, { pics, style, mm }) {
    const rows = rowsFor(pics, cell.block, style);
    const look = rowLook(cell.block, style);
    // Cutouts without a common scale stand alike and carry no bar.
    const unscaled = rows[0]?.unscaled === true;
    const barOwn = !unscaled && !cell.barOver;
    const strips = rowStripsOf(cell, rows, mm, barOwn);
    return { rows, look, unscaled, strips, geo: rowGeometry(rows, w, h, look, mm, barOwn ? cell.bar : 'off', strips) };
}
/**
 * A measures' block: the distribution as its SVG drawn into the page, or
 * the row out of its pictures' originals, let go afterwards.
 */
async function drawBlock(g, cell, box, { pics, style, mm, work, beneath = null }) {
    const { x, y, w, h } = box;
    if (cell.block.kind === 'plot') {
        const rows = rowsFor(pics, cell.block, style);
        // A structure's cloud, or a part's curve (blockPlotInner).
        const drawn = blockPlotInner(cell.block, rows, w, h, mm, beneath);
        if (drawn === '') return true;
        const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">`
            + `${plotGroundRect(cell.block, w, h, beneath)}${drawn}</svg>`;
        const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
        try {
            const img = new Image();
            img.src = url;
            await img.decode();
            g.drawImage(img, x, y, w, h);
            return true;
        } catch {
            return false;
        } finally {
            URL.revokeObjectURL(url);
        }
    }
    const { rows, look, unscaled, strips, geo } = rowPlan(cell, w, h, { pics, style, mm });
    g.fillStyle = look.ground;
    g.fillRect(x, y, w, h);
    if (!geo) return true;
    const images = new Map();   // picture key -> {img, temporary}
    let ok = true;
    for (const r of rows) {
        const key = r.obj.key;
        if (images.has(key)) continue;
        const use = await fileOf(r.obj, work, (e) => sporeImagePxPerUm(e.img, r) >= geo.pxPerUm);
        if (!use) {
            ok = false;
            work.lost.add(r.obj);
        }
        images.set(key, use);
    }
    /* THE EDGE FILLED (edgefill.js): a first pass on a canvas of no
       account asks for every patch the row needs, the page waits for them,
       and the real pass finds them all — a printed page draws once.
       Held until then, or a row with much to fill loses the first ones
       to the last (edgeHold). */
    const imageOf = r => images.get(r.obj.key)?.img ?? null;
    const shown = [...images.values()].map(e => e?.img).filter(Boolean);
    const edgesFree = edgeHold(shown);
    /* FINER AND SHARPENED AS A CELL'S PICTURE (finer): the row is many
       cutouts, each turned and scaled by itself, so the whole row is drawn
       large and brought down. Sharpened frame by frame — across the lines
       between them a sharpening would draw a dark seam along every frame —
       and all alike, as the least shrunk of them allows. */
    const ratios = rows.map(r => (imageOf(r) ? sporeImagePxPerUm(imageOf(r), r) / geo.pxPerUm : 0)).filter(k => k > 0);
    let drawn;
    try {
        drawSporeRow(document.createElement('canvas').getContext('2d'), rows, cell.block.sort, geo, imageOf, edgePatch);
        const since = performance.now();
        work.edging(true);
        if (!await edgeFillsDone(shown)) work.filled = false;
        work.edging(false);
        work.times.edges += performance.now() - since;
        drawn = finer(w, h, Math.max(1, ...ratios), (c) => {
            c.fillStyle = look.ground;
            c.fillRect(0, 0, w, h);
            drawSporeRow(c, rows, cell.block.sort, geo, imageOf, edgePatch);
        });
    } finally {
        edgesFree();
    }
    sharpenFrames(drawn, rows.length, geo, sharpenFor(Math.min(...ratios, Infinity)));
    g.save();
    g.translate(x, y);
    g.drawImage(drawn, 0, 0);
    drawn.width = drawn.height = 0;
    const b = unscaled ? null : cell.barOver ? rowBarOver(cell, geo, rows.length, mm)
        : barGeometry(cell, w, h, mm, 1 / geo.pxPerUm);
    // Bar, medium and label as the page draws them (plates.js, rowWords; plateparts.js, rowWriting).
    writeOnCanvas(g, cell, mm, rowWriting(g, cell, b, rowTexts(cell, w, h, mm, rows, b, strips), look));
    g.restore();
    images.forEach(letGo);
    return ok;
}

/** The frames of a row sharpened, each by itself (rowGeometry's places). */
function sharpenFrames(canvas, n, geo, amount) {
    if (!(amount > 0)) return;
    const g = canvas.getContext('2d');
    for (let i = 0; i < n; i++) {
        const fx = geo.x0 + (i % geo.cols) * (geo.fw + geo.gap), fy = geo.y0 + Math.floor(i / geo.cols) * (geo.fh + geo.gap);
        // Whole pixels inside the frame: its very edge is smoothed into the line beside it.
        const x = Math.max(0, Math.ceil(fx)), y = Math.max(0, Math.ceil(fy));
        const w = Math.min(canvas.width, Math.floor(fx + geo.fw)) - x, h = Math.min(canvas.height, Math.floor(fy + geo.fh)) - y;
        if (w < 3 || h < 3) continue;
        const piece = document.createElement('canvas');
        piece.width = w;
        piece.height = h;
        piece.getContext('2d').drawImage(canvas, x, y, w, h, 0, 0, w, h);
        g.drawImage(sharpenCanvas(piece, amount), x, y);
    }
}

/* --- Words on the page ------------------------------------------------------ */
const fontOf = (run, px) => `${run.italic ? 'italic ' : ''}${run.bold ? 700 : 400} ${px}px ${PAGE_FONT}`;

/* THE DETAILS' SIGNS ON PAPER (plateparts.js, DETAIL_ICONS): each drawn
   from the page's own icon library into a picture, once per ink — black
   and white are all the words take — before the first cell is drawn, so
   drawRow stays a plain sequence of strokes. 1 em wide, .3 em of air. */
const ICON_EM = 1, ICON_AIR = .3;
const iconImages = new Map();
async function detailIconsReady() {
    const jobs = [];
    for (const name of new Set(Object.values(DETAIL_ICONS))) {
        for (const ink of ['#000000', '#ffffff']) {
            const key = name + ink;
            if (iconImages.has(key)) continue;
            // The library's own drawing, sized for the picture and inked — no second drawing here.
            const node = icon(name);
            node.setAttribute('width', '96');
            node.setAttribute('height', '96');
            node.setAttribute('color', ink);
            // Bold, as the page draws it (plates.css, .plate-detail-icon).
            node.setAttribute('stroke-width', '2.7');
            const markup = new XMLSerializer().serializeToString(node).replace(/currentColor/g, ink);
            const img = new Image();
            img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(markup);
            iconImages.set(key, img);
            jobs.push(img.decode().catch(() => {}));
        }
    }
    await Promise.all(jobs);
}

function rowWidth(g, row, px) {
    let w = 0;
    for (const run of row) {
        if (run.icon || run.swatch) { w += px * (ICON_EM + ICON_AIR); continue; }
        g.font = fontOf(run, px);
        w += g.measureText(run.s).width;
    }
    return w;
}

/** `foot`: how far below yMiddle the words are set — 0 with the canvas' own middle, TYPE_FOOT where they stand on their foot (detailsTile). */
function drawRow(g, row, x, yMiddle, px, foot = 0) {
    let at = x;
    for (const run of row) {
        if (run.swatch) {
            // The spore print's colour, as the page draws it (plates.css, .plate-swatch).
            const ink = g.fillStyle;
            const s = px * .9;
            g.fillStyle = run.swatch;
            g.fillRect(at, yMiddle - s / 2, s, s);
            g.lineWidth = Math.max(1, px * .06);
            g.strokeStyle = 'rgba(0, 0, 0, .35)';
            g.strokeRect(at, yMiddle - s / 2, s, s);
            g.fillStyle = ink;
            at += px * (ICON_EM + ICON_AIR);
            continue;
        }
        if (run.icon) {
            const ink = String(g.fillStyle).toLowerCase() === '#ffffff' ? '#ffffff' : '#000000';
            const img = iconImages.get(run.icon + ink);
            if (img?.complete && img.naturalWidth) g.drawImage(img, at, yMiddle - px * ICON_EM * .55, px * ICON_EM, px * ICON_EM);
            at += px * (ICON_EM + ICON_AIR);
            continue;
        }
        g.font = fontOf(run, px);
        g.fillText(run.s, at, yMiddle + foot);
        at += g.measureText(run.s).width;
    }
}

/** A details box's or a values text's rows and where they stand: its box on the page and its words in it. Null where it says nothing. */
function itemMeasure(g, item, { pics, values, style, mm, textRim }, box) {
    const px = item.pt * PT_MM * mm;
    const lh = px * LINE_ITEM;
    /* A soft ground keeps the box a white or black one has (28.11.2026:
       „unscharf ändert den Rand außenrum" — the words jumped when the
       ground changed); only words on no ground stand bare. */
    const [padX, padY] = itemPad(item, mm, textRim);
    // A width pulled by hand (plates.js, itemResize): the words wrap or stand within it.
    const pulled = item.w > 0 ? item.w * box.w : null;
    // No free text since 09.11.2026 — the editor and the server let none through (plates.js, adopt).
    let rows = item.kind === 'info' ? detailsRows(item, values)
        : item.kind === 'values' ? valuesRows(item, rowsFor(pics, item, style), pics)
            : item.kind === 'keying' ? keyingRows(item, values?.keyings) ?? [] : [];
    /* A keying way wraps where the cell ends, less the bar's margin — as
       the editor's max-width does (plates.js, layoutCell); a row's air goes
       before the first of its wrapped lines. */
    if (item.kind === 'keying') {
        g.font = `400 ${px}px ${PAGE_FONT}`;
        const width = (pulled ?? Math.max(40, (1 - item.x) * box.w - EDGE_MM * mm)) - 2 * padX;
        rows = rows.flatMap(row => wrap(g, row, px, width)
            .map((line, i) => (i === 0 && row.gap ? Object.assign(line, { gap: row.gap }) : line)));
    }
    if (rows.length === 0) return null;
    const x = box.x + item.x * box.w, y = box.y + item.y * box.h;
    // A values text's names stand as a column beside its rows (valuesRows, lead).
    const leadW = Math.max(0, ...rows.map(r => (r.lead ? rowWidth(g, [{ s: r.lead }], px) : 0)));
    const own = leadW + Math.max(...rows.map(r => rowWidth(g, r, px))) + 2 * padX;
    /* THE BOX AS WIDE AS IT WAS PULLED, never narrower than its words; the
       words stand in it as a block, left, in the middle or right (item.align)
       — a values text's columns stay one under the other. */
    const w = Math.max(own, pulled ?? 0);
    const shift = (w - own) * (item.align === 'center' ? .5 : item.align === 'right' ? 1 : 0);
    // A values text's rows may carry air before them (valuesRows: gap in lines).
    const tops = [];
    let used = 0;
    for (const row of rows) {
        used += (row.gap ?? 0) * lh;
        tops.push(used);
        used += lh;
    }
    /* THE HEIGHT AS IT WAS PULLED (28.11.2026), never lower than the
       words; they stand in it at the top, in the middle or at the bottom
       (item.valign), as in the editor (plates.js, layoutCell). */
    const ownH = used + 2 * padY;
    const h = Math.max(ownH, item.h > 0 ? item.h * box.h : 0);
    const drop = (h - ownH) * (item.valign === 'middle' ? .5 : item.valign === 'bottom' ? 1 : 0);
    return { rows, tops, px, lh, x, y, w, h, padX, padY, leadW, shift, drop };
}

/** A details box or a values text lying on the cell, its ground behind it.
 *  `pass` 'soft' lays only its soft ground, 'words' all but that (drawCell
 *  puts the insets between the two); 'all' both at once. `joined`: what
 *  lies edge to edge with it (joinedOn). */
function drawItem(g, item, at, box, inkFor, pass = 'all', joined = null) {
    if (pass === 'soft' && item.ground !== 'soft') return;
    const m = itemMeasure(g, item, at, box);
    if (!m) return;
    const { mm, textRim } = at, { rows, tops, px, lh, padX, padY, leadW, shift, drop } = m;
    const { x, y, w, h } = joined ? { x: box.x + joined.l, y: box.y + joined.t, w: joined.r - joined.l, h: joined.b - joined.t } : m;
    const paper = paperOf(item);
    // Its corners and its frame (plateparts.js, boxCorners, frameSides) — only what shows a box has either, and only that is `joined`.
    const radii = joined ? boxCorners(at.layout, joined, box.w, box.h, mm) : [0, 0, 0, 0];
    const rim = item.frame ? frameSides(x - box.x, y - box.y, w, h, box.w, box.h, textRim.w, mm, joined?.share) : null;
    let ink;
    if (!paper) {
        /* The ink read off the bare picture, then a soft ground blurs it —
           as under a label (writeOnCanvas): around the box's inside, so it
           reaches as far past the words as under a label, and across the
           whole of a pulled width. */
        if (pass === 'soft') {
            softOnCanvas(g, softRect(x + padX, y + padY, w - 2 * padX, h - 2 * padY, mm), mm, softStrength(item.softBlur));
            return;
        }
        ink = inkFor(x, y, w, h);
        if (item.ground === 'soft' && pass === 'all') softOnCanvas(g, softRect(x + padX, y + padY, w - 2 * padX, h - 2 * padY, mm), mm, softStrength(item.softBlur));
    } else {
        // The ground may let the picture through (plates.js, opacityControl); the words keep their ink.
        g.save();
        g.globalAlpha = Math.min(100, Math.max(10, item.groundOpacity ?? 100)) / 100;
        g.fillStyle = paper.fill;
        g.fill(new Path2D(paperPath(x, y, w, h, radii, rim)));
        g.restore();
        ink = paper.ink;
    }
    // Its frame, inside the box and under the words (plateparts.js, frameSides).
    if (rim) {
        g.fillStyle = textRim.color;
        g.fill(new Path2D(rimPath(x, y, w, h, radii, rim, textRim.w, joined?.share)), 'evenodd');
    }
    g.fillStyle = ink;
    rows.forEach((row, i) => {
        if (row.lead) drawRow(g, [{ s: row.lead }], x + padX + shift, y + padY + drop + tops[i] + lh / 2, px);
        drawRow(g, row, x + padX + shift + leadW, y + padY + drop + tops[i] + lh / 2, px);
    });
}

/** A cell of details: its ground, its rows wrapped at the cell's width. */
function detailsTile(g, d, values, box, mm) {
    const paper = paperUnder(d);
    g.fillStyle = paper.fill;
    g.fillRect(box.x, box.y, box.w, box.h);
    const px = d.pt * PT_MM * mm;
    const lh = px * LINE_TILE;
    const at = tileTextAt(d, box.w, box.h, mm);
    // A row's air (detailsRows, GAP_LINES) goes before the first of its wrapped lines.
    const lines = detailsRows(d, values).flatMap(row => wrap(g, row, px, at.width)
        .map((line, i) => (i === 0 && row.gap ? Object.assign(line, { gap: row.gap }) : line)));
    g.fillStyle = paper.ink;
    /* WORDS IN THE MIDDLE ARE SET ON THEIR FOOT (01.01.2027): the canvas'
       „middle" is each browser's own idea of it — in Chrome it puts 11 pt a
       quarter of a millimetre higher than the page shows them, and in a
       footer of 9 mm that is no middle any more. */
    const first = d.mid ? tileMiddle(d, box.h, lines.reduce((s, row) => s + ((row.gap ?? 0) + 1) * lh, 0), mm) : at.top;
    const foot = d.mid ? TYPE_FOOT * px : 0;
    g.save();
    if (d.mid) g.textBaseline = 'alphabetic';
    let top = 0;
    for (const row of lines) {
        top += (row.gap ?? 0) * lh;
        drawRow(g, row, box.x + at.left, box.y + first + top + lh / 2, px, foot);
        top += lh;
    }
    g.restore();
}

/** A row of runs broken into lines no wider than `width`, at the spaces. */
function wrap(g, row, px, width) {
    const lines = [[]];
    let used = 0;
    for (const run of row) {
        /* A sign or a colour square is one piece, never split — it had no
           words to split, and a details tile with signs broke on it. */
        if (run.icon || run.swatch) {
            const w = px * (ICON_EM + ICON_AIR);
            if (used + w > width && used > 0) {
                lines.push([]);
                used = 0;
            }
            lines[lines.length - 1].push(run);
            used += w;
            continue;
        }
        for (const word of run.s.split(/(\s+)/)) {
            if (word === '') continue;
            g.font = fontOf(run, px);
            const w = g.measureText(word).width;
            const space = /^\s+$/.test(word);
            if (used + w > width && used > 0 && !space) {
                lines.push([]);
                used = 0;
            }
            if (space && used === 0) continue;
            lines[lines.length - 1].push({ ...run, s: word });
            used += w;
        }
    }
    return lines;
}

/* --- Files -------------------------------------------------------------------- */

/**
 * The canvas as JPEG bytes, marked with its density — an A4 page. The
 * browser's encoder writes a JFIF header without a density unit, and an
 * image program then prints the page at 72 dpi — many times A4. The
 * header's unit and densities are set where the encoder put them.
 */
export async function jpegBytes(canvas, density = DPI) {
    const dpi = Math.round(density);
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', .92));
    const bytes = new Uint8Array(await blob.arrayBuffer());
    const jfif = bytes[2] === 0xFF && bytes[3] === 0xE0
        && bytes[6] === 0x4A && bytes[7] === 0x46 && bytes[8] === 0x49 && bytes[9] === 0x46;
    if (jfif) {
        bytes[13] = 1;                              // dots per inch
        bytes[14] = dpi >> 8; bytes[15] = dpi & 255;
        bytes[16] = dpi >> 8; bytes[17] = dpi & 255;
    }
    return { bytes, w: canvas.width, h: canvas.height };
}

/** A PDF string that carries any letter: UTF-16 with its byte-order mark, as hex. */
function pdfText(s) {
    let hex = 'FEFF';
    for (let i = 0; i < s.length; i++) hex += s.charCodeAt(i).toString(16).padStart(4, '0').toUpperCase();
    return `<${hex}>`;
}

/**
 * The pages as one PDF — each JPEG filling an A4 page.
 * @param {{bytes: Uint8Array, w: number, h: number}[]} pages
 */
export function pdfBlob(pages, title) {
    const enc = new TextEncoder();
    const parts = [];
    const offsets = [];
    let length = 0;
    const push = (x) => {
        const b = typeof x === 'string' ? enc.encode(x) : x;
        parts.push(b);
        length += b.length;
    };
    const obj = (n, body) => {
        offsets[n] = length;
        push(`${n} 0 obj\n${body}\nendobj\n`);
    };
    // The header, and a comment of high bytes that tells a reader the file is binary.
    push('%PDF-1.4\n');
    push(new Uint8Array([0x25, 0xE2, 0xE3, 0xCF, 0xD3, 0x0A]));

    const now = new Date();
    const two = (n) => String(n).padStart(2, '0');
    const stamp = `${now.getFullYear()}${two(now.getMonth() + 1)}${two(now.getDate())}${two(now.getHours())}${two(now.getMinutes())}${two(now.getSeconds())}`;
    obj(1, '<< /Type /Catalog /Pages 2 0 R >>');
    obj(2, `<< /Type /Pages /Kids [${pages.map((_, i) => `${4 + 3 * i} 0 R`).join(' ')}] /Count ${pages.length} >>`);
    obj(3, `<< /Title ${pdfText(title)} /Producer (YASAIMAPP) /CreationDate (D:${stamp}) >>`);
    const [pw, ph] = A4_PT;
    pages.forEach((p, i) => {
        const n = 4 + 3 * i;
        obj(n, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pw} ${ph}] `
            + `/Resources << /XObject << /Im${i} ${n + 1} 0 R >> >> /Contents ${n + 2} 0 R >>`);
        offsets[n + 1] = length;
        push(`${n + 1} 0 obj\n<< /Type /XObject /Subtype /Image /Width ${p.w} /Height ${p.h} `
            + `/ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${p.bytes.length} >>\nstream\n`);
        push(p.bytes);
        push('\nendstream\nendobj\n');
        const draw = `q ${pw} 0 0 ${ph} 0 0 cm /Im${i} Do Q`;
        obj(n + 2, `<< /Length ${draw.length} >>\nstream\n${draw}\nendstream`);
    });
    const count = 4 + 3 * pages.length;
    const xref = length;
    push(`xref\n0 ${count}\n0000000000 65535 f \n`);
    for (let n = 1; n < count; n++) push(`${String(offsets[n]).padStart(10, '0')} 00000 n \n`);
    push(`trailer\n<< /Size ${count} /Root 1 0 R /Info 3 0 R >>\nstartxref\n${xref}\n%%EOF\n`);
    return new Blob(parts, { type: 'application/pdf' });
}

/** A file name from the find: „Boletus edulis Y-3111 Tafel 2". */
export function fileBase(values, number) {
    const parts = [values.species, values.number, t('Tafel') + (number > 1 ? ' ' + number : '')]
        .filter(Boolean).join(' ');
    return parts.replace(/[\\/:*?"<>|]+/g, '-').replace(/\s+/g, ' ').trim();
}
