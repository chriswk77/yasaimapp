/**
 * WHO WORKS WITH THE MOUSE SEES NO FOCUS RING (28.12.2026, at the keys'
 * overview: „der Style bei manchen Buttons und Bereichen so, dass ich eine
 * weiße Linie bekomme, eine blaue Linie und unseren normalen Rahmen darum").
 *
 * The ring is for the Tab key: it says where one stands. :focus-visible is
 * the browsers' guess at that, and the guess fails here in two places —
 * measured in Chrome the same day:
 *
 *   ANY KEY AFTER A CLICK turns it true for the button clicked last. This
 *   application is full of single-key shortcuts, so a tool taken with the
 *   mouse got its ring at the next „2" — and kept it while another tool was
 *   already in hand, its words standing open beside the rail.
 *
 *   A WINDOW CLOSED BY A KEY gives the focus back to the button it came
 *   from, and since a key did it, the button counts as reached by the
 *   keyboard. Every window left with Escape did that.
 *
 * So the question is asked once, at the moment the focus ARRIVES, and the
 * answer holds until it moves on: the class `is-pointer-focus` on <html>
 * while the pointer put it there. An element that gets the focus back from a
 * window or a menu that went away keeps the answer it had before.
 *
 * NOTHING IS BLURRED AND NOTHING REFOCUSED — tried first, and it sends
 * focusin and focusout through a page where menus and panels close on them.
 * The class only decides what is drawn: app.css (THE FOCUS RING) and
 * whatever else hangs on the ring; focusRinged() asks the same from code.
 *
 * SELF-INSTALLING, like autoheight.js: page_footer() and map.js load it.
 */

const root = document.documentElement;
/** How each element got the focus the last time: true — by the keyboard. */
const ringed = new WeakMap();
let last = null;

/** Whether this element has the focus AND wears its ring. */
export function focusRinged(el) {
    return !!el && el === document.activeElement && ringed.get(el) !== false && el.matches(':focus-visible');
}

/** The place the focus came from is gone: a closed window, a menu taken away. */
function gone(el) {
    if (!el) return false;
    if (!el.isConnected) return true;
    const win = el.closest('dialog');
    return win !== null && !win.open;
}

window.addEventListener('focusin', (e) => {
    const el = e.target;
    if (!(el instanceof Element)) return;
    const back = gone(last) && ringed.has(el);
    const ring = back ? ringed.get(el) : el.matches(':focus-visible');
    ringed.set(el, ring);
    root.classList.toggle('is-pointer-focus', !ring);
    last = el;
}, true);

// Whoever walks with Tab is walking, wherever he came from.
window.addEventListener('keydown', (e) => { if (e.key === 'Tab') last = null; }, true);
