/**
 * A FIND'S PHOTO AS A FILE TO TAKE AWAY — the making behind „Foto
 * exportieren": one photo out of the viewer (photowindow.js, exportOpen) and
 * several at once out of the gallery's choice (picturepick.js, exportOpen).
 *
 * OUT OF photowindow.js ON 29.12.2026, when the second caller came („Wir
 * haben ja schon ein Auswählen an der Seite, in der Sidebar. Dort könnten
 * wir quasi auch den Mehrfachexport reinpacken" — „eben genau das gleiche,
 * nur mit mehreren Dateien"). The questions are asked by one window
 * (exportwindow.js) and the file is made in one place, here; a second making
 * beside the viewer's would drift at the first new question. The picture
 * archives' older pictures keep their own (archiveexport.js): their original
 * comes by another road and nothing in them is developed or calibrated.
 *
 * WHAT A FILE IS: the ORIGINAL with the valid edit rendered over it, made
 * smaller and sharpened where asked; over it the measures and the writing
 * (exportnotes.js), the watermark, the scale bar on top; then camera, moment
 * and place written into it as the window's ticks say, and the author always.
 */

import { t } from './i18n.js';
import { request } from './api.js';
import { developFile, developClean, geoSet, geoView } from './develop.js';
import { drawMark, loadLogo, exportSize, scaleCanvas, flatCanvas, sharpenCanvas } from './exportmark.js';
import { webpCan, exportName } from './exportwindow.js';
import { readCamera, stampJpeg, stampWebp } from './exifstamp.js';
import { originalBlob } from './originalcache.js';
import { findDetails, nameDay, namePlace } from './finddetails.js';
import { barGeometry, umPerShownPx, PAGE_FONT } from './plateparts.js';
import { exportNotes, exportNotesDraw, measuresKnown, notesKnown } from './exportnotes.js';
import { vocab } from './vocabulary.js';

/* --- The scale bar ---------------------------------------------------------
   29.12.2026: „und dann eben optional mit Maßstabsbalken". Until then an
   exported micrograph carried none, and posted anywhere it said nothing
   about its size; a plate was the only way out with a bar.

   ITS LENGTH AND PLACE ARE THE PLATE'S (barGeometry: a round length near a
   fifth of the width, never shorter than its own words), ITS DRESS IS THE
   VIEWER'S: the account's colour with its edge (Einstellungen → Fotos →
   Messen), in the corner it was dragged to there. The plate's black or white
   read off the picture was the other candidate; but the file is „the photo
   as you see it", and an edge reads on any ground. */

/** The bar's letters as a share of the file's long edge, at the account's usual text size (16). */
const BAR_LETTERS = .022;
/** The bar's length as a share of the file's width, before it is rounded down. */
const BAR_SHARE = .22;

/** Whether a photo knows its scale — only then it can carry a bar. */
export const barKnown = (subject) => umPerShownPx({ scale: subject?.scale, w: Number(subject?.width) || 1 }, 1, null) !== null;

/** Of these photos: how many know their scale, hold measures, hold writing — what the window's ticks can do (exportwindow.js, `drawn`). */
export const drawnKnown = (subjects) => ({
    bar: subjects.filter(barKnown).length,
    measures: subjects.filter(measuresKnown).length,
    notes: subjects.filter(notesKnown).length,
});

/**
 * Where the bar stands in a file of W × H pixels, or null where there is
 * none to draw.
 * @param {object} subject  the photo's record (scale, width)
 * @param {number} natural  the original's width in pixels
 * @param {number} shown    how many of the original's pixels the file is wide (a cut picture shows fewer)
 * @param {{x, y, w, h}[]} taken  what the watermark already covers — the bar stands beyond it
 */
export function exportBar(subject, natural, shown, W, H, { fontPx = 16, taken = [] } = {}) {
    const um = umPerShownPx({ scale: subject?.scale, w: Number(subject?.width) || 0 }, natural, { w: natural });
    if (um === null || !(W > 0) || !(shown > 0)) return null;
    const font = Math.max(W, H) * BAR_LETTERS * Math.min(2, Math.max(.6, (fontPx || 16) / 16));
    const corner = subject.scale.corner ?? 'br';
    // The plate reckons in millimetres of its page; its letters are 3 mm there, so a third of ours is „one millimetre".
    const b = barGeometry({ bar: corner }, W, H, font / 3, um * shown / W, BAR_SHARE);
    // A photo so close that not even one µm fits across it.
    if (!b || b.len > W * .9) return null;
    /* BEYOND THE WATERMARK (the copyright line rests bottom right by
       default, and so does the bar): further in, never across it. Where the
       watermark leaves no room the bar keeps its corner and lies over it —
       a bar nobody can read would be worse. */
    const up = corner.startsWith('b'), air = font * .5;
    let y = b.y;
    for (const m of [...taken].sort((p, q) => (up ? q.y - p.y : p.y - q.y))) {
        const beside = m.x > b.x + b.len + air || m.x + m.w < b.x - air || m.y > y + b.boxH + air || m.y + m.h < y - air;
        if (!beside) y = up ? m.y - air - b.boxH : m.y + m.h + air;
    }
    return y >= 0 && y + b.boxH <= H ? { ...b, y } : b;
}

/** The bar drawn: its words over its line, both in one colour with an edge round them. */
export function exportBarDraw(ctx, b, { scale_color = '#000000', scale_seam_color = '#ffffff' } = {}) {
    const edge = Math.max(1, b.font * .07);
    const lineY = b.y + b.font * 1.1 + b.gap, midX = b.x + b.len / 2, midY = b.y + b.font * 1.1 / 2;
    ctx.save();
    ctx.font = `600 ${b.font}px ${PAGE_FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    /* The edge first and the colour over it: a stroke lies half inside the
       letters, and drawn last it would make them thinner (app.css,
       .photo-scalebar, met the same). Three quarters strong, as there. */
    ctx.globalAlpha = .75;
    ctx.fillStyle = ctx.strokeStyle = scale_seam_color;
    ctx.lineWidth = edge * 2;
    ctx.lineJoin = 'round';
    ctx.strokeText(b.label, midX, midY);
    ctx.fillRect(b.x - edge, lineY - edge, b.len + 2 * edge, b.thick + 2 * edge);
    ctx.globalAlpha = 1;
    ctx.fillStyle = scale_color;
    ctx.fillText(b.label, midX, midY);
    ctx.fillRect(b.x, lineY, b.len, b.thick);
    ctx.restore();
}

/* --- The names ------------------------------------------------------------ */

/**
 * A file name no other file of the same export has: „Sporen.jpg", then
 * „Sporen 2.jpg". A pattern without the photo's own name gives every photo
 * of a find the same one, and the browser would put its „(1)" behind them in
 * the order they happen to arrive.
 * @param {Set<string>} taken  the names given so far; the new one is added
 */
export function nameFree(name, taken) {
    const at = name.lastIndexOf('.');
    const stem = at > 0 ? name.slice(0, at) : name, end = at > 0 ? name.slice(at) : '';
    let free = name;
    for (let n = 2; taken.has(free.toLowerCase()); n++) free = `${stem} ${n}${end}`;
    taken.add(free.toLowerCase());
    return free;
}

/* --- The making ----------------------------------------------------------- */

/**
 * The exporter of a page. A photo is {kind: 'cloud' | 'photo', subject}: a
 * recording in somebody's cloud or a voucher photo, and its record.
 *
 * @param {object} host
 *   start           the page's start data: baseUrl, user
 *   measureStyle    the account's measuring style — its `export` part and the bar's dress
 *   status(text, isError)
 */
export function photoExporter({ start, measureStyle, status }) {
    /** The account's export style (includes/export_style.php) — author, file name, templates. */
    const style = () => measureStyle.export ?? { artist: '', copyright: '', owner_in_file: false, file_name: '', marks: [] };

    /** A name pattern changed in the window is the account's from now on. */
    function saveFileName(pattern) {
        if (!measureStyle.export) return;
        const next = { ...measureStyle.export, file_name: pattern };
        measureStyle.export = next;
        request('measure_style.php', { method: 'POST', body: JSON.stringify({ export: next }) })
            .then((answer) => { if (answer.measure_style?.export) measureStyle.export = answer.measure_style.export; })
            .catch(() => status(t('Der Dateiname ließ sich nicht merken.'), true));
    }

    /** Who took the photo — whoever is named with it, else the viewer (photowindow.js, authorOf). */
    const author = (subject) => String(subject?.photographer || subject?.taken_by || '').trim()
        || String(start.user?.finder || start.user?.name || '').trim();

    /** The photo's own name, cleaned as the server cleans a file name — {Motiv}. */
    function motif({ kind, subject }) {
        const own = kind === 'cloud' ? String(subject.name ?? '') : String(subject.title ?? '');
        return own.replace(/\.[a-z0-9]{2,5}$/i, '').replace(/[\/\\:*?"<>|\x00-\x1f]+/g, ' ')
            .replace(/\s+/g, ' ').trim().slice(0, 180) || `Bild ${subject.id}`;
    }

    /** What the placeholders stand for in this export (exportmark.js, fillPlaceholders).
     *  FOR THE FILE NAME, day and place as YASAIMAPP writes them in every
     *  picture's name in the cloud — 2026-08-14 and „DE,THU, Arenshausen"
     *  (finddetails.js, nameDay/namePlace; 08.11.2026). On the
     *  picture itself, in a watermark, they stay as one reads them. */
    function values(photo, point, forFile = false) {
        const details = findDetails(point, true);
        const own = {
            // The picture's own author, never the exporter's.
            Urheber: author(photo.subject),
            Jahr: String(new Date().getFullYear()),
            Art: details.species ?? '',
            Datum: details.date ?? '',
            Fundnummer: details.number ?? '',
            Motiv: vocab(motif(photo)),
            Ort: details.place ?? '',
        };
        /* THE FILE KEEPS THE STORED WORD, the watermark shows the international
           one (vocabulary.js; 23.11.2026: „Dateinamen bleiben deutsch"). */
        return forFile ? { ...own, Datum: nameDay(point), Ort: namePlace(point), Motiv: motif(photo) } : own;
    }

    /**
     * One photo made into its file. Throws, with a sentence for the user,
     * where it cannot be made.
     *
     * @param {{kind, subject, develop?}} photo  `develop` — the settings to render; without it the photo's valid edit
     * @param {object} point   the find it belongs to
     * @param {object} choice  the window's answers (exportwindow.js)
     * @returns {Promise<{name: string, type: string, bytes: Uint8Array}>}
     */
    async function make(photo, point, { format, quality, size, sharpen, markId, pattern, drawn = {},
        carry = { place: false, camera: true, taken: true } }) {
        const { kind, subject } = photo;
        const settings = developClean('develop' in photo ? photo.develop : subject.develop) ?? {};
        const webp = format === 'webp' && webpCan();
        const type = webp ? 'image/webp' : 'image/jpeg';
        const mark = (style().marks ?? []).find((m) => m.id === markId) ?? null;
        const words = values(photo, point);
        // THE ORIGINAL, whatever the window shows — a preview would make a small file.
        // A recording through the desk's cache (originalcache.js), a voucher photo from our server.
        const original = await originalBlob(subject, kind === 'cloud'
            ? `${start.baseUrl}pages/cloud_thumb.php?id=${subject.id}&original=1`
            : `${start.baseUrl}pages/photo.php?id=${subject.id}`, kind)
            .catch(() => { throw new Error(t('Das Original kam nicht an.')); });
        /* WHAT THE FILE CARRIES, as the window's ticks say: camera and
           exposure, the moment of the shot, and the find's place. */
        const { make: camera, model, shot, taken } = await readCamera(original);
        const gps = carry.place && point && point.lat != null && point.lon != null
            ? { lat: Number(point.lat), lon: Number(point.lon), alt: point.elevation_m ?? null } : null;
        const logo = mark?.logo?.on ? await loadLogo(start.baseUrl, mark.logo.file) : null;
        const img = new Image();
        const at = URL.createObjectURL(original);
        // The load event and not decode(), which a page in the background may leave hanging.
        const opened = await new Promise((resolve) => {
            img.addEventListener('load', () => resolve(true), { once: true });
            img.addEventListener('error', () => resolve(false), { once: true });
            img.src = at;
        });
        setTimeout(() => URL.revokeObjectURL(at), 0);
        if (!opened) throw new Error(t('Das Original ließ sich nicht öffnen.'));
        const shown = geoSet(settings) ? geoView(settings, img.naturalWidth, img.naturalHeight).cw : img.naturalWidth;
        /* THE LAST STEPS on the rendered canvas: smaller (in halving
           steps), sharpened where it was made smaller; then what is drawn
           over it, at the size the file will have, so letters and lines are
           never shrunk or sharpened with the photo and the watermark's share
           of the long edge is what its template says. The measures first,
           the scale bar last, because it must be read. */
        const finish = (canvas) => {
            const { w, h, k } = exportSize(canvas.width, canvas.height, size);
            let out = canvas;
            if (k < 1) out = sharpenCanvas(scaleCanvas(canvas, w, h), sharpen);
            const overlay = drawn.measures || drawn.notes ? exportNotes(subject, { w: img.naturalWidth, h: img.naturalHeight }, settings,
                out.width, out.height, { measures: drawn.measures, notes: drawn.notes, fontPx: measureStyle.font_px }) : null;
            const barWanted = drawn.bar && barKnown(subject);
            if (out === canvas && (mark || barWanted || overlay)) out = flatCanvas(canvas);
            const ctx = out.getContext('2d');
            if (overlay) exportNotesDraw(ctx, overlay, measureStyle);
            const covered = mark ? drawMark(ctx, out.width, out.height, mark, words, logo) : [];
            const b = barWanted ? exportBar(subject, img.naturalWidth, shown, out.width, out.height,
                { fontPx: measureStyle.font_px, taken: covered }) : null;
            if (b) exportBarDraw(ctx, b, measureStyle);
            return out;
        };
        const made = await developFile(img, settings, { quality: quality / 100, type, finish, of: `${kind}:${subject.id}` });
        const name = exportName(pattern, values(photo, point, true), webp ? 'webp' : 'jpg');
        const bytes = (webp ? stampWebp : stampJpeg)(new Uint8Array(await made.blob.arrayBuffer()), {
            from: { w: img.naturalWidth, h: img.naturalHeight },
            to: { w: made.width, h: made.height },
            originalName: kind === 'cloud' ? String(subject.name ?? '') : String(subject.title ?? name),
            when: new Date(),
            developed: true,
            ...(carry.camera ? { make: camera, model, shot } : {}),
            ...(carry.taken ? { taken } : {}),
            gps,
            // Without the place, no name that could carry it (exifstamp.js, noteText).
            hideName: !carry.place,
            /* THE AUTHOR, ALWAYS, AND ONLY THE NAME (08.11.2026:
               „ein Export geht nicht ohne den Urheber", „das sollte nur der
               Name sein … einfach nur der Urhebername. Was in die Datei
               kommt"): Artist and Copyright both carry the author's name;
               whether it also lies on the picture is the template's. */
            ...(words.Urheber ? { artist: words.Urheber, copyright: words.Urheber } : {}),
        });
        return { name, type, bytes };
    }

    return { style, saveFileName, values, make };
}
