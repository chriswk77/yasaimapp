/**
 * THE MEASURES AND THE WRITING ON AN EXPORTED PHOTO (29.12.2026: „mache auch
 * Beschriftung und Bemaßung dazu"). Until then a photo's file never carried
 * what is drawn over it — a plate was the only way out with it.
 *
 * THE SHAPES ARE THE PLATE'S (plateannot.js, noteShapes): it already draws a
 * photo's lines, rectangles, texts, arrows and counting boxes onto a canvas,
 * turned and cut as the photo is seen (plateparts.js, picView). What the file
 * does differently:
 *
 *   - ITS OWN SIZES. A text is as large as it was written; the plate gives
 *     all its pictures one voice, a file stands alone.
 *   - THE NUMBERS KEEP APART, as in the viewer (measuredraw.js,
 *     edgeLabelPlaces): twenty spores side by side are the usual photo here.
 *   - THE SECTORS of counted lamellae are drawn too; a plate shows them in a
 *     row of their own.
 *
 * ALL OF A PHOTO'S SERIES, not the one the viewer happens to show: several
 * photos leave in one go, and none of them stands open. A part's lines stay
 * out, as they do under „Alles" in the viewer („das müllt bei ein paar
 * Messungen dann komplett die Seite zu") — and so do the cutouts, which
 * measure nothing.
 */

import { t } from './i18n.js';
import { measureLabel, measurePart, sectorDraw } from './measurestats.js';
import { boxLabel, edgeLabelPlaces } from './measuredraw.js';
import { picView, umPerShownPx, PAGE_FONT } from './plateparts.js';
import { MEASURE_TYPES, NOTE_TYPES, noteShapes, drawNotes } from './plateannot.js';

/** The numbers' letters as a share of the file's long edge, at the account's usual text size (16) — what the viewer shows with the photo fitted into a window. */
const LETTERS = .012;
/** Never smaller than this many pixels: a photo made small for a forum has to stay readable. */
const LETTERS_MIN = 11;
/** The lines as a share of the long edge. */
const HAIR = 1 / 1300;

const isMeasure = (m) => Array.isArray(m?.points) && (m.type === 'sector' ? m.points.length === 3
    : MEASURE_TYPES.includes(m.type) && m.points.length >= 2 && measurePart(m) === '');
// A counting box stands for a real size: without a scale the viewer shows none either.
const isNote = (m, scaled) => NOTE_TYPES.includes(m?.type) && Array.isArray(m.points)
    && (m.type === 'text' ? String(m.text ?? '').trim() !== '' : m.type === 'arrow' ? m.points.length >= 2 : scaled && Array.isArray(m.um));
const scaled = (subject) => umPerShownPx({ scale: subject?.scale, w: Number(subject?.width) || 1 }, 1, null) !== null;

/** Whether a photo holds measures the file could show. */
export const measuresKnown = (subject) => (subject?.measures ?? []).some(isMeasure);
/** Whether it holds writing: texts, arrows, counting boxes. */
export const notesKnown = (subject) => (subject?.measures ?? []).some((m) => isNote(m, scaled(subject)));

/**
 * What lies over a file of W × H pixels.
 *
 * @param {object} subject   the photo's record (measures, scale, width)
 * @param {{w, h}} natural   the original's pixels
 * @param {object} settings  the edit it is rendered with — its turn, its cut
 * @param {{measures?: boolean, notes?: boolean, fontPx?: number}} want
 * @returns {{shapes: object[], sectors: {m: object, across: number}[], hair: number}}
 *          `across` — the file's pixels per pixel of that sector's points
 */
export function exportNotes(subject, natural, settings, W, H, { measures = false, notes = false, fontPx = 16 } = {}) {
    const known = scaled(subject);
    const wanted = (subject?.measures ?? []).filter((m) => (measures && isMeasure(m)) || (notes && isNote(m, known)));
    const long = Math.max(W, H);
    const hair = Math.max(1, long * HAIR);
    const px = Math.max(LETTERS_MIN, long * LETTERS * Math.min(2.25, Math.max(.6, (fontPx || 16) / 16)));
    /* A record's own width is the calibration's fallback and nothing else;
       the measures' is the original's, as it lies here. */
    const pic = picView({ w: natural.w, h: natural.h, develop: settings, measures: wanted });
    const um = umPerShownPx({ scale: subject?.scale, w: Number(subject?.width) || 0 }, natural.w, { w: natural.w });
    const umPerPx = um === null ? null : um * pic.w / W;
    // What is wanted was sorted out above: every layer left is ticked, for the writing and for the measures.
    const layers = [...new Set(pic.measures.map(measureLabel))];
    const shapes = noteShapes(pic, layers, { left: 0, top: 0, pw: W }, umPerPx, px, layers, true);
    numbersApart(shapes);
    const sectors = pic.measures.filter((m) => m.type === 'sector').map((m) => ({ m, across: W / (m.width || pic.w) }));
    return { shapes, sectors, hair };
}

/** Every number beside its own edge and off the others — the viewer's rule, over all of the file. */
function numbersApart(shapes) {
    const requests = [], put = [];
    for (const sh of shapes) {
        if (sh.kind === 'label' && sh.edge) {
            const [a, b] = sh.edge;
            // A bare line's number may take either side, a rectangle's stays outside.
            requests.push({ x1: a[0], y1: a[1], x2: b[0], y2: b[1], text: sh.text, fontSize: sh.px,
                ...(sh.free ? {} : { awayX: sh.away[0], awayY: sh.away[1] }) });
            put.push(sh);
        } else if (sh.kind === 'box') {
            // Its size, and what was counted in it, under its lower edge.
            const [p, , r, s] = sh.corners;
            const n = (sh.ref.count ?? []).length;
            sh.label.text = n > 0 ? t('%s · %d gezählt', boxLabel(sh.ref), n) : boxLabel(sh.ref);
            requests.push({ x1: s[0], y1: s[1], x2: r[0], y2: r[1], text: sh.label.text, fontSize: sh.label.px,
                awayX: (r[0] + s[0]) / 2 - (p[0] + r[0]) / 2, awayY: (r[1] + s[1]) / 2 - (p[1] + r[1]) / 2 });
            put.push(sh.label);
        }
    }
    edgeLabelPlaces(requests, PAGE_FONT, 0).forEach(({ box, ang, leader }, i) => {
        Object.assign(put[i], { x: box.cx, y: box.cy, angle: ang });
        if (leader) shapes.push({ kind: 'stroke', pts: [[leader[0], leader[1]], [leader[2], leader[3]]], closed: false, seam: true });
    });
}

/** Lay it over the photo, in the account's line colours. */
export function exportNotesDraw(ctx, { shapes, sectors, hair }, { line_color = '#000000', seam_color = '#ffffff' } = {}) {
    ctx.save();
    ctx.textBaseline = 'alphabetic';
    for (const { m, across } of sectors) sectorDraw(ctx, m, across, hair, { line: line_color, seam: seam_color, dot: 4 });
    // What was counted in a box: light, so the pore under it still shows (photowindow.js, drawMeasure).
    for (const sh of shapes) {
        if (sh.kind !== 'box') continue;
        for (const [x, y] of boxPoints(sh)) {
            ctx.beginPath();
            ctx.arc(x, y, 4 * hair, 0, Math.PI * 2);
            ctx.globalAlpha = .55;
            ctx.fillStyle = line_color;
            ctx.fill();
            ctx.globalAlpha = 1;
            ctx.lineWidth = hair;
            ctx.strokeStyle = seam_color;
            ctx.stroke();
        }
    }
    drawNotes(ctx, shapes, { line_color, seam_color }, hair, 0, 0);
    ctx.restore();
}

/** A box's counted points in the file's pixels: they are kept in µm from its middle, along its sides. */
export function boxPoints(sh) {
    const [a, b, c] = sh.corners, [umW, umH] = sh.ref.um;
    const cx = (a[0] + c[0]) / 2, cy = (a[1] + c[1]) / 2;
    return (sh.ref.count ?? []).map(([u, v]) => [
        cx + (b[0] - a[0]) * u / umW + (c[0] - b[0]) * v / umH,
        cy + (b[1] - a[1]) * u / umW + (c[1] - b[1]) * v / umH,
    ]);
}
