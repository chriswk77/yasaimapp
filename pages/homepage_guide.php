<?php
/**
 * The guide for connecting a homepage — as a Markdown file to save
 * (Einstellungen → Homepage, 01.01.2027: „vielleicht eine MD zum
 * Downloaden, wie wir das schon beim Mikroskopieren haben"). The text is
 * includes/homepage_guide.txt; why it is a .txt and goes out through a
 * page: pages/microscope_guide.php.
 */

declare(strict_types=1);

require_once __DIR__ . '/../includes/bootstrap.php';
require_once __DIR__ . '/../includes/homepage_package.php';

login_required();

$text = homepage_guide();

header('Content-Type: text/markdown; charset=utf-8');
header('Content-Disposition: attachment; filename="YASAIMAPP-Homepage-Anleitung.md"');
header('Content-Length: ' . strlen($text));
header('Cache-Control: no-cache');
echo $text;
