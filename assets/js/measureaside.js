/**
 * WHICH FINISHED MEASURES STEP ASIDE WHERE ONE MEASURES — the arithmetic.
 *
 * One rule for two pictures: the photo window (photowindow.js, asideSync,
 * which holds the reasons) and the live picture of the microscope
 * (microscope.js, quickAside). It lived in the photo window until
 * 25.12.2026, when the live picture was asked to do the same; two copies
 * would have drifted apart at the first change of a reach.
 *
 * Everything here is in one unit of the caller's choice — picture pixels
 * there, the stage's here —, and so are the reaches handed in.
 */

/** How near the POINTER is near, in screen pixels: as far as the cross
 *  reaches (--aim-cursor, twelve to each side) and a hair more, so a measure
 *  goes when the cross touches it. It was 60 for two days (25.12.2026: „fühlt
 *  sich das komisch an, wenn die Maße schon zu weit weg verschwinden … ein
 *  sehr enger Rand, sodass man eben, falls was im Weg ist, sich das frei
 *  macht"). … */
export const ASIDE_REACH = 14;
/** … and how near what is already set: only what lies on it. */
export const ASIDE_TOUCH = 6;
/** How far the pointer goes from a measure just finished before that one may
 *  step aside too. Its own number since the reach is narrow: the hand has to
 *  be able to twitch without wiping away what it has just set. */
export const ASIDE_GONE_ON = 60;

/** Distance from a point to a segment — the hit test's yardstick. */
export function segmentDistance(p, a, b) {
    const dx = b[0] - a[0], dy = b[1] - a[1];
    const lenSq = dx * dx + dy * dy;
    const t = lenSq === 0 ? 0 : Math.max(0, Math.min(1,
        ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / lenSq));
    return Math.hypot(p[0] - (a[0] + t * dx), p[1] - (a[1] + t * dy));
}

/** Whether a point lies inside a convex polygon (a turned box). */
export function insidePolygon(p, corners) {
    let sign = 0;
    for (let i = 0; i < corners.length; i++) {
        const a = corners[i], b = corners[(i + 1) % corners.length];
        const cross = (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]);
        if (cross === 0) continue;
        if (sign === 0) sign = Math.sign(cross);
        else if (Math.sign(cross) !== sign) return false;
    }
    return true;
}

/** A run of points with the box round it: {pts, closed, x0, y0, x1, y1}. */
export function asideRun(pts, closed = false) {
    const xs = pts.map((q) => q[0]), ys = pts.map((q) => q[1]);
    return { pts, closed, x0: Math.min(...xs), y0: Math.min(...ys), x1: Math.max(...xs), y1: Math.max(...ys) };
}

function segmentsCross(a, b, c, d) {
    const side = (p, q, r) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]);
    return side(a, b, c) * side(a, b, d) < 0 && side(c, d, a) * side(c, d, b) < 0;
}

/** Whether a run comes within `reach` of the zone — or stands in it, where the zone is closed. */
export function runsNear(zone, run, reach) {
    if (run.x0 - reach > zone.x1 || run.x1 + reach < zone.x0
        || run.y0 - reach > zone.y1 || run.y1 + reach < zone.y0) return false;
    // Inside the cutout being measured into, however far from its rim.
    if (zone.closed && insidePolygon(run.pts[0], zone.pts)) return true;
    const edges = ({ pts, closed }) => (pts.length === 1 ? [[pts[0], pts[0]]]
        : [...pts.slice(1).map((q, i) => [pts[i], q]), ...(closed ? [[pts[pts.length - 1], pts[0]]] : [])]);
    const mine = edges(zone);
    for (const [c, d] of edges(run)) {
        for (const [a, b] of mine) {
            if (Math.min(segmentDistance(a, c, d), segmentDistance(b, c, d),
                segmentDistance(c, a, b), segmentDistance(d, a, b)) <= reach || segmentsCross(a, b, c, d)) return true;
        }
    }
    return false;
}
