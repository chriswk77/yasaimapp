<?php
/**
 * Gathering lists — an auto list that collects the finds of several people
 * (decided 17.12.2026, built as step 6 of the list rebuild; migration
 * 0217). On screen it is the „gemeinsame Autoliste".
 *
 * WHAT IT IS FOR: MAPPING A PLACE TOGETHER. An auto list is a saved filter
 * — „Pilze inside this outline" —, and it used to hold its owner's points
 * alone. As a gathering list it also takes the finds of the friends who
 * were invited and agreed: whatever of theirs passes the SAME filter, out
 * of THEIR OWN species list of the same group. The joint lists of 0110
 * stay what they are, small working lists one sets points into (CLAUDE.md:
 * „never a pool of finds"); this is the pool, without anybody's find
 * leaving his own species list.
 *
 * THE RULES, each one decided on 17.12.2026:
 *
 *   NOBODY LAYS A POINT IN BY HAND. The filter decides alone — for the
 *   owner as it always did (autolists_refresh), for everybody else through
 *   the same two functions: autolists_context() hands them this list's
 *   filter with its sources turned into THEIR lists (gather_filters_for).
 *   So a find follows the list the moment it is set, moved or renamed, on
 *   whatever road it was changed, and no second loop can drift from the
 *   first.
 *
 *   THE SOURCES ARE FIXED SPECIES LISTS, AND ONLY THOSE. „The same list"
 *   of another person is well defined for a package alone — everybody's
 *   „Pilze" is the group fungi (list_packages.php). An auto list fed from
 *   a plain list, from „ohne Liste" or from everything cannot say what it
 *   would take of a friend's, so it cannot gather (gather_sources).
 *
 *   THE FRIEND AGREES ONCE, and until then he sees nothing of the list
 *   and gives nothing into it. He is shown what he agrees to: the filter
 *   in words, the outline on a map, how many of his finds it takes today,
 *   and that tomorrow's follow (gather_invitations).
 *
 *   FILTER AND PEOPLE ARE LOCKED WITH THE INVITATION — another area or
 *   other people is a new list („Es geht ja nichts verloren": the finds
 *   lie with their finders). The filter of an auto list
 *   never could be changed; the people are locked here: single friends
 *   only, no working group (it grows), nobody added later. Whoever agreed
 *   has agreed to THIS area and THESE people. Taking somebody out and
 *   stepping out stay possible — they only ever narrow.
 *
 *   EACH SIDE DECIDES ABOUT ITS OWN FINDS. The owner's row for a friend
 *   says what that friend may do to the OWNER's finds (`rights`, as in
 *   every share). The friend says what the others may do to HIS
 *   (`own_rights`) — one set for everybody else in the list; the
 *   invitation proposes the ticks he was given, and he changes them any
 *   time. DISCARDED: one set per other person on his side too. It is the
 *   exact mirror, but the consent window would carry one table per person
 *   for a case — three and more people with different trust — nobody has
 *   asked for.
 *
 *   LEAVING IS THE DOOR. One's finds vanish from the list and stay where
 *   they always lay. Nothing „comes home", because nothing ever left.
 *
 * NOT A JOINT LIST: `joint` stays 0. That flag means hand filing, the
 * list's own trash, a chat line per change and an heir — none of which
 * fits a list of hundreds of finds nobody files into. The share row
 * carries `gathers` instead, and the few places that must know ask for it
 * by name: who counts as a member (container_member_ids), who may touch
 * what (point_foreign_rights), what the device is told (container_shares).
 *
 * KNOWN LIMITS, named when it was decided: no single find can be kept out
 * inside the area, and the list's chat goes with a deleted list.
 */

declare(strict_types=1);

require_once __DIR__ . '/list_shares.php';
require_once __DIR__ . '/list_packages.php';

/** Migration 0217, and everything a gathering list stands on. The code goes live before it. */
function gather_ready(PDO $pdo): bool
{
    static $ready = null;
    return $ready ??= list_shares_ready($pdo)
        && autolists_ready($pdo)
        && list_packages_ready($pdo)
        && column_exists($pdo, 'map_container_lists', 'gathers')
        && column_exists($pdo, 'map_container_members', 'agreed_at');
}

/**
 * Whether this container's share gathers. NOT REMEMBERED across calls, for
 * the reason list_share_viewer() gives: a request that invites and then
 * delivers must see the new state.
 */
function gather_is(PDO $pdo, int $containerId): bool
{
    if (!gather_ready($pdo)) {
        return false;
    }
    $stmt = $pdo->prepare('SELECT 1 FROM map_container_lists WHERE container_id = ? AND gathers = 1 LIMIT 1');
    $stmt->execute([$containerId]);
    return $stmt->fetchColumn() !== false;
}

/** The container through which this list gathers, or null. */
function gather_container(PDO $pdo, int $listId): ?int
{
    if (!gather_ready($pdo)) {
        return null;
    }
    $stmt = $pdo->prepare(
        'SELECT c.id FROM map_containers c
           JOIN map_container_lists cl ON cl.container_id = c.id AND cl.gathers = 1
          WHERE c.list_id = ? LIMIT 1'
    );
    $stmt->execute([$listId]);
    $id = $stmt->fetchColumn();
    return $id === false ? null : (int) $id;
}

/**
 * The SQL condition that keeps an invited friend out — for the two places
 * that decide who is in a share (container_member_ids, list_share_rows_of).
 * A friend row of a gathering share counts only once he agreed; every
 * other row counts as it always did. '' before the migration.
 */
function gather_agreed_sql(PDO $pdo, string $alias = 'cm'): string
{
    if (!gather_ready($pdo)) {
        return '';
    }
    return " AND ($alias.agreed_at IS NOT NULL OR NOT EXISTS (
                 SELECT 1 FROM map_container_lists gcl
                  WHERE gcl.container_id = $alias.container_id AND gcl.gathers = 1))";
}

// ---------------------------------------------------------------------------
// What a list gathers from
// ---------------------------------------------------------------------------

/**
 * The species groups an auto list is fed from — or the refusal, in words
 * its owner can act on.
 *
 * ONLY LIVING SOURCES COUNT: a source list that was deleted since feeds
 * nothing any more, neither the owner's side nor anybody else's.
 *
 * @return array{owner:int, name:string, filter:array, packages:array<string,int>}
 *         packages: group key → the OWNER's list of that group
 */
function gather_sources(PDO $pdo, int $listId): array
{
    $stmt = $pdo->prepare('SELECT user_id, name, filter FROM map_lists WHERE id = ? AND deleted_at IS NULL');
    $stmt->execute([$listId]);
    $list = $stmt->fetch();
    if ($list === false || $list['filter'] === null) {
        throw new InvalidArgumentException(t('Gemeinsam sammeln kann nur eine Autoliste.'));
    }
    $filter = autolist_filter_read($list['filter']);

    $refusal = t('Gemeinsam sammeln geht nur, wenn die Autoliste aus Artenlisten gefüllt wird, zum Beispiel aus „Pilze". Diese Autoliste nimmt auch andere Punkte. Lege in „Organisieren" eine neue Autoliste an und wähle dort vorher nur die Artenlisten aus.');
    $ids = array_values(array_filter($filter['sources'], 'is_int'));
    if ($ids === [] || count($ids) !== count($filter['sources'])) {
        // No source at all means every point; „ohne Liste" means no species list.
        throw new InvalidArgumentException($refusal);
    }
    $space = implode(',', array_fill(0, count($ids), '?'));
    $stmt  = $pdo->prepare("SELECT id, package FROM map_lists
                             WHERE user_id = ? AND deleted_at IS NULL AND id IN ($space)");
    $stmt->execute(array_merge([(int) $list['user_id']], $ids));
    $packages = [];
    foreach ($stmt->fetchAll() as $row) {
        $key = list_package_clean($row['package']);
        if ($key === null) {
            throw new InvalidArgumentException($refusal);
        }
        $packages[$key] = (int) $row['id'];
    }
    if ($packages === []) {
        throw new InvalidArgumentException($refusal);
    }
    return [
        'owner'    => (int) $list['user_id'],
        'name'     => (string) $list['name'],
        'filter'   => $filter,
        'packages' => $packages,
    ];
}

/**
 * The list's filter as it applies to ANOTHER person: the same conditions,
 * the sources turned into his own species lists of the same groups.
 *
 * WHOEVER HAS NONE OF THE GROUPS SWITCHED ON GETS A SOURCE THAT NOTHING
 * LIES IN (list id 0) — not an empty source list. Empty means „no source
 * condition" to autolist_matches(), and the list would take every point he
 * has, the waymarks included. A group he switches on later feeds the list
 * from then on: he agreed to „Pilze", not to the lists of one day.
 *
 * @param array{filter:array, packages:array<string,int>} $sources gather_sources()
 * @param array<string,int> $mine his packages, group key → list id
 */
function gather_filter_for(array $sources, array $mine): array
{
    $filter = $sources['filter'];
    $own    = [];
    foreach (array_keys($sources['packages']) as $key) {
        if (isset($mine[$key])) {
            $own[] = (int) $mine[$key];
        }
    }
    $filter['sources'] = $own === [] ? [0] : $own;
    return $filter;
}

/** An account's fixed species lists, group key → list id — the light reading, without counts. */
function gather_packages_of(PDO $pdo, int $userId): array
{
    $stmt = $pdo->prepare('SELECT id, package FROM map_lists
                            WHERE user_id = ? AND deleted_at IS NULL AND package IS NOT NULL');
    $stmt->execute([$userId]);
    $out = [];
    foreach ($stmt->fetchAll() as $row) {
        $key = list_package_clean($row['package']);
        if ($key !== null) {
            $out[$key] = (int) $row['id'];
        }
    }
    return $out;
}

/**
 * The gathering lists this user takes part in, each with its filter as it
 * applies to him — for autolists_context(), which treats them like his own
 * auto lists from there on. Runs with every point he saves, so it is one
 * query for the common answer „none".
 *
 * @return array<int, array> list id → filter
 */
function gather_filters_for(PDO $pdo, int $userId): array
{
    if (!gather_ready($pdo)) {
        return [];
    }
    $stmt = $pdo->prepare(
        "SELECT c.list_id
           FROM map_container_members cm
           JOIN map_containers c ON c.id = cm.container_id
           JOIN map_container_lists cl ON cl.container_id = c.id AND cl.gathers = 1
          WHERE cm.type = 'friend' AND cm.target_id = ? AND cm.agreed_at IS NOT NULL
            AND c.list_id IS NOT NULL"
    );
    $stmt->execute([$userId]);
    $lists = array_map('intval', $stmt->fetchAll(PDO::FETCH_COLUMN));
    if ($lists === []) {
        return [];
    }
    $mine = gather_packages_of($pdo, $userId);
    $out  = [];
    foreach ($lists as $listId) {
        try {
            $out[$listId] = gather_filter_for(gather_sources($pdo, $listId), $mine);
        } catch (InvalidArgumentException) {
            /* The list is gone or feeds from nothing any more — then it
               takes nothing of his either. Named with a source nothing
               lies in, so what stood in it is cleared at this pass. */
            $stmt = $pdo->prepare('SELECT filter FROM map_lists WHERE id = ? AND filter IS NOT NULL');
            $stmt->execute([$listId]);
            $raw = $stmt->fetchColumn();
            if ($raw !== false) {
                $out[$listId] = ['sources' => [0]] + autolist_filter_read($raw);
            }
        }
    }
    return $out;
}

/**
 * What the list would take of this user's finds today — counted, nothing
 * written. For the window he agrees in.
 *
 * @return array{count:int, spots:array<array{0:float,1:float}>}
 */
function gather_preview(PDO $pdo, int $userId, int $listId): array
{
    $filter = gather_filter_for(gather_sources($pdo, $listId), gather_packages_of($pdo, $userId));
    // His own auto lists stay out of „the lists a point lies in", as in every pass.
    $base = autolists_context($pdo, $userId);
    $context = [
        'autolists' => [$listId => $filter],
        'autoIds'   => ($base['autoIds'] ?? []) + [$listId => true],
        'branchOf'  => [],
    ];
    foreach ($filter['sources'] as $source) {
        $context['branchOf'][$source] = [$source => true];
    }
    $hits = [];
    $counts = autolists_compute($pdo, $userId, $context, $hits);
    return ['count' => $counts[$listId] ?? 0, 'spots' => $hits[$listId] ?? []];
}

// ---------------------------------------------------------------------------
// Rights
// ---------------------------------------------------------------------------

/**
 * Rights as a gathering list stores them: the keys of „Listen teilen"
 * without `own_points` — nobody sets a point into an auto list.
 */
function gather_rights_clean(PDO $pdo, int $listId, array $rights): array
{
    return array_values(array_diff(list_share_rights_clean($pdo, $listId, $rights), ['own_points']));
}

/**
 * What the OTHERS may do to this participant's finds in the list, spelled
 * out per field like every answer the gates read — or null when he does
 * not take part (then nothing of his is in it to be touched).
 *
 * @return ?string[]
 */
function gather_rights_on(PDO $pdo, int $containerId, int $holderId): ?array
{
    if (!gather_is($pdo, $containerId)) {
        return null;
    }
    $stmt = $pdo->prepare(
        "SELECT own_rights FROM map_container_members
          WHERE container_id = ? AND type = 'friend' AND target_id = ? AND agreed_at IS NOT NULL"
    );
    $stmt->execute([$containerId, $holderId]);
    $raw = $stmt->fetchColumn();
    if ($raw === false) {
        return null;
    }
    $listId = list_share_list($pdo, $containerId);
    $rights = array_values(array_diff(rights_read($raw), ['own_points']));
    return $listId === null ? $rights : list_share_rights_expand($pdo, $listId, $rights);
}

// ---------------------------------------------------------------------------
// The people
// ---------------------------------------------------------------------------

/**
 * Everybody invited into the list, agreed or not — without the owner.
 *
 * @return array<array{id:int, name:string, agreed:bool, since:?string, invited:string, rights:string[], own_rights:string[]}>
 */
function gather_people(PDO $pdo, int $containerId): array
{
    $stmt = $pdo->prepare(
        "SELECT cm.target_id, " . sql_display_name() . " AS name, cm.agreed_at, cm.added_at, cm.rights, cm.own_rights
           FROM map_container_members cm
           JOIN map_users u ON u.id = cm.target_id
          WHERE cm.container_id = ? AND cm.type = 'friend'
          ORDER BY name"
    );
    $stmt->execute([$containerId]);
    return array_map(static fn(array $z): array => [
        'id'         => (int) $z['target_id'],
        'name'       => (string) $z['name'],
        'agreed'     => $z['agreed_at'] !== null,
        'since'      => $z['agreed_at'] === null ? null : (string) $z['agreed_at'],
        'invited'    => (string) $z['added_at'],
        'rights'     => rights_read($z['rights']),
        'own_rights' => rights_read($z['own_rights']),
    ], $stmt->fetchAll());
}

/**
 * What the window „Liste bearbeiten" needs about gathering — null for a
 * list that is no auto list (there is nothing to say then), and before the
 * migration.
 *
 * @return ?array{active:bool, possible:bool, reason:?string, groups:string[], filter_text:string, people:array}
 */
function gather_overview(PDO $pdo, int $ownerId, int $listId): ?array
{
    if (!gather_ready($pdo)) {
        return null;
    }
    $stmt = $pdo->prepare('SELECT filter FROM map_lists WHERE id = ? AND user_id = ? AND deleted_at IS NULL');
    $stmt->execute([$listId, $ownerId]);
    $raw = $stmt->fetchColumn();
    if ($raw === false || $raw === null) {
        return null;
    }
    $containerId = gather_container($pdo, $listId);
    $reason  = null;
    $groups  = [];
    $text    = '';
    try {
        $sources = gather_sources($pdo, $listId);
        $groups  = array_map('species_group_name', array_keys($sources['packages']));
        $text    = gather_filter_words($sources['filter']);
    } catch (InvalidArgumentException $e) {
        $reason = $e->getMessage();
    }
    /* SHARED THE PLAIN WAY ALREADY: the invitation would turn people who
       only look into people whose finds are taken — so the plain share
       ends first, by its owner's own hand. */
    if ($reason === null && $containerId === null) {
        $plain = list_share_container($pdo, $listId);
        if ($plain !== null) {
            $stmt = $pdo->prepare('SELECT COUNT(*) FROM map_container_members WHERE container_id = ?');
            $stmt->execute([$plain]);
            if ((int) $stmt->fetchColumn() > 0) {
                $reason = t('Diese Autoliste ist schon geteilt. Nimm erst alle Haken heraus. Dann kannst du Freunde zum gemeinsamen Sammeln einladen.');
            }
        }
    }
    return [
        'active'      => $containerId !== null,
        'possible'    => $containerId === null && $reason === null,
        'reason'      => $containerId === null ? $reason : null,
        'groups'      => $groups,
        'filter_text' => $text,
        'people'      => $containerId === null ? [] : gather_people($pdo, $containerId),
    ];
}

/** The filter in words — what the list takes. Never empty: no condition is said too. */
function gather_filter_words(array $filter): string
{
    $words = (string) list_share_filter_readable($filter);
    return $words !== '' ? $words : t('ohne weitere Bedingung');
}

// ---------------------------------------------------------------------------
// Invite, agree, step out
// ---------------------------------------------------------------------------

/**
 * Invite friends into an auto list — the step that makes it a gathering
 * list and locks who is in it.
 *
 * ALL AT ONCE, and that is the lock: whoever agrees is shown who else was
 * asked, and nobody joins that circle later.
 *
 * @param int[]    $friendIds
 * @param string[] $rights    what each of them may do to the owner's finds;
 *                            the owner changes it per person afterwards
 * @return int the container
 */
function gather_invite(PDO $pdo, int $ownerId, int $listId, array $friendIds, array $rights): int
{
    if (!gather_ready($pdo)) {
        throw new InvalidArgumentException(t('Gemeinsame Autolisten brauchen die Migration 0217 — sie ist noch nicht eingespielt.'));
    }
    $list = list_share_own_root($pdo, $ownerId, $listId);
    gather_sources($pdo, $listId);   // throws with the reason

    $friendIds = array_values(array_unique(array_filter(array_map('intval', $friendIds), static fn(int $i): bool => $i > 0)));
    if ($friendIds === []) {
        throw new InvalidArgumentException(t('Wähle mindestens einen Freund aus.'));
    }
    if (array_diff($friendIds, friend_ids($pdo, $ownerId)) !== []) {
        throw new InvalidArgumentException(t('Einladen kannst du nur Freunde.'));
    }
    $rights = gather_rights_clean($pdo, $listId, $rights);

    $containerId = list_share_container($pdo, $listId);
    if ($containerId !== null) {
        if (gather_is($pdo, $containerId)) {
            throw new InvalidArgumentException(t('In dieser gemeinsamen Autoliste stehen die Personen fest. Für andere Personen legst du eine neue Autoliste an.'));
        }
        $stmt = $pdo->prepare('SELECT COUNT(*) FROM map_container_members WHERE container_id = ?');
        $stmt->execute([$containerId]);
        if ((int) $stmt->fetchColumn() > 0) {
            throw new InvalidArgumentException(t('Diese Autoliste ist schon geteilt. Nimm erst alle Haken heraus. Dann kannst du Freunde zum gemeinsamen Sammeln einladen.'));
        }
    } else {
        $containerId = list_share_container_create($pdo, $ownerId, $listId, (string) $list['name']);
    }

    $pdo->prepare('UPDATE map_container_lists SET gathers = 1 WHERE container_id = ?')->execute([$containerId]);
    $insert = $pdo->prepare(
        "INSERT INTO map_container_members (container_id, type, target_id, rights, filter, agreed_at, own_rights)
         VALUES (?, 'friend', ?, ?, NULL, NULL, NULL)"
    );
    require_once __DIR__ . '/chat.php';
    foreach ($friendIds as $friendId) {
        $insert->execute([$containerId, $friendId, $rights === [] ? null : json_encode($rights, JSON_UNESCAPED_UNICODE)]);
        // A departure from an earlier round is lifted — he is asked anew.
        if (container_left_ready($pdo)) {
            $pdo->prepare('DELETE FROM map_container_left WHERE container_id = ? AND user_id = ?')
                ->execute([$containerId, $friendId]);
        }
        friend_chat_note($pdo, $ownerId, $friendId,
            t('lädt dich ein, in der Autoliste „%s" gemeinsam zu sammeln. Die Einladung steht auf der Karte.', (string) $list['name']));
    }
    return $containerId;
}

/**
 * How many invitations wait for this user — ONE cheap query, for the map's
 * start data and the administration's overview. The invitations themselves
 * (gather_invitations) count his matching finds, a pass over all his
 * points; that is asked for only when this says there is one, so the map
 * loads as fast as ever for everybody who is not invited anywhere.
 */
function gather_invitations_waiting(PDO $pdo, int $userId): int
{
    if (!gather_ready($pdo)) {
        return 0;
    }
    $stmt = $pdo->prepare(
        "SELECT COUNT(*)
           FROM map_container_members cm
           JOIN map_containers c ON c.id = cm.container_id
           JOIN map_container_lists cl ON cl.container_id = c.id AND cl.gathers = 1
           JOIN map_lists l ON l.id = c.list_id AND l.deleted_at IS NULL AND l.filter IS NOT NULL
          WHERE cm.type = 'friend' AND cm.target_id = ? AND cm.agreed_at IS NULL"
    );
    $stmt->execute([$userId]);
    return (int) $stmt->fetchColumn();
}

/**
 * The invitations waiting for this user, each with everything he has to
 * see before he says yes.
 *
 * THE COUNT AND THE SPOTS ARE HIS OWN FINDS — what the list would take
 * today. The spots are capped for the picture; the count is whole.
 *
 * @return array[]
 */
function gather_invitations(PDO $pdo, int $userId): array
{
    if (!gather_ready($pdo)) {
        return [];
    }
    $stmt = $pdo->prepare(
        "SELECT c.id AS container, c.list_id, c.owner_user_id, cm.rights
           FROM map_container_members cm
           JOIN map_containers c ON c.id = cm.container_id
           JOIN map_container_lists cl ON cl.container_id = c.id AND cl.gathers = 1
           JOIN map_lists l ON l.id = c.list_id AND l.deleted_at IS NULL AND l.filter IS NOT NULL
          WHERE cm.type = 'friend' AND cm.target_id = ? AND cm.agreed_at IS NULL
          ORDER BY cm.added_at"
    );
    $stmt->execute([$userId]);
    $mine = gather_packages_of($pdo, $userId);
    require_once __DIR__ . '/joint_lists.php';

    $out = [];
    foreach ($stmt->fetchAll() as $row) {
        $containerId = (int) $row['container'];
        $listId      = (int) $row['list_id'];
        try {
            $sources = gather_sources($pdo, $listId);
        } catch (InvalidArgumentException) {
            continue;   // its sources are gone — there is nothing to agree to
        }
        $preview = gather_preview($pdo, $userId, $listId);
        $others  = [];
        foreach (gather_people($pdo, $containerId) as $p) {
            if ($p['id'] !== $userId) {
                $others[] = $p['name'];
            }
        }
        $groups = [];
        foreach (array_keys($sources['packages']) as $key) {
            $groups[] = ['key' => $key, 'name' => species_group_name($key), 'on' => isset($mine[$key])];
        }
        $out[] = [
            'container'   => $containerId,
            'list'        => $listId,
            'name'        => $sources['name'],
            'owner'       => joint_user_name($pdo, (int) $row['owner_user_id']),
            'owner_id'    => (int) $row['owner_user_id'],
            'others'      => $others,
            'groups'      => $groups,
            'filter_text' => gather_filter_words($sources['filter']),
            'areas'       => $sources['filter']['areas'],
            'placed'      => $sources['filter']['areas'] !== [] || $sources['filter']['regions'] !== []
                || $sources['filter']['municipalities'] !== [] || $sources['filter']['mtb'] !== [],
            'count'       => $preview['count'],
            'spots'       => array_slice($preview['spots'], 0, 400),
            // The ticks he was given — the proposal for what he gives back.
            'rights'      => rights_read($row['rights']),
            'fields'      => array_column(list_fields_of_root($pdo, $listId), 'name'),
        ];
    }
    return $out;
}

/**
 * The invited friend says yes: from now on the list takes his finds, and
 * he sees it.
 *
 * @param string[] $ownRights what the others may do to HIS finds
 * @return int how many of his finds the list holds now
 */
function gather_agree(PDO $pdo, int $userId, int $containerId, array $ownRights): int
{
    $listId = gather_is($pdo, $containerId) ? list_share_list($pdo, $containerId) : null;
    $stmt = $pdo->prepare(
        "SELECT agreed_at FROM map_container_members
          WHERE container_id = ? AND type = 'friend' AND target_id = ?"
    );
    $stmt->execute([$containerId, $userId]);
    $row = $stmt->fetch();
    if ($listId === null || $row === false) {
        throw new InvalidArgumentException(t('Diese Einladung gibt es nicht mehr.'));
    }
    gather_sources($pdo, $listId);   // a list that can no longer gather is not agreed to

    $rights = gather_rights_clean($pdo, $listId, $ownRights);
    $pdo->prepare(
        "UPDATE map_container_members SET agreed_at = COALESCE(agreed_at, NOW()), own_rights = ?
          WHERE container_id = ? AND type = 'friend' AND target_id = ?"
    )->execute([$rights === [] ? null : json_encode($rights, JSON_UNESCAPED_UNICODE), $containerId, $userId]);

    $counts = autolists_compute($pdo, $userId);
    if ($row['agreed_at'] === null) {
        require_once __DIR__ . '/joint_lists.php';
        $n = $counts[$listId] ?? 0;
        joint_note($pdo, $userId, match (true) {
            $n === 0 => t('macht jetzt mit. Im Moment passt noch kein eigener Fund zum Filter.'),
            $n === 1 => t('macht jetzt mit. Ein eigener Fund steht jetzt in der Liste.'),
            default  => t('macht jetzt mit. %d eigene Funde stehen jetzt in der Liste.', $n),
        }, [$containerId]);
    }
    return $counts[$listId] ?? 0;
}

/** A participant changes what the others may do to his finds. */
function gather_own_rights_set(PDO $pdo, int $userId, int $containerId, array $ownRights): array
{
    $listId = gather_is($pdo, $containerId) ? list_share_list($pdo, $containerId) : null;
    $rights = $listId === null ? [] : gather_rights_clean($pdo, $listId, $ownRights);
    $stmt = $pdo->prepare(
        "UPDATE map_container_members SET own_rights = ?
          WHERE container_id = ? AND type = 'friend' AND target_id = ? AND agreed_at IS NOT NULL"
    );
    $stmt->execute([$rights === [] ? null : json_encode($rights, JSON_UNESCAPED_UNICODE), $containerId, $userId]);
    if ($listId === null || gather_rights_on($pdo, $containerId, $userId) === null) {
        throw new InvalidArgumentException(t('Du machst in dieser Liste nicht mit.'));
    }
    return $rights;
}

/**
 * Step out — or say no to the invitation; both are the same row going.
 *
 * His finds leave the list with him (gather_sweep, through the cleaner
 * every departure runs), and the owner is told in their friend chat: the
 * list's own chat he may never have been in, and it ends with the last
 * one who goes.
 */
function gather_leave(PDO $pdo, int $userId, int $containerId): void
{
    $stmt = $pdo->prepare(
        "SELECT cm.agreed_at, c.owner_user_id, c.list_id
           FROM map_container_members cm
           JOIN map_containers c ON c.id = cm.container_id
          WHERE cm.container_id = ? AND cm.type = 'friend' AND cm.target_id = ?"
    );
    $stmt->execute([$containerId, $userId]);
    $row = $stmt->fetch();
    if ($row === false || !gather_is($pdo, $containerId)) {
        throw new InvalidArgumentException(t('Du bist in dieser Liste nicht dabei.'));
    }
    $name = list_share_path($pdo, (int) $row['list_id']);

    $pdo->prepare("DELETE FROM map_container_members WHERE container_id = ? AND type = 'friend' AND target_id = ?")
        ->execute([$containerId, $userId]);

    require_once __DIR__ . '/chat.php';
    require_once __DIR__ . '/joint_lists.php';
    if ($row['agreed_at'] !== null) {
        $text = t('macht in der gemeinsamen Autoliste „%s" nicht mehr mit. Die eigenen Funde stehen nicht mehr darin.', $name);
        // The others in the list read it there — while the list still has a chat.
        joint_note($pdo, $userId, t('macht nicht mehr mit. Die eigenen Funde stehen nicht mehr in der Liste.'), [$containerId]);
    } else {
        $text = t('möchte in der gemeinsamen Autoliste „%s" nicht mitmachen.', $name);
    }
    friend_chat_note($pdo, $userId, (int) $row['owner_user_id'], $text);

    container_cleanup($pdo);
}

/**
 * The owner took people out (list_share_save) — each of them is told, in
 * their friend chat, in the owner's name.
 *
 * @param array<int,bool> $gone user id → whether he had agreed
 */
function gather_removed_note(PDO $pdo, int $ownerId, int $listId, array $gone): void
{
    require_once __DIR__ . '/chat.php';
    $name = list_share_path($pdo, $listId);
    foreach ($gone as $userId => $agreed) {
        friend_chat_note($pdo, $ownerId, (int) $userId, $agreed
            ? t('hat dich aus der gemeinsamen Autoliste „%s" herausgenommen. Deine Funde stehen nicht mehr darin.', $name)
            : t('hat die Einladung zur gemeinsamen Autoliste „%s" zurückgenommen.', $name));
    }
}

/**
 * The owner deletes the list: the gathering ends for everybody, the others
 * are told, and their finds lose the filing — nothing else, they lie in
 * their own species lists as before. Called by list_delete() BEFORE its
 * own work; the chat goes with the list (a limit named when this was
 * decided).
 */
function gather_end(PDO $pdo, int $ownerId, int $listId): void
{
    $containerId = gather_container($pdo, $listId);
    if ($containerId === null) {
        return;
    }
    require_once __DIR__ . '/chat.php';
    $name = list_share_path($pdo, $listId);
    foreach (gather_people($pdo, $containerId) as $p) {
        friend_chat_note($pdo, $ownerId, $p['id'], $p['agreed']
            ? t('hat die gemeinsame Autoliste „%s" gelöscht. An deinen Funden ändert sich nichts.', $name)
            : t('hat die Einladung zur gemeinsamen Autoliste „%s" zurückgenommen.', $name));
    }
    list_share_end($pdo, $containerId);
    gather_sweep($pdo);
}

/**
 * Put the gathered rows right — across ALL auto lists, like the cleaner it
 * is called from (container_cleanup): membership ends in many places, and
 * one pass restores the whole instead of each place computing its part.
 *
 * TWO THINGS: a gathering share nobody is left in ends, so its owner is
 * not locked into a circle of nobody; and a point in an auto list whose
 * holder is neither the list's owner nor somebody who agreed loses that
 * filing. The points are touched, because the filing is all a device
 * knows a list by (the reasoning stands in list_delete()).
 *
 * @return int filings removed
 */
function gather_sweep(PDO $pdo): int
{
    if (!gather_ready($pdo)) {
        return 0;
    }
    $empty = $pdo->query(
        'SELECT cl.container_id FROM map_container_lists cl
          WHERE cl.gathers = 1
            AND NOT EXISTS (SELECT 1 FROM map_container_members cm WHERE cm.container_id = cl.container_id)'
    )->fetchAll(PDO::FETCH_COLUMN);
    foreach ($empty as $containerId) {
        list_share_end($pdo, (int) $containerId);
    }

    $stray = $pdo->query(
        "SELECT pl.point_id, pl.list_id
           FROM map_point_lists pl
           JOIN map_lists l  ON l.id = pl.list_id AND l.filter IS NOT NULL
           JOIN map_points p ON p.id = pl.point_id AND p.user_id <> l.user_id
          WHERE NOT EXISTS (
                SELECT 1 FROM map_containers c
                  JOIN map_container_lists cl ON cl.container_id = c.id AND cl.gathers = 1
                  JOIN map_container_members cm ON cm.container_id = c.id AND cm.type = 'friend'
                                               AND cm.target_id = p.user_id AND cm.agreed_at IS NOT NULL
                 WHERE c.list_id = l.id)"
    )->fetchAll();
    if ($stray === []) {
        return 0;
    }
    $delete = $pdo->prepare('DELETE FROM map_point_lists WHERE point_id = ? AND list_id = ?');
    $points = [];
    foreach ($stray as $row) {
        $delete->execute([(int) $row['point_id'], (int) $row['list_id']]);
        $points[(int) $row['point_id']] = true;
    }
    if (column_exists($pdo, 'map_points', 'touched_at')) {
        foreach (array_chunk(array_keys($points), 500) as $chunk) {
            $space = implode(',', array_fill(0, count($chunk), '?'));
            $pdo->prepare("UPDATE map_points SET touched_at = CURRENT_TIMESTAMP(6) WHERE id IN ($space)")
                ->execute($chunk);
        }
    }
    return count($stray);
}

// ---------------------------------------------------------------------------
// What a participant's device is told
// ---------------------------------------------------------------------------

/**
 * A gathering share from the side of the one asking: who is in it, what
 * each one allows on his finds, and — for a friend who takes part — what
 * he himself allows. null for every other share.
 *
 * `rights_by_holder` IS HOW THE DEVICE LEARNS THAT RIGHTS DIFFER BY WHOSE
 * FIND IT IS: the share's own `rights` keep answering for the owner's
 * finds, as in every share; a find of anybody else in the list is
 * answered here (sharedRights in assets/js/findrights.js).
 *
 * @return ?array{people:array, rights_by_holder:array<int,string[]>, own_rights:?string[], fields:string[]}
 */
function gather_view(PDO $pdo, int $viewerId, int $containerId): ?array
{
    if (!gather_is($pdo, $containerId)) {
        return null;
    }
    $listId = list_share_list($pdo, $containerId);
    $people = [];
    $byHolder = [];
    $own = null;
    foreach (gather_people($pdo, $containerId) as $p) {
        $people[] = ['id' => $p['id'], 'name' => $p['name'], 'agreed' => $p['agreed']];
        if (!$p['agreed']) {
            continue;
        }
        $rights = array_values(array_diff($p['own_rights'], ['own_points']));
        if ($p['id'] === $viewerId) {
            $own = $rights;
        } else {
            $byHolder[$p['id']] = $listId === null ? $rights : list_share_rights_expand($pdo, $listId, $rights);
        }
    }
    return [
        'people'           => $people,
        'rights_by_holder' => $byHolder,
        'own_rights'       => $own,
        // The find fields of the list — one tick each where a participant sets his rights.
        'fields'           => $listId === null ? [] : array_column(list_fields_of_root($pdo, $listId), 'name'),
    ];
}
