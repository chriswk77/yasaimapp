<?php
/**
 * A block takes along everything that rested on the friendship.
 *
 *   php tests/block.php
 *
 * WHAT THIS GUARDS (decided 19.12.2026: „Alles, was man halt so in einer
 * Freundschaft machen kann. Das sollte bei einer Blockade dann mit
 * rausgenommen werden."). Blocking is ending the friendship under one
 * button (friends.php, user_block), and the ending is friendship_remove():
 * it deletes the two from each other's shares, working groups and direct
 * showings. tests/friends.php holds the block itself — who may set it, who
 * may lift it, that nobody can ask again. NOTHING held the other half:
 * that the blocked one really stops seeing what he was given. A block that
 * left one road open would look exactly like one that works, until the
 * wrong person opened a find.
 *
 * So every way a friend is given sight is walked here, in both directions:
 *
 *   - a list shared with the friend himself
 *   - a list shared with a working group he is in
 *   - a list worked in together („gemeinsam bearbeiten")
 *   - a single find shown directly („Direkt geteilt")
 *
 * and after the block the gate every reader asks (point_foreign_rights,
 * point_hint_reaches) answers no for each of them — while the same things
 * given to a THIRD friend stand untouched.
 *
 * AND LIFTING THE BLOCK BRINGS NOTHING BACK: it only lets the two ask each
 * other again. Sight comes from a new friendship and a new share, given
 * knowingly — never from a block taken away.
 *
 * AND THE LIST OF A THIRD PERSON, in which both happen to stand: there
 * nothing ends, the two are HIDDEN from each other (container_hidden_sql()
 * in container.php). Dora's list worked in together is the case here —
 * Ben and Carla both set finds into it, Carla blocks Ben, both stay, Dora
 * goes on seeing the finds of both, and neither is handed the other's:
 * not by the list, not by a find's address, not in the list's trash. The
 * gemeinsame Autoliste, the other such room, stands in tests/gather.php
 * („A block between two who take part").
 *
 * WHAT IS NOT HERE: the finds two owned together split
 * (tests/point_owners_split.php); the conversation goes with the
 * friendship (tests/friend_chat.php).
 */

declare(strict_types=1);

if (PHP_SAPI !== 'cli') {
    http_response_code(404);
    exit;
}

require_once __DIR__ . '/../includes/bootstrap.php';
require_once __DIR__ . '/../includes/data.php';
require_once __DIR__ . '/../includes/friends.php';
require_once __DIR__ . '/../includes/container.php';
require_once __DIR__ . '/../includes/list_shares.php';
require_once __DIR__ . '/../includes/point_hints.php';
require_once __DIR__ . '/../includes/chat.php';
require_once __DIR__ . '/../includes/joint_lists.php';
require_once __DIR__ . '/../includes/bucket.php';

$failed = 0;
function check(bool $b, string $what): void
{
    global $failed;
    if ($b) { echo "  ok    $what\n"; } else { $failed++; echo "  FAILED: $what\n"; }
}

if (!user_blocks_ready($pdo) || !list_shares_ready($pdo) || !friends_ready($pdo)) {
    echo "Migration 0200 (or 0160, 0041) missing — nothing to check.\n";
    exit(1);
}

$accounts = [];
foreach (['pruef-anna', 'pruef-ben', 'pruef-carla', 'pruef-dora'] as $who) {
    $pdo->prepare(
        "INSERT INTO map_users (email, password_hash, first_name, last_name, role, created_at)
         VALUES (?, '', 'PRUEF', ?, 'user', NOW())"
    )->execute([$who . '@pruefung.local', ucfirst(substr($who, 6))]);
    $accounts[$who] = (int) $pdo->lastInsertId();
}
[$anna, $ben, $carla, $dora] = array_values($accounts);

/** May this one see that find — by a list, or because it was shown to him? */
$sees = static function (int $who, int $pointId) use ($pdo): bool {
    return point_foreign_rights($pdo, $who, $pointId) !== null
        || (point_hints_ready($pdo) && point_hint_reaches($pdo, $who, $pointId));
};

try {
    $friendship = [];
    foreach ([[$anna, $ben], [$anna, $carla]] as [$from, $to]) {
        friendship_request($pdo, $from, $to);
        $fId = (int) $pdo->query("SELECT id FROM map_friends WHERE from_user_id = $from AND to_user_id = $to")->fetchColumn();
        friendship_accept($pdo, $to, $fId);
        $friendship[$to] = $fId;
    }

    // What Anna gives: a list for each friend, a list for her group, one
    // to work in together, and a single find shown directly.
    $forFriends = list_create($pdo, $anna, ['name' => 'PRUEF Für Freunde', 'color' => '#111111', 'symbol' => 'circle']);
    $forGroup   = list_create($pdo, $anna, ['name' => 'PRUEF Für die Gruppe', 'color' => '#222222', 'symbol' => 'circle']);
    $together   = list_create($pdo, $anna, ['name' => 'PRUEF Gemeinsam', 'color' => '#333333', 'symbol' => 'circle']);
    $private    = list_create($pdo, $anna, ['name' => 'PRUEF Privat', 'color' => '#444444', 'symbol' => 'circle']);
    $aFriends   = point_create($pdo, $anna, ['lat' => 50.01, 'lon' => 8.01, 'title' => 'PRUEF geteilt', 'lists' => [$forFriends]]);
    $aGroup     = point_create($pdo, $anna, ['lat' => 50.02, 'lon' => 8.02, 'title' => 'PRUEF Gruppe', 'lists' => [$forGroup]]);
    $aTogether  = point_create($pdo, $anna, ['lat' => 50.03, 'lon' => 8.03, 'title' => 'PRUEF gemeinsam', 'lists' => [$together]]);
    $aShown     = point_create($pdo, $anna, ['lat' => 50.04, 'lon' => 8.04, 'title' => 'PRUEF gezeigt', 'lists' => [$private]]);
    $aKept      = point_create($pdo, $anna, ['lat' => 50.05, 'lon' => 8.05, 'title' => 'PRUEF behalten', 'lists' => [$private]]);

    $group = group_create($pdo, $anna, 'PRUEF Gruppe');
    group_add($pdo, $anna, $group, $ben);
    group_add($pdo, $anna, $group, $carla);

    list_share_save($pdo, $anna, $forFriends, [
        ['type' => 'friend', 'id' => $ben,   'rights' => ['title']],
        ['type' => 'friend', 'id' => $carla, 'rights' => ['title']],
    ]);
    list_share_save($pdo, $anna, $forGroup, [['type' => 'group', 'id' => $group, 'rights' => []]]);
    list_share_save($pdo, $anna, $together, [
        ['type' => 'friend', 'id' => $ben,   'rights' => ['own_points', 'title']],
        ['type' => 'friend', 'id' => $carla, 'rights' => ['own_points', 'title']],
    ]);
    $withHints = point_hints_ready($pdo);
    if ($withHints) {
        point_hint_set($pdo, $anna, $aShown, $ben, true);
        point_hint_set($pdo, $anna, $aShown, $carla, true);
    }

    // And what Ben gives her.
    $bens  = list_create($pdo, $ben, ['name' => 'PRUEF Bens Liste', 'color' => '#555555', 'symbol' => 'circle']);
    $bOwn  = point_create($pdo, $ben, ['lat' => 50.06, 'lon' => 8.06, 'title' => 'PRUEF Bens Fund', 'lists' => [$bens]]);
    list_share_save($pdo, $ben, $bens, [['type' => 'friend', 'id' => $anna, 'rights' => ['title']]]);

    echo "While they are friends:\n";
    $given = $withHints ? [$aFriends, $aGroup, $aTogether, $aShown] : [$aFriends, $aGroup, $aTogether];
    foreach ([$ben, $carla] as $who) {
        check(array_filter($given, static fn(int $p): bool => !$sees($who, $p)) === [],
            'a friend sees what he was given — by his own share, the group\'s, the joint list and the showing');
    }
    check(!$sees($ben, $aKept), 'and nothing he was not given');
    check($sees($anna, $bOwn), 'she sees his list as well');

    echo "Blocked:\n";
    user_block($pdo, $anna, $friendship[$ben]);
    check(!$sees($ben, $aFriends), 'the list shared with him is closed to him');
    check(!$sees($ben, $aGroup), 'so is the list shared with her group — he is out of the group');
    check(!$sees($ben, $aTogether), 'and the list they worked in together');
    if ($withHints) {
        check(!$sees($ben, $aShown), 'the find shown to him directly is gone for him');
    }
    check(!$sees($anna, $bOwn), 'the other way round too: his list is closed to her');
    $received = static fn(int $who): array => array_map('intval', array_column(list_shares_received($pdo, $who), 'list'));
    check(array_intersect($received($ben), [$forFriends, $forGroup, $together]) === [] && !in_array($bens, $received($anna), true),
        'neither is offered the other\'s lists any more');

    echo "A third friend:\n";
    check(array_filter($given, static fn(int $p): bool => !$sees($carla, $p)) === [],
        'what she gave to somebody else stands untouched');

    echo "The block lifted:\n";
    user_unblock($pdo, $anna, $ben);
    check(!$sees($ben, $aFriends) && !$sees($ben, $aGroup) && !$sees($ben, $aTogether) && !$sees($ben, $aShown)
        && !$sees($anna, $bOwn),
        'brings nothing back — sight comes from a new friendship and a new share, not from a block taken away');

    echo "In a third person's list:\n";
    $befriend = static function (int $from, int $to) use ($pdo): int {
        friendship_request($pdo, $from, $to);
        $fId = (int) $pdo->query("SELECT id FROM map_friends WHERE from_user_id = $from AND to_user_id = $to")->fetchColumn();
        friendship_accept($pdo, $to, $fId);
        return $fId;
    };
    $befriend($dora, $ben);
    $befriend($dora, $carla);
    $bc    = $befriend($ben, $carla);
    $doras = list_create($pdo, $dora, ['name' => 'PRUEF Brandstellen', 'color' => '#666666', 'symbol' => 'circle']);
    $dOwn  = point_create($pdo, $dora, ['lat' => 50.10, 'lon' => 8.10, 'title' => 'PRUEF Doras Stelle', 'lists' => [$doras]]);
    list_share_save($pdo, $dora, $doras, [
        ['type' => 'friend', 'id' => $ben,   'rights' => ['own_points', 'title']],
        ['type' => 'friend', 'id' => $carla, 'rights' => ['own_points', 'title']],
    ]);
    $room  = (int) list_share_container($pdo, $doras);
    $bSet  = point_create($pdo, $ben,   ['lat' => 50.11, 'lon' => 8.11, 'title' => 'PRUEF Bens Stelle',   'lists' => [$doras]]);
    $cSet  = point_create($pdo, $carla, ['lat' => 50.12, 'lon' => 8.12, 'title' => 'PRUEF Carlas Stelle', 'lists' => [$doras]]);
    $handed = static function (int $who) use ($pdo, $room): array {
        $out = array_map(static fn(array $p): int => (int) $p['id'], container_points($pdo, $room, [], $who));
        sort($out);
        return $out;
    };
    check(in_array($cSet, $handed($ben), true) && in_array($bSet, $handed($carla), true) && $sees($ben, $cSet) && $sees($carla, $bSet),
        'two who work in somebody\'s list see what the other set into it');
    $fingerBen  = container_bucket_status($pdo, $room, $ben)['finger'];
    $fingerDora = container_bucket_status($pdo, $room, $dora)['finger'];

    user_block($pdo, $carla, $bc);
    $members = container_member_ids($pdo, $room);
    check(in_array($ben, $members, true) && in_array($carla, $members, true), 'after her block both are still in the list — it is not theirs to clear');
    check(!in_array($cSet, $handed($ben), true) && !in_array($bSet, $handed($carla), true), 'but neither is handed the other\'s finds');
    check(!$sees($ben, $cSet) && !$sees($carla, $bSet), 'and a find\'s address does not open it either');
    check(in_array($dOwn, $handed($ben), true) && in_array($dOwn, $handed($carla), true) && in_array($bSet, $handed($ben), true),
        'the owner\'s finds and one\'s own stay where they were');
    check(count(array_intersect($handed($dora), [$bSet, $cSet])) === 2 && $sees($dora, $bSet) && $sees($dora, $cSet),
        'the owner goes on seeing the finds of both');
    if ($fingerBen !== []) {
        check(container_bucket_status($pdo, $room, $ben)['finger'] !== $fingerBen,
            'his fingerprint moved, so his device fetches anew and lets go of her finds');
        check(container_bucket_status($pdo, $room, $dora)['finger'] === $fingerDora, 'the owner\'s did not');
    }
    if (joint_trash_ready($pdo)) {
        joint_filing_remove($pdo, $dora, $cSet, [$doras]);
        $inTrash = static fn(int $who): array => array_merge(...array_map(
            static fn(array $l): array => array_column($l['entries'], 'point_id'), joint_trash_lists($pdo, $who)) ?: [[]]);
        check(in_array($cSet, $inTrash($dora), true) && !in_array($cSet, $inTrash($ben), true),
            'her find taken out of the list stands in the list\'s trash for the owner, not for him');
    }
    user_unblock($pdo, $carla, $ben);
    check(in_array($bSet, $handed($carla), true) && $sees($carla, $bSet),
        'here the lifted block does bring the sight back — both stood in the list all along');
} finally {
    $idList = implode(',', $accounts);
    if (friend_chat_ready($pdo)) {
        $pdo->exec("DELETE FROM map_friend_message_state WHERE friendship_id IN
                     (SELECT id FROM map_friends WHERE from_user_id IN ($idList) OR to_user_id IN ($idList))");
        $pdo->exec("DELETE FROM map_friend_messages WHERE user_id IN ($idList)");
    }
    foreach (['map_container_state', 'map_container_messages', 'map_container_left'] as $table) {
        if (table_exists($pdo, $table)) {
            $pdo->exec("DELETE FROM $table WHERE container_id IN (SELECT id FROM map_containers WHERE owner_user_id IN ($idList))");
        }
    }
    $pdo->exec("DELETE FROM map_user_blocks WHERE user_id IN ($idList) OR blocked_user_id IN ($idList)");
    if (table_exists($pdo, 'map_list_trash')) {
        $pdo->exec("DELETE FROM map_list_trash WHERE list_id IN (SELECT id FROM map_lists WHERE user_id IN ($idList))");
    }
    if (point_hints_ready($pdo)) {
        $pdo->exec("DELETE FROM map_point_hints WHERE user_id IN ($idList) OR recipient_id IN ($idList)");
    }
    $pdo->exec("DELETE FROM map_container_state WHERE user_id IN ($idList)");
    $pdo->exec("DELETE FROM map_container_lists WHERE user_id IN ($idList)");
    $pdo->exec("DELETE FROM map_container_members WHERE container_id IN (SELECT id FROM map_containers WHERE owner_user_id IN ($idList))");
    $pdo->exec("DELETE FROM map_containers WHERE owner_user_id IN ($idList)");
    $pdo->exec("DELETE FROM map_friends WHERE from_user_id IN ($idList) OR to_user_id IN ($idList)");
    $pdo->exec("DELETE FROM map_group_members WHERE user_id IN ($idList)
                 OR group_id IN (SELECT id FROM map_groups WHERE owner_user_id IN ($idList))");
    $pdo->exec("DELETE FROM map_groups WHERE owner_user_id IN ($idList)");
    $pdo->exec("DELETE FROM map_points WHERE user_id IN ($idList)");
    $pdo->exec("DELETE FROM map_lists WHERE user_id IN ($idList)");
    $pdo->exec("DELETE FROM map_users WHERE id IN ($idList)");
}

echo $failed === 0 ? "\nAll good.\n" : "\n$failed check(s) failed.\n";
exit($failed === 0 ? 0 : 1);
