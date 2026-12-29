/**
 * CHOOSING SEVERAL PICTURES OF A FIND, AND DOING ONE THING TO ALL OF THEM
 * (03.12.2026). It began with a series of spore pictures laid on the wrong
 * species — „locker 40, 50 Bilder, die jetzt einzeln rauszunehmen und
 * umzubetten ist sehr mühsam. Vor allem müsste ich für jeden dann ja
 * manuell wieder Maßstab und Medium setzen" — and grew in the same breath
 * into the batch the maintainer described: „Ich kann die ausgewählten
 * Bilder verschieben. Ich kann für alle ausgewählten Bilder einen neuen
 * Namen setzen … ein Medium … einen Maßstab. Das wäre ja quasi ein
 * Abwasch."
 *
 * WHERE: AT THE GALLERY ITSELF, not in Organisieren (already crowded, „dass
 * es langsam unübersichtlich wird") and not in the administration — to
 * choose fifty spore pictures one has to SEE them, and the gallery is where
 * they stand, grouped by their names. A small box at the right end of the
 * subject name's heading starts it (04.12.2026: „einen so großen Button
 * für das Auswählen oben neben Hochladen übertrieben, da man das ja nicht
 * dauerhaft braucht … nur ein Kästchen … ohne Bezeichnung"; the first
 * draft was a quiet button „Auswählen" beside „Hochladen"); only then the
 * tiles get their boxes. The
 * pictures themselves still open large on a click — spores all look alike
 * in a thumbnail, and one looks before one ticks. A box with Shift ticks
 * everything between it and the last one ticked.
 *
 * WHAT TO DO WITH THEM IS ONE BUTTON AT THE FOOT, „3 ausgewählt", and ONE
 * WINDOW behind it (the second draft, the same evening: „Ich würde unten
 * nur in der Fußzeile … einen Button machen, 3 ausgewählt … erst dann geht
 * das Fragefenster auf"). The first draft stood a box of four buttons under
 * the pictures the whole time one chose, and read as a window of its own.
 * In the window (gallery_windows.php) name, medium and scale are dropdowns
 * that start on „Nicht ändern", saved together in one request per picture;
 * the move turns the same window into the list of one's finds, and
 * „Exportieren" goes on to the export window, the viewer's own, for all of
 * them at once (29.12.2026).
 *
 * ONE'S OWN FIND ONLY: the move takes one's own pictures from one's own
 * find into another (includes/picture_move.php says why), and the batch
 * goes through the same doors one picture's name, medium and scale go
 * through in the viewer (photos.php PATCH, cloud.php action=scale), which
 * ask the rights per picture.
 *
 * THE HOST (photogallery.js): the gallery, the row of its buttons, the open find, its
 * records by key, the redraw, the measuring style, the page's status line,
 * and whether one may choose here at all.
 */

import { t } from './i18n.js';
import { request } from './api.js';
import { choose, report } from './dialogs.js';
import { tickBox } from './tickbox.js';
import { shortcutsProvide, typingIn } from './shortcuts.js';
import { MEDIA, mediaAlphabetical } from './media.js';
import { presetFit, presetFitKnown, presetScale } from './presetfit.js';
import { readMicro } from './exifstamp.js';
import { originalHead } from './originalcache.js';
import { titleGroups } from './titlegroups.js';
import { vocab } from './vocabulary.js';
import { readableDate } from './dates.js';
import { openExport, exportDownload } from './exportwindow.js';
import { photoExporter, drawnKnown, nameFree } from './photoexport.js';

/** How many saves run side by side — the server and the cloud behind it belong to someone else. */
const PICK_PARALLEL = 3;
/** How many finds the move's list shows at once — the search narrows the rest. */
const PICK_FINDS_SHOWN = 80;
/** „Nicht ändern" — the value every dropdown starts on. */
const KEEP = '';
/** „Ohne …" — the value that takes a name, medium or scale away. */
const CLEAR = '-';

export function mountPicturePick(host) {
    const { gallery, row } = host;
    const $ = (id) => document.getElementById(id);
    const win = $('picture-pick-window');
    if (!gallery || !win) return { sync() {}, end() {} };
    const form = $('picture-pick-form');
    const title = $('picture-pick-title');
    const editView = $('picture-pick-edit');
    const moveView = $('picture-pick-move');
    const nameSelect = $('picture-pick-name');
    const mediumSelect = $('picture-pick-medium');
    const scaleSelect = $('picture-pick-scale');
    const search = $('picture-pick-search');
    const findsHint = $('picture-pick-finds-hint');
    const findsList = $('picture-pick-finds');
    const problem = $('picture-pick-problem');
    const back = $('picture-pick-back');
    const ok = $('picture-pick-ok');

    let picking = false;
    let pointId = 0;
    const picked = new Set();
    let lastKey = null;
    let busy = false;
    // The export under way, { stopped } — it goes on when another find is opened (exportRun).
    let exporting = null;

    /* THE FOOT: one button, sticking to the bottom of what scrolls
       (pointwindow.css), that says how many are chosen and opens the window. */
    const foot = document.createElement('div');
    foot.className = 'picture-pick-foot';
    foot.hidden = true;
    const open = document.createElement('button');
    open.type = 'button';
    open.className = 'button';
    open.addEventListener('click', () => { if (!busy && picked.size) windowOpen(); });
    const stop = document.createElement('button');
    stop.type = 'button';
    stop.className = 'button subtle picture-pick-stop';
    stop.textContent = t('Abbrechen');
    stop.hidden = true;
    stop.addEventListener('click', () => {
        if (!exporting) return;
        exporting.stopped = true;
        stop.disabled = true;
    });
    foot.append(open, stop);
    gallery.after(foot);

    /* THE SWITCH: a bare tick box at the right end of the subject name's
       heading — no word, the tooltip says it. The heading one sees is the
       group's head over the whole width where a menu of groups stands
       (finds.js railNow, photogallery.js #d-photo-now), else the gallery's
       first heading; exactly one of the two is in sight, so both carry a
       box and the stylesheet's hiding decides. A find whose pictures carry
       no name at all has no heading — there the box stands at the end of
       the row with „Hochladen". The group's head is redrawn at every
       change of group (replaceChildren), so a watcher puts the box back. */
    const switches = new Set();
    function switchesPlace() {
        for (const b of switches) b.remove();
        switches.clear();
        if (!host.may()) return;
        const sibling = [...(gallery.parentElement?.children ?? [])].filter((el) => el.matches('.finds-rail-now, .photo-group-now'));
        const first = gallery.querySelector(':scope > .photo-group-title');
        const heads = first ? [...sibling, first] : [row];
        for (const head of heads.filter(Boolean)) {
            const box = tickBox(picking ? 'on' : 'off', t('Mehrere Fotos auswählen'),
                picking ? t('Auswahl beenden. %s wählt alle Fotos aus.', /Mac|iPhone|iPad/.test(navigator.userAgent) ? '⌘A' : t('Strg+A'))
                    : t('Mehrere Fotos auswählen, um sie gemeinsam zu benennen, zu exportieren oder zu verschieben'),
                () => (picking ? end() : begin()));
            box.classList.add('picture-pick-switch');
            box.addEventListener('pointerdown', (e) => e.stopPropagation());
            head.append(box);
            switches.add(box);
            headWatch(head);
        }
    }
    const watched = new WeakSet();
    const watcher = new MutationObserver((records) => {
        for (const r of records) {
            if (!r.target.querySelector(':scope > .picture-pick-switch') && [...switches].some((b) => !b.isConnected)) {
                switchesPlace();
                return;
            }
        }
    });
    function headWatch(head) {
        if (head === row || head.matches('.photo-group-title') || watched.has(head)) return;
        watched.add(head);
        watcher.observe(head, { childList: true });
    }

    function begin() {
        if (!host.may()) return;
        picking = true;
        pointId = host.pointId();
        draw();
    }
    function end() {
        picking = false;
        picked.clear();
        lastKey = null;
        if (win.open) win.close();
        draw();
    }

    /** The tiles one can tick — every picture with a key, in the gallery's order. */
    const tiles = () => [...gallery.querySelectorAll('[data-picture]')];

    const howMany = () => (picked.size === 1 ? t('1 Foto') : t('%d Fotos', picked.size));

    function draw() {
        switchesPlace();
        gallery.classList.toggle('is-picking', picking);
        for (const old of gallery.querySelectorAll('.picture-pick-tick')) old.remove();
        foot.hidden = !picking && !exporting;
        open.disabled = busy || picked.size === 0;
        if (!picking) {
            for (const tile of tiles()) tile.classList.remove('is-picked');
            return;
        }
        // Pictures that left the find (moved, deleted) leave the choice too.
        const present = new Set(tiles().map((el) => el.dataset.picture));
        for (const key of [...picked]) if (!present.has(key)) picked.delete(key);
        for (const tile of tiles()) {
            const key = tile.dataset.picture;
            const on = picked.has(key);
            tile.classList.toggle('is-picked', on);
            // The box's own click only stops the press from reaching the picture; this one reads Shift.
            const box = tickBox(on ? 'on' : 'off', t('Auswählen'), on ? t('Abwählen') : t('Auswählen'), () => {});
            box.classList.add('picture-pick-tick');
            box.addEventListener('click', (e) => {
                e.preventDefault();
                toggle(key, e.shiftKey);
            });
            // The sorting would take a press on the box for the start of a drag.
            box.addEventListener('pointerdown', (e) => e.stopPropagation());
            tile.append(box);
        }
        if (!busy) {
            open.textContent = picked.size === 0 ? t('Nichts ausgewählt')
                : picked.size === 1 ? t('1 ausgewählt') : t('%d ausgewählt', picked.size);
        }
    }

    /** A box pressed — with Shift, everything between it and the last one pressed takes its new state. */
    function toggle(key, range) {
        const on = !picked.has(key);
        const keys = tiles().filter((el) => el.offsetParent !== null).map((el) => el.dataset.picture);
        const from = range && lastKey !== null ? keys.indexOf(lastKey) : -1;
        const to = keys.indexOf(key);
        const span = from >= 0 && to >= 0 ? keys.slice(Math.min(from, to), Math.max(from, to) + 1) : [key];
        for (const k of span) on ? picked.add(k) : picked.delete(k);
        lastKey = key;
        draw();
    }

    /* ALL AT ONCE WITH ⌘A / STRG+A (18.12.2026: „Bei 38 Fotos, die ich
       jetzt ändern muss … dass ich alle Fotos markieren kann. Also
       vielleicht über einen Shortcut, den man üblicherweise kennt, also
       Command A oder Steuerung A"). The one pair of keys against the rule
       of single presses (shortcuts.js): it is asked for BECAUSE everybody
       knows it, and it means here what it means everywhere. Only while the
       choice is on — otherwise the page keeps its own ⌘A, the text — and
       not in a field, nor behind a window that lies over the gallery.
       ALL ONE SEES: where a menu of groups shows one name's pictures at a
       time, those are the ones, as Shift ticks only what is in sight
       (toggle). Pressed again with everything ticked, it ticks nothing. */
    function pickAll() {
        const keys = tiles().filter((el) => el.offsetParent !== null).map((el) => el.dataset.picture);
        const all = keys.length > 0 && keys.every((k) => picked.has(k));
        for (const k of keys) all ? picked.delete(k) : picked.add(k);
        lastKey = null;
        draw();
    }
    document.addEventListener('keydown', (e) => {
        if (!picking || busy || e.key.toLowerCase() !== 'a' || !(e.metaKey || e.ctrlKey) || e.altKey || e.shiftKey) return;
        if (typingIn(e.target) || win.open || gallery.offsetParent === null) return;
        const over = [...document.querySelectorAll('dialog[open]')].filter((d) => !d.contains(gallery));
        if (over.some((d) => d.matches(':modal'))) return;
        e.preventDefault();
        pickAll();
    });
    const mac = /Mac|iPhone|iPad/.test(navigator.userAgent);
    shortcutsProvide(() => (picking && gallery.offsetParent !== null
        ? [{ title: t('Fotos auswählen'), rows: [[mac ? '⌘ A' : t('Strg + A'), t('alle Fotos auswählen')]] }] : []));

    /* THE GALLERY DRAWS ITSELF ANEW after every change (a name, an upload,
       the cloud's answer): the boxes come back on the new tiles, and another
       find ends the choice — fifty ticks must never carry over onto the
       pictures of the next find. */
    function sync() {
        if (picking && host.pointId() !== pointId) {
            end();
            return;
        }
        if (picking && !host.may()) {
            end();
            return;
        }
        draw();
    }
    new MutationObserver(() => {
        if (picking) draw();
        else if ([...switches].some((b) => !b.isConnected) || !gallery.querySelector(':scope > .photo-group-title .picture-pick-switch')) switchesPlace();
    }).observe(gallery, { childList: true });

    /** The chosen pictures' records — { key, kind, id, obj } in the gallery's order. */
    function chosen() {
        return tiles().map((el) => el.dataset.picture).filter((k) => picked.has(k)).map((key) => {
            const [kind, id] = key.split(':');
            return { key, kind, id: Number(id), obj: host.record(key) };
        }).filter((p) => p.obj);
    }

    /* --- The window ---------------------------------------------------------- */

    const option = (parent, value, label) => {
        const o = document.createElement('option');
        o.value = value;
        o.textContent = label;
        parent.append(o);
        return o;
    };
    const optgroup = (parent, label) => {
        const g = document.createElement('optgroup');
        g.label = label;
        parent.append(g);
        return g;
    };

    /* The three dropdowns are filled each time the window opens: the
       account's names, scales and devices may have changed since. */
    function fillName() {
        nameSelect.textContent = '';
        option(nameSelect, KEEP, t('Nicht ändern'));
        option(nameSelect, CLEAR, t('Ohne Motivnamen'));
        // Grouped as in the photo window's menu (titlegroups.js).
        for (const group of titleGroups(host.measureStyle())) {
            const g = optgroup(nameSelect, group.within ? `${group.within} · ${group.head}` : group.head);
            for (const w of group.words) option(g, w, vocab(w));
        }
    }
    /* ONE MEDIUM per dropdown: a series lies in one medium; whoever needs
       two on a picture sets them in the viewer. */
    function fillMedium() {
        mediumSelect.textContent = '';
        option(mediumSelect, KEEP, t('Nicht ändern'));
        option(mediumSelect, CLEAR, t('Ohne Medium'));
        const common = optgroup(mediumSelect, t('Häufig'));
        for (const m of MEDIA.filter((x) => x.common).sort(mediaAlphabetical)) option(common, m.key, m.short).title = m.name();
        const more = optgroup(mediumSelect, t('Weitere'));
        for (const m of MEDIA.filter((x) => !x.common).sort(mediaAlphabetical)) option(more, m.key, m.short).title = m.name();
    }
    function fillScale() {
        scaleSelect.textContent = '';
        const presets = host.start.photo_scales ?? [];
        option(scaleSelect, KEEP, presets.length ? t('Nicht ändern')
            : t('Nicht ändern — Vorlagen legst du in der Verwaltung unter „Mikroskop“ an'));
        option(scaleSelect, CLEAR, t('Maßstab entfernen'));
        const devices = new Map();
        for (const p of presets) {
            const name = p.device_id > 0 ? (p.device ?? t('Gerät')) : t('Ohne Gerät');
            if (!devices.has(name)) devices.set(name, []);
            devices.get(name).push(p);
        }
        for (const [device, items] of devices) {
            const parent = devices.size > 1 ? optgroup(scaleSelect, device) : scaleSelect;
            for (const p of items) option(parent, String(p.id), p.name);
        }
    }

    let mode = 'edit';
    let target = null;
    let finds = null;

    function windowOpen() {
        $('picture-pick-export').hidden = !desk.matches;
        fillName();
        fillMedium();
        fillScale();
        target = null;
        search.value = '';
        show('edit');
        win.showModal();
        nameSelect.focus();
    }

    /* TWO VIEWS OF ONE WINDOW: the dropdowns, and the finds to move into.
       The footer follows — „Abbrechen · Übernehmen" there, „Zurück ·
       Verschieben" here —, so saving stays the last thing in either. */
    function show(which) {
        mode = which;
        editView.hidden = which !== 'edit';
        moveView.hidden = which !== 'move';
        problem.hidden = true;
        title.textContent = which === 'edit' ? t('%s ausgewählt', howMany())
            : t('%s in einen anderen Fund verschieben', howMany());
        back.textContent = which === 'edit' ? t('Abbrechen') : t('Zurück');
        ok.textContent = which === 'edit' ? t('Übernehmen') : t('Verschieben');
        okState();
        if (which === 'move') {
            findsLoad();
            search.focus();
        }
    }
    function okState() {
        ok.disabled = mode === 'edit'
            ? [nameSelect, mediumSelect, scaleSelect].every((s) => s.value === KEEP)
            : target === null;
    }
    for (const s of [nameSelect, mediumSelect, scaleSelect]) s.addEventListener('change', okState);
    $('picture-pick-move-open').addEventListener('click', () => show('move'));
    $('picture-pick-export').addEventListener('click', () => { win.close(); exportOpen(); });
    back.addEventListener('click', () => (mode === 'move' ? show('edit') : win.close()));

    /* THE FINDS, NEWEST FIRST (the maintainer: „eine Artenliste zeitlich
       sortiert"): the Fundbrowser's stock, fetched once per page and kept,
       one's own finds without the one the pictures stand on. A click marks
       the target; „Verschieben" in the footer does it. */
    async function findsLoad() {
        if (finds === null) {
            findsHint.textContent = t('Lädt deine Funde …');
            findsHint.hidden = false;
            try {
                const answer = await request('finds.php');
                // Finds only: the points of the other lists ride along since 04.12.2026 (finds.js, „Listen").
                finds = (answer.finds ?? []).filter((f) => f.own && !f.outside).map((f) => ({
                    ...f,
                    hay: [f.number, f.title, f.found_at, f.found_at ? readableDate(f.found_at) : '', f.place, f.tour]
                        .filter(Boolean).join(' ').toLowerCase(),
                }));
                finds.sort((a, b) => String(b.sort_day ?? b.found_at ?? '').localeCompare(String(a.sort_day ?? a.found_at ?? ''))
                    || b.id - a.id);
            } catch {
                findsHint.textContent = t('Deine Funde ließen sich nicht laden.');
                return;
            }
        }
        findsShow();
    }
    function findsShow() {
        if (finds === null) return;
        const here = host.pointId();
        const words = search.value.trim().toLowerCase().split(/\s+/).filter(Boolean);
        const hits = finds.filter((f) => f.id !== here && words.every((w) => f.hay.includes(w)));
        findsList.textContent = '';
        for (const f of hits.slice(0, PICK_FINDS_SHOWN)) {
            const b = document.createElement('button');
            b.type = 'button';
            b.className = 'suggestion';
            b.classList.toggle('is-active', target?.id === f.id);
            b.append([f.number, f.title || t('Ohne Art')].filter(Boolean).join(' · '));
            const data = document.createElement('span');
            data.className = 'item-data';
            data.textContent = [f.found_at ? readableDate(f.found_at) : '', f.place].filter(Boolean).join(' · ');
            b.append(data);
            b.addEventListener('click', () => {
                target = f;
                for (const other of findsList.children) other.classList.toggle('is-active', other === b);
                okState();
            });
            findsList.append(b);
        }
        findsHint.textContent = hits.length ? '' : t('Kein Fund passt dazu.');
        findsHint.hidden = hits.length > 0;
    }
    search.addEventListener('input', findsShow);
    // Enter in the search must not send the form.
    search.addEventListener('keydown', (e) => { if (e.key === 'Enter') e.preventDefault(); });

    form.addEventListener('submit', (e) => {
        e.preventDefault();
        if (ok.disabled) return;
        if (mode === 'edit') {
            const values = { name: nameSelect.value, medium: mediumSelect.value, scale: scaleSelect.value };
            win.close();
            apply(values);
        } else {
            const to = target;
            win.close();
            move(to);
        }
    });

    /* --- Doing it ------------------------------------------------------------ */

    /**
     * One save per picture, a few side by side, the count on the foot button
     * while it runs. The doors are the viewer's own: a voucher photo through
     * photos.php, a recording through cloud.php — each asks its rights, and
     * each takes name, medium and scale in one request.
     */
    async function batch(list, body, after) {
        busy = true;
        draw();
        let done = 0, failed = 0, next = 0;
        const at = host.pointId();
        const one = async () => {
            while (next < list.length) {
                const p = list[next++];
                const fields = body(p);
                if (fields === null) continue;
                try {
                    const answer = p.kind === 'cloud'
                        ? await request(`cloud.php?id=${at}&action=scale`, { method: 'POST', body: JSON.stringify({ file: p.id, ...fields }) })
                        : await request('photos.php', { method: 'POST', body: JSON.stringify({ id: p.id, ...fields, _methode: 'PATCH' }) });
                    after(p, answer, fields);
                    done++;
                } catch {
                    failed++;
                }
                open.textContent = t('%d von %d gespeichert …', done + failed, list.length);
            }
        };
        await Promise.all(Array.from({ length: Math.min(PICK_PARALLEL, list.length) }, one));
        busy = false;
        host.redraw();
        draw();
        return { ok: done, failed };
    }

    /* NAME, MEDIUM AND SCALE AT ONCE. The scale is stamped at each picture's
       own size (presetfit.js) — a stack at half size gets the preset's
       width, a picture cut a little its own. Where the sizes do not fit
       either way („mixed"), one question for all of them, as the viewer asks
       it for one; a picture whose size is not known yet keeps its scale and
       is named. */
    async function apply({ name, medium, scale }) {
        const list = chosen();
        const preset = scale !== KEEP && scale !== CLEAR
            ? (host.start.photo_scales ?? []).find((p) => String(p.id) === scale) ?? null : null;
        const size = (p) => [Number(p.obj.width) || 0, Number(p.obj.height) || 0];
        let unknown = 0;
        let mixedAs = 'shrunk';
        /* WHAT EACH PICTURE SAYS OF ITSELF FIRST (18.12.2026, presetfit.js,
           presetFitKnown): a micrograph names its camera picture and its
           cut. Read only where the size alone leaves it open — the heads of
           those, three at a time, as the saves below. */
        const said = new Map();
        const fitOf = (p) => presetFitKnown(preset, said.get(p.key)) ?? presetFit(preset, ...size(p));
        if (preset) {
            unknown = list.filter((p) => !(size(p)[0] > 0)).length;
            const open = list.filter((p) => size(p)[0] > 0 && presetFit(preset, ...size(p)).kind === 'mixed');
            if (open.length) {
                host.status(t('Fotos werden gelesen …'));
                let next = 0;
                const one = async () => {
                    while (next < open.length) {
                        const p = open[next++];
                        const url = p.kind === 'cloud'
                            ? `${host.start.baseUrl}pages/cloud_thumb.php?id=${p.id}&original=1`
                            : `${host.start.baseUrl}pages/photo.php?id=${p.id}`;
                        try {
                            said.set(p.key, readMicro((await originalHead(p.obj, url, p.kind === 'cloud' ? 'cloud' : 'photo')).buffer));
                        } catch {
                            // Unread is unknown — the question below covers it.
                        }
                    }
                };
                await Promise.all(Array.from({ length: Math.min(PICK_PARALLEL, open.length) }, one));
                host.status('');
            }
            /* WITHOUT IT, ASKED, as the viewer asks it for one — until
               18.12.2026 a warning that took them all for shrunk ones. */
            const mixed = list.filter((p) => size(p)[0] > 0 && fitOf(p).kind === 'mixed').length;
            if (mixed) {
                mixedAs = await choose({
                    title: t('Wie sind diese Fotos entstanden?'),
                    text: t('%d der Fotos sind kleiner und anders geformt als das Eichbild von „%s“. In ihnen steht nicht, ob sie Ausschnitte sind oder verkleinert wurden.', mixed, preset.name),
                    options: [
                        { value: 'crop', label: t('Ausschnitte aus dem Kamerabild'),
                          hint: t('Nur abgeschnitten, nicht kleiner gerechnet. Ein Pixel ist so groß wie im Eichbild.') },
                        { value: 'shrunk', label: t('Verkleinert'),
                          hint: t('Das ganze Bild wurde kleiner gerechnet.') },
                        { value: 'skip', label: t('Diese auslassen'),
                          hint: t('Sie behalten ihren alten Maßstab.') },
                    ],
                });
                if (mixedAs === null || mixedAs === undefined) return;
                if (mixedAs === 'skip') unknown += mixed;
            }
        }
        const result = await batch(list, (p) => {
            const fields = {};
            if (name !== KEEP) fields.title = name === CLEAR ? null : name;
            if (medium !== KEEP) fields.media = medium === CLEAR ? null : [medium];
            if (scale === CLEAR) fields.scale = null;
            if (preset) {
                const [w] = size(p);
                let fit = w > 0 ? fitOf(p) : null;
                if (fit?.kind === 'mixed') fit = mixedAs === 'skip' ? null : mixedAs === 'crop' ? { kind: 'crop', width: w } : fit;
                if (fit) fields.scale = presetScale(preset, fit, p.obj.scale?.corner ?? 'br');
            }
            return Object.keys(fields).length ? fields : null;
        }, (p, a, fields) => {
            if ('title' in fields) p.obj.title = a?.title ?? fields.title;
            if ('media' in fields) p.obj.media = a?.media ?? fields.media;
            if ('scale' in fields) p.obj.scale = a?.scale ?? fields.scale;
        });
        if (result.failed === 0) {
            host.status(result.ok === 1 ? t('1 Foto gespeichert') : t('%d Fotos gespeichert', result.ok));
        } else {
            host.status(t('%d Fotos gespeichert, %d nicht. Versuch es noch einmal.', result.ok, result.failed), true);
        }
        if (unknown > 0) {
            await report({
                title: t('Nicht alle bekamen den Maßstab'),
                text: t('%d Fotos behielten ihren alten Maßstab. Entweder passt ihre Größe nicht zum Eichbild, oder YASAIMAPP kennt sie noch nicht: Öffne sie einmal groß und setze den Maßstab dort.', unknown),
            });
        }
    }

    /* --- Exporting them -------------------------------------------------------

       THE VIEWER'S EXPORT FOR SEVERAL (29.12.2026: „Dort könnten wir quasi
       auch den Mehrfachexport reinpacken … mit den gleichen Optionen, die wir
       beim normalen Export haben … genau das gleiche, nur mit mehreren
       Dateien"): one window (exportwindow.js), one making (photoexport.js),
       each photo with its valid edit. At the desk only, as the viewer's.

       ONE AFTER THE OTHER, not three side by side like the saves: every one
       is a whole original rendered on a canvas of its own, and two of forty
       megapixels at once is what a browser gives up on. SINGLE FILES AND NO
       ZIP: a forum takes photos, not an archive one would have to unpack
       first. */
    const desk = window.matchMedia('(min-width: 861px)');
    const exporter = photoExporter({ start: host.start, measureStyle: host.measureStyle(), status: host.status });

    function exportOpen() {
        const list = chosen();
        const point = host.point();
        if (!list.length || !point || busy) return;
        openExport({
            style: exporter.style,
            saveFileName: exporter.saveFileName,
            // One photo's size says nothing about the others'.
            source: () => null,
            values: (forFile) => exporter.values({ kind: list[0].kind, subject: list[0].obj }, point, forFile),
            canPlace: true,
            many: list.length,
            drawn: drawnKnown(list.map((p) => p.obj)),
            run: (choice) => exportRun(list, point, choice),
        });
    }

    /* IT GOES ON WHEN ONE LEAVES THE FIND: the photos were chosen, forty of
       them take minutes, and the next find is what one does meanwhile. The
       foot stays in sight as long, with how far it is and a way to stop. */
    async function exportRun(list, point, choice) {
        const mine = exporting = { stopped: false };
        busy = true;
        stop.hidden = false;
        stop.disabled = false;
        draw();
        const names = new Set(), failed = [];
        let done = 0;
        for (const [i, p] of list.entries()) {
            if (mine.stopped) break;
            open.textContent = t('Foto %d von %d wird exportiert …', i + 1, list.length);
            try {
                const made = await exporter.make({ kind: p.kind, subject: p.obj }, point, choice);
                if (mine.stopped) break;
                exportDownload(new File([made.bytes], nameFree(made.name, names), { type: made.type }));
                done++;
            } catch (e) {
                console.warn('Foto exportieren:', p.key, e);
                failed.push(p.key);
            }
        }
        exporting = null;
        busy = false;
        stop.hidden = true;
        // What did not go stays ticked, so one press tries again with just those.
        const here = picking && host.pointId() === point.id;
        if (failed.length && !mine.stopped && here) {
            picked.clear();
            for (const key of failed) picked.add(key);
        }
        draw();
        if (mine.stopped) {
            host.status(t('Abgebrochen. %d von %d Fotos wurden heruntergeladen.', done, list.length));
        } else if (failed.length) {
            host.status(here ? t('%d von %d Fotos wurden heruntergeladen. Die fehlenden sind noch ausgewählt.', done, list.length)
                : t('%d von %d Fotos wurden heruntergeladen. Die anderen ließen sich nicht exportieren.', done, list.length), true);
        } else {
            host.status(done === 1 ? t('1 Foto wurde heruntergeladen.') : t('%d Fotos wurden heruntergeladen.', done));
        }
    }

    async function move(to) {
        if (!to) return;
        const here = host.pointId();
        busy = true;
        draw();
        open.textContent = t('Verschiebt …');
        let answer = null;
        try {
            answer = await request('picture_move.php', {
                method: 'POST',
                body: JSON.stringify({ from: here, to: to.id, pictures: chosen().map((p) => p.key) }),
            });
        } catch (err) {
            busy = false;
            draw();
            host.status(err.message || t('Das Verschieben ging nicht.'), true);
            return;
        }
        busy = false;
        const moved = answer?.moved ?? [];
        for (const key of moved) picked.delete(key);
        // The target's count of pictures changed; the list is fetched anew next time.
        finds = null;
        await host.moved(moved, to.id);
        if (moved.length) {
            host.status(moved.length === 1 ? t('1 Foto ist jetzt bei „%s“.', to.number)
                : t('%d Fotos sind jetzt bei „%s“.', moved.length, to.number));
        }
        const refused = answer?.refused ?? [];
        if (refused.length) {
            const reasons = new Map();
            for (const r of refused) reasons.set(r.reason, (reasons.get(r.reason) ?? 0) + 1);
            await report({
                title: refused.length === 1 ? t('1 Foto blieb hier') : t('%d Fotos blieben hier', refused.length),
                text: [...reasons].map(([reason, n]) => `${n} × ${reason}`).join('\n'),
            });
        }
        draw();
    }

    return { sync, end };
}
