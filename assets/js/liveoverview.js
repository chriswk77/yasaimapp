/**
 * THE WHOLE PICTURE, SMALL IN THE CORNER, WHILE THE LIVE PICTURE IS MAGNIFIED
 * (26.12.2026: „wenn ich in das Live-Bild reinzoome, dann kannst du mir rechts
 * oben ins Eck ein Ausschnittsbild zeigen, also gesamte Ansicht und das
 * sichtbare Bild").
 *
 * The part in sight stands bright in a frame, the rest under a veil. Fitted,
 * there is nothing to tell and it is away.
 *
 * ITS SIZE IS A SHARE OF THE STAGE (pointwindow.css, .microscope-overview:
 * „im Verhältnis der Bildschirmgröße … Da habe ich natürlich richtig viel
 * Platz. … Bei einem Laptop mit ein paar Pixel Auflösung geht das natürlich
 * nicht so toll"): large on a large screen, small on a laptop, and none at all
 * below SMALLEST, where it would cover more than it tells.
 *
 * IT MOVES THE PICTURE TOO: the frame is dragged, a press beside it brings
 * that spot to the middle. A <button>, because the zoom and the measuring
 * tools leave every press on a button alone — a click here sets no point.
 *
 * DRAWN FEW TIMES A SECOND, not with the stream: it says where one is, the big
 * picture says what is there. The next frame is asked for only once the last
 * one is drawn, so a slow camera program is never asked faster than it answers.
 */

const SMALLEST = 480;   // stage width in px below which none is shown
const EVERY = 250;      // ms between two frames

/**
 * @param {object} host
 * @param {HTMLElement} host.stage
 * @param {HTMLButtonElement} host.box     holds the <canvas> and the frame's element
 * @param {() => ?{x0: number, y0: number, w: number, h: number, picture: {w: number, h: number}}} host.frame
 *        where the big picture stands on the stage; null where none does
 * @param {() => object} host.zoom         the stage's zoom (imagezoom.js)
 * @param {() => boolean} host.paused      the camera has more important things to do
 * @param {(g: CanvasRenderingContext2D) => Promise<boolean>} host.draw
 *        draws the whole picture of now over the whole canvas
 * @returns {{sync: () => void}}  to be called whenever the picture or the zoom changed
 */
export function liveOverview({ stage, box, frame, zoom, paused, draw }) {
    const canvas = box.querySelector('canvas');
    const seen = box.querySelector('span');
    // On the processor: an old iMac's graphics card draws small copies black (cpucanvas.js).
    const g = canvas.getContext('2d', { willReadFrequently: true });
    let run = null;       // the loop of this showing
    let drag = null;      // how far beside the frame's middle it was taken, as shares

    const shown = () => {
        const f = frame();
        return f && (zoom()?.state().s ?? 1) > 1.001 && stage.clientWidth >= SMALLEST ? f : null;
    };
    /* Written only when it changes: the stage watches its children's `hidden`
       (microscope.js, queueScaleBar) and would wake itself for ever. */
    const show = (on) => {
        if (box.hidden === on) box.hidden = !on;
        if (stage.classList.contains('has-overview') !== on) stage.classList.toggle('has-overview', on);
    };

    async function loop(mine) {
        while (run === mine) {
            if (!document.hidden && !paused() && canvas.width > 0) {
                const drawn = await draw(g).catch(() => false);
                if (run !== mine) return;
                if (drawn && !mine.ready) {
                    mine.ready = true;
                    sync();
                }
            }
            await new Promise((resolve) => setTimeout(resolve, EVERY));
        }
    }

    function sync() {
        const f = shown();
        if (!f) {
            run = null;
            drag = null;
            show(false);
            return;
        }
        // Its own width comes from the stylesheet as a share; measured on the stage, as it may still be hidden.
        const share = parseFloat(getComputedStyle(stage).getPropertyValue('--overview-share')) || 22;
        const w = Math.round(stage.clientWidth * share / 100), h = Math.round(w * f.picture.h / f.picture.w);
        const dpr = window.devicePixelRatio || 1;
        const pw = Math.round(w * dpr), ph = Math.round(h * dpr);
        if (canvas.width !== pw || canvas.height !== ph) {
            canvas.width = pw;
            canvas.height = ph;
            g.imageSmoothingQuality = 'high';
        }
        box.style.width = w + 'px';
        box.style.height = h + 'px';
        const from = (at) => Math.min(1, Math.max(0, at));
        const left = from(-f.x0 / f.w), right = from((stage.clientWidth - f.x0) / f.w);
        const top = from(-f.y0 / f.h), bottom = from((stage.clientHeight - f.y0) / f.h);
        seen.style.left = left * 100 + '%';
        seen.style.top = top * 100 + '%';
        seen.style.width = (right - left) * 100 + '%';
        seen.style.height = (bottom - top) * 100 + '%';
        if (!run) {
            run = { ready: false };
            loop(run);
        }
        show(run.ready);
    }

    /** The spot under the pointer, as shares of the whole picture. */
    const at = (e) => {
        const r = canvas.getBoundingClientRect();
        return [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height];
    };
    /** The spot in the stage's middle. */
    const middle = (f) => [(stage.clientWidth / 2 - f.x0) / f.w, (stage.clientHeight / 2 - f.y0) / f.h];
    function moveTo(e) {
        const f = frame();
        if (!f || !drag) return;
        const now = middle(f), to = at(e);
        const step = [[stage.clientWidth, f.w], [stage.clientHeight, f.h]].map(([room, size], i) => {
            // Not beyond the picture's edge: the frame stays whole inside the small picture.
            const half = Math.min(0.5, room / size / 2);
            return (now[i] - Math.min(1 - half, Math.max(half, to[i] - drag[i]))) * size;
        });
        zoom()?.panBy(step[0], step[1]);
    }
    box.addEventListener('pointerdown', (e) => {
        if (e.button !== 0) return;
        const f = frame();
        if (!f) return;
        const [x, y] = at(e), now = middle(f);
        const inside = Math.abs(x - now[0]) <= stage.clientWidth / f.w / 2 && Math.abs(y - now[1]) <= stage.clientHeight / f.h / 2;
        drag = inside ? [x - now[0], y - now[1]] : [0, 0];
        box.setPointerCapture?.(e.pointerId);
        moveTo(e);
    });
    box.addEventListener('pointermove', (e) => { if (drag) moveTo(e); });
    const letGo = () => { drag = null; };
    box.addEventListener('pointerup', letGo);
    box.addEventListener('pointercancel', letGo);
    // No focus from the press: the space bar is the shutter's.
    box.addEventListener('mousedown', (e) => e.preventDefault());
    // Two quick presses are no double tap on the picture, which would fit it.
    box.addEventListener('click', (e) => e.stopPropagation());
    /* THE WHEEL OVER IT zooms round the stage's middle: round the pointer it
       would run off into the corner this small picture happens to stand in. */
    box.addEventListener('wheel', (e) => {
        e.preventDefault();
        e.stopPropagation();
        const unit = e.deltaMode === 1 ? 0.05 : e.deltaMode === 2 ? 1 : 0.002;
        zoom()?.scaleBy(2 ** Math.min(1, Math.max(-1, -e.deltaY * unit * (e.ctrlKey ? 10 : 1))));
    }, { passive: false });

    return { sync };
}
