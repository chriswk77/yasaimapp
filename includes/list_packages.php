<?php
/**
 * The fixed species lists — one per species group and account.
 *
 * WHAT A PACKAGE IS (decided 04. and 17.12.2026, migration 0216). Until
 * then a species list was any list with the tick „Artenliste", and „Was
 * enthält diese Liste?" said which groups its title suggests from. Two
 * lists could both hold fungi and one list several groups — and a find
 * lying in two species lists was counted, numbered and delivered twice
 * („eine Art in 2 Listen zu führen, ist problematisch, vor allem in 2
 * Artenlisten"). Since step 1 a point lies in at most one species list;
 * this is the other half: there IS only one species list per group. The
 * groups are the ones the name database already knows (species_groups_all
 * — fungi, lichens, plants and the animal groups), each with its name and
 * marker shape, and one of them switched on is a list „Pilze", „Vögel",
 * „Übrige Tiere" in the sidebar.
 *
 * WHAT IS FIXED AND WHAT IS NOT. Fixed: the name (the group's), that it is
 * a species list, and the one group its title suggests from. Everything
 * else stays the list's own — colour, shape, the Mappe it lies in, its own
 * fields, who it is shared with. An own list is NEVER a species list: no
 * door makes one any more (list_update drops the flag, the API strips it
 * on creating).
 *
 * THE DISCARDED ALTERNATIVE was a rule in the code alone — „a species list
 * with exactly one group is a package". It needs no migration, and it
 * cannot keep two devices from switching the same group on in the same
 * second. The column with its unique key can (map_lists.package).
 *
 * A SPECIES LIST WITHOUT A PACKAGE still exists where one was made before
 * — on other installations, and until step 4 of the rebuild by every
 * import that brings finds. It keeps working exactly as it did; the list
 * window offers the one way that is left for it, becoming a plain list.
 *
 * SWITCHED ON AND OFF in Einstellungen → Arten (settings_content.php). OFF
 * IS DELETING, and so only an EMPTY package goes: one that still holds
 * finds stays, by the same protection list_delete() gives every species
 * list since 23.09.2026 („es ging ja darum, die Punkte zu schützen"). The
 * maintainer's first thought was a collective list for the finds of
 * switched-off packages; a package that cannot be switched off while it
 * holds finds needs none. Out of sight is the sidebar's tick.
 */

declare(strict_types=1);

require_once __DIR__ . '/species.php';
require_once __DIR__ . '/species_packages.php';

/** Has migration 0216 run? Before it there are species lists, and no packages. */
function list_packages_ready(PDO $pdo): bool
{
    static $known = null;
    return $known ??= column_exists($pdo, 'map_lists', 'package');
}

/** A group key, or null for anything that is none. */
function list_package_clean(mixed $key): ?string
{
    return is_string($key) && in_array($key, species_groups_all(), true) ? $key : null;
}

/** The package an own list is — null for every other list, and before 0216. */
function list_package_of(PDO $pdo, int $userId, int $listId): ?string
{
    if (!list_packages_ready($pdo)) {
        return null;
    }
    $stmt = $pdo->prepare('SELECT package FROM map_lists WHERE id = ? AND user_id = ?');
    $stmt->execute([$listId, $userId]);
    return list_package_clean($stmt->fetchColumn());
}

/**
 * The account's packages that are switched on.
 *
 * 'total' counts the living points in the list — the yardstick of
 * list_has_points(), so what this says a package holds is what keeps it
 * from being switched off.
 *
 * @return array<string, array{id: int, total: int}> by group key
 */
function list_packages_of(PDO $pdo, int $userId): array
{
    if (!list_packages_ready($pdo)) {
        return [];
    }
    $stmt = $pdo->prepare(
        'SELECT l.id, l.package, (
                SELECT COUNT(*)
                  FROM map_point_lists pl
                  JOIN map_points p ON p.id = pl.point_id AND p.deleted_at IS NULL
                 WHERE pl.list_id = l.id
             ) AS total
           FROM map_lists l
          WHERE l.user_id = ? AND l.deleted_at IS NULL AND l.package IS NOT NULL'
    );
    $stmt->execute([$userId]);
    $out = [];
    foreach ($stmt->fetchAll() as $row) {
        $key = list_package_clean($row['package']);
        if ($key !== null) {
            $out[$key] = ['id' => (int) $row['id'], 'total' => (int) $row['total']];
        }
    }
    return $out;
}

/**
 * What a package's list is born with: name, flag and group are the
 * package's and win over anything handed in; colour and shape are its
 * start dress and yield to a given one (the demo data dresses its own).
 */
function list_package_birth(string $key, array $data): array
{
    return [
        'name'           => species_group_name($key),
        'is_species'     => true,
        'species_groups' => [$key],
        'color'          => $data['color'] ?? species_group_color($key),
        'symbol'         => $data['symbol'] ?? species_group_shape($key),
    ] + $data;
}

/**
 * WHERE A NEW PACKAGE GOES: into the Mappe the account's other packages
 * lie in, when they all lie in one — „Meine Funde" for an account that
 * left its start as it was —, else loose at the end of the sidebar. A
 * guess that is right for the account nobody rearranged and harmless for
 * every other: the list is moved like any list.
 */
function list_packages_folder(PDO $pdo, int $userId): ?int
{
    if (!list_packages_ready($pdo) || !folders_exist($pdo)) {
        return null;
    }
    $stmt = $pdo->prepare(
        'SELECT DISTINCT folder_id FROM map_lists
          WHERE user_id = ? AND deleted_at IS NULL AND package IS NOT NULL'
    );
    $stmt->execute([$userId]);
    $folders = $stmt->fetchAll(PDO::FETCH_COLUMN);
    return count($folders) === 1 && $folders[0] !== null ? (int) $folders[0] : null;
}

/**
 * Switch a package on — its list comes into being, or is the one that
 * stands already.
 *
 * @return int the list's id
 */
function list_package_on(PDO $pdo, int $userId, string $key): int
{
    $package = list_package_clean($key);
    if ($package === null) {
        throw new InvalidArgumentException(t('Diese Artengruppe gibt es nicht.'));
    }
    if (!list_packages_ready($pdo)) {
        throw new InvalidArgumentException(t('Die Artenlisten brauchen die Migration 0216 — sie ist noch nicht eingespielt.'));
    }
    $have = list_packages_of($pdo, $userId)[$package] ?? null;
    if ($have !== null) {
        return $have['id'];
    }
    return list_create($pdo, $userId, ['package' => $package, 'folder_id' => list_packages_folder($pdo, $userId)]);
}

/**
 * Set which packages are on — the form of Einstellungen → Arten.
 *
 * NEVER REFUSES AS A WHOLE: a package that holds finds simply stays and is
 * named in 'kept', the rest is done. The form shows such a package ticked
 * and locked, so 'kept' only fills when a find came in between the page
 * and its save — and then the sentence about it is the news.
 *
 * @param string[] $wanted the group keys that shall be on
 * @return array{on: string[], off: string[], kept: string[]} group keys
 */
function list_packages_set(PDO $pdo, int $userId, array $wanted): array
{
    if (!list_packages_ready($pdo)) {
        throw new InvalidArgumentException(t('Die Artenlisten brauchen die Migration 0216 — sie ist noch nicht eingespielt.'));
    }
    $wanted = array_flip(array_filter(array_map('list_package_clean', $wanted)));
    $have   = list_packages_of($pdo, $userId);
    $done   = ['on' => [], 'off' => [], 'kept' => []];
    foreach (species_groups_all() as $key) {
        $is   = isset($have[$key]);
        $want = isset($wanted[$key]);
        if ($want && !$is) {
            list_package_on($pdo, $userId, $key);
            $done['on'][] = $key;
        } elseif (!$want && $is) {
            if (list_has_points($pdo, $have[$key]['id'])) {
                $done['kept'][] = $key;
                continue;
            }
            list_delete($pdo, $userId, $have[$key]['id']);
            $done['off'][] = $key;
        }
    }
    return $done;
}

/**
 * What list_packages_set() did, as the sentences of one toast.
 *
 * Whole sentences each, joined by a space — a fragment cannot be
 * translated (CLAUDE.md, Languages).
 */
function list_packages_message(array $done): string
{
    $names = static fn(array $keys): string => implode(', ', array_map('species_group_label', $keys));
    $parts = [];
    if ($done['on'] !== []) {
        $parts[] = t('Eingeschaltet: %s.', $names($done['on']));
    }
    if ($done['off'] !== []) {
        $parts[] = t('Ausgeschaltet: %s.', $names($done['off']));
    }
    if ($done['kept'] !== []) {
        $parts[] = count($done['kept']) === 1
            ? t('%s trägt noch Funde und bleibt eingeschaltet.', $names($done['kept']))
            : t('%s tragen noch Funde und bleiben eingeschaltet.', $names($done['kept']));
    }
    return $parts === [] ? t('Nichts geändert.') : implode(' ', $parts);
}
