/**
 * How a scale preset meets a picture of another size — out of the photo
 * window on 03.12.2026, when the selection in the gallery learned to set a
 * preset on many pictures at once (picturepick.js): one rule for the one
 * picture and for fifty. Why the three cases are told apart stands at the
 * preset chooser in photowindow.js („THE SAME CAMERA, A DIFFERENT SIZE").
 */

/**
 * The reference width to stamp and what was assumed — 'same', 'shrunk'
 * (same shape, smaller or larger), 'crop' (a few per cent off one side at
 * most), or 'mixed'. A preset without a calibration size has nothing to
 * compare: its µm per pixel are taken for this picture's pixels.
 */
export function presetFit(preset, w, h) {
    if (!preset.width || !(w > 0)) return { kind: 'same', width: w || undefined };
    const sw = w / preset.width;
    const sh = preset.height && h > 0 ? h / preset.height : sw;
    if (Math.abs(sw - 1) < 0.0005 && Math.abs(sh - 1) < 0.0005) return { kind: 'same', width: w };
    if (Math.abs(sw - sh) <= 0.005 * Math.max(sw, sh)) return { kind: 'shrunk', width: preset.width, factor: sw };
    const factor = Math.max(sw, sh);
    if (factor <= 1.0005 && factor >= 0.97) return { kind: 'crop', width: w };
    return { kind: 'mixed', width: Math.round(w / factor), factor };
}

/**
 * THE FIT FROM WHAT THE PICTURE SAYS OF ITSELF (18.12.2026, exifstamp.js,
 * MICROGRAPH GEOMETRY) — or null where it says nothing, and presetFit's
 * guess (or the question) remains. A micrograph names the camera's picture
 * it came from and the cut inside it: the preset is fitted to the CAMERA'S
 * picture (a stack's half-size frame is the preset's camera, shrunk), and
 * the cut keeps that picture's pixels. The reference width is the cut's
 * own width, the field's factor rides on the length (umFactor) — exact,
 * and the width stays a whole number as photos.php keeps it. A picture
 * shrunk by YASAIMAPP without that knowledge still names its original
 * size, and is fitted at that size.
 *
 * Independent of how large the file now is: a shrinking afterwards makes
 * the measured width smaller, and measureUmPerPx divides by it.
 */
export function presetFitKnown(preset, micro) {
    const frame = micro?.frame;
    if (frame?.w > 0 && frame?.h > 0) {
        const f = presetFit(preset, frame.w, frame.h);
        if (f.kind === 'mixed') return null;
        const region = micro.cut ?? frame;
        return {
            kind: micro.cut ? 'crop' : f.kind,
            width: region.w,
            umFactor: (f.width ?? frame.w) / frame.w,
            factor: f.factor,
            known: true,
        };
    }
    const original = micro?.original;
    if (original?.w > 0 && original?.h > 0) {
        const f = presetFit(preset, original.w, original.h);
        return f.kind === 'mixed' ? null : { ...f, known: true };
    }
    return null;
}

/**
 * The scale a preset stamps on a picture — MATERIALISED as a synthetic line
 * of 1000 px, so a picture's scale keeps ONE stored shape whether it was
 * calibrated by hand or stamped from a preset, and it travels to viewers
 * who do not know the preset. Which preset and device stamped it ride
 * along unseen (photos.php, photo_scale_write).
 */
export function presetScale(preset, fit, corner = 'br') {
    return {
        line:   [[0, 0], [1000, 0]],
        um:     1000 * preset.um_per_px * (fit.umFactor ?? 1),
        corner,
        name:   preset.name,
        width:  fit.width,
        preset_id: preset.id,
        device_id: preset.device_id ?? undefined,
    };
}
