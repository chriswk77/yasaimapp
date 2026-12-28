/**
 * A TOOLTIP WITH ROOM FOR A SENTENCE — the button's name in bold, below it
 * what the button does (26.12.2026, at the microscope's „Kernbereich
 * markieren": „Das ist kein Hilfstext. Es verwirrt eigentlich nur, man weiß
 * nicht, was dabei passiert"). The browser's own `title` knows one weight,
 * its own small type and its own patience; name and explanation run into
 * one line there. No library: a box, two texts and a place to stand.
 *
 * ONE ATTRIBUTE IS ALL A BUTTON NEEDS:
 *
 *     <button aria-label="Name" data-tip="Was er tut.">
 *
 * The name is the aria-label the button has anyway, so it is written once.
 * SUCH A BUTTON CARRIES NO `title` — the browser would lay its own beside
 * this one. `data-tip-side="right"`, on the button or on anything round it,
 * places it beside instead of below: for upright rails, where below lies
 * the next tool. A button whose name says it all keeps its plain title; the
 * neighbours in one rail go together, or two makes of tooltip alternate
 * under one hand.
 *
 * WHAT TO WRITE: what happens and when one wants it, two or three short
 * sentences. The place for them is here and not beside the controls — a
 * tool panel carries labels, no paragraphs.
 *
 * BINDS ITSELF, like autoheight.js: it listens on the document, so buttons
 * drawn later need nothing. Loaded by page_footer() and by map.js.
 *
 * ONLY A MOUSE THAT MOVED AND THEN RESTS OPENS IT. A window closing under a
 * still pointer puts another button beneath it, and the browser reports
 * that as entering; nobody asked to read then (the media's panel in
 * microscope.js learned it first). A finger has no hovering at all, and a
 * press means the tool is known: the tip goes and stays away until the
 * pointer has left the button. The keyboard gets it on a visible focus.
 */

import { focusRinged } from './focusring.js';

const PATIENCE = 500;
/* Within this time after one tip the next opens at once: whoever goes along
   a rail reading is reading already. */
const READING = 400;
const GAP = 8;
const BESIDE = 16;          // the rail's own padding lies in between

let card = null;            // the box, made at the first need
let anchor = null;          // the button it stands at, or waits for
let timer = 0;
let shut = -Infinity;       // when the last one went
let pressed = null;         // pressed, and not left since
let last = '';

function place(at) {
    const a = at.getBoundingClientRect();
    const w = card.offsetWidth, h = card.offsetHeight;
    const width = document.documentElement.clientWidth, height = document.documentElement.clientHeight;
    const inside = (v, size, all) => Math.max(GAP, Math.min(v, all - size - GAP));
    let x, y;
    if (at.closest('[data-tip-side]')?.dataset.tipSide === 'right' && a.right + BESIDE + w + GAP <= width) {
        x = a.right + BESIDE;
        y = inside(a.top, h, height);
    } else {
        x = inside(a.left + a.width / 2 - w / 2, w, width);
        y = a.bottom + GAP + h + GAP <= height ? a.bottom + GAP : Math.max(GAP, a.top - GAP - h);
    }
    card.style.left = `${Math.round(x)}px`;
    card.style.top = `${Math.round(y)}px`;
}

function show() {
    const at = anchor;
    if (!at?.isConnected || at.getClientRects().length === 0) return;
    if (!card) {
        card = document.createElement('div');
        card.className = 'tooltip-card';
        // The words reach a screen reader at the button itself (focusin below).
        card.setAttribute('aria-hidden', 'true');
        card.append(document.createElement('strong'), document.createElement('p'));
    }
    const name = at.getAttribute('aria-label') ?? at.textContent.trim();
    card.firstChild.textContent = name;
    card.lastChild.textContent = at.dataset.tip;
    /* INTO THE WINDOW THE BUTTON STANDS IN: an open <dialog> and a full-screen
       element lie in the browser's top layer, and nothing outside them can
       be laid above, whatever its z-index. */
    (at.closest('dialog, :fullscreen') ?? document.body).append(card);
    place(at);
}

function hide() {
    clearTimeout(timer);
    timer = 0;
    anchor = null;
    if (card?.isConnected) {
        card.remove();
        shut = performance.now();
    }
}

function wait(at) {
    if (at === anchor) return;
    const reading = card?.isConnected || performance.now() - shut < READING;
    hide();
    anchor = at;
    timer = setTimeout(show, reading ? 0 : PATIENCE);
}

/* ON MOVE, NOT ON ENTER: entering is also what a still pointer reports when
   the page changes beneath it. Chrome even sends a move for that, at the
   same spot — hence the comparison. */
document.addEventListener('pointermove', (e) => {
    const spot = `${e.clientX},${e.clientY}`;
    const moved = spot !== last;
    last = spot;
    if (e.pointerType !== 'mouse' || !moved || e.buttons !== 0) return;
    const at = e.target instanceof Element ? e.target.closest('[data-tip]') : null;
    if (pressed && at !== pressed) pressed = null;
    if (at === null) {
        if (anchor && !focusRinged(anchor)) hide();
        return;
    }
    if (at !== pressed) wait(at);
}, { capture: true, passive: true });

document.addEventListener('pointerdown', (e) => {
    pressed = e.target instanceof Element ? e.target.closest('[data-tip]') : null;
    hide();
}, { capture: true, passive: true });

document.addEventListener('focusin', (e) => {
    const at = e.target instanceof Element ? e.target.closest('[data-tip]') : null;
    if (!at) return;
    at.setAttribute('aria-description', at.dataset.tip);
    if (focusRinged(at)) wait(at);
});
document.addEventListener('focusout', hide);

/* Whatever moves the ground from under it: a key, a wheel, a scroll, a
   window closing, the pointer leaving the page. */
for (const type of ['keydown', 'wheel', 'scroll', 'close']) {
    document.addEventListener(type, hide, { capture: true, passive: true });
}
document.documentElement.addEventListener('pointerleave', hide);
window.addEventListener('blur', hide);
window.addEventListener('resize', hide);
