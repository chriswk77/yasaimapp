/**
 * A crop frame over a zoomable picture — the microscope's naming window
 * (photogallery.js, askSubject).
 *
 * THE CROP COMES AFTER THE SHOT (24.12.2026: „wir machen ja sowieso das
 * komplette Bild … dort setze ich den Rahmen, den Ausschnitt erst … Das
 * brauchen wir eigentlich gar nicht im Live-Bild. Das ist viel zu
 * anstrengend oft, gerade wenn sich was bewegt"). For some hours that day
 * the frame was drawn on the live picture, and a circle did it before; a
 * spore rolled into the field while the frame was being placed. Under the
 * lens only the shutter counts, and the whole picture is taken anyway.
 *
 * A CLICK PUTS THE FRAME ON WHAT ONE CLICKS, centred, in the size used last
 * („Du kannst dir ja die Ausschnittgröße dann merken … dass man zum Beispiel
 * immer die gleichen Ausschnittgrößen macht") — the usual case is one click.
 * Inside it a drag moves it, at a corner it changes the size; beside it the
 * drag stays the zoom's and moves the picture, so the left button never
 * means two things at one spot. What will go is darkened.
 *
 * SQUARE IS A NOTCH („einen kurzen Einraster bei quadratisch … quadratische
 * Bilder sind eigentlich bei runden Objektiven besser"): close to it the
 * corner snaps, a „1:1" says so, and pulled on it lets go again. The very
 * first frame is square.
 *
 * THE SIZE IS KEPT AS A SHARE OF THE PICTURE'S WIDTH, both edges: a still
 * and a stack show the same field in different pixel counts, and the same
 * share is the same stretch of slide. Whose size it is — the objective's —
 * the caller knows.
 */

const SVG = 'http://www.w3.org/2000/svg';
const SLACK = 5;        // px a click may tremble before it is a drag
const NOTCH = 12;       // px on the screen between the edges that still snap to square
const SMALLEST = 0.03;  // of the picture's width
export const CROP_START = { w: 0.375, h: 0.375 };   // half the height of a 4:3 picture, square

/**
 * @param {HTMLElement} frame  the area the picture sits in (imagezoom.js's)
 * @param {HTMLImageElement} image  the picture, contained in the frame
 * @param {() => {s: number, tx: number, ty: number}} zoomState
 * @param {(on: boolean) => void} changed  a frame came or went
 * @returns {{start: Function, end: Function, draw: Function, show: Function, rect: Function}}
 */
export function cropFrame(frame, image, zoomState, changed) {
    const layer = document.createElementNS(SVG, 'svg');
    layer.setAttribute('class', 'crop-frame');
    layer.setAttribute('aria-hidden', 'true');
    frame.append(layer);

    let live = false;
    let size = CROP_START;
    let resized = null;     // tells the caller a new size
    let box = null;         // {x, y, w, h} in the picture's pixels, or null: whole
    let before = null;      // the box „whole picture" put away
    let square = false;     // the notch holds, while a corner is dragged

    const picture = () => (image.naturalWidth > 0 && !image.hidden ? { w: image.naturalWidth, h: image.naturalHeight } : null);
    /** Where the picture stands in the frame: its corner, and screen px per picture px. */
    function place() {
        const p = picture();
        if (!p || !(frame.clientWidth > 0)) return null;
        const { s, tx, ty } = zoomState();
        const k = Math.min(frame.clientWidth / p.w, frame.clientHeight / p.h) * s;
        return { p, k, x0: frame.clientWidth / 2 + tx - p.w * k / 2, y0: frame.clientHeight / 2 + ty - p.h * k / 2 };
    }
    function at(e, g) {
        const r = frame.getBoundingClientRect();
        return [(e.clientX - r.left - g.x0) / g.k, (e.clientY - r.top - g.y0) / g.k];
    }
    const between = (v, low, high) => Math.min(high, Math.max(low, v));

    function draw() {
        const g = live && box ? place() : null;
        if (!g) {
            layer.innerHTML = '';
            return;
        }
        const n = (v) => v.toFixed(1);
        const x = g.x0 + box.x * g.k, y = g.y0 + box.y * g.k, w = box.w * g.k, h = box.h * g.k;
        const rect = `x="${n(x)}" y="${n(y)}" width="${n(w)}" height="${n(h)}"`;
        const whole = `M${n(g.x0)} ${n(g.y0)}h${n(g.p.w * g.k)}v${n(g.p.h * g.k)}h${n(-g.p.w * g.k)}z`;
        layer.innerHTML = `<path d="${whole}M${n(x)} ${n(y)}h${n(w)}v${n(h)}h${n(-w)}z" fill="#000" fill-opacity=".5" fill-rule="evenodd"/>`
            // Black in a white seam, as the scale is: it reads on a bright slide and in a dark field.
            + `<rect ${rect} fill="none" stroke="#fff" stroke-width="4.5"/><rect ${rect} fill="none" stroke="#000" stroke-width="2"/>`
            + `<rect ${rect} class="crop-frame-grab" data-crop="move" fill="transparent"/>`
            + [['nw', x, y], ['ne', x + w, y], ['se', x + w, y + h], ['sw', x, y + h]].map(([c, cx, cy]) =>
                `<rect x="${n(cx - 6)}" y="${n(cy - 6)}" width="12" height="12" fill="#fff" stroke="#000" stroke-width="1.5"/>`
                // Wider than it is drawn, for the thumb.
                + `<rect class="crop-frame-grab" data-crop="${c}" x="${n(cx - 14)}" y="${n(cy - 14)}" width="28" height="28" fill="transparent"/>`).join('')
            + (square ? `<text x="${n(x + w / 2)}" y="${n(y + h / 2)}" class="crop-frame-word">1:1</text>` : '');
    }

    /** A frame of the kept size round a point of the picture, pushed in from the edge. */
    function put([cx, cy]) {
        const p = picture();
        if (!p) return;
        const shrink = Math.min(1, 1 / size.w, p.h / (size.h * p.w));
        const w = size.w * p.w * shrink, h = size.h * p.w * shrink;
        box = { x: between(cx - w / 2, 0, p.w - w), y: between(cy - h / 2, 0, p.h - h), w, h };
        draw();
        changed(true);
    }

    function resize(corner, from, [px, py], g) {
        const east = corner.includes('e'), south = corner.includes('s');
        // The opposite corner stands still; the room is what lies between it and the picture's edge.
        const ax = east ? from.x : from.x + from.w, ay = south ? from.y : from.y + from.h;
        const roomX = east ? g.p.w - ax : ax, roomY = south ? g.p.h - ay : ay;
        const least = Math.min(SMALLEST * g.p.w, roomX, roomY);
        let w = between(east ? px - ax : ax - px, least, roomX);
        let h = between(south ? py - ay : ay - py, least, roomY);
        square = Math.abs(w - h) * g.k <= NOTCH;
        if (square) w = h = Math.min(Math.max(w, h), roomX, roomY);
        box = { x: east ? ax : ax - w, y: south ? ay : ay - h, w, h };
    }

    let fingers = 0;
    let press = null;
    function onDown(e) {
        if (!live) return;
        fingers++;
        // A second finger is a pinch: no click comes of it, and a frame in hand is let go.
        if (fingers > 1) {
            press = null;
            square = false;
            draw();
            return;
        }
        if (e.button !== 0) return;
        const g = place();
        if (!g) return;
        const grab = e.target.closest?.('[data-crop]')?.dataset.crop ?? null;
        press = { id: e.pointerId, x: e.clientX, y: e.clientY, grab, from: box, start: at(e, g), dragged: false };
        // On the frame the press is ours; beside it the zoom pans, and only a click counts here.
        if (grab) {
            e.stopPropagation();
            e.preventDefault();
        }
    }
    function onMove(e) {
        if (!press || e.pointerId !== press.id) return;
        if (!press.dragged && Math.hypot(e.clientX - press.x, e.clientY - press.y) <= SLACK) return;
        press.dragged = true;
        const g = press.grab ? place() : null;
        if (!g) return;
        const now = at(e, g);
        const dx = now[0] - press.start[0], dy = now[1] - press.start[1];
        if (press.grab === 'move') {
            box = { ...press.from, x: between(press.from.x + dx, 0, g.p.w - press.from.w), y: between(press.from.y + dy, 0, g.p.h - press.from.h) };
        } else {
            // By the way the pointer went, not to where it is: the corner does not jump under it.
            const cx = press.from.x + (press.grab.includes('e') ? press.from.w : 0), cy = press.from.y + (press.grab.includes('s') ? press.from.h : 0);
            resize(press.grab, press.from, [cx + dx, cy + dy], g);
        }
        draw();
    }
    function onUp(e) {
        if (!live) return;
        fingers = Math.max(0, fingers - 1);
        if (!press || e.pointerId !== press.id) return;
        const { grab, dragged, start } = press;
        press = null;
        square = false;
        const p = picture();
        if (e.type === 'pointercancel' || !p) {
            draw();
            return;
        }
        if (dragged) {
            if (grab && grab !== 'move') {
                size = { w: box.w / p.w, h: box.h / p.w };
                resized?.(size);
            }
            draw();
            return;
        }
        // A click: on a corner nothing, in the picture the frame goes there.
        if ((grab === null || grab === 'move') && start[0] >= 0 && start[1] >= 0 && start[0] <= p.w && start[1] <= p.h) put(start);
        else draw();
    }
    // In the capture phase: the zoom on the same frame must not take a press on the box for a pan …
    frame.addEventListener('pointerdown', onDown, true);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
    // … nor two clicks for its double tap. The wheel zooms, Y fits the picture again.
    frame.addEventListener('click', (e) => { if (live) e.stopPropagation(); }, true);
    new ResizeObserver(draw).observe(frame);

    return {
        /** A new picture, whole; `kept` the size a click gives it, `onSize` hears a new one. */
        start(kept, onSize) {
            live = true;
            size = kept && kept.w > 0 && kept.h > 0 && kept.w <= 1 ? kept : CROP_START;
            resized = onSize;
            box = before = press = null;
            square = false;
            fingers = 0;
            draw();
            changed(false);
        },
        end() {
            live = false;
            box = before = press = null;
            draw();
        },
        draw,
        /** The buttons' way: the frame back as it was, or one in the middle of what is in sight; or the whole picture. */
        show(on) {
            if (!live || on === (box !== null)) return;
            if (!on) {
                before = box;
                box = null;
                draw();
                changed(false);
                return;
            }
            const g = place();
            if (!g) return;
            if (before) {
                box = before;
                draw();
                changed(true);
            } else {
                put([(frame.clientWidth / 2 - g.x0) / g.k, (frame.clientHeight / 2 - g.y0) / g.k]);
            }
        },
        /** The frame in shares of the picture's width and height, or null for the whole picture. */
        rect() {
            const p = picture();
            return live && box && p ? { x: box.x / p.w, y: box.y / p.h, w: box.w / p.w, h: box.h / p.h } : null;
        },
    };
}
