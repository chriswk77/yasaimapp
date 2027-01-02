/**
 * THE PLATE'S ARITHMETIC — what the editor on the screen (plates.js) and
 * the page for the printer (plateprint.js) both draw from.
 *
 * ONE COPY FOR BOTH, on purpose: the printed page has to be the page one
 * laid out. A cutout, a scale bar or a line of details computed twice
 * would drift apart the first time one side is touched, and the drift
 * would show only on paper. So the pieces live here, and each side only
 * says WHERE it draws — into the DOM's pixels, or into the printed page's canvas.
 * Everything takes millimetres of A4 through `mm` (pixels per millimetre).
 */

import { t } from './i18n.js';
import { mediaLabel } from './media.js';
import { vocab, vocabStored, vocabShortens, plateWord, plateT } from './vocabulary.js';
import { iconHtml } from './icons.js';
import { developEmpty, developRenderer, geoSet, geoView, aiPatchesFor } from './develop.js';
import {
    measureRows, rowsMarked, valueLines, cystidStacked, cystidText, CYSTID_SHOWS, spreadText, plotSvg, plotPxPerUm, sporeDraw, sporeOrder, sporeAir, lengthStraight,
    partRows, partLines, curveSvg, lineDraw, partAir, partDirection, cropNames, cropRows, cropBlock, CROP_LAYER, countRows, countLines, countDraw, measureLabel, measureMark,
} from './measurestats.js';
import { seriesIn, seriesKey, seriesName, seriesSplit, seriesTicked, categoryOf, markWhole, markWord, nameWith } from './measureseries.js';

/* THE DETAILS A FIELD CAN SHOW, in the order they stand — the twin of
   PLATE_DETAILS in includes/plates.php, which drops any key it does not
   know. A function, so the labels are translated when they are read.
   A third word is what the plate prints where the tick's own would say
   too much: the place with land and state is still „Fundort" there
   (08.10.2026 — „mit dem Land zwei Buchstaben, dem Bundesland
   drei Buchstaben und danach die Gemeinde"). */
export function detailLabels(tr = t) {
    return [
        ['species', tr('Art')],
        ['number', tr('Fundnummer')],
        ['date', tr('Funddatum')],
        ['place', tr('Fundort')],
        ['place_full', tr('Fundort mit Land und Bundesland'), tr('Fundort')],
        /* The Ortslage stood here as a tick of its own from 27.11. to
           02.12.2026 and went with every other showing of it; a plate
           still carrying the key skips it (detailsRows asks `named`). */
        ['mtb', tr('MTB')],
        ['gps', tr('GPS')],
        ['elevation', tr('Höhe')],
        ['finder', tr('Finder')],
        ['determiner', tr('Bestimmer')],
        ['certainty', tr('Bestimmungssicherheit')],
        ['amount', tr('Anzahl / Menge')],
        ['substrate', tr('Substrat / Wirt')],
        ['vegetation', tr('Begleitvegetation')],
        ['odour', tr('Geruch')],
        ['taste', tr('Geschmack')],
        ['spore_print', tr('Sporenpulverfarbe'), tr('Sporenpulver')],
        ['voucher', tr('Beleg-Nr.')],
        ['remark', tr('Fundbeschreibung')],
        // The find's own note (08.11.2026: „bei Fundangaben noch die Notiz dazu").
        ['note', tr('Notiz')],
    ];
}

/* A SIGN FOR EACH DETAIL, the third answer to „Mit Bezeichnung davor"
   (09.11.2026: „Symbole. Wir haben wunderbare SVG-Symbole für
   all das. Die könnten wir dort auch einfach davor setzen"). The ones the
   Fundbrowser's head already uses for the same facts (finds.js,
   FACT_SIGNS: #, calendar, place, mountain, map, person), the rest from
   the same library. The species has none, as it has no label: its name
   is the heading. */
export const DETAIL_ICONS = {
    number: 'hash', date: 'calendar', place: 'place', place_full: 'place', mtb: 'map', gps: 'crosshair',
    elevation: 'mountain', finder: 'person', determiner: 'key', certainty: 'check', amount: 'bars',
    substrate: 'stack', vegetation: 'tree', voucher: 'label', remark: 'speech-bubble', note: 'sticky-note',
    odour: 'scent', taste: 'drop', spore_print: 'spore',
};

/** A Leerzeile among the details (detailsRows) — its key in d.fields, and the air it gives, in lines. */
export const DETAIL_GAP = 'gap';
export const GAP_LINES = .5;
/** …and in one line, the em spaces each Leerzeile adds between neighbours. */
export const GAP_EM = 1;

export const PT_MM = 25.4 / 72;
/** The size of the writing on a picture, in points: the cell's own (01.01.2027), else the one an older plate
 *  was given for all its pictures, else the account's text size. */
export const notePtOf = (cell, layout, style) => cell?.notePt ?? layout?.notePt ?? style?.plate?.text_pt ?? 10;
// The round lengths a bar may take, in µm (Reul's plates use 20 to 500).
export const NICE_UM = [1, 2, 5, 10, 20, 30, 50, 100, 200, 300, 500, 1000, 2000, 5000, 10000, 20000, 50000, 100000];
// The lengths a bar steps up through when its words outreach it (barGeometry): the usual ones and 15, 75 in every decade.
const STEP_UM = [...NICE_UM, 1.5, 7.5, 15, 75, 150, 750, 1500, 7500, 15000, 75000].sort((a, b) => a - b);
// The bar in millimetres of the page: distance to the cell's edge, line, label.
const BAR_EDGE = 2.6, BAR_THICK = .7, BAR_GAP = .6;
/* EIGHT POINTS, A SIZE A TEXT CAN HAVE (01.01.2027: „dass es aussieht, als wäre
   es in einer Zeile, wenn beide die gleiche Schriftgröße haben", and „Setze
   lieber auf 8"): a value or a detail set behind the label steps by whole
   points (plates.js, PT_STEPS). The 3 mm of before were 8.5 — none of them. */
const BAR_FONT = 8 * PT_MM;
/* UP AND DOWN CLOSER THAN SIDEWAYS (20.11.2026: „die
   horizontale Position gut. Die vertikale Position würde ich etwas näher
   an den Bildrand schieben. Da ist oft noch zu viel Platz"). Bar, medium
   and label keep 2.6 mm from the side and their lines stand 1.5 mm from the
   top or the bottom; a row's own strip for the bar shrinks with it.
   ON 01.01.2027 THEY STOOD AT 2.6 ALL ROUND for an hour, so that everything
   shared one margin: „diese 1,5 oben und unten, das hatte schon einen Sinn …
   bei den Labels ist das schön" — while a photo that close to the edge looks
   askew. So words have their margin and photos theirs, and where a text
   lands beside either, that neighbour says which (catchLine). */
const BAR_EDGE_Y = 1.5;
/** The distance from the cell's edge moved things snap to, in mm: everything from the sides, photos from the top and the bottom too (plates.js, snapLines). */
export const EDGE_MM = BAR_EDGE;
// Line heights of the page's type, as multiples of the size.
export const LINE_ITEM = 1.25, LINE_TILE = 1.3;
// A box with a ground keeps this much paper around its words (mm).
export const BOX_PAD_X = 1.4, BOX_PAD_Y = 1, TILE_PAD = 3;

/* --- The frame of what lies on a cell -------------------------------------- */
/* A FRAME LIES INSIDE ITS BOX (01.01.2027: „ob der Rahmen vielleicht irgendwie
   extra gerechnet wird" — it was). Until that day an inset's frame was drawn
   AROUND its box, and everything that lines up asks the box: a values text
   set flush with a framed photo stood a line's width inside its edge, two
   framed insets kept less air between them than a framed and a bare one, and
   the margin to the cell was short by the frame. Inside, the box is what one
   sees, with a frame or without („dass dieses Einrasten mit und ohne Rahmen
   funktioniert an gleicher Stelle") — and things that had caught on the box
   before stand right without being touched.
   The page's lines lend it width and colour. An inset on a page without lines
   has none; a TEXT's is ticked by hand (plates.js, off by default) and takes
   the fine line there, or the tick would do nothing. */
const FRAME_FINE = .6;
/** An inset's frame on this page: {w: in the page's units, color}. */
export const insetFrame = (layout, mm) => ({ w: (layout?.gutter ?? 0) * mm, color: layout?.gutterColor ?? '#ffffff' });
/** A text's. */
export const textFrame = (layout, mm) => ({ w: (layout?.gutter > 0 ? layout.gutter : FRAME_FINE) * mm, color: layout?.gutterColor ?? '#ffffff' });
/** What a frame `fw` wide takes of each side of a box in a cell W × H. NONE
 *  ON A SIDE THAT LIES ON THE CELL'S EDGE: the page's own line runs there,
 *  and the two together would be one line twice as thick. `share`: the part
 *  of it that lies inside where another thing is joined on (joinBoxes). */
export function frameSides(x, y, w, h, W, H, fw, mm, share = null) {
    const f = Math.min(fw, w / 4, h / 4), on = (gap, side) => (gap > .15 * mm ? f * (share?.[side] ?? 1) : 0);
    return { l: on(x, 'l'), t: on(y, 't'), r: on(W - x - w, 'r'), b: on(H - y - h, 'b') };
}
/** Where an inset's content stands, in the pixels of its cell W × H: its box
 *  less its frame, and how wide that frame is drawn around it (0: none).
 *  `joined`: what joinBoxes says of it, where other things lie beside it. */
export function insetContent(item, W, H, frame, mm, joined = null) {
    const at = joined?.l === undefined ? { l: item.x * W, t: item.y * H, r: (item.x + item.w) * W, b: (item.y + item.h) * H } : joined;
    const x = at.l, y = at.t, w = at.r - at.l, h = at.b - at.t;
    if (!(frame.w > 0) || item.frame === false) return { x, y, w, h, frame: 0 };
    const s = frameSides(x, y, w, h, W, H, frame.w, mm, joined?.share);
    return { x: x + s.l, y: y + s.t, w: w - s.l - s.r, h: h - s.t - s.b, frame: Math.min(frame.w, w / 4, h / 4) };
}
/** Whether a thing lying on a cell shows its box: an inset, and words on a ground or in a frame. */
export const isBoxed = (item) => item?.kind === 'inset' || (item?.ground ?? 'none') !== 'none' || item?.frame === true;
/**
 * THINGS SET EDGE TO EDGE SHARE ONE FRAME (01.01.2027: „dass sie klebend
 * aneinander einrasten … falls beide Bilder einen Rahmen haben, den Rahmen
 * teilen, dass er nicht doppelt so breit wirkt, sondern wie eine normale
 * Trennlinie"). `boxes` are what shows a box on one cell, in its pixels:
 * {l, t, r, b, rim: the width of its frame, 0 without, words: true for a text}.
 * Nothing is kept in the plate for it: whatever lies edge to edge is joined,
 * and pulled apart each has its own frame again.
 *
 * Returns the same boxes with each joined pair's edge on ONE place — two
 * photos without a frame would else let a hair of the picture beneath shine
 * through — and `share`, per side the part of its frame that lies inside its
 * own box: 1 all of it, as alone; .5 where the line stands on the common edge,
 * half on either side, so two photos of one size keep showing equally much;
 * 0 where the other, longer one's frame is the line — its edge runs on past
 * this one and must not step out there, other things are flush with it.
 * Both draw the whole line, one exactly over the other. `met`: what it
 * touches there, as the stretches [from, to] along that side (boxCorners).
 */
export function joinBoxes(boxes, mm) {
    const facing = { l: 'r', r: 'l', t: 'b', b: 't' }, sides = ['l', 't', 'r', 'b'];
    const span = (box, side) => (side === 'l' || side === 'r' ? [box.t, box.b] : [box.l, box.r]);
    // A text's width is measured by the editor and the print apart, and comes out a little different.
    const near = (a, o) => (a.words || o.words ? .5 : .15) * mm;
    const meets = boxes.map((a) => Object.fromEntries(sides.map((side) => [side, boxes.flatMap((o, j) => {
        if (o === a || Math.abs(o[facing[side]] - a[side]) > near(a, o)) return [];
        const [a0, a1] = span(a, side), [o0, o1] = span(o, side);
        return Math.min(a1, o1) - Math.max(a0, o0) > near(a, o) ? [j] : [];
    })])));
    const outruns = (a, o, side) => {
        const [a0, a1] = span(a, side), [o0, o1] = span(o, side), by = near(a, o);
        return a0 < o0 + by && a1 > o1 - by && a1 - a0 > o1 - o0 + by;
    };
    // Whose frame is the line: the one longer than all it meets there, or one that meets a thing without a frame.
    const leads = (i, side) => meets[i][side].some(j => !(boxes[j].rim > 0)) || meets[i][side].every(j => outruns(boxes[i], boxes[j], side));
    const out = boxes.map((a, i) => ({
        l: a.l, t: a.t, r: a.r, b: a.b,
        share: Object.fromEntries(sides.map((side) => [side, leads(i, side) ? 1 : meets[i][side].some(j => leads(j, facing[side])) ? 0 : .5])),
        met: Object.fromEntries(sides.map((side) => [side, meets[i][side].map(j => span(boxes[j], side))])),
    }));
    meets.forEach((on, i) => {
        for (const side of sides) for (const j of on[side]) if (j > i) out[j][facing[side]] = out[i][side];
    });
    return out;
}
/* --- Round corners ---------------------------------------------------------- */
/* A PLATE MAY WEAR ROUND CORNERS (01.01.2027, after a draft in the browser:
   „Das wäre schön, wenn man das bei allgemein einstellen könnte. Auch die
   Rundung"): `corner` on the layout, the radius in mm, one for the whole
   plate — its tiles, the insets and the texts that show a box. ABSENT WHERE
   IT IS SQUARE, so no page kept in the cloud counts as old for it
   (plates.js, pageHash).
   WHERE TWO THINGS TOUCH THEY STAY SQUARE. Four insets set edge to edge read
   as one block, and rounding each of them would tear four holes into it. The
   spores' cut-outs in a row stay square too: eight little round windows
   were restless in the draft.
   `cornerEdge` says what happens at the paper's edge. 'open', the default:
   round there too, but for the paper's own four corners — rounded they wore
   „runde schwarze Ecken" of a frame that is not there. 'margin': the cells
   stand off the edge by a line's width, so the line runs around the page,
   round all about. 'square': whatever touches the edge is square. All three
   stay to be switched („falls es mir dann doch nicht gefällt, kann ich hier
   umschalten"); a plate stored with the first day's 'round' is 'open'. */
export const pageEdgeOf = (layout) => (['margin', 'square'].includes(layout?.cornerEdge) ? layout.cornerEdge : 'open');
/** How far the page's cells stand off the paper's edge, in mm. A page without lines takes the fine one. */
export const pageMargin = (layout) => (layout?.corner > 0 && pageEdgeOf(layout) === 'margin' ? Math.max(layout.gutter ?? 0, FRAME_FINE) : 0);
/** The radius in a box w × h: no more than a third of its short side, or a flat footer would end in a half circle. */
const cornerIn = (layout, w, h, mm) => Math.max(0, Math.min((layout?.corner ?? 0) * mm, w / 3, h / 3));
/** Which of the paper's edges the page's tree lies on, and the i-th of a split's n parts of those the split lies on. */
export const PAGE_EDGES = { l: true, t: true, r: true, b: true };
export const kidEdges = (edges, dir, i, n) => (dir === 'row' ? { ...edges, l: edges.l && i === 0, r: edges.r && i === n - 1 }
    : { ...edges, t: edges.t && i === 0, b: edges.b && i === n - 1 });
/** A page's cell: its four radii, from the top left clockwise. */
export function cellCorners(layout, edges, w, h, mm) {
    const r = cornerIn(layout, w, h, mm), edge = pageEdgeOf(layout);
    const flat = { open: (a, b) => a && b, margin: () => false, square: (a, b) => a || b }[edge];
    const at = (a, b) => (flat(edges[a], edges[b]) ? 0 : r);
    return [at('l', 't'), at('r', 't'), at('r', 'b'), at('l', 'b')];
}
/** A thing lying on a cell W × H, `j` as joinBoxes gives it: square where a
 *  neighbour reaches the corner — or so near that the two would leave a notch
 *  between them — and on a side that lies on the cell's edge. */
export function boxCorners(layout, j, W, H, mm) {
    const w = j.r - j.l, h = j.b - j.t, r = cornerIn(layout, w, h, mm), rim = .15 * mm;
    if (!(r > 0)) return [0, 0, 0, 0];
    const edge = { l: j.l <= rim, t: j.t <= rim, r: W - j.r <= rim, b: H - j.b <= rim };
    const first = (side) => edge[side] || j.met[side].some(([from]) => from < (side === 'l' || side === 'r' ? j.t : j.l) + r);
    const last = (side) => edge[side] || j.met[side].some(([, to]) => to > (side === 'l' || side === 'r' ? j.b : j.r) - r);
    return [first('l') || first('t'), last('t') || first('r'), last('r') || last('b'), first('b') || last('l')].map(taken => (taken ? 0 : r));
}
/** The radii a frame `f` wide leaves inside: both arcs around one centre, the line as wide in the corner as on the side. */
export const cornersInside = (radii, f) => radii.map(r => Math.max(0, r - f));
/** A box with those corners as a path — for an SVG on the screen and a Path2D on the printed page alike. */
export function roundPath(x, y, w, h, [a, b, c, d]) {
    const arc = (r, px, py) => (r > 0 ? `A${r} ${r} 0 0 1 ${px} ${py}` : '');
    return `M${x + a} ${y}H${x + w - b}${arc(b, x + w, y + b)}V${y + h - c}${arc(c, x + w - c, y + h)}H${x + d}${arc(d, x, y + h - d)}V${y + a}${arc(a, x + a, y)}z`;
}
/** What of a text's frame lies outside its box: the other half of a line that stands on a common edge (frameSides gave the inner one). */
export const frameOut = (sides, share) => Object.fromEntries(Object.entries(sides).map(([side, v]) => [side, share?.[side] === .5 ? v : 0]));
/** A text's frame as a path to fill 'evenodd': `sides` what of it lies inside the box (frameSides), `f` the whole line's width. */
export function rimPath(x, y, w, h, radii, sides, f, share) {
    const o = frameOut(sides, share);
    return roundPath(x - o.l, y - o.t, w + o.l + o.r, h + o.t + o.b, radii)
        + roundPath(x + sides.l, y + sides.t, w - sides.l - sides.r, h - sides.t - sides.b, cornersInside(radii, Math.min(f, w / 4, h / 4)));
}
/** Its paper — under a frame only to the middle of the line, or white paper shows as a hair around a black frame's arc. */
export function paperPath(x, y, w, h, radii, sides = null) {
    if (!sides) return roundPath(x, y, w, h, radii);
    const s = Object.fromEntries(Object.entries(sides).map(([side, v]) => [side, v / 2]));
    return roundPath(x + s.l, y + s.t, w - s.l - s.r, h - s.t - s.b, cornersInside(radii, Math.max(...Object.values(s))));
}
/** An inset's box for joinBoxes, in the pixels of its cell. */
export const insetBoxOn = (item, W, H, frame) => ({
    l: item.x * W, t: item.y * H, r: (item.x + item.w) * W, b: (item.y + item.h) * H, rim: item.frame === false ? 0 : frame.w,
});
/** The paper around a text's words, [across, up and down]: none on no ground
 *  and without a frame. A frame stands in that paper, so the fine one moves
 *  nothing; only a broad one asks for more, or it would touch the words. */
export function itemPad(item, mm, frame) {
    if (item.ground === 'none' && !item.frame) return [0, 0];
    const rim = item.frame ? frame.w : 0;
    return [Math.max(BOX_PAD_X * mm, rim + .8 * mm), Math.max(BOX_PAD_Y * mm, rim + .4 * mm)];
}
/* THE AIR A LINE OF TYPE CARRIES over its capitals and under its feet, in
   ems: Arial stands 1.117 em high in its line, its capitals .716 over the
   foot .905 below the top. Words on no ground line up by what one sees of
   them (plates.js, seenIn) — by their box, a values text „flush" with a
   photo's edge stood .8 mm below it. */
export const typeAir = (line) => ({ t: (line - 1.117) / 2 + .189, b: (line - 1.117) / 2 + .212 });
/**
 * How far under its line's middle the foot of the type stands, in ems — of
 * any line height, and as the page sets it.
 *
 * EVERY WORD ON A CANVAS STANDS ON ITS FOOT (01.01.2027: „die Texte bitte
 * beim Export auch an[gleichen]"). Until then they were set by the canvas'
 * „middle", which is each browser's own idea of a middle: in Chrome all of
 * them came out .07 em higher than the page shows them — a quarter of a
 * millimetre at 11 pt, less for the labels' 8, so a value set on a label's
 * line stood beside it and no longer on it.
 */
export const TYPE_FOOT = (.905 - .212) / 2;
/** The air of the bar's, the medium's and the label's letters (plates.css: line-height 1.1). */
export const LABEL_AIR = typeAir(1.1);
/** Where the letters of such words stand, in mm from the cell's top and bottom:
 *  their capitals, their feet. A text catches on the same two lines, so it
 *  reads as one line with the label; the bar's line stands on the lower one
 *  (01.01.2027: „also auch die Label, Maßstabsbalken, Medium etc."). */
export const WORDS_EDGE = { t: BAR_EDGE_Y + LABEL_AIR.t * BAR_FONT, b: BAR_EDGE_Y + LABEL_AIR.b * BAR_FONT };
/**
 * The line a side at `v` catches on: the nearest of `lines` ({at, near?,
 * rim?}) within `reach`, or null.
 *
 * WHERE THE HAND CANNOT TELL TWO LINES APART, THE NEIGHBOUR DOES (01.01.2027:
 * „1,5 und 2,6 für Texte. Dass man einmal bündig zum Label stellt und einmal
 * bündig zu einem Bild, das da eventuell nebendran ist"). A label's foot and
 * a photo's edge lie half a millimetre apart, one pixel of the page on the
 * screen. Lines closer together than `twin` count as one place, and of them
 * the one of the thing standing nearest (`near`) is taken. Zoomed in they
 * part, and the hand chooses again. The cell's own edge (`rim`) is no twin of
 * anything: a thing pushed into the corner goes into the corner.
 */
export function catchLine(v, lines, reach, twin) {
    const off = (l) => Math.abs(l.at - v);
    let best = null;
    for (const l of lines) if (off(l) < (best ? off(best) : reach)) best = l;
    if (!best || best.rim) return best;
    const near = (l) => l.near ?? Infinity;
    return lines.filter(l => !l.rim && Math.abs(l.at - best.at) < twin)
        .reduce((a, l) => (near(l) < near(a) || (near(l) === near(a) && off(l) < off(a)) ? l : a), best);
}
/**
 * The lines a tile's own words have up and down: its middle, and of `lines`
 * only those at least `apart` from it.
 *
 * FIVE PLACES WITHIN THIRTY PIXELS ARE NO HELP (01.01.2027: „Der Text
 * rastet ständig irgendwo ein. Ich habe keine Ahnung, wo. Er flattert hin
 * und her"). In a footer at its smallest the two edges, the two margins and
 * the middle lay 3 to 6 px apart, each catching 6 px around: the words were
 * never free, and a hand going sideways took them from one to the next. The
 * edges are out altogether — bare words have no business touching one.
 * `first`: whether the middle goes before the margins it is that close to.
 * One line wants it; a list that nearly fills its tile begins at the top,
 * and there it is the middle that goes.
 */
export function besideMiddle(lines, middle, apart, first = true) {
    const margins = lines.filter(l => !l.rim), far = l => Math.abs(l.at - middle) >= apart, mid = { at: middle, near: 0, mid: true };
    return first ? [...margins.filter(far), mid] : margins.every(far) ? [...margins, mid] : margins;
}
/**
 * catchLine with a hand that shakes: the line `held` before goes on holding
 * until `v` is `hold` away from it, further than it caught. Caught and let
 * go at one and the same distance, a thing hops there with every tremor.
 */
export function catchHeld(held, v, lines, reach, twin, hold) {
    const same = held && lines.find(l => Math.abs(l.at - held.at) < .5 && !!l.mid === !!held.mid);
    return same && Math.abs(same.at - v) < hold ? same : catchLine(v, lines, reach, twin);
}
/**
 * WHAT LIES ON A CELL STAYS WHERE IT IS WHILE THE CELL'S EDGE IS PULLED
 * (02.01.2027: „beim Ändern der Größe der Mutterkachel passt sich momentan
 * sogar das Inlet an die neue Größe an, das ist oft hinderlich"). Place and
 * size are kept as shares of the cell, so without this a photo set into it
 * grew, shrank and wandered with every pull at the line between two cells.
 * Along one axis, in the page's pixels: the thing at `at`, `size` long and
 * never less than `least`, in a cell that now runs from `start` for `room`.
 * It gives way only to an edge that comes closer than its `gaps` [before,
 * after] — the margin, or less where it stood closer — and grows narrower
 * only where the cell has no room for it any more.
 * Returns {at, size}, at counted from the cell's start.
 */
export function stayPut({ at, size, least = 0, gaps: [before, after] }, start, room) {
    const long = Math.max(least, Math.min(size, Math.max(room * .2, room - before - after)));
    const slack = Math.max(0, room - long), both = before + after, k = both > slack && both > 0 ? slack / both : 1;
    const from = before * k;
    return { at: clamp(at - start, from, Math.max(from, slack - after * k)), size: long };
}
export const PAGE_FONT = 'Arial, Helvetica, sans-serif';

export const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
export const esc = (s) => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

/* --- Pictures: loading, shape, ink ---------------------------------------- */
const loaded = new Map();   // src -> {img, ready, failed, w, h, g, k}

/* A PICTURE THAT DID NOT COME IS ASKED FOR AGAIN (26.12.2026). „Failed" was
   kept for the page's whole life, and at the desk that is days: one hiccup
   of the cloud, and no page with that picture on it was rendered again
   until somebody loaded the application anew. Now it counts as failed for
   half a minute — so a drawing does not ask in a circle — and the next one
   after that tries again. */
const FAILED_FOR = 30000;
const failedLong = (e) => e?.failed === true && performance.now() - (e.failedAt ?? 0) > FAILED_FOR;

/** Forget what did not come, or has not come yet — whoever forces a drawing wants it asked for now (plates.js, plateRender). */
export function loadAnew() {
    for (const store of [loaded, developedStore]) {
        for (const [key, e] of store) if (!e.ready) store.delete(key);
    }
}

/** A picture by its address, loaded once for the whole page's life. */
export function load(src, onReady) {
    let e = loaded.get(src);
    if (failedLong(e)) e = undefined;
    if (!e) {
        e = { img: new Image(), ready: false, failed: false, waiters: [] };
        e.img.decoding = 'async';
        e.img.onload = () => {
            Object.assign(e, { ready: true, w: e.img.naturalWidth, h: e.img.naturalHeight });
            for (const waiter of e.waiters.splice(0)) waiter();
        };
        e.img.onerror = () => {
            e.failed = true;
            e.failedAt = performance.now();
            for (const waiter of e.waiters.splice(0)) waiter();
        };
        e.img.src = src;
        loaded.set(src, e);
    }
    if (!e.ready && !e.failed && onReady) e.waiters.push(onReady);
    return e;
}

/* THE PICTURE AS IT IS DEVELOPED (07.11.2026, after the
   viewer's „Bearbeiten": „mach jetzt die Tafeln"). A picture with settings
   (pic.develop, migration 0190) is rendered once through the viewer's own
   renderer (develop.js) and stands on the plate as an ordinary <img> from
   then on — the screen, the printed page, the PDF and the plate's JPEG
   all draw it, measure its ink and cut it as they did the original. One
   renderer for the page, one WebGL context; the result kept per picture
   AND settings, so a change in the viewer is a new entry and the old one
   simply goes unused. Where WebGL is missing, the original. */
let developer;   // {r, c} — undefined: not tried yet, null: no WebGL
function developerGet() {
    if (developer === undefined) {
        const c = document.createElement('canvas');
        const r = developRenderer(c);
        developer = r ? { r, c } : null;
    }
    return developer;
}

const unfilled = new WeakSet();   // developed images that lack a patch — kept by no store
/** Whether a developed image still lacks a patch. */
export const lacksPatch = (img) => unfilled.has(img);

/**
 * A loaded picture with settings laid over it, as a new <img> — null where
 * it cannot be rendered. `of` is the picture's key ('photo:12',
 * 'cloud:34'): the patches of its removed places are fetched first
 * (develop.js, aiPatchesFor); one rendered without them all is marked in
 * `unfilled`, so no store keeps it.
 */
export async function developImage(img, develop, of = null) {
    const complete = await aiPatchesFor(develop, of);
    const out = await new Promise((resolve) => {
        const d = developerGet();
        if (!d || !d.r.setImage(img)) return resolve(null);
        d.r.render(develop);
        // toBlob takes the canvas as it is now: the next picture may render the moment this returns.
        d.c.toBlob((blob) => {
            if (!blob) return resolve(null);
            const out = new Image();
            out.decoding = 'async';
            out.onload = () => resolve(out);
            out.onerror = () => resolve(null);
            out.src = URL.createObjectURL(blob);
        }, 'image/jpeg', .94);
    });
    if (out && !complete) unfilled.add(out);
    return out;
}

const developedStore = new Map();   // src + settings -> {img, ready, failed, w, h, waiters}

/**
 * A PICTURE RECORD AS ITS VIEW (stage 2, 07.11.2026): turned and cut as its
 * development says, the record speaks in the VIEW's pixels from here on —
 * its size, its measures' points (and a text's or box's turn), its scale's
 * reference width — so every part of the plate that places, scales and
 * labels a picture works on as before, on the picture one sees. The
 * picture's own pixels come turned and cut from loadFor() (develop.js
 * renders the view). Untouched where it is neither turned nor cut, or its
 * size is not known.
 */
export function picView(pic) {
    if (!geoSet(pic?.develop) || !(pic.w > 0 && pic.h > 0)) return pic;
    const W = pic.w, H = pic.h;
    const view = geoView(pic.develop, W, H);
    const measures = (pic.measures ?? []).map((m) => {
        const width = m.width || W;
        const f = W / width;
        const out = { ...m, width: view.cw };
        if (Array.isArray(m.points)) out.points = m.points.map(([x, y]) => view.toView([x * f, y * f]));
        /* A SECTOR'S COUNTED POINTS stand in the picture's pixels like its
           taps and go along; its slice lives in the cap's own angles, which
           a mirror reads the other way round (measurestats.js, sectorShape:
           the short axis turns to the other side). */
        if (m.type === 'sector') {
            for (const key of ['count', 'lamellulae']) {
                if (Array.isArray(m[key])) out[key] = m[key].map(([x, y]) => view.toView([x * f, y * f]));
            }
            /* …AND SO DO ITS STEM AND ITS RIM (29.12.2026, found while a
               photo's export learned to draw sectors): the stem is a point
               of the picture, the rim's ends are angles as the slice's. Left
               out, an oyster mushroom's slice on a cut picture ran together
               somewhere outside its cap. */
            if (Array.isArray(m.stem) && m.stem.length === 2) out.stem = view.toView([m.stem[0] * f, m.stem[1] * f]);
            if (view.fx * view.fy < 0) {
                for (const key of ['arc', 'rim']) if (Array.isArray(m[key])) out[key] = m[key].map((v) => -v);
            }
        }
        if (m.size != null) out.size = m.size * f;
        /* A mirrored picture turns a word's angle backwards: the plate
           writes it readable at the place the mirror puts it, as the photo
           window does (photowindow.js, viewUnmirror; 09.11.2026). */
        if (m.angle != null || m.type === 'text' || m.type === 'box') out.angle = (m.angle ?? 0) * view.fx * view.fy + view.R;
        viewOrigins.set(out, { m, view, f });
        return out;
    });
    const sc = pic.scale;
    const scale = sc ? { ...sc, width: (sc.width ?? W) * view.cw / W } : sc;
    /* fullW: THE WHOLE PICTURE'S WIDTH in the view's units
       (15.11.2026: on a cut picture the plate's arrow stood thin beside its
       big words, in the viewer it was thick). An arrow's strength is
       thousandths of the WHOLE picture's width — the viewer draws in the
       original's pixels — and the view is only the cut; reckoned against
       the cut's width, the arrow shrank by the share cut away while its
       words, sized in pixels, kept theirs (plateannot.js, noteShapes). */
    const out = { ...pic, w: Math.round(view.cw), h: Math.round(view.ch), measures, scale, fullW: W };
    viewPictures.set(out, pic);
    return out;
}

/* THE WAY BACK, for writing changed on a plate (plates.js, noteDrag —
   moved since 30.10.2026, shaped since 15.11.2026). A cut picture's view
   carries COPIES of its measures, in the view's pixels; what the plate
   changes there has to reach the picture's own measure, in its own
   pixels, or the save would store the view's numbers and the arrow would
   stand elsewhere in the viewer. Keyed weakly: a view drawn anew makes new
   copies, the old ones go with it. */
const viewOrigins = new WeakMap();   // view's measure -> {m, view, f}
const viewPictures = new WeakMap();  // view's picture -> the picture record

/** The picture record behind a plate's picture — itself where it was not cut. */
export function pictureOf(pic) {
    return viewPictures.get(pic) ?? pic;
}

/** A view's measure written back into the picture's own — places, size,
 *  strength. Nothing to do where the picture was not cut (it IS its own). */
export function measureBack(out) {
    const origin = viewOrigins.get(out);
    if (!origin) return;
    const { m, view, f } = origin;
    if (Array.isArray(out.points)) {
        m.points = out.points.map((p) => view.toNat(p)).map(([x, y]) => [Math.round(x / f * 10) / 10, Math.round(y / f * 10) / 10]);
    }
    if (out.size != null) m.size = Math.round(out.size / f * 10) / 10;
    if (out.weight != null) m.weight = out.weight;
}

/** load() for a picture record — its development laid over it where it has one. */
export function loadFor(pic, src, onReady) {
    if (developEmpty(pic?.develop)) return load(src, onReady);
    const key = src + '#' + JSON.stringify(pic.develop);
    let e = developedStore.get(key);
    if (failedLong(e)) e = undefined;
    if (!e) {
        e = { img: null, ready: false, failed: false, waiters: [] };
        developedStore.set(key, e);
        const done = () => { for (const waiter of e.waiters.splice(0)) waiter(); };
        const make = async () => {
            const base = load(src);
            if (base.failed) {
                e.failed = true;
                e.failedAt = performance.now();
                return done();
            }
            const out = await developImage(base.img, pic.develop, pic.key);
            Object.assign(e, out
                ? { img: out, ready: true, w: out.naturalWidth, h: out.naturalHeight }
                : { img: base.img, ready: true, w: base.w, h: base.h });
            // A removed place whose patch did not come: shown so for now, not kept — the next drawing asks again.
            if (out && unfilled.has(out)) developedStore.delete(key);
            done();
        };
        const base = load(src, make);
        if (base.ready || base.failed) make();
    }
    if (!e.ready && !e.failed && onReady) e.waiters.push(onReady);
    return e;
}

/** loadFor(), awaited. */
export function loadForDone(pic, src) {
    return new Promise((resolve) => {
        const e = loadFor(pic, src, () => resolve(e));
        if (e.ready || e.failed) resolve(e);
    });
}

/** The same, awaited — for the printed page, which draws once it is all there. */
export function loadDone(src) {
    return new Promise((resolve) => {
        const e = load(src, () => resolve(e));
        if (e.ready || e.failed) resolve(e);
    });
}

/** Width over height — from the stored size, else from the loaded file. */
export function aspectOf(pic, e) {
    if (pic.w > 0 && pic.h > 0) return pic.w / pic.h;
    if (e?.ready && e.h > 0) return e.w / e.h;
    return 4 / 3;
}

/**
 * Black or white for a spot of a picture — whichever stands out more.
 * The mean RELATIVE luminance decides (above 0.179 black has the larger
 * contrast): the draft first averaged plain brightness against 150, and a
 * bar over a light ground with one dark spore beside it came out white.
 * A picture that cannot be read (a foreign origin taints the canvas)
 * gets white, the way Reul wrote on most micrographs' dark corners.
 * Coordinates are pixels of the loaded file.
 */
export function inkAt(e, x0, y0, x1, y1) {
    if (!e?.ready) return '#fff';
    try {
        if (!e.g) {
            const c = document.createElement('canvas');
            c.width = 64;
            c.height = Math.max(1, Math.round(64 * e.h / e.w));
            e.g = c.getContext('2d', { willReadFrequently: true });
            e.g.drawImage(e.img, 0, 0, c.width, c.height);
            e.k = c.width / e.w;
            e.cw = c.width; e.ch = c.height;
        }
        const a = clamp(Math.floor(Math.min(x0, x1) * e.k), 0, e.cw - 1);
        const b = clamp(Math.floor(Math.min(y0, y1) * e.k), 0, e.ch - 1);
        const w = clamp(Math.ceil(Math.abs(x1 - x0) * e.k), 1, e.cw - a);
        const h = clamp(Math.ceil(Math.abs(y1 - y0) * e.k), 1, e.ch - b);
        return inkOf(e.g.getImageData(a, b, w, h).data);
    } catch {
        return '#fff';
    }
}
/** Black or white for pixels already read — inkAt's measure. */
function inkOf(d) {
    const lin = v => ((v /= 255) <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4);
    let sum = 0;
    for (let i = 0; i < d.length; i += 4) sum += .2126 * lin(d[i]) + .7152 * lin(d[i + 1]) + .0722 * lin(d[i + 2]);
    return sum / (d.length / 4) > .179 ? '#000' : '#fff';
}

/**
 * inkAt for a spot of a canvas already drawn — where the bar lies over a
 * row's frames, which are many pictures cut and scaled into one canvas.
 * Coordinates in the context's current space (its transform is undone
 * here, so a translated or dpr-scaled context reads the right pixels).
 */
export function inkOnCanvas(ctx, x0, y0, x1, y1) {
    try {
        const m = ctx.getTransform();
        const c = ctx.canvas;
        const a = clamp(Math.floor(Math.min(x0, x1) * m.a + m.e), 0, c.width - 1);
        const b = clamp(Math.floor(Math.min(y0, y1) * m.d + m.f), 0, c.height - 1);
        const w = clamp(Math.ceil(Math.abs(x1 - x0) * m.a), 1, c.width - a);
        const h = clamp(Math.ceil(Math.abs(y1 - y0) * m.d), 1, c.height - b);
        return inkOf(ctx.getImageData(a, b, w, h).data);
    } catch {
        return '#fff';
    }
}

/**
 * µm per DRAWN pixel of a picture drawn `pw` pixels wide, or null
 * without a calibration. The calibration line was drawn on an image
 * scale.width pixels wide (migration 0090; absent on the first day's,
 * which were drawn on the stored size) — the same chain as photoUmPerPx
 * in photowindow.js, only towards the plate's pixels.
 */
export function umPerShownPx(pic, pw, e) {
    const sc = pic.scale;
    if (!sc?.line || !(sc.um > 0) || !(pw > 0)) return null;
    const [a, b] = sc.line;
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const ref = sc.width ?? (pic.w > 0 ? pic.w : e?.w);
    if (!len || !ref) return null;
    return sc.um / len * ref / pw;
}

/** The cutout's geometry in a cell W × H — never written back while drawing. */
export function cutout(cell, W, H, aspect) {
    const pw = Math.max(W, H * aspect) * cell.z;
    const ph = pw / aspect;
    const cx = clamp(cell.cx, W / (2 * pw), 1 - W / (2 * pw));
    const cy = clamp(cell.cy, H / (2 * ph), 1 - H / (2 * ph));
    return { W, H, pw, ph, cx, cy, left: W / 2 - cx * pw, top: H / 2 - cy * ph };
}

/**
 * THE BAR: a round length near a fifth of the cell's width, in the
 * corner the cell asks for. Null where there is none to draw.
 * @returns {?{x, y, len, label, font, thick, gap, boxH}} cell pixels
 */
export function barGeometry(cell, W, H, mm, umPx, share = .2) {
    if (umPx === null || cell.bar === 'off') return null;
    const font = BAR_FONT * mm, thick = Math.max(1, BAR_THICK * mm), gap = BAR_GAP * mm;
    const want = share * W * umPx;
    let um = NICE_UM.filter(n => n <= want).pop() ?? NICE_UM[0];
    /* THE LINE IS NEVER SHORTER THAN ITS WORDS (22.11.2026: „dass der
       Strich kürzer ist als der Text oben drüber. Das darf nicht sein. Der
       Strich muss immer länger sein als die Textlänge oben drüber,
       inklusive Einheit"). At a high magnification a fifth of the cell is
       a few µm, and „2 µm" stood wider than its own line. The length then
       steps up the round lengths until the line outreaches its words by a
       tenth — as far as the cell has room; only where even that does not
       fit does the largest that fits stand.
       THE STEP UP TAKES THE UNUSUAL LENGTHS TOO (the same day: „Dann nimm
       zur Not unten unübliche Maße wie 15 … Also 5 10 15, 20, 30, 50, 75,
       100"): from 10 straight to 20 doubles the line where half as much
       more would do. Only here, „zur Not" — a bar that fits as it is keeps
       the usual lengths (NICE_UM). */
    const wordsW = (n) => mediaCanvas().measureText(barText(n)).width * font / 100;
    const room = W - 2 * BAR_EDGE * mm;
    if (um / umPx < wordsW(um) * 1.1) {
        const enough = STEP_UM.find(n => n > um && n / umPx >= wordsW(n) * 1.1);
        if (enough !== undefined && enough / umPx <= room) um = enough;
        else um = STEP_UM.filter(n => n >= um && n / umPx <= room).pop() ?? um;
    }
    const len = um / umPx;
    const boxH = font * 1.15 + gap + thick, edge = BAR_EDGE * mm;
    return {
        x: cell.bar.endsWith('r') ? W - edge - len : edge,
        y: cell.bar.startsWith('b') ? H - WORDS_EDGE.b * mm - boxH : BAR_EDGE_Y * mm,
        len, font, thick, gap, boxH,
        label: barText(um),
    };
}
/** A bar's words: µm, from a millimetre on mm (a no-break space before the unit, a decimal comma — 1,5 µm). */
const barText = (um) => (um >= 1000 ? `${String(um / 1000).replace('.', ',')} mm` : `${String(um).replace('.', ',')} µm`);

/**
 * THE MEDIUM ON THE PICTURE (06.11.2026: „das Medium dann
 * nachträglich einblenden … ähnlich wie den Maßstab in irgendeinem Eck",
 * „mit dem Kürzel"): the short labels of the media the picture lay in
 * („KOH 3 % + KR H₂O", media.js, mediaLabel), in the corner the cell asks
 * for (cell.med, off until asked) — in the bar's letters and the bar's ink.
 * Sharing the bar's corner it stands beside the bar's edge, above or below
 * it, never over it. Null where there is none to draw.
 * @returns {?{x, y, w, h, font, label}} cell pixels, x/y the top left
 */
export function mediaGeometry(cell, W, H, mm, label, bar) {
    if (!label || !cell.med || cell.med === 'off') return null;
    const font = BAR_FONT * mm, edge = BAR_EDGE * mm, edgeY = BAR_EDGE_Y * mm, h = font * 1.1;
    const w = mediaCanvas().measureText(label).width * font / 100;
    const bottom = cell.med.startsWith('b');
    let y = bottom ? H - edgeY - h : edgeY;
    /* BEYOND THE BAR AS IT STANDS, not as a picture's would: a row's bar
       over its pictures lies in a frame, a little in from the cell's edge
       (rowBarOver). On a picture both come to the same place. */
    if (bar && cell.bar === cell.med) y = bottom ? bar.y - font * .5 - h : bar.y + bar.boxH + font * .5;
    return { x: cell.med.endsWith('r') ? W - edge - w : edge, y, w, h, font, label };
}
/**
 * THE PICTURE'S LABEL ON THE PICTURE (08.11.2026: „eine dritte
 * Option … das Label. Also zum Beispiel Sporen oder Chalocystiden etc. Bei
 * den Cystiden haben wir ja sogar noch eine Unteroption … All das könnte
 * man mit anzeigen, dann braucht man das nicht als Text einfügen"). Its
 * name (the Motivname), and the series of its measures the cell ticked.
 * WITHOUT BRACKETS SINCE 29.12.2026 („Ich würde versuchen, dass … es
 * aussieht wie ein zusammenhängendes Label"): a series has a whole name,
 * and where it says what the picture's name says — „Spores without
 * Perispor" on a picture called „Spores" — it stands in its place
 * (labelJoined). Empty where the picture has no name.
 */
/* THE LABEL WRITTEN OUT OR SHORT (22.11.2026: „Wenn mir in der Tafel
   das Label HDS angezeigt wird, kürze ich das ja absichtlich ab … dass mir
   momentan dort HDS in Klammern Hut-Deckschicht dasteht, ist quasi genau
   das Gegenteil … Ebenso … Cheilo, Kaulo, Pileo und Pleuro … für das
   Label jeweils noch eine Kurzform anbieten"). The picture name
   „HDS (Hutdeckschicht)" carries both forms so the chooser explains
   itself; on a plate it is ONE of them. A tick „abgekürzt" under the
   label, as under the medium (cell.labelShort). SINCE 23.11.2026 THE
   FORMS ARE THE INTERNATIONAL ONES (vocabulary.js): „Cheilocystidia" or
   „Cheilo", and „Pileipellis" without a short form — „HDS" was the short
   form of a German word. A name the table does not know stands as typed. */
/** Whether a name has a short form to offer. */
export const labelShortens = (name) => vocabShortens(name);
/** A name as the label writes it: international, short where the cell asks and a short form exists. */
export function labelWord(name, short) {
    return plateWord(name, short);
}

/** The question mark of a doubtful picture (cell.labelDoubt, 04.12.2026) — last, after the series. */
const labelDoubted = (text, cell) => (cell.labelDoubt ? `${text}?` : text);

export function pictureLabel(pic, cell) {
    const name = labelWord(pic?.title, cell.labelShort);
    if (!name) return '';
    const marks = pictureMarks(pic).filter(mark => (cell.labelMarks ?? []).includes(mark));
    // Asci measured on a picture of spores do not take its name away.
    const here = (mark) => (pic.measures ?? []).some(m => m.mark?.trim() === mark && categoryOf(measureLabel(m)) === categoryOf(vocabStored(pic.title)));
    return labelDoubted(labelJoined(name, pic.title, marks, here), cell);
}

/**
 * A name and the series ticked beside it as one label. An addition of before
 * runs on from the name, a further one after a comma. A whole name takes the
 * name's place where that only says the category („Spores"), or where it
 * begins with it; beside any other („Hymenium") it stands after a comma.
 * `same`: is this series one of what the name says?
 */
function labelJoined(name, stored, marks, same = () => true) {
    const added = marks.filter(m => !markWhole(m)), named = marks.filter(markWhole), whole = named.map(m => markWord(m));
    const kind = vocabStored(stored);
    const says = named.every(same) && (categoryOf(kind) === kind
        || whole.every(w => [name, vocab(stored)].some(n => w.toLowerCase().startsWith(n.toLowerCase() + ' '))));
    const head = added.length > 0 ? [nameWith(name, added[0]), ...added.slice(1).map(m => markWord(m))] : whole.length > 0 && says ? [] : [name];
    return [...head, ...whole].join(', ');
}

/** The marks the picture's measures carry — the names of their series —, in
 *  the order they were first given; not the one the picture is called by itself. */
export function pictureMarks(pic) {
    return [...new Set((pic?.measures ?? []).map(m => (typeof m.mark === 'string' ? m.mark.trim() : '')).filter(Boolean))]
        .filter(mark => markWord(mark) !== vocab(pic?.title ?? ''));
}

/**
 * A ROW'S MEDIUM AND LABEL (09.11.2026: „bei einer Reihe …
 * auch Medium anzeigen lassen und das Label und wenn es eine Messung
 * ist, die noch ein weiteres Unterlabel hat, wie zum Beispiel
 * Chrysozystide, oder Ornament"). A row gathers measures from many
 * pictures, so its medium is THEIRS: one label where they agree, joined
 * where they lay in different ones — a row must not claim KOH for a
 * spore that was measured in water. Its label is the layer's name — or a
 * cutout row's own —, and behind it what the row narrows to: the part it
 * shows („Spores · Ornament"), or the series of its measures, each a tick
 * of its own and joined as on a picture (labelJoined).
 */
export function rowMediaLabel(rows, full) {
    return [...new Set(rows.map(r => mediaLabel(r.obj?.media, full)).filter(Boolean))].join(' / ');
}
/** What may stand behind a row's name: its series where that is an addition of before, its part, or its rows' series. */
export function rowLabelSubs(d, rows) {
    if (typeof d.crop === 'string') return [];
    const own = typeof d.mark === 'string' && d.mark !== '' && !markWhole(d.mark) ? [d.mark] : [];
    if (typeof d.part === 'string' && d.part !== '') return [...own, d.part];
    return typeof d.mark === 'string' ? own : [...new Set(rows.map(r => (typeof r.mark === 'string' ? r.mark.trim() : '')).filter(Boolean))];
}
/** The word a row is called by, as stored: a series with a whole name of its own („Lamprocystidia") by that, any other by its layer. */
export const rowWord = (d) => (typeof d.mark === 'string' && markWhole(d.mark) ? d.mark.slice(1) : d.layer);
/** The row's name as the cell shows it, with the ticked subs behind it. */
export function rowLabel(d, rows, cell) {
    const name = typeof d.crop === 'string' ? blockName(d, plateT, w => plateWord(w, cell.labelShort)) : labelWord(rowWord(d), cell.labelShort);
    if (!name) return '';
    const subs = rowLabelSubs(d, rows).filter(sub => (cell.labelMarks ?? []).includes(sub));
    const part = typeof d.part === 'string' && subs.includes(d.part) ? ` · ${vocab(d.part)}` : '';
    return labelDoubted(labelJoined(name, rowWord(d), part === '' ? subs : subs.filter(s => s !== d.part)) + part, cell);
}

/**
 * Where the label stands: in its corner (cell.label), in the bar's
 * letters like the medium. Sharing a corner, the three stack away from
 * the edge — the bar at the edge, the medium beside it, the label beyond
 * both — so none lies over another.
 * @returns {?{x, y, w, h, font, label}} cell pixels, as mediaGeometry's
 */
export function labelGeometry(cell, W, H, mm, label, bar, med) {
    if (!label || !cell.label || cell.label === 'off') return null;
    const font = BAR_FONT * mm, edge = BAR_EDGE * mm, edgeY = BAR_EDGE_Y * mm, h = font * 1.1;
    const w = mediaCanvas().measureText(label).width * font / 100;
    const bottom = cell.label.startsWith('b');
    let y = bottom ? H - edgeY - h : edgeY;
    // Beyond what shares the corner, the medium being already beyond the bar.
    if (bar && cell.bar === cell.label) y = bottom ? bar.y - font * .5 - h : bar.y + bar.boxH + font * .5;
    if (med && cell.med === cell.label) y = bottom ? med.y - font * .25 - h : med.y + med.h + font * .25;
    return { x: cell.label.endsWith('r') ? W - edge - w : edge, y, w, h, font, label };
}

/**
 * WHOSE PHOTO IT IS (28.12.2026: „bei Fremdfotos eben den Fotografen mit
 * erwähnen … so ähnlich wie wir das mit Label, Maßstab und Medium machen,
 * dass man quasi eine Ecke aussuchen kann"). A fourth piece of writing in a
 * corner (cell.credit), with the same ink, soft ground and stacking as the
 * other three: „© Ben Beispiel", the sign and the whole name, as the photo
 * window writes it under every picture. The whole name and not the short
 * one of names.js — a plate is printed and handed on, and „© Ben" credits
 * nobody there.
 *
 * FOREIGN IS MEASURED AGAINST WHOEVER MADE THE PLATE, not against whoever
 * looks at it: seen by Ben himself, Anna's plate still has to say that this
 * one photo is Ben's — and the page kept in the cloud is one for all
 * (plates.js, pageHash). So each plate reads its pictures with its own
 * maker in hand (plates.js, picsFor). By the account where it is known, by
 * the name where the upload named somebody („Wer hat dieses Foto gemacht?").
 *
 * AN E-MAIL ADDRESS IS NEVER WRITTEN ON A PLATE. Whoever gave no name goes
 * by his address elsewhere (auth.php, sql_display_name); here it would go
 * out with the printed page.
 *
 * @param {{author: ?string, author_id: ?number}} pic  as the host hands it
 * @param {{id: ?number, name: ?string}} maker  the plate's
 * @returns {{author: ?string, credit: boolean}}
 */
export function creditOf(pic, maker) {
    const author = String(pic?.author ?? '').trim();
    if (author === '' || author.includes('@')) return { author: null, credit: false };
    const own = pic.author_id != null && maker?.id != null ? pic.author_id === maker.id : author === String(maker?.name ?? '').trim();
    return { author, credit: !own };
}
/** What stands in the picture's corner — '' under the maker's own. */
export const pictureCredit = (pic) => (pic?.credit === true && pic.author ? `© ${pic.author}` : '');
/** A row's: once one of its photos is somebody else's, everybody it shows — naming only him would give him the others' too. */
export function rowCredit(rows) {
    if (!rows.some(r => r.obj?.credit === true)) return '';
    return '© ' + [...new Set(rows.map(r => r.obj?.author).filter(Boolean))].join(', ');
}
/** Where the photographer stands: in his corner (cell.credit), beyond bar, medium and label where they share it. */
export function creditGeometry(cell, W, H, mm, text, bar, med, label) {
    if (!text || !cell.credit || cell.credit === 'off') return null;
    const font = BAR_FONT * mm, edge = BAR_EDGE * mm, edgeY = BAR_EDGE_Y * mm, h = font * 1.1;
    const w = mediaCanvas().measureText(text).width * font / 100;
    const bottom = cell.credit.startsWith('b');
    let y = bottom ? H - edgeY - h : edgeY;
    if (bar && cell.bar === cell.credit) y = bottom ? bar.y - font * .5 - h : bar.y + bar.boxH + font * .5;
    for (const [there, corner] of [[med, cell.med], [label, cell.label]]) {
        if (there && corner === cell.credit) y = bottom ? there.y - font * .25 - h : there.y + there.h + font * .25;
    }
    return { x: cell.credit.endsWith('r') ? W - edge - w : edge, y, w, h, font, label: text };
}

// Measured at 100 px and scaled — one context, the page's letters.
let mediaMeasure = null;
function mediaCanvas() {
    if (!mediaMeasure) {
        mediaMeasure = document.createElement('canvas').getContext('2d');
        mediaMeasure.font = `400 100px ${PAGE_FONT}`;
    }
    return mediaMeasure;
}

/**
 * The details' lines, from the find's values: rows of runs, each run
 * {s, bold, italic}. A detail the find does not carry is left out, not
 * printed as an empty „Finder:".
 */
export function detailsRows(d, values) {
    /* IN ONE LINE THE WEIGHT TURNS ROUND (06.10.2026: „die
       Bezeichner an sich normal und die Werte fett … jedenfalls, wenn wir
       das Ganze in einer Zeile darstellen"): in a long line the eye looks
       for the values, and bold labels between them read as a list of
       headings. Under one another the bold label still heads its line. */
    const oneLine = d.flow === 'one';
    const rows = [];
    /* IN THE ORDER THE FIELD KEEPS (09.11.2026: „dass man die
       Reihenfolge sortieren kann … per Drag and Drop"): d.fields is the
       order, set by dragging in the panel — no longer the list's. */
    // The words the PLATE prints — in English (plateT), as its other labels.
    const named = new Map(detailLabels(plateT).map(([key, label, printed = label]) => [key, printed]));
    /* THE LEERZEILE IS THE PERSON'S OWN (09.11.2026: „so etwas
       wie eine Leerzeile … die man schieben kann … hinzufügen kann, um
       genau so etwas zu gestalten. Dann bräuchtest du es nicht automatisch
       machen"). DETAIL_GAP stands in d.fields like a detail, as often as
       wanted; each one gives the next row half a line of air (GAP_LINES —
       the air that stood under the species by itself for an hour and that
       he kept). IN ONE LINE IT STAYS ONE LINE (the same evening: „nicht
       gemeint eine wirkliche Leerzeile … sondern den Abstand zu den
       Nachbarn vergrößern, in der Zeile"): there the Leerzeilen widen the
       space to the next detail instead of its „ · " — GAP_EM em per
       Leerzeile and one more, plain space without the dot, so the line
       falls into groups. A Leerzeile at the very start or end has nothing
       to part and is left out. */
    let air = 0;
    for (const key of d.fields) {
        if (key === DETAIL_GAP) {
            air += GAP_LINES;
            continue;
        }
        if (!named.has(key)) continue;
        const v = values[key];
        if (v == null || v === '') continue;
        /* THE WEIGHT BY WHAT STANDS IN FRONT (09.11.2026: „wenn
           gar nichts angeschaltet ist, nur den Artnamen fett … Wenn die
           Symbole angeschaltet sind, die Symbole fett, dafür die Texte
           dahinter nicht fett, außer wieder der Artname. Dieser immer
           fett"). With words in front the old rule stays: in one line the
           values bold, under one another the words. */
        const species = key === 'species';
        const value = { s: String(v), italic: species, bold: species || (oneLine && d.labels === true) };
        // The spore print's colour as a small square before its words (findtraits.js, sporePrintRead).
        const swatch = key === 'spore_print' && values.spore_print_color ? { swatch: values.spore_print_color } : null;
        let row;
        if (species || !d.labels) row = [value];
        else if (d.labels === 'icons') row = DETAIL_ICONS[key] ? [{ icon: DETAIL_ICONS[key] }, value] : [value];
        /* NO COLON AFTER A WORD THAT ENDS IN ITS DOT — „leg. A. Maier",
           „Coll. no. 12", as labels write them; „leg.: A. Maier" reads as a typo. */
        else row = [{ s: named.get(key) + (named.get(key).endsWith('.') ? '' : ':'), bold: !oneLine }, { s: ' ' }, value];
        if (swatch) row.splice(row.length - 1, 0, swatch);
        // The air of the Leerzeilen before it — `gap`, in lines, as every renderer reads it.
        if (air > 0 && rows.length > 0) row.gap = air;
        air = 0;
        rows.push(row);
    }
    if (!oneLine || rows.length < 2) return rows;
    // In one line: „ · " between neighbours, wide plain space where Leerzeilen stood.
    return [rows.flatMap((row, i) => (i === 0 ? row
        : [{ s: row.gap ? '\u2003'.repeat(Math.round(row.gap / GAP_LINES) * GAP_EM + 1) : ' · ' }, ...row]))];
}

/**
 * Where the words of a details TILE stand (06.10.2026: „die
 * Fundangaben in der Fußzeile zu verschieben" — on a picture they moved,
 * in a cell of their own they were nailed to the top left). x/y are the
 * words' top left as shares of the cell, null until moved: then at the
 * tile's padding. They wrap at the cell's right edge, less the padding —
 * but words that were moved and go WHOLE into `room` do not break
 * (tileWidth): set flush with a label's margin, .4 mm inside the padding, a
 * footer's one line fell in two (01.01.2027). The room reaches half that
 * margin further, for the print measures the same words wider — measured
 * .7 mm on a line across the whole page —, and it must not break what the
 * screen shows whole.
 */
export function tileTextAt(info, W, H, mm) {
    const pad = TILE_PAD * mm;
    const left = info.x == null ? pad : info.x * W;
    const top = info.y == null ? pad : info.y * H;
    const width = Math.max(10 * mm, W - left - pad);
    return { left, top, width, room: info.x == null ? width : Math.max(width, W - left - EDGE_MM / 2 * mm) };
}
/** How wide the words at `at` (tileTextAt) may run that measure `whole` with no line broken. */
export const tileWidth = (at, whole) => (whole <= at.room ? at.room : at.width);
/**
 * The top of a tile's words `high` in its MIDDLE (01.01.2027: a footer of one
 * line, pulled to its smallest — „habe ich oft etwas Probleme, den Text dort
 * mittig zu platzieren"). By what one sees of them: as much paper over the
 * capitals as under the feet. The padding the words start at left them a
 * millimetre too low in there.
 *
 * KEPT AS A YES (`mid`) and not as a place, so the line stays in the middle
 * when the tile grows. ABSENT ON A PLATE OF BEFORE, and absent changes
 * nothing: such a page looks as it did and is not drawn anew („will nicht
 * alle Tafeln neu rendern").
 */
export function tileMiddle(info, H, high, mm) {
    const air = typeAir(LINE_TILE);
    return Math.max(0, (H - high + (air.b - air.t) * info.pt * PT_MM * mm) / 2);
}

/** The same rows as HTML, for the screen. */
export function detailsHtml(d, values) {
    // The air before a row (GAP_LINES) in lines of the words' own height.
    return detailsRows(d, values).map(row => (row.gap ? `<div style="margin-top: ${row.gap * LINE_TILE}em">` : '<div>') + row.map(r => {
        // A sign in the words' ink, 1 em, a little air behind it (plates.css).
        if (r.icon) return `<span class="plate-detail-icon">${iconHtml(r.icon)}</span>`;
        if (r.swatch) return `<span class="plate-swatch" style="background:${esc(r.swatch)}"></span>`;
        const s = esc(r.s);
        const italic = r.italic ? `<i>${s}</i>` : s;
        return r.bold ? `<b>${italic}</b>` : italic;
    }).join('') + '</div>').join('');
}

/* --- The measures' blocks (step 3) ----------------------------------------- */

/** The find's pictures as the sources measureRows() counts over. */
const sourcesOf = (pics) => [...pics.values()].map(p => ({ kind: p.key, obj: p }));

/* SINCE 29.12.2026 A TILE STANDS FOR A SERIES, not for a layer
   (measureseries.js): „Spores" and „Spores · without Perispor" each have
   their numbers, their distribution and their row. A block says which by its
   `mark`: '' the unnamed series, a name that one; null — as every block was
   laid down before — all of the layer. */

/** The part measures a layer holds, in the order first met — with a `mark`, that series' alone. */
export function partsOf(pics, layer, mark = null) {
    return [...new Set(rowsMarked(partRows(sourcesOf(pics), layer), mark).map(r => r.part))];
}

/** A layer's counts — frames and sectors — as the rows of a plate's row (countRows), or one series'. */
export function countsOf(pics, layer, mark = null) {
    return countRows(sourcesOf(pics), layer, mark);
}

/** The names of a layer's picture cutouts, in the order first met. */
export function cropsOf(pics, layer) {
    return cropNames(sourcesOf(pics), layer);
}

/** A block's or a text's name: its layer, and its part where it has one —
 *  „Sporen · Keimporus"; a row of cutouts by its own name, or
 *  „Ausschnitte" where they have none (cropBlock reads an older row). */
/* SHOWN ONLY, never compared — the words international (vocabulary.js). */
/* The plate's own label passes its English (plateT, plateWord); the
   editor's tiles and titles keep the app's words. */
const seriesWord = (d, word) => seriesName(seriesKey(d.layer, typeof d.mark === 'string' ? d.mark : ''), word);
export const blockName = (d, tr = t, word = vocab) => (d.count === true ? `${seriesWord(d, word)} · ${tr('Zählungen')}`
    : typeof d.crop === 'string'
    ? (cropBlock(d).crop !== '' ? word(cropBlock(d).crop) : tr('Ausschnitte'))
    : d.part ? `${seriesWord(d, word)} · ${word(d.part)}` : seriesWord(d, word));

/** One layer's measured structures over all the find's pictures — their
 *  bent lengths read straight where `straight` says so (frameValues). */
export function rowsOf(pics, layer, straight = false) {
    return measureRows(sourcesOf(pics), layer, straight);
}

/**
 * Whether a values text or a block reads its layer's bent lengths
 * straight, as the books do: its own choice where the plate made one,
 * else the photo window's for the layer — the same give and take as the
 * row's air (rowLook). Null on the plate means „as in the photo window".
 */
export function straightOf(d, style) {
    return typeof d.straight === 'boolean' ? d.straight : lengthStraight(style, d.layer);
}

/**
 * The rows a values text or a block shows: its layer, its length reading,
 * and its MARK — null for all of the layer, '' for its unnamed series, or
 * the series of that name (measureseries.js).
 */
export function rowsFor(pics, d, style) {
    const mark = typeof d.mark === 'string' ? d.mark : null;
    // A row of picture cutouts (07.10.2026): their rows, in the order cut.
    if (typeof d.crop === 'string') return cropRows(sourcesOf(pics), CROP_LAYER, cropBlock(d).crop);
    // A row of counts (18.11.2026): each frame and sector as photographed, in the order set.
    if (d.count === true) return countRows(sourcesOf(pics), d.layer, mark);
    /* A PART'S BLOCK (07.10.2026) shows that part's lines, shaped like the
       structures' rows so the row and its scale need no second geometry:
       a square frame the line's length a side (cropL = cropB), the length
       as L for the order, and the way the photo window turns its tiles
       (partDirection) — drawSporeRow draws such a row with lineDraw. */
    if (typeof d.part === 'string' && d.part !== '') {
        const direction = partDirection(style, d.layer, d.part);
        return rowsMarked(partRows(sourcesOf(pics), d.layer), mark).filter(r => r.part === d.part)
            .map(r => ({ ...r, L: r.um, B: null, Q: null, cropL: r.um, cropB: r.um, direction }));
    }
    return rowsMarked(rowsOf(pics, d.layer, straightOf(d, style)), mark);
}

/** The find's series a plate can show something of, in their order. */
export function seriesHeld(pics) {
    const keys = seriesIn([...pics.values()].flatMap(p => p.measures ?? []));
    return keys.filter((key) => {
        const { label, mark } = seriesSplit(key);
        return rowsMarked(rowsOf(pics, label), mark).length > 0 || partsOf(pics, label, mark).length > 0 || countsOf(pics, label, mark).length > 0;
    });
}
/** The marks of a layer's series, the unnamed one as ''. */
export const marksOf = (pics, layer) => seriesHeld(pics).map(seriesSplit).filter(s => s.label === layer).map(s => s.mark);

/** The part measures a values text prints: its series' own. A TEXT LAID DOWN
 *  BEFORE 29.12.2026 may show one kind („Chrysocystidium") and have a part
 *  ticked: parts carried no mark then and stood under every kind, so a ticked
 *  part its series does not hold is taken from the unnamed ones, or the line
 *  would go from a finished plate. */
function valueParts(item, pics) {
    const all = partRows(sourcesOf(pics), item.layer);
    if (typeof item.mark !== 'string') return all;
    const own = rowsMarked(all, item.mark);
    if (item.mark === '') return own;
    return [...own, ...rowsMarked(all, '').filter(r => !own.some(o => o.part === r.part))];
}

/** A values text's lines — the photo window's, the ones the item ticked.
 *  Its name says the series too, where it shows only one.
 *
 *  THE PART MEASURES TOO (07.10.2026: „die Werte würde ich
 *  tatsächlich nur einmal machen, aber dafür noch um die Teilmessungen
 *  ergänzen") — ticked as 'part:<name>' among the lines, each one line
 *  „Keimporus: (1,4) 1,5 – 1,7 (1,8) µm · N = 5 · Ø 1,6 µm" under the
 *  structure's.
 *
 *  WITH AIR BETWEEN THEM (the same day: „mit einer Leerzeile
 *  unterhalb der eigentlichen Sporen … weil diese ja dreizeilig ist"):
 *  without it the first part read as a fourth line of the spores. A row
 *  carries `gap`, the air before it in lines — a whole one under the
 *  structure, PART_GAP between two parts, so each stands as its own.
 *  Both renderers read it, the editor's and the print's.
 *
 *  WHAT IS LEFT OUT (01.01.2027: „bei anderen Messungen, Basidien,
 *  Zystiden, wird das oftmals nicht angegeben … nur den reinen
 *  Durchschnittswert anzuzeigen, ohne den Q-Wert", and for the lamellae „ob
 *  ich nur den Quotienten anzeigen will oder auch die Zählung an sich"):
 *  item.without names it — 'q', and of a cap's counts 'count', 'lamellulae',
 *  'ratio' (sectorSummary). Named by what goes and not by what stays, so a
 *  plate of before shows what it always showed. Q goes from every line at
 *  once: a text without it at the average but with its span above would say
 *  it after all. And of Hebeloma's cystidia each span, each average and each
 *  ratio (CYSTID_SHOWS), whose text has sections with air between them
 *  (cystidText). */
export const PART_GAP = .5;
/** Does a text about Hebeloma's cystidia show this — its line of every text ticked, and the thing itself not left out? */
export const cystidShown = (item, key) => item.lines.includes(CYSTID_SHOWS.range.includes(key) ? 'range' : CYSTID_SHOWS.mean.includes(key) ? 'mean' : key)
    && !(item.without ?? []).includes(key);

/** What of a layer's counts can be left out: the kinds and the ratio, as far as the series holds them. */
export function countKeysOf(pics, layer, mark = null) {
    return countLines(sourcesOf(pics), layer, plateT, mark).map(l => l.key).filter(key => key !== 'box');
}

export function valuesRows(item, rows, pics = null) {
    const name = seriesWord(item, vocab);
    const without = item.without ?? [];
    const stacked = cystidStacked(rows);
    const lines = stacked ? cystidText(rows, key => cystidShown(item, key), plateT).map(l => ({ text: l.text, gap: l.part ? PART_GAP : 0 }))
        : valueLines(without.includes('q') ? rows.map(r => ({ ...r, Q: null })) : rows, plateT).filter(l => item.lines.includes(l.key));
    // Spread and outliers after the classic lines — without N, the Q line has it (spreadText).
    const spread = item.lines.includes('spread') ? spreadText(rows, false, plateT) : '';
    if (spread) lines.push({ text: spread, gap: stacked && lines.length > 0 ? PART_GAP : 0 });
    /* THE NAME IS A COLUMN OF ITS OWN (09.11.2026: „wenn dieser
       Name eingeblendet wird, würde ich das Design der unteren Zeilen so
       machen, als ob das eine Spalte wäre … die unteren Zeilen dann auch
       einrücken"). It no longer opens the first line; it stands as the
       first row's `lead`, and every renderer sets the leads in a column of
       their own and all rows in from it by its width, so the numbers start
       on one line. A PART'S NAME IS A LEAD TOO (the same evening: „das
       Label Keimporus müsste in die erste Spalte mitwandern") — it is a
       name of its own, not part of the numbers. Without the layer's name
       there is no column, and a part keeps its name in front, as before. */
    const out = lines.map(l => row(l.text, l.gap ?? 0));
    if (item.name && out.length > 0) out[0].lead = name + ': ';
    if (pics) {
        const parts = partLines(valueParts(item, pics));
        let first = true;
        for (const key of item.lines.filter(k => k.startsWith('part:'))) {
            const line = parts.find(p => p.part === key.slice(5));
            if (!line) continue;
            const gap = out.length === 0 ? 0 : first ? 1 : PART_GAP;
            out.push(item.name ? Object.assign(row(line.text, gap), { lead: `${vocab(line.part)}: ` })
                : row(`${vocab(line.part)}: ${line.text}`, gap));
            first = false;
        }
        /* THE COUNTS' NUMBERS (18.11.2026): the sectors' means and ratio,
           a line per frame — the photo window's statistics (countLines).
           The sectors' lines name their kinds themselves („Lamellen: Ø …");
           a layer's name before them said „Lamellen: Lamellen: …". Only a
           frame's line, which says no kind, takes the name where it opens
           the text. */
        countLines(sourcesOf(pics), item.layer, plateT, typeof item.mark === 'string' ? item.mark : null).filter(l => !without.includes(l.key)).forEach(({ text, named }, i) => {
            const r = row(text, i === 0 && out.length > 0 ? 1 : 0);
            if (i === 0 && out.length === 0 && item.name && !named) r.lead = name + ': ';
            out.push(r);
        });
    }
    return out;
}

/**
 * A KEYING WAY ON THE PLATE (09.11.2026, with the taxonomy
 * session: „den Schlüsselweg plus diese Bemerkung, oder nur die Bemerkung,
 * beschriftet mit Buch- oder Schlüsselnamen"). The item names its way by
 * key_id — the key the confirmed way ends in — and finds it among the
 * find's ways (finddetails.js, keyings). Its rows: the name in bold — the
 * book or the key —, the way „1a → 2b → 7a → Art" under it, and the remark
 * after half a line of air, a row per line it was written in. Null where
 * the way is no longer there (no longer confirmed, or keyed in another
 * key now): the editor says so, the print leaves it out.
 */
export function keyingRows(item, ways) {
    const way = (ways ?? []).find(w => w.key_id === item.key_id);
    if (!way) return null;
    const show = item.show ?? 'both';
    /* BOOK AND KEY BY DEFAULT (09.11.2026: in the strip it read
       „Gröger 2 · Teilschlüssel B, Schwefelköpfe in Sümpfen, Mooren und
       Heidelandschaften", on the plate only „Gröger 2" — „diese Information
       fehlt"). A book often holds many keys; the key says which way was
       walked. The book alone or the key alone remain to choose. */
    /* THE WHOLE CHAIN OF KEYS (the same evening: „Bei Gröger
       müsste es ja eigentlich noch den Hauptschlüssel geben … wenn wir bei
       Teilschlüssel B sind, sollte man noch den Hauptschlüssel wissen"):
       the keys the way passed, in order, „Hauptschlüssel → Teilschlüssel
       B, …" (findkeying.js, keys — delivered by the taxonomy session,
       1d7728bc). A way of one key reads as before. And the way itself in
       the same order, each key's stretch apart by „ | ", so a step number
       is read against the right key. */
    const chain = (way.keys?.length ? way.keys : [way.key]).filter(Boolean).join(' → ');
    const name = item.label === 'key' ? (chain || way.book)
        : item.label === 'book' ? (way.book || chain)
            : [way.book, chain].filter(Boolean).join(' · ');
    const out = [row(name, 0)];
    out[0][0].bold = true;
    const stretches = (way.path_by_key ?? []).map(p => p.path).filter(Boolean);
    const path = stretches.length > 1 ? stretches.join('  |  ') : way.path;
    if (show !== 'remark' && path) out.push(row(path, 0));
    if (show !== 'path' && way.remark) {
        let first = true;
        for (const para of way.remark.split(/\n\s*\n/)) {
            para.split('\n').map(s => s.trim()).filter(Boolean).forEach((line, i) => {
                out.push(row(line, i === 0 ? (first && out.length === 1 ? 0 : GAP_LINES) : 0));
            });
            first = false;
        }
    }
    return out;
}

/** One row of a values text: its run, and the air before it in lines. */
function row(s, gap) {
    return Object.assign([{ s }], { gap });
}

/* THE DISTRIBUTION ON PAPER: the window draws it in the theme's colours,
   a plate in ink — grey axes, the 68 % core and the dots in a green that
   still reads when printed black and white. */
const PLOT_INK = { axis: '#666', quiet: '#555', accent: '#2a7a4b', dot: '#2a7a4b' };
/* A DISTRIBUTION ON BLACK (09.11.2026: „den Hintergrund, also
   weiß-schwarz, das würde ich auch noch als Option mit reinnehmen") —
   lying on a dark micrograph a white card glares. The greys turned round;
   dots, core ellipse and „68 %" in LIGHT BLUE. The green lifted for black
   did not please him („gefällt mir das Grün nicht"); shown side by side
   in the browser — the lifted green, white, mint, yellow, light blue,
   orange — he chose the light blue the same day. */
const PLOT_INK_DARK = { axis: '#a8a8a8', quiet: '#b8b8b8', accent: '#8cc8ff', dot: '#8cc8ff' };
/* --- The paper under words and distributions ------------------------------ */
/* FROM WHITE TO BLACK, ANY GREY (01.01.2027: „einen Regler besser, der so
   zwischen weiß zu schwarz, also über grau, mir den Hintergrund einstellt.
   Weil einen schwarzen Text transparent machen wird halt nicht grau"). A
   ground is 'white', 'black' or 'grey', and a grey one says with `shade` how
   dark: 5–95, in per cent of black. White and black stay words of their own,
   so every plate from before reads as it did and keeps its page.

   THE WRITING STAYS BLACK OR WHITE („ich weiß nicht, ob der Text in Grau …
   da sollten wir eine Einheit lassen"), by itself the one that reads better
   on the paper, or the one chosen (`shadeInk`) — ON EVERY PAPER. For an
   evening only a middle grey offered the choice; but a ground may be all but
   see-through, and then the picture under it says what reads, not the paper
   („würde ich trotzdem über den ganzen Bereich einen manuellen Auswahl der
   Schriftfarbe bevorzugen"). */
/** The paper of a text, a details tile or a distribution: {shade, fill, ink:
 *  'black'|'white', chosen: whether somebody chose the ink} — null on no ground or a soft one. */
export function paperOf(d) {
    const shade = d?.ground === 'white' ? 0 : d?.ground === 'black' ? 100
        : d?.ground === 'grey' ? Math.min(95, Math.max(5, Number(d.shade) || 50)) : null;
    if (shade === null) return null;
    const own = ['black', 'white'].includes(d.shadeInk) ? d.shadeInk : null;
    const v = Math.round(255 * (1 - shade / 100)).toString(16).padStart(2, '0');
    return { shade, fill: '#' + v + v + v, ink: own ?? (shade < 55 ? 'black' : 'white'), chosen: own !== null };
}
const PAPER_WHITE = paperOf({ ground: 'white' });
/** A distribution's or a details tile's paper: white where it says none — a
 *  soft one where nothing lies beneath it (a cell of its own) too. */
export const paperUnder = (d) => paperOf(d) ?? PAPER_WHITE;
/* HOW MUCH THE GROUND COVERS, 10–100 % (09.11.2026: „von der
   Verteilungsstatistik die Hintergründe transparent machen … einen Regler
   für Transparenz") — offered where the distribution lies on a picture as
   an inset; the dots, rims and words keep their full ink. */
export const plotGroundOpacity = (block) => Math.min(100, Math.max(10, Number(block?.groundOpacity) || 100)) / 100;
/* A SOFT GROUND (28.11.2026: „für Werte und Verteilung … Kann ich da
   noch unscharf bekommen, so wie es bei den Labels ist … genau so wie es
   da gerechnet wird"): no colour of its own, the picture beneath blurred —
   the soft ground of a picture's bar, medium and label (softRect,
   softOnCanvas), laid by the caller under the distribution's box. Only
   where a picture lies beneath, as an inset: the caller then passes
   `beneath`, the ink read off that picture before it was blurred ('#fff'
   over a dark one), and the distribution draws no rect and takes its ink
   from it. Without it — a cell of its own — a soft ground is white. */
export const plotSoft = (block, beneath) => block?.ground === 'soft' && beneath != null;
/** The ground as an SVG rect W × H — none where it is soft. */
export const plotGroundRect = (block, W, H, beneath = null) => (plotSoft(block, beneath) ? ''
    : `<rect width="${W}" height="${H}" fill="${paperUnder(block).fill}" fill-opacity="${plotGroundOpacity(block)}"/>`);

/** A block's distribution for a cell W × H — a part's curve along one
 *  axis, a structure's length-against-breadth cloud; '' while there are
 *  too few to show. */
export function blockPlotInner(block, rows, W, H, mm, beneath = null) {
    if (block.part) {
        return rows.length >= 2
            ? `<g font-family="${PAGE_FONT}">${curveSvg(rows, plotInk(block, beneath), { W, H, font: 2.6 * mm })}</g>` : '';
    }
    const dots = rows.filter(r => r.B != null);
    if (dots.length < 2) return '';
    /* COUNT, SPREAD AND OUTLIERS UNDER THE CLOUD (09.11.2026:
       „diese neue Zeile bei der Verteilungsgrafik mit anzeigen unten
       drunter. Dann könnte man das auch irgendwo vielleicht einzeln
       platzieren und hätte n"). On unless the block says no; the plot
       gives up a line of its height for it. Its type is the plot's, made
       smaller only where the cell is too narrow for the line. */
    const line = block.spread !== false ? spreadText(dots, true, plateT) : '';
    if (!line) return plotInner(dots, W, H, mm, plotInk(block, beneath));
    const ink = plotInk(block, beneath);
    const font = Math.min(2.6 * mm, .94 * W / (mediaCanvas().measureText(line).width / 100));
    const lineH = 2.6 * mm * 1.7;
    return plotInner(dots, W, H - lineH, mm, ink)
        + `<text x="${W / 2}" y="${H - lineH * .45}" font-size="${font}" fill="${ink.quiet}" text-anchor="middle"`
        + ` font-family="${PAGE_FONT}" dominant-baseline="middle">${esc(line)}</text>`;
}
const rgbOf = (hex) => (hex.length === 4 ? [...hex.slice(1)].map(c => c + c) : hex.slice(1).match(/../g)).map(c => parseInt(c, 16));
const lightOf = (rgb) => rgb.reduce((sum, v, i) => sum + [.2126, .7152, .0722][i] * (v / 255 <= .04045 ? v / 255 / 12.92 : ((v / 255 + .055) / 1.055) ** 2.4), 0);
/** How far two colours stand apart: 1 alike … 21 black on white (the luminance contrast of WCAG). */
export function contrastOf(a, b) {
    const [x, y] = [lightOf(rgbOf(a)), lightOf(rgbOf(b))];
    return (Math.max(x, y) + .05) / (Math.min(x, y) + .05);
}
/* A DISTRIBUTION'S INKS ON GREY: its greys and its green were chosen for
   white, the light ones for black, and on a middle grey the green was all but
   gone (1.3 : 1). So each goes towards the writing's own black or white until
   it reads — no further, and never beyond four fifths of what black or white
   itself reaches there. On white and on black nothing moves. AN INK CHOSEN BY
   HAND is measured against the paper as it lies there, see-through over a
   picture that asked for it: white writing on a white veil means a dark photo
   beneath, and the light blue stays light blue. */
function inkOnPaper(color, paper, opacity, reads) {
    const pure = paper.ink === 'white' ? 255 : 0, hex = (v) => Math.round(v).toString(16).padStart(2, '0');
    const fill = paper.chosen ? '#' + rgbOf(paper.fill).map(v => hex(v * opacity + (255 - pure) * (1 - opacity))).join('') : paper.fill;
    const want = Math.min(reads, .8 * contrastOf(pure ? '#ffffff' : '#000000', fill));
    const away = (c) => (pure ? lightOf(rgbOf(c)) > lightOf(rgbOf(fill)) : lightOf(rgbOf(c)) < lightOf(rgbOf(fill))) && contrastOf(c, fill) >= want;
    let out = color;
    for (let k = 1; k <= 20 && !away(out); k++) out = '#' + rgbOf(color).map(v => hex(v + (pure - v) * k / 20)).join('');
    return out;
}
// On a soft ground the ink the picture beneath asks for: light over a dark one.
function plotInk(block, beneath = null) {
    if (plotSoft(block, beneath)) return beneath === '#fff' ? PLOT_INK_DARK : PLOT_INK;
    const paper = paperUnder(block), inks = paper.ink === 'white' ? PLOT_INK_DARK : PLOT_INK;
    return Object.fromEntries(Object.entries(inks).map(([key, color]) => [key, inkOnPaper(color, paper, plotGroundOpacity(block), key === 'axis' || key === 'quiet' ? 4.5 : 3)]));
}

/**
 * THE SIZE AT WHICH BOTH AXES SHARE ONE SCALE (22.11.2026: „einen kurzen
 * Einrastpunkt an der Stelle, an der eben die Länge und Breite im gleichen
 * Maßstab sind"). The two axes are both µm, and a box pulled freely gives
 * each its own scale; the cloud then shows a spore rounder or slimmer
 * than it is. Given one measure of the box, this is the other at which a
 * µm is as long across as up — the place where sizing a distribution on
 * a plate catches (plates.js, plotEvenSnap). Null for a part's curve (one
 * axis only), for too few dots, and where no size reaches it.
 *
 * FOUND BY HALVING, not by a formula: the breadth's domain gives up some
 * air to the axis title as the box changes height (plotSvg, „AIR FOR
 * LÄNGE µm"), so the scale is no straight line in the size. The line
 * under the cloud takes its height off the plot, as in blockPlotInner.
 */
export function plotEvenSize(block, rows, mm, { width = null, height = null } = {}) {
    if (block?.part) return null;
    const dots = rows.filter(r => r.B != null);
    if (dots.length < 2 || (width == null) === (height == null)) return null;
    const font = 2.6 * mm;
    const k = font / 9;
    const lineH = spreadLineH(block, dots, mm);
    // Positive while the length's axis is the finer one; it falls as the box grows taller, rises as it grows wider.
    const gap = (W, H) => {
        const s = plotPxPerUm(dots, W, H - lineH, font);
        return s.x - s.y;
    };
    const known = width ?? height;
    // At least the size the frame's margins leave room in (plotSvg: at most some 34 + 10 across, 16 + 18 up).
    let lo = width != null ? lineH + 34 * k + 1 : 44 * k + 1;
    let hi = 50 * known;
    const at = (v) => (width != null ? gap(width, v) : -gap(v, height));
    const a = at(lo), b = at(hi);
    if (!Number.isFinite(a) || !Number.isFinite(b) || Math.sign(a) === Math.sign(b)) return null;
    for (let i = 0; i < 48; i++) {
        const mid = (lo + hi) / 2;
        if (Math.sign(at(mid)) === Math.sign(a)) lo = mid; else hi = mid;
    }
    return (lo + hi) / 2;
}

/** The height the line under the cloud takes off the plot, as in blockPlotInner. */
const spreadLineH = (block, dots, mm) => (block?.spread !== false && spreadText(dots, true, plateT) ? 2.6 * mm * 1.7 : 0);
/** Whether a distribution drawn W × H shows both axes in one scale: to a
 *  hundredth, or to the one pixel a browser rounds a small box by. */
export function plotIsEven(block, rows, W, H, mm) {
    const dots = block?.part ? [] : rows.filter(r => r.B != null);
    if (dots.length < 2) return false;
    const s = plotPxPerUm(dots, W, H - spreadLineH(block, dots, mm), 2.6 * mm);
    return s.h > 0 && Math.abs(s.x / s.y - 1) <= Math.max(.01, 1 / s.h);
}

/** The plot's inner SVG for a cell W × H pixels, its type in millimetres. */
export function plotInner(rows, W, H, mm, ink = PLOT_INK) {
    // The page's type for the plot too — an SVG drawn as an image knows no stylesheet.
    return `<g font-family="${PAGE_FONT}">${plotSvg(rows, ink, { W, H, font: 2.6 * mm, dot: .8 * mm, tr: plateT })}</g>`;
}

/**
 * A row's look, its defaults filled in (06.10.2026, on the row:
 * „ob diese kleinen Vorschaubilder einen Abstand zueinander haben, ob sie
 * per Linien getrennt werden, ob diese weiß/schwarz ist, wie breit … ob
 * ich außenrum einen Rand habe … wie ist der Abstand zu dem eigentlich
 * gemessenen Rechteck"). The AIR around each spore is the photo window's
 * per layer — „sinnvoll, wenn wir erstmal die Angaben übernehmen, die ich
 * im Statistikfenster genommen habe" — until the plate sets its own
 * („ein eigener Regler bei den Tafeln wäre natürlich auch ganz nett").
 * The lines between the spores and the margin around them are the same
 * ground in one colour, as the lines between a page's pictures are.
 */
/* „SCHMAL" IS AS WIDE AS THE FINE LINES (07.10.2026: „wenn
   beides auf klein steht, hätte ich es gern so, dass der Rand außen rum
   dem Abstand der Bilder zueinander entspricht"): 0.6 mm both, so a row
   at its smallest reads as one even grid. It was 2 mm; a row stored with
   that is read as today's „schmal" (plates.js, adopt). */
export const ROW_PAD_THIN = .6;
export const ROW_DEFAULTS = { gap: .6, gapColor: '#ffffff', pad: ROW_PAD_THIN };
/* A CUTOUT ROW MAY GO BELOW ITS CUT (22.11.2026: „bei den
   Bildausschnitten macht es manchmal Sinn, dass ich unter 0% komme, also
   den Ausschnitt vergrößere, eben um diese … Bildränder abzuschneiden"):
   its frame then shows less than was cut, and the picture stands larger
   in it — a cutout set close to the picture's edge loses the edge instead
   of needing the fill (edgefill.js). Down to half the cut. A measured
   structure keeps 100 % as its floor: a spore cut into is no spore. The
   server keeps the same bounds (plate_block). */
export const ROW_AIR_MIN_CROP = 50;
export function rowLook(block, style) {
    const own = Number(block?.air);
    const least = typeof block?.crop === 'string' ? ROW_AIR_MIN_CROP : 100;
    return {
        // A cutout shows what was cut, no more: no air unless the row sets it.
        air: own >= least && own <= 300 ? own / 100
            : typeof block?.crop === 'string' ? 1
            // A count shows its frame or ellipse with a breath of cap around it.
            : block?.count === true ? 1.06
            : block?.part ? partAir(style, block.layer, block.part) : sporeAir(style, block?.layer),
        gap: block?.gap ?? ROW_DEFAULTS.gap,
        ground: block?.gapColor ?? ROW_DEFAULTS.gapColor,
        pad: block?.pad ?? ROW_DEFAULTS.pad,
    };
}
/**
 * WHAT A PAGE TAKES FROM THE ACCOUNT'S STYLE, as it comes out on it
 * (02.01.2027) — for the kept page's hash (plates.js, pageHash). The style
 * carries much more: what the next new plate starts with (`plate`), the
 * lists of photo names, the export. All of it once stood in the hash, and a
 * corner rounded on one plate made every finished plate old.
 * Whoever lets the drawing read another setting adds it here, or the kept
 * pages do not hear of its change.
 */
export function styleShown(root, layout, style) {
    const out = [];
    const measured = (d) => out.push(straightOf(d, style), d.part ? partDirection(style, d.layer, d.part) : null);
    (function walk(node) {
        if (!node) return;
        if (node.t === 'split') { (node.kids ?? []).forEach(walk); return; }
        if (node.block) {
            measured(node.block);
            if (node.block.kind === 'row') out.push(rowLook(node.block, style).air);
        }
        if (node.notes?.length || node.measures?.length) {
            out.push(style?.line_color ?? '#000000', style?.seam_color ?? '#ffffff', notePtOf(node, layout, style));
        }
        for (const item of node.items ?? []) {
            if (item.kind === 'values') measured(item);
            else if (item.kind === 'inset') walk(item.cell);
        }
    })(root);
    return out;
}
/* A MEASURE AND A SCALE AS THE SERVER KEEPS THEM, for the hash below. Just
   drawn, a measure stands in the browser with every digit of the hand and
   with empty fields; loaded again it comes back to a tenth and without
   them. Taken as it stood, the page drawn right after measuring was old at
   the next visit and was drawn a second time. The cut picture's measures
   are read as they were drawn on the whole one (picView): turned and then
   rounded is not rounded and then turned. */
const kept = (v) => (typeof v === 'number' ? Math.round(v * 10) / 10 : Array.isArray(v) ? v.map(kept)
    : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().filter(k => v[k] && v[k].length !== 0).map(k => [k, kept(v[k])])) : v);
const measureKept = (m) => kept(viewOrigins.get(m)?.m ?? m);
const scaleKept = (sc) => (sc?.line ? [kept(sc.line), Math.round(sc.um * 100) / 100, sc.width ?? null] : null);
/**
 * WHAT A PAGE SHOWS OF ITS FIND (02.01.2027: „nur noch zählt, was auf der
 * Tafel steht") — for the kept page's hash (plates.js, pageHash), beside
 * styleShown. All the find's details and every photo's measures stood there
 * before, so a word in the note had a page drawn again that holds no note,
 * and a spore measured on a photo no page shows did the same.
 *
 * `data`: the details its fields name, the keying ways as they read, the
 * photos it shows with their scale and the measures drawn on them, and the
 * measures its rows, distributions and values are made of. `photos`: the keys
 * of the photos one SEES on it — a distribution shows none. Whoever lets the
 * drawing read more of a find adds it here.
 */
export function findShown(root, { pics, values, style }) {
    const data = [], photos = new Set();
    const details = (d) => data.push((d.fields ?? []).filter(key => key !== DETAIL_GAP)
        .map(key => [key, values?.[key] ?? '', ...(key === 'spore_print' ? [values?.spore_print_color ?? ''] : [])]));
    const photo = (p) => data.push([p.key, p.w, p.h, scaleKept(p.scale)]);
    const walk = (node) => {
        if (!node) return;
        if (node.t === 'split') { (node.kids ?? []).forEach(walk); return; }
        if (node.info) details(node.info);
        if (node.block) {
            const rows = rowsFor(pics, node.block, style), of = new Set(rows.map(r => r.obj));
            data.push(rows.map(r => [r.obj.key, measureKept(r.m)]));
            of.forEach(photo);
            if (node.block.kind === 'row') of.forEach(p => photos.add(p.key));
        }
        const p = node.pic ? pics.get(node.pic) : null;
        if (p) {
            photo(p);
            photos.add(p.key);
            const told = [...(node.notes ?? []), ...(node.measures ?? [])];
            if (told.length > 0) data.push((p.measures ?? []).filter(m => seriesTicked(told, m)).map(measureKept));
            // The series beside its name are read off its measures (pictureLabel).
            const marks = node.labelMarks ?? [];
            if (marks.length > 0) data.push([...new Set((p.measures ?? []).filter(m => marks.includes(measureMark(m).trim())).map(m => `${measureLabel(m)}\n${measureMark(m).trim()}`))]);
        }
        for (const item of node.items ?? []) {
            if (item.kind === 'inset') walk(item.cell);
            else if (item.kind === 'info') details(item);
            else if (item.kind === 'keying') data.push((keyingRows(item, values?.keyings) ?? []).map(r => r.map(run => run.s).join('')));
            else if (item.kind === 'values') {
                // Its series' structures, parts and counts — an unnamed part measure speaks for every series (valueParts).
                const own = (m) => measureLabel(m) === item.layer && (typeof item.mark !== 'string' || measureMark(m) === item.mark || (m.type === 'line' && measureMark(m) === ''));
                for (const one of pics.values()) {
                    const mine = (one.measures ?? []).filter(own);
                    if (mine.length > 0) data.push([one.w, scaleKept(one.scale), mine.map(measureKept)]);
                }
            }
        }
    };
    walk(root);
    return { data, photos };
}
/** The bar's ink on a row's ground. */
export const rowInk = (look) => (look.ground === '#000000' ? '#fff' : '#000');

/**
 * THE BAR OVER THE PICTURES (08.11.2026: „dass der Maßstab
 * nicht in einer Zeile oben oder unten drüber liegt, sondern überblendet
 * wird über das Bild … über die einzelnen Reihenaufnahmen. Oder einen
 * Bildausschnitt"): with cell.barOver the row keeps no strip for the bar
 * (rowGeometry is asked with 'off'), and the bar lies in the frame that
 * stands in the cell's corner of the grid — top left the first, top
 * right the end of the first line. BOTTOM RIGHT IS THE GRID'S CORNER, NOT
 * THE LAST PICTURE (the same day: „bleibt ja hinten ein leeres
 * Feld oder zwei. Das wäre eigentlich der ideale Platz für den
 * Maßstab"): where the last line is not full, that place stands empty and
 * the bar takes it instead of covering a spore — as long as fits there.
 * Since 20.12.2026 that place wears the pictures' common ground instead
 * of the row's (rowEndFill). Over the pictures it may cross frames (below).
 * Its ink is read off the drawn canvas (inkOnCanvas), as a picture's bar
 * is read off its picture.
 * @returns {?{x, y, len, label, font, thick, gap, boxH}} cell pixels
 */
export function rowBarOver(cell, geo, n, mm) {
    if (!geo || n === 0 || cell.bar === 'off') return null;
    const lines = Math.ceil(n / geo.cols);
    const bottom = cell.bar.startsWith('b'), right = cell.bar.endsWith('r');
    const line = bottom ? lines - 1 : 0;
    /* THE EMPTY FIELDS AT THE END take the bar as long as it FITS
       (08.11.2026: „bei 2 µ … da würden sicher 5 µ noch
       hinpassen … 2 µ ist eine falsch gewählte Ansicht"). There it covers
       nothing: the longest round length between the two edges, over ALL
       the empty fields together. Only the bottom right can be empty — the
       grid never has more columns than pictures (rowGeometry), so the
       first line is always full.

       OVER THE PICTURES IT MAY CROSS FRAMES (09.11.2026: „dieser
       Maßstab richtet sich immer … an die Größe dieses Fensters. Er könnte
       aber doch auch größer angezeigt werden, wenn er quasi über alle
       Ausschnitte gelegt wird … einen Mini-Balken von 2 µ … Man könnte aber
       auch die letzten 2, 3 Bilder nehmen und einen Balken von 10 µ
       anzeigen"). Until then it stayed inside the one frame in its corner,
       half that frame long. Now it measures itself against TWO FRAMES taken
       together — „es würde schon reichen, wenn zwei Ausschnitte zusammen
       genommen werden … nicht, dass er mir zu lang und zu groß wird" (the
       same evening, after a first try let it run to two whole frames): over
       pictures half of that window, in empty fields at most the window
       itself. Laid against the whole line, anchored in the cell's corner;
       the ink is read off what lies beneath, frame or ground (inkOnCanvas).
       A row of one column keeps its one frame. */
    const empty = bottom && right ? lines * geo.cols - n : 0;
    const lineW = geo.cols * geo.fw + (geo.cols - 1) * geo.gap;
    const k = Math.min(2, geo.cols);
    const windowW = k * geo.fw + (k - 1) * geo.gap;
    const emptyW = empty > 0 ? empty * geo.fw + (empty - 1) * geo.gap : 0;
    const want = Math.max(.5 * windowW, Math.min(emptyW, windowW) - 2 * BAR_EDGE * mm);
    const fx = geo.x0, fy = geo.y0 + line * (geo.fh + geo.gap);
    const b = barGeometry(cell, lineW, geo.fh, mm, 1 / geo.pxPerUm, Math.max(.05, want / lineW));
    if (!b) return null;
    return { ...b, x: b.x + fx, y: b.y + fy };
}

/**
 * THE ROW: every spore of a layer, upright, at ONE scale — so the tile
 * carries ONE bar, and a small spore rightly looks small beside a large
 * one, whichever photo either came from. All frames share the size of
 * the largest, as in the photo window (28.08.2026: „nach der
 * größten Spore, sodass wir da keine Treppung drin haben"); the number
 * of columns is the one that lets the spores stand largest in the cell.
 * The bar keeps a strip of its own, so it never lies on a spore — unless
 * the cell lays it over the pictures (rowBarOver).
 */
export function rowGeometry(rows, W, H, look, mm, corner, strips = null) {
    if (rows.length === 0) return null;
    const tall = Math.max(...rows.map(r => r.cropL)) * look.air;
    const wide = Math.max(...rows.map(r => r.cropB)) * look.air;
    const pad = look.pad * mm, gap = look.gap * mm;
    // The lines of their own — the bar's, and medium and label where they ask for one (rowStrips).
    const lines = strips ?? rowStrips({ bar: corner }, mm, '', '', corner !== 'off');
    const strip = lines.top + lines.bottom;
    const roomW = W - 2 * pad, roomH = H - 2 * pad - strip;
    let best = null;
    for (let cols = 1; cols <= rows.length; cols++) {
        const lines = Math.ceil(rows.length / cols);
        const s = Math.min((roomW - (cols - 1) * gap) / (cols * wide), (roomH - (lines - 1) * gap) / (lines * tall));
        if (s > 0 && (best === null || s > best.s)) best = { s, cols, lines };
    }
    if (best === null) return null;
    /* THE FRAMES FILL THE CELL (06.10.2026: „die oftmals nicht
       zu der Kachel passt, die ich frei ziehen kann. Könnten wir hier noch
       eine extra Breite und extra Höhe dazugeben, sodass es immer bis zum
       Rand ausgeht … das fällt nicht wirklich auf zu dem, was ich an Rand
       einstelle"). The scale stays the one that lets the spores stand
       largest; what the grid leaves over in the other direction is shared
       out among the frames, so each shows a little more picture around
       its spore and the grid reaches the margin on every side. Only a last
       line that is not full keeps its end free of pictures — it takes
       their common ground as one plain colour (rowEndFill). */
    const fw = (roomW - (best.cols - 1) * gap) / best.cols;
    const fh = (roomH - (best.lines - 1) * gap) / best.lines;
    return { pxPerUm: best.s, cols: best.cols, fw, fh, gap, x0: pad, y0: lines.top + pad };
}

/**
 * MEDIUM AND LABEL IN A LINE OF THEIR OWN (22.11.2026: „für Medium
 * und Label hätte ich gerne auch die Option, es in eine eigene Zeile zu
 * setzen") — as the row's bar has stood since 08.11.2026 (rowBarOver):
 * cell.medLine and cell.labelLine move each off the pictures into a
 * strip of the row's ground, above or below by its corner, left or right
 * in it. The strips stack away from the cell's edge in the order the
 * corners stack them on a picture — bar, medium, label, and since
 * 28.12.2026 the photographer (creditOf) —, so none lies over another,
 * and the grid gives up exactly their height.
 *
 * Returns {top, bottom} — each side's strips in pixels — and where in
 * them the medium and the label stand: at.med / at.label = {side, off},
 * off measured from that side's edge. barOwn: the bar stands in its line
 * (not over the pictures, not off). medText / labelText: what would be
 * written — an empty one takes no line.
 */
export function rowStrips(cell, mm, medText, labelText, barOwn, creditText = '') {
    const font = BAR_FONT * mm, edgeY = BAR_EDGE_Y * mm, h = font * 1.1;
    const out = { top: 0, bottom: 0, at: {} };
    for (const side of ['t', 'b']) {
        let reach = 0;       // how far from this edge the lines reach
        let last = null;     // what stands outermost so far
        // The bar's strip: as high as the bar and its margin.
        if (barOwn && typeof cell.bar === 'string' && cell.bar.startsWith(side)) {
            reach = (BAR_FONT * 1.15 + BAR_GAP + BAR_THICK + (side === 't' ? BAR_EDGE_Y : WORDS_EDGE.b)) * mm;
            last = 'bar';
        }
        for (const [key, text, own] of [['med', medText, cell.medLine], ['label', labelText, cell.labelLine], ['credit', creditText, cell.creditLine]]) {
            const corner = cell[key];
            if (!own || !text || typeof corner !== 'string' || corner === 'off' || !corner.startsWith(side)) continue;
            // At the edge its margin; beyond the bar half a line, beyond another line of words a quarter (mediaGeometry, labelGeometry).
            reach += last === null ? edgeY : last === 'bar' ? font * .5 : font * .25;
            out.at[key] = { side, off: reach };
            reach += h;
            last = key;
        }
        // The last text line keeps the margin to the pictures that it keeps to the edge.
        if (last !== null && last !== 'bar') reach += edgeY;
        out[side === 't' ? 'top' : 'bottom'] = reach;
    }
    return out;
}

/** A medium, a label or the photographer in its own line (rowStrips) — the same shape as mediaGeometry's; null where it has none. */
export function rowLineGeometry(cell, key, W, H, mm, text, strips) {
    const at = strips?.at?.[key];
    if (!at || !text) return null;
    const font = BAR_FONT * mm, edge = BAR_EDGE * mm, h = font * 1.1;
    const w = mediaCanvas().measureText(text).width * font / 100;
    return {
        x: cell[key].endsWith('r') ? W - edge - w : edge,
        y: at.side === 't' ? at.off : H - at.off - h,
        w, h, font, label: text, line: true,
    };
}

/**
 * A row's medium, label and photographers where they stand — each in its
 * own line or over the pictures, as the cell asks. The page and the print ask this alike.
 */
export function rowTexts(cell, W, H, mm, rows, b, strips) {
    const medText = rowMediaLabel(rows, cell.medFull), labelText = rowLabel(cell.block, rows, cell);
    const m = cell.medLine ? rowLineGeometry(cell, 'med', W, H, mm, medText, strips) : mediaGeometry(cell, W, H, mm, medText, b);
    const lab = cell.labelLine ? rowLineGeometry(cell, 'label', W, H, mm, labelText, strips)
        : labelGeometry(cell, W, H, mm, labelText, b, m);
    const creditText = rowCredit(rows);
    const cred = cell.creditLine ? rowLineGeometry(cell, 'credit', W, H, mm, creditText, strips)
        : creditGeometry(cell, W, H, mm, creditText, b, m, lab);
    return { m, lab, cred };
}

/** The strips a row's cell keeps (rowStrips), from the cell and its rows. */
export function rowStripsOf(cell, rows, mm, barOwn) {
    return rowStrips(cell, mm, cell.medLine ? rowMediaLabel(rows, cell.medFull) : '',
        cell.labelLine ? rowLabel(cell.block, rows, cell) : '', barOwn, cell.creditLine ? rowCredit(rows) : '');
}

/**
 * Draw a row into a context whose origin is the cell's corner. `imageOf`
 * gives a row's loaded picture, or null — then its frame stays a quiet
 * grey until the picture is there. `edge`: the plate's fill past the
 * picture's edge (edgefill.js) — the editor and the print pass it, the
 * strip's small previews do not. A count's frame never reaches past the
 * picture and takes none.
 *
 * WHOEVER CHANGES HOW A ROW COMES OUT RAISES ROW_DRAWING (plates.js,
 * pageHash). A plate's page is kept as a JPG in its maker's cloud and
 * counts as current while its hash stands — and the hash names what the
 * page is drawn FROM, not how. Without the number raised, every page
 * drawn before the change stays as it was, on every device, until its
 * plate is edited (found 20.12.2026, the day the row's empty end took a
 * colour and nobody's kept page showed it).
 */
export function drawSporeRow(ctx, rows, sort, geo, imageOf, edge = null) {
    const drawn = new Set();   // the frames that hold their picture — rowEndFill reads its colour off them
    // Cutouts and counts stand in the order they were set — a length says nothing there.
    (rows[0]?.crop !== undefined || rows[0]?.count ? rows : sporeOrder(rows, sort)).forEach((r, i) => {
        const x = geo.x0 + (i % geo.cols) * (geo.fw + geo.gap);
        const y = geo.y0 + Math.floor(i / geo.cols) * (geo.fh + geo.gap);
        ctx.save();
        ctx.beginPath();
        ctx.rect(x, y, geo.fw, geo.fh);
        ctx.clip();
        const img = imageOf(r);
        if (img) {
            drawn.add(i);
            ctx.translate(x + geo.fw / 2, y + geo.fh / 2);
            // A part's line lies as its tab turns it; a structure stands upright.
            if (r.count) countDraw(ctx, img, r, geo.pxPerUm, { W: geo.fw, H: geo.fh });
            else if (r.part !== undefined) lineDraw(ctx, img, r, geo.pxPerUm, { W: geo.fw, H: geo.fh }, r.direction, edge);
            else sporeDraw(ctx, img, r, geo.pxPerUm, { W: geo.fw, H: geo.fh }, edge);
        } else {
            ctx.fillStyle = '#e6e8e7';
            ctx.fillRect(x, y, geo.fw, geo.fh);
        }
        ctx.restore();
    });
    rowEndFill(ctx, geo, rows.length, drawn);
}

/**
 * THE EMPTY END OF A LAST LINE TAKES THE PICTURES' OWN GROUND (20.12.2026:
 * „In der Tafel bei den Reihen kann es natürlich vorkommen, dass die letzte
 * Reihe nicht ganz gefüllt wird. Kann man da den allgemeinen Hintergrund
 * ermitteln der anderen Ausschnitte? Und das in dieser Farbe füllen?", and
 * a breath later: „Dasselbe … auch für Bildausschnittsreihen"). Until then
 * the fields after the last picture showed the row's ground — white or
 * black, a hole beside the pictures of a grey preparation.
 *
 * NEVER THE MODEL HERE, and that is the request itself: „mit unserem
 * KI-Tool würde es Sporen zeichnen bei zu großen Lücken in der letzten
 * Reihe, und falsch gezeichnete Sporen wollen wir dann natürlich nicht.
 * Lieber eine homogene Farbe". The line is drawn where he drew it: a FIELD
 * THAT HOLDS A PICTURE is carried to its edge by the model, as before
 * (edgefill.js — there it continues a picture that is there), a FIELD THAT
 * HOLDS NONE gets one plain colour.
 *
 * ONE AREA, not field by field: from the first empty field to the grid's
 * right edge, the lines between the empty fields included. The bar that
 * takes this place (rowBarOver) is measured over all the empty fields
 * together and would otherwise be crossed by those lines; and a plain
 * field framed like a picture reads as a picture that failed to load.
 *
 * THE COLOUR is read off the canvas once the frames stand (rowEdges,
 * commonColour) — so it is the colour as DRAWN, development and all, and
 * the editor, the print and the strip's small previews agree without a
 * second recipe. While the pictures are still arriving it is read off the
 * ones that are there and settles with the last; with none there, the
 * row's ground stays. The bar's ink over this place is read off the
 * canvas afterwards (inkOnCanvas) and so follows the fill by itself.
 */
function rowEndFill(ctx, geo, n, drawn) {
    const end = rowEnd(geo, n);
    if (!end || drawn.size === 0) return;
    let colour = null;
    try {
        colour = commonColour(rowEdges(ctx, geo, n, drawn));
    } catch {
        // A canvas that cannot be read keeps the row's ground there.
    }
    if (!colour) return;
    ctx.fillStyle = `rgb(${colour.join(', ')})`;
    ctx.fillRect(end.x, end.y, end.w, end.h);
}

/**
 * The empty end of a row's last line — from the first field without a
 * picture to the grid's right edge —, or null where the line is full.
 * Cell pixels, as rowGeometry's.
 */
export function rowEnd(geo, n) {
    const first = n % geo.cols;   // the column of the first empty field
    if (!(n > 0) || first === 0) return null;
    const x = geo.x0 + first * (geo.fw + geo.gap);
    return {
        x,
        y: geo.y0 + (Math.ceil(n / geo.cols) - 1) * (geo.fh + geo.gap),
        w: geo.x0 + geo.cols * geo.fw + (geo.cols - 1) * geo.gap - x,
        h: geo.fh,
    };
}

/**
 * The frames' outermost pixels, as they stand on the canvas: of every
 * frame in `drawn` its four edges, a breath inside. That ring is where a
 * frame is least its subject — the air round a spore, the margin of a
 * cutout — and most the ground the subject lies on.
 *
 * READ IN STRIPS ACROSS THE WHOLE GRID, not frame by frame: one pixel row
 * along each line's upper and lower edge, one pixel column along each
 * column's left and right edge — two readings per line and per column
 * instead of four per frame, and the pieces between the frames (the row's
 * own lines) are simply not taken. Coordinates through the context's
 * transform, like inkOnCanvas; a turned context is not read.
 *
 * @returns {Uint8ClampedArray[]} runs of RGBA pixels
 */
function rowEdges(ctx, geo, n, drawn) {
    const m = ctx.getTransform();
    if (m.b !== 0 || m.c !== 0 || !(m.a > 0) || !(m.d > 0)) return [];
    const c = ctx.canvas;
    const lines = Math.ceil(n / geo.cols);
    const X = (x) => x * m.a + m.e, Y = (y) => y * m.d + m.f;
    const colX = (col) => geo.x0 + col * (geo.fw + geo.gap);
    const lineY = (line) => geo.y0 + line * (geo.fh + geo.gap);
    // Two device pixels inside: the very edge is smoothed into the line beside it.
    const inX = Math.min(2, geo.fw * m.a / 4), inY = Math.min(2, geo.fh * m.d / 4);
    const left = Math.max(0, Math.floor(X(geo.x0))), top = Math.max(0, Math.floor(Y(geo.y0)));
    const wide = Math.min(c.width, Math.ceil(X(colX(geo.cols - 1) + geo.fw))) - left;
    const tall = Math.min(c.height, Math.ceil(Y(lineY(lines - 1) + geo.fh))) - top;
    if (wide < 1 || tall < 1) return [];
    const runs = [];
    // What of a strip lies in a frame: device pixels from..to, counted from the strip's start.
    const within = (a, b, inset, start, length) => [
        Math.max(0, Math.ceil(a + inset) - start), Math.min(length, Math.floor(b - inset) - start),
    ];
    for (let line = 0; line < lines; line++) {
        for (const y of [Y(lineY(line)) + inY, Y(lineY(line) + geo.fh) - inY - 1]) {
            const at = Math.floor(y);
            if (at < 0 || at >= c.height) continue;
            const strip = ctx.getImageData(left, at, wide, 1).data;
            for (let col = 0; col < geo.cols; col++) {
                if (!drawn.has(line * geo.cols + col)) continue;
                const [from, to] = within(X(colX(col)), X(colX(col) + geo.fw), inX, left, wide);
                if (to > from) runs.push(strip.subarray(from * 4, to * 4));
            }
        }
    }
    for (let col = 0; col < geo.cols; col++) {
        for (const x of [X(colX(col)) + inX, X(colX(col) + geo.fw) - inX - 1]) {
            const at = Math.floor(x);
            if (at < 0 || at >= c.width) continue;
            const strip = ctx.getImageData(at, top, 1, tall).data;
            for (let line = 0; line < lines; line++) {
                if (!drawn.has(line * geo.cols + col)) continue;
                const [from, to] = within(Y(lineY(line)), Y(lineY(line) + geo.fh), inY, top, tall);
                if (to > from) runs.push(strip.subarray(from * 4, to * 4));
            }
        }
    }
    return runs;
}

/**
 * THE COLOUR MOST OF THE PIXELS SHARE — „der allgemeine Hintergrund".
 * NOT THE AVERAGE, and not the median per channel: a ring of pixels round
 * spores is ground with spores, dirt and other pictures' tints in it, and
 * both would give a colour that stands in none of the frames — the mean a
 * ground muddied by every dark spore, the median of two preparations a
 * tint between the two. What is wanted is the most frequent colour itself.
 *
 * So: the pixels are sorted into coarse cubes of colour (16 steps a
 * channel), the fullest cube names the neighbourhood, and the answer is
 * the mean of the pixels NEAR its middle — taken twice, so a ground that
 * lies across a cube's wall is not cut in half by it. Where pictures of
 * different grounds stand in one row, the ground of the most pixels wins;
 * a row without any common ground still gets its most frequent shade,
 * which is the request („eine homogene Farbe") and no judgement on it.
 *
 * @param {Iterable<ArrayLike<number>>} runs RGBA pixels, as getImageData gives them
 * @returns {?number[]} [r, g, b], or null without enough opaque pixels
 */
const COLOUR_NEAR = 16;
export function commonColour(runs) {
    const cubes = new Map();   // 12 bits of colour → [count, sum r, sum g, sum b]
    let all = 0;
    for (const d of runs) {
        for (let i = 0; i + 3 < d.length; i += 4) {
            if (d[i + 3] < 255) continue;   // nothing drawn there
            const key = (d[i] >> 4) << 8 | (d[i + 1] >> 4) << 4 | d[i + 2] >> 4;
            let cube = cubes.get(key);
            if (!cube) cubes.set(key, cube = [0, 0, 0, 0]);
            cube[0]++;
            cube[1] += d[i];
            cube[2] += d[i + 1];
            cube[3] += d[i + 2];
            all++;
        }
    }
    if (all < 8) return null;
    let top = null;
    for (const cube of cubes.values()) {
        if (top === null || cube[0] > top[0]) top = cube;
    }
    let at = [top[1] / top[0], top[2] / top[0], top[3] / top[0]];
    for (let round = 0; round < 2; round++) {
        let k = 0, r = 0, g = 0, b = 0;
        for (const d of runs) {
            for (let i = 0; i + 3 < d.length; i += 4) {
                if (d[i + 3] < 255 || Math.abs(d[i] - at[0]) > COLOUR_NEAR
                    || Math.abs(d[i + 1] - at[1]) > COLOUR_NEAR || Math.abs(d[i + 2] - at[2]) > COLOUR_NEAR) continue;
                k++;
                r += d[i];
                g += d[i + 1];
                b += d[i + 2];
            }
        }
        if (k === 0) break;
        at = [r / k, g / k, b / k];
    }
    return at.map(Math.round);
}

/*
 * THE WRITING ON A PICTURE: ITS INK AND A SOFT GROUND
 * (09.11.2026: „Für alle diese Texte, die ich in Bildern oder Reihen setzen
 * kann, also Maßstabsbalken, Label, Texte und Medium, hätte ich gerne die
 * Funktion Autotextfarbe und manuell … Plus eine Option für einen …
 * verschwommenen einheitlicheren Hintergrund. Der aber mit einem Verlauf
 * ins Bild läuft"). EACH PIECE ON ITS OWN — „für jeden Text einzeln",
 * because auto may be right for the bar bottom right and wrong for the
 * medium bottom left:
 *
 *   cell.ink   {bar, med, label, credit} → 'black' | 'white'; absent: read
 *              off what lies beneath, as before.
 *   cell.soft  {bar, med, label, credit} → the picture beneath blurred or not;
 *              absent, the default (softWanted),
 *              fading into the sharp picture over SOFT_FEATHER mm on every
 *              side. NO COLOUR OF ITS OWN — the first build veiled it
 *              light or dark, and the maintainer wanted „ein verschwommenes
 *              Bild und keine Farbänderung".
 *
 * The editor draws it on pictures with the browser's backdrop blur
 * (plates.js, .plate-soft) and on rows' canvases with softOnCanvas, the
 * print with softOnCanvas everywhere — one recipe, the same numbers.
 */
/* CLOSE ROUND THE WORDS (20.11.2026: „der unscharfe
   Untergrund … spiegelt jetzt quasi die Außenlinie mit rein. Der ist etwas
   weitläufig um den Text gesetzt … Er soll ja nicht das halbe Bild
   verdecken"). It reached 2.4 mm past the writing and faded over 1.8 mm;
   once bar, medium and label moved to 1.5 mm from the top and the bottom
   (BAR_EDGE_Y), it reached past the cell's edge, and the blur took the
   white line between the pictures into itself — the browser mirrors the
   backdrop at an element's edge, the canvas reads what lies there.
   ONLY IN HEIGHT (the same minute: „nur in der Höhe etwas den unscharfen
   Bereich reduzieren. In der Breite ist es, glaube ich, ganz nett"):
   sideways it keeps its 2.4 mm and its 1.8 mm fade, where the 2.6 mm to
   the side leave room; up and down 1 mm and a fade of .8 mm, which stays
   inside the cell (1.5 − 1 > 0) and covers the words, not the picture. */
/* A LONGER FADE, WIDENED INWARD (05.12.2026: „mach mal einen längeren
   Übergang. Oben und unten können wir ihn ja nach innen verbreitern …
   dann ist zwar unter der Schrift am Rand nicht alles voll unscharf …
   aber der Übergang wäre flüssiger"). The outer edge stays where the
   paragraph above put it — SOFT_PAD and SOFT_PAD_Y are unchanged, so the
   cell's white line stays out —, only the fade grows: sideways from 1.8 to
   3 mm, up and down from .8 to 1.8 mm, both reaching under the words now
   (capped at half the box, so a single line keeps a strip of full blur in
   its middle). And it runs EASED (SOFT_EASE): a straight fade has a kink
   at either end that the eye reads as an edge. */
export const SOFT_PAD = 2.4, SOFT_PAD_Y = 1, SOFT_FEATHER = 3, SOFT_FEATHER_Y = 1.8, SOFT_BLUR = 1.2;
/** The fade's inner stops — [share of the fade, opacity], a smoothstep; plates.css repeats them. */
export const SOFT_EASE = [[.25, .16], [.5, .5], [.75, .84]];
/* MEDIUM AND LABEL ALWAYS, THE BAR ON REQUEST (09.11.2026, once
   he had seen it: „für Label und Medium zeichnen wir automatisch unten
   drunter weich … nur für den Maßstabsbalken machen wir es optional").
   A word standing on spores is read better on every picture; the bar's
   line is legible by itself and may want the picture sharp to its edge.
   soft.med / soft.label from the hours before stay stored and mean
   nothing now.
   A CHOICE FOR ALL THREE SINCE (20.11.2026: „das hätte ich
   dann doch gerne noch bei Medium und Label … jetzt, wo wir so schöne
   Einzeiler haben, hätte ich es doch gerne überall als Option"). The
   defaults stay as they were — medium and label soft, the bar sharp —, so
   a plate saved before draws the same; a medium or label switched off
   stores false, a bar switched on true, and the old true of medium or
   label simply means its default. */
export const softWanted = (cell, key) => (key === 'bar' ? cell?.soft?.bar === true : cell?.soft?.[key] !== false);
/** The ink of one piece of writing: its own choice, else the one read off the picture. */
export const inkFor = (choice, auto) => (choice === 'black' ? '#000' : choice === 'white' ? '#fff' : auto);
/** The rectangle a soft ground covers around writing at x, y, w × h. */
/* HOW STRONGLY IT BLURS (28.11.2026: „hätte ich gern einen Regler, der
   sagt, wie viel unscharf gezeichnet wird … Überall"): a share of
   SOFT_BLUR in per cent, 5 to 100 in whole per cent, 100 where none was
   set — so every plate drawn before stays as it was. THE TOP IS 100 since
   05.12.2026 („bei 100 schon so unscharf der Hintergrund, dass es
   reicht"); it was 300, and a plate saved stronger now draws at 100. The
   BOTTOM IS 5 since the same evening („der kleinste Wert soll 5 sein"),
   and the steps are whole per cent instead of fives, because the slider
   now runs on a logarithmic scale (plates.js, strengthControl) and needs
   them below 20. Where it is kept:
   softBlur on a text lying on a picture and on a distribution, and per
   piece of writing ({bar, med, label}) on a cell. Only the blur grows; the
   covered area and its fade stay, so a stronger ground hides no more of
   the picture. */
export const softStrength = (v) => Math.min(100, Math.max(5, Number(v) || 100)) / 100;
export const softRect = (x, y, w, h, mm) => ({ x: x - SOFT_PAD * mm, y: y - SOFT_PAD_Y * mm, w: w + 2 * SOFT_PAD * mm, h: h + 2 * SOFT_PAD_Y * mm });
/**
 * A soft ground into a canvas: the canvas beneath the rectangle blurred,
 * veiled, and feathered out on all four sides — then laid back. Works in
 * the canvas' own transform (the editor's device pixels, the print's
 * page). Draw every soft ground of a cell BEFORE its writing, or a later
 * one blurs the words already there.
 */
export function softOnCanvas(ctx, r, mm, strength = 1) {
    const t = ctx.getTransform();
    const dx = t.a * r.x + t.e, dy = t.d * r.y + t.f, dw = t.a * r.w, dh = t.d * r.h;
    const W = Math.max(1, Math.round(dw)), H = Math.max(1, Math.round(dh));
    const off = document.createElement('canvas');
    off.width = W;
    off.height = H;
    const o = off.getContext('2d');
    /* NO FLOOR OF ONE PIXEL (it stood here until 05.12.2026): on a row's
       canvas in the editor it turned 5 % into some 14 % and made the low
       end of the slider do nothing — the editor's CSS blur has no floor,
       and the canvas must draw what it draws. */
    o.filter = `blur(${SOFT_BLUR * strength * mm * t.a}px)`;
    o.drawImage(ctx.canvas, dx, dy, dw, dh, 0, 0, W, H);
    o.filter = 'none';
    // Feathered on all sides: two fades laid over each other keep only where both are solid.
    o.globalCompositeOperation = 'destination-in';
    // The fade sideways and the fade up and down, each no more than half its side.
    const fx = Math.min(SOFT_FEATHER * mm * t.a, W / 2), fy = Math.min(SOFT_FEATHER_Y * mm * t.a, H / 2);
    for (const [x1, y1, size, f] of [[W, 0, W, fx], [0, H, H, fy]]) {
        const fade = o.createLinearGradient(0, 0, x1, y1);
        fade.addColorStop(0, 'rgba(0,0,0,0)');
        for (const [k, a] of SOFT_EASE) fade.addColorStop(k * f / size, `rgba(0,0,0,${a})`);
        fade.addColorStop(f / size, '#000');
        fade.addColorStop(1 - f / size, '#000');
        for (const [k, a] of [...SOFT_EASE].reverse()) fade.addColorStop(1 - k * f / size, `rgba(0,0,0,${a})`);
        fade.addColorStop(1, 'rgba(0,0,0,0)');
        o.fillStyle = fade;
        o.fillRect(0, 0, W, H);
    }
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(off, dx, dy);
    ctx.restore();
}

/**
 * The writing of a cell into a canvas — bar, medium, label, photographer — each with its
 * own ink and soft ground, in the one order that works: every ink read
 * first (off the bare picture), then every soft ground, then every word —
 * a ground laid later would blur the words already standing.
 * parts: [{key: 'bar'|'med'|'label'|'credit', x, y, w, h, auto: () => ink,
 * draw: ink => …, soft: false where no ground belongs — a row's bar in its
 * own line}].
 */
export function writeOnCanvas(g, cell, mm, parts) {
    const inks = parts.map(p => inkFor(cell?.ink?.[p.key], p.auto()));
    for (const p of parts) {
        if (p.soft !== false && softWanted(cell, p.key)) softOnCanvas(g, softRect(p.x, p.y, p.w, p.h, mm), mm, softStrength(cell?.softBlur?.[p.key]));
    }
    parts.forEach((p, i) => p.draw(inks[i]));
}

/**
 * A row's writing for writeOnCanvas, in the editor and the print alike: the
 * bar — its ink off the row's ground in a line of its own (rowInk), off the
 * pictures when it lies over them, and a soft ground only there —, then
 * medium, label and photographers, their ink off whatever lies beneath
 * (inkOnCanvas). `words` is what rowTexts() found.
 */
export function rowWriting(g, cell, b, words, look) {
    const parts = [];
    if (b) {
        parts.push({ key: 'bar', x: b.x, y: b.y, w: b.len, h: b.boxH, soft: !!cell.barOver,
            auto: () => (cell.barOver ? inkOnCanvas(g, b.x, b.y, b.x + b.len, b.y + b.boxH) : rowInk(look)),
            draw: ink => drawBar(g, b, ink) });
    }
    // In a line of its own (rowStrips) a text stands on the row's ground, as the bar there: that ink, no soft ground.
    for (const [key, w] of [['med', words.m], ['label', words.lab], ['credit', words.cred]]) {
        if (w) parts.push({ key, x: w.x, y: w.y, w: w.w, h: w.h, soft: !w.line,
            auto: () => (w.line ? rowInk(look) : inkOnCanvas(g, w.x, w.y, w.x + w.w, w.y + w.h)), draw: ink => drawMedia(g, w, ink) });
    }
    return parts;
}

/** The medium into a canvas, as .plate-med draws it in the DOM. */
export function drawMedia(ctx, m, ink, x = 0, y = 0) {
    ctx.save();
    ctx.fillStyle = ink;
    ctx.font = `400 ${m.font}px ${PAGE_FONT}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(m.label, x + m.x, y + m.y + m.h / 2 + TYPE_FOOT * m.font);
    ctx.restore();
}

/** A bar into a canvas — label above the line, as .plate-bar draws it in the DOM. */
export function drawBar(ctx, b, ink, x = 0, y = 0) {
    ctx.save();
    ctx.fillStyle = ink;
    ctx.font = `400 ${b.font}px ${PAGE_FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    // The label's line box is 1.1 of its size, as .plate-bar draws it.
    ctx.fillText(b.label, x + b.x + b.len / 2, y + b.y + b.font * 1.1 / 2 + TYPE_FOOT * b.font);
    ctx.fillRect(x + b.x, y + b.y + b.font * 1.1 + b.gap, b.len, b.thick);
    ctx.restore();
}
