/**
 * THE EXPORT WINDOW (includes/export_window.php) — the questions before a
 * picture is downloaded: format and quality, size and sharpening, a
 * watermark template, what is drawn over the photo (scale bar, measures,
 * writing), what the file carries, its name.
 *
 * ONE WINDOW, THREE CALLERS (13.11.2026: „genauso wie bei dem
 * Bildexport beim Bildbetrachter"): the photo window's „Foto exportieren"
 * (photowindow.js, developExport), the picture archives' photo stage
 * (archiveexport.js) and, since 29.12.2026, the photos ticked in the gallery
 * (picturepick.js — „eben genau das gleiche, nur mit mehreren Dateien"). It
 * moved out of photowindow.js on the first day; what differs between them —
 * which picture, what its placeholders stand for, how the file is made — is
 * the caller's `host`, handed in each time it opens:
 *
 *   style()            the account's export style (includes/export_style.php)
 *   saveFileName(p)    keep a changed name pattern as the account's
 *   source()           {w, h} the original will have, or null when unknown
 *   values(forFile)    what the placeholders stand for (exportmark.js)
 *   canPlace           whether the find's coordinates may go into the file
 *   many               OPTIONAL: how many files one press makes, where it is
 *                      more than one — source() then says null, values() is
 *                      the first photo's, and the choice carries `pack`:
 *                      'zip' for all of them in one archive, 'single'
 *   drawn              OPTIONAL: {bar, measures, notes} — how many of the
 *                      photos have each of them (photoexport.js, drawnKnown);
 *                      without it the question is not asked
 *   run(choice)        make and download the file, or the files
 *
 * THE ANSWERS ARE KEPT ON THE DEVICE (settings: exportFormat, exportQuality,
 * exportSize, exportSharpen, exportMark, exportDrawn, exportCarry,
 * exportPack), shared by all callers, so the archive export starts where the last find export ended.
 */

import { t } from './i18n.js';
import { settings } from './settings.js';
import { fillPlaceholders, exportSize, placeholderButtons, FILE_NAME_DEFAULT } from './exportmark.js';

/** Whether this browser writes WebP — asked once, of a canvas of one pixel. */
let webpWritable = null;
export function webpCan() {
    if (webpWritable === null) {
        const c = document.createElement('canvas');
        c.width = c.height = 1;
        webpWritable = c.toDataURL('image/webp').startsWith('data:image/webp');
    }
    return webpWritable;
}

/** The file's name: a pattern (the window's field, the account's by default), then the format's ending. */
export function exportName(pattern, values, ext) {
    const stem = fillPlaceholders(pattern || FILE_NAME_DEFAULT, values)
        .replace(/[\/\\:*?"<>|\x00-\x1f]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 180);
    return `${stem || values.Motiv}.${ext}`;
}

/** Hand a made file to the browser as a download. */
export function exportDownload(file) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(file);
    a.download = file.name;
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 60_000);
}

/** The window's answers as the device last gave them — format, quality, size, sharpening, template, what it carries. */
function lastChoice(style) {
    const format = settings.get('exportFormat', 'jpeg') === 'webp' && webpCan() ? 'webp' : 'jpeg';
    const quality = Math.min(100, Math.max(50, Number(settings.get('exportQuality', 92)) || 92));
    const kept = settings.get('exportSize', null);
    const size = {
        kind: ['full', 'edge', 'share'].includes(kept?.kind) ? kept.kind : 'full',
        edge: Math.min(8192, Math.max(100, Number(kept?.edge) || 2048)),
        share: Math.min(100, Math.max(5, Number(kept?.share) || 50)),
    };
    const sharpen = ['none', 'light', 'strong'].includes(settings.get('exportSharpen')) ? settings.get('exportSharpen') : 'light';
    const marks = style.marks ?? [];
    const markId = marks.some((m) => m.id === settings.get('exportMark')) ? settings.get('exportMark') : '';
    // What the file carries — the place off, camera and moment on, as before there was a choice.
    const keptCarry = settings.get('exportCarry', null);
    const carry = {
        place: keptCarry?.place === true,
        camera: keptCarry?.camera !== false,
        taken: keptCarry?.taken !== false,
    };
    // Nothing drawn over the photo unless ticked: until 29.12.2026 a file was the bare photo.
    const keptDrawn = settings.get('exportDrawn', null);
    const drawn = Object.fromEntries(DRAWN.map((k) => [k, keptDrawn?.[k] === true]));
    return { format, quality, size, sharpen, markId, drawn, carry };
}

/** What the file can show over the photo — the ticks of „Was steht auf dem Foto?". */
const DRAWN = ['bar', 'measures', 'notes'];

let wired = null;     // the window's elements, once bound
let current = null;   // the host of the export the window is open for

/** Bind the window once per page — the first open does it. */
function wire() {
    if (wired) return wired;
    const win = document.getElementById('photo-export-window');
    if (!win) return null;
    const form = document.getElementById('photo-export-form');
    const quality = document.getElementById('photo-export-quality');
    const qualityShown = document.getElementById('photo-export-quality-shown');
    const nameField = document.getElementById('photo-export-name');
    wired = { win, form, quality, qualityShown, nameField };

    /* THE FILE'S NAME IN THE WINDOW (08.11.2026: „den Dateinamen
       … machen wir gleich beim Fenster schon, im Fenster"): the pattern, a
       button per placeholder that puts it where the caret stands, and the
       name it makes for this very picture beneath. Date and place said as
       the file name writes them. */
    document.getElementById('photo-export-chips')?.append(placeholderButtons(nameField, () => nameSay(), {
        Datum: () => t('das Funddatum, als 2026-08-14'),
        Ort: () => t('der Fundort, als DE,THU, Arenshausen'),
    }));
    quality.addEventListener('input', () => { qualityShown.textContent = `${quality.value} %`; });
    form.addEventListener('input', () => { sizeSay(); nameSay(); });
    form.addEventListener('change', () => { sizeSay(); nameSay(); });
    // A number typed, or a quick button pressed, chooses its answer too.
    for (const [id, kind] of [['photo-export-edge', 'edge'], ['photo-export-share', 'share']]) {
        document.getElementById(id)?.addEventListener('focus', () => {
            form.querySelector(`input[name="photo-export-size"][value="${kind}"]`).checked = true;
            sizeSay();
        });
    }
    document.getElementById('photo-export-quick')?.addEventListener('click', (e) => {
        const b = e.target.closest('[data-edge]');
        if (!b) return;
        document.getElementById('photo-export-edge').value = b.dataset.edge;
        form.querySelector('input[name="photo-export-size"][value="edge"]').checked = true;
        sizeSay();
    });
    document.getElementById('photo-export-cancel')?.addEventListener('click', () => win.close());
    form.addEventListener('submit', (e) => {
        e.preventDefault();
        if (!current) return;
        const host = current;
        const pick = (name, fallback) => form.querySelector(`input[name="${name}"]:checked`)?.value ?? fallback;
        const choice = {
            format: pick('photo-export-format', 'jpeg') === 'webp' ? 'webp' : 'jpeg',
            quality: Number(quality.value) || 92,
            size: {
                kind: pick('photo-export-size', 'full'),
                edge: Math.min(8192, Math.max(100, Number(document.getElementById('photo-export-edge').value) || 2048)),
                share: Math.min(100, Math.max(5, Number(document.getElementById('photo-export-share').value) || 50)),
            },
            sharpen: pick('photo-export-sharpen', 'light'),
            markId: pick('photo-export-mark', ''),
            drawn: Object.fromEntries(DRAWN.map((k) => [k, host.drawn?.[k] > 0 && drawnBox(k).checked])),
            pattern: nameField.value.trim() || FILE_NAME_DEFAULT,
            carry: Object.fromEntries(['place', 'camera', 'taken'].map((k) =>
                [k, !!form.querySelector(`input[name="photo-export-carry"][value="${k}"]`)?.checked])),
        };
        // Where the coordinates may not go, they do not — whatever an earlier export left ticked.
        if (!host.canPlace) choice.carry.place = false;
        if (host.many > 1) {
            choice.pack = pick('photo-export-pack', 'zip') === 'single' ? 'single' : 'zip';
            settings.set('exportPack', choice.pack);
        }
        /* A pattern changed here is the account's from now on — the same one
           Einstellungen → Fotos → Export shows; the next export starts with it. */
        if (choice.pattern !== (host.style().file_name || FILE_NAME_DEFAULT)) host.saveFileName(choice.pattern);
        settings.set('exportFormat', choice.format);
        settings.set('exportQuality', choice.quality);
        settings.set('exportSize', choice.size);
        settings.set('exportSharpen', choice.sharpen);
        settings.set('exportMark', choice.markId);
        // As the place's below: a tick is kept only where there was something to tick.
        if (host.drawn) {
            const before = lastChoice(host.style()).drawn;
            settings.set('exportDrawn', Object.fromEntries(DRAWN.map((k) => [k, host.drawn[k] > 0 ? choice.drawn[k] : before[k]])));
        }
        // The place's tick is kept only where it could be given: a stage without coordinates leaves it as it was.
        settings.set('exportCarry', host.canPlace ? choice.carry : { ...choice.carry, place: lastChoice(host.style()).carry.place });
        win.close();
        current = null;
        host.run(choice);
    });
    return wired;
}

/** The size the window would make, said under the size question. */
function sizeSay() {
    if (!wired || !current) return;
    const { form } = wired;
    const source = current.source();
    const kind = form.querySelector('input[name="photo-export-size"]:checked')?.value ?? 'full';
    const said = document.getElementById('photo-export-size-result');
    document.getElementById('photo-export-sharpen-field').classList.toggle('is-quiet', kind === 'full');
    if (!source) {
        said.textContent = '';
        document.getElementById('photo-export-size-full').textContent = t('Volle Größe');
        return;
    }
    document.getElementById('photo-export-size-full').textContent = t('Volle Größe (%d × %d Pixel)', source.w, source.h);
    const { w, h } = exportSize(source.w, source.h, {
        kind, edge: Number(document.getElementById('photo-export-edge').value),
        share: Number(document.getElementById('photo-export-share').value),
    });
    said.textContent = kind === 'full' ? '' : t('Das Foto wird %d × %d Pixel groß.', w, h);
}

/** The name the pattern makes for this picture, under the field. */
function nameSay() {
    if (!wired || !current) return;
    const said = document.getElementById('photo-export-name-result');
    if (!said) return;
    const webp = wired.form.querySelector('input[name="photo-export-format"]:checked')?.value === 'webp';
    const name = exportName(wired.nameField.value.trim(), current.values(true), webp ? 'webp' : 'jpg');
    said.textContent = current.many > 1
        ? t('Die erste Datei heißt: %s. Ergeben mehrere Fotos denselben Namen, bekommen sie eine Nummer dahinter.', name)
        : t('Die Datei heißt: %s', name);
}

/* WHAT IS DRAWN OVER THE PHOTO (29.12.2026: „und dann eben optional mit
   Maßstabbalken", then „mache auch Beschriftung und Bemaßung dazu"): three
   ticks, and behind each what it can do for THESE photos. Where none of them
   has it the tick stands there greyed with the reason — gone, one would look
   for it. */
const drawnBox = (key) => document.querySelector(`#photo-export-window input[name="photo-export-drawn"][value="${key}"]`);
function drawnSay(host, wanted) {
    const field = document.getElementById('photo-export-drawn-field');
    if (!field) return;
    field.hidden = !host.drawn;
    if (field.hidden) return;
    const many = host.many ?? 1;
    const none = { bar: t('kein Maßstab gesetzt'), measures: t('keine auf diesem Foto'), notes: t('keine auf diesem Foto') };
    for (const key of DRAWN) {
        const box = drawnBox(key), n = host.drawn[key];
        box.disabled = n === 0;
        box.checked = n > 0 && wanted[key];
        const row = box.closest('.choice-row');
        row.classList.toggle('is-off', n === 0);
        row.querySelector('.photo-export-count').textContent = n === 0 ? (many > 1 ? t('auf keinem dieser Fotos') : none[key])
            : n < many ? t('auf %d von %d Fotos', n, many) : '';
    }
}

/**
 * Open the window for one export. Returns false where the page has no
 * export window (a page that never printed export_window.php).
 */
export function openExport(host) {
    const w = wire();
    if (!w) return false;
    current = host;
    const { win, form, quality, qualityShown, nameField } = w;
    const style = host.style();
    const { format, quality: q, size, sharpen, markId, drawn, carry } = lastChoice(style);
    const many = host.many > 1;
    document.getElementById('photo-export-title').textContent = many ? t('%d Fotos exportieren', host.many) : t('Foto exportieren');
    document.getElementById('photo-export-about').textContent = many
        ? t('Die Fotos werden mit deiner Bearbeitung heruntergeladen. Die Originale bleiben, wie sie sind.')
        : t('Das Foto wird so heruntergeladen, wie du es hier siehst. Das Original bleibt, wie es ist.');
    // One archive or each by itself — asked only where there are several (picturepick.js, exportRun).
    document.getElementById('photo-export-pack').hidden = !many;
    const pack = settings.get('exportPack') === 'single' ? 'single' : 'zip';
    for (const radio of form.querySelectorAll('input[name="photo-export-pack"]')) radio.checked = radio.value === pack;
    drawnSay(host, drawn);
    for (const box of form.querySelectorAll('input[name="photo-export-carry"]')) box.checked = carry[box.value];
    // No coordinates to give — a friend's archive without its find spots, a picture without a place: no tick for them.
    const placeRow = form.querySelector('input[name="photo-export-carry"][value="place"]')?.closest('.choice-row');
    if (placeRow) placeRow.hidden = !host.canPlace;
    for (const radio of form.querySelectorAll('input[name="photo-export-format"]')) {
        radio.checked = radio.value === format;
        if (radio.value === 'webp') radio.disabled = !webpCan();
    }
    document.getElementById('photo-export-webp-none').hidden = webpCan();
    quality.value = String(q);
    qualityShown.textContent = `${q} %`;
    for (const radio of form.querySelectorAll('input[name="photo-export-size"]')) radio.checked = radio.value === size.kind;
    document.getElementById('photo-export-edge').value = String(size.edge);
    document.getElementById('photo-export-share').value = String(size.share);
    for (const radio of form.querySelectorAll('input[name="photo-export-sharpen"]')) radio.checked = radio.value === sharpen;
    // The templates as radios, „keins" first — all in sight (CLAUDE.md).
    const box = document.getElementById('photo-export-marks');
    box.textContent = '';
    for (const [id, label] of [['', t('keins')], ...(style.marks ?? []).map((m) => [m.id, m.name])]) {
        const row = document.createElement('label');
        row.className = 'choice-row';
        const radio = document.createElement('input');
        radio.type = 'radio';
        radio.name = 'photo-export-mark';
        radio.value = id;
        radio.checked = id === markId;
        const words = document.createElement('span');
        words.textContent = label;
        row.append(radio, words);
        box.append(row);
    }
    nameField.value = style.file_name || FILE_NAME_DEFAULT;
    sizeSay();
    nameSay();
    win.showModal();
    return true;
}
