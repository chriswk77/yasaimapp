<?php
/**
 * SEVERAL FILES AS ONE ZIP, written straight into the answer.
 *
 * WHY OUR OWN AND NOT ZipArchive (18.12.2026, for „Alle Fotos
 * herunterladen": „Kannst du sie als ZIP zum Beispiel downloadbar machen?
 * Oder müssen wir da was zusätzlich installieren?"). ZipArchive is a PHP
 * extension a host may or may not carry, and it builds the archive as a
 * file first. What is packed here are JPEGs, which no zip can make smaller
 * — so the plainest form of the format does: every file STORED, not
 * compressed. That is a header, the bytes, and a directory at the end;
 * crc32 comes with PHP itself. Nothing to install, nothing held in memory
 * but one file's checksum, and the size of the whole is known before the
 * first byte, so the browser shows a real progress.
 *
 * Names in UTF-8 (flag bit 11), which every current unzipper reads —
 * „Röhrling" stays „Röhrling". Up to 4 GB and 65,535 files: the classic
 * format's limits, far beyond a few dozen photos.
 */

declare(strict_types=1);

/**
 * Send the files as one zip, with the headers for a download.
 *
 * @param array<string, string> $files  the name inside the zip => the path on this server
 */
function zip_stream(string $downloadName, array $files): void
{
    $entries = [];
    $offset = 0;
    foreach ($files as $name => $path) {
        if (!is_file($path)) {
            continue;
        }
        $size = (int) filesize($path);
        $crc = (int) hexdec((string) hash_file('crc32b', $path));
        [$time, $date] = zip_dos_time((int) filemtime($path));
        $name = (string) $name;
        $entries[] = compact('name', 'path', 'size', 'crc', 'time', 'date', 'offset');
        $offset += 30 + strlen($name) + $size;
    }
    $directory = 0;
    foreach ($entries as $e) {
        $directory += 46 + strlen($e['name']);
    }

    header('Content-Type: application/zip');
    header('Content-Disposition: attachment; filename="' . str_replace('"', '', $downloadName) . '"; filename*=UTF-8\'\'' . rawurlencode($downloadName));
    header('Content-Length: ' . ($offset + $directory + 22));
    header('Cache-Control: no-store');

    foreach ($entries as $e) {
        echo pack('VvvvvvVVVvv', 0x04034b50, 20, 0x0800, 0, $e['time'], $e['date'],
                  $e['crc'], $e['size'], $e['size'], strlen($e['name']), 0), $e['name'];
        readfile($e['path']);
    }
    foreach ($entries as $e) {
        echo pack('VvvvvvvVVVvvvvvVV', 0x02014b50, 20, 20, 0x0800, 0, $e['time'], $e['date'],
                  $e['crc'], $e['size'], $e['size'], strlen($e['name']), 0, 0, 0, 0, 0, $e['offset']), $e['name'];
    }
    echo pack('VvvvvVVv', 0x06054b50, 0, 0, count($entries), count($entries), $directory, $offset, 0);
}

/** A moment as the two 16-bit words the zip format writes (from 1980 on). @return array{int, int} */
function zip_dos_time(int $stamp): array
{
    $d = getdate(max($stamp, 315532800));
    return [($d['hours'] << 11) | ($d['minutes'] << 5) | intdiv($d['seconds'], 2),
            (($d['year'] - 1980) << 9) | ($d['mon'] << 5) | $d['mday']];
}
