/* THE FIND IN ONE'S FIND BOOKS — the globe in the Fundbrowser's find head
   and its menu (pages/finds.php, includes/find_books.php).

   IN THE HEAD, NOT IN THE PLATE WINDOW (25.11.2026: „Positionieren würde
   ich es gerne woanders. Und zwar allgemeiner, ein Fund direkt in der
   Kopfzeile. Mit einem vielleicht Dropdown für den Zusatz"). A maker has
   one plate per find (plates.php), so the find's release is its plate's.

   ONE BLOCK PER FIND BOOK (02.12.2026: „Ich würde tatsächlich dann pro
   Fundbuch machen … Fundbuch 1 zeigt mir die Tafel an, Fundbuch 2 die
   Tafel nicht"). Each holds its tick, the licence the plate carries there,
   and every other photographer's consent FOR THAT BOOK — a consent is to a
   use, not to every homepage. An account has one book, seldom two, so the
   menu stays short. The addition to the licence is the plate's and stands
   once, below. Where one plate stands in two books under licences of
   different openness, a line says that the stricter one protects nothing:
   a CC licence cannot be taken back, everybody fetches the open copy.

   The globe's colour sums it up: green where some book shows the plate,
   orange where one is ticked but cannot be seen yet, for whatever reason;
   the reason stands in an orange box right under the tick. Every change goes to
   the server at once (plates.php) and is answered with a toast; the server
   refuses a release while a photographer is unconfirmed, and the menu goes
   back to what is true. A find book takes it up on its next round. */

import { request } from './api.js';
import { toast } from './toast.js';
import { t } from './i18n.js';
import { personName } from './names.js';
import { icon } from './icons.js';

const box = document.getElementById('finds-publish');
const toggle = document.getElementById('finds-publish-toggle');
const menu = document.getElementById('finds-publish-menu');
const books = document.getElementById('finds-publish-books');
const warning = document.getElementById('finds-publish-warning');
const note = document.getElementById('finds-publish-note');

let pointId = 0;
let plateId = 0;
let state = null;
/* WHETHER A PAGE OF THE PLATE LIES IN THE CLOUD (13.12.2026). A find book
   takes the plate as that picture (publication.php: no page, no find), so a
   tick without one shows nothing — and the globe stood green over it. */
let kept = false;
let cloud = true;

/** What a licence lets others do, in one plain sentence — by its code (find_books.php, FIND_BOOK_LICENCES). */
function licenceWords(code) {
    switch (code) {
        case 'CC BY 4.0': return t('Jeder darf die Tafel mit deinem Namen weitergeben und verwenden, auch gewerblich.');
        case 'CC BY-SA 4.0': return t('Jeder darf die Tafel mit deinem Namen weitergeben und verwenden, auch gewerblich, aber nur unter derselben Lizenz.');
        case 'CC BY-NC 4.0': return t('Jeder darf die Tafel mit deinem Namen weitergeben, aber nicht verkaufen.');
        case 'CC BY-NC-SA 4.0': return t('Jeder darf die Tafel mit deinem Namen weitergeben, aber nicht verkaufen, und nur unter derselben Lizenz.');
        case 'CC BY-NC-ND 4.0': return t('Jeder darf die Tafel mit deinem Namen weitergeben, aber weder verkaufen noch verändern.');
        default: return t('Niemand darf die Tafel ohne deine Erlaubnis verwenden.');
    }
}

/** The open find changed (finds.js drawFund) — or none is open (0). */
export async function publishFind(id) {
    if (!box) return;
    // The same find asked again (a plate saved) keeps its button and menu standing while the answer comes.
    if (id !== pointId) {
        pointId = id;
        plateId = 0;
        state = null;
        box.hidden = true;
        menuShow(false);
    }
    if (!id) return;
    let answer;
    try {
        answer = await request(`plates.php?point=${id}`);
    } catch {
        return;
    }
    if (id !== pointId) return;
    const mine = (answer?.plates ?? []).find(p => p.mine && p.publish);
    if (!mine || !mine.publish.books.length) {
        box.hidden = true;
        menuShow(false);
        return;
    }
    plateId = mine.id;
    state = mine.publish;
    kept = (mine.images ?? []).length > 0;
    cloud = answer?.cloud === true;
    draw();
    box.hidden = false;
}

/** The sum over all books: null (nowhere), 'waiting' (ticked, but something keeps it off) or 'shown'. */
function summary() {
    if (kept && state.books.some(b => b.shown && !b.refusal)) return 'shown';
    return state.books.some(b => b.published) ? 'waiting' : null;
}

function draw() {
    const sum = summary();
    const word = sum === 'shown' ? t('Veröffentlicht') : sum === 'waiting' ? t('Angehakt, aber noch nicht zu sehen') : t('Nicht veröffentlicht');
    // No word on the button — the globe's colour says it, the tooltip in words.
    toggle.classList.toggle('is-published', sum === 'shown');
    toggle.classList.toggle('is-waiting', sum === 'waiting');
    toggle.title = word;
    toggle.setAttribute('aria-label', word);

    books.replaceChildren(...state.books.map(drawBook));

    /* THE MORE OPEN LICENCE IS WHAT EVERYBODY GETS. Said once, below the
       books, only where one plate stands in two of them under licences of
       different openness. */
    const out = state.books.filter(b => b.published);
    const open = out.reduce((a, b) => (!a || b.licence.open > a.licence.open ? b : a), null);
    const strict = out.find(b => open && b.licence.open < open.licence.open);
    warning.hidden = !strict;
    warning.textContent = strict
        ? t('Diese Tafel steht auf %s unter %s. Die strengere Lizenz auf %s schützt sie nicht: Jeder kann sie dort frei holen.',
            open.site, open.licence.name, strict.site)
        : '';
    if (document.activeElement !== note) note.value = state.note;
}

function drawBook(b) {
    const set = document.createElement('fieldset');
    set.className = 'field question';
    const legend = document.createElement('legend');
    legend.textContent = t('Auf %s zeigen?', b.site);
    const row = document.createElement('label');
    row.className = 'choice-row';
    const tick = document.createElement('input');
    tick.type = 'checkbox';
    tick.checked = b.published;
    const words = document.createElement('span');
    words.textContent = t('Tafel veröffentlichen');
    row.append(tick, words);
    const licence = document.createElement('p');
    licence.className = 'hint-text small';
    licence.textContent = t('Lizenz %s: %s', b.licence.name, licenceWords(b.licence.code));
    /* WHAT KEEPS IT OFF STANDS IN A BOX OF ITS OWN, DIRECTLY UNDER THE TICK
       (01.01.2027: „das, was quasi der Fehler ist, sollte dann auch in
       orange dastehen. In einem eigenen Kästchen"). It was the last line of
       the block, as small and grey as the licence above it. */
    const line = document.createElement('p');
    line.className = 'finds-publish-state';
    line.setAttribute('aria-live', 'polite');
    set.append(legend, row, line, licence);

    // Every other photographer, his consent for THIS book.
    const consent = [];
    if (state.others.length) {
        const head = document.createElement('p');
        head.className = 'hint-text small';
        head.textContent = t('Fotos von anderen auf dieser Tafel — hake jeden an, der hier einverstanden ist:');
        set.append(head);
        for (const o of state.others) {
            const l = document.createElement('label');
            l.className = 'choice-row';
            const agree = document.createElement('input');
            agree.type = 'checkbox';
            agree.value = String(o.id);
            agree.checked = b.cleared.includes(o.id);
            const name = document.createElement('span');
            name.textContent = t('%s ist einverstanden', personName(o.name));
            l.append(agree, name);
            set.append(l);
            consent.push(agree);
        }
    }
    const cleared = () => consent.filter(x => x.checked).map(x => Number(x.value));
    tick.addEventListener('change', () => send(b.id, tick.checked, cleared(), tick.checked
        ? t('Die Tafel wird auf %s veröffentlicht.', b.site)
        : t('Die Tafel wird auf %s nicht mehr veröffentlicht.', b.site)));
    // A consent is stored with the tick: ticked books save at once, an unticked one keeps it for its tick.
    for (const x of consent) {
        x.addEventListener('change', () => { if (tick.checked) send(b.id, true, cleared(), t('Gespeichert.')); });
    }

    const waiting = state.others.filter(o => !b.cleared.includes(o.id)).map(o => personName(o.name));
    const reason = !b.published ? ''
        : waiting.length ? t('Noch nicht zu sehen: %s muss erst einverstanden sein.', waiting.join(', '))
        : !cloud ? t('Noch nicht zu sehen: Die Homepage holt die Tafel als Bild aus deiner Cloud. Dafür brauchst du eine verbundene Cloud.')
        : !kept ? t('Noch nicht zu sehen: Die Tafel liegt noch nicht als Bild in deiner Cloud. Öffne sie einmal unter „Tafeln“, dann wird sie dort abgelegt.')
        : b.refusal ?? '';
    if (reason) {
        line.classList.add('is-blocked');
        const words = document.createElement('span');
        words.textContent = reason;
        line.append(icon('warning'), words);
    } else if (b.published) {
        line.textContent = t('Veröffentlicht. Die Homepage zeigt es nach ihrem nächsten Abholen.');
    }
    return set;
}

/* The answer to a tick carries no verdict (plates.php GET alone asks the
   find book's rules); it stays what it was — a tick changes none of them. */
function withRefusals(next) {
    const before = new Map((state?.books ?? []).map(b => [b.id, b.refusal ?? null]));
    return { ...next, books: next.books.map(b => ({ ...b, refusal: before.get(b.id) ?? null })) };
}

async function send(bookId, on, cleared, said) {
    const id = plateId;
    if (!id) return;
    try {
        const answer = await request('plates.php', {
            method: 'POST',
            body: JSON.stringify({ action: 'publish', id, book: bookId, on, cleared }),
        });
        if (id === plateId) state = withRefusals(answer.publish);
        toast(said, 'success');
        announce();
    } catch (e) {
        toast(e.message || t('Das ließ sich nicht speichern.'), 'error');
    }
    if (id === plateId && state) draw();
}

async function sendNote() {
    const id = plateId;
    if (!id) return;
    try {
        const answer = await request('plates.php', {
            method: 'POST',
            body: JSON.stringify({ action: 'publish_note', id, note: note.value }),
        });
        if (id === plateId) state = withRefusals(answer.publish);
        toast(t('Zusatz gespeichert.'), 'success');
    } catch (e) {
        toast(e.message || t('Das ließ sich nicht speichern.'), 'error');
    }
    if (id === plateId && state) draw();
}

/* Whoever shows the find elsewhere on the page follows at once — the
   Fundbrowser's tile carries a mark for a published find (finds.js). The
   state is the sum over the books: null, 'waiting' or 'shown'. */
function announce() {
    document.dispatchEvent(new CustomEvent('publish:changed', { detail: { pointId, state: summary() } }));
}

function menuShow(open) {
    if (!menu) return;
    // Folded while the addition is being typed: leaving the field first is what saves it (its change event).
    if (!open && menu.contains(document.activeElement)) document.activeElement.blur();
    menu.hidden = !open;
    toggle.setAttribute('aria-expanded', String(open));
}

if (box) {
    toggle.addEventListener('click', () => menuShow(menu.hidden));
    /* A press elsewhere folds it; the menu's own fields keep it open.
       IN THE CAPTURE, BEFORE ANYBODY ELSE (28.12.2026: „dass sich dieses
       Fenster nicht automatisch schließt, wenn ich außerhalb des Fensters
       irgendwo hinklicke"): the grey ground around the plate and whatever is
       dragged on it keep the press to themselves (plates.js, stage), and it
       never came up here. A press inside the key's frame reaches no listener
       of this page at all — that the window lost its focus to it does. */
    document.addEventListener('pointerdown', (e) => {
        if (!menu.hidden && !box.contains(e.target)) menuShow(false);
    }, true);
    window.addEventListener('blur', () => setTimeout(() => {
        if (!menu.hidden && document.activeElement?.tagName === 'IFRAME') menuShow(false);
    }, 0));
    // Escape folds the menu and nothing else — the page's own Escape (back to the list) waits for the next press.
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && !menu.hidden) {
            e.stopPropagation();
            menuShow(false);
            toggle.focus();
        }
    }, true);
    note.addEventListener('change', sendNote);
    /* A plate made or changed in the tab „Tafeln" may be the find's first,
       or carry somebody else's picture now (plates.js, save). */
    document.addEventListener('plates:saved', (e) => {
        if (e.detail?.pointId === pointId) publishFind(pointId);
    });
}
