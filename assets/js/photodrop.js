/**
 * PHOTOS DROPPED ANYWHERE ON THE PAGE, while a find's photo tab is open
 * (31.12.2026: „die komplette Seite dann als Dropdown-Bereich nehmen …
 * Nein, machen wir nur im Foto-Tab, weil wir haben ja noch den
 * Dateien-Tab").
 *
 * ONLY WHERE THE PHOTOS ARE IN SIGHT. In every other tab a dropped file
 * could be meant for two places — a photo or one of the find's „Dateien" —,
 * and a guess would send somebody's notes among the pictures. What happens
 * to the files is not decided here: they take the very road of the button
 * „Hochladen" (photogallery.js, takePhotos).
 *
 * THE COVER IS NOT THE TARGET. It lies over the page and lets everything
 * through (pointer-events: none), and the document listens: a cover that
 * took the drag itself would come between the pointer and the page the
 * moment it appears, and the browser would report leaving and entering in
 * turn — it would flicker.
 */

import { t } from './i18n.js';
import { iconHtml } from './icons.js';
import { carriesFiles, droppedFiles } from './droppedfiles.js';

/**
 * @param {object} host
 *   here()    is the photo tab in sight, and may one add photos there?
 *   reason()  why it does not go right now, as a sentence — '' where it goes
 *   title()   the find's name, for the cover — on the map the find is only a
 *             window at the side, and one wants to see where they will land
 *   take(files)  the dropped files, folders read through
 *   failed()  the browser could not read what was dropped
 */
export function mountPhotoDrop(host) {
    const cover = document.createElement('div');
    cover.className = 'photo-drop';
    cover.hidden = true;
    const box = document.createElement('div');
    box.className = 'photo-drop-box';
    const main = document.createElement('strong');
    const sub = document.createElement('span');
    box.append(main, sub);
    cover.append(box);
    document.body.append(cover);

    /* A DRAG THAT BEGAN ON THIS PAGE IS NONE OF OURS: a browser may offer a
       picture dragged off the page as a file, and the find's own photo would
       go up a second time. */
    let own = false;
    document.addEventListener('dragstart', () => { own = true; }, true);
    document.addEventListener('dragend', () => { own = false; }, true);

    // While a window asks something (whose photos, which subject), the page behind it takes nothing.
    const open = (e) => carriesFiles(e) && !own && !document.querySelector('dialog:modal') && host.here();

    let timer = 0;
    function hide() {
        clearTimeout(timer);
        cover.hidden = true;
    }
    function show(reason) {
        const title = host.title();
        cover.classList.toggle('is-refused', reason !== '');
        main.innerHTML = reason === '' ? iconHtml('cloud') : '';
        main.append(reason === '' ? t('Fotos hier loslassen') : t('Das geht gerade nicht'));
        sub.textContent = reason !== '' ? reason : title ? t('Sie kommen zu „%s".', title) : '';
        sub.hidden = sub.textContent === '';
        cover.hidden = false;
    }

    document.addEventListener('dragover', (e) => {
        if (!open(e)) {
            hide();
            /* A FILE LET GO BESIDE EVERY TARGET opens in the browser, and the
               page with what was not saved yet is gone. The administration's
               pages have droparea.js for that; the map had nothing. */
            if (carriesFiles(e) && !e.defaultPrevented) {
                e.preventDefault();
                e.dataTransfer.dropEffect = 'none';
            }
            return;
        }
        e.preventDefault();
        const reason = host.reason();
        e.dataTransfer.dropEffect = reason === '' ? 'copy' : 'none';
        if (cover.hidden) show(reason);
        /* GONE WITHOUT A WORD: Escape ends a drag, and not every browser
           says so to the page. As long as it goes on, this event keeps
           coming — also with the hand held still. */
        clearTimeout(timer);
        timer = setTimeout(hide, 1500);
    });
    document.addEventListener('dragleave', (e) => {
        // Out of the window — or, in Safari, merely from one element to the next: the next dragover puts it off.
        if (e.relatedTarget || cover.hidden) return;
        clearTimeout(timer);
        timer = setTimeout(hide, 150);
    });
    document.addEventListener('drop', async (e) => {
        const mine = open(e);
        own = false;
        hide();
        if (carriesFiles(e)) e.preventDefault();
        if (!mine || host.reason() !== '') return;
        let files;
        try {
            files = (await droppedFiles(e.dataTransfer)).map((entry) => entry.file);
        } catch (err) {
            console.warn('Dropped files not readable:', err);
            host.failed();
            return;
        }
        if (files.length > 0) host.take(files);
    });
}
