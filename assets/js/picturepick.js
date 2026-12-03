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
 * they stand, grouped by their names. One quiet button „Auswählen" beside
 * „Hochladen" („ganz dezent"); only then the tiles get their boxes, and a
 * bar under the pictures offers what can be done with the choice. The
 * pictures themselves still open large on a click — spores all look alike
 * in a thumbnail, and one looks before one ticks. A box with Shift ticks
 * everything between it and the last one ticked.
 *
 * ONE'S OWN FIND ONLY: the move takes one's own pictures from one's own
 * find into another (includes/picture_move.php says why), and the batch
 * goes through the same doors one picture's name, medium and scale go
 * through in the viewer (photos.php PATCH, cloud.php action=scale), which
 * ask the rights per picture.
 *
 * THE HOST (photogallery.js): the gallery, the button, the open find, its
 * records by key, the redraw, the measuring style, the page's status line,
 * and whether one may choose here at all.
 */

import { t } from './i18n.js';
import { request } from './api.js';
import { confirm, report } from './dialogs.js';
import { icon } from './icons.js';
import { tickBox } from './tickbox.js';
import { MEDIA, mediaAlphabetical } from './media.js';
import { presetFit, presetScale } from './presetfit.js';
import { vocab } from './vocabulary.js';
import { readableDate } from './dates.js';

/** How many saves run side by side — the server and the cloud behind it belong to someone else. */
const PICK_PARALLEL = 3;

export function mountPicturePick(host) {
    const { gallery, button } = host;
    if (!gallery || !button) return { sync() {}, end() {} };

    let picking = false;
    let pointId = 0;
    const picked = new Set();
    let lastKey = null;
    let busy = false;

    /* THE BAR UNDER THE PICTURES, sticking to the foot of what scrolls
       (pointwindow.css): the count, the four things to do, and the way out. */
    const bar = document.createElement('div');
    bar.className = 'picture-pick-bar';
    bar.hidden = true;
    const count = document.createElement('p');
    count.className = 'picture-pick-count';
    const actions = document.createElement('div');
    actions.className = 'button-row picture-pick-actions';
    const action = (iconName, word, act) => {
        const b = document.createElement('button');
        b.type = 'button';
        /* Quiet like the rest of the gallery's buttons: four peers, none of
           them more due than another, and four accent buttons in a row would
           all shout and say nothing. */
        b.className = 'button subtle small';
        b.append(icon(iconName), word);
        b.addEventListener('click', () => { if (!busy && picked.size) act(); });
        actions.append(b);
        return b;
    };
    action('move', t('Verschieben'), moveAsk);
    action('label', t('Name'), nameAsk);
    action('drop', t('Medium'), mediumAsk);
    action('ruler', t('Maßstab'), scaleAsk);
    const foot = document.createElement('div');
    foot.className = 'button-row right picture-pick-foot';
    const none = document.createElement('button');
    none.type = 'button';
    none.className = 'button subtle small';
    none.textContent = t('Keins');
    none.title = t('Alle Haken wegnehmen');
    none.addEventListener('click', () => { picked.clear(); lastKey = null; draw(); });
    const done = document.createElement('button');
    done.type = 'button';
    done.className = 'button subtle small';
    done.textContent = t('Fertig');
    done.addEventListener('click', () => end());
    foot.append(none, done);
    bar.append(count, actions, foot);
    gallery.after(bar);

    button.addEventListener('click', () => (picking ? end() : begin()));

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
        draw();
    }

    /** The tiles one can tick — every picture with a key, in the gallery's order. */
    const tiles = () => [...gallery.querySelectorAll('[data-picture]')];

    function draw() {
        button.classList.toggle('is-active', picking);
        button.setAttribute('aria-pressed', String(picking));
        gallery.classList.toggle('is-picking', picking);
        for (const old of gallery.querySelectorAll('.picture-pick-tick')) old.remove();
        bar.hidden = !picking;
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
        count.textContent = picked.size === 0 ? t('Hake die Fotos an.')
            : picked.size === 1 ? t('1 Foto ausgewählt') : t('%d Fotos ausgewählt', picked.size);
        for (const b of actions.children) b.disabled = busy || picked.size === 0;
        none.hidden = picked.size === 0;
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

    /* THE GALLERY DRAWS ITSELF ANEW after every change (a name, an upload,
       the cloud's answer): the boxes come back on the new tiles, and another
       find ends the choice — fifty ticks must never carry over onto the
       pictures of the next find. */
    function sync() {
        if (picking && host.pointId() !== pointId) {
            end();
            return;
        }
        button.hidden = !host.may();
        if (picking && !host.may()) {
            end();
            return;
        }
        draw();
    }
    new MutationObserver(() => { if (picking) draw(); }).observe(gallery, { childList: true });

    /** The chosen pictures' records — { key, kind, id, obj } in the gallery's order. */
    function chosen() {
        return tiles().map((el) => el.dataset.picture).filter((k) => picked.has(k)).map((key) => {
            const [kind, id] = key.split(':');
            return { key, kind, id: Number(id), obj: host.record(key) };
        }).filter((p) => p.obj);
    }

    /**
     * One save per picture, a few side by side, the count in the bar while
     * it runs. The doors are the viewer's own: a voucher photo through
     * photos.php, a recording through cloud.php — each asks its rights.
     * Resolves to how many went through and how many did not.
     */
    async function batch(list, body, after) {
        busy = true;
        draw();
        let ok = 0, failed = 0, next = 0;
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
                    after(p, answer);
                    ok++;
                } catch {
                    failed++;
                }
                count.textContent = t('%d von %d gespeichert …', ok + failed, list.length);
            }
        };
        await Promise.all(Array.from({ length: Math.min(PICK_PARALLEL, list.length) }, one));
        busy = false;
        host.redraw();
        draw();
        return { ok, failed };
    }

    function batchSay(result, what) {
        if (result.failed === 0) host.status(result.ok === 1 ? t('1 Foto: %s', what) : t('%d Fotos: %s', result.ok, what));
        else host.status(t('%d Fotos gespeichert, %d nicht. Versuch es noch einmal.', result.ok, result.failed), true);
    }

    /* --- The windows --------------------------------------------------------
       One small <dialog> per question, made when asked and gone when closed,
       as dialogs.js's choose(): the question bold over its answers, the
       buttons at the bottom, saving last (CLAUDE.md). Resolves to what the
       form says, or null for „Abbrechen", Escape and the backdrop. */
    function ask({ title, text, body, ok, read, opened }) {
        return new Promise((resolve) => {
            const f = document.createElement('dialog');
            f.className = 'dialog picture-pick-window pinned-footer';
            const form = document.createElement('form');
            form.method = 'dialog';
            const h = document.createElement('h2');
            h.className = 'dialog-title';
            h.textContent = title;
            form.append(h);
            if (text) {
                const p = document.createElement('p');
                p.className = 'dialog-text';
                p.textContent = text;
                form.append(p);
            }
            const content = document.createElement('div');
            content.className = 'picture-pick-content';
            content.append(...[].concat(body));
            form.append(content);
            const footer = document.createElement('div');
            footer.className = 'dialog-footer';
            const cancel = document.createElement('button');
            cancel.type = 'button';
            cancel.className = 'button subtle';
            cancel.textContent = t('Abbrechen');
            cancel.addEventListener('click', () => f.close());
            footer.append(cancel);
            let answer = null;
            if (ok) {
                const yes = document.createElement('button');
                yes.type = 'submit';
                yes.className = 'button';
                yes.textContent = ok;
                footer.append(yes);
            }
            form.append(footer);
            form.addEventListener('submit', (e) => {
                e.preventDefault();
                answer = read(form);
                if (answer !== undefined) f.close();
            });
            f.append(form);
            f.addEventListener('close', () => { resolve(answer); f.remove(); });
            document.body.append(f);
            f.showModal();
            // A window that closes on a choice of its own (the move): its way out.
            opened?.((value) => { answer = value; f.close(); });
            content.querySelector('input[type=search], select, input')?.focus();
        });
    }

    const howMany = () => (picked.size === 1 ? t('1 Foto') : t('%d Fotos', picked.size));

    /* NAME: the account's macro and micro names, as the viewer offers them,
       shown international (vocabulary.js) and stored in German. */
    async function nameAsk() {
        const select = document.createElement('select');
        select.className = 'picture-pick-select';
        const add = (parent, value, label) => {
            const o = document.createElement('option');
            o.value = value;
            o.textContent = label;
            parent.append(o);
        };
        add(select, '', t('Ohne Motivnamen'));
        const style = host.measureStyle();
        const groups = [[t('Makro'), style.photo_titles_macro], [t('Mikro'), style.photo_titles_micro]];
        if (!style.photo_titles_macro && !style.photo_titles_micro) groups.splice(0, 2, [t('Motivnamen'), style.photo_titles]);
        for (const [label, words] of groups) {
            if (!words?.length) continue;
            const g = document.createElement('optgroup');
            g.label = label;
            for (const w of words) add(g, w, vocab(w));
            select.append(g);
        }
        const first = chosen()[0]?.obj?.title;
        if (first && [...select.options].some((o) => o.value === first)) select.value = first;
        const field = question(t('Welcher Motivname?'), select);
        const name = await ask({
            title: t('Motivname für %s', howMany()),
            body: field, ok: t('Übernehmen'),
            read: () => select.value,
        });
        if (name === null) return;
        const title = name === '' ? null : name;
        batchSay(await batch(chosen(), () => ({ title }), (p, a) => { p.obj.title = a?.title ?? title; }),
            title ? vocab(title) : t('ohne Motivnamen'));
    }

    /* MEDIUM: ticks, the common ones first and „Weitere" below, as the
       microscope and the viewer list them. What is ticked REPLACES the
       media of every chosen picture — nothing ticked takes them away. */
    async function mediumAsk() {
        const list = document.createElement('div');
        list.className = 'picture-pick-media';
        const firstMedia = new Set(chosen()[0]?.obj?.media ?? []);
        const box = (m) => {
            const label = document.createElement('label');
            label.className = 'choice-row';
            const input = document.createElement('input');
            input.type = 'checkbox';
            input.value = m.key;
            input.checked = firstMedia.has(m.key);
            label.append(input, ' ' + m.short);
            label.title = m.name();
            return label;
        };
        const common = document.createElement('div');
        common.append(...MEDIA.filter((m) => m.common).sort(mediaAlphabetical).map(box));
        const more = document.createElement('div');
        const moreHead = document.createElement('p');
        moreHead.className = 'list-label';
        moreHead.textContent = t('Weitere');
        more.append(moreHead, ...MEDIA.filter((m) => !m.common).sort(mediaAlphabetical).map(box));
        list.append(common, more);
        const media = await ask({
            title: t('Medium für %s', howMany()),
            text: t('Was du hier anhakst, gilt danach für alle ausgewählten Fotos. Ohne Haken haben sie kein Medium mehr.'),
            body: question(t('Welches Medium?'), list), ok: t('Übernehmen'),
            read: (form) => {
                const on = new Set([...form.querySelectorAll('input[type=checkbox]:checked')].map((i) => i.value));
                return MEDIA.map((m) => m.key).filter((k) => on.has(k));
            },
        });
        if (media === null) return;
        const value = media.length ? media : null;
        batchSay(await batch(chosen(), () => ({ media: value }), (p, a) => { p.obj.media = a?.media ?? value; }),
            value ? t('Medium gesetzt') : t('Medium entfernt'));
    }

    /* SCALE: one of the account's presets, grouped by device as in the
       viewer's chooser. Each picture is stamped at its own size
       (presetfit.js) — a stack at half size gets the preset's width, a
       picture cut a little its own. Where the sizes do not fit either way
       („mixed"), one question for all of them, as the viewer asks it for
       one. A picture whose size is not known yet is left out and named. */
    async function scaleAsk() {
        const presets = host.start.photo_scales ?? [];
        if (presets.length === 0) {
            await report({ title: t('Maßstab'), text: t('Du hast noch keine Maßstab-Vorlagen. Lege sie in der Verwaltung unter „Mikroskop“ an.') });
            return;
        }
        const list = document.createElement('div');
        list.className = 'picture-pick-scales';
        const devices = new Map();
        for (const p of presets) {
            const name = p.device_id > 0 ? (p.device ?? t('Gerät')) : '';
            if (!devices.has(name)) devices.set(name, []);
            devices.get(name).push(p);
        }
        const firstPreset = chosen()[0]?.obj?.scale?.preset_id ?? null;
        for (const [device, items] of devices) {
            if (devices.size > 1 && device) {
                const head = document.createElement('p');
                head.className = 'list-label';
                head.textContent = device;
                list.append(head);
            }
            for (const p of items) {
                const label = document.createElement('label');
                label.className = 'choice-row';
                const input = document.createElement('input');
                input.type = 'radio';
                input.name = 'preset';
                input.value = String(p.id);
                input.checked = p.id === firstPreset;
                label.append(input, ' ' + p.name);
                list.append(label);
            }
        }
        const clear = document.createElement('label');
        clear.className = 'choice-row picture-pick-clear';
        const clearInput = document.createElement('input');
        clearInput.type = 'radio';
        clearInput.name = 'preset';
        clearInput.value = 'clear';
        clear.append(clearInput, ' ' + t('Maßstab entfernen'));
        list.append(clear);
        const say = document.createElement('p');
        say.className = 'picture-pick-problem';
        say.hidden = true;
        const value = await ask({
            title: t('Maßstab für %s', howMany()),
            body: [question(t('Welcher Maßstab?'), list), say], ok: t('Übernehmen'),
            read: (form) => {
                const v = form.querySelector('input[name=preset]:checked')?.value;
                // A question left open turns red INSIDE its window (CLAUDE.md).
                if (!v) { say.textContent = t('Wähle einen Maßstab.'); say.hidden = false; return undefined; }
                return v;
            },
        });
        if (value === null) return;
        if (value === 'clear') {
            batchSay(await batch(chosen(), () => ({ scale: null }), (p) => { p.obj.scale = null; }), t('Maßstab entfernt'));
            return;
        }
        const preset = presets.find((p) => String(p.id) === value);
        if (!preset) return;
        const list2 = chosen();
        const size = (p) => [Number(p.obj.width) || 0, Number(p.obj.height) || 0];
        const unknown = list2.filter((p) => !(size(p)[0] > 0));
        const mixed = list2.filter((p) => size(p)[0] > 0 && presetFit(preset, ...size(p)).kind === 'mixed');
        let skipMixed = false;
        if (mixed.length) {
            skipMixed = !await confirm({
                title: t('Bildgröße weicht ab'),
                text: t('%d der Fotos sind kleiner und anders beschnitten als das Eichbild von „%s“. YASAIMAPP rechnet sie so, als wären sie verkleinert. Das stimmt nur, wenn sie mit derselben Kamera aufgenommen sind.', mixed.length, preset.name),
                button: t('Trotzdem anwenden'),
                cancel: t('Diese auslassen'),
            });
        }
        const result = await batch(list2, (p) => {
            const [w, h] = size(p);
            if (!(w > 0)) return null;
            const fit = presetFit(preset, w, h);
            if (fit.kind === 'mixed' && skipMixed) return null;
            return { scale: presetScale(preset, fit, p.obj.scale?.corner ?? 'br') };
        }, (p, a) => { p.obj.scale = a?.scale ?? p.obj.scale; });
        batchSay(result, t('Maßstab „%s“', preset.name));
        const left = unknown.length + (skipMixed ? mixed.length : 0);
        if (left > 0) {
            await report({
                title: t('Nicht alle bekamen den Maßstab'),
                text: unknown.length
                    ? t('%d Fotos blieben ohne Maßstab. Bei manchen kennt YASAIMAPP die Bildgröße noch nicht: Öffne sie einmal groß und setze den Maßstab dort.', left)
                    : t('%d Fotos blieben ohne Maßstab, weil ihre Größe nicht zum Eichbild passt.', left),
            });
        }
    }

    /* MOVE: a search over one's own finds — the Fundbrowser's stock,
       fetched when the window opens —, the finds of the same day first,
       since a series laid on the wrong find mostly belongs to a find of the
       same walk. A click on a find asks once more and moves. */
    async function moveAsk() {
        const input = document.createElement('input');
        input.type = 'search';
        input.className = 'picture-pick-search';
        input.placeholder = t('Fundnummer, Art, Datum oder Ort');
        input.autocomplete = 'off';
        const results = document.createElement('div');
        results.className = 'suggestion-list picture-pick-finds';
        const hint = document.createElement('p');
        hint.className = 'hint-text small';
        hint.textContent = t('Lädt deine Funde …');
        let finds = [];
        const here = host.pointId();
        const day = host.pointDay();
        let choose = null;
        const show = () => {
            const q = input.value.trim().toLowerCase();
            const words = q.split(/\s+/).filter(Boolean);
            const hits = finds.filter((f) => words.every((w) => f.hay.includes(w)));
            results.textContent = '';
            for (const f of hits.slice(0, 40)) {
                const b = document.createElement('button');
                b.type = 'button';
                b.className = 'suggestion';
                b.append([f.number, f.title || t('Ohne Art')].filter(Boolean).join(' · '));
                const data = document.createElement('span');
                data.className = 'item-data';
                data.textContent = [f.found_at ? readableDate(f.found_at) : '', f.place].filter(Boolean).join(' · ');
                b.append(data);
                b.addEventListener('click', () => choose?.(f));
                results.append(b);
            }
            hint.textContent = hits.length ? '' : t('Kein Fund passt dazu.');
            hint.hidden = hits.length > 0;
        };
        input.addEventListener('input', show);
        const waiting = ask({
            title: t('%s in einen anderen Fund verschieben', howMany()),
            text: t('Jedes Foto behält Name, Maßstab, Medium und Messungen. In der Cloud kommt es in den Ordner des neuen Funds.'),
            body: [question(t('In welchen Fund?'), input), hint, results],
            read: () => undefined,
            opened: (pick) => { choose = pick; },
        });
        try {
            const answer = await request('finds.php');
            finds = (answer.finds ?? []).filter((f) => f.own && f.id !== here).map((f) => ({
                ...f,
                hay: [f.number, f.title, f.found_at, f.found_at ? readableDate(f.found_at) : '', f.place, f.tour]
                    .filter(Boolean).join(' ').toLowerCase(),
            }));
            // The same day first, then the newest.
            const sameDay = (f) => day !== '' && String(f.found_at ?? '').slice(0, 10) === day;
            finds.sort((a, b) => (sameDay(b) - sameDay(a))
                || String(b.sort_day ?? '').localeCompare(String(a.sort_day ?? '')));
            show();
        } catch {
            hint.textContent = t('Deine Funde ließen sich nicht laden.');
        }
        const target = await waiting;
        if (!target) return;
        if (!await confirm({
            title: t('Fotos verschieben'),
            text: t('%s nach „%s“ verschieben?', howMany(), [target.number, target.title].filter(Boolean).join(' ')),
            button: t('Verschieben'),
        })) return;
        busy = true;
        draw();
        count.textContent = t('Verschiebt …');
        let answer = null;
        try {
            answer = await request('picture_move.php', {
                method: 'POST',
                body: JSON.stringify({ from: here, to: target.id, pictures: chosen().map((p) => p.key) }),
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
        await host.moved(moved, target.id);
        if (moved.length) {
            host.status(moved.length === 1 ? t('1 Foto ist jetzt bei „%s“.', target.number)
                : t('%d Fotos sind jetzt bei „%s“.', moved.length, target.number));
        }
        const refused = answer?.refused ?? [];
        if (refused.length) {
            const reasons = new Map();
            for (const r of refused) reasons.set(r.reason, (reasons.get(r.reason) ?? 0) + 1);
            await report({
                title: refused.length === 1 ? t('1 Foto blieb hier') : t('%d Fotos blieben hier', refused.length),
                text: [...reasons].map(([reason, n]) => `${n} × ${reason}`).join(' '),
            });
        }
        draw();
    }

    /** A question and its answer beneath it (CLAUDE.md, „a question is as large as its answers"). */
    function question(words, answer) {
        const field = document.createElement('div');
        field.className = 'field question';
        const q = document.createElement('p');
        q.className = 'picture-pick-question';
        q.textContent = words;
        field.append(q, answer);
        return field;
    }

    return { sync, end };
}
