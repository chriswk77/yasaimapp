/**
 * The „gemeinsame Autoliste" in the browser — an auto list that also takes
 * the finds of the friends who agreed (migration 0217). The rules, and why
 * each one is as it is, stand in includes/gather.php; this module is the
 * three moments somebody decides in:
 *
 *   chooseInvited()    the owner picks whom he invites — called by
 *                      recipients.js, which draws „Teilen" in the window
 *                      „Liste bearbeiten" and sends the invitation
 *   showInvitations()  the invited friend sees what he would agree to and
 *                      says yes, no or later — called once by map.js when
 *                      the map stands
 *   editOwnRights()    somebody who takes part changes what the others may
 *                      do to HIS finds — from the list's window under
 *                      „Geteilt"
 *
 * THE YES IS GIVEN IN SIGHT OF WHAT IT COSTS (decided 17.12.2026): the
 * filter in words, the area on a map with his own matching finds in it,
 * their number, who else is asked, and that tomorrow's finds follow. The
 * page only says how many invitations wait; map.js fetches them when
 * there are any (counting his matching finds is a pass over all his
 * points — not something every start should pay for). The picture is a
 * canvas (staticmap.js) and not a second live map: it shows one fixed
 * section, and there is nothing to pan to.
 *
 * ONE WINDOW FOR THE YES AND FOR THE RIGHTS LATER: both ask „was dürfen
 * die anderen an deinen Funden?" with the same ticks, and two tables of
 * the same rights would be the pair that drifts.
 */

import { request } from './api.js';
import { report } from './dialogs.js';
import { t } from './i18n.js';
import { personName } from './names.js';
import { tickBox } from './tickbox.js';
import { drawStaticMap } from './staticmap.js';

const inviteWindow = document.getElementById('gather-invite-window');
const mainWindow = document.getElementById('gather-window');

/** „A, B und C" — the last one joined with „und". */
function join(parts) {
    return parts.length < 2 ? (parts[0] ?? '')
        : parts.slice(0, -1).join(', ') + ' ' + t('und') + ' ' + parts.at(-1);
}

// ---------------------------------------------------------------------------
// The owner: whom to invite
// ---------------------------------------------------------------------------

/**
 * @param {{name: string, friends: Array<{id:number, name:string}>, groups: string[], filterText: string}} o
 * @returns {Promise<?number[]>} the friends ticked, or null when the window was left
 */
export function chooseInvited(o) {
    const chosen = new Set();
    const question = document.getElementById('gather-invite-question');
    const holder = document.getElementById('gather-invite-friends');
    const missing = document.getElementById('gather-invite-missing');
    document.getElementById('gather-invite-heading').textContent = t('Gemeinsam sammeln in „%s"', o.name);
    document.getElementById('gather-invite-text').textContent =
        t('Die Autoliste nimmt dann auch Funde deiner Freunde auf: alles, was zum Filter passt.')
        + ' ' + (o.groups.length === 1
            ? t('Es kommt aus der Artenliste %s jedes Freundes.', o.groups[0])
            : t('Es kommt aus den Artenlisten %s jedes Freundes.', join(o.groups)))
        + ' ' + t('Filter: %s.', o.filterText);

    const draw = () => {
        holder.textContent = '';
        for (const f of o.friends) {
            const on = chosen.has(f.id);
            const toggle = () => {
                if (on) chosen.delete(f.id); else chosen.add(f.id);
                question.classList.remove('is-missing');
                missing.hidden = true;
                draw();
            };
            const line = document.createElement('div');
            line.className = 'recipient-row' + (on ? ' is-active' : '');
            const name = document.createElement('span');
            name.className = 'recipient-name recipient-who';
            name.textContent = f.name;
            name.addEventListener('click', toggle);
            line.append(tickBox(on ? 'on' : 'off', f.name, t('%s einladen', f.name), toggle), name);
            holder.append(line);
        }
    };
    question.classList.remove('is-missing');
    missing.hidden = true;
    draw();

    return new Promise((done) => {
        const form = inviteWindow.querySelector('form');
        const finish = (value) => {
            form.onsubmit = null;
            inviteWindow.oncancel = null;
            if (inviteWindow.open) inviteWindow.close();
            done(value);
        };
        document.getElementById('gather-invite-cancel').onclick = () => finish(null);
        inviteWindow.oncancel = (e) => { e.preventDefault(); finish(null); };
        form.onsubmit = (e) => {
            e.preventDefault();
            /* NOBODY TICKED: the question turns red where it stands — a
               toast would lie behind this window (CLAUDE.md, „a question
               is as large as its answers"). */
            if (chosen.size === 0) {
                question.classList.add('is-missing');
                missing.hidden = false;
                return;
            }
            finish([...chosen]);
        };
        inviteWindow.showModal();
    });
}

// ---------------------------------------------------------------------------
// The rights on my finds — the ticks both uses of the window share
// ---------------------------------------------------------------------------

/**
 * One row per right, in the order and the words of the owner's table
 * (recipients.js, rightRows) — said for „the others" instead of one
 * person, because here one set holds for everybody else in the list.
 * `own_points` is not among them: nobody sets a point into an auto list.
 */
function rightRows(fields) {
    return [
        ['title', t('den Titel ändern')],
        ['note', t('die Notiz ändern')],
        ...fields.map(f => ['field:' + f, t('das Feld „%s" ausfüllen', f)]),
        ['move', t('Punkte verschieben und ihren Umriss ändern')],
        ['attach_photos', t('Fotos an Punkte hängen'),
            t('Wer ein Foto an deinen Fund hängt, wird Mitbesitzer. Deine Fotos dieses Fundes kommen dann auch in seine Cloud und bleiben dort, auch wenn eure Freundschaft endet.')],
        ['delete_photos', t('Fotos löschen, auch deine'), t('Die eigenen Fotos darf jeder immer löschen.')],
        ['measure', t('deine Fotos vermessen: Maßstab, Messungen und Bildname'),
            t('Ohne diesen Haken misst jeder nur für sich. An deinen Fotos ändert sich dann nichts.')],
        ['edit_photos', t('deine Fotos bearbeiten: eigene Bearbeitungen anlegen'),
            t('Die anderen legen eigene Bearbeitungen neben deine. Deine Bearbeitungen bleiben, wie sie sind. Gültig machen kannst nur du.')],
        ['delete', t('Punkte in deinen Papierkorb legen'), t('Nur du holst sie zurück.')],
    ];
}

function drawRights(rights, fields) {
    const table = document.getElementById('gather-rights');
    table.textContent = '';
    const head = document.createElement('thead');
    const headRow = document.createElement('tr');
    const who = document.createElement('th');
    who.textContent = t('Die anderen dürfen …');
    const allowed = document.createElement('th');
    allowed.className = 'recipient-allowed';
    allowed.textContent = t('erlaubt');
    headRow.append(who, allowed);
    head.append(headRow);

    const has = (key) => rights.has(key) || (key.startsWith('field:') && rights.has('field:*'));
    const row = (label, note, tick, onToggle) => {
        const tr = document.createElement('tr');
        const text = document.createElement('td');
        text.textContent = label;
        if (note) {
            const n = document.createElement('span');
            n.className = 'recipient-right-note';
            n.textContent = note;
            text.append(n);
        }
        const cell = document.createElement('td');
        cell.className = 'check-cell';
        cell.append(tickBox(tick, label, label, onToggle));
        if (onToggle) {
            text.classList.add('is-clickable');
            text.addEventListener('click', onToggle);
        }
        tr.append(text, cell);
        return tr;
    };

    const body = document.createElement('tbody');
    // Seeing is what taking part means — without it there would be no list.
    body.append(row(t('deine Funde in dieser Liste sehen, mit allen Fotos'), t('Immer an.'), 'on', null));
    for (const [key, label, note] of rightRows(fields)) {
        body.append(row(label, note ?? null, has(key) ? 'on' : 'off', () => {
            if (has(key)) {
                // Taking one field out of „alle Felder" spells the others out.
                if (key.startsWith('field:') && rights.has('field:*')) {
                    rights.delete('field:*');
                    for (const f of fields) rights.add('field:' + f);
                }
                rights.delete(key);
            } else {
                rights.add(key);
            }
            drawRights(rights, fields);
        }));
    }
    table.append(head, body);
}

/**
 * Open the window and wait for its answer.
 *
 * @param {object} o
 * @param {?object} o.invitation  the invitation to show above the ticks, or null for the rights alone
 * @returns {Promise<{answer: 'yes'|'no'|'later', rights: string[]}>}
 */
function openWindow(o) {
    const inv = o.invitation;
    const rights = new Set((o.rights ?? []).filter(r => r !== 'own_points'));
    document.getElementById('gather-heading').textContent = o.heading;
    document.getElementById('gather-invitation').hidden = inv === null;
    document.getElementById('gather-door').hidden = inv === null;
    const later = document.getElementById('gather-later');
    const decline = document.getElementById('gather-decline');
    const agree = document.getElementById('gather-agree');
    later.textContent = inv === null ? t('Abbrechen') : t('Später');
    decline.hidden = inv === null;
    agree.textContent = inv === null ? t('Übernehmen') : t('Zustimmen');

    if (inv !== null) {
        const owner = personName(inv.owner);
        document.getElementById('gather-text').textContent =
            t('%s möchte mit dir gemeinsam sammeln, in der Autoliste „%s". Die Liste nimmt dann auch deine Funde auf, die zum Filter passen. Alle, die mitmachen, sehen diese Funde.', owner, inv.name);

        const groups = inv.groups.map(g => g.name);
        document.getElementById('gather-takes').textContent =
            (groups.length === 1 ? t('Aus deiner Artenliste %s.', groups[0]) : t('Aus deinen Artenlisten %s.', join(groups)))
            + ' ' + t('Filter: %s.', inv.filter_text);

        document.getElementById('gather-count').textContent =
            (inv.count === 0 ? t('Heute passt noch kein Fund von dir.')
                : inv.count === 1 ? t('Heute passt 1 Fund von dir.')
                    : t('Heute passen %d Funde von dir.', inv.count))
            + ' ' + t('Neue Funde, die passen, kommen von selbst dazu.');

        const off = inv.groups.filter(g => !g.on).map(g => g.name);
        const offLine = document.getElementById('gather-off');
        offLine.hidden = off.length === 0;
        offLine.textContent = off.length === 1
            ? t('Deine Artenliste %s ist ausgeschaltet. Von dort kommt nichts, bis du sie einschaltest.', off[0])
            : t('Deine Artenlisten %s sind ausgeschaltet. Von dort kommt nichts, bis du sie einschaltest.', join(off));

        document.getElementById('gather-people').textContent =
            (inv.others.length === 0 ? t('Nur du bist eingeladen.')
                : t('Auch eingeladen: %s.', join(inv.others.map(personName))))
            + ' ' + t('Die Personen stehen fest. Später kommt niemand dazu.');

        /* THE PICTURE: the list's area and what of mine lies in it. Only
           where there is something to place — a list filtered by words
           alone, with no find of mine in it yet, has no section to show. */
        const figure = document.getElementById('gather-figure');
        const canvas = document.getElementById('gather-map');
        const areas = inv.areas ?? [];
        const spots = inv.spots ?? [];
        figure.hidden = areas.length === 0 && spots.length === 0;
        if (!figure.hidden) {
            /* THE PICTURE'S SHAPE FOLLOWS THE SCREEN: wide and flat at the
               desk, so the number below it stays in sight; taller on the
               phone, where a flat strip of 340 px would be 120 px high and
               show nothing. Setting the size also clears what the last
               invitation left in the canvas. Dot and lettering are sized
               in bitmap pixels, so the phone's smaller scale gets larger
               ones. */
            const phone = window.matchMedia('(max-width: 860px)').matches;
            canvas.width = phone ? 800 : 1200;
            canvas.height = phone ? 600 : 440;
            drawStaticMap(canvas, spots, { outlines: areas, maxZoom: 15,
                radius: phone ? 11 : 7, pad: phone ? 60 : 40, font: phone ? 24 : 18 });
            document.getElementById('gather-map-key').textContent = areas.length > 0
                ? (spots.length > 0 ? t('Blau: das Gebiet der Liste. Rot: deine Funde, die heute passen.') : t('Blau: das Gebiet der Liste.'))
                : t('Rot: deine Funde, die heute passen.');
        }
    }
    drawRights(rights, o.fields ?? []);

    return new Promise((done) => {
        const form = mainWindow.querySelector('form');
        const finish = (answer) => {
            form.onsubmit = null;
            mainWindow.oncancel = null;
            if (mainWindow.open) mainWindow.close();
            done({ answer, rights: [...rights] });
        };
        later.onclick = () => finish('later');
        decline.onclick = () => finish('no');
        // Escape is „später": the invitation stays, nothing is decided.
        mainWindow.oncancel = (e) => { e.preventDefault(); finish('later'); };
        form.onsubmit = (e) => { e.preventDefault(); finish('yes'); };
        mainWindow.showModal();
        /* READ FROM THE TOP. showModal() gives the focus to the first
           control, and that is a tick deep in the rights table — the
           window opened scrolled past its own heading, the area and the
           number, straight to the ticks (seen 19.12.2026). The heading
           takes the focus instead; both possible scrollers go back up
           (the window at the desk, the form on the phone — app.css,
           .pinned-footer). */
        const heading = document.getElementById('gather-heading');
        heading.tabIndex = -1;
        heading.focus({ preventScroll: true });
        mainWindow.scrollTop = 0;
        form.scrollTop = 0;
    });
}

// ---------------------------------------------------------------------------
// The invited friend
// ---------------------------------------------------------------------------

/**
 * Show every waiting invitation, one after the other.
 *
 * @param {object[]} invitations  as the server lists them (gather_invitations)
 * @param {object} o
 * @param {function(string, boolean=)} o.status  the map's status line
 * @param {function(number)} o.onAgreed  called with the list's id after a yes
 *        — the map ticks the list, so what was just agreed to is in sight
 * @returns {Promise<boolean>} whether anything was agreed to (the page then
 *          has to be loaded anew: the list and its finds come with it)
 */
export async function showInvitations(invitations, o) {
    let agreed = false;
    for (const inv of invitations) {
        const { answer, rights } = await openWindow({
            heading: t('%s lädt dich ein', personName(inv.owner)),
            invitation: inv,
            // What he was given is the proposal for what he gives.
            rights: inv.rights,
            fields: inv.fields,
        });
        if (answer === 'later') continue;
        try {
            if (answer === 'no') {
                await request('list_recipients.php', { method: 'POST',
                    body: JSON.stringify({ action: 'decline', container: inv.container }) });
                o.status(t('Abgelehnt. %s erfährt es im Chat.', personName(inv.owner)));
                continue;
            }
            const done = await request('list_recipients.php', { method: 'POST',
                body: JSON.stringify({ action: 'agree', container: inv.container, rights }) });
            agreed = true;
            o.onAgreed(inv.list);
            /* SAID IN A WINDOW, because the page loads anew right after:
               a line in the status bar would be gone before it was read. */
            const n = done?.count ?? 0;
            await report({
                title: t('Du machst jetzt mit'),
                text: (n === 0 ? t('Im Moment passt noch kein Fund von dir zum Filter.')
                    : n === 1 ? t('1 Fund von dir steht jetzt in der Liste „%s".', inv.name)
                        : t('%d Funde von dir stehen jetzt in der Liste „%s".', n, inv.name))
                    + ' ' + t('Du findest die Liste in der Seitenleiste unter „Geteilt", bei „Gemeinsame Listen".'),
            });
        } catch (error) {
            o.status(t('Das ging nicht: %s', error?.message || t('unbekannter Fehler')), true);
        }
    }
    return agreed;
}

// ---------------------------------------------------------------------------
// Somebody who takes part: the rights on his finds
// ---------------------------------------------------------------------------

/**
 * @param {{container: number, name: string, rights: string[], fields: string[]}} o
 * @returns {Promise<?string[]>} the rights as saved, or null when nothing was changed
 */
export async function editOwnRights(o) {
    const { answer, rights } = await openWindow({
        heading: t('Deine Funde in „%s"', o.name),
        invitation: null,
        rights: o.rights,
        fields: o.fields,
    });
    if (answer !== 'yes') return null;
    const done = await request('list_recipients.php', { method: 'POST',
        body: JSON.stringify({ action: 'own_rights', container: o.container, rights }) });
    return done?.own_rights ?? rights;
}

/** What the others may do to my finds, in one line — for the list's window. */
export function ownRightsReadable(rights) {
    const list = new Set(rights ?? []);
    const words = [];
    if (list.has('title')) words.push(t('den Titel ändern'));
    if (list.has('note')) words.push(t('die Notiz ändern'));
    if (list.has('field:*')) words.push(t('alle Felder ausfüllen'));
    const fields = [...list].filter(r => String(r).startsWith('field:') && r !== 'field:*').map(r => r.slice(6));
    if (fields.length > 0) {
        words.push(fields.length === 1 ? t('das Feld „%s" ausfüllen', fields[0])
            : t('die Felder %s ausfüllen', fields.map(f => `„${f}"`).join(', ')));
    }
    if (list.has('move')) words.push(t('Punkte verschieben'));
    if (list.has('attach_photos')) words.push(t('Fotos anhängen'));
    if (list.has('delete_photos')) words.push(t('Fotos löschen'));
    if (list.has('measure')) words.push(t('Fotos vermessen'));
    if (list.has('edit_photos')) words.push(t('Fotos bearbeiten'));
    if (list.has('delete')) words.push(t('Punkte in den Papierkorb legen'));
    return words.length === 0
        ? t('An deinen Funden dürfen die anderen nichts ändern.')
        : t('An deinen Funden dürfen die anderen: %s.', words.join(', '));
}
