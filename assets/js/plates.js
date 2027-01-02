/**
 * PLATES — A4 compositions of a find's pictures (06.10.2026, migration
 * 0155; what is stored and who may touch it: includes/plates.php).
 *
 * THE GOAL THE PHOTO VIEWER WORKS TOWARDS (with two plates of
 * the late Matthias Reul in hand: „Solche Tafeln sind quasi das Ziel, auf
 * das ich hinarbeite mit dem Bildbetrachter"). Pictures cut to rectangles,
 * edge to edge with a fine line between them, each with its own scale bar,
 * a few texts, a field with the find's details wherever he puts it — one
 * A4 page, sometimes two. Built after a draft in the browser pane; his
 * answers to it are the rules below.
 *
 * THE PAGE IS A TREE (plates.php says why): a cell splits side by side or
 * one above the other, and dropping a picture on a cell's EDGE does the
 * splitting by itself — „ein bisschen komfortabel das Ganze vorbauen".
 * The middle replaces. The mouse wheel zooms into the picture, dragging
 * moves the cutout, the line between two cells drags their share.
 *
 * THE SCALE BAR IS NEVER DRAWN BY HAND. It comes from the picture's own
 * calibration through the cutout's zoom: a round length (Reul's 20, 30,
 * 50, 200 µm) near a fifth of the cell's width, black on a light ground
 * and white on a dark one. Every size on the page is in millimetres of
 * A4, so what the screen shows is what the printer draws — and because
 * every picture carries its bar, a plate printed smaller stays true
 * („Rand erstmal ohne, kann man immer noch im Drucker
 * verkleinern. Durch den Maßstab … ist das ja relativ egal").
 *
 * NO FOOTER, A FIELD („nicht so wie bei einem Word-Dokument
 * … sondern wirklich ein eigenes Feld, das ich irgendwo hinsetzen kann"):
 * „Fundangaben" lies on a picture as a box or fills a cell of its own,
 * and its ticks choose what it shows. The values are read from the find
 * every time the plate is drawn — a determination corrected tomorrow
 * stands corrected on the plate.
 *
 * AT THE DESK ONLY, like the picture strip: dragging and dropping onto a
 * page of A4 wants a mouse and room. Whoever is not the maker gets the
 * same window to look at, without the tools.
 */

import { t, lang } from './i18n.js';
import { iconHtml } from './icons.js';
import { shortcutsProvide, typingIn } from './shortcuts.js';
import { confirm, ask, popupMenu } from './dialogs.js';
import { toast } from './toast.js';
import { settings } from './settings.js';
import { subjectGroups } from './gallerysort.js';
import {
    detailLabels, DETAIL_GAP, notePtOf, PT_MM, LINE_ITEM, LINE_TILE, insetFrame, textFrame, frameSides, insetContent, insetBoxOn, isBoxed, joinBoxes, paperPath, rimPath, pageEdgeOf, itemPad,
    pageMargin, PAGE_EDGES, kidEdges, cellCorners, boxCorners, cornersInside, roundPath, typeAir, LABEL_AIR, TILE_PAD, clamp, esc,
    load, loadAnew, loadFor, picView, pictureOf, measureBack, aspectOf, inkAt, umPerShownPx, cutout, barGeometry, mediaGeometry, labelGeometry, pictureLabel, creditOf, creditGeometry, pictureCredit, rowCredit, pictureMarks, rowMediaLabel, rowLabelSubs, rowLabel, rowWord, drawMedia, detailsHtml,
    ROW_AIR_MIN_CROP, labelShortens, seriesHeld, partsOf, cropsOf, countsOf, countKeysOf, blockName, rowsOf, rowsFor, marksOf, straightOf, valuesRows, cystidShown, keyingRows, blockPlotInner, plotEvenSize, plotIsEven, paperOf, paperUnder, plotGroundRect, rowGeometry, rowStripsOf, rowTexts, drawSporeRow, drawBar, rowLook, rowInk, rowBarOver, inkOnCanvas, tileTextAt, tileWidth, tileMiddle, ROW_PAD_THIN, EDGE_MM, WORDS_EDGE, catchLine, catchHeld, besideMiddle, stayPut, styleShown, findShown,
    inkFor, softRect, softWanted, softStrength, writeOnCanvas, rowWriting, SOFT_FEATHER, SOFT_FEATHER_Y, SOFT_BLUR,
} from './plateparts.js';
import { valueLines, CROP_LAYER, cropBlock, cystidStacked, CYSTID_SHOWS } from './measurestats.js';
import { seriesSplit, seriesKey, seriesName, seriesCategory, seriesTicked, seriesTickSet, markWhole, markWord, plateSeriesFollow, platePartFollow } from './measureseries.js';
import { mediaLabel } from './media.js';
import { developEmpty, developThumb } from './develop.js';
import { renderPage, jpegBytes, pdfBlob, fileBase } from './plateprint.js';
import { noteLayers, measureLayers, notesSized, noteShapes, noteSvg } from './plateannot.js';
import { ARROW_WEIGHTS, arrowWeightOf, arrowWeightSet, arrowTextLook, arrowWordsGrip, textStep } from './measuredraw.js';
import { subjectIcon, subjectWord } from './subjecticons.js';
import { edgePatch, edgeOf, edgeModelNow, edgeModelAsked } from './edgefill.js';
import * as inpaint from './inpaint.js';
import { vocab, vocabPhrase } from './vocabulary.js';
import { hoverPick } from './hoverpick.js';
import { personName } from './names.js';
import * as imageZoom from './imagezoom.js';

// The place with land and state, as he always writes it (08.10.2026) —
// the municipality alone stays a tick away.
const DETAILS_DEFAULT = ['species', 'number', 'date', 'place_full', 'finder', 'determiner'];

// Text sizes in steps, in points — what a printer and a reader both know.
const PT_STEPS = [6, 7, 8, 9, 10, 11, 12, 14, 16, 18, 20, 24, 28, 32, 40, 48];
// The tiles in „Belege": a page this many pixels wide.
const MINI_W = 64;

/* --- The tree ------------------------------------------------------------
   Cells carry an id while the editor holds them, so a drag can name its
   source; bare() takes the ids off again for saving. */
let seq = 0;
// med: the corner of the picture's medium (plateparts.js, mediaGeometry) — off until asked for;
// medFull its words written out (media.js, mediaLabel); label the same for its name, labelMarks the marks shown behind it (pictureLabel).
// credit the corner of the photographer, on a photo that is not the plate maker's own (plateparts.js, creditOf); creditLine a row's in a line of its own.
// BOTH ABSENT WHERE THEY ARE OFF (bare, plates.php): a field every cell carries would have changed the hash of every page kept in the cloud, and each would have been drawn anew for nothing (pageHash).
// ink the colour of each of that writing, {bar, med, label, credit} → 'black' / 'white', absent read off the picture; soft {bar, med, label, credit} → true where the picture beneath is blurred (plateparts.js, softOnCanvas).
const cellNew = (pic = null, rest = {}) => ({ t: 'cell', id: ++seq, pic, z: 1, cx: .5, cy: .5, bar: 'br', barOver: false, med: 'off', medFull: false, medLine: false, label: 'off', labelLine: false, labelShort: false, labelDoubt: false, labelMarks: [], ink: {}, soft: {}, info: null, block: null, items: [], stacked: false, ...rest });
const splitNew = (dir, kids, sizes) => ({ t: 'split', dir, kids, sizes: sizes ?? kids.map(() => 1 / kids.length) });
const detailsNew = (pt = 9) => ({ fields: [...DETAILS_DEFAULT], labels: true, flow: 'lines', pt, ground: 'none' });

function cellsOf(node, out = []) {
    if (node.t === 'cell') out.push(node); else node.kids.forEach(k => cellsOf(k, out));
    return out;
}
/** A stored tree made editable: ids on the cells, every field present. */
/** The cells of a tree and the cells inside their insets — where a
 *  cutout may be open. */
function cellsWithInsets(node) {
    return cellsOf(node).flatMap(c => [c, ...c.items.filter(i => i.kind === 'inset').map(i => i.cell)]);
}

function adopt(node) {
    if (node?.t === 'split') {
        node.kids.forEach(adopt);
        return node;
    }
    /* NO FREE TEXT ON A PLATE since 09.11.2026 („die Tafel ist
       einfach nur … eine Zusammenstellung, und trägt keine weiteren
       Informationen" — free words belong to the find). A text stored
       before goes when the plate is read; its next save forgets it, and
       the server drops one as well (plates.php, plate_node). */
    // A row stored with the old „schmal" (2 mm) takes today's (ROW_PAD_THIN).
    if (node.block?.kind === 'row' && node.block.pad === 2) node.block.pad = ROW_PAD_THIN;
    return Object.assign(node, cellNew(node.pic ?? null, {
        z: node.z ?? 1, cx: node.cx ?? .5, cy: node.cy ?? .5, bar: node.bar ?? 'br', barOver: node.barOver ?? false, med: node.med ?? 'off', medFull: node.medFull ?? false,
        medLine: node.medLine ?? false, labelLine: node.labelLine ?? false, labelShort: node.labelShort ?? false, labelDoubt: node.labelDoubt === true, label: node.label ?? 'off', labelMarks: node.labelMarks ?? [], ink: writingOf(node.ink, v => v !== 'auto' && v), soft: writingOf(node.soft, v => typeof v === 'boolean'),
        info: node.info ?? null, block: node.block ?? null, items: (node.items ?? []).filter(i => i.kind !== 'text'), notes: node.notes ?? [],
        measures: node.measures ?? [], stacked: node.stacked === true,
    }));
}
/* THE WRITING'S INK AND SOFT GROUND PER PIECE (09.11.2026: „für
   jeden Text einzeln … unten rechts trifft Auto zu, unten links für das
   Medium nicht"). The first build of the same day held ONE value for the
   whole cell — a plate saved meanwhile carries a word or a bool, and it
   counts for all three. */
function writingOf(v, keep) {
    const all = typeof v === 'string' || typeof v === 'boolean' ? { bar: v, med: v, label: v } : (v && typeof v === 'object' ? v : {});
    const out = {};
    for (const key of ['bar', 'med', 'label', 'credit']) {
        if (keep(all[key])) out[key] = all[key];
    }
    return out;
}
/* THE AUTOSAVE COMPARES THIS AS TEXT, so one shape per thing. A cell's
   ink and soft come back from the server as [] when nothing is chosen —
   PHP decodes the stored {} as an empty array and writes it out so — while
   the editor holds {}; the two never matched, and every answer of the
   server set off the next save, every few seconds (09.11.2026). */
const bare = (layout) => JSON.parse(JSON.stringify(layout, (k, v) => (k === 'id' || (k === 'credit' && v === 'off') || (k === 'creditLine' && v !== true) ? undefined
    : (k === 'ink' || k === 'soft' || k === 'softBlur') && Array.isArray(v) ? {} : v)));
const content = c => ({ pic: c.pic, z: c.z, cx: c.cx, cy: c.cy, bar: c.bar, barOver: !!c.barOver, med: c.med ?? 'off', medFull: !!c.medFull, medLine: !!c.medLine, labelLine: !!c.labelLine, labelShort: !!c.labelShort, labelDoubt: !!c.labelDoubt, label: c.label ?? 'off', labelMarks: c.labelMarks ?? [], credit: c.credit ?? 'off', creditLine: !!c.creditLine, ink: c.ink ?? {}, soft: c.soft ?? {}, softBlur: c.softBlur ?? {}, info: c.info, block: c.block, items: c.items, notes: c.notes ?? [], measures: c.measures ?? [], stacked: !!c.stacked, ...(c.notePt ? { notePt: c.notePt } : {}) });
// All the lines a values text may show — and since 07.10.2026 all of them
// when it is laid down, the average too („bei den Werten ist der
// Durchschnitt initial nicht angehakt … dass der angehakt ist, jedenfalls
// wenn ich es nicht geändert habe").
/* 'spread' — count, spread and outliers (measurestats.js, spreadText,
   09.11.2026) — is a fourth line one ticks; a new values text starts
   with the classic three, as the books print them. */
const VALUE_KEYS = ['range', 'qn', 'mean', 'spread'];
// What a values text may leave out (plateparts.js, valuesRows), in the server's order (plates.php, PLATE_WITHOUT).
const COUNT_KEYS = ['count', 'lamellulae', 'ratio'];
const WITHOUT_KEYS = ['q', ...COUNT_KEYS, ...CYSTID_SHOWS.range, ...CYSTID_SHOWS.mean];
const valuesNew = (layer, mark, pt = 9) => ({ kind: 'values', layer, mark, lines: ['range', 'qn', 'mean'], name: true, pt, ground: 'none' });

/**
 * @param {{request: Function, point: (id: number) => ?object,
 *          pictures: (id: number) => object[], details: (id: number) => object,
 *          mayMake: (id: number) => boolean, photoTitles: () => ?string[],
 *          me: {id: number, name: string},
 *          inPage?: () => boolean, showPlate?: (plate: object) => void}} host
 *   inPage     OPTIONAL: true where the editor stands IN the page — the
 *              Fundbrowser's tab „Tafeln" (12.10.2026); it then opens with
 *              show() and stays open between plates
 *   showPlate  OPTIONAL: where a plate is opened from outside its row (the
 *              find's face beside the texts) — the host's own way to it
 */
/* Device pixels a strip picture may span before its 320-px preview gives
   way to the larger file — a third of upscaling, then it shows. */
const STRIP_SHARP = 440;

export function mountPlates(host) {
    /* The pictures as they are seen — turned and cut as developed (plateparts.js, picView). */
    const picturesOf = (id) => host.pictures(id).map(picView);
    /** The open find's pictures by their key, as ONE plate reads them: which are not its maker's own (plateparts.js, creditOf). A new plate is mine. */
    function picsFor(p) {
        const maker = p?.user_id != null ? { id: p.user_id, name: p.maker } : host.me;
        return new Map(picturesOf(pointId).map(x => [x.key, { ...x, ...creditOf(x, maker) }]));
    }

    const win = document.getElementById('plate-window');
    const row = document.getElementById('d-plates');
    if (!win || !row) return { show() {} };

    const stage    = document.getElementById('plate-stage');
    const pageEl   = document.getElementById('plate-page');
    const strip    = document.getElementById('plate-strip');
    const stripEdge = document.getElementById('plate-strip-edge');
    const mainEl   = win.querySelector('.plate-main');
    const pagesBox = document.getElementById('plate-pages');
    const selBox   = document.getElementById('plate-selection');
    const note     = document.getElementById('plate-note');
    const savedLine = document.getElementById('plate-saved');
    const deleteBtn = document.getElementById('plate-delete');
    const desk = window.matchMedia('(min-width: 861px)');

    let pointId = 0;
    let plates = [];          // the find's plates as the server gave them
    let ready = false;        // the migration is in
    let answeredFor = 0;      // the find the server has named the plates of (show)
    let cloudReady = false;   // a drawn page has a cloud to go to (plates.php GET, plate_images.php)

    // The open plate.
    let plate = null;         // {id, mine, maker, …} or a new one's {id: null}
    let layout = null;        // the working copy, with ids
    let pageAt = 0;
    let editable = false;
    let savedJson = '';
    let selected = null;      // {cell, item} — item null for a details tile
    /* THE CUTOUT MOVES ONLY ON PURPOSE (06.10.2026: „dass ich
       gerade mit dem Touchpad viel zu oft die Bilder aus Versehen verschiebe
       oder zoome. Hier sollte es einen eigenen Button für geben. Ansonsten
       sind die Bilder fix"). A touchpad's two-finger scroll is a wheel, and
       every pass over a picture zoomed it. Now a DOUBLE CLICK on the picture
       opens it for the wheel and the drag (08.11.2026 — before,
       a button „Ausschnitt ändern" did, and the double click opened the
       viewer); a second double click, a click beside it, Enter or Escape
       closes it again. One cell at a time. */
    let framing = null;       // the cell whose cutout is open, or null
    let stripGroup = null;    // the group the strip's menu shows, by its name
    let stripWatch = null;    // the ResizeObserver on the strip's list
    let view = 1;             // the page's size on the screen, 1 = it fits the stage
    let toolsHeld = null;     // a cell whose row stays while the pointer is on a line beside it
    let pics = new Map();     // key -> picture of this find
    let values = {};          // the find's details

    /* THE ACCOUNT'S HAND (measure_style 'plate', includes/photos.php says
       what it holds and what not): a new plate starts with its lines, a new
       text, details field or values text with its size — and whatever the
       editor sets there becomes the hand for the next. Sent a moment after
       the last change, a run of A+ clicks being one wish. */
    const STYLE_DEFAULTS = { gutter: .6, gutter_color: '#ffffff', corner: 0, corner_edge: 'open', text_pt: 10, details_pt: 9, values_pt: 9 };
    const plateStyle = () => ({ ...STYLE_DEFAULTS, ...(host.style()?.plate ?? {}) });
    let styleWish = {};
    let styleTimer = null;
    function remember(key, value) {
        const style = host.style();
        if (style) style.plate = { ...plateStyle(), [key]: value };
        styleWish[key] = value;
        clearTimeout(styleTimer);
        styleTimer = setTimeout(() => {
            const plate = styleWish;
            styleWish = {};
            host.request('measure_style.php', { method: 'POST', body: JSON.stringify({ plate }) }).catch(() => {});
        }, 800);
    }
    const sizeKey = (kind) => ({ text: 'text_pt', info: 'details_pt', values: 'values_pt', keying: 'details_pt' })[kind];

    /* THE HAND PER KIND (08.11.2026: „können sich die ganzen
       Tafeleinstellungen auch ihre Einstellungen merken, dass man immer
       ziemlich gleiche Tafeln baut … die Fundangaben, wie ich die auswähle,
       ob ich die einzeilig will … bei den Reihen, ob ich da einen Rand will
       … ob ich den Maßstab im Bild haben will oder als Zeile drunter").
       What the panel last set for a kind is what the next one of that kind
       starts with — on the account, beside the sizes, so the phone builds
       the same plate as the desk. Only the HOW is kept, never the WHAT: the
       details' fields, never a values text's layer; a row's lines and
       margin, never its layer or its spores' air (that one is the find's,
       migration 0156). ONE STAYS OUT ON PURPOSE, his own call of 06.10.2026
       (includes/photos.php, 'plate'): the bar's corner ON A PICTURE
       („ziemlich individuell pro Bild" — where it stands depends on what
       the picture shows there). A row's bar is kept: it stands on the
       row's own ground. A values text's lines were out too („individuell
       pro Messreihe") until he asked for them the same evening („Die
       Zeilen der Werte auch merken"): the three of every layer — range,
       Q and count, average —; the part lines stay ticked, they are each
       layer's own.
       HAND_KEYS names what each kind keeps. Untouched, nothing changes:
       the defaults stand until the first setting is made. */
    const HAND_KEYS = {
        info: ['fields', 'labels', 'flow', 'frame', 'ground', 'shade', 'shadeInk', 'groundOpacity', 'softBlur', 'align', 'valign'],
        values: ['lines', 'name', 'frame', 'ground', 'shade', 'shadeInk', 'groundOpacity', 'softBlur', 'align', 'valign'],
        keying: ['show', 'label', 'frame', 'ground', 'shade', 'shadeInk', 'groundOpacity', 'softBlur', 'align', 'valign'],
        row: ['gap', 'gapColor', 'pad'],
        // The cell around a row, and a picture's cell: where its bar, medium and label stand.
        rowCell: ['bar', 'barOver', 'med', 'medFull', 'medLine', 'label', 'labelLine', 'labelShort', 'labelSub', 'credit', 'creditLine', 'ink', 'soft', 'softBlur'],
        plot: ['ground', 'shade', 'shadeInk', 'groundOpacity', 'spread', 'softBlur'],
        inset: ['frame'],
        pic: ['med', 'medFull', 'label', 'labelShort', 'credit', 'ink', 'soft', 'softBlur', 'notePt'],
    };
    const handOf = (kind) => ({ ...(plateStyle().hand?.[kind] ?? {}) });
    const CORNERS = ['tl', 'tr', 'bl', 'br'];
    /** A hand as a cell takes it: without the remembered corners (handTake), which are the tick's, not the cell's. */
    function handCell(kind) {
        const { barAt, medAt, labelAt, creditAt, ...rest } = handOf(kind);
        return rest;
    }
    /** Where a tick puts the bar, the medium, the label or the photographer: the last corner chosen for this kind of cell, else the default. */
    function cornerStart(cell, key, start) {
        const at = handOf(cell.block?.kind === 'row' ? 'rowCell' : 'pic')[key + 'At'];
        return CORNERS.includes(at) ? at : start;
    }
    function handTake(kind, from) {
        if (!from || !HAND_KEYS[kind]) return;
        /* A ROW'S BRACKETS ARE REMEMBERED AS A YES, not by their words: the
           next row may narrow to Ornament where this one showed
           Chrysozystide — what carries over is „say what it narrows to". */
        // Its own series stands there from the start (rowHand) and says nothing about the others.
        if (kind === 'rowCell') from = { ...from, labelSub: (from.labelMarks ?? []).some(sub => sub !== from.block?.mark) };
        const now = {};
        for (const key of HAND_KEYS[kind]) {
            if (from[key] !== undefined && from[key] !== null) now[key] = from[key];
        }
        const hand0 = plateStyle().hand?.[kind] ?? {};
        /* THE PHOTOGRAPHER'S CORNER IS SET AT ONE PHOTO AND MEANT FOR THE
           NEXT FRIEND'S (28.12.2026). In between stand one's own, whose
           cells know nothing of it — and any click at their label would
           have taken it out of the hand again. What a cell does not say
           stays as the hand has it — the size of the writing too. */
        for (const key of ['credit', 'creditLine', 'notePt']) {
            if (HAND_KEYS[kind].includes(key) && now[key] === undefined && hand0[key] !== undefined) now[key] = hand0[key];
        }
        /* THE LAST CORNER, KEPT APART FROM ON AND OFF (30.11.2026: „jedes
           Mal, wenn ich es einblende, kommt es nach rechts oben statt nach
           links oben"). The hand keeps the last STATE, and after hiding the
           label that state is 'off' — the corner it stood in was gone, and
           the tick put it back into the fixed default. `labelAt`, `medAt`,
           `barAt` and `creditAt` hold the last corner actually chosen; the tick takes
           it (cornerControl). They stay in the hand and never go into a cell
           (handCell). */
        for (const key of ['bar', 'med', 'label', 'credit']) {
            if (!HAND_KEYS[kind].includes(key)) continue;
            const at = CORNERS.includes(from[key]) ? from[key] : hand0[key + 'At'];
            if (at) now[key + 'At'] = at;
        }
        // A values text keeps which of the three lines it shows — its parts are its layer's.
        if (kind === 'values' && Array.isArray(now.lines)) now.lines = now.lines.filter(k => VALUE_KEYS.includes(k));
        /* WHAT IS LEFT OUT IS KEPT PER LAYER (01.01.2027): basidia go without
           Q, spores never — one memory for all would take the spores' Q along
           with the basidia's. */
        if (kind === 'values') {
            const without = { ...(hand0.without ?? {}) }, key = withoutKey(from);
            // Of Hebeloma's „nothing" is an answer too: one never answered for begins without the spans of A, M and B (valuesFor).
            if (from.without?.length > 0 || key !== from.layer) without[key] = from.without ?? [];
            else delete without[key];
            if (Object.keys(without).length > 0) now.without = without;
        }
        const hand = plateStyle().hand ?? {};
        if (JSON.stringify(hand[kind] ?? {}) === JSON.stringify(now)) return;
        remember('hand', { ...hand, [kind]: now });
    }
    /** Under which name the hand keeps what a values text leaves out: its
     *  layer's — and for Hebeloma's cystidia, cheilo and pleuro alike, one of
     *  their own: cystidia without Q at another genus say nothing about A, M
     *  and B. */
    const withoutKey = (item) => (cystidStacked(rowsFor(pics, item, styleNow())) ? 'hebeloma' : item.layer);
    /** What a new picture's cell starts with. */
    const cellHand = () => handCell('pic');
    /** What a new row's cell starts with — its brackets filled from its own rows. */
    function rowHand(block) {
        const { labelSub, ...hand } = handCell('rowCell');
        const subs = labelSub ? rowLabelSubs(block, rowsFor(pics, block, styleNow())) : [];
        /* A ROW OF ONE SERIES SAYS WHICH (29.12.2026) — two rows both called
           „Spores" would be no answer. Its name does that by itself; an
           addition of before is ticked, and the tick is there to take it off. */
        const own = typeof block?.mark === 'string' && block.mark !== '' && !markWhole(block.mark) ? [block.mark] : [];
        const labelMarks = [...new Set([...own, ...subs])];
        return labelMarks.length > 0 ? { ...hand, labelMarks } : hand;
    }
    /* WHAT THE PANEL SHOWS, for the hand to read after every change in it —
       one listener on the panel instead of a call in each of its thirty
       controls, so a control added later is remembered without being told.
       The controls change their thing first (their own listeners run before
       the event reaches the panel), so the snapshot is the new state. */
    let handAt = null;   // {kind, d, cell} — set by panelFill
    function handSoon() {
        if (!handAt) return;
        const { kind, d, cell } = handAt;
        if (kind === 'pic') return handTake('pic', cell);
        if (kind === 'row') {
            handTake('row', d);
            if (cell) handTake('rowCell', cell);
            return;
        }
        handTake(kind, d);
    }
    selBox.addEventListener('change', handSoon);
    selBox.addEventListener('click', handSoon);

    /* THE FIND'S OWN MARGINS (migration 0156, 07.10.2026) lie over the
       account's per layer, as in the photo window: a row without its own
       air takes the find's — an Ascobolus row its 250 %, the next find's
       spores their snug 118. Fetched with the find's plates; every drawing
       that asks a style asks this one. */
    let findAir = {};
    const styleNow = () => {
        const style = host.style();
        return style ? { ...style, spore_air: { ...(style.spore_air ?? {}), ...findAir } } : style;
    };

    /* --- The row in „Belege" ---------------------------------------------
       ABOVE THE HAUPTMOTIV („im Punktefenster noch über dem
       Hauptmotiv diese Kacheln anbieten"): one tile per plate, its first
       page drawn small from the thumbnails. The new one is a button among
       Aufnehmen and Auswählen — what one DOES stands at the top. */
    async function show(id) {
        /* ANOTHER FIND EMPTIES THE ROW AT ONCE; the same one keeps its tiles
           until the answer — the gallery redraws after every upload, and a
           row that blinked each time would look like it lost something. */
        if (id !== pointId) {
            plates = [];
            findAir = {};
            faces.clear();
            row.textContent = '';
            row.hidden = true;
            answeredFor = 0;
        }
        pointId = id;
        if (!id || id < 0 || !navigator.onLine) return;
        // The margins come beside the plates; the tiles redraw with them.
        host.request(`measure_style.php?point=${id}`)
            .then((air) => {
                if (id !== pointId) return;
                findAir = air?.air ?? {};
                if (plates.length > 0) drawRow();
            })
            .catch(() => {});
        let answer;
        try {
            answer = await host.request(`plates.php?point=${id}`);
        } catch {
            return;
        }
        if (id !== pointId) return;
        ready = answer?.ready === true;
        cloudReady = answer?.cloud === true;
        plates = answer?.plates ?? [];
        answeredFor = id;
        drawRow();
    }

    /* ONE PLACE FOR THE PLATES (06.10.2026: „das Label Tafel
       anzeigen, darunter einen Knopf Neue Tafel erstellen, falls keine Tafel
       erstellt wurde. Wenn eine da ist, einfach nur die Vorschau der
       Tafel"). The button beside Aufnehmen and Auswählen, the heading and
       the tile were three things for one; now the heading stands over the
       viewer's own plate — or the offer to make it —, and after it the
       other co-owners' plates, „von …" (each his own, plates.php says why).
       A tile is the way into its plate. The offer only where it can be
       taken: at the desk, for the holder and the co-owners, once there is
       a picture to lay out — on the phone without a plate the block stays
       away rather than stand as a heading over nothing. */
    function drawRow() {
        row.textContent = '';
        const pictures = picturesOf(pointId);
        /* ONE PICTURE IS ENOUGH (12.10.2026, first „mindestens zwei
           Bilder", then the same evening: „man kann ja auch auf einem
           einzelnen Foto seine Fundangaben einblenden wollen. Oder vielleicht
           sogar irgendwas gemessen haben mit einer Statistik"). */
        const offer = ready && !plates.some(p => p.mine) && desk.matches && host.mayMake(pointId) && pictures.length > 0;
        row.hidden = plates.length === 0 && !offer;
        if (row.hidden) return;
        const head = document.createElement('h4');
        head.className = 'photo-group-title';
        head.textContent = plates.length > 1 ? t('Tafeln') : t('Tafel');
        row.append(head);
        if (offer) {
            const make = document.createElement('button');
            make.type = 'button';
            make.className = 'button subtle small plate-make';
            make.innerHTML = iconHtml('plate') + esc(t('Neue Tafel erstellen'));
            make.addEventListener('click', () => openPlate(null));
            row.append(make);
        }
        const details = host.details(pointId);
        for (const p of plates) {
            const tile = document.createElement('button');
            tile.type = 'button';
            tile.className = 'plate-tile';
            const pages = p.layout.pages?.length ?? 0;
            tile.title = pages === 1 ? t('Tafel, eine Seite') : t('Tafel, %d Seiten', pages);
            // The one in the editor is drawn live — its picture in the cloud may lag a few seconds behind.
            miniPage(tile, p, MINI_W, picsFor(p), details, win.open && plate?.id === p.id);
            if (pages > 1) {
                const count = document.createElement('span');
                count.className = 'plate-tile-count';
                count.textContent = String(pages);
                tile.append(count);
            }
            if (!p.mine) {
                const by = document.createElement('span');
                by.className = 'plate-tile-by';
                by.textContent = t('von %s', personName(p.maker));
                tile.append(by);
            }
            // The plate standing in the editor is marked — in the Fundbrowser's tab it stays open beside the row.
            tile.classList.toggle('is-current', win.open && plate !== null && plate.id !== null && plate.id === p.id);
            tile.addEventListener('click', () => openPlate(p));
            renderMenu(tile, p);
            row.append(tile);
        }
    }

    /**
     * A plate's first page, small: THE PICTURE KEPT IN THE CLOUD where
     * there is one (plate_images.php, 13.10.2026: „damit man da schnell eine
     * Vorschau hat und nicht die Tafel jedes Mal neu bauen muss"), else —
     * or when it will not load, or $live — drawn here from the pictures'
     * previews, as before. A kept page that is old is drawn over likewise,
     * unless `old` says to show it meanwhile.
     */
    function miniPage(into, p, width, byKey, details, live = false, old = false) {
        const mini = document.createElement('div');
        mini.className = 'plate-page plate-mini';
        mini.style.width = width + 'px';
        mini.style.height = width * 297 / 210 + 'px';
        into.append(mini);
        if (!p.layout.pages?.[0]) return mini;
        const draw = () => {
            mini.textContent = '';
            mini.shown = 'live';   // what stands here, for the face that asks whether to draw again (faceSettle)
            /* The face draws from the pictures' large files, the row's tiles from their previews (below). */
            const ctx = { layout: p.layout, page: p.layout.pages[0], mm: width / 210, byKey, details, style: styleNow(), thumbs: width < 160, editable: false,
                          standIn: live === 'meanwhile' || (live === false && canLay(p)) };
            /* A find's face is a page to read (face, below) and is set
               large like the reading page; the strip's tiles, 64 px wide,
               show no readable word anyway and stay as they are — a page
               of 1260 px per tile would be work for nothing. */
            const drawn = width >= 160 ? drawPageShown(mini, ctx, width, width * 297 / 210) : (drawPage(mini, ctx), { root: mini, ctx });
            /* PLACED AGAIN WHEN IT COMES INTO SIGHT: the row is drawn while
               „Belege" may still be a hidden tab, and a cell that is not
               laid out measures nothing — the pictures would stand at 0 × 0
               until the next drawing. */
            new ResizeObserver(() => layoutAll(drawn.root, drawn.ctx)).observe(mini);
        };
        const kept = (p.images ?? []).find(x => x.page === 1);
        // `old`: a kept page that is no longer current is shown all the same — its new one is on the way (face).
        const current = !live && !!kept && keptCurrent(p, kept, byKey, details);
        if (!current && (live || !kept || !old)) {
            draw();
            return mini;
        }
        mini.shown = keptTag(kept);
        mini.old = !current;
        const img = document.createElement('img');
        img.className = 'plate-mini-image';
        img.alt = '';
        img.draggable = false;
        img.addEventListener('error', draw, { once: true });
        const address = keptAddress(p, kept);
        img.src = address;
        mini.append(img);
        /* THE FACE IN FULL (18.11.2026: „bei der Übersicht, bei
           der Tafelansicht immer die hochauflösende Tafel laden? Nicht nur
           das Vorschaubild"). The kept preview is 640 px on its long edge
           (plate_images.php) and stood soft at the face's size. It still
           comes first, at once; the page from the maker's cloud follows and
           takes its place once it is whole — where the cloud does not
           answer, the preview simply stays. The row's tiles keep the
           preview: 64 px show no more of a large one. */
        if (width >= 160) {
            const large = new Image();
            large.src = address + '&large=1';
            // Unpacked before it takes the place: swapped in at „load", the page stood white until it was.
            large.decode().then(() => { if (img.isConnected) img.src = large.src; }, () => {});
        }
        return mini;
    }

    /* A KEPT PAGE'S ADDRESS, NEW EACH TIME IT IS LAID (26.12.2026). It carried
       the hash alone, and the browser keeps such an address for good — so a
       page rendered again from the same plate („Tafel rendern") came back
       as the one it was to replace. `made`, the moment it was laid, joins it. */
    const keptTag = (kept) => `kept:${kept.hash}.${kept.made ?? ''}`;
    const keptAddress = (p, kept) => `${window.START_DATA.baseUrl}pages/plate_image.php?id=${p.id}&page=${kept.page}`
        + `&v=${kept.hash}${kept.made ? '.' + kept.made.replace(/\D/g, '') : ''}`;

    /* A KEPT PAGE IS SHOWN ONLY WHILE IT IS THE PLATE AS IT STANDS
       (13.12.2026: after a plate was worked on at two computers, the
       overview showed an old one for good, „auch mit einem Hard Refresh
       nicht"). The kept page is laid down seconds after a save, by
       whichever device holds the plate — until then, or when one went
       wrong, it is the page from before. Of one's own plate at the desk
       the page is hashed as the editor hashes it (imagesEnsureRun), and a
       page whose hash is not the kept one is drawn here from the pictures,
       as where none is kept; imagesEnsure lays the right one down meanwhile.
       Somebody else's plate is hashed in another drawing style; there the
       two moments decide — a page laid before the plate was last saved is
       old, and the plate is drawn from its pictures (26.12.2026: until
       then it was taken as it was, and only its maker's own computer could
       ever bring a new one). */
    function keptCurrent(p, kept, byKey, details) {
        if (!desk.matches) return true;
        if (p.may_edit !== true) return !kept.made || String(kept.made) >= String(p.updated_at ?? '');
        const lay = JSON.parse(JSON.stringify(p.layout));
        lay.pages.forEach(page => adopt(page.root));
        const plain = bare(lay);
        return pageCurrent(kept.hash, plain, 0, { pics: byKey, values: details, style: styleNow() });
    }

    /* WHAT WAS RENAMED IN THE PHOTO WINDOW, the server has put right in every
       plate of the find and answers with them. The list takes them as they
       are now. The plate OPEN here takes the change into what is being
       worked on AND into what counts as saved, and the new updated_at as its
       version — else its next save would be refused as coming from „another
       device", or would carry the old name back. `follow` changes one
       layout in place. */
    function platesFollowed(now, follow) {
        // The strip's presets are kept by the names of before.
        drafts.clear();
        chosenDraft = null;
        plates = now;
        const there = plate?.id ? now.find(x => x.id === plate.id) : null;
        if (there && layout) {
            follow(layout);
            const saved = JSON.parse(savedJson);
            follow(saved);
            savedJson = JSON.stringify(saved);
            plate = { ...plate, updated_at: there.updated_at };
        }
        if (win.open) {
            pics = picsFor(plate);
            stripDraw();
            render();
        }
        drawRow();
    }
    /* A SERIES OF MEASURES, renamed or no longer the only one of its label
       (29.12.2026, photowindow.js platesFollow; plates.php, series_follow). */
    document.addEventListener('seriesfollow', (e) => {
        const { point, change, plates: now } = e.detail ?? {};
        if (point !== pointId || !Array.isArray(now)) return;
        platesFollowed(now, lay => plateSeriesFollow(lay, change));
    });

    /* THE LAST LINE OF A PART MEASURE GOT ANOTHER NAME (01.01.2027,
       photowindow.js partRename; plates.php, part_rename). */
    document.addEventListener('partrenamed', (e) => {
        const { point, change, plates: now } = e.detail ?? {};
        if (point !== pointId || !Array.isArray(now)) return;
        platesFollowed(now, lay => platePartFollow(lay, change));
    });

    /* A NAME OF PICTURE CUTOUTS RENAMED in the photo window (22.11.2026,
       photowindow.js cropRename; plates.php, crop_rename). */
    document.addEventListener('cropsrenamed', (e) => {
        const { point, layer, from, to, plates: now } = e.detail ?? {};
        if (point !== pointId || !Array.isArray(now)) return;
        const rename = (node) => {
            if (!node) return;
            if (node.t === 'split') { (node.kids ?? []).forEach(rename); return; }
            // By the name alone, as the row reads it (cropBlock): an older row still names a structure's layer.
            if (typeof node.block?.crop === 'string' && cropBlock(node.block).crop === from) {
                node.block.layer = layer;
                node.block.crop = to;
            }
            for (const item of node.items ?? []) if (item.kind === 'inset') rename(item.cell);
        };
        platesFollowed(now, lay => (lay.pages ?? []).forEach(page => rename(page.root)));
    });

    /* --- Opening and closing -------------------------------------------- */

    /**
     * A PICTURE IN THE VIEWER, AND BACK (08.10.2026: „wenn ich in
     * der Tafel auf ein Bild doppelt klicke, sollte es im Bildbetrachter
     * aufgehen, und wenn ich den Bildbetrachter dann schließe, sollte ich
     * automatisch wieder in der Tafel landen"). The plate stays open under
     * the viewer — it is a window over a window —, and what the viewer
     * changed (a measurement, a text, a scale) is read again when it closes:
     * the pictures, the details, the strip, the page. Since 08.11.2026 the
     * way in is the button in the cell's tools; the double click opens the
     * cutout instead (render).
     */
    function viewPicture(key) {
        if (!key || !host.openPicture?.(pointId, key)) return;
        document.getElementById('photo-window').addEventListener('close', () => {
            if (!win.open) return;
            pics = picsFor(plate);
            values = host.details(pointId);
            stripDraw();
            render();
            imagesSoon();
        }, { once: true });
    }

    function open(p) {
        pics = picsFor(p);
        values = host.details(pointId);
        plate = p ?? { id: null, mine: true, may_edit: true, maker: '' };
        const hand = plateStyle();
        layout = p ? JSON.parse(JSON.stringify(p.layout))
            : { v: 1, gutter: hand.gutter, gutterColor: hand.gutter_color,
                ...(hand.corner > 0 ? { corner: hand.corner, cornerEdge: hand.corner_edge } : {}), pages: [{ root: cellNew() }] };
        layout.pages.forEach(page => adopt(page.root));
        // A new plate is „saved" as its empty page: quiet until something lands on it.
        savedJson = JSON.stringify(bare(layout));
        touched = false;
        // Each co-owner's plate is his own: the others look, print, take the PDF.
        editable = plate.may_edit === true && desk.matches;
        pageAt = 0;
        selected = null;
        sideShown = null;
        drafts.clear();
        chosenDraft = null;
        // A fresh plate starts with a clean autosave slate.
        clearTimeout(autosaveTimer);
        failedJson = null;
        savedSay('');
        sideTab('general');
        framing = null;
        view = 1;
        zoomSync();
        readWhat = '';
        win.classList.toggle('is-reading', !editable);
        deleteBtn.hidden = !editable || plate.id === null;
        note.textContent = plate.may_edit ? '' : t('Tafel von %s — nur zum Ansehen.', personName(plate.maker));
        stripDraw();
        /* IN THE PAGE OR OVER IT (host.inPage, the Fundbrowser's tab
           „Tafeln", 12.10.2026): opened with show(), the editor is
           a box of the page beside the tabs, without a backdrop. A dialog
           that is open already stays as it is — show() and showModal()
           refuse each other. */
        if (!win.open) {
            if (host.inPage?.()) win.show();
            else win.showModal();
            /* THE WINDOW ITSELF TAKES THE FOCUS (30.10.2026: after
               a reload „+ Seite" stood ringed blue and white, as if pressed,
               though nobody had touched it). show() and showModal() hand the
               focus to the first control they find — the close cross is
               hidden in the page, the page buttons come next, then „+ Seite"
               — and a focus nobody gave by mouse is drawn as the keyboard's
               ring. The photo window does the same (photowindow.js). */
            win.focus({ preventScroll: true });
        }
        render();
        drawRow();
        // A measurement made since the pages were drawn makes them old — they follow at rest.
        imagesSoon();
    }

    /**
     * Open a plate where one may already stand: the one open is closed first
     * — saved, or asked about when that fails — and only then the next
     * opened. In the Fundbrowser's tab the editor stays open between plates;
     * over the map the window is shut whenever another is opened anyway.
     * True when the plate came.
     */
    async function openPlate(p) {
        if (win.open && !(await close())) return false;
        /* THE NEWEST RECORD OF THIS PLATE, not the one handed in
           (22.11.2026: „dass die Tafel bereits auf einem anderen Gerät
           geöffnet sei … Das ist aber Quatsch"). The overview beside the
           texts keeps the record it was drawn from, and every save puts a
           NEW object into the row (save, plates[at] = saved). Opened from
           the overview after a save, the editor began from the old
           updated_at — and the server, rightly, refused every save as one
           overwriting a newer version. Closing and opening again through
           the overview handed in the same old record, so it never healed.
           Looked up here, every way into the editor starts from the last
           saved version. The close above runs first: its save is the one
           that makes the record new. */
        open(p?.id ? newestOf(p) : p);
        return true;
    }
    /* The newer of the record handed in and the row's — by updated_at, whose
       „Y-m-d H:i:s" sorts as text. The row is not always the newer: a
       reload of the row (show) asked before a save and answered after it
       brings the older version back. */
    function newestOf(p) {
        const listed = plates.find(x => x.id === p.id);
        return listed && String(listed.updated_at ?? '') >= String(p.updated_at ?? '') ? listed : p;
    }

    /* NOTHING IS SAVED THAT NOBODY DID (13.12.2026: „auf dem anderen
       Gerät gar nicht gearbeitet … es einfach irgendwie gespeichert"). A
       plate drawn settles a few numbers of its own — a size snapped, a
       default filled in —, and the autosave took that for work: a device
       where the plate merely stood open stored the version it had opened,
       over the one being worked on elsewhere. Until a hand or a key has
       been in the editor since it opened, what changes is no change; the
       first touch makes the plate the user's again. */
    let touched = false;
    win.addEventListener('pointerdown', () => { touched = true; }, true);
    window.addEventListener('keydown', (e) => {
        if (win.open && (win.contains(e.target) || e.target === document.body)) touched = true;
    }, true);
    const dirty = () => editable && touched && JSON.stringify(bare(layout)) !== savedJson;

    /* CLOSING SAVES WHAT IS STILL OPEN — the autosave's last second is
       not waited for. Only a save that fails asks: the changes would be
       lost, so Verwerfen is a choice and „Offen lassen" the other (the
       point window's question, map.js leaveOk, in the same spirit). */
    async function close() {
        if (!win.open) return true;
        clearTimeout(autosaveTimer);
        if (dirty() && !await save()) {
            const answer = await ask({
                title: t('Nicht gespeichert'),
                text: t('Die Tafel ließ sich gerade nicht speichern. Die letzten Änderungen gehen verloren, wenn du sie jetzt schließt.'),
                buttons: [
                    { label: t('Verwerfen'), value: 'discard', danger: true },
                    { label: t('Offen lassen'), value: 'stay' },
                ],
            });
            if (answer !== 'discard') return false;
        }
        imagesNow();
        win.close();
        drawRow();
        return true;
    }
    document.getElementById('plate-close-top').addEventListener('click', close);
    document.getElementById('plate-close-foot').addEventListener('click', close);
    /* ESCAPE NEVER CLOSES THE PLATE (07.10.2026: „ein Escape zu
       viel würde den Bildbetrachter und das Tafelfenster ebenso schließen").
       The key's own default goes in the capture phase, so no close request
       comes at all — refusing the cancel would not hold, Chrome closes on a
       second Escape in a row regardless. What Escape still does (fold the
       export menu, close a cutout) the keydown handler below does; the
       window closes by its buttons, unsaved work asked about there. */
    window.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && win.open
            && (win.contains(e.target) || e.target === document.body || e.target === document.documentElement)) {
            e.preventDefault();
        }
    }, true);
    // What still arrives as a cancel is no key: the phone's back gesture.
    win.addEventListener('cancel', (e) => {
        e.preventDefault();
        if (framing) { framing = null; render(); return; }
        close();
    });

    /* AUTOSAVE (07.10.2026: „bei der Tafel genauso wie beim
       Messen ein Auto-Speichern"). A second after the last change the plate
       goes to the server by itself — every change passes saveSync, which
       (re)starts the clock, so a drag or a slider saves once, at rest. A
       new plate comes into being with the first thing laid on it; an empty
       one is never stored. One save at a time: what changes while one is on
       its way goes with the next. A save that fails is not repeated every
       second — the next change tries again, and closing asks. */
    /* THE DRAWN PAGES INTO THE CLOUD (13.10.2026, includes/plate_images.php).
       Each page of one's own plate is drawn as the export draws it and laid
       into one's cloud as „… 00 Tafel.jpg", on top of the find's pictures —
       the row's tile and the Fundbrowser show that picture instead of
       building the page from every picture again. AT REST, NOT AT EVERY
       SAVE: fifteen seconds after the last save, and at once when the
       editor closes; drawing a page loads the originals of all its pictures
       and takes seconds. A page whose hash the server already holds is not drawn at
       all — the hash is what the page is drawn FROM (pageHash), so a
       measurement made in the viewer makes the page old although its
       layout stayed. One run at a time, in the background.

       THE NEWEST WINS (26.12.2026: „Gerade wurde sie gerendert, nach
       2 Minuten. Ich dachte eigentlich alle 15 Sekunden bei Stillstand").
       A run on its way finished its page first, however old the plate was
       by then: a plate worked on while it was drawn got a page the server
       refused as outdated, and only afterwards the one that counted. Now a
       run whose plate has been saved again stops at the next cell
       (imagesDrop), and so does any run when a page is forced
       (plateRender). `imagingNo` is the run that counts. */
    const IMAGE_DPI = 200;
    const IMAGE_REST_MS = 15000;
    let imagesTimer = null;
    let imaging = null;       // the run on its way, a promise
    let imagingFor = null;    // whose pages it draws: {id, since}
    let imagingNo = 0;
    let imagesAgain = false;  // asked while a run was on its way — one more run after it
    let uploading = null;     // a page on its way into the cloud, a promise that never fails
    /** Start a run over `from`; whatever ran before no longer counts. */
    function imagesRun(from) {
        from.no = ++imagingNo;
        imagingFor?.drop?.();
        // A run that is dropped ends for whoever waits for it at once, not when its picture has come.
        const left = new Promise((resolve) => {
            from.drop = () => {
                from.dropped = true;
                resolve(0);
            };
        });
        const run = Promise.race([imagesDraw(from), left])
            .catch((e) => console.warn('Tafel nicht in die Cloud gelegt:', e))
            .finally(() => {
                from.drop = null;   // done — a run after it drops nothing
                if (imaging !== run) return;
                faceSay(from.id, null);
                imagesDone();
            });
        imagingFor = from;
        return imaging = run;
    }
    /** The run on its way is for a version that is no longer the plate's. */
    function imagesDrop(id, since) {
        if (!imaging || imagingFor?.id !== id || imagingFor.since === since) return;
        imagingNo++;
        imaging = null;
        imagesAgain = false;
        imagingFor.drop?.();
        faceSay(id, null);
    }
    function imagesSoon() {
        clearTimeout(imagesTimer);
        if (cloudReady && editable && plate?.id) imagesTimer = setTimeout(imagesNow, IMAGE_REST_MS);
    }

    /**
     * What a page is drawn from, as a short hash: the page, the plate's
     * settings, every picture's measures and scale, the details, the
     * drawing's style.
     *
     * AND, FOR A PAGE WITH A ROW, HOW ROWS ARE DRAWN (20.12.2026: „unsere
     * neue Funktion, bei der ich quasi nichts an der Tafel verändere, sie
     * nur einmal aufmache und dann zur Übersicht wechsle, wird nicht immer
     * gerendert … Ich weiß nicht, ob da der Anreiz fehlt, dass ich da
     * irgendwie gar nichts geändert habe"). That was it: the hash named
     * only what the page is drawn FROM, and a page drawn before the row's
     * empty end took a colour, or on a device without the AI tool, counted
     * as current for ever — nothing it is drawn from had changed. Two
     * things enter the hash where the page holds a row, and only there, so
     * a page of pictures alone is not laid down again for nothing:
     *
     * ROW_DRAWING, a number raised whenever a row comes out differently
     * from the same plate (2: the empty end of the last line wears the
     * pictures' ground; 4: the bar's line stands on the labels' feet — 3
     * was on for an hour). Each page with a row is then drawn anew once,
     * the next time its maker sees it at the desk.
     *
     * `filled`: whether the AI tool lay on the device that drew it and so
     * carried the tiles past their photos' edges (edgefill.js). A page
     * drawn without is old for a device that has the tool; a page drawn
     * with it is never old for a device that has not — pageCurrent, below.
     *
     * FRAMES_INSIDE the same way where the page frames an inset: since
     * 01.01.2027 the frame lies inside its box (plateparts.js, frameSides).
     * NOT FOR THE BAR, whose line came up by half a millimetre the same day:
     * nearly every page has one, and a page nobody touches may keep it
     * where it was. NOR FOR THE WORDS, which stand on the page's own line
     * since then (TYPE_FOOT): a page comes out so the next time it is drawn.
     *
     * CYSTID_TEXT where it writes about Hebeloma's cystidia, whose lines
     * stand in sections since the same day (measurestats.js, cystidText).
     *
     * OF THE STYLE ONLY WHAT THE PAGE SHOWS, since 02.01.2027 (styleShown).
     * Until then the whole of it stood here, the hand for the next new plate
     * included, and every setting tried out on one plate had all finished
     * ones drawn again where they were next seen. AND OF THE FIND ONLY WHAT
     * IT SHOWS, the same day (findShown), instead of all its details, every
     * photo and every measure.
     *
     * THE HASHES OF BEFORE still count (`was`, pageCurrent): 'style' took the
     * whole find, 'all' the whole style besides. A page laid down under one
     * stays current for as long as it fits, so the change itself has nothing
     * drawn anew. They may go once every plate has been drawn since.
     */
    const ROW_DRAWING = 4;
    const FRAMES_INSIDE = 'frames inside 2';
    const CYSTID_TEXT = 'cystid text 2';
    function pageHash(lay, i, from, filled = false, was = null) {
        const shown = was ? null : findShown(lay.pages[i].root, from);
        const pictures = shown ? shown.data : [...from.pics.values()].map(p => [p.key, p.w, p.h, p.scale ?? null, p.measures ?? []]);
        const looks = pageLooks(lay.pages[i].root, from.pics, shown?.photos);
        const text = JSON.stringify([lay.pages[i], lay.pages.length, lay.gutter, lay.gutterColor, lay.notePt ?? null,
            pictures, shown ? 'shown' : from.values, was === 'all' ? from.style : styleShown(lay.pages[i].root, lay, from.style), ...(rowsOn(lay.pages[i].root) ? [ROW_DRAWING, filled === true] : []),
            ...(lay.gutter > 0 && framesOn(lay.pages[i].root) ? [FRAMES_INSIDE] : []),
            ...(lay.corner > 0 ? [['corner 2', lay.corner, pageEdgeOf(lay)]] : []),
            ...(cystidTextOn(lay.pages[i].root, from) ? [CYSTID_TEXT] : []),
            ...(looks.length > 0 ? [looks] : [])]);
        // cyrb53 — enough to tell one drawing from the next, not a secret.
        let h1 = 0xdeadbeef, h2 = 0x41c6ce57;
        for (let k = 0; k < text.length; k++) {
            const c = text.charCodeAt(k);
            h1 = Math.imul(h1 ^ c, 2654435761);
            h2 = Math.imul(h2 ^ c, 1597334677);
        }
        h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
        h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
        return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36);
    }
    /**
     * WHAT THE PAGE'S PICTURES LOOK LIKE, beyond their measures (26.12.2026):
     * how each is developed, and its medium, name and photographer where the
     * page writes them. A picture brightened in „Bearbeiten" changed on the plate and
     * left the kept page as it was — for good, since nothing in the hash
     * knew of it. Only pictures the page shows, and only what is set, so a
     * page without any of it keeps the hash it has and is not laid anew.
     * `seen`: the photos one sees on it (findShown); a hash of before took
     * every photo of the find where the page holds a row.
     */
    function pageLooks(root, all, seen = null) {
        const keys = new Set();
        let row = false, medium = false, name = false, credit = false;
        (function walk(node) {
            if (!node) return;
            if (node.t === 'split') { (node.kids ?? []).forEach(walk); return; }
            if (node.pic) keys.add(node.pic);
            if (node.block && node.block.kind !== 'plot') row = true;
            if (node.med && node.med !== 'off') medium = true;
            if (node.label && node.label !== 'off') name = true;
            if (node.credit && node.credit !== 'off') credit = true;
            for (const item of node.items ?? []) if (item.kind === 'inset') walk(item.cell);
        })(root);
        // One order of the fields, whoever wrote them: the viewer's own object and the server's answer are the same settings.
        const steady = (v) => (Array.isArray(v) ? v.map(steady) : v && typeof v === 'object'
            ? Object.fromEntries(Object.keys(v).sort().map(k => [k, steady(v[k])])) : v);
        const out = [];
        for (const p of all.values()) {
            if (seen ? !seen.has(p.key) : !row && !keys.has(p.key)) continue;
            const look = { develop: developEmpty(p.develop) ? null : steady(p.develop),
                           media: medium && p.media?.length ? p.media : null, title: name && p.title ? p.title : null };
            // Only where the page names photographers: a null in every look would have been a new hash for every page.
            if (credit && p.author) look.author = [p.author, p.credit];
            if (look.develop || look.media || look.title || look.author) out.push([p.key, look]);
        }
        return out;
    }
    /** Whether a page's tree holds a row — a cell's block that is no plot, an inset's cell included. */
    function rowsOn(node) {
        if (!node) return false;
        if (node.t === 'split') return (node.kids ?? []).some(rowsOn);
        if (node.block && node.block.kind !== 'plot') return true;
        return (node.items ?? []).some(item => item.kind === 'inset' && rowsOn(item.cell));
    }
    /** Whether an inset of a page's tree wears a frame. */
    function framesOn(node) {
        if (!node) return false;
        if (node.t === 'split') return (node.kids ?? []).some(framesOn);
        return (node.items ?? []).some(item => item.kind === 'inset' && item.frame !== false);
    }
    /** Whether a page's tree holds a values text about Hebeloma's cystidia — an inset's cell included. */
    function cystidTextOn(node, from) {
        if (!node) return false;
        if (node.t === 'split') return (node.kids ?? []).some(kid => cystidTextOn(kid, from));
        return (node.items ?? []).some(item => (item.kind === 'values' ? cystidStacked(rowsFor(from.pics, item, from.style))
            : item.kind === 'inset' && cystidTextOn(item.cell, from)));
    }
    /** The hash a page is laid down under from THIS device: with the fill where the AI tool lies here. */
    const pageHashHere = (lay, i, from) => pageHash(lay, i, from, edgeModelNow() === true);
    /**
     * Whether the kept page `stored` is page i as this device would draw
     * it now. A page drawn WITH the fill is as good as it gets, wherever
     * it is looked at. A page drawn WITHOUT counts only where this device
     * could do no better — it has no AI tool, or does not know yet
     * (edgeModelNow null: the answer is a moment away, and the kept page
     * is shown meanwhile rather than drawn over; imagesEnsureRun and
     * imagesDraw wait for it). So a device without the tool never lays
     * its bare page over a filled one, and two devices do not draw a
     * plate over each other in turn.
     */
    function pageCurrent(stored, lay, i, from) {
        if (!stored) return false;
        const is = (filled) => [null, 'style', 'all'].some(was => stored === pageHash(lay, i, from, filled, was));
        return is(true) || (edgeModelNow() !== true && is(false));
    }

    function imagesNow() {
        clearTimeout(imagesTimer);
        if (imaging) {
            imagesAgain = true;
            return imaging;
        }
        if (!cloudReady || !editable || !plate?.id) return null;
        // What the SERVER holds — the page count the store checks against — with the pictures as they are now.
        const from = imagesFromEditor();
        const run = imagesRun(from);
        // Saved elsewhere meanwhile (plate_image_store, stale): the editor looks for the newer version.
        run.then(() => { if (from.stale) catchUp(true); });
        return run;
    }
    /** What the pages of the plate in the editor are drawn from: its saved version. */
    const imagesFromEditor = () => ({ id: plate.id, since: plate.updated_at, layout: JSON.parse(savedJson), pics, values, style: styleNow(),
                                      stored: new Map((plate.images ?? []).map(x => [x.page, x.hash])) });
    /** The same for a plate that is not open there. */
    function imagesFromRecord(p) {
        /* THE LAYOUT AS THE EDITOR HASHES IT — adopted (its defaults filled
           in) and bare (its ids taken off), the way open() and saveNow make
           savedJson. Hashed raw, as the server sent it, the same page gave
           another hash, and the editor and the face drew it over each other
           in turn (measured 18.11.2026). */
        const lay = JSON.parse(JSON.stringify(p.layout));
        lay.pages.forEach(page => adopt(page.root));
        return { id: p.id, since: p.updated_at, layout: bare(lay), pics: picsFor(p),
                 values: host.details(pointId), style: styleNow(),
                 stored: new Map(imagesOf(p).map(x => [x.page, x.hash])) };
    }

    function imagesDone() {
        imaging = null;
        if (imagesAgain) {
            imagesAgain = false;
            imagesNow();
        }
    }

    /**
     * A PAGE MISSING OR OLD, MENDED WHERE IT IS SEEN (18.11.2026:
     * „wenn dort eine fehlt und du sie eh neu zeichnest, kannst du sie dann
     * auch in die Cloud speichern, weil dann war man wohl beim Tafelerstellen
     * irgendwo zu schnell"). The editor lays its pages down only at rest and
     * on closing; whoever left before that, or measured anew in the viewer
     * since, finds the face drawn live or the old page. So the face asks
     * here, for a plate of ONE'S OWN — the page goes into the maker's cloud,
     * nobody else's —, at the desk, with a cloud: the same drawing and the
     * same hash as the editor's (pageHash), so a page that is current is
     * never drawn twice. True when a page was laid down, and the face is
     * drawn again from it. The plate open in the editor is the editor's.
     */
    /* ONE RUN PER PLATE, AND WHAT IT LAID REMEMBERED: the Fundbrowser draws
       its face several times while it loads, partly from plate records
       fetched before the page was laid — each call asked anew and the same
       page went up five times (measured 18.11.2026). Calls while a run is
       on its way wait for it; the pages laid in this visit count as held. */
    const ensuring = new Map();   // plate id -> its run
    const laidPages = new Map();  // `${plate id}/${page}` -> the kept page laid in this visit
    /** A plate's kept pages with those laid in this visit — a page that was missing among them too. */
    const imagesOf = (p) => {
        const out = new Map((p.images ?? []).map(x => [x.page, x]));
        for (const [key, kept] of laidPages) if (key.startsWith(p.id + '/')) out.set(kept.page, kept);
        return [...out.values()];
    };
    function imagesEnsure(p) {
        if (!cloudReady || p?.may_edit !== true || !p.id || !desk.matches || !p.layout?.pages) return Promise.resolve(false);
        if (win.open && plate?.id === p.id) return Promise.resolve(false);
        if (ensuring.has(p.id)) return ensuring.get(p.id).then(() => false);
        const run = imagesEnsureRun(p).finally(() => ensuring.delete(p.id));
        ensuring.set(p.id, run);
        return run;
    }
    async function imagesEnsureRun(p) {
        while (imaging) await imaging;
        const from = imagesFromRecord(p);
        await edgeModelAsked();   // a page drawn without the AI tool is old where the tool lies (pageCurrent)
        if (from.layout.pages.every((_, i) => pageCurrent(from.stored.get(i + 1), from.layout, i, from))) return false;
        while (imaging) await imaging;
        const laid = await imagesRun(from) ?? 0;
        /* THE FACE HELD AN OLD VERSION (plate_image_store, stale): the
           plates are fetched anew, and the face, drawn again, takes the
           newer record (newestOf). Once per plate and visit — should the
           server keep saying „old", the face does not ask in a circle. */
        if (from.stale && !staleFetched.has(p.id)) {
            staleFetched.add(p.id);
            return platesFetch();
        }
        return laid > 0;
    }
    const staleFetched = new Set();
    /** The find's plates anew from the server, into the row; true when they came. */
    async function platesFetch() {
        const id = pointId;
        let answer;
        try {
            answer = await host.request(`plates.php?point=${id}`);
        } catch {
            return false;
        }
        if (id !== pointId || !Array.isArray(answer?.plates)) return false;
        // The plate open in the editor keeps its own record — catchUp decides about it.
        plates = answer.plates.map(x => (win.open && plate?.id === x.id ? plates.find(y => y.id === x.id) ?? x : x));
        drawRow();
        return true;
    }

    /**
     * Draw the pages of `from` whose hash the server does not hold and lay
     * them into the cloud; how many were laid. `from.force`: every page,
     * whatever the server holds (plateRender) — the user asked for it, so
     * what goes wrong is said each time (from.failed), and a page with a
     * hole is his to decide about (from.holes).
     */
    async function imagesDraw(from) {
        let laid = 0;
        const dropped = () => from.no !== imagingNo;
        const failed = (text) => (from.force ? (from.failed = text) : imagesFailed(from.id, text));
        await edgeModelAsked();
        const pages = from.layout.pages.length;
        for (let i = 0; i < pages; i++) {
            if (dropped()) return laid;
            if (!from.force && pageCurrent(from.stored.get(i + 1), from.layout, i, from)) continue;
            faceSay(from.id, pages > 1 ? t('Seite %d von %d wird gerendert …', i + 1, pages) : t('Wird gerendert …'));
            const began = performance.now();
            const drawn = await renderPage({ layout: from.layout, page: from.layout.pages[i], pics: from.pics,
                values: from.values, style: from.style, dpi: IMAGE_DPI, whole: !from.force, stopped: dropped });
            if (!drawn || dropped()) return laid;
            // Where the seconds go, for whoever wonders — a slow cloud and a slow AI tool feel the same.
            const seconds = (ms) => Math.round(ms / 100) / 10;
            console.info(`Tafel ${from.id}, Seite ${i + 1}: gerendert in ${seconds(performance.now() - began)} s`
                + ` (Fotos ${seconds(drawn.times.pictures)} s, Ränder ${seconds(drawn.times.edges)} s)`);
            // A picture that would not load makes a page with a hole — that one is not kept, unless the user says so.
            if (drawn.missing > 0 && !(from.force && await from.holes(i + 1, drawn))) {
                if (!from.force) failed(t('Die Tafel liegt nicht in deiner Cloud: Ein Foto auf Seite %d lädt gerade nicht. Ohne dieses Bild kann sie auch nicht veröffentlicht werden.', i + 1));
                continue;
            }
            if (!drawn.filled) from.bare = true;
            // After the drawing: only now is it known whether the AI tool answered (edgefill.js, gaveUp).
            // An „x" before it where a picture is missing: such a page is never current, so it is drawn anew by itself once the picture comes.
            const hash = (drawn.missing > 0 ? 'x' : '') + pageHashHere(from.layout, i, from);
            const { bytes } = await jpegBytes(drawn.canvas, IMAGE_DPI);
            drawn.canvas.width = drawn.canvas.height = 0;
            const form = new FormData();
            form.append('action', 'image');
            form.append('id', String(from.id));
            form.append('page', String(i + 1));
            form.append('hash', hash);
            if (from.since) form.append('since', String(from.since));
            form.append('image', new Blob([bytes], { type: 'image/jpeg' }), 'tafel.jpg');
            let answer;
            faceSay(from.id, t('Wird in deine Cloud gelegt …'));
            /* ONE UPLOAD AFTER THE OTHER: a dropped run's page may still be on
               its way up, taken by the server while it was current. Sent
               beside it, the newer page could arrive first and be written
               over by the older one. */
            while (uploading) await uploading;
            if (dropped()) return laid;
            try {
                const sent = host.request('plates.php', { method: 'POST', body: form });
                const mine = uploading = sent.then(() => {}, () => {}).then(() => { if (uploading === mine) uploading = null; });
                answer = await sent;
            } catch (e) {
                if (!dropped()) failed(t('Die Tafel ließ sich nicht in deine Cloud legen: %s', e.message || t('Es ist ein Fehler aufgetreten.')));
                return laid;
            }
            if (answer?.stale === true) {
                from.stale = true;
                return laid;
            }
            if (answer?.stored !== true) {
                cloudReady = false;
                return laid;
            }
            laid++;
            const kept = { page: answer.page, hash: answer.hash, width: answer.width, height: answer.height, made: answer.made ?? '' };
            laidPages.set(`${from.id}/${kept.page}`, kept);
            for (const p of [plate, ...plates]) {
                if (p?.id !== from.id) continue;
                p.images = [...(p.images ?? []).filter(x => x.page !== kept.page), kept];
            }
        }
        if (!win.open || plate?.id !== from.id) drawRow();
        // The find's face shows the page just laid — also the open plate's, whose row is not drawn again (faceSettle).
        faceSettle(from.id);
        // The find's globe asks anew: a find book takes a plate only once a page of it lies in the cloud (findpublish.js).
        if (laid > 0) document.dispatchEvent(new CustomEvent('plates:saved', { detail: { pointId } }));
        return laid;
    }

    /* A PAGE THAT DID NOT GO UP SAYS SO (13.12.2026, a plate released for
       the find book that never arrived there: „Sie wird mir einfach nicht
       hochgeladen"). The page was meant as a convenience, made anew at the
       next rest, and failed in silence. Since the find books it is more:
       a find book takes a plate only as the page in the cloud
       (publication.php), so a page that never goes up keeps the find off
       the homepage while the globe stood green. Said once per plate and
       visit — the face asks at every drawing, and the same toast ten
       times is noise. */
    const imagesFailedSaid = new Set();
    function imagesFailed(id, text) {
        console.warn('Tafel nicht in die Cloud gelegt:', text);
        if (imagesFailedSaid.has(id)) return;
        imagesFailedSaid.add(id);
        toast(text, 'error');
    }

    /**
     * „TAFEL RENDERN", by the right mouse button on a plate (26.12.2026:
     * „mit rechter Maustaste Tafel rendern muss ich das erzwingen können …
     * Ich will ein erzwungenes Rendern und nicht warten müssen"). At once:
     * no rest is waited for, a run on its way is dropped, every page is
     * drawn whatever the server holds. What is drawn is the plate as it
     * stands: the one in the editor with its last changes saved first, any
     * other fetched anew. The face shows it from its pictures until the
     * page is there, so the old one is gone with the click.
     *
     * WORKED ON MEANWHILE, it starts over with each save (imagesDrop) —
     * whoever asked for the page wants the plate as it is in the end, not
     * the rest of fifteen seconds he asked to be rid of.
     */
    let rendering = null;     // the plate being rendered by force, its id
    async function plateRender(p) {
        if (rendering !== null) {
            toast(t('Die Tafel wird schon gerendert.'), 'warning');
            return;
        }
        if (!cloudReady) {
            toast(t('Zum Rendern brauchst du eine verbundene Cloud. Dort wird das Bild der Tafel abgelegt.'), 'error');
            return;
        }
        rendering = p.id;
        clearTimeout(imagesTimer);
        const inEditor = () => win.open && editable && plate?.id === p.id;
        const find = pointId;
        try {
            faceSay(p.id, t('Wird gerendert …'));
            loadAnew();
            for (let stale = 0, from = null; ;) {
                if (find !== pointId) return;   // on to another find meanwhile
                if (inEditor()) {
                    clearTimeout(autosaveTimer);
                    if (dirty() && !await save()) return;   // save() has said why
                    if (stale > 0) await catchUp(true);
                    if (!inEditor()) return;
                    // As the pictures are now: measured or developed since the plate was opened (refresh).
                    pics = picsFor(plate);
                    values = host.details(pointId);
                    from = imagesFromEditor();
                } else {
                    if (!await platesFetch()) {
                        if (find === pointId) toast(t('Der Server antwortet gerade nicht. Versuch es gleich noch einmal.'), 'error');
                        return;
                    }
                    const now = plates.find(x => x.id === p.id);
                    if (!now) {
                        toast(t('Diese Tafel ist nicht deine — oder es gibt sie nicht mehr.'), 'error');
                        return;
                    }
                    from = imagesFromRecord(now);
                }
                Object.assign(from, { force: true, holes: renderHoles });
                faceMeanwhile(p.id);
                const laid = await imagesRun(from) ?? 0;
                if (from.dropped) continue;
                // Saved on another device in between: once more, from that version.
                if (from.stale && stale++ === 0) continue;
                if (from.failed) toast(from.failed, 'error');
                else if (from.stale) toast(t('Die Tafel wird gerade auf einem anderen Gerät bearbeitet. Versuch es gleich noch einmal.'), 'error');
                else if (!cloudReady) toast(t('Zum Rendern brauchst du eine verbundene Cloud. Dort wird das Bild der Tafel abgelegt.'), 'error');
                else if (laid === from.layout.pages.length) {
                    toast(from.bare
                        ? t('Die Tafel ist gerendert. Das KI-Werkzeug hat nicht geantwortet, darum blieben Ecken am Rand der Fotos leer.')
                        : t('Die Tafel ist gerendert.'), from.bare ? 'warning' : 'success');
                }
                return;
            }
        } finally {
            rendering = null;
            faceSay(p.id, null);
            faceSettle(p.id);
        }
    }
    /** A forced page with pictures that will not come: the user decides. */
    async function renderHoles(page, drawn) {
        const names = [...new Set(drawn.lost.map(x => (x.title ? vocab(x.title) : t('Foto ohne Namen'))))].join(', ');
        return await ask({
            title: t('Ein Foto lädt nicht'),
            text: t('Auf Seite %d lädt gerade nicht: %s. Die Stelle bliebe weiß. Trotzdem rendern?', page, names),
            buttons: [
                { label: t('Abbrechen'), value: 'no', subtle: true },
                { label: t('Trotzdem rendern'), value: 'yes' },
            ],
        }) === 'yes';
    }
    /** The right mouse button on a plate's picture — the overview's face and the row's tile. Only its maker renders a plate, and only at the desk. */
    function renderMenu(el, p) {
        el.oncontextmenu = (e) => {
            if (p.may_edit !== true || !p.id || !desk.matches) return;
            e.preventDefault();
            // The menu opens at the pointer: a point of no size stands there as its anchor.
            const at = document.createElement('span');
            Object.assign(at.style, { position: 'fixed', left: e.clientX + 'px', top: e.clientY + 'px' });
            document.body.append(at);
            popupMenu({ anchor: at, entries: [{ value: 'render', label: t('Tafel rendern') }] })
                .then((choice) => { if (choice === 'render') plateRender(p); })
                .finally(() => at.remove());
        };
    }

    const AUTOSAVE_MS = 1000;
    let autosaveTimer = null;
    let saving = null;        // the save on its way, a promise
    let failedJson = null;    // what the last failed save sent
    /* SAVES WHOSE ANSWER NEVER CAME (22.11.2026) — what they sent. A
       request that runs out of time (api.js, TIMEOUT) may still be carried
       out by the server afterwards; the plate then carries a newer
       updated_at than the editor knows, and every later save is refused as
       one from „another device". Before the next save, unsureSettle asks
       the server: if what stands there is what one of these sent, it was
       our own save, and the editor takes its time over. */
    let unsure = [];
    // Both sides as the editor holds them; numbers to three places, because the server rounds the shares (plates.php, plate_number).
    const canonical = (l) => {
        const c = JSON.parse(JSON.stringify(l));
        c.notePt ??= null;
        c.pages.forEach(page => adopt(page.root));
        // By name, not as they stand: the editor adds its fields as they are set, the server writes them in its own order.
        return JSON.stringify(bare(c), (k, v) => (typeof v === 'number' ? Math.round(v * 1000) / 1000
            : v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => (a < b ? -1 : 1))) : v));
    };
    async function unsureSettle() {
        const sent = unsure;
        unsure = [];
        let answer;
        try {
            answer = await host.request(`plates.php?point=${pointId}`);
        } catch {
            unsure = sent;   // still nobody to ask — next time
            return;
        }
        const there = (answer?.plates ?? []).find(x => x.id === plate.id);
        if (!there || there.updated_at === plate.updated_at) return;
        const stands = canonical(there.layout);
        if (!sent.some(json => canonical(JSON.parse(json)) === stands)) return;
        plate = { ...plate, updated_at: there.updated_at };
        const at = plates.findIndex(x => x.id === plate.id);
        if (at !== -1) plates[at] = { ...plates[at], updated_at: there.updated_at };
    }
    /* „GESPEICHERT" GOES AGAIN after a few seconds (30.10.2026:
       the line „nicht automatisch nach einer Zeit verschwindet"). It answers
       the change just made and has said so; standing on, it reads like a
       state one has to mind. „Wird gespeichert …" and „Nicht gespeichert"
       stay — the first ends by itself, the second waits for the next try. */
    const SAVED_SHOWN_MS = 3000;
    let savedFade = null;
    function savedSay(state) {
        clearTimeout(savedFade);
        savedLine.textContent = { saving: t('Wird gespeichert …'), saved: t('Gespeichert'),
            failed: t('Nicht gespeichert'), '': '' }[state];
        savedLine.classList.toggle('is-failed', state === 'failed');
        if (state === 'saved') savedFade = setTimeout(() => savedSay(''), SAVED_SHOWN_MS);
    }

    /**
     * The save itself — and where the plate was saved on another device
     * since this one opened it, THE QUESTION which version stays
     * (13.12.2026: „Auf dem anderen Gerät wurde was gespeichert. Soll ich
     * diesen Stand übernehmen von diesem Gerät? Ja, nein."). Until then
     * the server's refusal said „schließe sie und öffne sie neu", and
     * whoever did so threw away all of this device's work. Keeping this
     * one sends it again with `force`; taking the other loads it here
     * (takeNewest) and answers null. Dismissed, the plate stays unsaved and
     * the question comes again with the next change.
     */
    async function saveRequest(sent) {
        const body = (force) => JSON.stringify({ point_id: pointId, id: plate.id ?? 0,
            since: plate.updated_at ?? null, layout: JSON.parse(sent), ...(force ? { force: true } : {}) });
        try {
            return await host.request('plates.php', { method: 'POST', body: body(false) });
        } catch (e) {
            if (e.status !== 409 || !plate.id) throw e;
            const choice = await ask({
                title: t('Auf einem anderen Gerät gespeichert'),
                text: t('Diese Tafel wurde inzwischen auf einem anderen Gerät gespeichert. Welchen Stand willst du behalten?'),
                buttons: [
                    { label: t('Den anderen Stand übernehmen'), value: 'theirs' },
                    { label: t('Den Stand hier behalten'), value: 'mine' },
                ],
            });
            if (choice === 'mine') return host.request('plates.php', { method: 'POST', body: body(true) });
            if (choice === 'theirs' && await takeNewest()) return null;
            throw e;
        }
    }

    /**
     * The plate as it stands on the server now, in place of what this
     * editor holds — after „Den anderen Stand übernehmen", and when the
     * page comes back into view with nothing changed here (below). `there`
     * when the caller has it already. True when it came.
     */
    async function takeNewest(there = null) {
        if (!there) {
            try {
                const answer = await host.request(`plates.php?point=${pointId}`);
                there = (answer?.plates ?? []).find(x => x.id === plate.id) ?? null;
            } catch {
                return false;
            }
        }
        if (!there || !win.open) return false;
        plate = there;
        layout = JSON.parse(JSON.stringify(there.layout));
        layout.pages.forEach(page => adopt(page.root));
        savedJson = JSON.stringify(bare(layout));
        failedJson = null;
        touched = false;
        const at = plates.findIndex(x => x.id === there.id);
        if (at !== -1) plates[at] = there;
        pageAt = Math.min(pageAt, layout.pages.length - 1);
        selected = null;
        framing = null;
        render();
        drawRow();
        return true;
    }

    /* A PLATE LEFT OPEN CATCHES UP (13.12.2026). A device whose page stood
       open while the plate was worked on elsewhere comes back with the old
       version on its screen; worked on there, every save would ask the
       question above. Coming into view again with nothing changed here, it
       looks whether the server holds a newer version and takes it. Where
       something was changed here, it keeps it — the save asks. */
    async function catchUp(asked = false) {
        if (!win.open || !editable || !plate?.id || saving || (document.hidden && asked !== true)) return;
        if (JSON.stringify(bare(layout)) !== savedJson) return;
        let there;
        try {
            const answer = await host.request(`plates.php?point=${pointId}`);
            there = (answer?.plates ?? []).find(x => x.id === plate.id) ?? null;
        } catch {
            return;
        }
        if (!there || there.updated_at === plate.updated_at || saving || JSON.stringify(bare(layout)) !== savedJson) return;
        takeNewest(there);
    }
    document.addEventListener('visibilitychange', catchUp);
    window.addEventListener('focus', catchUp);

    /** Save the plate; true when it went through. */
    async function save() {
        clearTimeout(autosaveTimer);
        autosaveTimer = null;
        /* ONE SAVE AFTER THE OTHER, also for two that waited together —
           the autosave and the close, say. With a plain „if" both went on
           after the first save and sent the SAME updated_at; the second
           then met the first's new one and was refused as „another
           device" (22.11.2026, found beside the stale record above). */
        while (saving) {
            await saving;
            if (!dirty()) return true;
        }
        const sent = JSON.stringify(bare(layout));
        savedSay('saving');
        const mine = saving = (async () => {
            try {
                if (unsure.length > 0 && plate.id) await unsureSettle();
                const answer = await saveRequest(sent);
                // The other device's version was taken over (saveRequest): nothing of this one to store.
                if (answer === null) {
                    savedSay('');
                    return true;
                }
                const saved = answer.plate;
                plate = saved;
                imagesDrop(saved.id, saved.updated_at);
                // The find's head says anew where it stands on the public site (findpublish.js) — a first plate, or somebody's picture added.
                document.dispatchEvent(new CustomEvent('plates:saved', { detail: { pointId } }));
                savedJson = JSON.stringify(bare(saved.layout));
                failedJson = null;
                /* THE SERVER'S SHAPE IS THE TRUTH from here: it dropped what it
                   does not keep (a picture deleted meanwhile). The working copy
                   takes it over only where it differs — and only if nothing was
                   changed while the save was on its way; otherwise the newer
                   work stays and goes with the next save. NOR WHILE SOMETHING
                   IS HELD (pageHeld): the redraw takes the node from under
                   the hand, and the pull ends where it was. */
                if (savedJson !== sent && !pageHeld && JSON.stringify(bare(layout)) === sent) {
                    /* WHAT WAS CHOSEN STAYS CHOSEN. The server fills in its
                       defaults, so the first save of a new tile already comes
                       back different — and the tile one had just dropped and
                       was setting lost its panel a second later. The cells
                       keep their order, so the chosen one and an open cutout
                       are found again by their place on the page. */
                    const cellsNow = cellsOf(layout.pages[pageAt].root);
                    const kept = {
                        cell: selected ? cellsNow.indexOf(selected.cell) : -1,
                        item: selected?.item ? selected.cell.items.indexOf(selected.item) : -1,
                        framing: framing ? cellsNow.indexOf(framing) : -1,
                    };
                    layout = JSON.parse(savedJson);
                    layout.pages.forEach(page => adopt(page.root));
                    const cellsNew = cellsOf(layout.pages[pageAt].root);
                    const cell = cellsNew[kept.cell] ?? null;
                    selected = cell ? { cell, item: kept.item >= 0 ? cell.items[kept.item] ?? null : null } : null;
                    if (selected && !selected.item && !selected.cell.info && !selected.cell.block && !selected.cell.pic) selected = null;
                    framing = cellsNew[kept.framing] ?? null;
                    render();
                }
                const at = plates.findIndex(x => x.id === saved.id);
                // One's own plate stands first in the row.
                if (at === -1) plates.unshift(saved); else plates[at] = saved;
                deleteBtn.hidden = false;
                drawRow();
                savedSay('saved');
                imagesSoon();
                return true;
            } catch (e) {
                failedJson = sent;
                // No answer is no refusal: it may have landed (unsure, above). The last few are enough.
                if (e.isNetworkError) unsure = [...unsure, sent].slice(-5);
                savedSay('failed');
                toast(e.message || t('Speichern ging nicht.'), 'error');
                return false;
            }
        })();
        try {
            return await mine;
        } finally {
            if (saving === mine) saving = null;
            saveSync();
        }
    }

    deleteBtn.addEventListener('click', async () => {
        if (plate.id === null) return;
        // No save may bring it back while the question stands.
        clearTimeout(autosaveTimer);
        const yes = await confirm({
            title: t('Tafel löschen?'),
            text: t('Die Tafel ist dann weg. Die Fotos darin bleiben, wo sie sind.'),
            button: t('Löschen'), danger: true,
        });
        if (!yes) return;
        try {
            await host.request('plates.php', { method: 'POST', body: JSON.stringify({ action: 'delete', id: plate.id }) });
            plates = plates.filter(x => x.id !== plate.id);
            savedJson = JSON.stringify(bare(layout));   // nothing left to lose
            win.close();
            drawRow();
            toast(t('Tafel gelöscht.'));
        } catch (e) {
            toast(e.message || t('Löschen ging nicht.'), 'error');
        }
    });

    /** Every change passes here (render, the sliders): the autosave's
     *  clock starts again while there is something to save. */
    function saveSync() {
        if (!editable || !dirty() || saving) return;
        const now = JSON.stringify(bare(layout));
        if (now === failedJson) return;
        if (savedLine.textContent === t('Gespeichert')) savedSay('');
        clearTimeout(autosaveTimer);
        autosaveTimer = setTimeout(() => (pageHeld ? saveSync() : save()), AUTOSAVE_MS);
    }
    /* NOTHING IS SAVED WHILE THE HAND IS ON THE PAGE (01.01.2027). The second
       after a drag often falls into the next one: the save went out in the
       middle of it, came back with the server's four digits, and the redraw
       left the thing half way (measured that day with two drags in a row).
       The clock starts again instead; whoever lets go outside the window is
       noticed at the next move. */
    let pageHeld = false;
    pageEl.addEventListener('pointerdown', () => { pageHeld = true; }, true);
    for (const type of ['pointerup', 'pointercancel']) window.addEventListener(type, () => { pageHeld = false; }, true);
    window.addEventListener('pointermove', (e) => { if (e.buttons === 0) pageHeld = false; }, true);

    /* --- Pages ------------------------------------------------------------ */
    document.getElementById('plate-page-add').addEventListener('click', () => {
        layout.pages.push({ root: cellNew() });
        pageAt = layout.pages.length - 1;
        selected = null;
        render();
    });
    document.getElementById('plate-page-remove').addEventListener('click', async () => {
        if (layout.pages.length < 2) return;
        const used = cellsOf(layout.pages[pageAt].root).some(c => c.pic || c.info || c.block || c.items.length);
        if (used && !await confirm({
            title: t('Seite entfernen?'),
            text: t('Die Seite %d und was auf ihr steht, gehen von der Tafel. Die Fotos selbst bleiben.', pageAt + 1),
            button: t('Entfernen'), danger: true,
        })) return;
        layout.pages.splice(pageAt, 1);
        pageAt = Math.min(pageAt, layout.pages.length - 1);
        selected = null;
        render();
    });
    /* --- Out of the window: PDF and picture, under „Export" ------------------
       THE PAGE IN WORK IS WHAT GOES OUT, saved or not — the plate one looks
       at is the plate one gets. Drawn page by page from the originals, fine
       enough for A3 (plateprint.js).
       NO PRINTER OF ITS OWN since 07.10.2026 („wir bieten kein
       Drucken an") — the PDF is the way onto paper, its line says so. */
    const exportToggle = document.getElementById('plate-export');
    const exportMenu = document.getElementById('plate-export-menu');
    const exportButtons = [exportToggle, ...exportMenu.querySelectorAll('button')];
    let exportPinned = false;   // opened by a click: it stays until a click or a press elsewhere
    let exportLeaveTimer = null;
    function exportMenuShow(open) {
        exportMenu.hidden = !open;
        exportToggle.setAttribute('aria-expanded', String(open));
        if (!open) exportPinned = false;
    }
    /* OPEN UNDER THE POINTER (09.11.2026: „das Exportmenü soll
       automatisch aufklappen beim Überfahren"): the mouse over „Export"
       opens it, and it folds a moment after the pointer has left button and
       menu — the gap between them is crossed within that moment. A click
       pins it open (a second click, or a press elsewhere, folds it), so the
       click that often follows the hover does not shut what just opened. */
    const exportBox = exportToggle.closest('.plate-export');
    exportBox.addEventListener('pointerenter', (e) => {
        if (e.pointerType !== 'mouse' || exporting) return;
        clearTimeout(exportLeaveTimer);
        if (exportMenu.hidden) exportMenuShow(true);
    });
    exportBox.addEventListener('pointerleave', (e) => {
        if (e.pointerType !== 'mouse' || exportPinned) return;
        clearTimeout(exportLeaveTimer);
        exportLeaveTimer = setTimeout(() => { if (!exportPinned) exportMenuShow(false); }, 250);
    });
    exportToggle.addEventListener('click', () => {
        clearTimeout(exportLeaveTimer);
        if (exportMenu.hidden) { exportMenuShow(true); exportPinned = true; }
        else if (exportPinned) exportMenuShow(false);
        else exportPinned = true;
    });
    // A press anywhere else folds it, as every menu does — in the capture, for the stage keeps a press that pans to itself.
    win.addEventListener('pointerdown', (e) => {
        if (!exportMenu.hidden && !e.target.closest('.plate-export')) exportMenuShow(false);
    }, true);
    win.addEventListener('close', () => exportMenuShow(false));

    /* HOW THE EXPORT STANDS (28.12.2026: „vielleicht einen Fortschritts-
       balken, wenn nicht, dann eine Sanduhr … weil gerade passiert einfach
       gar nichts für eine gewisse Zeit. Nichts geht auf und irgendwann
       kommt dann das browsereigene Fenster zum Speichern"). Since the
       pages are built from the originals an export may take a minute on a
       slow line, and all it said was a small grey line in the head. Now a
       card opens where the menu had been, under the button just pressed: a
       bar that counts the megabytes and the cells (plateprint.js,
       standing), a line saying what is being done, and a way to stop.
       Beside the page and not over it: whoever works on meanwhile changes
       nothing of the export, which draws the plate as it stood at the
       click. */
    const exportCard = document.getElementById('plate-export-progress');
    const exportBar = document.getElementById('plate-export-bar');
    const exportSaid = document.getElementById('plate-export-said');
    let exporting = null;   // the export on its way: {stopped, stop}
    /** The card's title, bar and line; the bar never goes back. */
    function exportSay(share, text, title = null) {
        const now = Math.max(Number(exportBar.dataset.share) || 0, Math.min(1, share));
        exportBar.dataset.share = String(now);
        exportBar.style.width = `${(now * 100).toFixed(1)}%`;
        exportBar.parentElement.setAttribute('aria-valuenow', String(Math.round(now * 100)));
        if (exportSaid.textContent !== text) exportSaid.textContent = text;
        if (title !== null) document.getElementById('plate-export-title').textContent = title;
    }
    /** Until the browser has drawn what was just said — in a tab nobody sees, not at all. */
    const painted = () => new Promise((resolve) => {
        if (document.hidden) return resolve();
        requestAnimationFrame(() => setTimeout(resolve));
        setTimeout(resolve, 100);
    });
    document.getElementById('plate-export-stop').addEventListener('click', () => exporting?.stop());

    /** The pages at these places as JPEGs — null where the export was stopped. */
    async function pagesOut(indexes) {
        // The plate as it stands now, whatever is changed or opened while it is drawn.
        const lay = structuredClone(layout), from = { pics, values, style: styleNow() };
        const mine = exporting = { stopped: false, stop: () => {} };
        const stop = new Promise((resolve) => {
            mine.stop = () => {
                mine.stopped = true;
                resolve(null);
            };
        });
        exportButtons.forEach(b => { b.disabled = true; });
        exportBar.dataset.share = '0';
        exportSay(0, t('Einen Moment …'), t('Tafel wird exportiert'));
        exportCard.hidden = false;
        const out = [];
        let missing = 0, coarse = 0;
        try {
            await painted();
            for (const [n, i] of indexes.entries()) {
                // A page's drawing, then its file: the last twentieth of its share.
                const share = (part) => (n + part) / indexes.length;
                if (indexes.length > 1) exportSay(share(0), t('Einen Moment …'), t('Tafel wird exportiert: Seite %d von %d', n + 1, indexes.length));
                const say = (state, step = false) => {
                    if (mine.stopped) return null;
                    exportSay(share(state.share * .95), state.edges ? t('Fehlende Ränder werden gefüllt')
                        : state.came < state.pictures
                        ? t('Fotos werden geladen: %d von %d', state.came, state.pictures)
                        : t('Kachel %d von %d wird gezeichnet', state.cell, state.cells));
                    return step ? painted() : null;
                };
                const drawn = await Promise.race([stop, renderPage({ layout: lay, page: lay.pages[i], ...from, say, stopped: () => mine.stopped })]);
                if (!drawn || mine.stopped) return null;
                missing += drawn.missing;
                coarse += drawn.coarse;
                exportSay(share(.95), t('Datei wird erstellt'));
                await painted();
                const page = await Promise.race([stop, jpegBytes(drawn.canvas)]);
                // Seventy megabytes of pixels per page — let go at once.
                drawn.canvas.width = drawn.canvas.height = 0;
                if (!page) return null;
                out.push(page);
                exportSay(share(1), t('Datei wird erstellt'));
            }
        } finally {
            exporting = null;
            exportButtons.forEach(b => { b.disabled = false; });
            exportCard.hidden = true;
        }
        if (missing > 0) {
            toast(missing === 1
                ? t('Ein Foto ließ sich nicht laden — seine Kachel blieb weiß.')
                : t('%d Fotos ließen sich nicht laden — ihre Kacheln blieben weiß.', missing), 'error');
        }
        if (coarse > 0) {
            toast(coarse === 1
                ? t('Ein Foto kann der Browser nicht in voller Größe öffnen, zum Beispiel weil es ein TIFF ist. Auf der Tafel steht dafür die kleinere Vorschau.')
                : t('%d Fotos kann der Browser nicht in voller Größe öffnen, zum Beispiel weil es TIFFs sind. Auf der Tafel steht dafür die kleinere Vorschau.', coarse), 'hint');
        }
        return out;
    }
    /** Which plate of the find this is, for the file's name. */
    function plateNumber() {
        const at = plates.findIndex(p => p.id === plate.id);
        return at === -1 ? plates.length + 1 : at + 1;
    }
    function hand(blob, name) {
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = name;
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 60000);
    }
    const allPages = () => layout.pages.map((_, i) => i);
    document.getElementById('plate-pdf').addEventListener('click', async () => {
        exportMenuShow(false);
        try {
            const base = fileBase(values, plateNumber());
            const pages = await pagesOut(allPages());
            if (pages) hand(pdfBlob(pages, base), base + '.pdf');
        } catch (e) {
            console.warn('Tafel nicht gerechnet:', e);
            toast(t('Die Tafel ließ sich nicht rechnen.'), 'error');
        }
    });
    document.getElementById('plate-image').addEventListener('click', async () => {
        exportMenuShow(false);
        try {
            // The name first: another page or plate may stand here once the file is done.
            const name = fileBase(values, plateNumber()) + (layout.pages.length > 1 ? ' ' + t('Seite %d', pageAt + 1) : '');
            const pages = await pagesOut([pageAt]);
            if (pages) hand(new Blob([pages[0].bytes], { type: 'image/jpeg' }), name + '.jpg');
        } catch (e) {
            console.warn('Tafel nicht gerechnet:', e);
            toast(t('Die Tafel ließ sich nicht rechnen.'), 'error');
        }
    });
    for (const input of win.querySelectorAll('input[name="plate-gutter"], input[name="plate-gutter-color"]')) {
        input.addEventListener('change', () => {
            if (input.name === 'plate-gutter') {
                layout.gutter = Number(input.value);
                remember('gutter', layout.gutter);
            } else {
                layout.gutterColor = input.value;
                remember('gutter_color', layout.gutterColor);
            }
            render();
        });
    }


    /* ROUND CORNERS (plateparts.js, cellCorners). The page follows the slider,
       the account's hand only where it is let go; the question for the paper's
       edge comes and goes then too, not under the hand. */
    const cornerRange = document.getElementById('plate-corner');
    const cornerShown = document.getElementById('plate-corner-shown');
    const cornerEdge = document.getElementById('plate-corner-edge');
    function cornerSay() {
        const mm = layout.corner ?? 0;
        cornerShown.textContent = mm > 0 ? t('%s mm', mm.toLocaleString(lang)) : t('keine');
        cornerRange.setAttribute('aria-valuetext', cornerShown.textContent);
    }
    cornerRange.addEventListener('input', () => {
        const mm = Number(cornerRange.value);
        // Absent where it is square (plateparts.js, cornerIn).
        if (mm > 0) {
            layout.corner = mm;
            layout.cornerEdge ??= plateStyle().corner_edge;
        } else {
            delete layout.corner;
            delete layout.cornerEdge;
        }
        cornerSay();
        bodyFit(pageEl.querySelector(':scope > .plate-body-area'), layout, pageMm);
        layoutAll(pageEl, ctxNow());
        saveSync();
    });
    cornerRange.addEventListener('change', () => {
        remember('corner', layout.corner ?? 0);
        render();
    });
    for (const input of win.querySelectorAll('input[name="plate-corner-edge"]')) {
        input.addEventListener('change', () => {
            layout.cornerEdge = input.value;
            remember('corner_edge', layout.cornerEdge);
            render();
        });
    }

    /* --- Drawing ---------------------------------------------------------- */
    /** The page's height on the screen: as large as the stage lets an A4
     *  stand, times the zoom. */
    function pageHeight() {
        // The stage's padding is the stylesheet's — wider on top, for the cells' tools.
        const pad = getComputedStyle(stage);
        /* THE STAGE'S WHOLE BOX, SCROLLBARS INCLUDED (08.11.2026:
           „springt mir komischerweise die Tafel immer mal ein Stück kleiner,
           dann wieder ein Stück größer", at a zoom where the page about
           filled the width, on every A+). clientWidth leaves the scrollbars
           out, and whether they stand depends on the page drawn LAST: page
           a bit too large → scrollbar → stage narrower → page smaller → no
           scrollbar → page larger again, one step per redraw. The box
           itself (offsetWidth/Height, the stage has no border) does not
           change with what lies in it, so the page's size depends on the
           zoom alone. */
        const availH = stage.offsetHeight - parseFloat(pad.paddingTop) - parseFloat(pad.paddingBottom);
        const availW = stage.offsetWidth - parseFloat(pad.paddingLeft) - parseFloat(pad.paddingRight);
        return Math.max(200, Math.min(availH, availW * 297 / 210)) * view;
    }

    function render() {
        if (!win.open) return;
        // The phone looks at the page as a picture (readDraw); the editor's stage is the desk's.
        const reading = !desk.matches;
        readFrame.hidden = !reading;
        stage.hidden = reading;
        if (reading) {
            readDraw();
            pagesDraw();
            return;
        }
        if (framing && !cellsWithInsets(layout.pages[pageAt].root).includes(framing)) framing = null;
        const h = pageHeight();
        pageEl.style.width = h * 210 / 297 + 'px';
        pageEl.style.height = h + 'px';
        pageMm = drawPageShown(pageEl, { layout, page: layout.pages[pageAt], mm: h / 297, byKey: pics, details: values, style: styleNow(), thumbs: false, editable },
            h * 210 / 297, h).ctx.mm;
        markSelected();
        const opened = pageEl.querySelector('.plate-cell.is-framing');
        if (opened) fitTools(opened);
        // A redraw puts new cells under a pointer that did not move — no
        // pointerenter tells the one under it to place its tools.
        const under = lastPointer && document.elementFromPoint(...lastPointer)?.closest('#plate-page .plate-cell');
        toolsHeld = null;
        if (under && editable) {
            under.classList.add('is-tools');
            fitTools(under);
        }
        pagesDraw();
        panelSync();
        stripUsed();
        saveSync();
    }
    window.addEventListener('resize', () => { if (win.open) render(); });

    /* THE PHONE'S PLATE IS A PICTURE (29.11.2026: „in der Handyansicht
       reicht die Tafel auch als Bild … und in die Tafel selbst kann ich
       auch nicht reinzoomen"). Built from every picture, a page loaded a
       row of large files on a phone, laid them out in cells and still
       stood too small to read, with nothing to zoom it by. Now the page
       kept in the maker's cloud (plate_images.php) is shown — its preview
       at once, the large page from the cloud once it is whole, as the
       find's face does (miniPage) — and two fingers zoom it, a double tap
       fits it again (imagezoom.js, as in the picture viewer). Only where
       no page is kept (a maker without a cloud, a page not yet laid
       down) is it drawn from the pictures as before, zoomable all the
       same. A kept page may lag a few seconds behind the last change at
       the desk; the phone never draws one anew — that is the editor's.

       A FRAME OF ITS OWN, not the stage: the stage's wheel, drag and the
       Y key belong to the desk's editor, and a zoom bound there would
       answer them too. This one only answers while it is the one shown. */
    const readFrame = document.getElementById('plate-read');
    const readPage = document.getElementById('plate-read-page');
    /* A LAYER OF ITS OWN WHILE THE FINGERS MOVE IT (29.11.2026: „die Tafel
       selbst beim Verschieben und Zoomen stottert auch etwas im
       Bildaufbau"). The page is a box holding a picture of some 1650 × 2340
       pixels; a transform written from script does not lift it onto a layer
       of its own, so the browser painted the whole page anew in every frame
       of the gesture. will-change does lift it — the graphics card only
       moves and scales what is already drawn — but a layer lifted so keeps
       the sharpness it had when it was lifted, and a page zoomed eightfold
       would stay soft. So the hint stands only while the page moves and goes
       a moment after the last move: then the page is drawn once, sharp, at
       the size it now has. */
    let readRest = 0;
    const readZoom = imageZoom.bind(readFrame, readPage, {
        active: () => win.open && !desk.matches,
        moved: () => {
            readPage.style.willChange = 'transform';
            clearTimeout(readRest);
            readRest = setTimeout(() => { readPage.style.willChange = ''; }, 250);
        },
    });
    let readWhat = '';  // what the frame holds — the same page at the same size is not loaded again
    function readDraw() {
        const kept = plate?.id ? imagesOf(plate).find(x => x.page === pageAt + 1) : null;
        // A hair of grey around it, so the paper's edge shows where it ends.
        const h = Math.max(100, Math.min(readFrame.clientHeight - 16, (readFrame.clientWidth - 16) * 297 / 210));
        const w = h * 210 / 297;
        const what = `${plate?.id}/${pageAt}/${kept ? keptTag(kept) : '-'}/${Math.round(w)}`;
        if (what === readWhat) return;
        const samePage = readWhat.split('/').slice(0, 3).join('/') === what.split('/').slice(0, 3).join('/');
        readWhat = what;
        readPage.style.width = w + 'px';
        readPage.style.height = h + 'px';
        // A new page starts fitted; the same page grown with the window keeps its place.
        if (!samePage) readZoom.reset();
        if (kept && samePage && readPage.querySelector('.plate-read-image')) return;
        readPage.textContent = '';
        if (!kept) {
            drawPageShown(readPage, { layout, page: layout.pages[pageAt], mm: h / 297, byKey: pics, details: values,
                                      style: styleNow(), thumbs: false, editable: false }, w, h);
            return;
        }
        const img = document.createElement('img');
        img.className = 'plate-read-image';
        img.alt = t('Tafel, Seite %d', pageAt + 1);
        img.draggable = false;
        const address = keptAddress(plate, kept);
        // Where even the preview will not come, the page is drawn after all.
        img.addEventListener('error', () => {
            if (!img.isConnected) return;
            readPage.textContent = '';
            drawPageShown(readPage, { layout, page: layout.pages[pageAt], mm: h / 297, byKey: pics, details: values,
                                      style: styleNow(), thumbs: false, editable: false }, w, h);
        }, { once: true });
        img.src = address;
        readPage.append(img);
        const large = new Image();
        large.addEventListener('load', () => { if (img.isConnected) img.src = large.src; }, { once: true });
        large.src = address + '&large=1';
    }

    /*
     * AN ARROW IS SHAPED ON THE PLATE TOO (15.11.2026: „bei den
     * Tafeln ist es, glaube ich, sinnvoll … dass man dort dann solche Pfeile
     * und Texte auch editieren kann. Also … Größe ändern, Position
     * verschieben. Weil erst in der Tafel sieht man ja den Ausschnitt, den
     * man zeigen will" — and, asked whether that should hold for this plate
     * alone: „Überall gleich"). A click on an arrow chooses it, and it
     * carries the viewer's grips: a circle at each end, the square beside
     * the shaft for its strength („Stärke N"), the square at its words'
     * corner for their size („Größe N", the viewer's steps). What changes is
     * the PICTURE'S arrow, saved as the move below saves — the viewer and
     * every other plate showing that layer follow.
     *
     * A PLAIN TEXT HAS NO SIZE GRIP HERE, on purpose: on a plate its size is
     * the cell's own („Schriftgröße" in its panel, noteSizeControl;
     * plateannot.js), and a text set larger in the viewer stays larger only
     * beside a smaller one — a grip would do nothing on a lone label. It
     * moves, as before.
     */
    let noteChosen = null;   // the chosen arrow (its measure object)
    function noteGrips(el, shapes, W, H) {
        // The grips' own layer over the words — one drawing for the arrow's grips and the chosen shape's frame.
        const gripsLayer = (inner) => el.querySelector('.plate-notes').insertAdjacentHTML('afterend',
            `<svg class="plate-note-grips" viewBox="0 0 ${W} ${H}" aria-hidden="true">${inner}</svg>`);
        const i = shapes.findIndex((sh) => sh.kind === 'arrow' && sh.ref === noteChosen);
        if (i < 0) {
            /* A CHOSEN TEXT OR BOX has no grips — it only moves whole — but
               shows that it is chosen (movable's rule, 28.11.2026): a dashed
               frame round what it draws, in the arrow's words' dress. */
            const j = shapes.findIndex((sh) => sh.ref != null && sh.ref === noteChosen);
            const r = j < 0 ? null : el.querySelector(`.plate-notes .plate-note-shape[data-i="${j}"]`)?.getBBox();
            if (!r) return;
            gripsLayer(`<rect x="${r.x - 3}" y="${r.y - 3}" width="${r.width + 6}" height="${r.height + 6}" fill="none" stroke="#ffffff" stroke-width="2"/>`
                + `<rect x="${r.x - 3}" y="${r.y - 3}" width="${r.width + 6}" height="${r.height + 6}" fill="none" stroke="#000000" stroke-width="1" stroke-dasharray="4 3"/>`);
            return;
        }
        const a = shapes[i];
        const words = shapes.findIndex((sh) => sh.kind === 'text' && sh.ref === noteChosen && sh.words);
        const ink = '#000000', seam = '#ffffff';
        const label = (x, y, text) => `<text x="${x}" y="${y}" font-size="11" font-weight="600" fill="${ink}"
            stroke="${seam}" stroke-width="2.5" paint-order="stroke" font-family="Arial, Helvetica, sans-serif">${esc(text)}</text>`;
        const square = (x, y, grip, at, turn = 0) => `<g class="plate-note-grip" data-i="${at}" data-grip="${grip}">
            <rect x="${x - 7}" y="${y - 7}" width="14" height="14" fill="transparent"/>
            <rect x="${x - 4.5}" y="${y - 4.5}" width="9" height="9" fill="${ink}" stroke="${seam}" stroke-width="1.5"
                  transform="rotate(${turn} ${x} ${y})"/></g>`;
        const circle = ([x, y], grip) => `<g class="plate-note-grip" data-i="${i}" data-grip="${grip}">
            <circle cx="${x}" cy="${y}" r="8" fill="transparent"/>
            <circle cx="${x}" cy="${y}" r="5" fill="${ink}" stroke="${seam}" stroke-width="1.5"/></g>`;
        // The strength square beside the shaft's middle, a little off it, as in the viewer.
        const off = a.half + 14;
        const [hx, hy] = [a.middle[0] + a.normal[0] * off, a.middle[1] + a.normal[1] * off];
        let inner = circle(a.tail, 'tail') + circle(a.tip, 'tip')
            + square(hx, hy, 'weight', i, Math.atan2(a.normal[1], a.normal[0]) * 180 / Math.PI)
            + label(hx + 9, hy + 4, t('Stärke %s', arrowWeightOf(a.ref)));
        if (words >= 0) {
            const w = shapes[words];
            const r = w.words;
            inner += `<rect x="${r.left - 3}" y="${r.top - 3}" width="${r.right - r.left + 6}" height="${r.bottom - r.top + 6}"
                    fill="none" stroke="${seam}" stroke-width="2"/>`
                + `<rect x="${r.left - 3}" y="${r.top - 3}" width="${r.right - r.left + 6}" height="${r.bottom - r.top + 6}"
                    fill="none" stroke="${ink}" stroke-width="1" stroke-dasharray="4 3"/>`
                + (() => {
                    // On the words' side away from the tail (measuredraw.js, arrowWordsGrip), its number beyond it.
                    const grip = arrowWordsGrip(a.tail, a.tip, { left: r.left - 3, top: r.top - 3, right: r.right + 3, bottom: r.bottom + 3 });
                    const [gx, gy] = grip.pos, [ax, ay] = grip.away;
                    // Under the grip (above it on the words' upper side) — beside it, the cell's edge cut it off.
                    const text = t('Größe %s', Math.round(w.px / w.per / (el.picture.pic.fullW ?? (a.ref.width || el.picture.pic.w)) * 1000));
                    return square(gx, gy, 'size', words)
                        + label(gx, gy + (ay < 0 ? -10 : 19), text).replace('<text ', '<text text-anchor="middle" ');
                })();
        }
        gripsLayer(inner);
    }
    /* Anything else clicked lets the arrow go — after the click has done
       its own work, so the page drawn anew does not take its target away. */
    pageEl.addEventListener('pointerdown', (e) => {
        if (noteChosen === null || e.target.closest?.('.plate-note-grip, .plate-note-shape')) return;
        noteChosen = null;
        setTimeout(() => render(), 0);
    }, true);

    /*
     * THE WRITING MOVES ON THE PLATE (30.10.2026: „wenn ich
     * direkt in der Tafel einen Pfeil, also eine Beschriftungsebene, noch
     * etwas verschieben könnte, weil ich erst dort sehe, welchen Ausschnitt
     * ich eigentlich zeige"). A text, an arrow or a counting box of a ticked
     * layer is taken by the pointer and moved whole; it is the PICTURE'S
     * writing that moves — one record, as every measure — so the viewer and
     * every other plate showing that layer see it moved too. Whoever wants
     * the same words placed twice, for two cutouts of one picture, puts
     * them on a second labelling layer (the same day: „legen wir
     * einfach eine zweite Beschriftungsebene an"). Only one's own pictures:
     * somebody else's writing is his. Saved as the viewer saves it, once,
     * when the pointer lets go.
     */
    function noteDrag(e) {
        const grip = e.target.closest?.('.plate-note-grip');
        const hit = grip ?? e.target.closest?.('.plate-note-shape');
        const el = hit?.closest('.plate-cell');
        const sh = el?.noteShapes?.[Number(hit.dataset.i)];
        if (!sh?.ref || e.button !== 0) return;
        /* NOT CHOSEN, NOT TAKEN (28.11.2026, as words and insets, movable):
           a press on writing that is not chosen is left to the stage, which
           pans the page; a release without moving chooses it — an arrow
           with its grips, a text or a box with a dashed frame (noteGrips). */
        if (!grip && noteChosen !== sh.ref) {
            const x0 = e.clientX, y0 = e.clientY;
            const up = (ev) => {
                window.removeEventListener('pointerup', up, true);
                if (Math.hypot(ev.clientX - x0, ev.clientY - y0) >= 4) return;
                noteChosen = sh.ref;
                if (el.isConnected) layoutCell(el, el.noteCtx);
            };
            window.addEventListener('pointerup', up, true);
            return;
        }
        e.preventDefault();
        e.stopPropagation();
        const svg = hit.ownerSVGElement;
        const box = svg.getBoundingClientRect();
        const onScreen = box.width / (svg.viewBox.baseVal.width || 1);
        // The pointer in the cell's own pixels, where the shapes are reckoned.
        const inCell = (ev) => [(ev.clientX - box.left) / onScreen, (ev.clientY - box.top) / onScreen];
        const m = sh.ref;
        const pic = el.picture.pic;
        const from = m.points.map(p => [...p]);
        const x0 = e.clientX, y0 = e.clientY;
        const kind = grip?.dataset.grip ?? 'move';
        const start = inCell(e);
        const baseWeight = arrowWeightOf(m);
        const baseSize = m.size ?? null;
        // The words' size: measured from the arrow's tail, which stays, as the viewer measures (photowindow.js, 'arrow-size').
        const tailShape = el.noteShapes.find((x) => x.kind === 'arrow' && x.ref === m);
        const far = sh.words && tailShape ? tailShape.tail : null;
        const startDist = far ? Math.max(1, Math.hypot(start[0] - far[0], start[1] - far[1])) : 1;
        // Sizes are thousandths of the WHOLE picture's width, as the viewer counts them (picView fullW).
        const width = pic.fullW ?? (m.width || pic.w);
        const baseShown = sh.words ? sh.px / sh.per / width * 1000 : 0;
        let moved = false;
        let frame = 0;
        const move = (ev) => {
            const dx = (ev.clientX - x0) / onScreen / sh.per;
            const dy = (ev.clientY - y0) / onScreen / sh.per;
            if (!moved && Math.hypot(ev.clientX - x0, ev.clientY - y0) < 3) return;
            moved = true;
            if (kind === 'tail' || kind === 'tip') {
                const k = kind === 'tail' ? 0 : 1;
                m.points = from.map((p, i) => (i === k ? [p[0] + dx, p[1] + dy] : [...p]));
            } else if (kind === 'weight') {
                // A step for every fourteen pixels away from the shaft, as in the viewer.
                const [px, py] = inCell(ev);
                const along = (px - start[0]) * sh.normal[0] + (py - start[1]) * sh.normal[1];
                // The words keep their size (measuredraw.js, arrowWeightSet).
                arrowWeightSet(m, { weight: baseWeight, size: baseSize },
                    Math.min(Math.max(baseWeight + Math.round(along / 14), 1), ARROW_WEIGHTS.length));
            } else if (kind === 'size') {
                const [px, py] = inCell(ev);
                const step = textStep(baseShown * Math.hypot(px - far[0], py - far[1]) / startDist);
                m.size = Math.round(step / 1000 * width / arrowTextLook(m).scale * 10) / 10;
            } else {
                m.points = from.map(([x, y]) => [x + dx, y + dy]);
            }
            cancelAnimationFrame(frame);
            frame = requestAnimationFrame(() => { if (el.isConnected) layoutCell(el, el.noteCtx); });
        };
        const up = () => {
            window.removeEventListener('pointermove', move);
            window.removeEventListener('pointerup', up);
            window.removeEventListener('pointercancel', up);
            // A press without moving on what is chosen already leaves it so.
            if (!moved) return;
            cancelAnimationFrame(frame);
            /* The page is drawn anew — at a zoom the stage keeps its place,
               or the writing just set would jump out of sight. */
            const [left, top] = [stage.scrollLeft, stage.scrollTop];
            render();
            stage.scrollLeft = left;
            stage.scrollTop = top;
            /* On a cut picture the plate worked on the view's copy: the
               change goes back into the picture's own measure first, in its
               own pixels, and the picture record is what is saved — never
               the view's numbers (plateparts.js, measureBack). */
            measureBack(m);
            writingSave(pictureOf(pic));
        };
        window.addEventListener('pointermove', move);
        window.addEventListener('pointerup', up);
        window.addEventListener('pointercancel', up);
    }
    // In the capture phase: a grip on the writing must reach nothing of the cell beneath it.
    pageEl.addEventListener('pointerdown', noteDrag, true);

    /** A picture's measures written back, by the viewer's own two ways. */
    function writingSave(pic) {
        const [kind, id] = pic.key.split(':');
        const sent = kind === 'cloud'
            ? host.request(`cloud.php?id=${pointId}&action=scale`, {
                method: 'POST', body: JSON.stringify({ file: Number(id), measures: pic.measures ?? [] }),
            })
            : host.request('photos.php', {
                method: 'POST', body: JSON.stringify({ id: Number(id), measures: pic.measures ?? [], _methode: 'PATCH' }),
            });
        sent.catch(() => toast(t('Die Beschriftung ließ sich nicht speichern.'), 'error'));
    }

    let lastPointer = null;
    stage.addEventListener('pointermove', (e) => { lastPointer = [e.clientX, e.clientY]; });

    /* --- The page's size on the screen ---------------------------------------
       Slider and pinch set it; the spot under the pointer (or the middle of
       the stage, for the slider) stays where it was. Everything on the page
       is in millimetres, so the page simply draws larger — the printed page
       does not change. */
    const zoomSlider = document.getElementById('plate-zoom');
    const zoomValue = document.getElementById('plate-zoom-value');
    const zoomFit = document.getElementById('plate-zoom-fit');
    function zoomSync() {
        const percent = Math.round(view * 100);
        zoomSlider.value = String(percent);
        zoomValue.textContent = percent + ' %';
        zoomFit.hidden = view <= 1;
        // Room beside a zoomed page to move it further out (plates.css, .plate-stage.is-zoomed).
        stage.classList.toggle('is-zoomed', view > 1);
    }
    function zoomTo(next, anchorX, anchorY) {
        next = clamp(next, 1, 4);
        if (Math.abs(next - view) < .001) return;
        const r = stage.getBoundingClientRect();
        const ax = anchorX ?? r.left + r.width / 2, ay = anchorY ?? r.top + r.height / 2;
        // Where the anchor lies on the page, as a share of it — before and after.
        const page = pageEl.getBoundingClientRect();
        const u = (ax - page.left) / page.width, v = (ay - page.top) / page.height;
        view = next;
        zoomSync();
        render();
        const after = pageEl.getBoundingClientRect();
        stage.scrollLeft += after.left + u * after.width - ax;
        stage.scrollTop += after.top + v * after.height - ay;
    }
    zoomSlider.addEventListener('input', () => zoomTo(Number(zoomSlider.value) / 100));
    zoomFit.addEventListener('click', () => zoomTo(1));
    /* THE WHEEL AND THE TOUCHPAD ZOOM THE PAGE, as they zoom a picture in
       the viewer (30.10.2026: „wenn ich nicht in diesem
       Kachelbearbeitungsmodus bin, ich auch rein und raus zoomen kann.
       Über Mausrad oder über Touchpad-Geste. Ohne über diesen
       Schieberegler zu gehen"). Until then only the pinch did (Strg +
       wheel to the browser) and the plain wheel scrolled a page larger
       than its room. The step follows the movement, with the viewer's
       numbers (imagezoom.js, onWheel): a pixel of scrolling 0.002, of
       pinching ten times that, a line 0.05, never more than doubling or
       halving at once. A cutout being set takes the wheel first (its cell
       prevents the default). A stroke sideways alone is no zoom and still
       scrolls. Moving a zoomed page: drag in the grey around it, or hold
       the space bar and drag anywhere (stagePan below). */
    /* ONE DRAWING PER FRAME, NOT PER NOTCH (02.12.2026: „bei der Tafel
       kollidiert bei mir gerade in Firefox das Zoomen mit dem Scrollen, wenn
       ich am Mausrad drehe"). Every notch drew the whole page anew, pictures
       and all, and a wheel sends many events in a row. Firefox scrolls on a
       thread of its own and waits only a short while for the page to say
       „not you" (preventDefault); with the page still drawing the last
       notch, it stopped waiting and scrolled as well — zoom and scroll at
       once. Now each event only says no and adds its step, and the page is
       drawn once per frame with the sum, at the last pointer position. */
    let wheelZoom = null;   // {step, x, y} until the next frame
    stage.addEventListener('wheel', (e) => {
        if (e.defaultPrevented || (!e.ctrlKey && Math.abs(e.deltaY) < 1)) return;
        e.preventDefault();
        const unit = e.deltaMode === 1 ? .05 : e.deltaMode === 2 ? 1 : .002;
        const step = -e.deltaY * unit * (e.ctrlKey ? 10 : 1);
        if (wheelZoom) {
            wheelZoom.step += step;
            wheelZoom.x = e.clientX;
            wheelZoom.y = e.clientY;
            return;
        }
        wheelZoom = { step, x: e.clientX, y: e.clientY };
        requestAnimationFrame(() => {
            const w = wheelZoom;
            wheelZoom = null;
            // Never more than doubling or halving in one frame, as before per event.
            zoomTo(view * 2 ** Math.min(1, Math.max(-1, w.step)), w.x, w.y);
        });
    }, { passive: false });

    /* THE HAND THAT MOVES A ZOOMED PAGE, since the wheel no longer scrolls
       it: a drag that begins in the grey around the page, the middle
       button, or anywhere while the space bar is held — the viewer's old
       graphics-tool reflex (photowindow.js, spacePan). In the capture
       phase, so a held space bar reaches nothing on the page beneath. A
       plain drag on the page itself follows below. */
    let spaceHeld = false;
    const typing = (el) => /^(INPUT|TEXTAREA|SELECT)$/.test(el?.tagName ?? '') || el?.isContentEditable;
    window.addEventListener('keydown', (e) => {
        if (e.code !== 'Space' || e.repeat || !win.open || typing(e.target)) return;
        if (!win.contains(e.target) && e.target !== document.body) return;
        spaceHeld = true;
        stage.classList.add('is-hand');
        e.preventDefault();
    });
    window.addEventListener('keyup', (e) => {
        if (e.code !== 'Space') return;
        spaceHeld = false;
        stage.classList.remove('is-hand');
    });
    stage.addEventListener('pointerdown', (e) => {
        const grey = e.target === stage && e.button === 0;
        if (!grey && !(spaceHeld && e.button === 0) && e.button !== 1) return;
        e.preventDefault();
        e.stopPropagation();
        const x0 = e.clientX, y0 = e.clientY, left = stage.scrollLeft, top = stage.scrollTop;
        stage.classList.add('is-panning');
        const move = (ev) => {
            stage.scrollLeft = left - (ev.clientX - x0);
            stage.scrollTop = top - (ev.clientY - y0);
        };
        const up = () => {
            window.removeEventListener('pointermove', move);
            window.removeEventListener('pointerup', up);
            window.removeEventListener('pointercancel', up);
            stage.classList.remove('is-panning');
        };
        window.addEventListener('pointermove', move);
        window.addEventListener('pointerup', up);
        window.addEventListener('pointercancel', up);
    }, true);

    /* AND A PLAIN CLICK-AND-DRAG pans too (30.10.2026: „Pan,
       also verschieben, wäre klicken und rumschieben"), wherever the press
       lands on nothing that drags by itself. Everything on the page that
       does — the line between two cells, words and values on a picture,
       an inset and its corner, an open cutout, the writing (noteDrag) —
       says so by preventing the default or stopping the press; this
       listens after them, in the bubble, and lets those be. A click that
       does not move still selects as before: the hand takes over only past
       four pixels, and the click that ends a pan is swallowed. */
    let panSwallowClick = false;
    stage.addEventListener('pointerdown', (e) => {
        if (e.button !== 0 || e.defaultPrevented || spaceHeld) return;
        if (e.target.closest?.('button, input, select, textarea, a, label, [contenteditable="true"]')) return;
        const x0 = e.clientX, y0 = e.clientY, left = stage.scrollLeft, top = stage.scrollTop;
        let panning = false;
        const move = (ev) => {
            if (!panning) {
                if (Math.hypot(ev.clientX - x0, ev.clientY - y0) < 4) return;
                panning = true;
                stage.classList.add('is-panning');
            }
            stage.scrollLeft = left - (ev.clientX - x0);
            stage.scrollTop = top - (ev.clientY - y0);
        };
        const up = () => {
            window.removeEventListener('pointermove', move);
            window.removeEventListener('pointerup', up);
            window.removeEventListener('pointercancel', up);
            if (!panning) return;
            stage.classList.remove('is-panning');
            panSwallowClick = true;
            setTimeout(() => { panSwallowClick = false; }, 0);
        };
        window.addEventListener('pointermove', move);
        window.addEventListener('pointerup', up);
        window.addEventListener('pointercancel', up);
    });
    stage.addEventListener('click', (e) => {
        if (!panSwallowClick) return;
        panSwallowClick = false;
        e.stopPropagation();
        e.preventDefault();
    }, true);

    function pagesDraw() {
        pagesBox.textContent = '';
        layout.pages.forEach((_, i) => {
            const b = document.createElement('button');
            b.type = 'button';
            b.className = 'button subtle small' + (i === pageAt ? ' is-active' : '');
            b.setAttribute('aria-pressed', String(i === pageAt));
            b.textContent = t('Seite %d', i + 1);
            b.addEventListener('click', () => { pageAt = i; selected = null; render(); });
            pagesBox.append(b);
        });
        document.getElementById('plate-page-remove').hidden = !editable || layout.pages.length < 2;
        for (const input of win.querySelectorAll('input[name="plate-gutter"]')) {
            input.checked = Number(input.value) === Number(layout.gutter);
        }
        for (const input of win.querySelectorAll('input[name="plate-gutter-color"]')) {
            input.checked = input.value === layout.gutterColor;
        }
        cornerRange.value = String(layout.corner ?? 0);
        cornerSay();
        cornerEdge.hidden = !(layout.corner > 0);
        for (const input of win.querySelectorAll('input[name="plate-corner-edge"]')) {
            input.checked = input.value === pageEdgeOf(layout);
        }
    }

    /**
     * Draw one page into `el` — the editor's big one and the row's small
     * ones alike, so the tile shows what the page is.
     */
    /* THE PAGE SET LARGE AND SHOWN SMALL (08.11.2026: the values
       text „ragte auf dem Handy dann hinten über den Kachelausschnitt
       hinaus, während sie auf dem Desktop … richtig platziert war", the
       distribution sat elsewhere too). Measured: on a phone the page is
       about 140 px wide, a 6 pt values text 2 px tall, the plot's numbers
       under 2 px. A phone browser does not draw type that small as asked —
       with page zoom or a larger system font a MINIMUM SIZE takes over
       (Chrome 6 px, Safari 9), the words grow and the pictures do not, and
       the text runs out of its cell. So a page shown with fewer than
       REF_MM pixels to the millimetre is laid out at REF_MM, where every
       type of the plate is above any minimum, and the whole of it is
       scaled down as one picture: the proportions are the desktop's to the
       pixel. Only where nobody edits — a drag reads screen pixels against
       the cells' own, and the two would no longer agree; at the desk the
       page stands large enough anyway. */
    const REF_MM = 6;
    function drawPageShown(el, ctx, w, h) {
        if (ctx.editable || ctx.mm >= REF_MM) {
            el.classList.remove('is-scaled');
            drawPage(el, ctx);
            return { root: el, ctx };
        }
        el.classList.add('is-scaled');
        el.textContent = '';
        const inner = document.createElement('div');
        inner.className = 'plate-page-scaled';
        inner.style.width = 210 * REF_MM + 'px';
        inner.style.height = 297 * REF_MM + 'px';
        inner.style.transform = `scale(${w / (210 * REF_MM)}, ${h / (297 * REF_MM)})`;
        el.append(inner);
        const big = { ...ctx, mm: REF_MM };
        drawPage(inner, big);
        return { root: inner, ctx: big };
    }

    function drawPage(el, ctx) {
        el.textContent = '';
        const body = document.createElement('div');
        body.className = 'plate-body-area';
        body.style.background = ctx.layout.gutterColor ?? '#ffffff';
        bodyFit(body, ctx.layout, ctx.mm);
        body.append(nodeEl(ctx.page.root, ctx));
        el.append(body);
        layoutAll(el, ctx);
    }

    /** The cells stand off the paper's edge where the plate's round corners ask for it. */
    function bodyFit(body, lay, mm) {
        if (body) body.style.padding = pageMargin(lay) * mm + 'px';
    }

    /** `edges`: which of the paper's edges the node lies on — its cell's corners there may stay square (plateparts.js, cellCorners). */
    function nodeEl(node, ctx, edges = PAGE_EDGES) {
        if (node.t === 'cell') {
            const el = cellEl(node, ctx);
            el.edges = edges;
            return el;
        }
        const box = document.createElement('div');
        box.className = 'plate-split is-' + node.dir;
        node.kids.forEach((kid, i) => {
            if (i > 0) box.append(dividerEl(node, i, box, ctx));
            const slot = document.createElement('div');
            slot.className = 'plate-slot';
            slot.style.flexGrow = node.sizes[i];
            slot.append(nodeEl(kid, ctx, kidEdges(edges, node.dir, i, node.kids.length)));
            box.append(slot);
        });
        return box;
    }

    function dividerEl(node, i, box, ctx) {
        const d = document.createElement('div');
        d.className = 'plate-divider';
        d.style[node.dir === 'row' ? 'width' : 'height'] = (ctx.layout.gutter ?? 0) * ctx.mm + 'px';
        if (!ctx.editable) return d;
        // Off the line to anywhere but the cell it held: that cell's row goes.
        d.addEventListener('pointerleave', (e) => {
            if (!toolsHeld || toolsHeld.contains(e.relatedTarget) || e.relatedTarget?.closest?.('.plate-divider')) return;
            toolsHeld.classList.remove('is-tools');
            toolsHeld = null;
        });
        d.addEventListener('pointerdown', (e) => {
            e.preventDefault();
            d.setPointerCapture(e.pointerId);
            const across = node.dir === 'row';
            const slots = [...box.children].filter(c => c.classList.contains('plate-slot'));
            const total = slots.reduce((s, el) => s + (across ? el.offsetWidth : el.offsetHeight), 0);
            const start = across ? e.clientX : e.clientY;
            const a0 = node.sizes[i - 1], sum = a0 + node.sizes[i];
            /* A DISTRIBUTION ON EITHER SIDE CATCHES where its two axes share
               one scale (plotEvenSnap) — the size its slot then has, as a
               share. WHEREVER IT STANDS IN THERE: until 01.01.2027 only a
               cell right at the line did, and one with a neighbour beside it
               never caught on the level line over its row („funktioniert
               irgendwie noch nicht so gut oder gar nicht"). slotSize
               reckons from the cell outwards. */
            const unit = total / node.sizes.reduce((s, v) => s + v, 0);
            const long = (n) => (across ? n.offsetWidth : n.offsetHeight);
            const slotSize = (el, size, slot) => {
                let at = el.parentElement, px = long(at) + size - (across ? el.clientWidth : el.clientHeight);
                while (at !== slot) {
                    const split = at.parentElement;
                    if (split.classList.contains('is-row') === across) {
                        const kids = [...split.children].filter(c => c.classList.contains('plate-slot'));
                        const held = kids.reduce((s, k) => s + long(k), 0), grow = (k) => Number(k.style.flexGrow);
                        px = long(split) - held + px * kids.reduce((s, k) => s + grow(k), 0) / grow(at);
                    }
                    at = split.parentElement;
                }
                return px;
            };
            const plots = [i - 1, i].flatMap(j => [...slots[j].querySelectorAll('.plate-slot > .plate-cell')].flatMap((el) => {
                const even = plotEvenSnap(el.cell);
                if (!even) return [];
                const size = even(across ? { height: el.clientHeight } : { width: el.clientWidth });
                const share = size == null ? null : slotSize(el, size, slots[j]) / unit;
                return [{ el, a: share == null ? NaN : j === i - 1 ? share : sum - share }];
            }));
            /* AND ON THE MARGIN OF WHAT LIES ON THE CELLS BESIDE IT
               (02.01.2027: „so das ich die Grenze der Mutterkachel ändere und
               sie kurz einrastet, wenn die 2,5 mm zur Kindkachel erreicht
               sind"): photos, values, texts. They stand still meanwhile
               (stayPut, in every cell the pull changes), so the edge comes
               to them; pulled on, it takes them along at that distance. */
            const things = [i - 1, i].flatMap(j => thingsBeside(slots[j], across, j === i - 1, ctx.mm));
            const places = [...plots.map(p => ({ a: p.a })), ...things.flatMap(t => (t.comes == null ? [] : [{ a: a0 + t.comes / unit, t }]))]
                .filter(p => p.a > .03 && p.a < sum - .03);
            let caught = null;
            const move = (ev) => {
                const hand = clamp(a0 + ((across ? ev.clientX : ev.clientY) - start) / total, .03, sum - .03);
                // Two neighbours alike is what one usually wants — it snaps.
                let a = Math.abs(hand - sum / 2) < .012 ? sum / 2 : hand;
                // Asked of the hand, not of what has caught already: a middle close by took the even size away.
                const near = places.filter(p => Math.abs(hand - p.a) * unit < SNAP_PX).sort((u, v) => Math.abs(hand - u.a) - Math.abs(hand - v.a));
                if (near.length) a = near[0].a;
                node.sizes[i - 1] = a;
                node.sizes[i] = sum - a;
                slots[i - 1].style.flexGrow = a;
                slots[i].style.flexGrow = sum - a;
                for (const t of things) t.stay();
                layoutAll(pageEl, ctx);
                if (caught) guidesDraw(caught.node, []);
                caught = near[0]?.t ?? null;
                if (caught) guidesDraw(caught.node, [caught.guide()]);
                d.classList.toggle('is-caught', caught !== null);
                for (const { el } of plots) evenMark(el, el.classList.contains('is-even'));
            };
            const up = () => {
                d.removeEventListener('pointermove', move);
                d.removeEventListener('pointerup', up);
                for (const { el } of plots) evenMark(el, false);
                if (caught) guidesDraw(caught.node, []);
                d.classList.remove('is-caught');
                saveSync();
            };
            d.addEventListener('pointermove', move);
            d.addEventListener('pointerup', up);
        });
        return d;
    }

    /**
     * What lies on the cells of a slot whose line is pulled, `across` or up
     * and down; `ahead`: the line is at the slot's end. Measured once, when
     * the pull begins. Each:
     *   stay()   gives it its place and size again in the cell as it is now;
     *   comes    how far the line has to go until the cell's edge stands at
     *            the thing's margin (snapLines: EDGE_MM, words up and down
     *            WORDS_EDGE) — null in a cell that does not lie at the line;
     *   guide()  its edge facing the line (guidesDraw).
     */
    function thingsBeside(slot, across, ahead, mm) {
        const [from, long, place, size] = across ? ['left', 'width', 'x', 'w'] : ['top', 'height', 'y', 'h'];
        const box = (el) => { const r = el.getBoundingClientRect(); return { at: r[from], long: r[long], end: r[from] + r[long] }; };
        const whole = box(slot);
        return [...slot.querySelectorAll('.plate-slot > .plate-cell')].flatMap((el) => {
            const cell = box(el), atLine = Math.abs(ahead ? cell.end - whole.end : cell.at - whole.at) < 1.5;
            return [...el.querySelectorAll('.plate-item, .plate-inset')].filter(n => n.closest('.plate-cell') === el).map((node) => {
                const item = node.item, photo = item.kind === 'inset', was = box(node);
                const air = across || photo ? { t: 0, b: 0 } : seenIn(item, mm);
                const margin = across || photo ? [EDGE_MM * mm, EDGE_MM * mm] : [WORDS_EDGE.t * mm, WORDS_EDGE.b * mm];
                // A keying way takes the width its place leaves it: it has none of its own to keep, and no side to come to.
                const flows = across && item.kind === 'keying' && !(item.w > 0);
                const seen = { at: was.at + air.t, size: flows ? 0 : was.long - air.t - air.b };
                const thing = { ...seen, least: photo ? 0 : flows ? 0 : item[size] > 0 ? (across ? node.own : node.ownH) : seen.size,
                    gaps: [Math.min(margin[0], seen.at - cell.at), Math.min(margin[1], cell.end - seen.at - seen.size)] };
                return {
                    node,
                    stay() {
                        const now = box(el), to = stayPut(thing, now.at, now.long);
                        item[place] = clamp((to.at - air.t) / now.long, 0, 1);
                        if (item[size] > 0) item[size] = Math.min(1, to.size / now.long);
                    },
                    comes: !atLine || flows ? null : ahead ? seen.at + seen.size + margin[1] - cell.end : seen.at - margin[0] - cell.at,
                    guide() {
                        const now = box(node), edge = (ahead ? now.end - air.b : now.at + air.t) - box(el).at;
                        return { [from]: edge, before: !ahead };
                    },
                };
            });
        });
    }

    /* A CELL IS TWO LAYERS: the clip, which cuts picture, words and bar to
       the cell, and the tools beside it, which must NOT be cut
       (06.10.2026: in a flat footer „die Buttons … werden abgeschnitten, weil
       die Fußzeile nur eine minimale Höhe hat. Was passiert, wenn die Breite
       nicht passt?"). They were cut, neither wrapped nor overflowing. Now they
       float over the neighbours (fitTools places them) and stay one row: a
       stack of three rows over a small cell would be the worse answer. As a
       child of the cell the row keeps the cell hovered while the pointer
       travels onto it, even where it stands outside the cell. */
    function cellEl(cell, ctx) {
        const el = document.createElement('div');
        el.className = 'plate-cell';
        el.cell = cell;
        const clip = document.createElement('div');
        clip.className = 'plate-clip';
        el.append(clip);
        el.clip = clip;
        const pic = cell.pic ? ctx.byKey.get(cell.pic) : null;
        if (cell.info) {
            el.classList.add('is-filled');
            clip.append(detailsEl(cell.info, null, cell, ctx));
        } else if (cell.block) {
            el.classList.add('is-filled');
            clip.append(blockEl(cell, ctx));
        } else if (pic) {
            el.classList.add('is-filled');
            const src = ctx.thumbs ? pic.thumb : pic.src;
            const img = document.createElement('img');
            img.className = 'plate-picture';
            // As developed in the viewer (0190): the original stands until its development has been rendered.
            const e = loadFor(pic, src, () => {
                if (e.ready && e.img) img.src = e.img.src;
                relayoutSoon(el, ctx);
            });
            el.picture = { pic, e };
            img.src = e.ready && e.img ? e.img.src : src;
            img.alt = '';
            img.draggable = false;
            clip.append(img);
            /* A DOUBLE CLICK OPENS THE CUTOUT (08.11.2026: „Ausschnitt
               ändern … aufrufen, wenn ich doppelt auf das Bild klicke. Momentan
               öffnet es das Bild im Bildbetrachter, das will ich nicht mehr").
               A second one closes it again. The viewer has its button in the
               cell's tools now, where „Ausschnitt ändern" stood. A plate one
               may not change has no cutout to open — there the double click
               still leads into the viewer. The words on the picture keep their
               own double click (writing). */
            if (!ctx.thumbs) {
                clip.addEventListener('dblclick', (e) => {
                    if (e.target.closest('.plate-item, .plate-tools, .plate-note-grips')) return;
                    e.stopPropagation();
                    if (!ctx.editable) {
                        viewPicture(cell.pic);
                        return;
                    }
                    framing = framing === cell ? null : cell;
                    render();
                });
            }
            /* A CLICK CHOOSES THE PICTURE, so its settings stand at the side
               (the writing it shows). While a cutout is open the click only
               closes it (the page's own handler). */
            if (ctx.editable && !ctx.inset) {
                clip.addEventListener('click', (e) => {
                    if (framing || e.target.closest('.plate-item, .plate-inset, .plate-tools')) return;
                    e.stopPropagation();
                    select(cell, null);
                });
            }
            if (ctx.editable) panAndZoom(el, cell, ctx);
            if (ctx.editable && framing === cell) el.classList.add('is-framing');
        } else if (cell.pic) {
            // Named, but the find holds it no more (or not for this viewer).
            clip.insertAdjacentHTML('beforeend', `<div class="plate-empty">${esc(t('Foto nicht verfügbar'))}</div>`);
        } else if (cell.items.length > 0 && !(ctx.editable && cell.items.some(i => i.kind === 'inset'))) {
            /* Words on paper — a cell of values or text is a page of its own.
               An inset never begins on an empty cell (dropped there it fills
               it), so under one the picture was taken away: the editor keeps
               the place open, print and reader show paper. */
            el.classList.add('is-filled', 'is-paper');
        } else if (ctx.editable) {
            clip.insertAdjacentHTML('beforeend', `<div class="plate-empty">${esc(t('Foto hierher ziehen'))}</div>`);
        }
        for (const item of cell.items) {
            // Each kind by name; one this page does not know (stored by a newer one) is passed over, not misread.
            const node = item.kind === 'inset' ? insetEl(item, cell, ctx)
                : item.kind === 'info' ? detailsEl(item, item, cell, ctx)
                : item.kind === 'keying' ? keyingEl(item, cell, ctx)
                : item.kind === 'values' ? valuesEl(item, cell, ctx) : null;
            if (node) clip.append(node);
        }
        // Stacked as they stand, the last on top (bringFront; plates.css, .plate-clip.is-stacked).
        clip.classList.toggle('is-stacked', !!cell.stacked);
        // An inset's own cell is moved and set as its inset (insetEl, the panel).
        if (ctx.editable && !ctx.inset) {
            /* THE ROW OF A FLAT CELL STANDS OUTSIDE IT, above the line to its
               neighbour (06.10.2026: sitting on the footer it hid
               the footer — „so können wir das auch nicht machen"; beside it
               without more, the line took the pointer: „weil wir zuerst auf
               die Trennlinie stoßen"). Three things make the way there:
               the row clears the line's grip, so the line stays free to
               drag; a LINE IS NEUTRAL GROUND — leaving the cell onto one
               keeps its row (toolsHeld); and an invisible strip of the
               cell's own spans the row's band over the cell's width, from
               the line to the row. No waiting anywhere. */
            const bridge = document.createElement('div');
            bridge.className = 'plate-tools-bridge';
            el.append(bridge, toolsEl(cell));
            el.addEventListener('pointerenter', () => {
                if (toolsHeld && toolsHeld !== el) toolsHeld.classList.remove('is-tools');
                toolsHeld = null;
                el.classList.add('is-tools');
                requestAnimationFrame(() => fitTools(el));
            });
            el.addEventListener('pointerleave', (e) => {
                if (e.relatedTarget?.closest?.('.plate-divider')) {
                    toolsHeld = el;
                    return;
                }
                el.classList.remove('is-tools');
            });
            dropTarget(el, cell);
        }
        return el;
    }

    /**
     * Put a cell's tools where they can be seen whole: over the cell's top
     * where it is tall enough, else above it — or below, for a strip at the
     * page's head —, and shifted sideways so the row never leaves the page.
     * Measured once it shows (on hover), so it knows its own width.
     */
    function fitTools(el) {
        const tools = el.querySelector(':scope > .plate-tools');
        if (!tools || getComputedStyle(tools).display === 'none') return;
        tools.style.cssText = '';
        const page = pageEl.getBoundingClientRect();
        const cell = el.getBoundingClientRect();
        const row = tools.getBoundingClientRect();
        const gap = 4;
        /* ALWAYS OUTSIDE THE CELL (06.10.2026: „die Knopfleiste
           bei den Kacheln generell immer außerhalb des Inhalts. Egal, ob es
           nur eine Kopfzeile ist — es ist einfach schöner, alles zu sehen").
           Above the cell, beyond the line to its neighbour and the line's
           grip (4 px each side) — or, for a cell at the page's head, above
           the page in the stage's wider top margin; below only where there
           is no room above at all. */
        const stageTop = stage.getBoundingClientRect().top;
        const line = (layout?.gutter ?? 0) * (pageEl.clientHeight / 297);
        const reachUp = cell.top - page.top < 1 ? 0 : line + 4;
        const reachDown = page.bottom - cell.bottom < 1 ? 0 : line + 4;
        const above = cell.top - reachUp - stageTop >= row.height + 2;
        const top = above ? -(row.height + reachUp) : cell.height + reachDown;
        let left = (cell.width - row.width) / 2;
        left = Math.max(page.left + gap - cell.left, Math.min(page.right - gap - row.width - cell.left, left));
        Object.assign(tools.style, { top: top + 'px', left: left + 'px', transform: 'none' });
        // The bridge: the row's band, over the cell's width and the row's own,
        // one pixel into the line's grip so no seam of neighbour lies between.
        const bridge = el.querySelector(':scope > .plate-tools-bridge');
        if (bridge) {
            const from = Math.min(0, left), to = Math.max(cell.width, left + row.width);
            Object.assign(bridge.style, {
                left: from + 'px', width: to - from + 'px',
                top: (above ? top : top - 1) + 'px', height: row.height + 1 + 'px',
            });
        }
    }

    /**
     * THE AI TOOL IS ASKED FOR WHERE A PLATE NEEDS IT (20.12.2026: „Es kann
     * sein, dass vergessen wird, das KI-Tool zu laden. Es also erst
     * funktioniert mit dem Füllen, wenn ich einmal im
     * Bildbearbeitungsbereich das KI-Tool manuell geladen habe. Das müssen
     * wir irgendwie so einbauen, dass wenn man eine Tafel baut, das KI-Tool
     * auf jeden Fall geladen wird. Es kann ja ein kleiner Hinweis kommen
     * beim ersten Mal."). Until then the corners of a tile past its
     * photo's edge stayed white on a device where „Entfernen" had never
     * been used, and nothing said why.
     *
     * THE HINT IS THE TOOL'S OWN WINDOW (inpaint.ensure), with the plate's
     * words in front: it names the 95 MB and fetches on „Laden" — the
     * condition the tool was built under (10.11.2026: „muss der Nutzer
     * natürlich informiert werden … wie groß das ungefähr ist, und dem
     * zustimmen") holds for this door as for the others. Fetching without
     * a word was the alternative and was not taken for that reason.
     *
     * WHEN A FILL IS WANTED, not when the editor opens: the question then
     * stands beside its reason, the white corner on the page, and a plate
     * of whole pictures asks nothing.
     *
     * ONCE PER DEVICE („beim ersten Mal"). A no is kept (plateEdgeDeclined)
     * and the window does not return with every plate; the toast after it
     * says where the tool is fetched later. Only in the editor — the phone's
     * reading view, a friend's plate and the print stay silent (edgefill.js
     * is told so by passing no callback).
     */
    let edgeAsking = false;
    function edgeAsk() {
        if (edgeAsking || !editable || !win.open || settings.get('plateEdgeDeclined', false)) return;
        edgeAsking = true;
        inpaint.ensure(t('Wo ein Ausschnitt über den Rand des Fotos reicht, bleibt in der Tafel eine leere Ecke. Eine künstliche Intelligenz füllt diese Ecken. Dafür lädt dieses Gerät einmalig rund %s herunter und hebt sie auf. Am besten im WLAN.',
            inpaint.megabytes(inpaint.TOTAL_BYTES))).then((here) => {
            if (here) {
                render();        // edgefill.js has forgotten its „no fill" (inpaint.onArrive): the page asks again
                imagesSoon();    // and the kept pages, drawn without the tool, are old now (pageCurrent)
                return;
            }
            settings.set('plateEdgeDeclined', true);
            toast(t('Die Ecken bleiben leer. Das KI-Werkzeug kannst du später unter Verwaltung → Offline → Offline-Daten laden.'), 'warning');
        }).catch(() => {}).finally(() => { edgeAsking = false; });
    }

    /** A cell placed again once its picture is there — once per frame,
     *  however many pictures arrive within it. */
    const relayoutPending = new Set();
    function relayoutSoon(el, ctx) {
        if (relayoutPending.has(el)) return;
        relayoutPending.add(el);
        requestAnimationFrame(() => {
            relayoutPending.delete(el);
            if (el.isConnected) layoutCell(el, ctx);
        });
    }

    function layoutAll(root, ctx) {
        root.querySelectorAll('.plate-cell').forEach(el => layoutCell(el, ctx));
    }

    /** Place the picture, the items and the bar of one cell. */
    function layoutCell(el, ctx) {
        const cell = el.cell;
        const W = el.clientWidth, H = el.clientHeight;
        const box = el.clip;
        // An inset's own cell gets its corners from its box (below); the clip and the marks take the cell's (plates.css).
        if (el.edges) el.style.borderRadius = cornersCss(cellCorners(ctx.layout, el.edges, W, H, ctx.mm));
        box.querySelector(':scope > .plate-bar')?.remove();
        box.querySelectorAll(':scope > .plate-med, :scope > .plate-soft').forEach(n => n.remove());
        const g = el.picture ? cutout(cell, W, H, aspectOf(el.picture.pic, el.picture.e)) : null;
        if (g) {
            Object.assign(el.querySelector('.plate-picture').style, {
                width: g.pw + 'px', height: g.ph + 'px', left: g.left + 'px', top: g.top + 'px',
            });
        }
        const e = el.picture?.e;
        // Display pixels of the cell to pixels of the loaded file.
        const toFile = (x, y) => (g && e?.ready ? [(x - g.left) / g.pw * e.w, (y - g.top) / g.ph * e.h] : [0, 0]);

        /* THE WRITING ON THE PICTURE (08.10.2026): the layers this cell ticks,
           in the cell's pixels — the plate's size for the letters, the
           picture's places for where they stand (plateannot.js). */
        box.querySelector(':scope > .plate-notes')?.remove();
        if (g && (cell.notes?.length || cell.measures?.length)) {
            const px = notePtOf(cell, ctx.layout, ctx.style) * PT_MM * ctx.mm;
            const shapes = noteShapes(el.picture.pic, cell.notes, g, umPerShownPx(el.picture.pic, g.pw, e), px, cell.measures);
            if (shapes.length > 0) {
                const style = { line_color: '#000000', seam_color: '#ffffff', ...(ctx.style ?? {}) };
                // Only one's own picture's writing moves, and only on the page one edits (noteDrag).
                const movable = ctx.editable && !ctx.thumbs && !el.picture.pic.by;
                el.querySelector('.plate-picture').insertAdjacentHTML('afterend',
                    noteSvg(shapes, style, Math.max(1, .15 * ctx.mm), W, H, movable));
                el.noteShapes = shapes;
                el.noteCtx = ctx;
                if (movable) noteGrips(el, shapes, W, H);
            }
        }

        for (const node of box.querySelectorAll(':scope > .plate-item')) {
            const item = node.item;
            node.style.fontSize = item.pt * PT_MM * ctx.mm + 'px';
            node.style.lineHeight = LINE_ITEM;
            node.style.left = item.x * W + 'px';
            node.style.top = item.y * H + 'px';
            node.style.width = node.style.height = '';
            node.style.boxSizing = 'border-box';
            /* A PULLED WIDTH (itemResize, 28.11.2026: „den Werteblock an
               sich zum Beispiel auf die Breite einer Kachel ziehen"): the
               box takes it, never narrower than its words, and the words
               stand in it as one block — left, in the middle or right — by
               the side padding, so a values text's columns stay one under
               the other. The print does the same (plateprint.js, drawItem). */
            const pulled = item.w > 0 ? item.w * W : null;
            // A keying way's long remark wraps where the cell ends, less the margin the bar keeps — or at its pulled width.
            if (item.kind === 'keying') node.style.maxWidth = (pulled ?? Math.max(40, (1 - item.x) * W - EDGE_MM * ctx.mm)) + 'px';
            const rim = textFrame(ctx.layout, ctx.mm);
            const [padX, padY] = itemPad(item, ctx.mm, rim);
            groundStyle(node, item);
            node.style.padding = padY + 'px ' + padX + 'px';
            node.own = node.offsetWidth;
            if (pulled !== null && pulled > node.own) {
                const shift = (pulled - node.own) * (item.align === 'center' ? .5 : item.align === 'right' ? 1 : 0);
                node.style.width = pulled + 'px';
                node.style.paddingLeft = padX + shift + 'px';
                node.style.paddingRight = padX + (pulled - node.own - shift) + 'px';
            }
            /* AND THE HEIGHT (28.11.2026: „Änderung in der Höhe wäre
               natürlich auch cool"), taken the same way: never lower than
               the words at their width, the words at the top, in the middle
               or at the bottom of it (item.valign). */
            node.ownH = node.offsetHeight;
            const pulledH = item.h > 0 ? item.h * H : null;
            if (pulledH !== null && pulledH > node.ownH) {
                const drop = (pulledH - node.ownH) * (item.valign === 'middle' ? .5 : item.valign === 'bottom' ? 1 : 0);
                node.style.height = pulledH + 'px';
                node.style.paddingTop = padY + drop + 'px';
                node.style.paddingBottom = padY + (pulledH - node.ownH - drop) + 'px';
            }
            if (!paperOf(item)) {
                const x = item.x * W, y = item.y * H;
                node.style.color = g ? inkAt(e, ...toFile(x, y), ...toFile(x + node.offsetWidth, y + node.offsetHeight)) : '#000';
                /* The soft ground under it, as under a label (softGround):
                   around the box's inside, as far past the words as under a
                   label, and before the node, so it blurs the picture and
                   not the words. */
                if (item.ground === 'soft') {
                    box.insertBefore(softGround({ x: x + padX, y: y + padY, w: node.offsetWidth - 2 * padX, h: node.offsetHeight - 2 * padY },
                        ctx.mm, softStrength(item.softBlur), 'item'), node);
                }
            }
        }
        /* WHAT LIES EDGE TO EDGE shares one frame (plateparts.js,
           joinBoxes) — asked once every box has its size. */
        const rimOf = insetFrame(ctx.layout, ctx.mm), textRim = textFrame(ctx.layout, ctx.mm);
        const insets = [...box.querySelectorAll(':scope > .plate-inset')];
        const boxed = [...insets, ...box.querySelectorAll(':scope > .plate-item')].filter(n => isBoxed(n.item));
        const joined = new Map(joinBoxes(boxed.map((n) => {
            if (n.item.kind === 'inset') return insetBoxOn(n.item, W, H, rimOf);
            const l = n.item.x * W, t = n.item.y * H, { w, h } = sizeOf(n);
            return { l, t, r: l + w, b: t + h, rim: n.item.frame ? textRim.w : 0, words: true };
        }), ctx.mm).map((j, i) => [boxed[i], j]));
        /* A TEXT'S FRAME (01.01.2027: „einen eigenen Rahmen" for the values,
           the find's details and a keying way), inside the box on every
           side but the cell's edge (plateparts.js, frameSides). The
           paper under it is drawn with it: apart, the browser sets the
           two on pixels of their own, and white stood beside the line. */
        for (const node of box.querySelectorAll(':scope > .plate-item')) {
            const j = joined.get(node);
            const radii = j ? boxCorners(ctx.layout, j, W, H, ctx.mm) : [0, 0, 0, 0];
            node.style.borderRadius = cornersCss(radii);
            // None on a page that is not shown yet: nothing on it has a size to draw around.
            if (!j || !node.item.frame || !(j.r > j.l)) { rimDraw(node, []); continue; }
            const x = j.l - node.item.x * W, y = j.t - node.item.y * H, w = j.r - j.l, h = j.b - j.t, paper = paperOf(node.item);
            const s = frameSides(j.l, j.t, w, h, W, H, textRim.w, ctx.mm, j.share);
            rimDraw(node, [...(paper ? [[paperPath(x, y, w, h, radii, s), paper.fill, groundOpacityOf(node.item) / 100]] : []),
                [rimPath(x, y, w, h, radii, s, textRim.w, j.share), textRim.color, 1]]);
            node.style.background = 'transparent';
        }
        // The insets: their boxes, their frame in the colour and width of
        // the page's lines, and their own cells inside it.
        for (const node of insets) {
            const it = node.item;
            node.share = joined.get(node).share;
            Object.assign(node.style, { left: it.x * W + 'px', top: it.y * H + 'px', width: it.w * W + 'px', height: it.h * H + 'px' });
            const inner = node.querySelector(':scope > .plate-cell');
            /* The frame stands around the content, so it lies in the box
               (plateparts.js, insetContent); on the cell's edge the content
               reaches the edge and the cell cuts the line off. Inwards it
               runs half a pixel under the content: the browser sets a cell
               on whole pixels and a path where it says. */
            const c = insetContent(it, W, H, rimOf, ctx.mm, joined.get(node));
            const radii = boxCorners(ctx.layout, joined.get(node), W, H, ctx.mm), within = cornersInside(radii, c.frame);
            const left = c.x - it.x * W, top = c.y - it.y * H, f = c.frame;
            if (inner) Object.assign(inner.style, {
                inset: 'auto', left: left + 'px', top: top + 'px', width: c.w + 'px', height: c.h + 'px', borderRadius: cornersCss(within),
            });
            rimDraw(node, f > 0 ? [[roundPath(left - f, top - f, c.w + 2 * f, c.h + 2 * f, radii)
                + roundPath(left + .5, top + .5, c.w - 1, c.h - 1, within), rimOf.color, 1]] : []);
            /* A distribution on a soft ground (plateparts.js, plotSoft): the
               picture blurred under its box, its ink read off the picture —
               handed to its cell, which draws it (layoutBlock). */
            if (inner) {
                inner.beneath = null;
                if (it.cell?.block?.kind === 'plot' && it.cell.block.ground === 'soft') {
                    const { x, y, w, h } = c;
                    inner.beneath = g ? inkAt(e, ...toFile(x, y), ...toFile(x + w, y + h)) : '#000';
                    box.insertBefore(softGround({ x, y, w, h }, ctx.mm, softStrength(it.cell.block.softBlur), 'inset'), node);
                }
                layoutCell(inner, ctx);
            }
        }
        // The chosen thing's controls follow it while it is moved or sized (removeMark).
        el.querySelectorAll(':scope > .plate-controls').forEach(controlsFit);
        const block = box.querySelector(':scope > .plate-block');
        if (block) layoutBlock(el, block, cell, W, H, ctx);
        const tile = box.querySelector(':scope > .plate-details-tile');
        if (tile) {
            const paper = paperUnder(cell.info);
            tile.style.background = paper.fill;
            tile.style.color = paper.ink;
            const words = tile.firstElementChild;
            const at = tileTextAt(cell.info, W, H, ctx.mm);
            Object.assign(words.style, {
                fontSize: cell.info.pt * PT_MM * ctx.mm + 'px', lineHeight: LINE_TILE,
                left: at.left + 'px', top: at.top + 'px',
            });
            words.style.width = tileWidth(at, unbroken(words)) + 'px';
            // Only now are the words as high as they will be: they wrap at that width.
            if (cell.info.mid) words.style.top = tileMiddle(cell.info, H, sizeOf(words).h, ctx.mm) + 'px';
        }

        // THE BAR — plateparts.js measures it, the printed page draws the same.
        const b = g ? barGeometry(cell, W, H, ctx.mm, umPerShownPx(el.picture.pic, g.pw, e)) : null;
        // THE MEDIUM, in the bar's letters and ink (plateparts.js, mediaGeometry).
        const m = g ? mediaGeometry(cell, W, H, ctx.mm, mediaLabel(el.picture.pic.media, cell.medFull), b) : null;
        // THE LABEL, the same letters, stacked beyond bar and medium in a shared corner.
        const lab = g ? labelGeometry(cell, W, H, ctx.mm, pictureLabel(el.picture.pic, cell), b, m) : null;
        // THE PHOTOGRAPHER of a photo that is not the plate maker's own, beyond all three (plateparts.js, creditOf).
        const cred = g ? creditGeometry(cell, W, H, ctx.mm, pictureCredit(el.picture.pic), b, m, lab) : null;
        /* Each one's ink, its own choice or the picture's (plateparts.js,
           inkFor), and every soft ground BEFORE any word — a ground laid
           later would blur the words already standing (softOnCanvas). */
        const inkOf = (key, x, y, w, h) => inkFor(cell.ink?.[key], inkAt(e, ...toFile(x, y), ...toFile(x + w, y + h)));
        const words = [
            m && { ...m, key: 'med', ink: inkOf('med', m.x, m.y, m.w, m.h) },
            lab && { ...lab, key: 'label', ink: inkOf('label', lab.x, lab.y, lab.w, lab.h) },
            cred && { ...cred, key: 'credit', ink: inkOf('credit', cred.x, cred.y, cred.w, cred.h) },
        ];
        const barInk = b ? inkOf('bar', b.x, b.y, b.len, b.boxH) : null;
        el.writing = [writtenBar(b), ...words.map(writtenWords)].filter(Boolean);
        for (const r of [b && { key: 'bar', x: b.x, y: b.y, w: b.len, h: b.boxH }, ...words]) {
            if (r && softWanted(cell, r.key)) box.append(softGround(r, ctx.mm, softStrength(cell.softBlur?.[r.key])));
        }
        for (const w of words) {
            if (!w) continue;
            const node = document.createElement('div');
            node.className = 'plate-med';
            node.textContent = w.label;
            Object.assign(node.style, { left: w.x + 'px', top: w.y + 'px', fontSize: w.font + 'px', color: w.ink });
            box.append(node);
        }
        if (!b) return;
        const ink = barInk;
        const bar = document.createElement('div');
        bar.className = 'plate-bar';
        Object.assign(bar.style, { left: b.x + 'px', top: b.y + 'px', width: b.len + 'px', fontSize: b.font + 'px', color: ink });
        const label = document.createElement('span');
        label.textContent = b.label;
        const line = document.createElement('span');
        line.className = 'plate-bar-line';
        Object.assign(line.style, { height: b.thick + 'px', marginTop: b.gap + 'px', background: ink });
        bar.append(label, line);
        box.append(bar);
    }

    /* A SOFT GROUND on a picture in the editor — the browser's own blur of
       what lies beneath, faded out by a mask (plates.css, .plate-soft). No
       colour of its own: the picture, only unsharp. The same numbers as
       the print's softOnCanvas, so what one sets here is what the page gets. */
    function softGround(r, mm, strength = 1, of = null) {
        const at = softRect(r.x, r.y, r.w, r.h, mm);
        const node = document.createElement('div');
        node.className = 'plate-soft';
        // One under a thing lying on the cell ('item' a text, 'inset' an inset) stacks with it (plates.css).
        node.classList.toggle('is-of-item', of !== null);
        node.classList.toggle('is-of-inset', of === 'inset');
        const blur = `blur(${SOFT_BLUR * strength * mm}px)`;
        Object.assign(node.style, {
            left: at.x + 'px', top: at.y + 'px', width: at.w + 'px', height: at.h + 'px',
            backdropFilter: blur, webkitBackdropFilter: blur,
        });
        node.style.setProperty('--soft-feather', Math.min(SOFT_FEATHER * mm, at.w / 2) + 'px');
        node.style.setProperty('--soft-feather-y', Math.min(SOFT_FEATHER_Y * mm, at.h / 2) + 'px');
        return node;
    }

    const cornersCss = (radii) => (radii.some(r => r > 0) ? radii.map(r => r + 'px').join(' ') : '');
    /** What is drawn under a thing lying on a cell — its frame, a framed text's paper: [[path, colour, opacity], …] in the pixels of its node. */
    function rimDraw(node, paths) {
        node.querySelector(':scope > .plate-rim')?.remove();
        if (paths.length === 0) return;
        node.insertAdjacentHTML('afterbegin', `<svg class="plate-rim" aria-hidden="true">${paths.map(([d, fill, a]) =>
            `<path d="${d}" fill="${fill}" fill-opacity="${a}" fill-rule="evenodd"/>`).join('')}</svg>`);
    }
    /** The ground may let the picture through (opacityControl); the words keep their ink. */
    const groundOpacityOf = (item) => Math.min(100, Math.max(10, item.groundOpacity ?? 100));

    function groundStyle(node, item) {
        const a = groundOpacityOf(item), paper = paperOf(item);
        node.style.background = paper ? paper.fill + Math.round(a * 2.55).toString(16).padStart(2, '0') : 'transparent';
        /* A soft ground keeps the box of a white or black one (28.11.2026:
           „unscharf ändert den Rand außenrum" — the words jumped when the
           ground changed; plateparts.js, itemPad); its ink is the picture's
           (layoutCell). */
        if (paper) node.style.color = paper.ink;
    }

    /* --- The measures' blocks ----------------------------------------------
       „Verteilung" and „in Reihe" fill a cell; „Werte" is a text that lies on
       one. All three are reckoned from the find's measures each time they are
       drawn (plateparts.js, measurestats.js) — what the photo window shows. */
    function blockEl(cell, ctx) {
        const node = cell.block.kind === 'plot'
            ? document.createElementNS('http://www.w3.org/2000/svg', 'svg')
            : document.createElement('canvas');
        node.classList.add('plate-block');
        // Inside an inset a click chooses the inset (insetEl), not its block.
        if (ctx.editable && !ctx.inset) node.addEventListener('click', (e) => { e.stopPropagation(); select(cell, null); });
        return node;
    }

    function layoutBlock(el, node, cell, W, H, ctx) {
        const rows = rowsFor(ctx.byKey, cell.block, ctx.style);
        const empty = (words) => (ctx.editable ? words : '');
        if (cell.block.kind === 'plot') {
            // What its inset read off the picture beneath, where it lies on a soft ground (layoutCell).
            const beneath = el.beneath ?? null;
            const drawn = blockPlotInner(cell.block, rows, W, H, ctx.mm, beneath);
            node.setAttribute('viewBox', `0 0 ${W} ${H}`);
            node.setAttribute('width', String(W));
            node.setAttribute('height', String(H));
            // Both axes in one scale: its frame is green while it is chosen (plates.css, evenMark).
            el.classList.toggle('is-even', !!ctx.editable && plotIsEven(cell.block, rows, W, H, ctx.mm));
            node.innerHTML = plotGroundRect(cell.block, W, H, beneath) + (drawn !== ''
                ? drawn
                : `<text x="${W / 2}" y="${H / 2}" text-anchor="middle" font-size="${3 * ctx.mm}" fill="#6f7674"
                     font-family="Arial, Helvetica, sans-serif">${esc(empty(t('Zu wenige Messungen für eine Verteilung')))}</text>`);
            return;
        }
        const dpr = window.devicePixelRatio || 1;
        node.width = Math.max(1, Math.round(W * dpr));
        node.height = Math.max(1, Math.round(H * dpr));
        node.style.width = W + 'px';
        node.style.height = H + 'px';
        const g = node.getContext('2d');
        g.setTransform(dpr, 0, 0, dpr, 0, 0);
        const look = rowLook(cell.block, ctx.style);
        g.fillStyle = look.ground;
        g.fillRect(0, 0, W, H);
        // Cutouts without a common scale stand alike and carry no bar.
        const unscaled = rows[0]?.unscaled === true;
        const barOwn = !unscaled && !cell.barOver;
        const strips = rowStripsOf(cell, rows, ctx.mm, barOwn);
        const geo = rowGeometry(rows, W, H, look, ctx.mm, barOwn ? cell.bar : 'off', strips);
        if (!geo) {
            g.fillStyle = '#6f7674';
            g.font = `${3 * ctx.mm}px Arial, Helvetica, sans-serif`;
            g.textAlign = 'center';
            // A row of cutouts names the one it looks for: deleted, or called otherwise by now — the side panel offers the others.
            const sought = typeof cell.block.crop === 'string' ? cropBlock(cell.block).crop : null;
            g.fillText(empty(sought === null ? t('Noch nichts gemessen') : t('Keine Ausschnitte „%s“', vocab(sought) || t('ohne Namen'))), W / 2, H / 2);
            return;
        }
        /* ONE CALL PER PICTURE, NOT PER SPORE: thirteen spores of one photo
           once registered thirteen redraws for its arrival, each redraw
           registered thirteen more for the photos still on their way, and
           a row of 25 drew 16 465 times while its pictures came in —
           the maintainer could not scroll the strip meanwhile (06.10.2026). */
        const asked = new Set();
        /* THE EDGE FILLED where a tile reaches past its picture
           (edgefill.js): a patch still being computed draws again when it
           is done, as a picture arriving does — once per row. */
        let refill = false;
        const edge = (img, cx, cy, reach) => edgePatch(img, cx, cy, reach, () => {
            if (refill) return;
            refill = true;
            relayoutSoon(el, ctx);
        }, ctx.editable ? edgeAsk : null);
        /* NOT IN A TILE AS WIDE AS A THUMB, and not in a face that stands in
           for the page being rendered (miniPage): the tool fills one square
           after the other, and theirs stood in the line before the page's
           own (26.12.2026). */
        const fills = !ctx.thumbs && ctx.standIn !== true;
        drawSporeRow(g, rows, cell.block.sort, geo, (r) => {
            const src = ctx.thumbs ? r.obj.thumb : r.obj.src;
            const e = loadFor(r.obj, src, asked.has(src) ? undefined : () => relayoutSoon(el, ctx));
            asked.add(src);
            if (e.ready && fills) edgeOf(e.img, r.obj.key);
            return e.ready ? e.img : null;
        }, fills ? edge : null);
        const b = unscaled ? null : cell.barOver ? rowBarOver(cell, geo, rows.length, ctx.mm)
            : barGeometry(cell, W, H, ctx.mm, 1 / geo.pxPerUm);
        el.writing = rowWords(g, cell, rows, W, H, ctx.mm, b, look, strips);
    }

    /** A row's bar, medium and label on its canvas, their ink read off what
     *  lies beneath — a frame's picture or the row's ground (inkOnCanvas) —
     *  unless the cell sets it, and a soft ground under each where it asks
     *  for one (plateparts.js, writeOnCanvas). The print draws the same. */
    /** A row's bar and words, drawn; returns where they stand (el.writing). */
    function rowWords(g, cell, rows, W, H, mm, b, look, strips) {
        const words = rowTexts(cell, W, H, mm, rows, b, strips);
        writeOnCanvas(g, cell, mm, rowWriting(g, cell, b, words, look));
        return [writtenBar(b), ...[words.m, words.lab, words.cred].map(writtenWords)].filter(Boolean);
    }
    /* What bar, medium, label and photographer show of themselves, as boxes
       in the cell's pixels — things lying on the cell line up with them too
       (othersIn): the capitals' top, the foot, the bar's line. */
    const writtenBar = (b) => b && { l: b.x, t: b.y + LABEL_AIR.t * b.font, r: b.x + b.len, b: b.y + b.boxH };
    const writtenWords = (w) => w && { l: w.x, t: w.y + LABEL_AIR.t * w.font, r: w.x + w.w, b: w.y + w.h - LABEL_AIR.b * w.font };

    /* --- Insets: a smaller window lying on a filled cell ---------------------
       07.10.2026: „wenn ich ein Bild in die Mitte einer Kachel
       ziehe, dass es ein Inline-Bild wird … die Ascusspitzen in ein
       größeres Bild noch nebenbei einfügen, das einen Ascus zeigt". A
       picture or a block dropped in the middle of a filled cell lies on it
       — a cell of its own, drawn as every cell is, in a box of shares of
       its cell; it moves like a text, eight grips size it (insetResize),
       and its frame is the page's lines. */
    function insetEl(item, cell, ctx) {
        const wrap = document.createElement('div');
        wrap.className = 'plate-inset';
        wrap.item = item;
        wrap.append(cellEl(item.cell, { ...ctx, inset: true }));
        if (ctx.editable) {
            movable(wrap, item, cell);
            /* A DOUBLE CLICK OPENS THE INSET'S OWN CUTOUT
               (20.11.2026: „bei den eingesetzten Bildern … wenn man doppelt
               draufklickt, dort auch reinzoomen und das Bild verschieben").
               The picture's own double click (cellEl) never heard it:
               movable captures the press to the inset, the clicks follow the
               capture, and the double click landed on this wrap and bubbled
               on to the picture BENEATH — whose cutout opened instead. So the
               wrap answers it itself. An inset holding a block keeps it from
               the picture beneath as well. Once open, the second double click
               goes to the cutout's own handler (panAndZoom) and closes it. */
            wrap.addEventListener('dblclick', (e) => {
                if (e.target.closest('.plate-inset-grip')) return;
                e.stopPropagation();
                if (!item.cell.pic || !ctx.byKey.get(item.cell.pic)) return;
                framing = framing === item.cell ? null : item.cell;
                render();
            });
            // Corners and the middles of the sides, named by where they pull: n e s w.
            for (const at of ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w']) {
                const grip = document.createElement('span');
                grip.className = 'plate-inset-grip is-' + at;
                grip.title = t('Größe ändern – mit Umschalt bleibt das Seitenverhältnis');
                grip.addEventListener('pointerdown', (e) => insetResize(e, wrap, item, at));
                wrap.append(grip);
            }
        }
        return wrap;
    }
    /**
     * EIGHT GRIPS (08.11.2026: „mehr Anfasspunkte … die Ecken und
     * die Mitten der Seiten, sodass man in eine Seite erweitern kann, oder
     * ein Eck großziehen kann"): until then only the lower right corner
     * sized an inset. A grip moves the sides it names and the opposite ones
     * stay where they are — the left middle widens to the left, the upper
     * left corner grows up and to the left.
     *
     * EVERY BOX IS FREE (20.11.2026, once an inset's cutout
     * could be zoomed and moved: „das ursprüngliche Bildformat auflösen …
     * das muss nicht mehr im Verhältnis sein. Ich kann frei einen Rahmen
     * ziehen … und darin dann frei das Detail zeigen"). Until then a
     * PICTURE kept its proportions, because a stretched box could only
     * crop it and nothing could choose which part; now the cutout chooses
     * (double click, wheel, drag — cutout() always covers the box). A side
     * grip changes one measure, a corner both. WITH SHIFT the box keeps the
     * proportions it had when the pull began — a side grip then changes
     * both measures, the other axis growing evenly about its middle, and a
     * corner follows the sideways pull. No box leaves its cell and none
     * shrinks below a few per cent.
     */
    function insetResize(e, wrap, item, at = 'se') {
        e.preventDefault();
        e.stopPropagation();
        const grip = e.currentTarget;
        grip.setPointerCapture(e.pointerId);
        const host = wrap.closest('.plate-cell');
        const W = host.clientWidth, H = host.clientHeight;
        const ratio = (item.h * H) / (item.w * W);
        const sx = at.includes('e') ? 1 : at.includes('w') ? -1 : 0;
        const sy = at.includes('s') ? 1 : at.includes('n') ? -1 : 0;
        const start = { x: e.clientX, y: e.clientY, bx: item.x, by: item.y, w: item.w, h: item.h };
        // How far a side may go with its opposite side (or, without a pull on that axis, its middle) held.
        const room = (s, pos, size) => (s < 0 ? pos + size : s > 0 ? 1 - pos : 2 * Math.min(pos + size / 2, 1 - pos - size / 2));
        const maxW = room(sx, start.bx, start.w), maxH = room(sy, start.by, start.h);
        // In a cell that grew around it (stayPut) it may be less than that already, and must not leap.
        const leastW = Math.min(.08, start.w), leastH = Math.min(.05, start.h);
        const place = (s, pos, size, now) => (s < 0 ? pos + size - now : s > 0 ? pos : pos + (size - now) / 2);
        // Within its room and its least size; with Shift in the proportions it began with, the sideways pull deciding.
        const fit = (w, h, keep) => {
            if (keep) {
                if (sx === 0) w = h * H / ratio / W;
                w = clamp(w, leastW, Math.min(maxW, maxH * H / ratio / W));
                return [w, w * W * ratio / H];
            }
            return [sx === 0 ? start.w : clamp(w, leastW, maxW), sy === 0 ? start.h : clamp(h, leastH, maxH)];
        };
        const snap = snapResize(wrap, host, W, H);
        const even = plotEvenSnap(item.cell);
        const move = (ev) => {
            const keep = ev.shiftKey;
            const hand = fit(start.w + sx * (ev.clientX - start.x) / W, start.h + sy * (ev.clientY - start.y) / H, keep);
            let [w, h] = hand;
            /* THE PULLED SIDES CATCH (snapResize): the size follows the
               side that caught; with Shift the other axis follows the
               proportions again. */
            const x = place(sx, start.bx, start.w, w) * W, y = place(sy, start.by, start.h, h) * H;
            const at = snap({ l: x, t: y, r: x + w * W, b: y + h * H }, sx, sy);
            const w2 = (at.r - at.l) / W, h2 = (at.b - at.t) / H;
            [w, h] = keep
                ? (sx !== 0 ? fit(w2, w2 * W * ratio / H, true) : fit(h2 * H / ratio / W, h2, true))
                : fit(w2, h2, false);
            /* A distribution catches where its axes share one scale
               (plotEvenSnap): a side pulled sideways on its width, one
               pulled up or down — or a corner — on its height. MEASURED
               FROM THE HAND, and it goes before the lines: asked of the
               size a line had caught, a line beside the even size took it
               away altogether (01.01.2027). */
            if (even && !keep) {
                // The distribution's own size is the box less its frame.
                const c = insetContent({ ...item, x: place(sx, start.bx, start.w, w), y: place(sy, start.by, start.h, h), w, h }, W, H, insetFrame(layout, pageMm), pageMm, { share: wrap.share });
                const rimW = w * W - c.w, rimH = h * H - c.h;
                if (sy === 0) {
                    const want = even({ height: c.h });
                    if (want != null && Math.abs(want + rimW - hand[0] * W) < SNAP_PX) [w, h] = fit((want + rimW) / W, h, false);
                } else {
                    const want = even({ width: c.w });
                    if (want != null && Math.abs(want + rimH - hand[1] * H) < SNAP_PX) [w, h] = fit(w, (want + rimH) / H, false);
                }
            }
            item.w = w;
            item.h = h;
            item.x = clamp(place(sx, start.bx, start.w, w), 0, 1 - w);
            item.y = clamp(place(sy, start.by, start.h, h), 0, 1 - h);
            layoutCell(host, ctxNow());
            guidesDraw(wrap, at.guides(item));
            if (even) evenMark(wrap, !!wrap.querySelector(':scope > .plate-cell.is-even'));
        };
        const up = () => {
            grip.removeEventListener('pointermove', move);
            grip.removeEventListener('pointerup', up);
            if (even) evenMark(wrap, false);
            guidesDraw(wrap, []);
            saveSync();
        };
        grip.addEventListener('pointermove', move);
        grip.addEventListener('pointerup', up);
    }
    /** What a picture or a block dropped as an inset holds, and where it
     *  lands: centred on the drop, a good third of the cell wide, a picture
     *  in its own proportions — the picture, its frame around it. */
    function insetFrom(data, el, x, y) {
        let inner = null, aspect = 4 / 3;
        if (data.startsWith('pic:') && pics.has(data.slice(4))) {
            const pic = pics.get(data.slice(4));
            inner = { t: 'cell', pic: data.slice(4), z: 1, cx: .5, cy: .5, bar: 'br', info: null, block: null, items: [], ...cellHand() };
            aspect = aspectOf(pic, load(pic.src));
        } else if (/^(plot|row|crop|count):/.test(data)) {
            const block = presetCopy(data);
            inner = { t: 'cell', pic: null, z: 1, cx: .5, cy: .5, bar: 'br', info: null, block, items: [],
                ...(block.kind === 'row' ? rowHand(block) : {}) };
            aspect = data.startsWith('plot:') ? 220 / 150 : 4 / 3;
        }
        if (inner === null) return null;
        const W = el.clientWidth || 1, H = el.clientHeight || 1;
        const hand = handOf('inset'), rim = hand.frame === false ? 0 : 2 * insetFrame(layout, pageMm).w;
        let w = .36, h = ((w * W - rim) / aspect + rim) / H;
        if (h > .8) { h = .8; w = ((h * H - rim) * aspect + rim) / W; }
        return { kind: 'inset', x: clamp(x - w / 2, 0, 1 - w), y: clamp(y - h / 2, 0, 1 - h), w, h, cell: inner, ...hand };
    }

    /** A keying way on the page (plateparts.js, keyingRows): a row per
     *  line, the name in bold; the words wrap at the cell's edge (the width
     *  is set in layoutCell). A way that is gone says so where one edits. */
    function keyingEl(item, cell, ctx) {
        const node = document.createElement('div');
        node.className = 'plate-keying plate-item';
        node.item = item;
        const rows = keyingRows(item, ctx.details?.keyings);
        if (rows === null) {
            if (ctx.editable) {
                node.textContent = t('Dieser Schlüsselweg ist nicht mehr bestätigt.');
                node.classList.add('is-empty');
            }
        } else {
            node.replaceChildren(...rows.map((row) => {
                const line = document.createElement('div');
                for (const run of row) {
                    const span = document.createElement(run.bold ? 'b' : 'span');
                    span.textContent = run.s;
                    line.append(span);
                }
                if (row.gap) line.style.marginTop = `${row.gap * LINE_ITEM}em`;
                return line;
            }));
        }
        if (ctx.editable) {
            movable(node, item, cell);
            itemGrips(node, item);
        }
        return node;
    }

    function valuesEl(item, cell, ctx) {
        const node = document.createElement('div');
        node.className = 'plate-values plate-item';
        node.item = item;
        const rows = rowsFor(ctx.byKey, item, ctx.style);
        const lines = valuesRows(item, rows, ctx.byKey);
        /* One block per row, so the air before a part (row.gap, in lines)
           can stand. Where rows carry a name (valuesRows, lead), a grid of
           two: the names in the first column, every row in the second —
           an empty name beside the rows that have none. */
        const leads = lines.some(row => row.lead);
        node.classList.toggle('plate-has-lead', leads);
        node.replaceChildren(...lines.flatMap((row) => {
            const line = document.createElement('div');
            line.textContent = row.map(r => r.s).join('');
            const out = [line];
            if (leads) {
                const lead = document.createElement('div');
                lead.className = 'plate-values-lead';
                lead.textContent = row.lead ?? '';
                out.unshift(lead);
            }
            if (row.gap) out.forEach(n => { n.style.marginTop = `${row.gap * LINE_ITEM}em`; });
            return out;
        }));
        if (lines.length === 0 && ctx.editable) {
            const some = valueLines(rows).length > 0 || partsOf(ctx.byKey, item.layer, item.mark).length > 0 || countsOf(ctx.byKey, item.layer, item.mark).length > 0;
            node.textContent = some ? t('Nichts angehakt') : t('Noch nichts gemessen');
            node.classList.add('is-empty');
        }
        if (ctx.editable) {
            movable(node, item, cell);
            itemGrips(node, item);
        }
        return node;
    }

    /* --- Texts and details ------------------------------------------------ */
    function detailsEl(d, item, cell, ctx) {
        const node = document.createElement('div');
        node.className = 'plate-details ' + (item ? 'plate-item' : 'plate-details-text');
        node.item = item;
        node.innerHTML = detailsHtml(d, ctx.details);
        if (!node.innerHTML && ctx.editable) node.innerHTML = `<span class="plate-details-none">${esc(t('Nichts angehakt'))}</span>`;
        if (item) {
            if (ctx.editable) {
                movable(node, item, cell);
                itemGrips(node, item);
            }
            return node;
        }
        // A TILE: its ground fills the cell, its words move on it like a box.
        const tile = document.createElement('div');
        tile.className = 'plate-details-tile';
        tile.append(node);
        if (ctx.editable) {
            movable(node, d, cell, null);
            tile.addEventListener('click', (e) => { e.stopPropagation(); select(cell, null); });
        }
        return tile;
    }

    /* EIGHT GRIPS ON WORDS LYING ON A PICTURE (28.11.2026: „ich kann
       nicht den Textblock, den Werteblock an sich zum Beispiel auf die
       Breite einer Kachel ziehen" — first the two side middles, then „Änderung
       in der Höhe wäre natürlich auch cool"): an inset's grips in dress and
       place, the corners and the middles of the sides (they move into the
       controls' layer while it is chosen, removeMark). A double click on
       one gives width and height back to the words. */
    function itemGrips(node, item) {
        for (const at of ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w']) {
            const grip = document.createElement('span');
            grip.className = 'plate-inset-grip is-' + at;
            grip.title = t('Größe ziehen – Doppelklick passt sie wieder an den Text an');
            grip.addEventListener('pointerdown', (e) => itemResize(e, node, item, at));
            grip.addEventListener('dblclick', (e) => {
                e.stopPropagation();
                delete item.w;
                delete item.h;
                render();
            });
            node.append(grip);
        }
    }
    /** Pull the sides a grip names; the opposite ones stay. Never smaller
     *  than the words, never past the cell. A pulled side catches where an
     *  inset's does (snapResize) — until 01.01.2027 only at the cell's edges
     *  and margin, so a text could not be pulled to a photo's width. */
    function itemResize(e, node, item, at) {
        e.preventDefault();
        e.stopPropagation();
        const grip = e.currentTarget;
        grip.setPointerCapture(e.pointerId);
        const host = node.closest('.plate-cell');
        const W = host.clientWidth, H = host.clientHeight;
        const { w: w0, h: h0 } = sizeOf(node), x0 = item.x * W, y0 = item.y * H;
        const leastW = node.own ?? w0, leastH = node.ownH ?? h0;
        const sx = e.clientX, sy = e.clientY;
        const dirX = at.includes('e') ? 1 : at.includes('w') ? -1 : 0;
        const dirY = at.includes('s') ? 1 : at.includes('n') ? -1 : 0;
        const snap = snapResize(node, host, W, H);
        const move = (ev) => {
            const dx = ev.clientX - sx, dy = ev.clientY - sy;
            const now = snap({
                l: dirX < 0 ? x0 + dx : x0, r: dirX > 0 ? x0 + w0 + dx : x0 + w0,
                t: dirY < 0 ? y0 + dy : y0, b: dirY > 0 ? y0 + h0 + dy : y0 + h0,
            }, dirX, dirY);
            if (dirX > 0) {
                item.w = (clamp(now.r, x0 + leastW, Math.max(W, x0 + leastW)) - x0) / W;
            } else if (dirX < 0) {
                const left = clamp(now.l, 0, x0 + w0 - leastW);
                item.x = left / W;
                item.w = (x0 + w0 - left) / W;
            }
            if (dirY > 0) {
                item.h = (clamp(now.b, y0 + leastH, Math.max(H, y0 + leastH)) - y0) / H;
            } else if (dirY < 0) {
                const top = clamp(now.t, 0, y0 + h0 - leastH);
                item.y = top / H;
                item.h = (y0 + h0 - top) / H;
            }
            layoutCell(host, ctxNow());
            guidesDraw(node, now.guides(item));
        };
        const up = () => {
            grip.removeEventListener('pointermove', move);
            grip.removeEventListener('pointerup', up);
            guidesDraw(node, []);
            saveSync();
            panelSync();
        };
        grip.addEventListener('pointermove', move);
        grip.addEventListener('pointerup', up);
    }

    /** Drag an item over its picture; a click without moving selects it. */
    /** Drag words over their cell; a click without moving selects them.
     *  `pos` carries x/y, `item` is what gets selected (null: the cell's tile). */
    /* FIRST CHOSEN, THEN MOVED (28.11.2026: „ich will quasi die Elemente
       erstmal markieren und dann kann ich sie verschieben"). A press on
       words or an inset that are not chosen takes nothing: it is left to
       the stage, which pans the page (the plain drag below), and a click
       without moving chooses the thing. Before, every press took what it
       landed on, so on a page full of values and insets there was hardly a
       place left from which the page itself could be moved. */
    function movable(node, pos, cell, item = pos) {
        const chosen = () => selected !== null && selected.cell === cell && selected.item === item;
        node.addEventListener('click', (e) => {
            if (chosen()) return;
            e.stopPropagation();
            select(cell, item);
        });
        node.addEventListener('pointerdown', (e) => {
            if (node.isContentEditable || !chosen()) return;
            /* An inset whose cutout is open: the press pans the picture
               (panAndZoom). Its OWN cell — the picture beneath may have its
               cutout open while the inset is moved over it. */
            if (node.classList.contains('plate-inset') && e.target.closest('.plate-cell')?.classList.contains('is-framing')) return;
            e.preventDefault();
            e.stopPropagation();
            node.setPointerCapture(e.pointerId);
            const box = node.closest('.plate-cell');
            const W = box.clientWidth, H = box.clientHeight;
            /* A tile's words start from where they stand — at its padding or in
               its middle, where nobody moved them yet. WRITTEN DOWN ONLY ONCE
               THEY MOVE: a mere click on them used to fix the place, and a
               page that looks the same counted as changed. */
            const tile = item === null, stood = pos.mid;
            const sx = e.clientX, sy = e.clientY;
            const x0 = tile ? parseFloat(node.style.left) / W : pos.x, y0 = tile ? parseFloat(node.style.top) / H : pos.y;
            const snap = tile ? snapTile(node, box, W, H, pos) : snapMove(node, box, W, H);
            let moved = false;
            const move = (ev) => {
                moved = true;
                /* From where the press began, not step by step: a snapped
                   place must not become the start of the next step, or the
                   snap would hold on and never let go. */
                const at = snap(x0 * W + ev.clientX - sx, y0 * H + ev.clientY - sy);
                // An inset stays wholly in its cell; words may reach the edge, a tile's own have their bounds already (snapTile).
                const most = tile ? { x: 1, y: 1 } : farthest(pos, node, W, H);
                pos.x = clamp(at.x / W, 0, most.x);
                pos.y = clamp(at.y / H, 0, most.y);
                if (tile) pos.mid = at.mid;
                layoutCell(box, ctxNow());
                guidesDraw(node, at.guides(pos.x * W, pos.y * H));
            };
            const up = () => {
                node.removeEventListener('pointermove', move);
                node.removeEventListener('pointerup', up);
                guidesDraw(node, []);
                if (moved && tile && pos.mid !== stood) panelFill();   // its tick
                if (moved) saveSync(); else select(cell, item);
            };
            node.addEventListener('pointermove', move);
            node.addEventListener('pointerup', up);
        });
    }

    /**
     * ONE SET OF LINES FOR EVERYTHING THAT LIES ON A CELL (01.01.2027:
     * „Überprüfen mal alles, was sich so einsetzen lässt. Wo es einrastet,
     * dass wir da überall die gleichen Einrastpunkte haben. Und das schön in
     * Reihe und Glied … übereinander setzen können"). A photo, a
     * distribution, a row, values, the find's details and a keying way
     * catch on the same lines, moved (snapMove) or sized (snapResize), and
     * each is measured by WHAT ONE SEES of it (seenIn). Before, a frame
     * stood outside what was measured, words without a ground carried their
     * line's air along, a pulled text knew only the cell's margin, and the
     * bar and the labels nobody lined up with.
     */
    /** A thing's size to the fraction of a pixel, before any scaling of the
     *  page: offsetWidth rounds, and a thing flush on the right stood up to
     *  half a pixel off — at the cell's edge enough for a frame to show there. */
    function sizeOf(node) {
        const cs = getComputedStyle(node);
        return { w: parseFloat(cs.width), h: parseFloat(cs.height) };
    }
    /** How wide a thing is while none of its lines is broken — what its
     *  words measure, where its box takes the room its place leaves it. */
    function unbroken(node) {
        const { width, maxWidth } = node.style;
        Object.assign(node.style, { width: 'max-content', maxWidth: 'none' });
        const whole = sizeOf(node).w;
        Object.assign(node.style, { width, maxWidth });
        return whole;
    }
    /** How far right and down a thing may go, as shares of its cell. Words
     *  may hang over the edge, but a corner of them stays to be taken hold
     *  of: at most 98 and 97 per cent. A SMALL TEXT GOES ON UNTIL ITS FOOT
     *  MEETS THE EDGE (01.01.2027) — on a cell as high as the page, 97 per
     *  cent end 9 mm above it, and a single line never came down to the
     *  label's own. */
    function farthest(pos, node, W, H) {
        const { w, h } = sizeOf(node);
        return { x: pos.w != null ? 1 - pos.w : Math.max(.98, 1 - w / W), y: pos.h != null ? 1 - pos.h : Math.max(.97, 1 - h / H) };
    }
    /** How far what one sees of a text lies inside its box, up and down:
     *  its line's air, where neither ground nor frame shows the box — and
     *  not once its height was pulled, for then the box is what was set. */
    function seenIn(item, mm) {
        const bare = item && item.kind !== 'inset' && item.x != null && item.ground === 'none' && !item.frame && !(item.h > 0);
        const em = bare ? item.pt * PT_MM * mm : 0, air = typeAir(LINE_ITEM);
        return { t: air.t * em, b: air.b * em };
    }
    /** What else the cell shows, as boxes in its pixels: the things lying on it, and its bar, medium, label and photographer. */
    function othersIn(node, box) {
        const cellAt = box.getBoundingClientRect(), mm = ctxNow().mm;
        return [...box.querySelectorAll('.plate-item, .plate-inset')]
            .filter(o => o !== node && !node.contains(o) && !o.contains(node) && o.closest('.plate-cell') === box)
            .map(o => {
                const r = o.getBoundingClientRect(), seen = seenIn(o.item, mm);
                return { l: r.left - cellAt.left, t: r.top - cellAt.top + seen.t, r: r.right - cellAt.left, b: r.bottom - cellAt.top - seen.b, words: o.item?.kind !== 'inset', boxed: isBoxed(o.item) };
            })
            .concat((box.writing ?? []).map(w => ({ ...w, words: true })));
    }
    /**
     * The lines each side of the box `at` may catch on, each with how far
     * off the thing it belongs to stands (catchLine):
     *
     *   the cell's own edges, and the margin: EDGE_MM from the sides, and for
     *   a photo from the top and the bottom too; words stand there where the
     *   bar, the medium and the label do (WORDS_EDGE);
     *   the same distance from every other thing, beside or above one
     *   another — only where they face each other, a text far below gives no
     *   reason to stop;
     *   and EDGE TO EDGE with it, where both show a box (01.01.2027: „einmal,
     *   dass sie mit diesem 2,6 mm Abstand einrasten und einmal, dass sie
     *   klebend aneinander einrasten") — then they share one frame (joinBoxes);
     *   FLUSH with the other things (09.11.2026: „bündig ausrichten auch
     *   einbauen"): left on left, right on right, top on top, bottom on
     *   bottom — wherever they stand, so two texts far apart still line up.
     *   Bottom on bottom is foot on foot between words, whatever their size:
     *   a value set behind the picture's label stands on its line. A PHOTO
     *   DOES NOT FOLLOW WORDS INTO THEIR NARROWER MARGIN: that close to the
     *   edge it looks askew (01.01.2027).
     */
    function snapLines(at, others, W, H, item) {
        // A tile's own words are no item: they stand bare in it.
        const photo = item?.kind === 'inset', boxed = isBoxed(item);
        const mm = ctxNow().mm, edge = EDGE_MM * mm;
        const top = photo ? edge : WORDS_EDGE.t * mm, foot = photo ? edge : WORDS_EDGE.b * mm;
        const own = (rim, margin) => [{ at: rim, rim: true }, { at: margin }];
        const on = { l: own(0, edge), r: own(W, W - edge), t: own(0, top), b: own(H, H - foot) };
        for (const o of others) {
            const over = awayFrom(at, o, 'y'), beside = awayFrom(at, o, 'x');
            // Side by side where their heights overlap, one over the other where their widths do.
            for (const gap of boxed && o.boxed ? [edge, 0] : [edge]) {
                if (at.t < o.b && at.b > o.t) { on.l.push({ at: o.r + gap, near: over }); on.r.push({ at: o.l - gap, near: over }); }
                if (at.l < o.r && at.r > o.l) { on.t.push({ at: o.b + gap, near: beside }); on.b.push({ at: o.t - gap, near: beside }); }
            }
            on.l.push({ at: o.l, near: over });
            on.r.push({ at: o.r, near: over });
            if (!(photo && o.words && o.t < edge)) on.t.push({ at: o.t, near: beside });
            if (!(photo && o.words && o.b > H - edge)) on.b.push({ at: o.b, near: beside });
        }
        return on;
    }
    /** How far apart two boxes stand, sideways ('x') or up and down ('y'); 0 where they overlap. */
    const awayFrom = (a, o, way) => (way === 'x' ? Math.max(0, o.l - a.r, a.l - o.r) : Math.max(0, o.t - a.b, a.t - o.b));
    /** The line `v` catches on (catchLine), or v itself. */
    const snapTo = (v, lines) => catchLine(v, lines, SNAP_PX, TWIN_PX)?.at ?? v;
    /**
     * A WEAK SNAP WHILE MOVING (09.11.2026: „die Abstände
     * einrasten, dass das gleich aussieht … bei den Labels, bei den Medium
     * und beim Maßstabbalken feste Abstände vom Rand … und diesen Abstand
     * auch zueinander … Ich will aber trotzdem ein Bild auch ganz in die
     * Ecke schieben können … nur eine schwache Einrastung"). Whatever moves
     * in a cell — a text, values, details, an inset — catches on snapLines.
     *
     * WEAK: it catches within SNAP_PX screen pixels of a place and lets go
     * beyond, whatever the zoom. The pointer is followed from where the
     * press began, so pulling on past the margin reaches the edge itself
     * and the corner — the clamp still holds it there.
     * Returns (x, y) → {x, y, guides}, the node's top left in the cell's
     * pixels; guides(x, y): the lines it stands on there (guidesDraw).
     *
     * A KEYING WAY'S WIDTH FOLLOWS ITS PLACE (layoutCell): it takes what is
     * left up to the margin. Its right side then IS the margin wherever it
     * stands, and asked for a line it answered with the place it had just
     * had — the text stuck there and let go in hops (01.01.2027). So its
     * right side is where its words would end unbroken, and it catches only
     * while they go into the cell that way.
     */
    const less = (lines, d) => lines.map(l => ({ ...l, at: l.at - d }));
    function snapMove(node, box, W, H) {
        const others = othersIn(node, box), mm = ctxNow().mm, seen = seenIn(node.item, mm), rim = W - EDGE_MM * mm;
        const whole = node.item.kind === 'keying' && !(node.item.w > 0) ? unbroken(node) : null;
        return (x, y) => {
            const size = sizeOf(node), w = whole ?? size.w, h = size.h - seen.t - seen.b, top = y + seen.t;
            const on = snapLines({ l: x, t: top, r: x + size.w, b: top + h }, others, W, H, node.item);
            const right = whole === null ? on.r : on.r.filter(l => l.at < rim + .5);
            return {
                x: snapTo(x, [...on.l, ...less(right, w)]),
                y: snapTo(top, [...on.t, ...less(on.b, h)]) - seen.t,
                guides: (px, py) => guidesAt({ ...on, r: right }, { l: px, t: py + seen.t, r: px + w, b: py + seen.t + h }),
            };
        };
    }
    /**
     * A TILE'S OWN WORDS — the find's details in a cell of their own — have
     * fewer lines than what lies on a picture, and hold on to them
     * (01.01.2027, on a footer pulled to its smallest: „Der Text rastet
     * ständig irgendwo ein. Ich habe keine Ahnung, wo. Er flattert hin und
     * her, wenn ich ihn verschiebe. Leicht. … Zum Außenrand").
     *
     *   UP AND DOWN its middle, and the margins only where they stand clear
     *   of it (besideMiddle) — clear in pixels of the screen, so zoomed in
     *   or in a higher tile they are there again. WHERE EVEN THE EDGES ARE NO
     *   FURTHER OFF, THE MIDDLE IS THE ONLY PLACE: let go there, the words
     *   could but jump to an edge, and a hand going sideways drifts that far.
     *   That holds for one line, and for a list that stood in the middle.
     *   SIDEWAYS the two margins. Never the tile's edge.
     *   MEASURED BY THE WORDS, NOT BY THEIR BOX: that reaches to the padding
     *   wherever the words begin, so its right side stood on the margin at
     *   every place — moving right, the line caught on itself at each pixel.
     *   HELD a little further than it was caught (catchHeld), or a hand that
     *   shakes at that distance makes the words flutter.
     *   BETWEEN THE MARGINS: a line that fits stops there instead of
     *   breaking in two on the right, and below when its feet meet the
     *   edge. Words that stood beyond before they were taken may stay so far.
     *   AND SEEN: a green line says where they stand (guidesDraw).
     *
     * Returns (x, y) → {x, y, mid, guides}, as snapMove does.
     */
    function snapTile(node, box, W, H, info) {
        const others = othersIn(node, box), mm = ctxNow().mm, rim = W - EDGE_MM * mm, em = info.pt * PT_MM * mm;
        const air = typeAir(LINE_TILE), seen = { t: air.t * em, b: air.b * em }, whole = unbroken(node), fits = whole <= rim - (W - rim);
        const x0 = parseFloat(node.style.left), y0 = parseFloat(node.style.top);
        const first = info.mid === true || sizeOf(node).h < 1.5 * LINE_TILE * em;
        const [least, most] = fits ? [Math.min(x0, W - rim), Math.max(x0, rim - whole)] : [0, .98 * W];
        let heldX = null, heldY = null;
        return (x, y) => {
            const size = sizeOf(node), h = size.h - seen.t - seen.b, top = y + seen.t;
            const sides = snapLines({ l: x, t: top, r: x + whole, b: top + h }, others, W, H, null);
            const across = [...sides.l, ...(fits ? less(sides.r, whole).map(l => ({ ...l, far: whole })) : [])].filter(l => !l.rim);
            const middle = (H - h) / 2, upright = besideMiddle([...sides.t, ...less(sides.b, h).map(l => ({ ...l, far: h }))], middle, CLEAR_PX, first);
            heldX = catchHeld(heldX, x, across, SNAP_PX, TWIN_PX, HOLD_PX);
            heldY = first && middle < CLEAR_PX ? upright.at(-1) : catchHeld(heldY, top, upright, SNAP_PX, TWIN_PX, HOLD_PX);
            const left = clamp(heldX?.at ?? x, least, most);
            const side = across.find(l => Math.abs(l.at - left) < .5);
            return {
                x: left,
                y: clamp((heldY?.at ?? top) - seen.t, 0, Math.max(0, y0, H - size.h + seen.b)),
                mid: heldY?.mid === true,
                guides: () => [
                    ...(side ? [{ left: side.at + (side.far ?? 0) }] : []),
                    ...(heldY ? [{ top: heldY.mid ? H / 2 : heldY.at + (heldY.far ?? 0) }] : []),
                ],
            };
        };
    }
    /**
     * A GREEN LINE SAYS WHERE SOMETHING CAUGHT (01.01.2027: „Der Text rastet
     * ständig irgendwo ein. Ich habe keine Ahnung, wo", first for a footer's
     * words, then „bau die grüne Linie auch dort ein" for texts, values and
     * insets). While the hand is down, every line the moved thing stands on
     * runs across its cell: ALL of them and not only the one that caught —
     * a photo pulled to another's place and size shows both sides in line.
     * Read off the place it came to, after every bound, so the line never
     * says more than what one sees. IT RUNS OUTSIDE THE THING, along its
     * edge (`before`: on its near side), and of two that close in a small
     * text only its foot's is drawn — or they cover the very words one is
     * putting into line. Chrome, never part of the page.
     */
    function guidesAt(on, at, sides = ['l', 'r', 't', 'b']) {
        const caught = Object.fromEntries(sides.map(side => [side, on[side].find(l => Math.abs(l.at - at[side]) < .5)?.at]));
        if (caught.b - caught.t < CLEAR_PX) delete caught.t;
        if (caught.r - caught.l < CLEAR_PX) delete caught.r;
        return Object.entries(caught).filter(([, v]) => v !== undefined)
            .map(([side, v]) => ({ [side === 'l' || side === 'r' ? 'left' : 'top']: v, before: side === 'l' || side === 't' }));
    }
    /** Draw them in whatever holds `node`: over all that lies on a picture, under a tile's own words. None, and they go. */
    function guidesDraw(node, guides) {
        const into = node.parentElement;
        into.querySelectorAll(':scope > .plate-guide').forEach(n => n.remove());
        for (const at of guides) {
            const line = document.createElement('div');
            const upright = at.left != null, v = at.left ?? at.top;
            line.className = 'plate-guide ' + (upright ? 'is-upright' : 'is-across');
            // A tile's own lines are a pixel on the place itself; beside a thing two, and at the cell's edge inside it.
            line.style[upright ? 'left' : 'top'] = (at.before === undefined ? v - .5
                : clamp(v - (at.before ? 2 : 0), 0, (upright ? into.clientWidth : into.clientHeight) - 2)) + 'px';
            into.append(line);
        }
    }
    /**
     * THE SAME WEAK SNAP WHILE SIZING (09.11.2026, to the
     * question left open with the snap for moving: „Dass man Elemente immer
     * mit gleicher Größe untereinander positionieren kann, man sie quasi in
     * der Länge dann verschiebt … oder vergrößert und sie dann kurz
     * einrasten dort, wo das andere Element auch die gleiche Breite hat").
     * Only the sides the grip pulls catch, each on its snapLines, on the
     * others' opposite edges — and on
     *
     *   THE SAME SIZE as another thing — its width for a side pulled
     *   sideways, its height for one pulled up or down — so two insets
     *   one under the other come out equally wide.
     *
     * Weak as the moving: within SNAP_PX, and it lets go beyond.
     * Returns ({l, t, r, b}, sx, sy) → the box with its pulled sides caught,
     * in the cell's pixels, and guides(item): the lines those sides stand on
     * once the item has its size (guidesDraw).
     */
    function snapResize(node, box, W, H) {
        const others = othersIn(node, box);
        return (at, sx, sy) => {
            const out = { ...at }, on = snapLines(at, others, W, H, node.item);
            // [the pulled side, the one that stays]
            const pulled = [sx > 0 ? ['r', 'l'] : sx < 0 ? ['l', 'r'] : null, sy > 0 ? ['b', 't'] : sy < 0 ? ['t', 'b'] : null].filter(Boolean);
            for (const [side, held] of pulled) {
                const places = on[side];
                for (const o of others) {
                    const near = awayFrom(at, o, side === 'l' || side === 'r' ? 'y' : 'x');
                    places.push({ at: o[held], near }, { at: at[held] + (o[side] - o[held]), near });
                }
                out[side] = snapTo(at[side], places);
            }
            out.guides = (item) => guidesAt(on, { l: item.x * W, t: item.y * H, r: (item.x + item.w) * W, b: (item.y + item.h) * H }, pulled.map(([side]) => side));
            return out;
        };
    }
    /**
     * A GROUND OR A FRAME SWITCHED LEAVES A TEXT IN ITS LINE (01.01.2027:
     * „dass dieses Einrasten mit und ohne Rahmen funktioniert an gleicher
     * Stelle"). Both give bare words a box of paper, larger than the words —
     * grown from its top left corner it stood above the line its words had
     * caught on, and out over the margin where they stood flush on the right.
     * So what one sees of it keeps its top and left; its right or its bottom
     * instead, where that side is the one in line.
     */
    function keepInLine(item, change) {
        const node = [...pageEl.querySelectorAll('.plate-item')].find(n => n.item === item);
        const box = node?.closest('.plate-cell');
        if (!box) return change();
        const W = box.clientWidth, H = box.clientHeight;
        const seenNow = () => {
            const seen = seenIn(item, ctxNow().mm), l = item.x * W, t = item.y * H, { w, h } = sizeOf(node);
            return { l, t: t + seen.t, r: l + w, b: t + h - seen.b };
        };
        const was = seenNow(), on = snapLines(was, othersIn(node, box), W, H, item);
        const inLine = (side) => on[side].some(l => Math.abs(l.at - was[side]) < 1);
        change();
        layoutCell(box, ctxNow());
        const now = seenNow();
        const x = !inLine('l') && inLine('r') ? 'r' : 'l', y = !inLine('t') && inLine('b') ? 'b' : 't';
        const most = farthest(item, node, W, H);
        item.x = clamp(item.x + (was[x] - now[x]) / W, 0, most.x);
        item.y = clamp(item.y + (was[y] - now[y]) / H, 0, most.y);
    }
    // How far a line catches; how close together two of them are one to the hand (catchLine);
    // how far a tile's words are held, and how far from their middle another line has to be (snapTile).
    const SNAP_PX = 6, TWIN_PX = 3, HOLD_PX = 12, CLEAR_PX = 20;

    /**
     * A DISTRIBUTION CATCHES WHERE ITS AXES SHARE ONE SCALE (22.11.2026:
     * „Die Verteilungsansicht hat ja mit den 2 Achsen eigentlich … das
     * gleiche Maß, µ … Prinzipiell finde ich das ganz gut, aber ich hätte
     * gerne noch einen kurzen Einrastpunkt an der Stelle, an der eben die
     * Länge und Breite im gleichen Maßstab sind"). Sized freely the box
     * stays free; within SNAP_PX of the size at which a µm is as long
     * across as up, it catches and lets go beyond, as every snap here.
     * For a cell holding a length-against-breadth cloud this returns
     * ({width} | {height}) → the other measure in pixels (plateparts.js,
     * plotEvenSize); null for anything else. The rows are read once, when
     * the pull begins.
     */
    /* THE CATCH SAYS SO (28.11.2026: „Was ich in der Tafel noch nicht
       finden konnte, war das Einrasten" — measured that day, it worked: the
       line stood still for some 12 px at the even size, and nothing told
       anyone why). While a pull holds a distribution at its even size, „1 : 1"
       lies over it in a green frame; it goes when the pull lets go of that
       size or ends. THE CHOSEN ONE KEEPS THE GREEN (01.01.2027: „ein
       Overlay …, wenn es 1:1 ist, oder einen grünen Anfassrahmen"): its
       frame and grips say so at rest too, read off the size it has
       (layoutBlock, is-even), so it also goes when a neighbour's pull
       changes that. Until then a whole sentence stood here, and a small
       distribution cut it off. Chrome on the element, never part of the
       page: the print draws from the layout. A switch that widened
       the narrower axis at any size was offered and declined („auf jeden
       Fall zu Weg A … statt eines einfachen Schalters"). */
    function evenMark(el, on) {
        let mark = el.querySelector(':scope > .plate-even-mark');
        if (!on) { mark?.remove(); return; }
        if (mark) return;
        mark = document.createElement('div');
        mark.className = 'plate-even-mark';
        mark.innerHTML = '<span>1 : 1</span>';
        el.append(mark);
    }
    function plotEvenSnap(cell) {
        const block = cell?.block;
        if (block?.kind !== 'plot' || block.part) return null;
        const ctx = ctxNow();
        const rows = rowsFor(ctx.byKey, block, ctx.style);
        return (given) => plotEvenSize(block, rows, ctx.mm, given);
    }

    // The millimetre the page was laid out with — REF_MM where it is shown scaled (drawPageShown).
    let pageMm = 1;
    const ctxNow = () => ({ layout, page: layout.pages[pageAt], mm: pageMm, byKey: pics, details: values, style: styleNow(), thumbs: false, editable });

    /* SELECTING DOES NOT REDRAW: the page's nodes stay, only the marks
       and the side panel change — a text's double click is two clicks on
       the SAME node, and a redraw after the first put the second on a new
       one, so the double click never arrived. */
    function select(cell, item) {
        selected = cell ? { cell, item } : null;
        chosenDraft = null;
        markSelected();
        // A click on it asks for its settings — even when it was chosen before.
        if (cell && editable) sideTab('cell');
        panelSync();
    }
    function markSelected() {
        for (const n of pageEl.querySelectorAll('.plate-item, .plate-inset')) n.classList.toggle('is-selected', selected?.item === n.item);
        for (const n of pageEl.querySelectorAll('.plate-cell')) {
            n.classList.toggle('is-chosen', !!n.cell.pic && selected != null && selected.item === null && selected.cell === n.cell);
        }
        for (const n of pageEl.querySelectorAll('.plate-details-tile, .plate-block')) {
            n.classList.toggle('is-selected', selected != null && selected.item === null && selected.cell === n.closest('.plate-cell').cell);
        }
        removeMark();
    }

    /* THE RED × ON WHAT LIES IN A CELL (09.11.2026: „wird
       momentan ja nur über einen Button ganz unten in der Sidebar gelöscht.
       Das ist ziemlich schlecht zu sehen … Können wir diesen
       Inline-Elementen nicht einfach oben rechts ein X geben, so wie wir es
       bei den Maßen schon haben?"). The chosen text, values, keying way,
       distribution or inset carries it off its upper right corner — the
       measure's dress from the photo window (photowindow.js, drawRemoveAt):
       a round button on the ground, red ring and cross, red because
       removing is the danger. The sidebar's remove buttons went with it; a
       cell's whole content keeps its bin among the cell's tools. Chrome,
       never printed: it lives in the controls' layer below. */
    /* THE CONTROLS ON TOP (09.11.2026: „Das X muss ganz nach
       vorne rücken. In der Z-Position … alle Steuerelemente müssen
       natürlich beim aktiven Element immer in die höchste Z-Position").
       The × once lived in the chosen thing's node and so stood at that
       node's height — under a text lying over an inset. Now the chosen
       thing's controls — its frame, its ×, an inset's eight grips — lie in
       a layer of their own over everything in the cell (.plate-controls),
       laid over the thing's box (controlsFit). The thing itself keeps its
       height, so the page looks as it prints. The grips are moved there
       while it is chosen and back when it is not; their handlers hold the
       inset itself, not their parent. */
    function removeMark() {
        for (const layer of pageEl.querySelectorAll('.plate-controls')) {
            layer.querySelectorAll('.plate-inset-grip').forEach(g => layer.home.append(g));
            layer.remove();
        }
        if (!editable || !selected?.item) return;
        const node = [...pageEl.querySelectorAll('.plate-item, .plate-inset')].find(n => n.item === selected.item);
        const clip = node?.closest('.plate-clip');
        if (!clip) return;
        const layer = document.createElement('div');
        layer.className = 'plate-controls';
        const inset = node.classList.contains('plate-inset');
        layer.classList.toggle('is-inset', inset);
        layer.home = node;
        const words = {
            info: t('Fundangaben entfernen'), values: t('Werte entfernen'), keying: t('Schlüsselweg entfernen'),
            plot: t('Verteilung entfernen'), row: t('Reihe entfernen'), inset: t('Einsatz entfernen'),
        }[selected.item.kind] ?? t('Entfernen');
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'plate-remove';
        b.title = words;
        b.setAttribute('aria-label', words);
        b.innerHTML = iconHtml('close');
        // Not the press that moves the thing it sits on.
        b.addEventListener('pointerdown', (e) => e.stopPropagation());
        b.addEventListener('click', (e) => { e.stopPropagation(); removeSelected(); });
        layer.append(...node.querySelectorAll(':scope > .plate-inset-grip'), b);
        /* „NACH VORNE" BESIDE THE × (04.12.2026: „frei entscheiden und
           designen kann, statt eine fixe Reihenfolge" — „am Bild selbst,
           dort wo wir den Löschen-Button haben"; „es reicht auch nur ein
           Knopf nach vorne"). Only where something else lies on the cell
           and this one is not on top already; back is the others brought
           forward in turn. */
        const items = selected.cell.items;
        if (items.length > 1 && stackOf(selected.cell).at(-1) !== selected.item) {
            const f = document.createElement('button');
            f.type = 'button';
            f.className = 'plate-front';
            f.title = t('Nach vorne – liegt dann über allem anderen auf dieser Kachel');
            f.setAttribute('aria-label', f.title);
            f.innerHTML = iconHtml('bring-front');
            f.addEventListener('pointerdown', (e) => e.stopPropagation());
            f.addEventListener('click', (e) => { e.stopPropagation(); bringFront(); });
            layer.append(f);
        }
        /* A click on a control stays there. Inside the inset a grip's click
           met the inset on its way up; from this layer it would reach the
           cell, which takes it for choosing the picture — and the inset
           just sized lost its choice. */
        layer.addEventListener('click', (e) => e.stopPropagation());
        /* BESIDE THE CLIP, NOT IN IT (20.11.2026): an inset's grips stand
           outside its box now (plates.css), and an inset snapped to its
           cell's edge would have them cut off by the clip. The cell is
           the clip's size (inset: 0), so the inset's offsets place the
           layer the same. */
        clip.parentElement.append(layer);
        controlsFit(layer);
    }
    /* THE ORDER THINGS LIE IN ON A CELL. A cell somebody stacked by hand
       (cell.stacked) lies as its items stand, the last on top. One never
       stacked keeps the fixed order it was drawn in before 04.12.2026 —
       the insets under the words — so no plate already made changes. */
    const stackOf = (cell) => (cell.stacked ? cell.items
        : [...cell.items.filter(i => i.kind === 'inset'), ...cell.items.filter(i => i.kind !== 'inset')]);
    function bringFront() {
        const { cell, item } = selected ?? {};
        if (!item) return;
        const order = stackOf(cell).filter(i => i !== item);
        cell.items.splice(0, cell.items.length, ...order, item);
        cell.stacked = true;
        render();
    }
    /** The controls' layer over its thing's box, and the × within the cell:
     *  off the corner where there is room, pulled back in where the cell's
     *  edge would cut it — on an inset into its corner, clear of the grips
     *  (plates.css, .plate-remove). */
    function controlsFit(layer) {
        const node = layer.home, clip = layer.parentElement;   // the cell, the clip's size
        if (!node?.isConnected || !clip) return;
        Object.assign(layer.style, {
            left: node.offsetLeft + 'px', top: node.offsetTop + 'px',
            width: node.offsetWidth + 'px', height: node.offsetHeight + 'px',
        });
        layer.classList.toggle('is-even', !!node.querySelector(':scope > .plate-cell.is-even'));
        const b = layer.querySelector(':scope > .plate-remove');
        b.classList.remove('is-inside');
        b.style.top = b.style.right = '';
        const r = b.getBoundingClientRect(), c = clip.getBoundingClientRect();
        const over = { top: c.top + 2 - r.top, right: r.right - (c.right - 2) };
        if (over.top > 0 || over.right > 0) {
            if (layer.classList.contains('is-inset')) {
                b.classList.add('is-inside');
            } else {
                const cs = getComputedStyle(b);
                if (over.top > 0) b.style.top = parseFloat(cs.top) + over.top + 'px';
                if (over.right > 0) b.style.right = parseFloat(cs.right) + over.right + 'px';
            }
        }
        // „Nach vorne" left of the ×, wherever the × ended up.
        const f = layer.querySelector(':scope > .plate-front');
        if (f) {
            const cs = getComputedStyle(b);
            f.style.top = cs.top;
            f.style.right = parseFloat(cs.right) + b.offsetWidth + 4 + 'px';
        }
    }
    // A click on the page's empty ground lets go of the selection — and
    // a click beside the open cutout closes it.
    stage.addEventListener('click', (e) => {
        if (framing && !e.target.closest('.plate-cell.is-framing')) {
            framing = null;
            render();
        }
        if ((selected || chosenDraft !== null) && !e.target.closest('.plate-item, .plate-inset, .plate-details-tile, .plate-block, .plate-tools')) select(null);
    });
    win.addEventListener('keydown', (e) => {
        // Escape folds the export menu first.
        if (e.key === 'Escape' && !exportMenu.hidden) {
            e.preventDefault();
            exportMenuShow(false);
            exportToggle.focus();
            return;
        }
        if (e.target.isContentEditable || e.target.closest('input, select, textarea')) return;
        // Enter or Escape closes an open cutout.
        if (framing && (e.key === 'Enter' || e.key === 'Escape')) {
            e.preventDefault();
            framing = null;
            render();
            return;
        }
        if (!selected?.item || !editable) return;
        if (e.key === 'Delete' || e.key === 'Backspace') {
            e.preventDefault();
            removeSelected();
        }
    });
    /* Y FITS THE PAGE into its stage, as it fits a picture everywhere
       (shortcuts.js; 11.11.2026: „bei den Tafeln sollte man Y
       auch zum Einpassen benutzen können"). On the window and not on the
       plate's own: in the Fundbrowser the plate stands in the page, and a
       click on its grey ground leaves the focus on the page. Claimed, held
       repeats too — Firefox's search and a Mac's accent menu would take
       the letter. */
    const plateInFront = () => win.open && (win.checkVisibility ? win.checkVisibility() : win.offsetParent !== null)
        && ![...document.querySelectorAll('dialog[open]')].some((d) => d !== win && d.matches(':modal') && !d.contains(win));
    window.addEventListener('keydown', (e) => {
        if ((e.key !== 'y' && e.key !== 'Y') || e.metaKey || e.ctrlKey || e.altKey || !plateInFront() || typingIn(e.target)) return;
        e.preventDefault();
        if (!e.repeat) zoomTo(1);
    });
    shortcutsProvide(() => (plateInFront() ? [{ title: t('Tafel'), rows: [
        ['Y', t('Seite einpassen')], [t('Mausrad'), t('vergrößern und verkleinern')], [t('Leertaste halten'), t('Seite verschieben')],
        [t('Doppelklick'), t('Ausschnitt eines Fotos öffnen')], [t('Entf'), t('Gewähltes löschen')],
        ['Enter', t('Ausschnitt schließen')],
    ] }] : []));

    function removeSelected() {
        if (!selected) return;
        const { cell, item } = selected;
        if (item) cell.items.splice(cell.items.indexOf(item), 1);
        else if (cell.info) cell.info = null;
        else cell.block = null;
        selected = null;
        render();
    }

    /* --- The cell's tools ------------------------------------------------- */
    function toolsEl(cell) {
        const box = document.createElement('div');
        box.className = 'plate-tools';
        const add = (iconName, title, fn) => {
            const b = document.createElement('button');
            b.type = 'button';
            b.className = 'button subtle small';
            b.title = title;
            b.setAttribute('aria-label', title);
            b.innerHTML = iconHtml(iconName);
            b.addEventListener('click', (e) => { e.stopPropagation(); fn(); });
            box.append(b);
            return b;
        };
        /* NO BUTTONS FOR SPLITTING (08.10.2026: „die vertikal und
           horizontal teilen Buttons kannst du entfernen") — a cell splits
           where something is dragged onto its edge. And no button for a text
           either: „Text" is a tile in the strip, dragged on like the details. */
        if (cell.pic) {
            // The cutout opens by a double click on the picture (render, above).
            add('photo', t('Im Bildbetrachter öffnen'), () => viewPicture(cell.pic));
            /* NO BUTTON FOR THE DETAILS (06.10.2026: „das ließe sich
               ja auch über Drag and Drop regeln … dafür bräuchte ich keinen
               Button mehr"): „Fundangaben" dragged onto the picture lies on it.
               NOR FOR THE BAR AND THE MEDIUM any more (08.11.2026:
               „Maßstab und Medium nur in der Sidebar") — a button that cycled
               through five states had to be pressed blind until the corner
               came round; the panel's four corners name the one wanted
               (cornerControl). */
        }
        /* NO BUTTON TO MOVE A WHOLE CELL (08.10.2026: „Ich brauche
           den Verschieben-Button nicht") — what is on a cell is taken off
           and dragged in again from the strip. The four arrows went to the
           cutout above, which is a moving too. The bin, because the cross
           read as „close this window" and the cell is not that. */
        /* THE BIN TAKES WHAT FILLS THE CELL, NOT WHAT LIES ON IT (01.01.2027:
           „nur das Bild, das Hintergrundbild quasi löschen sollte, nicht die
           eingesetzten Rahmen mitlöschen"). Insets and texts are placed by
           hand, and exchanging the picture beneath them meant placing every
           one again. They stay on the empty cell, and the next picture goes
           under them (the drop, below). Only the cell itself takes them along
           — and since its bin stands where the picture's stood a click ago,
           it asks where more than one thing would be lost. */
        const filled = cell.pic || cell.info || cell.block;
        add('delete', cell.pic ? t('Foto entfernen') : filled ? t('Inhalt entfernen') : t('Kachel entfernen'), async () => {
            if (filled) {
                Object.assign(cell, { pic: null, info: null, block: null, notes: [], measures: [], barOver: false, med: 'off', medFull: false, medLine: false, label: 'off', labelLine: false, labelShort: false, labelDoubt: false, labelMarks: [], credit: 'off', creditLine: false, ink: {}, soft: {}, z: 1, cx: .5, cy: .5 });
                delete cell.notePt;
                if (framing === cell) framing = null;
            } else {
                if (cell.items.length > 1 && !await confirm({
                    title: t('Kachel entfernen?'),
                    text: t('Was auf der Kachel liegt, geht mit von der Tafel. Die Fotos selbst bleiben.'),
                    button: t('Entfernen'), danger: true,
                })) return;
                removeCell(cell);
            }
            selected = null;
            render();
        });
        return box;
    }

    /* --- The cutout: wheel zooms, dragging moves ----------------------- */
    function panAndZoom(el, cell, ctx) {
        /* The same once per frame as the page's wheel above, and the same
           units: a Firefox that counts in LINES (three per notch) moved the
           cutout by a hair per notch where pixels move it by a step. */
        let pending = null;   // {px, x, y} until the next frame
        el.addEventListener('wheel', (e) => {
            // Shut, the wheel is the page's, not the picture's.
            if (framing !== cell) return;
            e.preventDefault();
            const px = e.deltaY * (e.deltaMode === 1 ? 25 : e.deltaMode === 2 ? 500 : 1);
            if (pending) {
                pending.px += px;
                pending.x = e.clientX;
                pending.y = e.clientY;
                return;
            }
            pending = { px, x: e.clientX, y: e.clientY };
            requestAnimationFrame(() => {
                const w = pending;
                pending = null;
                if (framing === cell) wheelCutout(w.px, w.x, w.y);
            });
        }, { passive: false });
        function wheelCutout(deltaY, clientX, clientY) {
            const r = el.getBoundingClientRect();
            const mx = clientX - r.left, my = clientY - r.top;
            const aspect = aspectOf(el.picture.pic, el.picture.e);
            const g = cutout(cell, r.width, r.height, aspect);
            const u = (mx - g.left) / g.pw, v = (my - g.top) / g.ph;
            cell.z = clamp(cell.z * Math.exp(-deltaY * .0015), 1, 40);
            const g2 = cutout({ ...cell, cx: .5, cy: .5 }, r.width, r.height, aspect);
            // The spot under the pointer stays under the pointer.
            cell.cx = (g2.W / 2 - (mx - u * g2.pw)) / g2.pw;
            cell.cy = (g2.H / 2 - (my - v * g2.ph)) / g2.ph;
            settle(cell, r.width, r.height, aspect);
            layoutCell(el, ctx);
            saveSync();
        }
        /* THE SECOND DOUBLE CLICK, the one that closes the open cutout, lands
           HERE and not on the picture's own (render): the drag below captures
           the pointer to the cell, and the click events follow the capture. */
        el.addEventListener('dblclick', (e) => {
            if (framing !== cell || e.target.closest('.plate-item, .plate-tools')) return;
            e.stopPropagation();
            framing = null;
            render();
        });
        el.addEventListener('pointerdown', (e) => {
            // Its own picture only: an inset's lying on it is the inset's (movable).
            if (framing !== cell || !e.target.classList.contains('plate-picture') || e.target.closest('.plate-cell') !== el || e.button !== 0) return;
            e.preventDefault();
            el.setPointerCapture(e.pointerId);
            el.classList.add('is-panning');
            const aspect = aspectOf(el.picture.pic, el.picture.e);
            let lx = e.clientX, ly = e.clientY;
            const move = (ev) => {
                const g = cutout(cell, el.clientWidth, el.clientHeight, aspect);
                cell.cx = g.cx - (ev.clientX - lx) / g.pw;
                cell.cy = g.cy - (ev.clientY - ly) / g.ph;
                lx = ev.clientX; ly = ev.clientY;
                settle(cell, el.clientWidth, el.clientHeight, aspect);
                layoutCell(el, ctx);
            };
            const up = () => {
                el.classList.remove('is-panning');
                el.removeEventListener('pointermove', move);
                el.removeEventListener('pointerup', up);
                saveSync();
            };
            el.addEventListener('pointermove', move);
            el.addEventListener('pointerup', up);
        });
    }
    /** Write the clamped centre back — only where the person moved it. */
    function settle(cell, W, H, aspect) {
        const g = cutout(cell, W, H, aspect);
        cell.cx = Math.round(g.cx * 1e4) / 1e4;
        cell.cy = Math.round(g.cy * 1e4) / 1e4;
        cell.z = Math.round(cell.z * 1e4) / 1e4;
    }

    /* --- Splitting and removing ------------------------------------------- */
    function parentOf(node, target, parent = null) {
        if (node === target) return { parent, index: parent ? parent.kids.indexOf(target) : -1 };
        if (node.t !== 'split') return null;
        for (const k of node.kids) {
            const r = parentOf(k, target, node);
            if (r) return r;
        }
        return null;
    }
    function replaceNode(oldNode, newNode) {
        const { parent, index } = parentOf(layout.pages[pageAt].root, oldNode);
        if (!parent) layout.pages[pageAt].root = newNode; else parent.kids[index] = newNode;
    }
    /** A cell splits in two; a split that already runs that way takes a third. */
    function splitCell(target, dir, after, fresh) {
        const { parent, index } = parentOf(layout.pages[pageAt].root, target);
        if (parent && parent.dir === dir) {
            const half = parent.sizes[index] / 2;
            parent.sizes[index] = half;
            parent.kids.splice(index + (after ? 1 : 0), 0, fresh);
            parent.sizes.splice(index + (after ? 1 : 0), 0, half);
        } else {
            replaceNode(target, splitNew(dir, after ? [target, fresh] : [fresh, target]));
        }
    }
    /** A cell goes; its share goes to the neighbour, a lone survivor moves up. */
    function removeCell(target) {
        const root = layout.pages[pageAt].root;
        const { parent, index } = parentOf(root, target);
        if (!parent) {
            Object.assign(target, { pic: null, info: null, items: [], stacked: false });
            return;
        }
        const freed = parent.sizes[index];
        parent.kids.splice(index, 1);
        parent.sizes.splice(index, 1);
        parent.sizes[Math.min(index, parent.sizes.length - 1)] += freed;
        if (parent.kids.length > 1) return;
        const only = parent.kids[0];
        const up = parentOf(layout.pages[pageAt].root, parent);
        // A lone split running the same way as its new parent melts into it.
        if (only.t === 'split' && up.parent && up.parent.dir === only.dir) {
            const share = up.parent.sizes[up.index];
            up.parent.kids.splice(up.index, 1, ...only.kids);
            up.parent.sizes.splice(up.index, 1, ...only.sizes.map(s => s * share));
        } else {
            replaceNode(parent, only);
        }
    }

    /* --- Dragging in: the middle replaces, an edge splits ------------------
       WORDS ARE THE EXCEPTION (06.10.2026, on the values: „ob dann
       eine neue leere Kachel entsteht oder ob es tatsächlich im Bild der Text
       entsteht"). Text belongs at a picture's edge — Reul wrote „Sporen: …"
       along the top —, and the quarter-wide edge band that splits for a
       picture split the cell under the very spot the text was meant for. For
       details and values the band is a thin strip; everywhere else they lie
       where they are let go, and a dashed frame at the pointer says so
       before the drop instead of the whole cell lighting up. The data of a
       drag cannot be read until the drop, so its kind is noted at its start. */
    let dragging = '';        // 'pic' | 'block' | 'info' | 'values'
    function dragFrom(node, data, kind) {
        node.addEventListener('dragstart', (e) => {
            e.dataTransfer.setData('text/plain', data);
            e.dataTransfer.effectAllowed = 'copy';
            if (node.closest('.plate-strip')) dragGhost(node, e);
            dragging = kind;
            win.classList.add('is-dragging');
        });
        node.addEventListener('dragend', dragEnd);
    }
    /* A SMALL GHOST, UP AND TO THE LEFT OF THE POINTER
       (07.10.2026: „wenn ich den Text mit der Maus ins Bild ziehe, ziehe ich
       natürlich das Bild mit … der Browser nimmt das Bild und macht das
       halb transparent … das überdeckt dann das gestrichelte Kästchen, das
       anzeigt, wo der Text platziert werden soll"). Since the strip's tiles
       are a picture's size, the browser's own drag image was a pale copy
       of the whole tile, lying exactly where the dashed landing frame
       opens — to the right of and below the pointer. Now a strip tile
       drags a name tag (its heading), a picture a thumbnail of 72 px,
       and both hang with their lower right corner just above and left of
       the pointer: the frame, the edge zones and the page stay in sight.
       Drawn on a canvas, so it is ready at once; built in the window
       (the top layer) for the browser to snapshot, then gone. */
    function dragGhost(node, e) {
        const ghost = document.createElement('div');
        ghost.className = 'plate-drag-ghost';
        const img = node.querySelector('img');
        if (img?.complete && img.naturalWidth > 0) {
            const w = 72, h = Math.max(1, Math.round(w * img.naturalHeight / img.naturalWidth));
            const canvas = document.createElement('canvas');
            canvas.width = w;
            canvas.height = h;
            canvas.getContext('2d').drawImage(img, 0, 0, w, h);
            ghost.append(canvas);
        } else {
            // A picture still on its way says what it is, at least.
            ghost.textContent = node.querySelector('b')?.textContent || t('Foto');
        }
        win.append(ghost);
        e.dataTransfer.setDragImage(ghost, ghost.offsetWidth + 10, ghost.offsetHeight + 10);
        setTimeout(() => ghost.remove(), 0);
    }
    function dragEnd() {
        dragging = '';
        win.classList.remove('is-dragging');
        win.querySelectorAll('.plate-zone').forEach(z => z.remove());
    }
    const words = () => dragging === 'info' || dragging === 'values';
    /** Does a word dropped in this cell's middle lie ON it? On anything but
     *  an empty cell, yes — and values lie on an empty one too (as paper);
     *  details there become a tile of their own. */
    const liesOn = (cell) => dragging === 'values' || cell.pic || cell.block || cell.info || cell.items.length > 0;
    function zoneOf(el, e) {
        const r = el.getBoundingClientRect();
        const x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
        const [side, dist] = Object.entries({ left: x, right: 1 - x, top: y, bottom: 1 - y })
            .sort((a, b) => a[1] - b[1])[0];
        return { side: dist < (words() ? .03 : .24) ? side : 'center', x, y };
    }
    const ZONE_CSS = {
        left: 'left:0;top:0;bottom:0;width:50%', right: 'right:0;top:0;bottom:0;width:50%',
        top: 'left:0;right:0;top:0;height:50%', bottom: 'left:0;right:0;bottom:0;height:50%', center: 'inset:0',
    };
    function dropTarget(el, cell) {
        el.addEventListener('dragover', (e) => {
            e.preventDefault();
            let z = el.querySelector(':scope > .plate-zone');
            if (!z) {
                z = document.createElement('div');
                z.className = 'plate-zone';
                el.append(z);
            }
            const { side, x, y } = zoneOf(el, e);
            const landing = side === 'center' && words() && liesOn(cell);
            // A picture or a block over the middle of a filled cell lands as an inset.
            const inset = side === 'center' && (dragging === 'pic' || dragging === 'block') && (cell.pic || cell.block || cell.info);
            z.classList.toggle('is-landing', landing || inset);
            // Where the words' top left corner will stand — about a line of them;
            // an inset's box, centred on the pointer.
            z.style.cssText = landing
                ? `left:${x * 100}%;top:${y * 100}%;width:${dragging === 'info' ? 34 : 46}%;height:${dragging === 'info' ? 18 : 7}%`
                : inset
                    ? `left:${clamp(x - .18, 0, .64) * 100}%;top:${clamp(y - .15, 0, .7) * 100}%;width:36%;height:30%`
                    : ZONE_CSS[side];
        });
        el.addEventListener('dragleave', (e) => {
            if (!el.contains(e.relatedTarget)) el.querySelector(':scope > .plate-zone')?.remove();
        });
        el.addEventListener('drop', (e) => {
            e.preventDefault();
            const data = e.dataTransfer.getData('text/plain');
            const { side, x, y } = zoneOf(el, e);
            dragEnd();
            if (side === 'center') {
                // ON a filled cell the details lie where they were dropped;
                // on an empty one they are a tile (freshFrom, below).
                if (data === 'info' && liesOn(cell)) {
                    const item = { kind: 'info', x: clamp(x, 0, .9), y: clamp(y, 0, .9), ...presetCopy('info') };
                    cell.items.push(item);
                    selected = { cell, item };
                    render();
                    return;
                }
                // Values are words: ON a cell they lie where dropped, at an edge they get a cell of paper.
                if (data.startsWith('values:') || data.startsWith('keying:')) {
                    const item = Object.assign(presetCopy(data), { x: clamp(x, 0, .9), y: clamp(y, 0, .9) });
                    cell.items.push(item);
                    selected = { cell, item };
                    render();
                    return;
                }
                /* A PICTURE OR A BLOCK IN THE MIDDLE OF A FILLED CELL lies on it
                   as an inset (07.10.2026) — no longer replacing what is there
                   and the words on it; to exchange a picture, remove it first. */
                if ((cell.pic || cell.block || cell.info) && /^(pic|plot|row|crop|count):/.test(data)) {
                    const item = insetFrom(data, el, x, y);
                    if (!item) return;
                    cell.items.push(item);
                    selected = { cell, item };
                    render();
                    return;
                }
            }
            const made = freshFrom(data, cell);
            if (!made) return;
            const { fresh } = made;
            // What lies on an emptied cell, or words on paper, stays: the new picture goes under it (toolsEl, the bin).
            if (side === 'center') Object.assign(cell, content(fresh), cell.items.length > 0 ? { items: cell.items, stacked: cell.stacked } : {});
            else splitCell(cell, side === 'left' || side === 'right' ? 'row' : 'col', side === 'right' || side === 'bottom', fresh);
            selected = fresh.info || fresh.block ? { cell: side === 'center' ? cell : fresh, item: null } : null;
            render();
        });
    }

    /** A new values text of a series — its part measures ticked from the
     *  start: ONE values text says the structure and its parts (07.10.2026). */
    function valuesFor(layer, mark) {
        const { lines, without, ...hand } = handOf('values');
        const item = { ...valuesNew(layer, mark, plateStyle().values_pt), ...hand };
        // The three lines as last ticked, in their order; the parts always — they are this layer's.
        const three = Array.isArray(lines) ? VALUE_KEYS.filter(k => lines.includes(k)) : item.lines;
        item.lines = [...three, ...partsOf(pics, layer, mark).map(p => 'part:' + p)];
        // As last left out for this layer — but never all there is: a cap with its lamellae alone counted has no ratio to show instead.
        const counts = countKeysOf(pics, layer, mark);
        /* HEBELOMA'S TEXT BEGINS WITHOUT THE SPANS OF A, M AND B (01.01.2027:
           „das sind halt zu viele Infos") — a tick brings them, and the next
           such text has them too. */
        const key = withoutKey(item);
        const kept = without?.[key] ?? (key === 'hebeloma' ? ['range:parts'] : []);
        const out = kept.filter(key => !COUNT_KEYS.includes(key) || !counts.every(k => kept.includes(k)));
        if (out.length > 0) item.without = out;
        return item;
    }

    /** The cell a drop makes — a picture, a block, the details or a values
     *  text on paper. Null for what is no drop. */
    function freshFrom(data) {
        if (data === 'info') {
            // One line stands in the middle of its tile from the start (tileMiddle), a list at the top.
            const info = presetCopy('info');
            if (info.flow === 'one') info.mid = true;
            return { fresh: cellNew(null, { info }) };
        }
        if (data.startsWith('values:') || data.startsWith('keying:')) {
            const item = Object.assign(presetCopy(data), { x: .05, y: .05 });
            return { fresh: cellNew(null, { items: [item] }) };
        }
        if (data.startsWith('plot:') || data.startsWith('row:') || data.startsWith('crop:') || data.startsWith('count:')) {
            const block = presetCopy(data);
            return { fresh: cellNew(null, { block, ...(block.kind === 'row' ? rowHand(block) : {}) }) };
        }
        if (data.startsWith('pic:')) return pics.has(data.slice(4)) ? { fresh: cellNew(data.slice(4), cellHand()) } : null;
        return null;
    }

    /* --- Dragging beside the page: a cell across the whole page -----------
       07.10.2026: „wenn ich einmal geteilt habe, vertikal, dann
       kann ich darunter keine ganze Kachel mehr platzieren. Also zum
       Beispiel eine Fußzeile." A cell's edge splits that cell alone, and
       the page's root split had no edge of its own. THE STAGE AROUND THE
       PAGE is that edge: dropped under the page, a row runs across its
       whole width at the foot; over it, at the head; beside it, a column
       its whole height — a quarter of the page to begin with, the line
       between them drags as any other. */
    const PAGE_SHARE = .25;
    function pageSideOf(e) {
        const r = pageEl.getBoundingClientRect();
        const out = { top: r.top - e.clientY, bottom: e.clientY - r.bottom, left: r.left - e.clientX, right: e.clientX - r.right };
        const [side, by] = Object.entries(out).sort((a, b) => b[1] - a[1])[0];
        return by > 0 ? side : null;
    }
    const PAGE_ZONE_CSS = {
        top: 'left:0;right:0;top:0;height:25%', bottom: 'left:0;right:0;bottom:0;height:25%',
        left: 'left:0;top:0;bottom:0;width:25%', right: 'right:0;top:0;bottom:0;width:25%',
    };
    function pageZone(side) {
        let z = pageEl.querySelector(':scope > .plate-zone.is-page');
        if (side === null) { z?.remove(); return; }
        if (!z) {
            z = document.createElement('div');
            z.className = 'plate-zone is-page';
            pageEl.append(z);
        }
        z.style.cssText = PAGE_ZONE_CSS[side];
    }
    stage.addEventListener('dragover', (e) => {
        if (!editable || !dragging) return;
        // Over the page the cells answer; only the stage around it is the page's edge.
        if (pageEl.contains(e.target)) { pageZone(null); return; }
        const side = pageSideOf(e);
        pageZone(side);
        if (side !== null) e.preventDefault();
    });
    stage.addEventListener('dragleave', (e) => {
        if (!stage.contains(e.relatedTarget)) pageZone(null);
    });
    stage.addEventListener('drop', (e) => {
        if (!editable || pageEl.contains(e.target)) return;
        const side = pageSideOf(e);
        if (side === null) return;
        e.preventDefault();
        const data = e.dataTransfer.getData('text/plain');
        dragEnd();
        const made = freshFrom(data);
        if (!made) return;
        const { fresh } = made;
        const page = layout.pages[pageAt];
        const dir = side === 'top' || side === 'bottom' ? 'col' : 'row';
        const after = side === 'bottom' || side === 'right';
        // A root already running that way takes one more; else it is wrapped.
        if (page.root.t === 'split' && page.root.dir === dir) {
            page.root.sizes = page.root.sizes.map(v => v * (1 - PAGE_SHARE));
            if (after) { page.root.kids.push(fresh); page.root.sizes.push(PAGE_SHARE); }
            else { page.root.kids.unshift(fresh); page.root.sizes.unshift(PAGE_SHARE); }
        } else {
            page.root = splitNew(dir, after ? [page.root, fresh] : [fresh, page.root],
                after ? [1 - PAGE_SHARE, PAGE_SHARE] : [PAGE_SHARE, 1 - PAGE_SHARE]);
        }
        selected = fresh.info || fresh.block ? { cell: fresh, item: null } : null;
        render();
    });

    /* THE ROW, ROUGHLY (06.10.2026: „die Reihe in den
       Vorschaubildern ganz grob zu laden … oder frisst das Ressourcen
       ohne Ende?"): drawn from the small previews the strip loads
       anyway, at the strip's width — a few hundred pixels, redrawn
       once per frame while the previews arrive. A stored snapshot was
       the alternative and the worse one: it would need a place to
       live and be wrong the moment one measures again. */
    function rowPreview(d) {
        const canvas = document.createElement('canvas');
        canvas.className = 'plate-strip-row';
        let queued = false;
        const later = () => {
            if (queued) return;
            queued = true;
            requestAnimationFrame(() => { queued = false; if (canvas.isConnected) draw(); });
        };
        const draw = () => {
            // A hidden group's row waits — stripGroupShow draws it on showing.
            if (canvas.clientWidth === 0 && canvas.offsetParent === null) return;
            const W = canvas.clientWidth || 140, H = Math.round(W * .62);
            const dpr = window.devicePixelRatio || 1;
            canvas.width = Math.round(W * dpr);
            canvas.height = Math.round(H * dpr);
            canvas.style.height = H + 'px';
            const g = canvas.getContext('2d');
            g.setTransform(dpr, 0, 0, dpr, 0, 0);
            g.fillStyle = '#fff';
            g.fillRect(0, 0, W, H);
            const rows = rowsFor(pics, d, styleNow());
            const geo = rowGeometry(rows, W, H, rowLook(d, styleNow()), .6, 'off');
            if (!geo) return;
            const asked = new Set();
            drawSporeRow(g, rows, 'L', geo, (r) => {
                const e = loadFor(r.obj, r.obj.thumb, asked.has(r.obj.thumb) ? undefined : later);
                asked.add(r.obj.thumb);
                return e.ready ? e.img : null;
            });
        };
        // Drawn once it stands in the strip, so it knows its width —
        // and again whenever that width changes (stripWatch).
        requestAnimationFrame(() => { if (canvas.isConnected) draw(); });
        canvas.redraw = later;
        return canvas;
    }

    /* PRESETS FROM THE STRIP (07.10.2026: „wenn ich in der
       Sidebar auf eine Information klicke, die ich ins Bild ziehen kann …
       sollte das in der rechten Bar gleich angezeigt werden, zum Beispiel
       wenn ich auf Fundangaben klicke, dass ich da schon selektieren kann,
       was ich rüberziehen werde"). A click on a words' or measures' tile
       lets go of whatever is chosen on the page and opens the tile's
       settings under „Kachel"; what is set there is what the next drag
       lays down, and the tile in the strip shows it. One preset per tile,
       for as long as the plate is open — untouched, a tile keeps
       following the defaults (plateStyle), so a size changed elsewhere
       still reaches it. */
    const drafts = new Map();   // strip data ('info', a measures' useOf(), …) → preset
    let chosenDraft = null;     // the strip tile whose preset the side shows

    /* WHAT A MEASURES' TILE STANDS FOR, as one string (its data-use): the
       kind, the layer, the part, the series' mark, a line break between them.
       The unnamed series is written „=" — nothing at all would read as
       „every series", which is what a block of before 29.12.2026 says. */
    const useOf = (kind, layer, part = '', mark = '') => `${kind}:${layer}\n${part}\n${mark === '' ? '=' : mark}`;

    /** What a strip tile lays down when nobody set it: the defaults. */
    function defaultFor(data) {
        if (data === 'info') return { ...detailsNew(plateStyle().details_pt), ...handOf('info') };
        // The words of the photo kind: a line of one's own, written once it lies.
        // A keying way: named by the key it ends in (plateparts.js, keyingRows).
        if (data.startsWith('keying:')) {
            return { kind: 'keying', key_id: data.slice(7), show: 'both', label: 'both',
                pt: plateStyle().details_pt, ground: 'none', ...handOf('keying') };
        }
        // A row of picture cutouts: the layer, then the cutouts' name.
        if (data.startsWith('crop:')) {
            const [layer, name = ''] = data.slice(5).split('\n');
            return { kind: 'row', layer, sort: 'L', crop: name, ...handOf('row') };
        }
        const at = data.indexOf(':');
        // The other way round of useOf.
        const [layer, part, sign] = data.slice(at + 1).split('\n');
        const mark = sign === '=' ? '' : sign;
        if (data.startsWith('values:')) return valuesFor(layer, mark);
        // A row of counts: each frame and sector of the series as photographed (countRows).
        if (data.startsWith('count:')) return { kind: 'row', layer, mark, sort: 'L', count: true, ...handOf('row') };
        const block = { kind: data.slice(0, at), layer, mark, sort: 'L',
            ...(data.startsWith('row:') ? handOf('row') : data.startsWith('plot:') ? handOf('plot') : {}) };
        if (part) block.part = part;
        return block;
    }
    const draftOf = (data) => drafts.get(data) ?? defaultFor(data);
    // What a drop lays down: a copy, so the preset stays the strip's.
    const presetCopy = (data) => JSON.parse(JSON.stringify(draftOf(data)));

    function chooseDraft(data) {
        if (!editable) return;
        if (!drafts.has(data)) drafts.set(data, defaultFor(data));
        selected = null;
        chosenDraft = data;
        markSelected();
        sideTab('cell');
        panelSync();
    }

    /** A strip tile's paper: its preset drawn small, as it would land. */
    function tileBody(data) {
        const d = draftOf(data);
        const span = document.createElement('span');
        /* THE TWO WORD TILES IN THE WINDOW'S OWN DRESS
           (30.10.2026: „die Fundangaben und der Text, die haben weißen
           Hintergrund … Fundnummer und unten drunter die Fundnummer.
           Eigentlich kriegen wir das auch schön in eine Zeile … vorne
           Label, hinten Wert"). They stood as paper, and the heading's
           rule reached the bold labels inside too — each label became a
           dark bar with its value on the next line. Now a list as the
           point window writes it: the label quiet in front, the value
           behind it, one line each. What the plate prints keeps its own
           look; the tile only says WHICH details it will lay down. */
        /* EVERYTHING THE FIND HOLDS, NOT WHAT WAS LAST TICKED
           (09.11.2026: „Diese Fundangaben zeigen mir genau die Inhalte an,
           die ich dann in der rechten Sidebar angeklickt und ausgewählt
           habe. Das ist aber Schwachsinn. Zeig mir da bitte alles Mögliche
           an, was ich auswählen kann … Und das dann reinziehen und dann
           erst rechts auswählen"). Every detail with a value, in the
           list's order, as though all were ticked; a long note or remark
           ends in „…" on its one line (plates.css, .plate-strip-fact-value)
           and stands whole in its title. What lands is still the last
           choice (handOf('info')) — the ticks are set on the page. */
        if (data === 'info') {
            span.className = 'plate-strip-facts';
            for (const [key, label, printed = label] of detailLabels()) {
                const v = values[key];
                if (v == null || v === '') continue;
                // The place once, in its fuller form — the short one is part of it.
                if (key === 'place' && values.place_full) continue;
                const name = document.createElement('span');
                name.className = 'plate-strip-fact-label';
                name.textContent = printed;
                name.title = label;
                const value = document.createElement(key === 'species' ? 'i' : 'span');
                value.className = 'plate-strip-fact-value';
                // The spore print's colour before its words, as on the plate (detailsRows).
                if (key === 'spore_print' && values.spore_print_color) {
                    const sw = document.createElement('span');
                    sw.className = 'plate-swatch';
                    sw.style.background = values.spore_print_color;
                    value.append(sw);
                }
                value.append(String(v));
                value.title = String(v);
                span.append(name, value);
            }
            if (!span.childElementCount) span.textContent = t('Fundangaben');
            return span;
        }
        if (d.kind === 'keying') {
            // Line for line, as the plate will lay it down (keyingRows).
            const rows = keyingRows(d, values.keyings) ?? [];
            span.className = 'plate-strip-words-keying';
            span.innerHTML = rows.map(row => `<span class="plate-strip-line"${row.gap ? ` style="margin-top: ${row.gap * 1.35}em"` : ''}>${esc(row.map(r => r.s).join(''))}</span>`).join('');
            return span;
        }
        if (d.kind === 'values') {
            // Line for line, with the air before the parts (valuesRows).
            const lines = valuesRows(d, rowsFor(pics, d, styleNow()), pics);
            // The names in a column of their own, as on the plate.
            const leads = lines.some(row => row.lead);
            span.classList.toggle('plate-has-lead', leads);
            span.innerHTML = lines.map(row => {
                const air = row.gap ? ` style="margin-top: ${row.gap * 1.35}em"` : '';
                return (leads ? `<span class="plate-values-lead"${air}>${esc(row.lead ?? '')}</span>` : '')
                    + `<span class="plate-strip-line"${air}>${esc(row.map(r => r.s).join(''))}</span>`;
            }).join('');
            return span;
        }
        if (d.kind === 'plot') {
            // The paper is the tile's own white; the plot alone draws into the box.
            const H = d.part ? 110 : 150;
            const tpl = document.createElement('template');
            tpl.innerHTML = `<svg viewBox="0 0 220 ${H}">${blockPlotInner(d, rowsFor(pics, d, styleNow()), 220, H, 5)}</svg>`;
            return tpl.content.firstElementChild;
        }
        return rowPreview(d);
    }
    /** Draws a strip tile anew from its preset, after the preset changed. */
    function stripTileSync(data) {
        for (const tile of strip.querySelectorAll('.plate-strip-tile[data-use]')) {
            if (tile.dataset.use === data) tile.lastElementChild.replaceWith(tileBody(data));
        }
    }
    function stripChosenSync() {
        for (const tile of strip.querySelectorAll('.plate-strip-tile[data-use]')) {
            tile.classList.toggle('is-chosen', tile.dataset.use === chosenDraft);
        }
    }

    /* --- The strip: the find's pictures, grouped like the gallery --------- */
    function stripDraw() {
        stripWatch?.disconnect();
        strip.textContent = '';
        if (!editable) return;
        /* EVERY GROUP TWICE OVER: a section in the list, under its heading,
           and a name in the menu that stands beside the list once the strip
           is wide enough (plates.css, @container plate-strip). Built once —
           which of the two one sees is the stylesheet's to say, so dragging
           the edge across the threshold rebuilds nothing. */
        const menu = document.createElement('nav');
        menu.className = 'plate-strip-menu';
        const list = document.createElement('div');
        list.className = 'plate-strip-list';
        /* THE GROUP ONE IS IN, OVER THE WHOLE WIDTH (13.11.2026: „wir
           brauchen in der Sidebar bei den Symbolen dann quasi noch eine
           Sticky-Überschrift, wo wir gerade sind. In voller Sidebar-Breite wie wir
           das bereits bei Bearbeiten haben … gerade bei den Mikrofotos, wenn sie
           etwas verkleinert sind, kann man nicht sehen, ob man gerade bei den
           Sporen oder bei irgendwelchen Askos ist. Wenn alles in Wasser ist und
           nicht eingefärbt"):
           the chosen group's symbol and name over menu and list alike
           (plates.css); stripGroupShow writes it. */
        const now = document.createElement('p');
        now.className = 'list-label plate-strip-now';
        strip.append(now, menu, list);
        let into = null;
        /* THREE WIDTHS (13.11.2026), as at the Fundbrowser's
           rail: the list; a column of symbols alone; symbol and name
           (plates.css, @container plate-strip). Pointing switches, with the
           guard against grazing (hoverpick.js). */
        hoverPick(menu, (item) => item.dataset.group === stripGroup, (item) => stripGroupShow(item.dataset.group));
        // menuText: the name in the menu when it differs from the list's heading; sub: indented under the one before;
        // symbol: the icon of a group that carries no picture name.
        const group = (name, menuText = name, sub = false, symbol = null) => {
            into = document.createElement('section');
            into.className = 'plate-strip-group';
            into.dataset.group = name;
            const head = document.createElement('h4');
            head.className = 'plate-strip-title';
            // Shown international, kept German: the group's key and its symbol go by the stored word.
            head.textContent = vocabPhrase(name);
            into.append(head);
            list.append(into);
            const item = document.createElement('button');
            item.type = 'button';
            item.className = 'plate-strip-menu-item' + (sub ? ' is-sub' : '');
            item.dataset.group = name;
            item.title = vocabPhrase(name);
            const word = document.createElement('span');
            word.className = 'plate-strip-menu-word';
            word.textContent = vocabPhrase(menuText);
            item.append(subjectIcon(menuText, symbol), word);
            item.addEventListener('click', () => stripGroupShow(name));
            menu.append(item);
            return { section: into, item };
        };
        /* THE FIND'S DETAILS FIRST (07.10.2026: „die Fundangaben,
           also den Text, das würde ich als erste Kachel in der Seitenleiste
           nehmen") — one tile every plate wants, above the pictures it
           would otherwise follow at the very end. */
        /* „TEXT" AND NO LONGER „AUS DEM FUND" (30.10.2026) —
           the pictures come from the find as well; what sets this group
           apart is that it holds words. */
        group(t('Text'), t('Text'), false, 'subject-text');
        const details = document.createElement('div');
        details.className = 'plate-strip-tile plate-strip-details';
        details.draggable = true;
        // The name as a heading over the paper, as on every measures' tile.
        details.innerHTML = `<b>${esc(t('Fundangaben'))}</b>`;
        details.append(tileBody('info'));
        details.dataset.use = 'info';
        dragFrom(details, 'info', 'info');
        /* No click to set it up beforehand any more: the tile shows all
           there is, and the choice is made on the page after the drop
           (09.11.2026; tileBody). */
        into.append(details);

        /* THE KEYING WAYS, one's own confirmed ones, one tile each
           (finddetails.js, keyings; 09.11.2026, with the taxonomy session).
           Dragged like a values text: on a picture it lies where it is let
           go, on an empty cell or at an edge it is a cell of paper. UNDER
           „TEXT", beside the details, with no heading of their own
           (09.11.2026: „mach mir kein eigenes Label Schlüssel,
           sondern nimm die Schlüssel mit zum Textlabel … Das ist alles
           Text"). */
        const ways = values.keyings ?? [];
        if (ways.length > 0) {
            for (const way of ways) {
                const data = 'keying:' + way.key_id;
                const tile = document.createElement('div');
                tile.className = 'plate-strip-tile plate-strip-details plate-strip-keying';
                tile.draggable = true;
                tile.dataset.use = data;
                // The book and the whole chain of keys, as the plate heads it (keyingRows).
                const chain = (way.keys?.length ? way.keys : [way.key]).filter(Boolean).join(' → ');
                const head = [way.book, chain].filter(Boolean).join(' · ') || way.key_id;
                /* ONLY THE HEADING (09.11.2026: „gerade beim Gröger
                   ist die Überschrift der Schlüssel extrem lang, deshalb …
                   zeigen gar nicht den Inhalt an, sondern nur die Überschrift
                   zum Reinziehen … und dann erscheint der Schlüsselweg als
                   Text"): no way drawn small beneath it, at most three lines
                   of the heading (plates.css), the whole in the tooltip; set up
                   on the plate after the drop, as the details are. */
                tile.innerHTML = `<b>${esc(head)}</b>`;
                tile.title = head;
                dragFrom(tile, data, 'values');
                into.append(tile);
            }
        }

        const entries = [...pics.values()];
        /* WHAT THE MEASURES ADD UP TO, per series (measureseries.js): its
           numbers as words, its distribution, its structures in a row — each
           a tile to drag like a picture. A series shows from its first
           measure; the distribution wants two with a breadth. */
        const series = seriesHeld(pics);
        const placed = new Set();
        const measureTile = (data, kind, label, words = false) => {
            const tile = document.createElement('div');
            tile.className = 'plate-strip-tile plate-strip-measure' + (words ? ' plate-strip-words' : '');
            tile.dataset.use = data;
            tile.draggable = true;
            tile.append(tileBody(data));
            tile.addEventListener('click', () => chooseDraft(data));
            const name = document.createElement('b');
            name.textContent = label;
            /* THE NAME IS A HEADING, over what it names (07.10.2026:
               „das Label … würde ich über das Bild schreiben und nicht unter
               das Bild, also als Überschrift"). Below, it read as the
               caption of whatever came next in the column. */
            tile.prepend(name);
            dragFrom(tile, data, kind);
            into.append(tile);
        };
        /* EACH NAME OF PICTURE CUTOUTS ITS ROW (07.10.2026:
           „ein paar angefärbte Ascusspitzen … eine Bildausschnittreihe,
           ohne Messen") — cut in the photo window, standing as they were cut
           there, base down and tip up. By the NAME alone since 29.11.2026:
           every cutout lives in „Ausschnitte" (measurestats.js, measureCrop). */
        const cropTiles = (names) => {
            for (const name of names) {
                const d = { layer: CROP_LAYER, crop: name };
                measureTile('crop:' + CROP_LAYER + '\n' + name, 'block',
                    t('%s in Reihe (%d)', blockName(d), rowsFor(pics, d, styleNow()).length));
            }
        };
        const cropGroup = (title, menuText, sub, names) => {
            if (names.length === 0) return;
            group(title, menuText, sub, 'crop');
            cropTiles(names);
        };
        const crops = cropsOf(pics, CROP_LAYER);
        const cropsPlaced = new Set();
        // What is reckoned from a series' measures; the cutouts reckon nothing (cropTiles).
        const measureTiles = (key) => {
            const { label: layer, mark } = seriesSplit(key);
            const name = seriesName(key);
            const rows = rowsFor(pics, { layer, mark }, styleNow());
            const parts = partsOf(pics, layer, mark);
            /* EACH TILE NAMES ITS LAYER (07.10.2026: „wenn man
               viele Bilder hat, weiß man nicht auf den ersten Blick, ob das
               jetzt von den Sporen ist oder von der Ascus-Messung") — the
               same words the side panel uses once one is laid down. And
               the values show what a drop lays down, line for line, with
               the air before the parts — the tile has a picture's room
               for them now. */
            /* A LAYER'S COUNTS (18.11.2026: „Bei den Tafeln kann
               ich noch nicht die Sektorenauswertung einfügen. Also
               Bildausschnitte und Text"): their numbers join the layer's
               values, and the frames and sectors stand in a row of their
               own, as photographed. */
            const counts = countsOf(pics, layer, mark);
            // A layer of picture cutouts alone has no numbers to show.
            if (rows.length > 0 || parts.length > 0 || counts.length > 0) measureTile(useOf('values', layer, '', mark), 'values', t('Werte: %s', name), true);
            if (counts.length > 0) measureTile(useOf('count', layer, '', mark), 'block', t('%s in Reihe (%d)', blockName({ layer, mark, count: true }), counts.length));
            if (rows.filter(r => r.B != null).length >= 2) measureTile(useOf('plot', layer, '', mark), 'block', t('Verteilung: %s', name));
            if (rows.length > 0) measureTile(useOf('row', layer, '', mark), 'block', t('%s in Reihe (%d)', name, rows.length));
            /* EACH PART MEASURE ITS DISTRIBUTION AND ITS ROW
               (07.10.2026: „für die Teilmessungen haben wir ja auch eine
               Verteilungsgrafik, ebenso eine Reihe … und ausrichten schon
               bei der Messung") — the curve of its tab, its tiles turned
               as „Alle drehen" and „Umdrehen" left them. */
            for (const part of parts) {
                const d = { layer, mark, part };
                const partRows = rowsFor(pics, d, styleNow());
                if (partRows.length >= 2) measureTile(useOf('plot', layer, part, mark), 'block', t('Verteilung: %s', blockName(d)));
                measureTile(useOf('row', layer, part, mark), 'block', t('%s in Reihe (%d)', blockName(d), partRows.length));
            }
        };
        /* THE CUTOUTS A POINT OF THEIR OWN (22.11.2026: „das Symbol in
           der Schnellauswahl für Ausschnitte sieht aus wie das
           Statistiksymbol. Hier würde ich ein Ausschnittsymbol bevorzugen").
           They stood under „Auswertung" and its bars — but a row of cutouts
           reckons nothing, it is pictures. Now „Ausschnitte" beside it, with
           the cutout tool's own corners (cropGroup); a group that yields no
           tile goes again. */
        const subGroup = (title, menuText, sub, symbol, seriesHere) => {
            const g = group(title, menuText, sub, symbol);
            for (const key of seriesHere) measureTiles(key);
            if (!g.section.querySelector('.plate-strip-tile')) { g.section.remove(); g.item.remove(); }
        };
        for (const { name, items } of subjectGroups(entries, host.photoTitles())) {
            group(name ?? t('Ohne Motivnamen'), name ?? t('Ohne Motivnamen'), false, name ? null : 'label');
            for (const p of items) {
                const tile = document.createElement('div');
                tile.className = 'plate-strip-tile';
                tile.draggable = true;
                tile.dataset.key = p.key;
                const img = document.createElement('img');
                img.alt = '';
                img.loading = 'lazy';
                /* AS DEVELOPED, NOT AS IT CAME (12.11.2026: „dass
                   dort die Vorschaubilder nicht die Bearbeitung zeigen … bei
                   der Drehung"): the same rendering the Fundbrowser's tiles
                   use (develop.js, developThumb), keyed as they are, so an
                   edit in the viewer reaches the strip at once
                   (developThumbsRefresh). The plate's cells always were. */
                img.develop = p.develop ?? null;
                developThumb(img, p.thumb, img.develop, p.key);
                if (p.src && p.src !== p.thumb) img.dataset.large = p.src;
                img.draggable = false;
                tile.append(img);
                if (p.by) {
                    const by = document.createElement('span');
                    by.className = 'plate-strip-by';
                    by.textContent = t('von %s', personName(p.by));
                    tile.append(by);
                }
                dragFrom(tile, 'pic:' + p.key, 'pic');
                tile.addEventListener('dblclick', () => viewPicture(p.key));
                into.append(tile);
            }
            /* THE GROUP'S MEASURES STAND WITH ITS PICTURES
               (06.10.2026: „Wir haben ja das Label Sporen und die Messung
               Sporen … Warum gruppieren wir das nicht in der Sidebar, genau
               dorthin?"): under „Sporen" the spores' pictures, then their
               values, distribution and row. */
            const titled = name?.trim().toLowerCase();
            // By the layer the pictures are called by, with every series of it — or by a series' own name („Lamprocystidia").
            const mine = name === null ? [] : series.filter(key => !placed.has(key)
                && (seriesSplit(key).label.toLowerCase() === titled || seriesName(key).toLowerCase() === vocab(name.trim()).toLowerCase()));
            if (mine.length > 0) {
                /* ITS OWN POINT UNDER THE PICTURES (09.11.2026: „wir
                   haben ja das Label Sporen und … darunter … fallen einfach nur
                   Sporenbilder. Dann haben wir bei den Sporen aber eben auch die
                   Statistik, die Reihen, die Verteilung, Ornamenthöhe etc. Das
                   würde ich in der Sidebar … unter einen eigenen Punkt packen.
                   Ebenso natürlich die Statistiken und Reihen bei anderen
                   Messungen"): „Auswertung", indented under the pictures' name
                   in the menu, „Sporen · Auswertung" over its tiles in the
                   list. Gone again where the layer yields no tile. */
                subGroup(`${name.trim()} · ${t('Auswertung')}`, t('Auswertung'), true, 'bars', mine);
                mine.forEach(key => placed.add(key));
            }
            /* THE CUTOUTS THAT BEAR THE PICTURES' NAME stand under them
               (29.11.2026): the photo window offers the Motivname as a
               cutout's name, so „Cheilozystiden" cut from the cheilocystidia
               pictures comes home to them. Any other name goes below. */
            if (name !== null) {
                const cut = crops.filter(c => c !== '' && c.toLowerCase() === titled);
                cut.forEach(c => cropsPlaced.add(c));
                cropGroup(`${name.trim()} · ${t('Ausschnitte')}`, t('Ausschnitte'), true, cut);
            }
        }
        // Layers whose pictures carry another name — or none — keep a group of their own.
        const rest = series.filter(key => !placed.has(key));
        if (rest.length > 0) {
            // No name over each layer any more: its tiles say it themselves.
            subGroup(t('Aus den Messungen'), t('Aus den Messungen'), false, 'ruler', rest);
        }
        cropGroup(t('Ausschnitte'), t('Ausschnitte'), false, crops.filter(c => !cropsPlaced.has(c)));

        stripChosenSync();
        // The group chosen before stays chosen while the find has it.
        const names = [...menu.children].map(b => b.dataset.group);
        stripGroupShow(names.includes(stripGroup) ? stripGroup : names[0], false);

        /* AS THE STRIP GROWS, THE PICTURES GROW („sieht man die
           Spalte weiter größer, vergrößern sich die Bilder weiter"). The
           rows of measures are drawn at their width and are drawn anew;
           a picture outgrows its 320-px preview at some point and then
           takes the larger file the page draws from — once, for good, and
           still lazily, so a group out of sight loads nothing. */
        let seen = 0;
        stripWatch = new ResizeObserver(() => {
            if (list.clientWidth === seen) return;
            seen = list.clientWidth;
            for (const c of list.querySelectorAll('canvas.plate-strip-row')) c.redraw?.();
            if (list.clientWidth * (window.devicePixelRatio || 1) < STRIP_SHARP) return;
            for (const img of list.querySelectorAll('img[data-large]')) {
                const large = img.dataset.large;
                delete img.dataset.large;
                // Developed as the preview was — the plain larger file would undo the turn.
                developThumb(img, large, img.develop, img.dataset.developOf);
            }
        });
        stripWatch.observe(list);
    }

    /** Shows one group beside the menu — the list itself only listens when
     *  the strip is wide enough for the two columns. */
    function stripGroupShow(name, scroll = true) {
        stripGroup = name;
        const now = strip.querySelector('.plate-strip-now');
        const sign = strip.querySelector(`.plate-strip-menu-item[data-group="${CSS.escape(name ?? '')}"] > svg`);
        now?.replaceChildren(...(name === null ? [] : [...(sign ? [sign.cloneNode(true)] : []), subjectWord(vocabPhrase(name))]));
        for (const el of strip.querySelectorAll('[data-group]')) {
            const on = el.dataset.group === name;
            el.classList.toggle('is-active', on);
            if (el.tagName === 'BUTTON') el.setAttribute('aria-pressed', on ? 'true' : 'false');
        }
        // Its rows were hidden until now and know their width only from here.
        for (const c of strip.querySelectorAll('.plate-strip-group.is-active canvas.plate-strip-row')) c.redraw?.();
        if (scroll) strip.querySelector('.plate-strip-list').scrollTop = 0;
    }

    /* THE STRIP'S WIDTH IS THE USER'S (07.10.2026: „dass man
       deren Größe ziehen kann … Gespeichert wird das in Local Storage, die
       Größe") — dragged at the edge on its rule and kept per device like
       the photo window's strip. The stylesheet clamps it between the width
       it always had and half the window; the page beside it is laid out
       anew only when its own size really changes, not at every pixel. */
    {
        // The widths of its first hour went when the untouched strip became
        // wide enough for the menu (plates.css) — otherwise the one device
        // that had tried the edge would never see the new start. Can go.
        settings.forget('plateStripWidth');
        const saved = Number(settings.get('plateStripPx', 0));
        if (saved > 0) mainEl.style.setProperty('--plate-strip-width', saved + 'px');
    }
    let stripDrag = null;   // {x, width}
    let pageFitQueued = false;
    const pageFitSoon = () => {
        if (pageFitQueued) return;
        pageFitQueued = true;
        requestAnimationFrame(() => {
            pageFitQueued = false;
            if (Math.abs(pageHeight() - pageEl.offsetHeight) > .5) render();
        });
    };
    stripEdge.addEventListener('pointerdown', (e) => {
        e.preventDefault();   // no text selection riding along
        stripDrag = { x: e.clientX, width: strip.offsetWidth };
        mainEl.classList.add('is-resizing');
        try { stripEdge.setPointerCapture(e.pointerId); } catch { /* egal */ }
    });
    stripEdge.addEventListener('pointermove', (e) => {
        if (stripDrag === null) return;
        mainEl.style.setProperty('--plate-strip-width', Math.max(0, Math.round(stripDrag.width + e.clientX - stripDrag.x)) + 'px');
        pageFitSoon();
    });
    const stripDragEnd = () => {
        if (stripDrag === null) return;
        stripDrag = null;
        mainEl.classList.remove('is-resizing');
        // What the clamp let through, so the next drag starts from what one sees.
        const width = strip.offsetWidth;
        if (width > 0) {
            mainEl.style.setProperty('--plate-strip-width', width + 'px');
            settings.set('plateStripPx', width);
        }
        pageFitSoon();
    };
    stripEdge.addEventListener('pointerup', stripDragEnd);
    stripEdge.addEventListener('pointercancel', stripDragEnd);

    /* THE STRIP FOLDS AS EVERY SIDE DOES (09.11.2026: „Bei den
       Tafeln können wir die linke Sidebar ja auch einklappbar machen" — the
       find's head, the picture rail and the photo window's sides wear the
       same since that day): a small sign in the middle of its rule folds
       it; folded, a thin bar at the left stays, and the band beside it to
       the window's edge counts as the bar — the pointer there lays the
       strip OVER the page (is-strip-peek, the page keeps its place), it
       folds again once the pointer has left, a click keeps it open. Per
       device (settings plateStripFolded). */
    const stripFoldBtn = document.createElement('button');
    stripFoldBtn.type = 'button';
    stripFoldBtn.className = 'plate-strip-fold';
    stripFoldBtn.title = t('Kachelleiste einklappen');
    stripFoldBtn.setAttribute('aria-label', t('Kachelleiste einklappen'));
    stripFoldBtn.innerHTML = iconHtml('fold-triangle');
    const stripHandle = document.createElement('button');
    stripHandle.type = 'button';
    stripHandle.className = 'plate-strip-handle';
    stripHandle.title = t('Kachelleiste ausklappen');
    stripHandle.setAttribute('aria-label', t('Kachelleiste ausklappen'));
    stripHandle.innerHTML = iconHtml('fold-triangle');
    mainEl.append(stripFoldBtn, stripHandle);
    let stripPeekTimer = null;
    function stripFold(on, keep = true) {
        mainEl.classList.toggle('is-strip-folded', on);
        mainEl.classList.remove('is-strip-peek');
        if (keep) settings.set('plateStripFolded', on);
        // The page beside it is laid out anew for the room that came or went.
        render();
    }
    function stripPeek() {
        clearTimeout(stripPeekTimer);
        if (mainEl.classList.contains('is-strip-folded')) mainEl.classList.add('is-strip-peek');
    }
    stripHandle.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') stripPeek(); });
    for (const n of [stripHandle, strip]) {
        n.addEventListener('pointerenter', () => clearTimeout(stripPeekTimer));
        n.addEventListener('pointerleave', (e) => {
            if ([stripHandle, strip].some((m) => m.contains(e.relatedTarget))) return;
            clearTimeout(stripPeekTimer);
            stripPeekTimer = setTimeout(() => mainEl.classList.remove('is-strip-peek'), 250);
        });
    }
    // The band left of the bar, to the window's edge, counts as the bar.
    document.addEventListener('pointermove', (e) => {
        if (e.pointerType !== 'mouse' || e.buttons || !mainEl.classList.contains('is-strip-folded')) return;
        const r = stripHandle.getBoundingClientRect();
        if (r.width > 0 && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom) stripPeek();
    });
    stripHandle.addEventListener('click', () => stripFold(false));
    stripFoldBtn.addEventListener('click', () => stripFold(true));
    if (settings.get('plateStripFolded', false)) mainEl.classList.add('is-strip-folded');

    /* THE SETTINGS ON THE RIGHT, THE SAME (09.11.2026: „und mach
       die Rechte auch einklappbar und größenveränderbar. Wie die linke
       Sidebar"): its width dragged at the edge on its rule and kept per
       device (plateSidePx), folded to a thin bar at the right edge that
       STAYS there while the panel opens to its left over the page — the
       band to the window's edge counting as the bar — a click keeps it
       open (plateSideFolded). */
    const sideEl = mainEl.querySelector('.plate-side');
    const sideEdge = document.createElement('span');
    sideEdge.className = 'plate-side-edge';
    sideEdge.setAttribute('aria-hidden', 'true');
    const sideFoldBtn = document.createElement('button');
    sideFoldBtn.type = 'button';
    sideFoldBtn.className = 'plate-side-fold';
    sideFoldBtn.title = t('Seitenleiste einklappen');
    sideFoldBtn.setAttribute('aria-label', t('Seitenleiste einklappen'));
    sideFoldBtn.innerHTML = iconHtml('fold-triangle');
    const sideHandle = document.createElement('button');
    sideHandle.type = 'button';
    sideHandle.className = 'plate-side-handle';
    sideHandle.title = t('Seitenleiste ausklappen');
    sideHandle.setAttribute('aria-label', t('Seitenleiste ausklappen'));
    sideHandle.innerHTML = iconHtml('fold-triangle');
    mainEl.append(sideEdge, sideFoldBtn, sideHandle);
    {
        const saved = Number(settings.get('plateSidePx', 0));
        if (saved > 0) mainEl.style.setProperty('--plate-side-width', saved + 'px');
    }
    let sideDrag = null;   // {x, width}
    sideEdge.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        sideDrag = { x: e.clientX, width: sideEl.offsetWidth };
        mainEl.classList.add('is-resizing');
        try { sideEdge.setPointerCapture(e.pointerId); } catch { /* without, then */ }
    });
    sideEdge.addEventListener('pointermove', (e) => {
        if (sideDrag === null) return;
        // Leftwards widens: the panel stands at the right.
        mainEl.style.setProperty('--plate-side-width', Math.max(0, Math.round(sideDrag.width - (e.clientX - sideDrag.x))) + 'px');
        pageFitSoon();
    });
    const sideDragEnd = () => {
        if (sideDrag === null) return;
        sideDrag = null;
        mainEl.classList.remove('is-resizing');
        const width = sideEl.offsetWidth;
        if (width > 0) {
            mainEl.style.setProperty('--plate-side-width', width + 'px');
            settings.set('plateSidePx', width);
        }
        pageFitSoon();
    };
    sideEdge.addEventListener('pointerup', sideDragEnd);
    sideEdge.addEventListener('pointercancel', sideDragEnd);
    let sidePeekTimer = null;
    function sideFold(on, keep = true) {
        mainEl.classList.toggle('is-side-folded', on);
        mainEl.classList.remove('is-side-peek');
        if (keep) settings.set('plateSideFolded', on);
        render();
    }
    function sidePeek() {
        clearTimeout(sidePeekTimer);
        if (mainEl.classList.contains('is-side-folded')) mainEl.classList.add('is-side-peek');
    }
    sideHandle.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') sidePeek(); });
    for (const n of [sideHandle, sideEl]) {
        n.addEventListener('pointerenter', () => clearTimeout(sidePeekTimer));
        n.addEventListener('pointerleave', (e) => {
            if ([sideHandle, sideEl].some((m) => m.contains(e.relatedTarget))) return;
            clearTimeout(sidePeekTimer);
            sidePeekTimer = setTimeout(() => mainEl.classList.remove('is-side-peek'), 250);
        });
    }
    // The band right of the bar, to the window's edge, counts as the bar.
    document.addEventListener('pointermove', (e) => {
        if (e.pointerType !== 'mouse' || e.buttons || !mainEl.classList.contains('is-side-folded')) return;
        const r = sideHandle.getBoundingClientRect();
        if (r.width > 0 && e.clientX >= r.left && e.clientY >= r.top && e.clientY <= r.bottom) sidePeek();
    });
    sideHandle.addEventListener('click', () => sideFold(false));
    sideFoldBtn.addEventListener('click', () => sideFold(true));
    if (settings.get('plateSideFolded', false)) mainEl.classList.add('is-side-folded');
    /* WHAT IS ON THE PLATE WEARS A TICK — the pictures first, and since
       07.10.2026 the find's details, the values, the distributions and the
       rows too („die Verteilungen und die Reihen werden nicht
       abgehakt … bei den Werten würde ich auch einen Haken machen, aber
       Werte kann man eben mehrmals reinziehen … dennoch, sobald sie einmal
       drin ist"). A measures' tile says what it drops (data-use), and the
       plate is asked for the same words — on any of its pages. */
    /** The strip tiles a block or a values text shows (their data-use): its series' — or, where it shows all of a layer, each series'. */
    const usesOf = (b) => (typeof b.crop === 'string' ? [`crop:${CROP_LAYER}\n${cropBlock(b).crop}`]
        : (typeof b.mark === 'string' ? [b.mark] : marksOf(pics, b.layer))
            .map(mark => useOf(b.count === true ? 'count' : b.kind, b.layer, b.part ?? '', mark)));
    function stripUsed() {
        const cells = layout.pages.flatMap(p => cellsOf(p.root));
        const used = new Set(cells.map(c => c.pic));
        for (const c of cells) {
            if (c.block) usesOf(c.block).forEach(u => used.add(u));
            if (c.info) used.add('info');
            for (const item of c.items) {
                if (item.kind === 'values') usesOf(item).forEach(u => used.add(u));
                if (item.kind === 'keying') used.add('keying:' + item.key_id);
                if (item.kind === 'info') used.add('info');
                // An inset's picture or block is on the plate too.
                if (item.kind === 'inset') {
                    const b = item.cell.block;
                    if (item.cell.pic) used.add(item.cell.pic);
                    if (b) usesOf(b).forEach(u => used.add(u));
                }
            }
        }
        strip.querySelectorAll('.plate-strip-tile[data-key]').forEach(tile => tile.classList.toggle('is-used', used.has(tile.dataset.key)));
        strip.querySelectorAll('.plate-strip-tile[data-use]').forEach(tile => tile.classList.toggle('is-used', used.has(tile.dataset.use)));
    }

    /* --- The side: what is selected, then the plate ---------------------- */
    /* THE SIDE'S TWO TABS — „Kachel" for what is chosen on the page,
       „Allgemein" for the plate and how it works. A plate opens on
       „Allgemein", where the help stands; whatever gets chosen turns to
       „Kachel" by itself, a click or a drop alike. Letting go of it leaves
       the tab where it is — the panel then says what to click. */
    const sideTabs = { cell: document.getElementById('plate-tab-cell'), general: document.getElementById('plate-tab-general') };
    const sidePanels = { cell: document.getElementById('plate-panel-cell'), general: document.getElementById('plate-panel-general') };
    const selNone = document.getElementById('plate-selection-none');
    let sideShown = null;     // what the „Kachel" tab last showed
    function sideTab(name) {
        for (const key of Object.keys(sideTabs)) {
            const on = key === name;
            sideTabs[key].classList.toggle('is-active', on);
            sideTabs[key].setAttribute('aria-selected', String(on));
            sidePanels[key].hidden = !on;
        }
    }
    for (const [key, tab] of Object.entries(sideTabs)) tab.addEventListener('click', () => sideTab(key));

    function panelSync() {
        // What is chosen on the page wins over a preset from the strip.
        if (selected) chosenDraft = null;
        panelFill();
        const now = selBox.hidden ? null : selected ? (selected.item ?? selected.cell) : 'draft:' + chosenDraft;
        if (now !== null && now !== sideShown) sideTab('cell');
        sideShown = now;
        selNone.hidden = now !== null;
        if (chosenDraft !== null) stripTileSync(chosenDraft);
        stripChosenSync();
    }

    function panelFill() {
        selBox.textContent = '';
        const draft = !selected && chosenDraft !== null ? drafts.get(chosenDraft) ?? null : null;
        selBox.hidden = !editable || (!selected && !draft);
        if (selBox.hidden) return;
        const { item } = selected ?? { item: null };
        let cell = selected?.cell ?? null;
        let d = draft ?? item ?? cell.info ?? cell.block ?? (cell.pic ? cell : null);
        if (!d) { selected = null; selBox.hidden = true; return; }
        // text | info | values — the words; plot | row — the blocks; pic — a picture.
        let kind = draft ? (chosenDraft === 'info' ? 'info' : d.kind)
            : item ? item.kind : cell.info ? 'info' : cell.block ? d.kind : 'pic';
        handAt = { kind, d, cell };
        if (kind === 'pic') {
            picturePanel(cell);
            return;
        }
        /* AN INSET'S PANEL, and where it holds a block, that block's own
           settings beneath it (07.10.2026: „die Einstellungen
           auch für das Einsatzbild anbieten") — the same questions as for
           a block in a cell, written into the inset's block, its cell the
           one redrawn. Its own tools close the panel, as the remove button
           closes a cell's. */
        let inset = null;
        if (kind === 'inset') {
            const tools = insetPanel(item);
            if (!item.cell.block) {
                handAt = { kind: 'pic', d: null, cell: item.cell };
                selBox.append(cutoutHint(), measuresControl(item.cell), notesControl(item.cell), ...noteSizeControl(item.cell), ...cornerControls(item.cell), tools);
                return;
            }
            inset = tools;
            cell = item.cell;
            d = item.cell.block;
            kind = d.kind;
            handAt = { kind, d, cell };
        }
        if (!inset) {
            const title = document.createElement('h3');
            title.className = 'plate-side-title';
            title.textContent = {
                info: t('Fundangaben'), values: t('Werte: %s', blockName(d)),
                keying: t('Schlüsselweg: %s', (values.keyings ?? []).find(w => w.key_id === d.key_id)?.book || d.key_id),
                plot: t('Verteilung: %s', blockName(d)), row: t('%s in Reihe', blockName(d)),
            }[kind];
            selBox.append(title);
        }
        const hint = (words) => {
            const p = document.createElement('p');
            p.className = 'hint-text small';
            p.textContent = words;
            selBox.append(p);
        };
        if (draft) hint(t('So kommt es auf die Tafel, wenn du es hineinziehst.'));
        const ticks = (legendText, entries, isOn, onToggle, quietIf = () => false) => {
            const list = document.createElement('fieldset');
            list.className = 'field question plate-ticks';
            const legend = document.createElement('legend');
            legend.textContent = legendText;
            list.append(legend);
            for (const [key, label] of entries) {
                const l = document.createElement('label');
                l.className = 'choice-row';
                const box = document.createElement('input');
                box.type = 'checkbox';
                box.checked = isOn(key);
                box.addEventListener('change', () => { onToggle(key, box.checked); render(); });
                const words = document.createElement('span');
                words.textContent = label;
                // A detail the find does not carry shows nothing — say so.
                if (quietIf(key)) {
                    words.classList.add('is-empty');
                    l.title = t('Dieser Fund hat dazu keine Angabe.');
                }
                l.append(box, words);
                list.append(l);
            }
            selBox.append(list);
        };

        /* THE DETAILS IN THEIR OWN ORDER (09.11.2026: „dass man
           die Reihenfolge sortieren kann. Vielleicht per Drag and Drop. Das
           sollte dann auch so gespeichert werden … für alle"). The ticked
           ones stand first, in the field's order, the rest after them in
           the list's; the grip at each row's front moves it. The order of
           the list IS the order of the field: a tick keeps the row where
           it stands. The hand takes d.fields as it is, so the next field
           comes in the same order. */
        const detailTicks = (d) => {
            /* A LEERZEILE is a row of its own (plateparts.js, DETAIL_GAP), as
               often as wanted: ticked like the others and moved by its grip;
               its tick taken off, it goes. „Leerzeile hinzufügen" puts one
               under the ticked rows. */
            // Named „Abstand", not „Leerzeile" (09.11.2026): in one line it widens a gap and breaks nothing.
            const all = [...detailLabels(), [DETAIL_GAP, t('Abstand')]];
            const keys = [...d.fields.filter(k => all.some(([key]) => key === k)),
                ...all.map(([key]) => key).filter(k => k !== DETAIL_GAP && !d.fields.includes(k))];
            const list = document.createElement('fieldset');
            list.className = 'field question plate-ticks is-sortable';
            const legend = document.createElement('legend');
            legend.textContent = t('Was im Feld steht');
            list.append(legend);
            const fieldsNow = () => [...list.querySelectorAll('.choice-row')]
                .filter(r => r.querySelector('input').checked).map(r => r.dataset.key);
            for (const key of keys) {
                const label = all.find(([k]) => k === key)[1];
                const l = document.createElement('label');
                l.className = 'choice-row';
                l.dataset.key = key;
                const grip = document.createElement('span');
                grip.className = 'plate-grip';
                grip.title = t('Ziehen ändert die Reihenfolge');
                grip.innerHTML = iconHtml('grip');
                const box = document.createElement('input');
                box.type = 'checkbox';
                box.checked = key === DETAIL_GAP || d.fields.includes(key);
                box.addEventListener('change', () => { d.fields = fieldsNow(); render(); });
                const words = document.createElement('span');
                words.textContent = label;
                if (key === DETAIL_GAP) l.classList.add('is-gap');
                else if (!values[key]) {
                    words.classList.add('is-empty');
                    l.title = t('Dieser Fund hat dazu keine Angabe.');
                }
                grip.addEventListener('pointerdown', (e) => {
                    e.preventDefault();
                    /* THE WINDOW LISTENS, NOT THE GRIP: moving the row in the
                       list takes the grip out of the document for a moment,
                       and that lets go of a pointer capture — the release
                       then went elsewhere and the new order was never kept. */
                    l.classList.add('is-lifted');
                    const move = (ev) => {
                        // The row goes before the first row whose middle lies below the pointer.
                        const rows = [...list.querySelectorAll('.choice-row')].filter(r => r !== l);
                        const before = rows.find(r => { const b = r.getBoundingClientRect(); return ev.clientY < b.top + b.height / 2; });
                        if (before) list.insertBefore(l, before); else list.append(l);
                    };
                    const up = () => {
                        window.removeEventListener('pointermove', move);
                        window.removeEventListener('pointerup', up);
                        window.removeEventListener('pointercancel', up);
                        l.classList.remove('is-lifted');
                        const now = fieldsNow();
                        if (JSON.stringify(now) === JSON.stringify(d.fields)) return;
                        d.fields = now;
                        render();
                        handSoon();
                    };
                    window.addEventListener('pointermove', move);
                    window.addEventListener('pointerup', up);
                    window.addEventListener('pointercancel', up);
                });
                // A click on the grip moves; it must not tick the box of its label.
                grip.addEventListener('click', (e) => e.preventDefault());
                l.append(grip, box, words);
                list.append(l);
            }
            const add = document.createElement('button');
            add.type = 'button';
            add.className = 'button subtle small';
            add.innerHTML = iconHtml('plus');
            add.append(t('Abstand hinzufügen'));
            add.addEventListener('click', () => {
                // Under the ticked rows; the grip takes it where it belongs.
                d.fields = [...d.fields, DETAIL_GAP];
                render();
                handSoon();
            });
            list.append(add);
            selBox.append(list);
        };

        if (kind === 'info') {
            /* FIRST (01.01.2027: „die Anordnung sollte ganz oben stehen als
               erstes") — one line or a list decides what the field is, and
               under fifteen ticks one had to scroll for it. */
            selBox.append(choiceLine(t('Anordnung'),
                [['lines', t('untereinander')], ['one', t('in einer Zeile')]], d.flow, v => {
                    d.flow = v;
                    // A tile whose words nobody has placed yet starts as a fresh one of that kind would (freshFrom).
                    if (!item && !draft && d.y == null) d.mid = v === 'one';
                }));
            // Of a tile alone: words on a picture stand where they were put, and a pulled box has its nine places (itemPlaceControl).
            if (!item && !draft) {
                const mid = switchQuestion(t('Mittig in der Höhe'), d.mid === true, on => { d.mid = on; });
                mid.title = t('Der Text steht genau in der Mitte zwischen dem oberen und dem unteren Rand der Kachel.');
                selBox.append(mid);
            }
            detailTicks(d);
            /* THREE ANSWERS since 09.11.2026 („eine dritte Option
               … Symbole"): the word, the sign (plateparts.js, DETAIL_ICONS),
               or nothing. The question names what stands in front, so the
               answers can be plain nouns. */
            selBox.append(choiceLine(t('Vor jeder Angabe'),
                [['1', t('Bezeichnung')], ['icons', t('Symbol')], ['0', t('nichts')]],
                d.labels === 'icons' ? 'icons' : d.labels ? '1' : '0',
                v => { d.labels = v === 'icons' ? 'icons' : v === '1'; }));
        }
        /* A KEYING WAY: what of it, and under which name (plateparts.js,
           keyingRows). Written and confirmed in Bestimmung; here only shown. */
        if (kind === 'keying') {
            hint(t('Der Weg und die Bemerkung kommen aus der Bestimmung dieses Fundes. Änderst du dort etwas, steht hier das Neue.'));
            /* Short answers, one line (20.11.2026): the question names what
               is chosen, so „Schlüsselweg" says „nur den Weg". */
            selBox.append(choiceLine(t('Was zeigen'),
                [['both', t('beides')], ['path', t('Schlüsselweg')], ['remark', t('Bemerkung')]],
                d.show ?? 'both', v => { d.show = v; }));
            selBox.append(choiceLine(t('Beschriftet mit'),
                [['both', t('Buch und Schlüssel')], ['book', t('Buch')], ['key', t('Schlüssel')]],
                ['book', 'key'].includes(d.label) ? d.label : 'both', v => { d.label = v; }));
        }
        if (kind === 'values') {
            hint(t('Die Zahlen kommen aus allen Fotos dieses Fundes, wie im Bildbetrachter. Misst du später nach, stehen hier die neuen.'));
            /* FIRST, AND „BEZEICHNUNG" (01.01.2027: „den würde ich ganz nach
               oben setzen … mit dem Namen davor klingt einfach dumm") — the
               word the details have for the same thing in front of theirs. */
            const named = switchQuestion(t('Mit Bezeichnung'), !!d.name, on => { d.name = on; });
            named.title = t('Was gemessen wurde, steht vor den Zahlen: „%s: 10–12 µm“', blockName(d));
            selBox.append(named);
            // The structure's three lines, then one per part measure of the layer.
            const partKeys = [...new Set([...partsOf(pics, d.layer, d.mark).map(p => 'part:' + p), ...d.lines.filter(k => k.startsWith('part:'))])];
            const order = [...VALUE_KEYS, ...partKeys];
            // A layer that is only counted has no lengths to choose among: its lines are the counts' (countLines, countKeysOf).
            const gone = (key) => (d.without ?? []).includes(key);
            const leave = (key, out) => {
                const now = [...(d.without ?? []).filter(k => k !== key), ...(out ? [key] : [])];
                // Absent where nothing is left out, as the server keeps it (plates.php) — the autosave compares the two as text.
                if (now.length > 0) d.without = WITHOUT_KEYS.filter(k => now.includes(k));
                else delete d.without;
            };
            const measured = rowsOf(pics, d.layer).length > 0 || partKeys.length > 0;
            const counts = countKeysOf(pics, d.layer, d.mark);
            const countNames = { count: t('Anzahl der Lamellen'), lamellulae: t('Anzahl der Lamelletten'), ratio: t('Verhältnis L/l') };
            /* HEBELOMA'S CYSTIDIA HAVE MORE TO CHOOSE (01.01.2027): each span,
               each average and each ratio for itself (measurestats.js,
               cystidText). A line of every text („range", „mean") stands over
               several of them here; ticked where the text has it not yet, the
               one thing comes and its neighbours stay away. No „Streuung":
               it asks for a breadth, and these have none (cloudSpread). */
            const stacked = cystidStacked(rowsFor(pics, d, styleNow()));
            const cystidNames = { 'range:L': t('Länge L, mit Bereich'), 'range:parts': t('A, M und B, mit Bereich'), 'mean:L': t('Durchschnitt L'),
                'mean:parts': t('Durchschnitt A, M und B'), ...Object.fromEntries(CYSTID_SHOWS.mean.slice(2).map(r => [r, t('Verhältnis %s', r)])) };
            const cystidTick = (key, on) => {
                const line = CYSTID_SHOWS.range.includes(key) ? 'range' : 'mean';
                if (on && !d.lines.includes(line)) {
                    d.lines = order.filter(k => k === line || d.lines.includes(k));
                    for (const other of CYSTID_SHOWS[line]) leave(other, true);
                }
                leave(key, !on);
            };
            const cystidRows = keys => keys.map(k => [k, cystidNames[k]]);
            if (measured || counts.length > 0) ticks(t('Welche Zeilen'),
                [...(measured && stacked ? [...cystidRows(CYSTID_SHOWS.range), ['qn', t('Anzahl')], ...cystidRows(CYSTID_SHOWS.mean)]
                    : measured ? [['range', t('Länge × Breite, mit Bereich')], ['qn', gone('q') ? t('Anzahl') : t('Q und Anzahl')], ['mean', t('Durchschnitt')],
                    ['spread', t('Streuung und Ausreißer')]] : []),
                 ...partKeys.map(k => [k, vocab(k.slice(5))]),
                 ...counts.map(k => [k, countNames[k]])],
                key => (key in countNames ? !gone(key) : key in cystidNames ? cystidShown(d, key) : d.lines.includes(key)),
                (key, on) => {
                    if (key in countNames) leave(key, !on);
                    else if (key in cystidNames) cystidTick(key, on);
                    else d.lines = order.filter(k => (k === key ? on : d.lines.includes(k)));
                });
            // Q with every number or with none — only where the layer has one.
            if (rowsFor(pics, d, styleNow()).some(r => r.Q != null)) {
                selBox.append(switchQuestion(t('Mit Q-Wert'), !gone('q'), on => leave('q', !on)));
            }
        }
        if (kind === 'plot') {
            /* See-through only as an inset: there a picture lies behind it.
               A distribution filling its cell has nothing behind but paper.
               SO IS THE SOFT GROUND (28.11.2026, plateparts.js, plotSoft) —
               a blur of the picture beneath, no colour, so no opacity. */
            selBox.append(groundQuestion(cell, d, { soft: !!inset }));
            // The line under the cloud (plateparts.js, blockPlotInner) — a part's curve has none.
            if (!d.part) {
                selBox.append(switchQuestion(t('Anzahl, Streuung und Ausreißer darunter'), d.spread !== false, on => { d.spread = on; }));
            }
            hint(d.part
                ? t('Jeder Punkt ist eine Messung. Die Kurve zeigt, wo die meisten liegen; die gestrichelte Linie ist der Durchschnitt.')
                : t('Jeder Punkt ist eine Messung. Die farbige Ellipse umschließt den dichten Kern, etwa 68 % der Messungen. Die gestrichelte zeigt, wie weit die Messungen gewöhnlich reichen. Ab zehn Messungen verschieben einzelne Ausreißer die Ellipsen nicht.'));
        }
        // A part measure is one length: no bend to read, no mark, one order;
        // a row of picture cutouts measures nothing at all.
        const cropRow = typeof d.crop === 'string';
        const whole = !d.part && !cropRow && d.count !== true;
        /* THE LENGTH ALONG THE BEND OR STRAIGHT, as in the photo window
           (07.10.2026) — only where the layer holds a length traced as a
           polyline. It starts at the window's choice for the layer; picked
           here, it is this plate's own (straightOf). */
        if (whole && (kind === 'values' || kind === 'plot') && rowsOf(pics, d.layer).some(r => r.bent)) {
            selBox.append(choiceLine(t('Länge'),
                [['bent', t('gebogen')], ['straight', t('klassisch')]],
                straightOf(d, host.style()) ? 'straight' : 'bent', v => { d.straight = v === 'straight'; }));
        }
        /* WHICH SERIES (measureseries.js) — one, or all of the layer: what a
           block of before 29.12.2026 shows, and what one asks for where the
           numbers are meant together. Only where the layer has more than one.
           AND THE WAY BACK for a block whose series is gone (01.01.2027), as
           for the cutouts below: one series left is then a choice too, and so
           is another label of the category — its measures may lie there now. */
        const held = cropRow || !['values', 'plot', 'row'].includes(kind) ? [] : seriesHeld(pics);
        const now = typeof d.mark === 'string' ? seriesKey(d.layer, d.mark) : '*';
        const shows = key => kind === 'values' || rowsFor(pics, { ...d, layer: seriesSplit(key).label, mark: seriesSplit(key).mark }, styleNow()).length > 0;
        const ofLayer = held.filter(key => seriesSplit(key).label === d.layer);
        const lost = !draft && (now === '*' ? !ofLayer.some(shows) : !held.includes(now) || !shows(now));
        const all = ofLayer.filter(key => key === now || shows(key));
        const series = lost ? held.filter(key => key !== now && shows(key)
            && (seriesSplit(key).label === d.layer || (seriesCategory(key) !== null && seriesCategory(key) === seriesCategory(d.layer)))) : all;
        if (series.length > (lost ? 0 : 1)) {
            selBox.append(choiceLine(t('Zeigen'),
                [...series.map(key => [key, seriesName(key)]), ...(!lost || all.length > 1 ? [['*', t('Alle zusammen')]] : [])],
                now, v => {
                    if (v === '*') { d.mark = null; return; }
                    d.layer = seriesSplit(v).label;
                    d.mark = seriesSplit(v).mark;
                }));
        }
        /* WHICH CUTOUTS, the same (01.01.2027) — the way back for a row
           whose name no cutout carries any more: it takes another name and
           keeps its place, its lines and its frame. Not at a preset: each
           name has a tile of its own in the strip. */
        if (cropRow && !draft) {
            const now = cropBlock(d).crop, names = cropsOf(pics, CROP_LAYER);
            if (names.some(name => name !== now)) {
                selBox.append(choiceLine(t('Zeigen'), names.map(name => [name, name === '' ? t('ohne Namen') : vocab(name)]),
                    now, v => { d.layer = CROP_LAYER; d.crop = v; }));
            }
        }
        // WHICH PART MEASURE, for the same reason — among those its series holds.
        if (d.part && ['plot', 'row'].includes(kind) && !draft) {
            const parts = partsOf(pics, d.layer, d.mark);
            if (parts.some(part => part !== d.part)) {
                selBox.append(choiceLine(t('Teilmaß'), parts.map(part => [part, vocab(part)]), d.part, v => { d.part = v; }));
            }
        }
        if (kind === 'row') {
            if (d.count === true) {
                hint(t('Jeder Rahmen und jede Ellipse so, wie das Foto ausgerichtet ist, mit den gezählten Punkten. Haben alle Fotos einen Maßstab, stehen sie im echten Größenverhältnis mit einem Balken.'));
            } else if (cropRow) {
                hint(t('Die Ausschnitte stehen so, wie du sie im Bildbetrachter gesetzt hast: in dieser Reihenfolge, die Basis unten, die Spitze oben. Haben alle Fotos einen Maßstab, stehen sie im echten Größenverhältnis mit einem Balken, sonst alle gleich groß.'));
            } else if (whole) {
                hint(t('Alle in einem Maßstab, mit einem Balken für die ganze Kachel. Spiegeln geht im Bildbetrachter, an der einzelnen Messung.'));
                selBox.append(choiceLine(t('Sortiert nach'),
                    [['L', t('Länge')], ['B', t('Breite')], ['Q', 'Q']], d.sort, v => { d.sort = v; }));
            } else {
                hint(t('Alle in einem Maßstab, nach Länge sortiert. Ausrichten geht im Bildbetrachter: „Alle drehen" und „Umdrehen".'));
            }
            selBox.append(airControl(cell, d));
            const look = rowLook(d, styleNow());
            selBox.append(choiceLine(t('Linien zwischen den Ausschnitten'),
                [['0', t('keine')], ['0.6', t('fein')], ['1.5', t('breiter')]], String(look.gap), v => { d.gap = Number(v); }));
            /* „HINTERGRUND", not „Farbe der Linien" (09.11.2026):
               the same colour fills the margin and the empty frames at the
               end of a last line that is not full — it is the row's ground. */
            selBox.append(choiceLine(t('Hintergrund'),
                [['#ffffff', t('weiß'), 'white'], ['#000000', t('schwarz'), 'black']], look.ground, v => { d.gapColor = v; }));
            selBox.append(choiceLine(t('Rand außen herum'),
                [['0', t('keiner')], [String(ROW_PAD_THIN), t('schmal')], ['4', t('breit')]], String(look.pad), v => { d.pad = Number(v); }));
            if (cell) selBox.append(...cornerControls(cell));
        }

        if (kind === 'info' || kind === 'values' || kind === 'keying') {
            selBox.append(sizeStepper(d.pt, (pt) => {
                d.pt = pt;
                remember(sizeKey(kind), pt);
            }));

            // On a picture words may stand on no ground; a tile is paper. A
            // preset may land either way, so it offers all three.
            const free = item || draft;
            /* „HINTERGRUND" LIKE EVERY OTHER (20.11.2026: „Grund.
               Keiner weiß schwarz. Als erstes würde ich das als Hintergrund
               mal bezeichnen, dass wir einheitliche Titel haben. Und dann …
               auch einen Einzeiler"): it was „Grund" with three radios.
               „keiner" is a square crossed out, and the opacity stands in
               the same group, under it (groundQuestion). */
            /* „UNSCHARF" (28.11.2026): no colour, the picture beneath
               blurred exactly as under a picture's label (softOnCanvas) —
               only where words lie on a picture, and without opacity. */
            selBox.append(groundQuestion(cell, d, { none: !!free, soft: !!free, change: fn => keepInLine(d, fn) }));
            /* A FRAME OF ITS OWN (01.01.2027: „es gibt keinen eigenen Rahmen
               für Werte oder der Auswertungen oder Textbereiche"), off until
               ticked, as an inset's in width and colour. Not for details
               filling a cell: that cell has the page's lines. Absent where it
               is off, as the server keeps it. */
            if (free) {
                const set = switchQuestion(t('Rahmen'), d.frame === true, on => keepInLine(d, () => { if (on) d.frame = true; else delete d.frame; }));
                set.title = t('Der Rahmen hat die Farbe und Stärke der Linien zwischen den Fotos.');
                selBox.append(set);
            }
            /* WHERE THE WORDS STAND IN A PULLED BOX (itemGrips,
               28.11.2026: „Wählbar", then „ähnlich wie bei den Labels der
               Bilder, also quasi mit Pfeilen … in der Ecke") — only once it
               was pulled; before, the box is the size of its words and
               there is nothing to choose. The label's arrows into the four
               corners, and since the middle was chosen first, the middles
               of the sides and the middle too: nine places in a 3 × 3. */
            if (item && (item.w > 0 || item.h > 0)) selBox.append(itemPlaceControl(item));
        }

        // A preset lies nowhere yet — there is nothing to take off the page.
        if (draft) return;
        if (inset) {
            selBox.append(inset);
            return;
        }
        // Removing is the red × on the thing itself (removeMark), or the cell's bin.
    }

    /** A chosen picture's panel: its writing — which measuring layers' texts,
     *  arrows and counting boxes it shows — and the way into the viewer. */
    function picturePanel(cell) {
        const title = document.createElement('h3');
        title.className = 'plate-side-title';
        title.textContent = vocab(pics.get(cell.pic)?.title) || t('Foto');
        selBox.append(title, cutoutHint(), measuresControl(cell), notesControl(cell), ...noteSizeControl(cell), ...cornerControls(cell), viewerButton(cell.pic));
    }
    /* HOW A PICTURE'S CUTOUT IS SET (28.11.2026: „dieser Hinweis ist
       noch nirgends in der Tafel vermerkt"): the double click, the wheel,
       the drag — said under the picture's name, where one looks after
       choosing it. The same sentence stands where nothing is chosen
       (plate_window.php). */
    function cutoutHint() {
        const p = document.createElement('p');
        p.className = 'hint-text small';
        p.textContent = t('Bildausschnitt ändern: Doppelklicke auf das Foto. Mit dem Mausrad vergrößerst du es, mit gedrückter Maustaste verschiebst du es. Ein zweiter Doppelklick beendet das.');
        return p;
    }

    function viewerButton(key) {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'button subtle small';
        b.innerHTML = iconHtml('photo') + esc(t('Im Bildbetrachter öffnen'));
        b.addEventListener('click', () => viewPicture(key));
        return b;
    }

    /** „Schriftgröße": smaller, the size as it stands, larger — in the steps every text on a plate has. */
    function sizeStepper(pt, set) {
        const size = document.createElement('div');
        size.className = 'field question plate-inline';
        size.innerHTML = `<p class="plate-question">${esc(t('Schriftgröße'))}</p>`;
        const stepper = document.createElement('div');
        stepper.className = 'plate-stepper';
        const button = (words, title, dir) => {
            const b = document.createElement('button');
            b.type = 'button';
            b.className = 'button subtle small';
            b.textContent = words;
            b.title = title;
            b.addEventListener('click', () => {
                const at = PT_STEPS.findIndex(p => p >= pt);
                set(PT_STEPS[clamp((at === -1 ? PT_STEPS.length - 1 : at) + dir, 0, PT_STEPS.length - 1)]);
                render();
            });
            return b;
        };
        const shown = document.createElement('output');
        shown.textContent = t('%d pt', pt);
        stepper.append(button('A−', t('Kleiner'), -1), shown, button('A+', t('Größer'), 1));
        size.append(stepper);
        return size;
    }

    /**
     * HOW LARGE THE WRITING ON THIS PICTURE IS (01.01.2027: „verschiebe sie
     * zur einzelnen Karte. Die Schriftgrößen"). Until then one size under
     * „Allgemein" held for every picture of the plate, the last of the
     * plate's sizes that was not set where the thing stands. The next
     * picture starts with the last one chosen (HAND_KEYS, pic). Only where
     * a ticked layer has letters that follow it; nowhere else would it do
     * anything.
     */
    function noteSizeControl(cell) {
        if (!notesSized(pics.get(cell.pic), cell)) return [];
        const field = sizeStepper(notePtOf(cell, layout, host.style()), (pt) => { cell.notePt = pt; });
        field.querySelector('.plate-question').dataset.tip = t('Für die Texte und Zahlen auf diesem Foto.');
        return [field];
    }

    /* A tick names one series alone (measureseries.js, seriesTick), a writing
       layer by its plain name as ever: it has no series to tell apart. */
    const layerTicked = (list, key) => {
        const { label, mark } = seriesSplit(key);
        return seriesTicked(list, { label, mark });
    };
    const layerTickSet = (list, key, on, here) => {
        if (seriesCategory(key) !== null || seriesSplit(key).mark !== '') return seriesTickSet(list, key, on, here);
        const others = list.filter(n => n !== key);
        return on ? [...others, key] : others;
    };

    /**
     * WHICH LAYERS' WRITING THE PICTURE SHOWS (08.10.2026: „Eine
     * Schrift sitzt auf einer Messebene. Und ich kann mehrere Beschriftungen
     * auf mehrere Messebenen pro Bild legen. Die müsste man dann in den
     * Kacheleinstellungen auswählen können."). A tick per layer that holds a
     * text, an arrow or a counting box on this picture; none ticked, none
     * shown — the plate says what it wants of the picture.
     */
    function notesControl(cell) {
        const layers = noteLayers(pics.get(cell.pic));
        if (layers.length === 0) {
            const p = document.createElement('p');
            p.className = 'hint-text small';
            p.textContent = t('Dieses Foto hat noch keine Beschriftung. Text, Pfeil und Zählrechteck setzt du im Bildbetrachter, auf einer Messebene.');
            return p;
        }
        const list = document.createElement('fieldset');
        list.className = 'field question plate-ticks';
        const legend = document.createElement('legend');
        legend.textContent = t('Beschriftung zeigen');
        list.append(legend);
        for (const layer of layers) {
            const l = document.createElement('label');
            l.className = 'choice-row';
            const tick = document.createElement('input');
            tick.type = 'checkbox';
            tick.checked = layerTicked(cell.notes ?? [], layer);
            tick.addEventListener('change', () => {
                cell.notes = layerTickSet(cell.notes ?? [], layer, tick.checked, layers);
                render();
            });
            // The layer's name alone (08.10.2026) — what it holds is in the viewer.
            const words = document.createElement('span');
            words.textContent = seriesName(layer);
            l.append(tick, words);
            list.append(l);
        }
        return list;
    }

    /**
     * WHICH LAYERS' MEASURES THE PICTURE SHOWS (30.10.2026: „wenn
     * ich die Maße wirklich dort anzeigen will, die Ebene eben der Zystide
     * auswählen"). A tick per layer that holds a line, a bent length or a
     * length × breadth on this picture, as „Beschriftung zeigen" ticks the
     * writing; the same picture twice on the plate shows one layer here,
     * another there. Nothing at all where the picture holds no measure —
     * an empty question would only stand in the way of the writing's.
     */
    function measuresControl(cell) {
        const layers = measureLayers(pics.get(cell.pic));
        const box = document.createElement('div');
        if (layers.length === 0) return box;
        const list = document.createElement('fieldset');
        list.className = 'field question plate-ticks';
        const legend = document.createElement('legend');
        legend.textContent = t('Messungen zeigen');
        list.append(legend);
        for (const layer of layers) {
            const l = document.createElement('label');
            l.className = 'choice-row';
            const tick = document.createElement('input');
            tick.type = 'checkbox';
            tick.checked = layerTicked(cell.measures ?? [], layer);
            tick.addEventListener('change', () => {
                cell.measures = layerTickSet(cell.measures ?? [], layer, tick.checked, layers);
                render();
            });
            const words = document.createElement('span');
            words.textContent = seriesName(layer);
            l.append(tick, words);
            list.append(l);
        }
        box.append(list);
        return box;
    }

    /**
     * WHERE THE BAR AND THE MEDIUM STAND, in the panel only
     * (08.11.2026: „Maßstab und Medium … nur in der Sidebar anzeigen, um die
     * ein- und auszublenden und auch entsprechend die Position dort setzen
     * … 4 Schaltflächen mit jeweils 1 Pfeil ins Eck"). A question each: a
     * tick in its heading to show it (headTick), and under it, while it is
     * on, a block of four buttons laid out as the corners they point into
     * — the chosen one lit. The tick brings it back where it stands by
     * default (the bar bottom right, the medium top left, which the bar
     * leaves free, the label top right). Only what the cell can show:
     * the bar where the picture has a scale or the cell holds a row, the
     * medium where the picture names one, the label where it has a name.
     */
    function cornerControls(cell) {
        const pic = cell.pic ? pics.get(cell.pic) : null;
        /* A ROW names its medium and its layer as a picture does
           (plateparts.js, rowMediaLabel, rowLabel, 09.11.2026). */
        const row = cell.block?.kind === 'row' ? rowsFor(pics, cell.block, styleNow()) : null;
        /* LABEL, MEDIUM, MASSSTAB from the top (20.11.2026: „ganz
           oben Label, dann Medium, dann Maßstab") — each built where its
           data is at hand, the later ones laid in front. */
        const out = [];
        if (pic?.scale || cell.block?.kind === 'row') {
            const set = cornerControl(cell, 'bar', t('Maßstab'), 'br');
            /* A ROW'S BAR in a line of its own or over the pictures
               (plateparts.js, rowBarOver) — then in the frame that stands
               in the chosen corner. */
            /* ONE TICK, „in eigener Zeile" (20.11.2026: „In
               eigener Zeile Haken rein, in eigener Zeile ohne Haken über
               dem Bild") — before, two radios with „über dem Bild". */
            if (set.on && cell.block?.kind === 'row') set.subs.append(ownLineTick(!cell.barOver, (on) => { cell.barOver = !on; }));
            out.push(set);
        }
        const label = row ? rowMediaLabel(row, cell.medFull) : mediaLabel(pic?.media, cell.medFull);
        if (label) {
            /* UNTEN LINKS, the label above it OBEN LINKS, the bar UNTEN RECHTS
               (30.11.2026: „Das Label ist bei mir normalerweise links oben.
               Das Medium ist links unten und der Maßstab ist rechts unten") —
               the start for whoever never chose; after that the last corner
               chosen (cornerStart). Until then medium top left, label top right. */
            const set = cornerControl(cell, 'med', t('Medium'), 'bl');
            /* Short or written out (media.js, mediaLabel) — SV or
               Sulfovanillin. ONE TICK, „abgekürzt" (20.11.2026:
               „Haken dran, ist es abgekürzt, ist der Haken raus, ist es
               ausgeschrieben, brauchen wir keine 2 Zeilen für") — before,
               two radios „abgekürzt" and „ausgeschrieben". */
            // A row's medium may stand in a line of its own, as its bar (plateparts.js, rowStrips).
            if (set.on && row) set.subs.append(ownLineTick(!!cell.medLine, (on) => { cell.medLine = on; }));
            if (set.on) {
                const l = document.createElement('label');
                l.className = 'choice-row plate-corner-sub';
                const tick = document.createElement('input');
                tick.type = 'checkbox';
                tick.checked = !cell.medFull;
                tick.addEventListener('change', () => { cell.medFull = !tick.checked; render(); });
                const span = document.createElement('span');
                span.textContent = t('abgekürzt');
                l.append(tick, span);
                set.subs.append(l);
            }
            out.unshift(set);
        }
        const name = row ? rowLabel(cell.block, row, { labelMarks: [] }) : String(pic?.title ?? '').trim();
        if (name) {
            const set = cornerControl(cell, 'label', t('Label'), 'tl');
            /* THE SERIES OF THE PICTURE'S MEASURES, a tick each: ticked, its
               name is the label's, or stands behind it (plateparts.js,
               labelJoined). */
            // A row's label may stand in a line of its own, as its bar (plateparts.js, rowStrips).
            if (set.on && row) set.subs.append(ownLineTick(!!cell.labelLine, (on) => { cell.labelLine = on; }));
            /* WRITTEN OUT OR SHORT — Cheilo or Cheilocystidia
               (plateparts.js, labelWord): the medium's tick,
               „abgekürzt", where the name has a short form. */
            const raw = row ? (typeof cell.block?.crop === 'string' ? '' : rowWord(cell.block)) : pic?.title;
            if (set.on && labelShortens(raw)) {
                const l = document.createElement('label');
                l.className = 'choice-row plate-corner-sub';
                const tick = document.createElement('input');
                tick.type = 'checkbox';
                tick.checked = !!cell.labelShort;
                tick.addEventListener('change', () => { cell.labelShort = tick.checked; render(); });
                const span = document.createElement('span');
                span.textContent = t('abgekürzt');
                l.append(tick, span);
                set.subs.append(l);
            }
            if (set.on) for (const mark of row ? rowLabelSubs(cell.block, row) : pictureMarks(pic)) {
                const l = document.createElement('label');
                l.className = 'choice-row plate-corner-sub';
                const tick = document.createElement('input');
                tick.type = 'checkbox';
                tick.checked = (cell.labelMarks ?? []).includes(mark);
                tick.addEventListener('change', () => {
                    const others = (cell.labelMarks ?? []).filter(m => m !== mark);
                    cell.labelMarks = tick.checked ? [...others, mark] : others;
                    render();
                });
                const words = document.createElement('span');
                // A whole name is what the label will say; „mit" fits only what is added to it.
                words.textContent = markWhole(mark) ? markWord(mark) : t('mit %s', markWord(mark));
                l.append(tick, words);
                set.subs.append(l);
            }
            /* A QUESTION MARK BEHIND IT (04.12.2026: „manche Bilder zeigen,
               die aber fraglich sind … hinter dem Label ein Fragezeichen").
               The picture stays on the plate and says it is not sure —
               „Cheilozystiden?" —, last, after the series
               (plateparts.js, pictureLabel, rowLabel). */
            if (set.on) {
                const l = document.createElement('label');
                l.className = 'choice-row plate-corner-sub';
                const tick = document.createElement('input');
                tick.type = 'checkbox';
                tick.checked = !!cell.labelDoubt;
                tick.addEventListener('change', () => { cell.labelDoubt = tick.checked; render(); });
                const span = document.createElement('span');
                span.textContent = t('mit Fragezeichen');
                l.append(tick, span);
                set.subs.append(l);
            }
            out.unshift(set);
        }
        /* WHOSE PHOTO IT IS, last of the four (28.12.2026: „bei Fremdfotos
           eben den Fotografen mit erwähnen … auch mit den gleichen
           Einstellungen") — asked only where there is somebody to name
           (plateparts.js, creditOf, rowCredit). „Urheber", the photo
           window's word for it. It starts OBEN RECHTS, the corner the
           other three leave free. */
        if (row ? rowCredit(row) : pictureCredit(pic)) {
            const set = cornerControl(cell, 'credit', t('Urheber'), 'tr');
            if (set.on && row) set.subs.append(ownLineTick(!!cell.creditLine, (on) => { cell.creditLine = on; }));
            out.push(set);
        }
        return out;
    }

    /* „IN EIGENER ZEILE" — ONE TICK for a row's bar (20.11.2026: „In
       eigener Zeile Haken rein, in eigener Zeile ohne Haken über dem
       Bild"), and since 22.11.2026 for its medium and label too („für
       Medium und Label hätte ich gerne auch die Option, es in eine eigene
       Zeile zu setzen"). take(on) sets the cell; the page is drawn anew. */
    function ownLineTick(on, take) {
        const l = document.createElement('label');
        l.className = 'choice-row plate-corner-sub';
        const tick = document.createElement('input');
        tick.type = 'checkbox';
        tick.checked = on;
        tick.addEventListener('change', () => { take(tick.checked); render(); });
        const span = document.createElement('span');
        span.textContent = t('in eigener Zeile');
        l.append(tick, span);
        return l;
    }

    /** „Schriftfarbe" and its three squares in one line: Auto, black, white (writingControls, groundQuestion). */
    function inkRow(now, onPick) {
        const row = document.createElement('div');
        row.className = 'plate-ink-row';
        const lead = document.createElement('span');
        lead.textContent = t('Schriftfarbe');
        row.append(lead);
        for (const [ink, words] of [['auto', t('automatisch')], ['black', t('schwarz')], ['white', t('weiß')]]) {
            const b = document.createElement('button');
            b.type = 'button';
            b.className = 'plate-ink is-' + ink;
            b.classList.toggle('is-active', now === ink);
            b.title = words;
            b.setAttribute('aria-label', words);
            b.setAttribute('aria-pressed', String(now === ink));
            if (ink === 'auto') b.textContent = t('Auto');
            b.addEventListener('click', () => onPick(ink));
            row.append(b);
        }
        return row;
    }

    /* EACH PIECE OF WRITING ITS OWN INK AND SOFT GROUND
       (09.11.2026: „für jeden Text einzeln … unten rechts trifft Auto zu,
       unten links für das Medium nicht") — under its corners, in the
       fieldset of the bar, the medium or the label (plateparts.js, inkFor,
       softOnCanvas). The soft ground is a tick for all three since
       20.11.2026 — on by default for medium and label, off for the bar
       (softWanted). */
    function writingControls(cell, key) {
        const box = document.createElement('div');
        box.className = 'plate-writing';
        /* ONE LINE (20.11.2026: „aus Schriftfarbe, was wir
           momentan in 3 Zeilen untereinander haben, eine Zeile. Es reicht
           ja auch ein schwarzes und ein weißes Kästchen und ein
           Autokästchen"). The caption, then three squares: „Auto", one
           black, one white — the swatch IS the answer, its word stays in
           the title. Before, three radios stood one per line under the
           caption, because written out side by side they did not fit. */
        const inks = inkRow(cell.ink?.[key] ?? 'auto', (ink) => {
            const { [key]: _, ...rest } = cell.ink ?? {};
            cell.ink = ink === 'auto' ? rest : { ...rest, [key]: ink };
            render();
        });
        const l = document.createElement('label');
        l.className = 'choice-row';
        const tick = document.createElement('input');
        tick.type = 'checkbox';
        tick.checked = softWanted(cell, key);
        /* Only what differs from the default is stored: the bar's true,
           the medium's or the label's false (plateparts.js, softWanted). */
        tick.addEventListener('change', () => {
            const { [key]: _, ...rest } = cell.soft ?? {};
            const differs = key === 'bar' ? tick.checked : !tick.checked;
            cell.soft = differs ? { ...rest, [key]: tick.checked } : rest;
            render();
        });
        const span = document.createElement('span');
        /* „Untergrund weichzeichnen" (20.11.2026) — it was „Bild
           unter der Schrift weichzeichnen", and on a row's own strip there
           is no picture under it. */
        span.textContent = t('Untergrund weichzeichnen');
        l.append(tick, span);
        box.append(inks, l);
        // How strongly, under the tick while it is on (strengthControl) — the default 100 % is not stored.
        if (softWanted(cell, key)) {
            box.append(strengthControl(cell, {
                get softBlur() { return cell.softBlur?.[key]; },
                set softBlur(v) {
                    const { [key]: _, ...rest } = cell.softBlur ?? {};
                    cell.softBlur = v === 100 ? rest : { ...rest, [key]: v };
                },
            }));
        }
        return box;
    }

    function cornerControl(cell, key, title, start) {
        const set = document.createElement('fieldset');
        set.className = 'field question plate-corner-question';
        const on = (cell[key] ?? 'off') !== 'off';
        const legend = headTick(title, on, (now) => {
            cell[key] = now ? cornerStart(cell, key, start) : 'off';
            render();
        });
        set.on = on;
        set.append(legend);
        /* ITS OPTIONS ONLY WHILE IT IS ON (20.11.2026: „erst
           wenn es aktiv ist, werden die Optionen unten drunter
           eingeblendet"). Until then the corners stood faint under an
           unticked heading, and a corner pressed switched it on there;
           now the tick switches it on in its default corner and the
           corners follow. The callers add their own sub-options only on
           `set.on` as well. */
        if (!on) return set;
        /* THE CORNERS IN A COLUMN OF THEIR OWN AT THE RIGHT EDGE, where the
           panel is wide enough, else last under the options
           (20.11.2026: „die 4 Positionspfeile … wenn genug Platz ist, noch
           irgendwie rechts außen an den Rand. Also eine zweite Spalte …
           und wenn nicht genügend Platz ist, dann als unterster Eintrag").
           The options — the callers' own (set.subs) and the ink — stand
           together on the left; plates.css decides the rest by a container
           query on the body, so the panel's width alone chooses. */
        const body = document.createElement('div');
        body.className = 'plate-corner-body';
        const grid = document.createElement('div');
        grid.className = 'plate-corner-grid';
        const opts = document.createElement('div');
        opts.className = 'plate-corner-options';
        set.subs = document.createElement('div');
        opts.append(set.subs, writingControls(cell, key));
        // In reading order, so the grid of 2 × 2 lays them out as the corners.
        const corners = document.createElement('div');
        corners.className = 'plate-corners';
        for (const [at, iconName, name] of [
            ['tl', 'arrow-up-left', t('oben links')], ['tr', 'arrow-up-right', t('oben rechts')],
            ['bl', 'arrow-down-left', t('unten links')], ['br', 'arrow-down-right', t('unten rechts')],
        ]) {
            const b = document.createElement('button');
            b.type = 'button';
            b.className = 'button subtle small';
            b.classList.toggle('is-active', cell[key] === at);
            b.title = name;
            b.setAttribute('aria-label', name);
            b.setAttribute('aria-pressed', String(cell[key] === at));
            b.innerHTML = iconHtml(iconName);
            b.addEventListener('click', () => { cell[key] = at; render(); });
            corners.append(b);
        }
        grid.append(opts, corners);
        body.append(grid);
        set.append(body);
        return set;
    }

    /**
     * THE TICK STANDS IN THE HEADING (20.11.2026: „Rahmen, ja,
     * nein, Label, Label anzeigen, Maßstab, Maßstab anzeigen … Das ist
     * einfach doppelt gemoppelt. Ich würde hinter jeder Überschrift einfach
     * nur eine Möglichkeit setzen, diese anzuhaken, und damit wird sie
     * angezeigt"). Wherever a question in the panel is only on or off, the
     * heading carries the switch IN FRONT of its words (the same
     * day: „vorne dran, nicht hinten dran" — first it stood behind them,
     * where it wandered with the word's length), and no line of
     * answers follows — before, a heading „Medium" stood over a line
     * „Medium zeigen: H₂O", and „Rahmen" over „ja" and „nein". What the
     * medium or the label will read is not repeated here either: the plate
     * shows it. The whole heading is the tick's label, so a click on the
     * word switches as well.
     */
    function headTick(text, on, onSet) {
        const legend = document.createElement('legend');
        const l = document.createElement('label');
        l.className = 'plate-head-tick';
        const words = document.createElement('span');
        words.textContent = text;
        const tick = document.createElement('input');
        tick.type = 'checkbox';
        tick.checked = on;
        tick.addEventListener('change', () => onSet(tick.checked));
        l.append(tick, words);
        legend.append(l);
        return legend;
    }

    /** An on-or-off question: its heading and the tick behind it, nothing else (headTick). */
    function switchQuestion(text, on, onSet) {
        const set = document.createElement('fieldset');
        set.className = 'field question';
        set.append(headTick(text, on, (now) => { onSet(now); render(); }));
        return set;
    }

    /** A chosen inset's panel: what it holds and how it is handled, and
     *  — handed back for the caller to place last — its own few tools: the
     *  viewer, taking it off. Bar and medium are corner questions above them. */
    function insetPanel(item) {
        const inner = item.cell;
        const title = document.createElement('h3');
        title.className = 'plate-side-title';
        title.textContent = inner.pic ? t('Einsatzbild') : t('Einsatz: %s', blockName(inner.block));
        const hint = document.createElement('p');
        hint.className = 'hint-text small';
        hint.textContent = t('Ziehen verschiebt es. Die Punkte an den Ecken und Seiten ändern die Größe. Das rote Kreuz oben rechts entfernt es. Der Rahmen hat die Farbe und Stärke der Linien zwischen den Fotos.');
        const tools = document.createElement('div');
        tools.className = 'button-row';
        const add = (iconName, words, fn) => {
            const b = document.createElement('button');
            b.type = 'button';
            b.className = 'button subtle small';
            b.innerHTML = iconHtml(iconName);
            b.append(words);
            b.addEventListener('click', fn);
            tools.append(b);
            return b;
        };
        if (inner.pic) add('photo', t('Im Bildbetrachter öffnen'), () => viewPicture(inner.pic));
        selBox.append(title, hint);
        /* THE FRAME CAN GO (09.11.2026: „bekommt jetzt
           automatisch einen schwarzen Rahmen. Das würde ich noch als
           Einstellung ausschalten wollen"). Kept by default — an inset
           without one can melt into the picture beneath. */
        selBox.append(switchQuestion(t('Rahmen'), item.frame !== false, on => { item.frame = on; handTake('inset', item); }));
        return tools;
    }

    /**
     * The air around each spore of a row, as the photo window's slider
     * (100–300 %): it starts at the photo window's value for the layer on
     * this find (styleNow) and moves this plate's alone. NO WAY BACK TO
     * THE PHOTO WINDOW'S VALUE since 28.11.2026 („Bildbetrachter, Größe
     * und Tafelgröße hängen nicht zusammen"): a measured row's „Wie im
     * Bildbetrachter" went — the plate is sized for itself. A cutout row
     * keeps „Ohne Rand", a count „Zurücksetzen": those name a size of
     * their own, not the window's.
     */
    function airControl(cell, d) {
        const box = document.createElement('div');
        box.className = 'field question';
        const cropRow = typeof d.crop === 'string';
        /* „RAND UM MARKIERUNG" (09.11.2026): the margin is added
           around what was marked in the photo window — a measured rectangle
           or a cutout —, not around the frame it ends up in. „Spore"
           stopped fitting the day a row lined up chrysocystidia; „Bild"
           and „Ausschnitt" named the frame, which is what the margin MAKES.
           „GRÖSSE" SINCE 20.11.2026 („den Schieberegler Rand um
           Markierung … einfach Größe nennen") — what one sees move on the
           plate is how large the mark stands in its frame. The heading and
           its slider share one line, as every short question here. */
        box.className = 'field question plate-inline';
        box.innerHTML = `<p class="plate-question">${esc(t('Größe'))}</p>`;
        const line = document.createElement('div');
        line.className = 'plate-slider';
        const slider = document.createElement('input');
        slider.type = 'range';
        // A cutout row may go below its cut and stand larger (plateparts.js, ROW_AIR_MIN_CROP).
        slider.min = String(cropRow ? ROW_AIR_MIN_CROP : 100);
        /* THE TOP IS 300, as rowLook and the server keep it (plate_block).
           On 05.12.2026 it was cut to 100 by mistake, along with the soft
           ground's strength below — then a cutout could only grow, never
           take a margin, and a measured row's slider did not move at all. */
        slider.max = '300';
        slider.step = '1';
        slider.value = String(Math.round(rowLook(d, styleNow()).air * 100));
        /* THE MARGIN IS SAID AS WHAT IS ADDED (08.11.2026: „bei
           100 % ist der Rand 0 % groß. Und bei 104 % ist der Rand 4 %
           größer"): the stored value stays the frame's share of the
           structure (100–300, as the photo window keeps it), the reading
           takes the hundred off — 0 % no margin, 4 % a margin of 4 %. */
        const say = () => `${Number(slider.value) - 100} %`;
        const shown = document.createElement('output');
        shown.textContent = say();
        line.append(slider, shown);
        const back = document.createElement('button');
        back.type = 'button';
        back.className = 'button subtle small';
        // A cutout starts without margin, a count at its own breath; a measured row has no way back.
        const backs = cropRow || d.count === true;
        back.textContent = cropRow ? t('Ohne Rand') : t('Zurücksetzen');
        back.hidden = !backs || d.air == null;
        slider.addEventListener('input', () => {
            d.air = Number(slider.value);
            shown.textContent = say();
            back.hidden = !backs;
            const el = [...pageEl.querySelectorAll('.plate-cell')].find(e => e.cell === cell);
            if (el) relayoutSoon(el, ctxNow());
            // A preset's row is drawn in the strip.
            if (!cell && chosenDraft !== null) stripTileSync(chosenDraft);
            saveSync();
        });
        back.addEventListener('click', () => { d.air = null; render(); });
        box.append(line, back);
        return box;
    }

    /**
     * HOW MUCH OF THE PICTURE SHOWS THROUGH THE GROUND
     * (08.11.2026: „eine entsprechende Transparenz für den weißen oder
     * schwarzen Hintergrund … mit einem Schieberegler … und einem Wert, dass
     * man das bei anderen Bildern wiederholen kann"). 100 % is the paper as
     * it was, the slider goes down to 10 % in steps of five — round numbers
     * one can set again on the next plate, and the hand remembers the last
     * anyway. Only for words lying ON a picture: a tile is paper, there is
     * nothing behind it to show. The words keep their full ink.
     */
    function itemPlaceControl(item) {
        const box = document.createElement('div');
        box.className = 'field question plate-inline';
        box.innerHTML = `<p class="plate-question">${esc(t('Ausrichtung'))}</p>`;
        const grid = document.createElement('div');
        grid.className = 'plate-corners is-nine';
        const now = (item.valign ?? 'top') + ' ' + (item.align ?? 'left');
        for (const [v, h, iconName, name] of [
            ['top', 'left', 'arrow-up-left', t('oben links')], ['top', 'center', 'arrow-up', t('oben Mitte')], ['top', 'right', 'arrow-up-right', t('oben rechts')],
            ['middle', 'left', 'arrow-left', t('Mitte links')], ['middle', 'center', 'center-dot', t('Mitte')], ['middle', 'right', 'arrow-right', t('Mitte rechts')],
            ['bottom', 'left', 'arrow-down-left', t('unten links')], ['bottom', 'center', 'arrow-down', t('unten Mitte')], ['bottom', 'right', 'arrow-down-right', t('unten rechts')],
        ]) {
            const b = document.createElement('button');
            b.type = 'button';
            b.className = 'button subtle small';
            const on = now === v + ' ' + h;
            b.classList.toggle('is-active', on);
            b.title = name;
            b.setAttribute('aria-label', name);
            b.setAttribute('aria-pressed', String(on));
            b.innerHTML = iconHtml(iconName);
            b.addEventListener('click', () => { item.valign = v; item.align = h; render(); });
            grid.append(b);
        }
        box.append(grid);
        return box;
    }

    /**
     * HOW STRONGLY A SOFT GROUND BLURS (28.11.2026: „hätte ich gern einen
     * Regler, der sagt, wie viel unscharf gezeichnet wird. Momentan ist das
     * ja ein fester Wert" — and „Überall"): at words and a distribution on
     * a picture in the background's group, where the opacity stands for
     * white and black; at a bar, a medium and a label under the tick. 100 %
     * is the blur as it always was and the top, 5 the bottom (plateparts.js,
     * softStrength). `d` is anything with a softBlur to read and write.
     *
     * THE SLIDER RUNS ON A LOGARITHMIC SCALE (05.12.2026: „ab 20 ist quasi
     * alles extrem unscharf … gar nicht einen feinen Übergang"). Measured
     * that evening in Chrome on a page 1000 px tall: at 10 % (0.4 px) a
     * one-pixel line stood sharp, at 20 % (0.8 px) it was already a grey
     * smear, and from there on the eye sees little more — blur is felt by
     * its ratio, not its difference. A linear slider put the whole felt
     * range into its first tenth. Now every step of the slider multiplies
     * the strength by the same factor: the middle is 22 %, a quarter 11 %,
     * three quarters 47 %. What is stored stays the strength in per cent,
     * so every plate keeps its look. The box's size plays no part — the
     * blur is reckoned in millimetres of the page.
     */
    const SOFT_MIN = 5;
    const toStrength = (pos) => Math.round(SOFT_MIN * (100 / SOFT_MIN) ** (pos / 100));
    const toPosition = (v) => Math.round(100 * Math.log(v / SOFT_MIN) / Math.log(100 / SOFT_MIN));
    function strengthControl(cell, d) {
        const line = document.createElement('div');
        line.className = 'plate-slider plate-opacity';
        const caption = document.createElement('span');
        caption.textContent = t('Stärke');
        line.append(caption);
        const slider = document.createElement('input');
        slider.type = 'range';
        slider.min = '0';
        slider.max = '100';
        slider.step = '1';
        const now = Math.round(softStrength(d.softBlur) * 100);
        slider.value = String(toPosition(now));
        slider.setAttribute('aria-label', t('Stärke der Unschärfe'));
        const shown = document.createElement('output');
        shown.textContent = `${now} %`;
        line.append(slider, shown);
        slider.addEventListener('input', () => {
            const v = toStrength(Number(slider.value));
            slider.setAttribute('aria-valuetext', `${v} %`);
            d.softBlur = v;
            shown.textContent = `${v} %`;
            /* THE CELL BENEATH, NOT THE INSET'S OWN (28.11.2026: „So
               richtig live geht der Schärfe-Stärke-Regler nicht"): an
               inset's soft ground lies on the picture it stands on and is
               drawn by that cell (layoutCell, the insets' loop) — laying
               out only the inset's cell left it as it was until the next
               whole drawing. */
            const own = cell && [...pageEl.querySelectorAll('.plate-cell')].find(e => e.cell === cell);
            const el = own?.parentElement?.closest('.plate-inset')?.closest('.plate-cell') ?? own;
            if (el) relayoutSoon(el, ctxNow());
            if (!cell && chosenDraft !== null) stripTileSync(chosenDraft);
            saveSync();
        });
        return line;
    }

    /**
     * „HINTERGRUND" OF WORDS AND DISTRIBUTIONS (01.01.2027): one square for
     * the paper from white to black, a slider for its grey under it — in place
     * of a white and a black square („fände ich auch eigentlich einen Regler
     * besser, der so zwischen weiß zu schwarz … den Hintergrund einstellt") —,
     * beside it „keiner" and „unscharf" where the thing lies on a picture.
     * The writing's colour is asked as under a photo's label: by itself the
     * one that reads better on the paper, or black, or white (inkRow). The
     * panel is not drawn anew while the slider moves, and no line of it comes
     * or goes: a scrollbar would take its width, and the slider jumped in the
     * hand.
     *
     * The square wears the paper's own grey, and on a thing without paper the
     * one it would get: the last one worked with, so a look at „unscharf" and
     * back loses nothing, and a second text takes over the first one's grey.
     */
    let paperLast = { ground: 'white' };
    const paperKeep = (d) => { paperLast = { ground: d.ground, shade: d.shade, shadeInk: d.shadeInk }; };
    /** `d`'s ground. Its grey and its ink go last, as the server writes them: the autosave compares the two as text (bare). */
    function paperSet(d, { ground, shade, shadeInk }) {
        delete d.shade;
        delete d.shadeInk;
        d.ground = ground;
        if (ground === 'grey') d.shade = shade;
        if (shadeInk && paperOf(d)) d.shadeInk = shadeInk;
    }
    function groundQuestion(cell, d, { none = false, soft = false, change = (fn) => fn() }) {
        // What fills a cell has no picture beneath: what it says of „keiner" or „unscharf" reads white (paperUnder).
        const paper = (none && d.ground === 'none') || (soft && d.ground === 'soft') ? null : paperUnder(d);
        if (paperOf(d)) paperKeep(d);
        const answers = [...(none ? [['none', t('keiner'), 'none']] : []), ['paper', t('weiß bis schwarz'), 'paper'], ...(soft ? [['soft', t('unscharf'), 'soft']] : [])];
        const box = choiceLine(t('Hintergrund'), answers.length > 1 ? answers : [], paper ? 'paper' : d.ground,
            v => change(() => paperSet(d, v === 'paper' ? paperLast : { ground: v })));
        const square = box.querySelector('.is-paper');
        if (square) square.style.background = paperOf(paperLast).fill;
        if (!paper) {
            if (d.ground === 'soft') box.append(strengthControl(cell, d));
            return box;
        }

        box.append(greyControl(cell, d, () => {
            paperKeep(d);
            if (square) square.style.background = paperOf(d).fill;
        }));
        // See-through only where a picture lies beneath: a tile and a distribution of its own stand on the page.
        if (none || soft) box.append(opacityControl(cell, d));
        const ink = inkRow(d.shadeInk ?? 'auto', (color) => {
            paperSet(d, { ground: paperOf(d) ? d.ground : 'white', shade: d.shade, shadeInk: color === 'auto' ? null : color });
            render();
        });
        ink.classList.add('plate-opacity');
        box.append(ink);
        return box;
    }

    function greyControl(cell, d, moved) {
        const line = document.createElement('div');
        line.className = 'plate-slider plate-opacity has-track is-grey';
        const caption = document.createElement('span');
        caption.textContent = t('Grauton');
        const slider = document.createElement('input');
        slider.type = 'range';
        slider.min = '0';
        slider.max = '100';
        slider.step = '5';
        slider.value = String(paperUnder(d).shade);
        slider.setAttribute('aria-label', t('Hintergrund, von weiß bis schwarz'));
        const shown = document.createElement('output');
        const say = () => {
            const { shade } = paperUnder(d);
            shown.textContent = shade === 0 ? t('weiß') : shade === 100 ? t('schwarz') : `${shade} %`;
            slider.setAttribute('aria-valuetext', shown.textContent);
        };
        say();
        line.append(caption, slider, shown);
        slider.addEventListener('input', () => {
            const shade = Number(slider.value);
            paperSet(d, { ground: shade === 0 ? 'white' : shade === 100 ? 'black' : 'grey', shade, shadeInk: d.shadeInk });
            say();
            moved();
            const el = cell && [...pageEl.querySelectorAll('.plate-cell')].find(e => e.cell === cell);
            if (el) relayoutSoon(el, ctxNow());
            if (!cell && chosenDraft !== null) stripTileSync(chosenDraft);
            saveSync();
        });
        return line;
    }

    function opacityControl(cell, d) {
        // In the background's group (choiceLine): a quiet caption in the slider's line, no heading of its own.
        const line = document.createElement('div');
        line.className = 'plate-slider plate-opacity';
        const caption = document.createElement('span');
        caption.textContent = t('Deckkraft');
        line.append(caption);
        const slider = document.createElement('input');
        slider.type = 'range';
        slider.min = '10';
        slider.max = '100';
        slider.step = '5';
        slider.value = String(d.groundOpacity ?? 100);
        slider.setAttribute('aria-label', t('Deckkraft des Hintergrunds'));
        const shown = document.createElement('output');
        shown.textContent = `${slider.value} %`;
        line.append(slider, shown);
        slider.addEventListener('input', () => {
            d.groundOpacity = Number(slider.value);
            shown.textContent = `${slider.value} %`;
            const el = cell && [...pageEl.querySelectorAll('.plate-cell')].find(e => e.cell === cell);
            if (el) relayoutSoon(el, ctxNow());
            if (!cell && chosenDraft !== null) stripTileSync(chosenDraft);
            saveSync();
        });
        return line;
    }

    /**
     * A QUESTION OF WHITE OR BLACK IN ONE LINE (20.11.2026, after
     * the ink: „Hintergrund weiß, schwarz. Auch ein Einzeiler draus machen.
     * Mit einem weißen und einem schwarzen Kästchen zum Wählen"). The
     * heading in its own weight, then a square per answer — the squares of
     * the ink (.plate-ink, writingControls), the colour itself the answer,
     * its word in the title. `answers` are [value, words, swatch], the
     * swatch 'white', 'black', 'paper' (the grey it stands for) or 'none' (crossed out).
     *
     * WORDS TOO (the same day: „Sortiere nach Länge, Breite, Q,
     * ein Einzeiler daraus. Linien zwischen den Ausschnitten … Rand außen
     * herum … ein Einzeiler"): an answer without a swatch is a small button
     * with its word in it, in the same line. The answers keep together: where
     * heading and answers do not fit the panel's width, the answers go under
     * the heading as one line — never „Länge Breite" beside it and „Q" alone
     * below.
     *
     * THE BACKGROUND AND ITS OPACITY ARE ONE GROUP (the same
     * day: „den Hintergrund und die Deckkraft immer optisch als eine Gruppe
     * zusammenfassen"): `extra`, the opacity's slider where there is one,
     * stands inside the group, right under the squares, instead of as a
     * question of its own with a heading of its own.
     *
     * EVERY CHOICE OF THE PANEL SINCE (the same day: „Ich will
     * einfach Platz sparen. Vieles geht als Einzeiler. Das Design ebenso
     * anpassen. Auch bei den Stellen, die ich jetzt noch nicht genannt
     * habe"): the old question() with one radio per line is gone. The
     * general tab's two choices (plate_window.php) are radios dressed the
     * same way, because their wiring reads the radios.
     */
    function choiceLine(text, answers, value, onPick, extra = null) {
        const box = document.createElement('div');
        box.className = 'field question plate-swatch-group';
        box.setAttribute('role', 'group');
        box.setAttribute('aria-label', text);
        const line = document.createElement('div');
        line.className = 'plate-swatch-question';
        const words = document.createElement('span');
        words.className = 'plate-question';
        words.textContent = text;
        const choices = document.createElement('span');
        choices.className = 'plate-choices';
        line.append(words, choices);
        box.append(line);
        for (const [v, name, swatch] of answers) {
            const b = document.createElement('button');
            b.type = 'button';
            b.className = swatch ? 'plate-ink is-' + swatch : 'plate-ink plate-word';
            b.classList.toggle('is-active', v === value);
            if (swatch) {
                b.title = name;
                b.setAttribute('aria-label', name);
            } else {
                b.textContent = name;
            }
            b.setAttribute('aria-pressed', String(v === value));
            b.addEventListener('click', () => { onPick(v); render(); });
            choices.append(b);
        }
        if (extra) box.append(extra);
        return box;
    }

    /**
     * THE FIND'S FACE (12.10.2026): the first plate's first page,
     * drawn into el at its width — in the Fundbrowser beside the texts, so
     * one sees the find while writing about it. False where the find has no
     * plate yet; the page then shows its Hauptmotiv instead. A click leads
     * into the plate, as a tile of the row does.
     */
    /* THE FACES AS THEY STAND, ONE PER PLATE: {el, width, p, mini}. One
       slot for „the face last drawn" was all there was until 20.12.2026 —
       and the overview draws a face for EVERY plate of the find, so with
       two plates only the second ever learned that its page had been
       laid; the first stayed drawn from its pictures. */
    const faces = new Map();
    /* WHAT IS HAPPENING TO A PLATE'S PAGE, written on its face while it
       does (26.12.2026: „Das zeigt noch einen alten Stand, obwohl die Tafel
       eigentlich viel weiter ist … Ich kann machen, was ich will"). Without
       it an old page looked like the last word. */
    const facesSaid = new Map();   // plate id -> the words
    function faceSay(id, text) {
        if (text === null) facesSaid.delete(id);
        else facesSaid.set(id, text);
        const el = faces.get(id)?.el;
        if (!el) return;
        let line = el.querySelector('.plate-face-said');
        if (text === null) {
            line?.remove();
            return;
        }
        if (!line) {
            line = document.createElement('span');
            line.className = 'plate-face-said';
            el.append(line);
        }
        line.textContent = text;
    }
    /* AN OLD PAGE STANDS FOUR SECONDS AT MOST (26.12.2026). Since 20.12. it
       stood until the new one was laid — and that took two minutes, or as
       long as something hung. After that the plate is drawn from its
       pictures, as it is now, and the page takes its place when it comes. */
    const FACE_OLD_MS = 4000;
    const facesOld = new Map();    // plate id -> since when its old page stands
    const facesFetched = new Set();   // addresses of kept pages that have come (faceSettle)
    /** The face drawn from the pictures while its page is on the way. */
    function faceMeanwhile(id) {
        const at = faces.get(id);
        if (at?.el.isConnected && !String(at.mini.shown).startsWith('live')) face(at.el, at.width, at.p, 'meanwhile');
    }
    /**
     * `live`: drawn from the pictures whatever is kept — 'final', the
     * fallback faceSettle falls to when no current page could be laid, or
     * 'meanwhile', while one is on its way.
     *
     * IN THE OVERVIEW STANDS THE KEPT PAGE, AND IT IS MADE EARLY
     * (20.12.2026: „teilweise wird mir aber auch in der Übersicht das
     * Original angezeigt, also … die Tafel mit ihren einzelnen Bildern
     * aufgebaut. In der Übersicht sollte eigentlich immer nur das JPEG
     * angezeigt werden. Deshalb ist es wichtig, dass das JPEG auch früh
     * gerendert wird. Also jedes Mal, wenn ich die Tafel verlasse oder …
     * wenn ich das in der Übersicht sehe"). Three things kept that from
     * holding, and each is mended here:
     *
     * THE PLATE OPEN IN THE EDITOR WAS NOBODY'S. In the Fundbrowser the
     * editor is a tab and stays open when one goes to the overview — no
     * close, so no page laid „at once when the editor closes"; and the
     * face left it alone as „the editor's". Its page came fifteen seconds
     * after the last save and the face was not told. Now the face asks
     * the editor to lay its pages at once (lay), and the tab's change
     * does too (finds.js, showTab).
     *
     * AN OLD PAGE WAS DRAWN OVER AT ONCE, from the pictures, for the
     * seconds the new one took. Where a new one can be laid from here
     * (canLay), the kept page stays meanwhile and the new one takes its
     * place; only when none came is the plate drawn from its pictures —
     * so the rule of 13.12.2026 holds, that an old page never stands for
     * good.
     *
     * ONLY THE LAST FACE WAS TOLD (faces, above).
     */
    function face(el, width, p = plates[0], live = false) {
        el.textContent = '';
        // The newest record of it — the caller may hold one from before a save (openPlate says why).
        if (p?.id) p = newestOf(p);
        if (!p?.layout.pages?.[0]) return false;
        const oldSince = facesOld.get(p.id) ?? performance.now();
        // Rendered by force: the old page is what the user wants gone — not a second of it.
        const patience = rendering === p.id ? 0 : FACE_OLD_MS - (performance.now() - oldSince);
        const mini = miniPage(el, p, width, picsFor(p), host.details(pointId), live, !live && canLay(p) && patience > 0);
        if (mini.old) {
            facesOld.set(p.id, oldSince);
            setTimeout(() => { if (faces.get(p.id)?.mini === mini) faceMeanwhile(p.id); }, patience);
        } else if (String(mini.shown).startsWith('kept:')) facesOld.delete(p.id);
        /* A page missing or old is drawn and laid down now, and the face
           shows it — the face AS IT STANDS THEN (faceSettle): the
           Fundbrowser draws its overview more than once while it loads,
           and the element of the first call is gone by the time the page
           is laid. */
        if (p.id) {
            faces.set(p.id, { el, width, p, mini });
            if (facesSaid.has(p.id)) faceSay(p.id, facesSaid.get(p.id));
        }
        if (!live && p.id) {
            (win.open && plate?.id === p.id ? lay() : imagesEnsure(p)).then(() => faceSettle(p.id), () => {});
        }
        /* Into the plate — where the host has a place for it (the Fundbrowser's
           tab), there. On the box and not the page: .plate-mini takes no
           pointer (plates.css), it is a picture of a page. */
        el.onclick = () => (host.showPlate ? host.showPlate(p) : openPlate(p));
        renderMenu(el, p);
        return true;
    }
    /** Whether a page of this plate can be laid down from here: one's own, at the desk, with a cloud. */
    const canLay = (p) => cloudReady && p?.may_edit === true && !!p.id && desk.matches;
    /**
     * A plate's face after its pages were laid, or could not be: drawn
     * again only where it would show something else — the page just laid
     * in place of the old one, the newer record, or, where no current page
     * came, the plate from its pictures. Asked by the face's own run and
     * by every run that lays pages (imagesDraw).
     */
    function faceSettle(id) {
        const at = faces.get(id);
        if (!at) return;
        if (!at.el.isConnected) {
            faces.delete(id);
            return;
        }
        // The face's record may be one fetched before the page was laid: it learns the page first.
        const q = newestOf(at.p);
        q.images = imagesOf(q);
        const kept = q.images.find(x => x.page === 1);
        const byKey = picsFor(q);
        const want = kept && keptCurrent(q, kept, byKey, host.details(pointId)) ? keptTag(kept) : 'live';
        if (want === at.mini.shown && q === at.p) return;
        /* THE NEW PAGE IS FETCHED FIRST, and takes the place once it can be
           drawn — until then what stands there stays (26.12.2026). Set at
           once, the face was a white sheet for as long as it was on its way. */
        const address = want === 'live' ? null : keptAddress(q, kept);
        if (address && want !== at.mini.shown && !facesFetched.has(address)) {
            const page = new Image();
            page.src = address;
            page.decode().catch(() => {}).then(() => {
                facesFetched.add(address);
                faceSettle(id);
            });
            return;
        }
        face(at.el, at.width, q, want === 'live' ? 'final' : false);
    }

    /**
     * THE PLATE IS LEFT WITHOUT BEING CLOSED — the Fundbrowser's tab
     * changes, or the overview shows the face of the plate standing in the
     * editor. What close() does for a window: what is unsaved goes now,
     * and the pages are laid down at once instead of at the fifteen
     * seconds' rest („jedes Mal, wenn ich die Tafel verlasse"). A page
     * whose hash is kept is still not drawn again (imagesDraw). Resolves
     * when every run is through.
     */
    async function lay() {
        if (!win.open || !editable || !plate) return;
        clearTimeout(autosaveTimer);
        if (dirty() && !await save()) return;
        while (imaging) await imaging;
        await imagesNow();
        while (imaging) await imaging;
    }

    /**
     * What the viewer may have changed since the page was drawn — a
     * measurement, a name, a scale —, read again: in the Fundbrowser the
     * viewer is another tab and never closes over the plate, so this is
     * asked when the tab „Tafeln" comes back into sight (viewPicture does
     * the same when the viewer closes over it).
     */
    function refresh() {
        if (!win.open) return;
        pics = picsFor(plate);
        values = host.details(pointId);
        stripDraw();
        render();
        imagesSoon();
        // Back in the tab after a while: saved elsewhere meanwhile, the newer version comes in (catchUp).
        catchUp();
    }

    return {
        show, face, openPlate, refresh, lay,
        /** Close the open plate, saving it; false when the user keeps it open over a failed save. */
        close,
        /** The find's plates as the server gave them. */
        list: () => plates,
        /** The plate open in the editor ({id: null} for a new one not yet saved), or null. */
        current: () => (win.open ? plate : null),
        /** Draw the row again — once the server has answered for this find:
            before that „no plate" is not known, and the row would offer to
            make one for a find that has it. The answer draws it anyway. */
        redraw: () => { if (pointId && answeredFor === pointId) drawRow(); },
    };
}

