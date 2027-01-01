/**
 * A find book's homepage is told to fetch now: after an answer in the chat
 * (chat.js) and after a setting was changed (administration.js, 01.01.2027).
 */

/* THE HOMEPAGE FETCHES AT ONCE (find_book_refresh_url in
   find_book_comments.php says why the browser knocks and not the server).
   It answers in slices while a plate is missing, and with `idle` while its
   last round is younger than a minute — then once more after that minute.
   Silent in every failure: the hourly round brings the answer anyway. */
let knocking = null;
export async function knockAt(url, again = true) {
    if (!url) return;
    clearTimeout(knocking);
    try {
        for (let round = 0; round < 40; round++) {
            const r = await (await fetch(url, { cache: 'no-store', credentials: 'omit' })).json();
            if (r.idle) {
                if (again) knocking = setTimeout(() => knockAt(url, false), 65_000);
                return;
            }
            if (r.done || r.failed) return;
            await new Promise(ok => setTimeout(ok, 1000));
        }
    } catch { /* unreachable, or a package without that door */ }
}

/* AFTER A SETTING THE KNOCK WAITS A MOMENT, so five ticks in a row are one
   fetch, and a wrong click taken back at once never reaches the homepage. */
const KNOCK_REST_MS = 10_000;
const resting = new Map();
export function knockSoon(urls) {
    for (const url of urls ?? []) {
        clearTimeout(resting.get(url));
        resting.set(url, setTimeout(() => { resting.delete(url); knockAt(url); }, KNOCK_REST_MS));
    }
}
