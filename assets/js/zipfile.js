/**
 * SEVERAL FILES IN ONE — a ZIP archive written in the browser, for the photos
 * exported at once (picturepick.js, exportRun; 01.01.2027: „will ich 30
 * Bilder exportieren, muss ich 30 Mal Speichern klicken … vielleicht dann
 * packen als ZIP"). A browser that asks for every download where it should go
 * asks once for an archive.
 *
 * STORED, NOT COMPRESSED: a JPEG or WebP is compressed already; packing it
 * again costs seconds and wins nothing. So an entry is its header, the file's
 * own bytes, and a line in the directory at the end — no library needed.
 *
 * THE PLAIN FORMAT, WITHOUT ZIP64: it counts in 32 bits, so an archive ends
 * below four gigabytes. The caller starts another one long before (ZIP_MAX),
 * because a browser holds all of it in memory until it is saved.
 */

/** How large one archive gets before the next is begun. */
export const ZIP_MAX = 1.5 * 1024 ** 3;

const CRC_TABLE = (() => {
    const table = new Uint32Array(256);
    for (let n = 0; n < 256; n++) {
        let c = n;
        for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1;
        table[n] = c >>> 0;
    }
    return table;
})();

/** The checksum every unpacker compares: CRC-32 of the file's bytes. */
export function crc32(bytes) {
    let c = 0xFFFFFFFF;
    for (let i = 0; i < bytes.length; i++) c = CRC_TABLE[(c ^ bytes[i]) & 0xFF] ^ (c >>> 8);
    return (c ^ 0xFFFFFFFF) >>> 0;
}

/** The moment as a ZIP writes it: two 16-bit numbers, seconds in steps of two, no year before 1980. */
function dosTime(d) {
    return {
        time: (d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1),
        date: (Math.max(0, d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate(),
    };
}

/**
 * An archive being filled.
 * @returns {{add: function(string, Uint8Array, Date=): void, count: number, size: number, blob: function(): Blob}}
 */
export function zipWriter() {
    const parts = [], directory = [];
    let size = 0;

    /** The fields both headers share, from „version needed" on. Bit 11 says the name is UTF-8 — „Täubling" and „µ" stay themselves. */
    const common = (view, at, e) => {
        view.setUint16(at, 20, true);
        view.setUint16(at + 2, 0x0800, true);
        view.setUint16(at + 4, 0, true);                 // stored
        view.setUint16(at + 6, e.time, true);
        view.setUint16(at + 8, e.date, true);
        view.setUint32(at + 10, e.crc, true);
        view.setUint32(at + 14, e.length, true);
        view.setUint32(at + 18, e.length, true);
        view.setUint16(at + 22, e.name.length, true);
        view.setUint16(at + 24, 0, true);
    };

    return {
        get count() { return directory.length; },
        get size() { return size; },

        add(name, bytes, when = null) {
            // NFC: a Mac writes „ä" as two signs, and Windows would show both.
            const e = { name: new TextEncoder().encode(name.normalize('NFC')), crc: crc32(bytes), length: bytes.length, at: size, ...dosTime(when ?? new Date()) };
            const head = new Uint8Array(30 + e.name.length), view = new DataView(head.buffer);
            view.setUint32(0, 0x04034B50, true);
            common(view, 4, e);
            head.set(e.name, 30);
            // Each file its own Blob: the browser may keep it on the disk, a list of arrays it may not.
            parts.push(head, new Blob([bytes]));
            size += head.length + e.length;
            directory.push(e);
        },

        blob() {
            const ends = directory.map((e) => {
                const line = new Uint8Array(46 + e.name.length), view = new DataView(line.buffer);
                view.setUint32(0, 0x02014B50, true);
                /* MADE ON A UNIX, it says: written as made on DOS, the Mac's own
                   unzip takes the names for that time's letters and stumbles
                   over an umlaut, whatever bit 11 says (01.01.2027, the test).
                   With it goes what a Unix may do with the file: read and write. */
                view.setUint16(4, (3 << 8) | 20, true);
                common(view, 6, e);
                view.setUint32(38, (0o100644 << 16) >>> 0, true);
                view.setUint32(42, e.at, true);
                line.set(e.name, 46);
                return line;
            });
            const length = ends.reduce((n, l) => n + l.length, 0);
            const end = new Uint8Array(22), view = new DataView(end.buffer);
            view.setUint32(0, 0x06054B50, true);
            view.setUint16(8, directory.length, true);
            view.setUint16(10, directory.length, true);
            view.setUint32(12, length, true);
            view.setUint32(16, size, true);
            return new Blob([...parts, ...ends, end], { type: 'application/zip' });
        },
    };
}
