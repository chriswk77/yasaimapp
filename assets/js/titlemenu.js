/**
 * THE MENU OF THE PICTURE NAMES, drawn in one place for both that show it:
 * the photo window's „Motivname" (photowindow.js) and the window for several
 * photos (picturepick.js, 01.01.2027). Which word stands in which group says
 * titlegroups.js; the menu itself is pickmenu.js.
 */

import { t } from './i18n.js';
import { request } from './api.js';
import { confirm, prompt, choose } from './dialogs.js';
import { icon } from './icons.js';
import { pickRow } from './pickmenu.js';
import { titleGroups } from './titlegroups.js';
import { vocab, vocabStored } from './vocabulary.js';

/* ONE'S OWN NAMES CAN GO AGAIN (15.11.2026: „Kann ja
   sein, dass man sich da verschrieben hat … dann wäre der sonst
   immer bei einem in der Liste"). Own is every name of the account's
   lists that the stock (photos.php, PHOTO_TITLES_MACRO/MICRO —
   handed out as *_known) does not hold; the stock names stay, as
   there is no other place left to edit the lists (the tab
   „Motivnamen" went on 14.11.2026). The BUCKET, not a cross: the
   name ceases to exist in the list (CLAUDE.md, three farewells).
   Pictures that carry it keep it. */
const titleOwn = (w, style) => {
    const stock = [...(style.photo_titles_macro_known ?? []), ...(style.photo_titles_micro_known ?? [])];
    return stock.length > 0 && !stock.includes(w);
};
const titleBin = (row, word, style, status) => {
    const wrap = document.createElement('span');
    wrap.className = 'photo-pick-own';
    row.replaceWith(wrap);
    const bin = document.createElement('button');
    bin.type = 'button';
    bin.className = 'photo-pick-bin';
    bin.append(icon('delete'));
    bin.title = t('„%s" aus deinen Motivnamen löschen', vocab(word));
    bin.setAttribute('aria-label', bin.title);
    bin.addEventListener('click', async (e) => {
        // Not the row's click: the menu would take the name for the picture.
        e.preventDefault();
        e.stopPropagation();
        if (!await confirm({
            title: t('Motivnamen löschen'),
            text: t('„%s" steht dann nicht mehr in deinen Motivnamen. Fotos, die so heißen, behalten ihren Namen.', vocab(word)),
            button: t('Löschen'),
            danger: true,
        })) return;
        try {
            const answer = await request('measure_style.php', { method: 'POST', body: JSON.stringify({ photo_title: { name: word, remove: true } }) });
            for (const key of ['photo_titles', 'photo_titles_macro', 'photo_titles_micro']) {
                if (answer.measure_style?.[key]) style[key] = answer.measure_style[key];
            }
            status(t('„%s" ist aus deinen Motivnamen gelöscht.', vocab(word)));
        } catch (error) {
            status(error?.message || t('Der Name ließ sich nicht löschen.'), true);
        }
    });
    wrap.append(row, bin);
};

/**
 * The names into a menu: a row's value is 'word:' + the stored word, the last
 * row's 'own' (titleOwnAsk).
 *
 * @param {object} style   the account's measure style — a name deleted in the menu leaves it
 * @param {function} status  the page's message about a deed
 */
export function titleMenuDraw(menu, style, status) {
    /* IN BLOCKS, AS THE MEASURING MENU HAS THEM (25.12.2026;
       titlegroups.js says which word stands where). From
       15.11.2026 on it had two columns, Makro and Mikro, each
       by the alphabet — good while Mikro was short, and with
       forty names an ascus stood between cap and stem. Four
       grounds side by side: Makro · the general micro names
       and one's own · the cup fungi and the hyphae · the
       Basidiomyceten, their parts under one head in two
       columns. */
    const blocks = titleGroups(style);
    const make = (cls, into) => {
        const el = document.createElement('span');
        el.className = cls;
        into.append(el);
        return el;
    };
    const fill = (rows, { words }) => {
        for (const w of words) {
            const row = pickRow(rows, 'word:' + w, vocab(w));
            if (titleOwn(w, style)) titleBin(row, w, style, status);
        }
    };
    const columns = make('photo-pick-columns is-titles', menu);
    const parts = blocks.filter((b) => b.within);
    for (const keys of [['all', 'macro'], ['micro', 'general', 'rest'], ['asco', 'hyphae']]) {
        const here = blocks.filter((b) => !b.within && keys.includes(b.key));
        if (!here.length) continue;
        const stack = make('photo-pick-stack', columns);
        for (const block of here) {
            const column = make('photo-pick-column', stack);
            if (block.key !== 'all') pickRow(column, null, block.head);
            // The words in a box of their own, which pickFold may break into columns below the head.
            fill(make('photo-pick-rows', column), block);
        }
    }
    if (parts.length) {
        const column = make('photo-pick-column', columns);
        pickRow(column, null, parts[0].within);
        const box = make('photo-pick-parts', column);
        for (const block of parts) {
            const part = make('photo-pick-part', box);
            pickRow(part, null, block.head);
            fill(part, block);
        }
    }
    if (!columns.childElementCount) columns.remove();
    pickRow(menu, null, '');
    pickRow(menu, 'own', t('Eigener Name …'));
}

/**
 * „Eigener Name …" pressed: the word asked for, and the list it belongs to.
 * @param {string} value  the name as it stands
 * @returns {Promise<?string>} the word as it is stored, null where nothing was named
 */
export async function titleOwnAsk(value, style, status) {
    const typed = (await prompt({
        title: t('Motivname'),
        text: t('Was zeigt das Foto? Zum Beispiel „Hauptmotiv", „Sporen" oder „Schnittbild".'),
        value: vocab(value),
        button: t('Übernehmen'),
    }))?.trim().slice(0, 120);
    // „Spores" typed is the stored „Sporen" (vocabulary.js) — one name, whichever word one knows.
    const word = typed === undefined ? undefined : vocabStored(typed);
    if (word === undefined || word === '') return null;
    /* A NAME OF ONE'S OWN NAMES ITS COLUMN
       (15.11.2026: „wer einen eigenen Namen angibt, muss
       entscheiden, ob Makro oder Mikro"). It joins that list
       of the account (Einstellungen → Messen) and stands in
       the menu from then on. Without the answer the name is
       not taken — the decision is the point. A name one of
       the lists already holds asks nothing. */
    const listed = [...(style.photo_titles_macro ?? []), ...(style.photo_titles_micro ?? [])]
        .some((w) => w.toLowerCase() === word.toLowerCase());
    if (!listed && (style.photo_titles_macro || style.photo_titles_micro)) {
        const kind = await choose({
            title: t('Makro oder Mikro?'),
            text: t('„%s" kommt in deine Motivnamen. In welche Spalte gehört er?', vocab(word)),
            options: [
                { value: 'macro', label: t('Makro'), hint: t('Ein Foto vom Pilz oder von seinen Teilen, ohne Mikroskop.') },
                { value: 'micro', label: t('Mikro'), hint: t('Ein Foto durch das Mikroskop.') },
            ],
        });
        if (!kind) return null;
        try {
            const answer = await request('measure_style.php', { method: 'POST', body: JSON.stringify({ photo_title: { name: word, kind } }) });
            for (const key of ['photo_titles', 'photo_titles_macro', 'photo_titles_micro']) {
                if (answer.measure_style?.[key]) style[key] = answer.measure_style[key];
            }
        } catch (error) {
            // The picture keeps its name all the same; only the list did not learn it.
            status(error?.message || t('Der Name ließ sich nicht in deine Motivnamen aufnehmen.'), true);
        }
    }
    return word;
}
