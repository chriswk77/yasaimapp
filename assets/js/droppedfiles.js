/**
 * What a drag from the computer brings — asked by the tab „Dateien"
 * (pointfiles.js) and by the photo tab's page-wide drop (photodrop.js).
 *
 * Out of pointfiles.js on 31.12.2026, when the second place needed the same
 * reading of folders.
 */

/** Whether a drag holds files from outside — the plates drag words of their own through the page. */
export const carriesFiles = (e) => [...(e.dataTransfer?.types ?? [])].includes('Files');

/**
 * What was dropped — files, and folders read through with their paths.
 * THE ENTRIES ARE TAKEN AT ONCE: the drop's item list is emptied the
 * moment the handler awaits anything, so every root is fetched before
 * the first folder is read.
 *
 * @returns {Promise<{file: File, dir: string}[]>}
 */
export async function droppedFiles(transfer) {
    const roots = [...(transfer.items ?? [])]
        .filter((item) => item.kind === 'file')
        .map((item) => item.webkitGetAsEntry?.())
        .filter(Boolean);
    if (roots.length === 0) return [...(transfer.files ?? [])].map((file) => ({ file, dir: '' }));
    const out = [];
    const walk = async (entry, dir) => {
        if (entry.isFile) {
            out.push({ file: await new Promise((ok, no) => entry.file(ok, no)), dir });
            return;
        }
        if (!entry.isDirectory) return;
        const path = dir ? `${dir}/${entry.name}` : entry.name;
        const reader = entry.createReader();
        // readEntries gives a hundred at a time — asked until it is empty.
        for (;;) {
            const batch = await new Promise((ok, no) => reader.readEntries(ok, no));
            if (batch.length === 0) break;
            for (const child of batch) await walk(child, path);
        }
    };
    for (const root of roots) await walk(root, '');
    return out;
}

/* RAW FILES COUNT AS PHOTOS, by their ending: the browser knows no type for
   them, and „Hochladen" takes them too. */
const PHOTO_ENDING = /\.(jpe?g|png|webp|gif|tiff?|heic|heif|avif|bmp|dng|cr2|cr3|crw|nef|nrw|arw|srf|sr2|orf|ori|rw2|raf|pef|srw|x3f|3fr|iiq|erf|kdc|dcr|mrw|rwl)$/i;

/** Whether a file is a photo, as far as its type or its ending says. */
export const isPhotoFile = (file) => /^image\//.test(file.type ?? '') || PHOTO_ENDING.test(file.name ?? '');

/** What the computer lays into folders for itself (.DS_Store, Thumbs.db) — nobody meant to drop it. */
export const isSystemFile = (file) => /^\.|^(thumbs\.db|desktop\.ini)$/i.test(file.name ?? '');
