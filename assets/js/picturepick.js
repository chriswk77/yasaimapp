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
 * In the window (gallery_windows.php) name, medium and scale are menus that
 * start on „Nicht ändern", saved together in one request per picture;
 * the move turns the same window into the list of one's finds, and
 * „Exportieren" goes on to the export window, the viewer's own, for all of
 * them at once (29.12.2026). THE MENUS ARE THE PHOTO WINDOW'S (pickmenu.js,
 * titlemenu.js) since 01.01.2027; plain <select>s until then, eighty names
 * in one long list and a single medium. The same day brought „Löschen".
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
import { api, request } from './api.js';
import { choose, confirm, report } from './dialogs.js';
import { tickBox } from './tickbox.js';
import { shortcutsProvide, typingIn } from './shortcuts.js';
import { MEDIA, mediaAlphabetical, mediaLabel } from './media.js';
import { pickMount, pickRow, pickSay } from './pickmenu.js';
import { titleMenuDraw, titleOwnAsk } from './titlemenu.js';
import { deleteQuestion } from './picturedelete.js';
import { presetFit, presetFitKnown, presetScale } from './presetfit.js';
import { readMicro } from './exifstamp.js';
import { originalHead } from './originalcache.js';
import { vocab } from './vocabulary.js';
import { readableDate } from './dates.js';
import { openExport, exportDownload, exportName } from './exportwindow.js';
import { findDetails } from './finddetails.js';
import { photoExporter, drawnKnown, nameFree } from './photoexport.js';
import { zipWriter, ZIP_MAX } from './zipfile.js';

/** How many saves run side by side — the server and the cloud behind it belong to someone else. */
const PICK_PARALLEL = 3;
/** How many finds the move's list shows at once — the search narrows the rest. */
const PICK_FINDS_SHOWN = 80;
/** „Nicht ändern" — the value every menu starts on. */
const KEEP = '';
/** „Ohne Medium", „Maßstab entfernen" — the value that takes it away. */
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
                    : t('Mehrere Fotos auswählen, um sie gemeinsam zu benennen, zu exportieren, zu verschieben oder zu löschen'),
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
        /* Pictures that left the find (moved, deleted) leave the choice too —
           asked of the lists, not of the tiles: a gallery drawn anew stands
           without the cloud's pictures for a moment (photogallery.js), and
           what a deletion had failed at lost its tick there (01.01.2027). */
        for (const key of [...picked]) if (!host.record(key)) picked.delete(key);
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

    /* WHAT IS CHOSEN IN THE THREE MENUS: a stored name, a set of media, a
       preset's id — or KEEP, or CLEAR. They are the photo window's menus
       (pickmenu.js; 01.01.2027: „ein einfaches, ungestyltes Dropdown-Menü.
       Wir haben ja in der Kopfzeile schöne gestylte"), drawn at every opening:
       the account's names, scales and devices may have changed since. */
    const values = { name: KEEP, medium: KEEP, scale: KEEP };
    const picks = { name: $('picture-pick-name'), medium: $('picture-pick-medium'), scale: $('picture-pick-scale') };
    const presets = () => host.start.photo_scales ?? [];

    /** The choices that are no value, as buttons across the menu's top. */
    function topRows(menu, rows) {
        const pair = document.createElement('span');
        pair.className = 'photo-pick-pair';
        pair.classList.toggle('is-single', rows.length === 1);
        menu.append(pair);
        for (const [value, label] of rows) pickRow(pair, value, label).classList.add('photo-pick-tile');
    }
    /** A group on its own ground: its head and the box its rows go into. */
    function column(into, head) {
        const box = document.createElement('span');
        box.className = 'photo-pick-column';
        into.append(box);
        if (head) pickRow(box, null, head);
        const rows = document.createElement('span');
        rows.className = 'photo-pick-rows';
        box.append(rows);
        return rows;
    }
    function columns(menu) {
        const el = document.createElement('span');
        el.className = 'photo-pick-columns is-titles';
        menu.append(el);
        return el;
    }

    /** What the buttons say: what would be set, or quietly that nothing is. */
    function say() {
        const preset = presets().find((p) => String(p.id) === values.scale);
        const words = {
            name: vocab(values.name),
            medium: values.medium === CLEAR ? t('Ohne Medium') : mediaLabel(values.medium || []),
            scale: values.scale === CLEAR ? t('Maßstab entfernen') : preset?.name ?? '',
        };
        for (const [key, pick] of Object.entries(picks)) {
            pickSay(pick.id, words[key] || t('Nicht ändern'),
                key === 'name' && values.name !== KEEP ? 'word:' + values.name : values[key]);
            pick.classList.toggle('is-keep', values[key] === KEEP);
        }
        okState();
    }
    const set = (key, value) => { values[key] = value; say(); };

    /* NO „OHNE MOTIVNAMEN" ANY MORE (01.01.2027, with the menu): the window had
       it against the rule of 15.11.2026 — „jedes Bild braucht einen
       Motivnamen" —, which the photo window's menu has kept since. */
    pickMount(picks.name, {
        within: win,
        draw(menu) {
            topRows(menu, [[KEEP, t('Nicht ändern')]]);
            titleMenuDraw(menu, host.measureStyle(), host.status);
        },
        async choose(value) {
            if (value !== 'own') return set('name', value === KEEP ? KEEP : value.slice(5));
            const word = await titleOwnAsk(values.name, host.measureStyle(), host.status);
            if (word !== null) set('name', word);
        },
    });
    /* SEVERAL MEDIA, as in the photo window (01.01.2027: „ein Medium können wir
       ja auch mehrere Medien auswählen, weil man die ja auch mischen kann"):
       the list stays open while one ticks. What is ticked takes the place of
       what the photos had — a line under the field says so once it would. */
    pickMount(picks.medium, {
        within: win,
        draw(menu) {
            topRows(menu, [[KEEP, t('Nicht ändern')], [CLEAR, t('Ohne Medium')]]);
            const groups = columns(menu);
            groups.classList.add('is-media');
            for (const [head, list] of [[t('Häufig'), MEDIA.filter((m) => m.common)], [t('Weitere'), MEDIA.filter((m) => !m.common)]]) {
                const rows = column(groups, head);
                rows.classList.toggle('is-wide', list.length > 12);
                for (const m of [...list].sort(mediaAlphabetical)) pickRow(rows, m.key, m.short).title = m.name();
            }
            const on = new Set(Array.isArray(values.medium) ? values.medium : [values.medium]);
            for (const row of menu.querySelectorAll('[data-value]')) {
                row.classList.toggle('is-active', on.has(row.dataset.value));
                row.setAttribute('aria-selected', String(on.has(row.dataset.value)));
            }
        },
        choose(key) {
            if (key === KEEP || key === CLEAR) return set('medium', key);
            const now = new Set(Array.isArray(values.medium) ? values.medium : []);
            if (!now.delete(key)) now.add(key);
            // In the list's order, as the microscope stores them.
            set('medium', now.size ? MEDIA.map((m) => m.key).filter((k) => now.has(k)) : KEEP);
        },
    });
    pickMount(picks.scale, {
        within: win,
        draw(menu) {
            topRows(menu, [[KEEP, t('Nicht ändern')], [CLEAR, t('Maßstab entfernen')]]);
            const devices = new Map();
            for (const p of presets()) {
                const name = p.device_id > 0 ? (p.device ?? t('Gerät')) : t('Ohne Gerät');
                if (!devices.has(name)) devices.set(name, []);
                devices.get(name).push(p);
            }
            if (devices.size === 0) {
                pickRow(menu, 'none', t('Vorlagen legst du in der Verwaltung unter „Mikroskop“ an'), { disabled: true });
                return;
            }
            const groups = columns(menu);
            for (const [device, items] of devices) {
                const rows = column(groups, devices.size > 1 ? device : '');
                for (const p of items) pickRow(rows, String(p.id), p.name);
            }
        },
        choose: (value) => set('scale', value),
    });

    let mode = 'edit';
    let target = null;
    let finds = null;

    function windowOpen() {
        $('picture-pick-export').hidden = !desk.matches;
        Object.assign(values, { name: KEEP, medium: KEEP, scale: KEEP });
        say();
        target = null;
        search.value = '';
        show('edit');
        win.showModal();
        picks.name.querySelector('button').focus();
    }

    /* TWO VIEWS OF ONE WINDOW: the menus, and the finds to move into.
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
            ? Object.values(values).every((v) => v === KEEP)
            : target === null;
        $('picture-pick-medium-hint').hidden = !Array.isArray(values.medium);
    }
    $('picture-pick-move-open').addEventListener('click', () => show('move'));
    $('picture-pick-export').addEventListener('click', () => { win.close(); exportOpen(); });
    $('picture-pick-delete').addEventListener('click', () => remove());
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
            win.close();
            apply({ ...values });
        } else {
            const to = target;
            win.close();
            move(to);
        }
    });

    /* --- Doing it ------------------------------------------------------------ */

    /**
     * One request per picture, a few side by side, the count on the foot
     * button while it runs.
     * @param {function} work  (picture) → a promise; false where there was nothing to do
     * @param {function} words  (so far, of how many) → what the button says
     * @returns {Promise<{done: object[], failed: object[]}>} the pictures it went through for, and the others
     */
    async function each(list, work, words) {
        busy = true;
        draw();
        const done = [], failed = [];
        let next = 0;
        const one = async () => {
            while (next < list.length) {
                const p = list[next++];
                try {
                    if (await work(p) === false) continue;
                    done.push(p);
                } catch (e) {
                    console.warn('Mehrere Fotos:', p.key, e);
                    failed.push(p);
                }
                open.textContent = words(done.length + failed.length, list.length);
            }
        };
        await Promise.all(Array.from({ length: Math.min(PICK_PARALLEL, list.length) }, one));
        busy = false;
        return { done, failed };
    }

    /**
     * The saves. The doors are the viewer's own: a voucher photo through
     * photos.php, a recording through cloud.php — each asks its rights, and
     * each takes name, medium and scale in one request.
     */
    async function batch(list, body, after) {
        const at = host.pointId();
        const { done, failed } = await each(list, async (p) => {
            const fields = body(p);
            if (fields === null) return false;
            const answer = p.kind === 'cloud'
                ? await request(`cloud.php?id=${at}&action=scale`, { method: 'POST', body: JSON.stringify({ file: p.id, ...fields }) })
                : await request('photos.php', { method: 'POST', body: JSON.stringify({ id: p.id, ...fields, _methode: 'PATCH' }) });
            after(p, answer, fields);
            return true;
        }, (n, of) => t('%d von %d gespeichert …', n, of));
        host.redraw();
        draw();
        return { ok: done.length, failed: failed.length };
    }

    /* --- Deleting them --------------------------------------------------------

       01.01.2027: „Dort hätte ich gerne auch noch, dass ich mehrfach Bilder
       löschen kann." Through the same two doors as one photo's „Löschen" in
       the viewer, after one question for all of them (picturedelete.js) that
       says where they can still be brought back and that measurements go too.

       ONLY ONE'S OWN: on a find several people work at, the others' pictures
       stay — a picture belongs to whoever took it. The question names them,
       instead of a refusal per picture afterwards. */
    const mine = (p) => (p.kind === 'cloud' ? p.obj.mine !== false
        : !p.obj.photographer_id || p.obj.photographer_id === host.start.user?.id);

    async function remove() {
        const all = chosen(), list = all.filter(mine), here = host.pointId();
        if (!all.length || busy) return;
        if (!list.length) {
            await report({
                title: t('Diese Fotos gehören dir nicht'),
                text: t('Jemand anderes hat sie aufgenommen. Löschen kann ein Foto nur, wer es gemacht hat.'),
            });
            return;
        }
        if (!await confirm(deleteQuestion(list, all.length - list.length))) return;
        win.close();
        // The viewer lets go of a picture that goes before it does (photowindow.js).
        document.dispatchEvent(new CustomEvent('picturesgo', { detail: { keys: list.map((p) => p.key) } }));
        const { done, failed } = await each(list, (p) => {
            if (p.kind !== 'cloud') return api.remove('photos', p.id).then(() => true);
            const body = new FormData();
            body.append('file', String(p.id));
            return request(`cloud.php?id=${here}&action=remove`, { method: 'POST', body }).then(() => true);
        }, (n, of) => t('%d von %d gelöscht …', n, of));
        for (const p of done) picked.delete(p.key);
        host.deleted(done.map((p) => p.key), here);
        draw();
        if (failed.length) {
            host.status(t('%d von %d Fotos gelöscht. Die anderen sind noch ausgewählt, versuche es noch einmal.', done.length, list.length), true);
        } else {
            host.status(done.length === 1 ? t('Foto gelöscht.') : t('%d Fotos gelöscht.', done.length));
        }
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
            if (name !== KEEP) fields.title = name;
            if (medium !== KEEP) fields.media = medium === CLEAR ? null : medium;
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
       megapixels at once is what a browser gives up on.

       ONE ARCHIVE, OR EACH BY ITSELF (01.01.2027: „will ich 30 Bilder
       exportieren, muss ich 30 Mal Speichern klicken … vielleicht dann packen
       als ZIP"). Single files were the only way until then — a forum takes
       photos, not an archive —, but a browser set to ask where a download
       should go asks for every one of them, and a page cannot answer for the
       user. So the window asks (exportwindow.js, `pack`), the archive preset;
       the other answer is for whoever lets the browser save without asking. */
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

    /** The archive's name, and so the folder's it unpacks to: the find's number and species. */
    const archiveName = (point) => {
        const { number, species } = findDetails(point, true);
        return exportName([number, species].filter(Boolean).join(' ') || t('Fotos'), {}, 'zip');
    };

    /* IT GOES ON WHEN ONE LEAVES THE FIND: the photos were chosen, forty of
       them take minutes, and the next find is what one does meanwhile. The
       foot stays in sight as long, with how far it is and a way to stop. */
    async function exportRun(list, point, choice) {
        const mine = exporting = { stopped: false };
        busy = true;
        stop.hidden = false;
        stop.disabled = false;
        draw();
        const names = new Set(), failed = [], archives = new Set();
        let done = 0, zip = choice.pack === 'zip' ? zipWriter() : null;
        const zipOut = () => {
            if (zip?.count) exportDownload(new File([zip.blob()], nameFree(archiveName(point), archives), { type: 'application/zip' }));
        };
        for (const [i, p] of list.entries()) {
            if (mine.stopped) break;
            open.textContent = t('Foto %d von %d wird exportiert …', i + 1, list.length);
            try {
                const made = await exporter.make({ kind: p.kind, subject: p.obj }, point, choice);
                if (mine.stopped) break;
                const name = nameFree(made.name, names);
                if (zip) {
                    // A very long series goes into several archives — one holds only so much (zipfile.js).
                    if (zip.count && zip.size + made.bytes.length > ZIP_MAX) { zipOut(); zip = zipWriter(); }
                    zip.add(name, made.bytes);
                } else {
                    exportDownload(new File([made.bytes], name, { type: made.type }));
                }
                done++;
            } catch (e) {
                console.warn('Foto exportieren:', p.key, e);
                failed.push(p.key);
            }
        }
        // Stopped, the archive begun goes with it: half a series in a file that says „all" helps nobody.
        if (zip && !mine.stopped) zipOut();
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
        if (mine.stopped && zip) {
            host.status(archives.size ? t('Abgebrochen. Nur ein Teil der Fotos wurde heruntergeladen.')
                : t('Abgebrochen. Es wurde nichts heruntergeladen.'));
        } else if (mine.stopped) {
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
        // As with a deletion: what stood large goes over to a picture that stayed.
        document.dispatchEvent(new CustomEvent('picturesgo', { detail: { keys: moved } }));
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
