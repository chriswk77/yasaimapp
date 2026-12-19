<?php
/**
 * Tests the gathering lists — an auto list that also takes the finds of
 * the friends who agreed (migration 0217, includes/gather.php).
 *
 *   php tests/gather.php    (from the project directory)
 *
 * WHAT IS TESTED HERE, and why exactly that:
 *
 *   ONLY AN AUTO LIST FED FROM FIXED SPECIES LISTS GATHERS. „The same
 *   list" of another person exists for a package alone; an auto list over
 *   a plain list, over „ohne Liste" or over everything would take what
 *   nobody can name beforehand — a friend's waymarks, his parking spots.
 *
 *   NOTHING HAPPENS BEFORE THE YES. An invited friend is no member: he
 *   sees no point of the list, reaches none, gives none. If that falls,
 *   an invitation is a share nobody agreed to.
 *
 *   THE FILTER DECIDES, FOR EVERYBODY, ON EVERY ROAD. After the yes his
 *   matching finds stand in the list — the ones he has and the ones he
 *   sets, moves or renames later — and only those: outside the outline,
 *   in a plain list or of another group nothing follows. What the window
 *   promised him („so viele deiner Funde") is what the list then holds.
 *
 *   EACH SIDE DECIDES ABOUT ITS OWN FINDS. What the owner ticked says
 *   what a friend may do to the OWNER's finds; what a friend ticked says
 *   what the others — the owner included — may do to HIS. Mixed up, the
 *   owner of a list could rewrite everybody's finds.
 *
 *   THE PEOPLE ARE LOCKED: nobody is added, no group, no filter per
 *   person. Taking out and stepping out stay possible, and both take the
 *   finds out of the list and leave them where they always lay.
 *
 *   EVERY ROAD OUT CLEARS THE LIST: stepping out, being taken out, the
 *   end of the friendship, the list deleted. A find left in a list its
 *   holder no longer sees is the one thing this must never leave behind.
 *
 *   A RECEIVED AUTO LIST OF FINDS SHOWS FINDS — number and find fields —,
 *   which it did not before this was built.
 *
 * Everything created is removed again at the end.
 */

declare(strict_types=1);

if (PHP_SAPI !== 'cli') {
    http_response_code(404);
    exit;
}

require_once __DIR__ . '/../includes/bootstrap.php';
require_once __DIR__ . '/../includes/gather.php';
require_once __DIR__ . '/../includes/joint_lists.php';
require_once __DIR__ . '/../includes/chat.php';
require_once __DIR__ . '/../includes/bucket.php';

$failed = 0;
function check(bool $b, string $what): void
{
    global $failed;
    if ($b) { echo "  ok    $what\n"; } else { $failed++; echo "  FAILED: $what\n"; }
}
function rejected(callable $fn, string $needle = ''): bool
{
    try {
        $fn();
        return false;
    } catch (InvalidArgumentException $e) {
        return $needle === '' || str_contains($e->getMessage(), $needle);
    }
}

if (!gather_ready($pdo)) {
    echo "Migration 0217 (or 0216, 0160) missing — nothing to check.\n";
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

/** The ids of the living points a list holds, sorted. */
$inList = static function (int $listId) use ($pdo): array {
    $stmt = $pdo->prepare('SELECT pl.point_id FROM map_point_lists pl
                             JOIN map_points p ON p.id = pl.point_id AND p.deleted_at IS NULL
                            WHERE pl.list_id = ? ORDER BY pl.point_id');
    $stmt->execute([$listId]);
    return array_map('intval', $stmt->fetchAll(PDO::FETCH_COLUMN));
};
$ids = static function (array $points): array {
    $out = array_map(static fn(array $p): int => (int) $p['id'], $points);
    sort($out);
    return $out;
};
$sorted = static function (array $a): array { sort($a); return $a; };
$friendLines = static function (int $me, int $other) use ($pdo): array {
    return array_column(friend_chat_messages($pdo, $me, $other)['messages'], 'text');
};

// The wood: a square around 50.0 / 8.0. Inside is 50.0x / 8.0x, outside 51.
$wood = [[49.9, 7.9], [49.9, 8.1], [50.1, 8.1], [50.1, 7.9]];

try {
    foreach ([$ben, $carla, $dora] as $who) {
        friendship_request($pdo, $anna, $who);
        $fId = (int) $pdo->query("SELECT id FROM map_friends WHERE from_user_id = $anna AND to_user_id = $who")->fetchColumn();
        friendship_accept($pdo, $who, $fId);
    }

    // Everybody's fixed species lists; Carla has no „Flechten".
    $fungi = $lichens = [];
    foreach ([$anna, $ben, $carla] as $who) {
        $fungi[$who] = list_package_on($pdo, $who, 'fungi');
    }
    $lichens[$anna] = list_package_on($pdo, $anna, 'lichens');
    $lichens[$ben]  = list_package_on($pdo, $ben, 'lichens');
    $annasPlain = list_create($pdo, $anna, ['name' => 'PRUEF Wegmarken', 'color' => '#111111', 'symbol' => 'circle']);
    $bensPlain  = list_create($pdo, $ben, ['name' => 'PRUEF Bens Stellen', 'color' => '#222222', 'symbol' => 'circle']);

    $a1 = point_create($pdo, $anna, ['lat' => 50.01, 'lon' => 8.01, 'title' => 'Boletus edulis', 'lists' => [$fungi[$anna]]]);
    $a2 = point_create($pdo, $anna, ['lat' => 51.00, 'lon' => 8.01, 'title' => 'Amanita muscaria', 'lists' => [$fungi[$anna]]]);
    $b1 = point_create($pdo, $ben, ['lat' => 50.02, 'lon' => 8.02, 'title' => 'Russula vesca', 'lists' => [$fungi[$ben]]]);
    $b2 = point_create($pdo, $ben, ['lat' => 51.00, 'lon' => 8.02, 'title' => 'Lactarius deliciosus', 'lists' => [$fungi[$ben]]]);
    $b3 = point_create($pdo, $ben, ['lat' => 50.03, 'lon' => 8.03, 'title' => 'Parkplatz', 'lists' => [$bensPlain]]);
    $b4 = point_create($pdo, $ben, ['lat' => 50.04, 'lon' => 8.04, 'title' => 'Xanthoria parietina', 'lists' => [$lichens[$ben]]]);
    $c1 = point_create($pdo, $carla, ['lat' => 50.05, 'lon' => 8.05, 'title' => 'Fomes fomentarius', 'lists' => [$fungi[$carla]]]);

    echo "What can gather:\n";
    [$everything] = autolist_create($pdo, $anna, 'PRUEF Alles im Wald', ['sources' => [], 'areas' => [$wood]]);
    [$fromPlain]  = autolist_create($pdo, $anna, 'PRUEF Marken im Wald', ['sources' => [$annasPlain], 'areas' => [$wood]]);
    [$mixed]      = autolist_create($pdo, $anna, 'PRUEF Gemischt', ['sources' => [$fungi[$anna], $annasPlain], 'areas' => [$wood]]);
    [$unfiled]    = autolist_create($pdo, $anna, 'PRUEF Ohne Liste', ['sources' => ['none'], 'areas' => [$wood]]);
    [$list, $n]   = autolist_create($pdo, $anna, 'PRUEF Wald', ['sources' => [$fungi[$anna], $lichens[$anna]], 'areas' => [$wood]]);
    check($n === 1 && $inList($list) === [$a1], 'the auto list holds its owner\'s one find inside the outline');
    foreach ([[$everything, 'no source at all'], [$fromPlain, 'a plain list'], [$mixed, 'a species and a plain list'], [$unfiled, '„ohne Liste"']] as [$id, $what]) {
        check(rejected(fn() => gather_invite($pdo, $anna, $id, [$ben], []), 'Artenlisten'), "an auto list fed from $what cannot gather, and the refusal says why");
        check(gather_overview($pdo, $anna, $id)['possible'] === false && gather_overview($pdo, $anna, $id)['reason'] !== null,
            '… and the window is told so beforehand');
    }
    check(gather_overview($pdo, $anna, $annasPlain) === null, 'a list that is no auto list has nothing to say about gathering');
    $offer = gather_overview($pdo, $anna, $list);
    check($offer['possible'] === true && $offer['active'] === false && $offer['groups'] === ['Pilze', 'Flechten'],
        'an auto list over two fixed species lists can, and names them');
    check(rejected(fn() => gather_invite($pdo, $ben, $list, [$anna], [])), "nobody invites into somebody else's list");
    check(rejected(fn() => gather_invite($pdo, $anna, $list, [], [])), 'nobody invited is no invitation');
    check(rejected(fn() => gather_invite($pdo, $anna, $list, [$ben, 999999999], [])), 'only friends are invited');
    check(rejected(fn() => gather_invite($pdo, $anna, $list, [$ben], ['own_points'])) === false
        && rejected(fn() => gather_invite($pdo, $anna, $list, [$ben], [])),
        'the tick „eigene Punkte" is dropped from an invitation — and the people are locked after the first one');
    // (The line above invited Ben alone; start over with both, the way the test means it.)
    list_share_save($pdo, $anna, $list, []);
    check(gather_container($pdo, $list) === null && gather_overview($pdo, $anna, $list)['possible'] === true,
        'with everybody taken out the gathering is over and can begin anew');

    echo "A plain share comes first, or the gathering — not both:\n";
    list_share_save($pdo, $anna, $list, [['type' => 'friend', 'id' => $dora]]);
    check(rejected(fn() => gather_invite($pdo, $anna, $list, [$ben], []), 'schon geteilt'), 'an auto list shared for looking is not turned into a gathering under its viewers');
    check(gather_overview($pdo, $anna, $list)['possible'] === false, '… and the window says so');
    check(rejected(fn() => list_share_save($pdo, $anna, $list, [['type' => 'friend', 'id' => $dora, 'rights' => ['own_points']]]), 'Autoliste'),
        'nobody is given „eigene Punkte setzen" on an auto list');
    check(list_share_overview($pdo, $anna, $list)['joint_allowed'] === false, '… and the window does not offer it');
    list_share_save($pdo, $anna, $list, []);

    echo "A received auto list of finds shows finds:\n";
    check(list_branch_root($pdo, $list)['is_species'] === true, 'an auto list fed from species lists alone holds finds');
    check(list_branch_root($pdo, $mixed)['is_species'] === false && list_branch_root($pdo, $everything)['is_species'] === false
        && list_branch_root($pdo, $unfiled)['is_species'] === false, 'one that also takes other points does not');
    check(in_array('Bestimmungssicherheit', array_column(list_fields_of_root($pdo, $list), 'name'), true),
        'so its find fields reach whoever receives it');

    echo "The invitation:\n";
    $cId = gather_invite($pdo, $anna, $list, [$ben, $carla], ['title', 'note']);
    check(gather_is($pdo, $cId) && gather_container($pdo, $list) === $cId, 'the invitation makes the list a gathering list');
    $members = container_member_ids($pdo, $cId);
    check($members === [$anna], 'an invited friend is no member yet');
    check(container_points($pdo, $cId, [], $ben) === [] && point_foreign_rights($pdo, $ben, $a1) === null,
        'he sees none of its points and reaches none');
    check(!chat_member($pdo, $ben, $cId), 'and is not in its chat');
    check($inList($list) === [$a1], 'nothing of his is taken');
    $invitations = gather_invitations($pdo, $ben);
    check(count($invitations) === 1 && $invitations[0]['container'] === $cId && $invitations[0]['name'] === 'PRUEF Wald',
        'the invitation waits for him');
    $inv = $invitations[0];
    check($inv['count'] === 2 && count($inv['spots']) === 2, 'it counts his finds the list would take: the fungus and the lichen inside');
    check($inv['others'] === ['PRUEF Carla'] && $inv['owner_id'] === $anna, 'it names who else was asked');
    check($inv['areas'] === [array_map(static fn(array $c): array => [(float) $c[0], (float) $c[1]], $wood)] && $inv['placed'] === true,
        'it carries the outline');
    check(array_column($inv['groups'], 'name') === ['Pilze', 'Flechten'] && array_column($inv['groups'], 'on') === [true, true],
        'and the species lists it takes from');
    check($inv['rights'] === ['title', 'note'], 'what he was given is the proposal for what he gives');
    $carlasInv = gather_invitations($pdo, $carla)[0];
    check($carlasInv['count'] === 1 && array_column($carlasInv['groups'], 'on') === [true, false],
        'whoever has a group switched off is told, and nothing is counted from it');
    check(gather_invitations($pdo, $dora) === [] && gather_invitations($pdo, $anna) === [], 'nobody else has an invitation');
    check($inList($list) === [$a1], 'counting wrote nothing');
    check(in_array('lädt dich ein, in der Autoliste „PRUEF Wald" gemeinsam zu sammeln. Die Einladung steht auf der Karte.', $friendLines($ben, $anna), true),
        'the friend chat tells him');
    $people = gather_overview($pdo, $anna, $list)['people'];
    check(count($people) === 2 && !$people[0]['agreed'] && !$people[1]['agreed'], 'the owner sees both as invited');

    echo "The people are locked:\n";
    $current = [['type' => 'friend', 'id' => $ben, 'rights' => ['title', 'note']], ['type' => 'friend', 'id' => $carla, 'rights' => ['title', 'note']]];
    check(rejected(fn() => list_share_save($pdo, $anna, $list, array_merge($current, [['type' => 'friend', 'id' => $dora]])), 'Personen fest'),
        'nobody is added through the share\'s window');
    $group = group_create($pdo, $anna, 'PRUEF Gruppe');
    check(rejected(fn() => list_share_save($pdo, $anna, $list, array_merge($current, [['type' => 'group', 'id' => $group]])), 'Personen fest'),
        'no working group either');
    check(rejected(fn() => gather_invite($pdo, $anna, $list, [$dora], []), 'Personen'), 'and no second invitation');
    check(rejected(fn() => list_share_save($pdo, $anna, $list, [
        ['type' => 'friend', 'id' => $ben, 'rights' => ['title'], 'filter' => ['terms' => [['type' => 'contains', 'text' => 'x']]]],
        $current[1]]), 'Filter'), 'no filter per person');
    check(rejected(fn() => list_share_save($pdo, $anna, $list, [['type' => 'friend', 'id' => $ben, 'rights' => ['own_points']], $current[1]])),
        'and no „eigene Punkte setzen"');
    list_share_save($pdo, $anna, $list, [['type' => 'friend', 'id' => $ben, 'rights' => ['title']], $current[1]]);
    check(gather_overview($pdo, $anna, $list)['people'][0]['rights'] === ['title'], 'the owner still changes what one may do to her finds');
    check(gather_invitations($pdo, $ben)[0]['rights'] === ['title'], 'the invitation follows');

    echo "The yes:\n";
    check(rejected(fn() => gather_agree($pdo, $dora, $cId, [])), 'nobody agrees who was not asked');
    check(rejected(fn() => gather_agree($pdo, $ben, $cId, ['fly'])), 'an unknown right fails loudly');
    $count = gather_agree($pdo, $ben, $cId, ['note', 'own_points', 'field:Bestimmungssicherheit']);
    check($count === 2, 'the count he was shown is what the list took');
    check($inList($list) === $sorted([$a1, $b1, $b4]), 'his fungus and his lichen inside the outline stand in the list');
    check(!in_array($b2, $inList($list), true) && !in_array($b3, $inList($list), true),
        'not the find outside, not the point in his plain list');
    $lists = static fn(int $pointId): array => array_map('intval', $pdo->query("SELECT list_id FROM map_point_lists WHERE point_id = $pointId ORDER BY list_id")->fetchAll(PDO::FETCH_COLUMN));
    check($lists($b1) === $sorted([$fungi[$ben], $list]), 'the find stays in his own species list — the auto list only gathers');
    check($sorted(container_member_ids($pdo, $cId)) === $sorted([$anna, $ben]), 'now he is a member; Carla, still only asked, is not');
    check(chat_member($pdo, $ben, $cId) && chat_member($pdo, $anna, $cId) && !chat_member($pdo, $carla, $cId), 'the chat is theirs');
    $chat = array_column(chat_messages($pdo, $anna, $cId)['messages'], 'text');
    check(in_array('macht jetzt mit. 2 eigene Funde stehen jetzt in der Liste.', $chat, true), 'and says that he takes part');
    check(gather_invitations($pdo, $ben) === [], 'the invitation is answered');
    check($ids(container_points($pdo, $cId, [], $ben)) === $sorted([$a1, $b1, $b4]), 'he gets every find of the list');
    check($ids(container_points($pdo, $cId, [], $anna)) === $sorted([$a1, $b1, $b4]), 'and so does the owner');
    $buckets = container_bucket_status($pdo, $cId, $ben);
    check(array_sum($buckets['counts']) === 3, 'the bucket counts say the same');
    check(container_points($pdo, $cId, [], $carla) === [] && point_foreign_rights($pdo, $carla, $b1) === null,
        'the one who has not agreed still sees nothing');

    echo "Each side decides about its own finds:\n";
    $onAnnas = point_foreign_rights($pdo, $ben, $a1);
    check($onAnnas !== null && $onAnnas['rights'] === ['title'] && empty($onAnnas['joint']),
        'on the owner\'s find he may what SHE ticked for him');
    $onBens = point_foreign_rights($pdo, $anna, $b1);
    check($onBens !== null && $sorted($onBens['rights']) === $sorted(['note', 'field:Bestimmungssicherheit']),
        'on his find the owner may what HE ticked — not everything, and never „eigene Punkte"');
    check(rejected(fn() => foreign_input_sift($pdo, $b1, $onBens['rights'], ['title' => 'x'])), 'her title change on his find is refused');
    check(foreign_input_sift($pdo, $b1, $onBens['rights'], ['note' => 'gesehen'])['note'] === 'gesehen', 'her note passes');
    check($onBens['visible_lists'] === [$list], 'and she sees it under the gathering list alone, not under his lists at home');
    check(point_foreign_rights($pdo, $anna, $b2) === null && point_foreign_rights($pdo, $anna, $b3) === null,
        'what the filter did not take stays out of her reach');
    gather_own_rights_set($pdo, $ben, $cId, ['title', 'field:*']);
    $onBens = point_foreign_rights($pdo, $anna, $b1);
    check(in_array('title', $onBens['rights'], true) && in_array('field:Bestimmungssicherheit', $onBens['rights'], true)
        && !in_array('note', $onBens['rights'], true), 'he changes it any time; „alle Felder" is spelled out');
    check(rejected(fn() => gather_own_rights_set($pdo, $carla, $cId, ['title'])), 'whoever has not agreed has nothing to give rights on');

    $view = gather_view($pdo, $anna, $cId);
    check(isset($view['rights_by_holder'][$ben]) && in_array('title', $view['rights_by_holder'][$ben], true) && $view['own_rights'] === null,
        'the owner\'s device is told what Ben allows on his finds');
    $bensView = gather_view($pdo, $ben, $cId);
    check($bensView['own_rights'] === ['title', 'field:*'] && $bensView['rights_by_holder'] === [],
        'Ben\'s is told his own ticks as he set them');
    $shares = container_shares($pdo, $cId, $ben);
    check(($shares[0]['gathers'] ?? false) === true && $shares[0]['joint'] === false && $shares[0]['rights'] === ['title'],
        'the share says „gathers", never „joint" — nobody may set a point into it');
    check($shares[0]['lists'][0]['is_species'] === true, 'and that its list holds finds');
    check(!in_array($list, joint_list_ids($pdo, $ben), true), 'it is no list he may file into');

    echo "The filter decides on every road:\n";
    $b5 = point_create($pdo, $ben, ['lat' => 50.06, 'lon' => 8.06, 'title' => 'Hygrocybe conica', 'lists' => [$fungi[$ben]]]);
    check(in_array($b5, $inList($list), true), 'a find he sets tomorrow follows');
    point_update($pdo, $ben, $b2, ['lat' => 50.07, 'lon' => 8.07]);
    check(in_array($b2, $inList($list), true), 'a find moved into the outline follows');
    point_update($pdo, $ben, $b1, ['lat' => 51.5, 'lon' => 8.02]);
    check(!in_array($b1, $inList($list), true) && $lists($b1) === [$fungi[$ben]], 'one moved out of it leaves the list and stays in his species list');
    point_update($pdo, $ben, $b3, ['lists' => [$bensPlain, $fungi[$ben]]]);
    check(in_array($b3, $inList($list), true), 'a point laid into his species list becomes a find of the list');
    point_update($pdo, $ben, $b3, ['lists' => [$bensPlain, $list]]);
    check(!in_array($b3, $inList($list), true), 'and nobody lays one in by hand: taken out of the species list, it is out — though the list was sent along');
    point_update($pdo, $ben, $b5, ['note' => 'am Wegrand', 'lists' => [$fungi[$ben]]]);
    check(in_array($b5, $inList($list), true), 'a save that does not name the gathering list does not take the find out of it');
    $a3 = point_create($pdo, $anna, ['lat' => 50.08, 'lon' => 8.08, 'title' => 'Cladonia fimbriata', 'lists' => [$lichens[$anna]]]);
    check(in_array($a3, $inList($list), true), 'the owner\'s side runs as it always did');
    point_delete($pdo, $ben, $b5);
    check(!in_array($b5, $ids(container_points($pdo, $cId, [], $anna)), true), 'his find in his trash is gone from the list for everybody');

    echo "A third one:\n";
    gather_agree($pdo, $carla, $cId, []);
    check(in_array($c1, $inList($list), true), 'Carla\'s fungus follows her yes');
    $onCarlas = point_foreign_rights($pdo, $ben, $c1);
    check($onCarlas !== null && $onCarlas['rights'] === [], 'Ben sees her find and may change nothing — she ticked nothing');
    $onBensForCarla = point_foreign_rights($pdo, $carla, $b2);
    check($onBensForCarla !== null && in_array('title', $onBensForCarla['rights'], true), 'what Ben allows holds for her as for the owner');
    $lichens[$carla] = list_package_on($pdo, $carla, 'lichens');
    $c2 = point_create($pdo, $carla, ['lat' => 50.09, 'lon' => 8.09, 'title' => 'Peltigera canina', 'lists' => [$lichens[$carla]]]);
    check(in_array($c2, $inList($list), true), 'a group she switches on later feeds the list from then on');

    echo "Stepping out:\n";
    $touched = static fn(int $pointId): string => (string) $pdo->query("SELECT touched_at FROM map_points WHERE id = $pointId")->fetchColumn();
    $before = $touched($b2);
    usleep(20000);
    container_leave($pdo, $ben, $cId);
    check(array_intersect($inList($list), [$b2, $b3, $b4]) === [] && in_array($c1, $inList($list), true),
        'his finds leave the list with him, Carla\'s stay');
    check($lists($b2) === [$fungi[$ben]] && $lists($b4) === [$lichens[$ben]], 'they lie where they always lay — nothing „comes home"');
    check($touched($b2) !== $before, 'and are touched, so his devices learn of it');
    check(!in_array($ben, container_member_ids($pdo, $cId), true) && point_foreign_rights($pdo, $ben, $a1) === null, 'he sees the list no more');
    check(in_array('macht in der gemeinsamen Autoliste „PRUEF Wald" nicht mehr mit. Die eigenen Funde stehen nicht mehr darin.', $friendLines($anna, $ben), true),
        'the owner is told in their friend chat');
    $b6 = point_create($pdo, $ben, ['lat' => 50.011, 'lon' => 8.011, 'title' => 'Mycena pura', 'lists' => [$fungi[$ben]]]);
    check(!in_array($b6, $inList($list), true), 'what he sets afterwards is none of the list\'s business');
    check(rejected(fn() => gather_agree($pdo, $ben, $cId, [])), 'and there is no way back in — the people are locked');

    echo "Taken out by the owner:\n";
    list_share_save($pdo, $anna, $list, []);
    check($inList($list) === $sorted([$a1, $a3]), 'with Carla taken out only the owner\'s finds are left');
    check(gather_container($pdo, $list) === null, 'and with nobody left the gathering is over');
    check(in_array('hat dich aus der gemeinsamen Autoliste „PRUEF Wald" herausgenommen. Deine Funde stehen nicht mehr darin.', $friendLines($carla, $anna), true),
        'Carla is told');

    echo "Saying no:\n";
    $cId = gather_invite($pdo, $anna, $list, [$ben, $carla], []);
    gather_leave($pdo, $carla, $cId);
    check(gather_invitations($pdo, $carla) === [] && gather_is($pdo, $cId), 'her invitation is gone, the gathering stays for the other one');
    check(in_array('möchte in der gemeinsamen Autoliste „PRUEF Wald" nicht mitmachen.', $friendLines($anna, $carla), true), 'the owner is told');
    gather_leave($pdo, $ben, $cId);
    check(gather_container($pdo, $list) === null, 'the last no ends it, and its owner is free to ask anew');

    echo "A block between two who take part:\n";
    $cId = gather_invite($pdo, $anna, $list, [$ben, $carla], []);
    gather_agree($pdo, $ben, $cId, ['title']);
    gather_agree($pdo, $carla, $cId, ['title']);
    check(count(array_intersect($inList($list), [$b2, $b6, $c1])) === 3, 'both are in again, with their finds');
    $seenBy = static fn(int $who): array => $ids(container_points($pdo, $cId, [], $who));
    check(in_array($c1, $seenBy($ben), true) && in_array($b2, $seenBy($carla), true),
        'the two were invited by the owner and see each other\'s finds without being friends');
    friendship_request($pdo, $ben, $carla);
    $bc = (int) $pdo->query("SELECT id FROM map_friends WHERE from_user_id = $ben AND to_user_id = $carla")->fetchColumn();
    friendship_accept($pdo, $carla, $bc);
    $fingerBen  = container_bucket_status($pdo, $cId, $ben)['finger'];
    $fingerAnna = container_bucket_status($pdo, $cId, $anna)['finger'];
    user_block($pdo, $carla, $bc);
    $members = container_member_ids($pdo, $cId);
    check(in_array($ben, $members, true) && in_array($carla, $members, true)
        && count(array_intersect($inList($list), [$b2, $b6, $c1])) === 3,
        'after her block both are still in the list, and their finds are too');
    check(!in_array($c1, $seenBy($ben), true) && array_intersect($seenBy($carla), [$b2, $b6]) === [],
        'but neither is handed the other\'s finds any more');
    check(in_array($a1, $seenBy($ben), true) && in_array($a1, $seenBy($carla), true), 'the owner\'s finds stay in sight for both');
    check(count(array_intersect($seenBy($anna), [$b2, $b6, $c1])) === 3, 'and the owner goes on seeing the finds of both');
    check(point_foreign_rights($pdo, $ben, $c1) === null && point_foreign_rights($pdo, $carla, $b2) === null,
        'a find\'s address does not open it either');
    check(point_foreign_rights($pdo, $anna, $c1) !== null && point_foreign_rights($pdo, $ben, $a1) !== null,
        'for and towards the owner nothing changed');
    if ($fingerBen !== []) {
        check(container_bucket_status($pdo, $cId, $ben)['finger'] !== $fingerBen,
            'his fingerprint moved, so his device fetches the bucket anew and lets go of her finds');
        check(container_bucket_status($pdo, $cId, $anna)['finger'] === $fingerAnna, 'the owner\'s did not');
    }
    user_unblock($pdo, $carla, $ben);
    check(in_array($c1, $seenBy($ben), true) && in_array($b2, $seenBy($carla), true)
        && point_foreign_rights($pdo, $ben, $c1) !== null,
        'the block lifted, they see each other again — as two who take part, friends or not');

    echo "The end of a friendship:\n";
    $fId = (int) $pdo->query("SELECT id FROM map_friends WHERE from_user_id = $anna AND to_user_id = $ben")->fetchColumn();
    friendship_remove($pdo, $ben, $fId);
    check(array_intersect($inList($list), [$b2, $b3, $b4, $b6]) === [] && in_array($c1, $inList($list), true),
        'Ben\'s finds are out of the list, Carla\'s stay');
    check(point_foreign_rights($pdo, $anna, $b2) === null && point_foreign_rights($pdo, $ben, $a1) === null, 'neither reaches the other\'s finds');

    echo "The list deleted:\n";
    $before = $touched($c1);
    usleep(20000);
    list_delete($pdo, $anna, $list);
    check($lists($c1) === [$fungi[$carla]] && $touched($c1) !== $before, 'Carla\'s find loses the filing, is touched, and stays in her species list');
    check(gather_filters_for($pdo, $carla) === [] && container_member_ids($pdo, $cId) === [], 'the share is gone');
    check(in_array('hat die gemeinsame Autoliste „PRUEF Wald" gelöscht. An deinen Funden ändert sich nichts.', $friendLines($carla, $anna), true),
        'and she is told');
    $c3 = point_create($pdo, $carla, ['lat' => 50.012, 'lon' => 8.012, 'title' => 'Trametes versicolor', 'lists' => [$fungi[$carla]]]);
    check($lists($c3) === [$fungi[$carla]], 'a deleted list takes nothing any more');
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
    if (table_exists($pdo, 'map_user_blocks')) {
        $pdo->exec("DELETE FROM map_user_blocks WHERE user_id IN ($idList) OR blocked_user_id IN ($idList)");
    }
    $pdo->exec("DELETE FROM map_container_state WHERE user_id IN ($idList)");
    $pdo->exec("DELETE FROM map_container_lists WHERE user_id IN ($idList)");
    $pdo->exec("DELETE FROM map_container_members WHERE container_id IN (SELECT id FROM map_containers WHERE owner_user_id IN ($idList))");
    $pdo->exec("DELETE FROM map_containers WHERE owner_user_id IN ($idList)");
    $pdo->exec("DELETE FROM map_friends WHERE from_user_id IN ($idList) OR to_user_id IN ($idList)");
    $pdo->exec("DELETE FROM map_group_members WHERE user_id IN ($idList)
                 OR group_id IN (SELECT id FROM map_groups WHERE owner_user_id IN ($idList))");
    $pdo->exec("DELETE FROM map_groups WHERE owner_user_id IN ($idList)");
    $pdo->exec("DELETE FROM map_users WHERE id IN ($idList)");
}

echo $failed === 0 ? "\nAll good.\n" : "\n$failed check(s) failed.\n";
exit($failed === 0 ? 0 : 1);
