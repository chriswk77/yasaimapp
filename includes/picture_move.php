<?php
/**
 * PICTURES INTO ANOTHER FIND (03.12.2026: „Ich habe jetzt eine ganze Serie
 * an Sporenbildern auf die falsche Art gelegt … locker 40, 50 Bilder, die
 * jetzt einzeln rauszunehmen und umzubetten ist sehr mühsam. Vor allem
 * müsste ich für jeden dann ja manuell wieder Maßstab und Medium setzen").
 *
 * A MOVE, NOT A COPY AND A DELETE: the row keeps its id and only changes
 * its find. So everything that lives on the picture goes with it as it is
 * — name, scale, medium, measures, edits, the foreign edits beside it, the
 * preview kept on the server — and nothing has to be set again. What
 * follows from the find is derived anyway and follows by itself: the
 * name and folder in the cloud (cloud_names.php — both finds are marked
 * due, the file wanders into the new find's folder and both rows are
 * numbered anew), the gallery's order (the moved pictures go to the end
 * of the new row, in the order they stood in).
 *
 * THE BOUNDS, chosen with the maintainer when it was asked for:
 *   - ONE'S OWN PICTURES, FROM ONE'S OWN FIND INTO ONE'S OWN FIND. A
 *     find with co-owners has copies of its pictures in other clouds
 *     (map_cloud_copies) and a circle that saw the picture where it was —
 *     moving out of it, or into another circle, is the question of whose
 *     what is, and this tool is for tidying one's own series.
 *   - NOT FROM A PLATE: a picture laid out on one of the old find's plates
 *     stays where it is and is named, so no plate loses a cell unnoticed
 *     („ablehnen und nennen"). Whoever wants it moved takes it off the
 *     plate first.
 *   - Voucher photos and cloud recordings alike — pictures are pictures.
 * Refused pictures are named with their reason; the others move. One
 * transaction for the rows, so a move is whole or nothing.
 */

declare(strict_types=1);

require_once __DIR__ . '/photos.php';
require_once __DIR__ . '/point_owners.php';

/** The most pictures one move takes — a long series is some fifty. */
const PICTURE_MOVE_MAX = 500;

/**
 * Why a find cannot give or take pictures in a move, or '' where it can.
 * Held by the user, not in the trash where it is to take them, and
 * nobody else in its circle.
 */
function picture_move_point_problem(PDO $pdo, int $userId, int $pointId, bool $target): string
{
    $stmt = $pdo->prepare('SELECT user_id, deleted_at FROM map_points WHERE id = ? LIMIT 1');
    $stmt->execute([$pointId]);
    $row = $stmt->fetch();
    if ($row === false || (int) $row['user_id'] !== $userId) {
        return t('Bilder lassen sich nur zwischen deinen eigenen Funden verschieben.');
    }
    if ($target && $row['deleted_at'] !== null) {
        return t('Dieser Fund liegt im Papierkorb.');
    }
    if (count(point_owner_circle($pdo, $pointId)) > 1) {
        return $target
            ? t('Dieser Fund gehört dir mit anderen zusammen. Dorthin lassen sich keine Bilder verschieben.')
            : t('Dieser Fund gehört dir mit anderen zusammen. Seine Bilder lassen sich nicht verschieben.');
    }
    return '';
}

/**
 * The picture keys laid out on the find's plates — „photo:63", „cloud:12".
 * A key is found by its quoted spelling in the layout, so „cloud:12" never
 * matches „cloud:120".
 *
 * @param list<string> $keys
 * @return array<string, true>
 */
function picture_move_on_plates(PDO $pdo, int $pointId, array $keys): array
{
    if ($keys === [] || !table_exists($pdo, 'map_plates')) {
        return [];
    }
    $stmt = $pdo->prepare('SELECT layout FROM map_plates WHERE point_id = ?');
    $stmt->execute([$pointId]);
    $layouts = implode("\n", array_map('strval', $stmt->fetchAll(PDO::FETCH_COLUMN)));
    $on = [];
    foreach ($keys as $key) {
        if (str_contains($layouts, '"' . $key . '"')) {
            $on[$key] = true;
        }
    }
    return $on;
}

/**
 * Move pictures from one find into another.
 *
 * @param list<string> $keys  „photo:<id>" / „cloud:<id>"
 * @return array{moved: list<string>, refused: list<array{key: string, reason: string}>}
 * @throws InvalidArgumentException with a sentence for the user where the
 *         move as a whole cannot be done (the finds themselves)
 */
function pictures_move(PDO $pdo, int $userId, int $from, int $to, array $keys): array
{
    if ($from <= 0 || $to <= 0 || $from === $to) {
        throw new InvalidArgumentException(t('Wähle einen anderen Fund als Ziel.'));
    }
    $keys = array_values(array_unique(array_filter($keys,
        static fn($k): bool => is_string($k) && preg_match('/^(photo|cloud):[1-9]\d*$/', $k) === 1)));
    if ($keys === []) {
        throw new InvalidArgumentException(t('Keine Bilder ausgewählt.'));
    }
    if (count($keys) > PICTURE_MOVE_MAX) {
        throw new InvalidArgumentException(t('Höchstens %d Bilder auf einmal.', PICTURE_MOVE_MAX));
    }
    foreach ([[$from, false], [$to, true]] as [$pointId, $target]) {
        $problem = picture_move_point_problem($pdo, $userId, $pointId, $target);
        if ($problem !== '') {
            throw new InvalidArgumentException($problem);
        }
    }

    // The rows as they stand: on the old find, the user's own, in the gallery's order.
    $cloud = table_exists($pdo, 'map_cloud_files');
    $rows = [];
    foreach (['photo' => 'map_photos', 'cloud' => 'map_cloud_files'] as $kind => $table) {
        if ($kind === 'cloud' && !$cloud) {
            continue;
        }
        $order = column_exists($pdo, $table, 'sort_order') ? 'sort_order' : '0';
        $stmt = $pdo->prepare("SELECT id, user_id, $order AS sort_order FROM $table WHERE point_id = ?");
        $stmt->execute([$from]);
        foreach ($stmt as $r) {
            $rows[$kind . ':' . (int) $r['id']] = ['kind' => $kind, 'id' => (int) $r['id'],
                'user_id' => (int) $r['user_id'], 'order' => (int) $r['sort_order']];
        }
    }
    $onPlates = picture_move_on_plates($pdo, $from, $keys);

    $moving = [];
    $refused = [];
    foreach ($keys as $key) {
        $row = $rows[$key] ?? null;
        if ($row === null) {
            $refused[] = ['key' => $key, 'reason' => t('Das Bild gehört nicht mehr zu diesem Fund.')];
        } elseif ($row['user_id'] !== $userId) {
            $refused[] = ['key' => $key, 'reason' => t('Das Bild hat jemand anderes aufgenommen.')];
        } elseif (isset($onPlates[$key])) {
            $refused[] = ['key' => $key, 'reason' => t('Das Bild liegt auf einer Tafel dieses Funds.')];
        } else {
            $moving[] = $row;
        }
    }
    if ($moving === []) {
        return ['moved' => [], 'refused' => $refused];
    }
    // In the order they stood: the gallery's tie-break, the photo before the recording, then the id.
    usort($moving, static fn(array $a, array $b): int =>
        [$a['order'], $a['kind'] === 'cloud', $a['id']] <=> [$b['order'], $b['kind'] === 'cloud', $b['id']]);

    $next = photo_next_sort_order($pdo, $to);
    $pdo->beginTransaction();
    try {
        foreach ($moving as $i => $row) {
            $table = $row['kind'] === 'photo' ? 'map_photos' : 'map_cloud_files';
            $sort = column_exists($pdo, $table, 'sort_order') ? ', sort_order = ?' : '';
            $args = $sort === '' ? [$to, $row['id'], $from, $userId] : [$to, min(65535, $next + $i), $row['id'], $from, $userId];
            $pdo->prepare("UPDATE $table SET point_id = ?$sort WHERE id = ? AND point_id = ? AND user_id = ?")
                ->execute($args);
        }
        $pdo->commit();
    } catch (Throwable $e) {
        $pdo->rollBack();
        throw $e;
    }

    // Both finds changed for every device that holds them, and both rows of names in the cloud.
    require_once __DIR__ . '/cloud_names.php';
    foreach ([$from, $to] as $pointId) {
        photo_point_touched($pdo, $pointId);
        cloud_names_touch($pdo, $pointId);
    }
    return [
        'moved' => array_map(static fn(array $r): string => $r['kind'] . ':' . $r['id'], $moving),
        'refused' => $refused,
    ];
}
