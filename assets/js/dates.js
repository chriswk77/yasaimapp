/**
 * A stamp from the database the way the pages write a day — „14.08.2026".
 *
 * Its own module since 30.09.2026, when the picture viewer began to serve
 * the administration too: it writes „Aufgenommen 14.08.2026" under every
 * photo, and the only copy lived in map.js. Two hosts handing the viewer
 * the same four lines would have been two copies waiting to drift apart.
 *
 * A stamp the browser cannot read comes back as it went in: an odd date on
 * the screen says what the row holds, an empty space would hide it.
 */
export function readableDate(mysqlTime) {
    const d = new Date(mysqlTime.replace(' ', 'T'));
    return Number.isNaN(d.getTime()) ? mysqlTime : DAY.format(d);
}

/* ONE FORMATTER FOR ALL OF THEM, not toLocaleDateString() with its options
   at every call: that builds the browser's whole date machinery anew each
   time. Measured on 25.12.2026 in the Fundbrowser with 2,900 finds, whose
   every tile and search text carries a day: 145 ms of the 250 the page
   stood still at loading, 91 of the 160 at the first letter of a search. */
const DAY = new Intl.DateTimeFormat('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric' });
