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
 * FOUR CLICKS SET THE FRAME, the rectangle measure's (01.01.2027: „mit dem
 * Rechteck größer, kleiner ziehen ist sehr umständlich, gerade wenn ich noch
 * drehe … einfache Klicken und 4 Punkte wie beim Rechteck messen. Durch diese
 * 4 Punkte setze ich gleich schon den Winkel"): the two ends, then the two
 * sides. A long ascus lies askew and wanted a frame, a turn and two pulls
 * before. THE FIRST CLICK IS THE LATER PICTURE'S BOTTOM, as it is on a
 * measure's tile (that evening: „von der Basis zuerst geklickt zur Spitze";
 * photowindow.js, endsSwapped). Until the fourth there is no
 * frame, and Escape takes the points back with what stood before them.
 *
 * A RIGHT CLICK PUTS THE LAST ONE on what one clicks, centred, in its size
 * AND ITS ANGLE (that day: „setzen ihn gleich in dem letzten Winkel ein, den
 * wir hatten, und drehen ihn dann in die richtige Lage") — what the plain
 * click did before, for cuts that are to come out alike („dass man zum
 * Beispiel immer die gleichen Ausschnittgrößen macht"). A right drag moves
 * the picture as it did. NEAR THE EDGE IT GETS SMALLER AND KEEPS IN MIND HOW
 * LARGE IT WAS MEANT: turned or moved to where there is room, it grows back
 * (`full`) — a long frame turned upright fits into no picture.
 *
 * Inside the frame a drag moves it, at a corner or a line it changes the size
 * — a line goes out alone, the opposite one stays; beside it, on a magnified
 * picture, the drag stays the zoom's and moves the picture. What will go is
 * darkened.
 *
 * SQUARE IS A NOTCH („einen kurzen Einraster bei quadratisch … quadratische
 * Bilder sind eigentlich bei runden Objektiven besser"): close to it the
 * grip snaps, a „1:1" says so, and pulled on it lets go again. The very
 * first frame is square.
 *
 * OR IT IS DRAWN, in a size of its own („ich will auch, dass ich einen Rahmen
 * direkt aufziehen kann in neuer Größe"): a drag that begins on no grip, and
 * the size drawn is the next right click's. ONLY WHERE THAT DRAG HAS NOTHING ELSE
 * TO DO: the whole picture in sight does not move anyway, and magnified the
 * mouse draws as long as no frame stands; once one does, the drag beside it
 * moves the picture. The middle button moves it always, and a finger on a
 * magnified picture does too — it has no other way.
 *
 * IT TURNS, and what is saved stands upright („Den Rahmen drehen, dass ich
 * gleich richtig ausrichten kann. Für zum Beispiel eine Zystide"): the frame
 * is laid along the cystidium, its top is the picture's top afterwards. The
 * FRAME turns and not the picture under it — the slide stays where the eye
 * has it, and the zoom needs to know nothing of an angle. By a knob on a
 * stem, because the drag beside the frame already moves the picture (in
 * „Bearbeiten" that drag turns; there nothing else wants it). No corner
 * leaves the picture: turned near the edge the frame moves in, and shrinks
 * where it would not fit. Straight is a notch too.
 *
 * THE JOINER'S TRIANGLE SAYS WHICH WAY IS UP (29.12.2026: „was aber nicht
 * klar ist, was oben ist und was unten ist, wenn ich weiter drehe … dass das
 * Dreieck nicht auf der Spitze steht, sondern immer auf der langen Seite").
 * The knob cannot: it changes to the frame's other end where there is no room
 * for it. The mark lies in the frame's upper left corner, turns with it, and
 * its point shows to what will be the picture's top. Lines and no filled
 * sign — the slide stays to be seen through it, and nobody takes it for one
 * more grip. There while the frame is straight too, or it would first have to
 * be learnt in the moment it is needed.
 *
 * SHIFT AND THE WHEEL SCALE IT ROUND ITS MIDDLE (25.12.2026: „Shift und
 * Mausrad skaliert die Rahmengröße ums Zentrum des Rahmens", however the
 * frame came about) — the gesture that sizes the brush in „Bearbeiten". The
 * middle does not move and the shape does not change: at the picture's edge
 * the frame stops growing instead of being pushed in. The wheel alone stays
 * the zoom's. The size reached is the next right click's.
 *
 * UNDER IT STANDS THE NAME IT WILL BE SAVED BY (25.12.2026: „weil ich oft mit
 * Space einfach bestätige. Und dann hat man das beim Ausschnitt ziehen schon
 * vor Augen, wo die Speicherung hingeht"). In the column on the right the
 * chosen name is lit too, but the eye is on the spore. So it is the caption of
 * whatever will be saved: under the frame and along with it, under the whole
 * picture while none is set; where there is no room below, at the lower edge of
 * what is in sight. It catches no pointer.
 *
 * THE SIZE IS KEPT AS A SHARE OF THE PICTURE'S WIDTH, both edges: a still
 * and a stack show the same field in different pixel counts, and the same
 * share is the same stretch of slide. Whose size it is — the objective's —
 * the caller knows.
 */

import { t } from './i18n.js';
import { wheelStep, wheelFromPad, windowCovered } from './shortcuts.js';

const SVG = 'http://www.w3.org/2000/svg';
const SLACK = 5;        // px a click may tremble before it is a drag, and a second one be the same point
const DRAWN = 16;       // px a drawn frame must at least have
const NOTCH = 12;       // px on the screen between the edges that still snap to square
const LEVEL = 2;        // degrees round upright that snap
const STEM = 30;        // px from the frame's line to the knob that turns it
const SMALLEST = 0.03;  // of the picture's width
const MARK = 40;        // px the triangle is wide, half as high
const MARK_IN = 15;     // px from the frame's lines to it, clear of the corner's grip
const MARK_FULL = 90;   // px of the frame's shorter edge from which on it has its full size
/* HOW MUCH A TURN GIVES (25.12.2026: „viel zu langsam. Ich drehe mir einen ab
   am Mausrad"). It was 1.5 % a step, on the reckoning that a notch is six
   steps — but a Mac hands over a slowly turned notch as a few pixels or one
   line, and that is ONE step. So a notch gives 8 % here, and a quick turn or
   the large notches of Windows, up to ten steps an event, grow by the root of
   it: at most a good quarter at once. The trackpad sends its steps in a
   stream and gets a smaller one. */
const WHEEL_MOUSE = 1.08;
const WHEEL_PAD = 1.03;
export const CROP_START = { w: 0.375, h: 0.375 };   // half the height of a 4:3 picture, square

/**
 * @param {HTMLElement} frame  the area the picture sits in (imagezoom.js's)
 * @param {HTMLImageElement} image  the picture, contained in the frame
 * @param {() => {s: number, tx: number, ty: number}} zoomState
 * @param {(on: boolean) => void} changed  a frame came or went
 * @returns {{start: Function, end: Function, draw: Function, show: Function, setting: Function, rect: Function}}
 */
export function cropFrame(frame, image, zoomState, changed) {
    const layer = document.createElementNS(SVG, 'svg');
    layer.setAttribute('class', 'crop-frame');
    layer.setAttribute('aria-hidden', 'true');
    const caption = document.createElement('div');
    caption.className = 'crop-frame-caption';
    caption.hidden = true;
    frame.append(layer, caption);

    // The triangle on its long side, from the frame's upper left corner.
    const mark = `M${MARK_IN} ${MARK_IN + MARK / 2}h${MARK}l${-MARK / 2} ${-MARK / 2}z`;

    let live = false;
    let size = CROP_START;
    let resized = null;     // tells the caller a new size
    /* {cx, cy, w, h, a} in the picture's pixels, a in degrees clockwise, or
       null: whole. `full` {w, h} where it was meant larger than it fits. */
    let box = null;
    let before = null;      // the box „whole picture" put away
    let points = [];        // the clicks of a frame being set, in the picture's pixels
    let hover = null;       // the pointer while they are being set
    let replaced = null;    // the box that stood before the first of them
    let last = null;        // the last click: a double click sets one point
    let word = '';          // what stands in the frame while it is dragged: „1:1", the angle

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
    /** The frame's own two directions in the picture: along its width, down its height. */
    function axes(a) {
        const r = a * Math.PI / 180, c = Math.cos(r), s = Math.sin(r);
        return [[c, s], [-s, c]];
    }
    /** A place given from the frame's middle in its own directions, in the picture. */
    function spot(b, x, y) {
        const [u, v] = axes(b.a);
        return [b.cx + u[0] * x + v[0] * y, b.cy + u[1] * x + v[1] * y];
    }
    /** The frame wholly in the picture: made smaller where it must be, then pushed in. */
    function fit(b, p) {
        const [u, v] = axes(b.a);
        let ex = Math.abs(u[0]) * b.w + Math.abs(v[0]) * b.h, ey = Math.abs(u[1]) * b.w + Math.abs(v[1]) * b.h;
        const k = Math.min(1, p.w / ex, p.h / ey);
        ex *= k;
        ey *= k;
        return { ...b, w: b.w * k, h: b.h * k, cx: between(b.cx, ex / 2, p.w - ex / 2), cy: between(b.cy, ey / 2, p.h - ey / 2) };
    }

    /** The frame as large as it was meant, whatever the edge took from it. */
    const wanted = (b) => ({ ...b, full: b.full ?? { w: b.w, h: b.h }, ...b.full });
    /** Its size and angle are the next right click's. */
    function keep(p) {
        const b = wanted(box);
        size = { w: b.w / p.w, h: b.h / p.w, a: box.a };
        resized?.(size);
    }
    /* THE FRAME OF FOUR POINTS: the axis from the first, below, up to the
       second, the sides through the other two. IT STAYS WHERE IT WAS CLICKED and is not
       pushed in from the edge as `fit` does it, or it would slide off its
       ascus: what lies outside the picture is taken off the end or the side
       that reaches out, whichever costs the smaller share of it. */
    function framed([b, a, c, d], p) {
        const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
        const angle = Math.atan2(a[0] - b[0], b[1] - a[1]) * 180 / Math.PI;
        const [u, v] = axes(angle);
        const beside = ([x, y]) => (x - a[0]) * u[0] + (y - a[1]) * u[1];
        const us = [beside(c), beside(d)].sort((m, n) => m - n), vs = [0, len];
        for (const [i, sign, end] of [[0, 1, p.w], [0, -1, 0], [1, 1, p.h], [1, -1, 0]]) {
            const du = sign * u[i], dv = sign * v[i];
            const U = du > 0 ? 1 : 0, V = dv > 0 ? 1 : 0;
            const over = sign * a[i] + du * us[U] + dv * vs[V] - end * sign;
            if (over <= 0) continue;
            const share = (d1, span) => (Math.abs(d1) < 1e-9 || span <= 0 ? Infinity : over / Math.abs(d1) / span);
            if (share(du, us[1] - us[0]) < share(dv, vs[1] - vs[0])) us[U] -= over / du;
            else vs[V] -= over / dv;
        }
        const least = SMALLEST * p.w;
        const [cx, cy] = spot({ cx: a[0], cy: a[1], a: angle }, (us[0] + us[1]) / 2, (vs[0] + vs[1]) / 2);
        return fit({ cx, cy, w: Math.max(least, us[1] - us[0]), h: Math.max(least, vs[1] - vs[0]), a: angle }, p);
    }

    // The grips: which way each pulls from the middle, and the way it points in degrees.
    const GRIPS = { n: [0, -1, 270], e: [1, 0, 0], s: [0, 1, 90], w: [-1, 0, 180], nw: [-1, -1, 225], ne: [1, -1, 315], se: [1, 1, 45], sw: [-1, 1, 135] };
    function cursorOf(grab) {
        if (grab === 'draw') return 'var(--aim-cursor)';   // the pink cross (app.css)
        if (grab === 'move') return 'move';
        if (grab === 'turn') return press ? 'grabbing' : 'grab';
        const way = Math.round((GRIPS[grab][2] + box.a + 360) % 180 / 45) % 4;
        return ['ew-resize', 'nwse-resize', 'ns-resize', 'nesw-resize'][way];
    }

    /** Where the knob stands on the frame's upright middle line: above it,
     *  below where above is out of sight, else inside. */
    function knobAt(g) {
        const h = box.h * g.k / 2;
        const seen = (y) => {
            const [px, py] = spot(box, 0, y / g.k);
            const x = g.x0 + px * g.k, yy = g.y0 + py * g.k;
            return x > 12 && yy > 12 && x < frame.clientWidth - 12 && yy < frame.clientHeight - 12;
        };
        return [-h - STEM, h + STEM].find(seen) ?? -Math.max(0, h - STEM);
    }

    /** The name under what will be saved. */
    function placeCaption(g, knob = 0) {
        caption.hidden = !g || caption.textContent === '';
        if (caption.hidden) return;
        let x = g.x0 + g.p.w * g.k / 2, y = g.y0 + g.p.h * g.k;
        if (box) {
            const lows = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([sx, sy]) => spot(box, sx * box.w / 2, sy * box.h / 2)[1] * g.k);
            // The knob hangs on a stem and may be the lowest: turned over, or no room above.
            lows.push(spot(box, 0, knob / g.k)[1] * g.k);
            x = g.x0 + box.cx * g.k;
            y = g.y0 + Math.max(...lows);
        }
        const half = caption.offsetWidth / 2 + 6;
        caption.style.left = `${between(x, half, Math.max(half, frame.clientWidth - half)).toFixed(1)}px`;
        caption.style.top = `${between(y + 14, 6, Math.max(6, frame.clientHeight - caption.offsetHeight - 6)).toFixed(1)}px`;
    }

    const n = (v) => v.toFixed(1);
    // Black in a white seam, as the scale is: it reads on a bright slide and in a dark field.
    const seamed = (d, more = '') => `<path d="${d}" fill="none" stroke="#fff" stroke-width="4.5" ${more}/><path d="${d}" fill="none" stroke="#000" stroke-width="2" ${more}/>`;
    /** What goes darkened, and a frame with the joiner's triangle; `under`
     *  and `over` are drawn with it, in its own directions. */
    function framing(b, g, under = '', over = '') {
        const w = b.w * g.k, h = b.h * g.k;
        const corner = (x, y) => spot(b, x * b.w / 2, y * b.h / 2).map((v, i) => n((i ? g.y0 : g.x0) + v * g.k)).join(' ');
        const whole = `M${n(g.x0)} ${n(g.y0)}h${n(g.p.w * g.k)}v${n(g.p.h * g.k)}h${n(-g.p.w * g.k)}z`;
        return `<path d="${whole}M${corner(-1, -1)}L${corner(1, -1)}L${corner(1, 1)}L${corner(-1, 1)}z" fill="#000" fill-opacity=".5" fill-rule="evenodd"/>`
            + `<g transform="translate(${n(g.x0 + b.cx * g.k)} ${n(g.y0 + b.cy * g.k)}) rotate(${b.a.toFixed(2)})">` + under
            + seamed(`M${n(-w / 2)} ${n(-h / 2)}h${n(w)}v${n(h)}h${n(-w)}z`)
            + `<g transform="translate(${n(-w / 2)} ${n(-h / 2)}) scale(${Math.min(1, w / MARK_FULL, h / MARK_FULL).toFixed(3)})" stroke-linejoin="round">`
            + seamed(mark, 'vector-effect="non-scaling-stroke"') + '</g>' + over + '</g>';
    }
    /** The frame being set: the axis, then a side riding along, then the whole of it as it will stand. */
    function pointsDrawn(g) {
        const set = (hover ? [...points, hover] : points).slice(0, 4);
        const on = ([x, y]) => `${n(g.x0 + x * g.k)} ${n(g.y0 + y * g.k)}`;
        let out = set.length === 4 ? framing(framed(set, g.p), g) : '';
        if (set.length > 1) {
            const [a, b, c] = set;
            out += seamed(`M${on(a)}L${on(b)}`);
            if (set.length === 3) {
                // The side runs beside the axis, as far off as the pointer.
                const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
                const q = [(a[1] - b[1]) / len, (b[0] - a[0]) / len];
                const off = (c[0] - a[0]) * q[0] + (c[1] - a[1]) * q[1];
                const aside = (at) => on([at[0] + q[0] * off, at[1] + q[1] * off]);
                out += seamed(`M${on(a)}L${aside(a)}L${aside(b)}L${on(b)}`);
            }
        }
        return out + points.map(([x, y]) => `<circle cx="${n(g.x0 + x * g.k)}" cy="${n(g.y0 + y * g.k)}" r="4" fill="#000" stroke="#fff" stroke-width="1.5"/>`).join('');
    }

    function draw() {
        const g = live && box ? place() : null;
        frame.style.cursor = g && press?.grab ? cursorOf(press.grab) : '';
        if (!g) {
            const whole = live ? place() : null;
            layer.innerHTML = whole && points.length > 0 ? pointsDrawn(whole) : '';
            placeCaption(whole);
            return;
        }
        const w = box.w * g.k, h = box.h * g.k;
        // The knob keeps its side while a grip is held; a jump would read as a slip.
        const knob = press?.grab && press.knob ? Math.sign(press.knob) * (h / 2 + STEM) : knobAt(g);
        const stem = Math.sign(knob || -1) * h / 2;
        // Nothing to catch while a grip is held: the cursor is the frame's then.
        const grip = (name, x, y, gw, gh, more = '') => (press?.grab ? '' : `<rect class="crop-frame-grab" data-crop="${name}" style="cursor:${cursorOf(name)}"
            x="${n(x - gw / 2)}" y="${n(y - gh / 2)}" width="${n(gw)}" height="${n(gh)}" fill="transparent">${more}</rect>`);
        layer.innerHTML = framing(box, g, seamed(`M0 ${n(stem)}V${n(knob)}`),
            grip('move', 0, 0, w, h)
            // Wider than they are drawn, for the thumb; the corners over the lines.
            + ['n', 'e', 's', 'w'].map((k) => grip(k, GRIPS[k][0] * w / 2, GRIPS[k][1] * h / 2, GRIPS[k][0] ? 16 : w, GRIPS[k][0] ? h : 16)).join('')
            + ['nw', 'ne', 'se', 'sw'].map((k) => {
                const x = GRIPS[k][0] * w / 2, y = GRIPS[k][1] * h / 2;
                return `<rect x="${n(x - 6)}" y="${n(y - 6)}" width="12" height="12" fill="#fff" stroke="#000" stroke-width="1.5"/>` + grip(k, x, y, 28, 28);
            }).join('')
            + `<circle cy="${n(knob)}" r="8" fill="#fff" stroke="#000" stroke-width="1.5"/>`
            + grip('turn', 0, knob, 32, 32, `<title>${t('Drehen')}</title>`))
            + (word ? `<text x="${n(g.x0 + box.cx * g.k)}" y="${n(g.y0 + box.cy * g.k)}" class="crop-frame-word">${word}</text>` : '');
        placeCaption(g, knob);
    }

    /** The last frame again round a point of the picture, pushed in from the edge. */
    function put([cx, cy]) {
        const p = picture();
        if (!p) return;
        points = [];
        box = fit(wanted({ cx, cy, w: size.w * p.w, h: size.h * p.w, a: size.a ?? 0 }), p);
        draw();
        changed(true);
    }
    /** A click: one more of the four points. */
    function point(at, g) {
        at = at.map((v, i) => between(v, 0, i ? g.p.h : g.p.w));
        const again = last && Math.hypot(at[0] - last[0], at[1] - last[1]) * g.k <= SLACK;
        if (!again) {
            last = at;
            if (points.length === 0) {
                replaced = box;
                box = null;
                if (replaced) changed(false);
            }
            points.push(at);
            if (points.length === 4) {
                box = framed(points, g.p);
                points = [];
                keep(g.p);
                changed(true);
            }
        }
        hover = null;
        draw();
    }
    /** The points taken back: what stood before them stands again. */
    function unset() {
        points = [];
        hover = last = null;
        box = replaced;
        draw();
        changed(box !== null);
    }

    /** How far one may go from a point in a direction before the picture ends. */
    function room([x, y], [dx, dy], p) {
        const one = (at, d, end) => (Math.abs(d) < 1e-9 ? Infinity : Math.max(0, d > 0 ? (end - at) / d : at / -d));
        return Math.min(one(x, dx, p.w), one(y, dy, p.h));
    }
    /** A corner or a line pulled by (dx, dy): what lies opposite stands still. */
    function resize(grab, from, dx, dy, g) {
        const [sx, sy] = GRIPS[grab];
        const [u, v] = axes(from.a);
        const far = [sx || 1, sy || 1];
        const U = u.map((c) => c * far[0]), V = v.map((c) => c * far[1]);
        const still = spot(from, -far[0] * from.w / 2, -far[1] * from.h / 2);
        const along = (d, l) => [still[0] + d[0] * l, still[1] + d[1] * l];
        // Both corners that move must stay in the picture.
        const mostW = (h) => Math.min(room(still, U, g.p), room(along(V, h), U, g.p));
        const mostH = (w) => Math.min(room(still, V, g.p), room(along(U, w), V, g.p));
        const least = SMALLEST * g.p.w;
        let w = from.w, h = from.h;
        const wantW = sx ? Math.max(least, w + sx * (dx * u[0] + dy * u[1])) : w;
        const wantH = sy ? Math.max(least, h + sy * (dx * v[0] + dy * v[1])) : h;
        if (sx) w = Math.min(wantW, mostW(Math.min(h, wantH)));
        if (sy) h = Math.min(wantH, mostH(w));
        word = '';
        if (Math.abs(w - h) * g.k <= NOTCH) {
            const most = !sx ? mostH(w) : !sy ? mostW(h)
                : Math.min(room(still, U, g.p), room(still, V, g.p), room(still, [U[0] + V[0], U[1] + V[1]], g.p));
            const side = !sx ? w : !sy ? h : Math.min(Math.max(w, h), most);
            if (side <= most) {
                w = h = side;
                word = '1:1';
            }
        }
        const middle = along(U, w / 2);
        box = { a: from.a, w, h, cx: middle[0] + V[0] * h / 2, cy: middle[1] + V[1] * h / 2 };
    }
    /** The frame turned with the pointer round its middle. */
    function turn(from, start, now, p) {
        const way = ([x, y]) => Math.atan2(y - from.cy, x - from.cx) * 180 / Math.PI;
        let a = from.a + way(now) - way(start);
        const quarter = Math.round(a / 90) * 90;
        if (Math.abs(a - quarter) <= LEVEL) a = quarter;
        a = ((a + 180) % 360 + 360) % 360 - 180;
        // Always from the frame as it was meant: what it lost near the edge comes back.
        box = fit({ ...wanted(from), a }, p);
        word = `${Math.round(a)}°`;
    }

    /** Larger or smaller by k round the frame's own middle, as far as the picture goes. */
    function scale(k, p) {
        const [u, v] = axes(box.a);
        const ex = Math.abs(u[0]) * box.w + Math.abs(v[0]) * box.h, ey = Math.abs(u[1]) * box.w + Math.abs(v[1]) * box.h;
        const most = Math.max(1, Math.min(2 * Math.min(box.cx, p.w - box.cx) / ex, 2 * Math.min(box.cy, p.h - box.cy) / ey));
        const least = Math.min(1, SMALLEST * p.w / Math.min(box.w, box.h));
        const by = between(k, least, most);
        box = { cx: box.cx, cy: box.cy, a: box.a, w: box.w * by, h: box.h * by };
    }

    let fingers = 0;
    let press = null;
    function onDown(e) {
        if (!live) return;
        fingers++;
        // A second finger is a pinch: no click comes of it, and a frame in hand is let go.
        if (fingers > 1) {
            // A frame just being drawn was the first finger of the pinch: as it was before.
            if (press?.grab === 'draw') {
                box = press.from;
                changed(box !== null);
            }
            press = null;
            word = '';
            draw();
            return;
        }
        const right = e.button === 2;
        if (e.button !== 0 && !right) return;
        const g = place();
        if (!g) return;
        if (right) {
            // Its drag is the zoom's; what it was shows on release, for the Mac sends `contextmenu` with the press.
            press = { id: e.pointerId, x: e.clientX, y: e.clientY, grab: null, right, from: box, start: at(e, g), knob: 0, dragged: false };
            return;
        }
        const zoomed = zoomState().s > 1.001;
        const grab = e.target.closest?.('[data-crop]')?.dataset.crop
            ?? (!zoomed || (box === null && e.pointerType === 'mouse') ? 'draw' : null);
        press = { id: e.pointerId, x: e.clientX, y: e.clientY, grab, from: box, start: at(e, g), knob: box ? knobAt(g) : 0, dragged: false };
        // On the frame the press is ours; beside it the zoom pans, and only a click counts here.
        // Drawing on the fitted picture the zoom may hear it: a second finger must find the first.
        if (grab && (grab !== 'draw' || zoomed)) {
            e.stopPropagation();
            e.preventDefault();
            draw();
        }
    }
    function onMove(e) {
        if (!press && live && points.length > 0 && e.pointerType !== 'touch') {
            const g = place();
            hover = g && frame.contains(e.target) ? at(e, g).map((v, i) => between(v, 0, i ? g.p.h : g.p.w)) : null;
            draw();
        }
        if (!press || e.pointerId !== press.id) return;
        if (!press.dragged && Math.hypot(e.clientX - press.x, e.clientY - press.y) <= SLACK) return;
        press.dragged = true;
        const g = press.grab ? place() : null;
        if (!g) return;
        const now = at(e, g);
        const dx = now[0] - press.start[0], dy = now[1] - press.start[1];
        if (press.grab === 'draw') {
            const [x, y] = press.start.map((v, i) => between(v, 0, i ? g.p.h : g.p.w));
            // A corner pulled out of nothing: the way the pointer went says which.
            const to = [between(now[0], 0, g.p.w) - x, between(now[1], 0, g.p.h) - y];
            const was = box;
            resize((to[1] < 0 ? 'n' : 's') + (to[0] < 0 ? 'w' : 'e'), { cx: x, cy: y, w: 0, h: 0, a: 0 }, to[0], to[1], g);
            if (was === press.from) changed(true);
        } else if (press.grab === 'move') box = fit({ ...wanted(press.from), cx: press.from.cx + dx, cy: press.from.cy + dy }, g.p);
        else if (press.grab === 'turn') turn(press.from, press.start, now, g.p);
        // By the way the pointer went, not to where it is: the line does not jump under it.
        else resize(press.grab, press.from, dx, dy, g);
        draw();
    }
    function onUp(e) {
        if (!live) return;
        fingers = Math.max(0, fingers - 1);
        if (!press || e.pointerId !== press.id) return;
        const { grab, dragged, start, from, right } = press;
        press = null;
        word = '';
        const p = picture();
        if (e.type === 'pointercancel' || !p) {
            if (grab === 'draw') {
                box = from;
                changed(box !== null);
            }
            draw();
            return;
        }
        if (dragged) {
            const g = place();
            // A click with a long tremble is no frame.
            if (grab === 'draw' && g && Math.max(box.w, box.h) * g.k < DRAWN) {
                box = from;
                changed(box !== null);
                point(start, g);
                return;
            }
            if (grab === 'draw') points = [];
            if (grab === 'draw' || grab === 'turn' || (grab && grab in GRIPS)) keep(p);
            draw();
            return;
        }
        // A click: on a grip nothing; in the picture a point, or with the right button the last frame.
        const inside = start[0] >= 0 && start[1] >= 0 && start[0] <= p.w && start[1] <= p.h;
        const g = place();
        if (g && inside && right) put(start);
        else if (g && inside && (grab === null || grab === 'move' || grab === 'draw')) point(start, g);
        else draw();
    }
    function onWheel(e) {
        if (!live || !box || !e.shiftKey) return;
        e.preventDefault();
        e.stopImmediatePropagation();
        const p = picture();
        const step = p && !press?.grab ? wheelStep(e) : 0;
        if (!step) return;
        scale(wheelFromPad(e) ? WHEEL_PAD ** step : WHEEL_MOUSE ** (Math.sign(step) * Math.sqrt(Math.abs(step))), p);
        keep(p);
        draw();
    }
    // Escape: the points first, and only then the window's own „not saved".
    document.addEventListener('keydown', (e) => {
        if (e.key !== 'Escape' || !live || points.length === 0 || windowCovered(frame.closest('dialog'))) return;
        e.preventDefault();
        e.stopImmediatePropagation();
        unset();
    }, true);
    frame.addEventListener('contextmenu', (e) => { if (live) e.preventDefault(); });
    frame.addEventListener('wheel', onWheel, { capture: true, passive: false });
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
            // Turned, a frame may be longer than the picture is wide (its diagonal) — up to twice is no slip.
            size = kept && kept.w > 0 && kept.h > 0 && kept.w <= 2 ? kept : CROP_START;
            resized = onSize;
            box = before = press = hover = replaced = last = null;
            points = [];
            word = '';
            fingers = 0;
            draw();
            changed(false);
        },
        end() {
            live = false;
            box = before = press = hover = replaced = last = null;
            points = [];
            draw();
        },
        draw,
        /** The name the picture will be saved by; empty while there is none. */
        name(text) {
            caption.textContent = text;
            draw();
        },
        /** The buttons' way: the frame back as it was, or one in the middle of what is in sight; or the whole picture. */
        show(on) {
            if (!live) return;
            if (points.length > 0) {
                // Half set and another way taken: what stood before is the frame to come back to.
                before = replaced ?? before;
                points = [];
                hover = last = null;
                draw();
            }
            if (on === (box !== null)) return;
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
        /** Is a frame just being set, point by point? */
        setting: () => live && points.length > 0,
        /** The frame in shares of the picture's width and height — x and y the
         *  corner as it lies unturned, `angle` in degrees clockwise about the
         *  middle — or null for the whole picture. */
        rect() {
            const p = picture();
            return live && box && p ? {
                x: (box.cx - box.w / 2) / p.w, y: (box.cy - box.h / 2) / p.h, w: box.w / p.w, h: box.h / p.h, angle: box.a,
            } : null;
        },
    };
}
