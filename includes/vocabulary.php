<?php
/**
 * The microscope's words, shown international — the server's half of
 * assets/js/vocabulary.js, which says what and why (23.11.2026). A
 * DELIBERATE TWIN: the find report is written here and cannot call the
 * browser. tests/vocabulary.php holds the two tables line for line; a
 * word changes in both files. DISPLAY ONLY — nothing stored, no file name.
 */

declare(strict_types=1);

// The German word as it is stored → [international, short form].
const VOCABULARY = [
    // Picture names (photos.php, PHOTO_TITLES_MICRO), measuring categories and the labels below them (measureseries.js).
    'Übersichtsschnitt' => ['Overview section'],
    'Sporen' => ['Spores'],
    'Konidien' => ['Conidia'],
    'Basidien' => ['Basidia'],
    'Cheilozystiden' => ['Cheilocystidia', 'Cheilo'],
    'Pleurozystiden' => ['Pleurocystidia', 'Pleuro'],
    'Kaulozystiden' => ['Caulocystidia', 'Caulo'],
    'Pileozystiden' => ['Pileocystidia', 'Pileo'],
    'Zystiden' => ['Cystidia'],
    'Metuloide' => ['Metuloids'],
    // Kinds in the plural, offered as names of a series (measureseries.js, 29.12.2026); the marks below are single ones.
    'Lamprozystiden' => ['Lamprocystidia'],
    'Chrysozystiden' => ['Chrysocystidia'],
    'Gloeozystiden' => ['Gloeocystidia'],
    'Leptozystiden' => ['Leptocystidia'],
    // The two coarse categories (measureseries.js); their places have rows of their own.
    'Haare' => ['Hairs'],
    'Hyphen' => ['Hyphae'],
    'Setalhyphen' => ['Setal hyphae'],
    'Huthaare' => ['Hairs pileus'],
    'Stielhaare' => ['Hairs stipe'],
    'Seten' => ['Setae'],
    'Seten Hymenium' => ['Setae hymenium'],
    'Seten Hut' => ['Setae pileus'],
    'Seten Stiel' => ['Setae stipe'],
    'Exkreszenzen' => ['Excrescences'],
    'Exkreszenzen Hut' => ['Excrescences pileus'],
    'Exkreszenzen Stiel' => ['Excrescences stipe'],
    'Gelatinierung' => ['Gelatinization'],
    'Gelatinierung Hut' => ['Gelatinization pileus'],
    'Gelatinierung Stiel' => ['Gelatinization stipe'],
    'Pigment Hut' => ['Pigment pileus'],
    'Pigment Stiel' => ['Pigment stipe'],
    'HDS (Hutdeckschicht)' => ['Pileipellis'],
    'Hutrand' => ['Pileus margin'],
    'Velum Hut' => ['Velum pileus'],
    'Velum Stiel' => ['Velum stipe'],
    'Paraphysen' => ['Paraphyses'],
    'Randhaare' => ['Marginal hairs'],
    'Schnallen' => ['Clamps'],
    'Schnallen Hymenium' => ['Clamps hymenium'],
    'Schnallen Hut' => ['Clamps pileus'],
    'Schnallen Stiel' => ['Clamps stipe'],
    'Hyphen hymenial' => ['Hyphae hymenium'],
    'Hyphen Kontext' => ['Hyphae context'],
    'Hyphen Stiel' => ['Hyphae stipe'],
    'Hyphen Hutdeckschicht' => ['Hyphae pileipellis'],
    'Myzel' => ['Mycelium'],
    'Kristalle' => ['Crystals'],
    'Sklerotium' => ['Sclerotium'],
    'Lamellen' => ['Lamellae'],
    'Poren' => ['Pores'],
    // Layers of autumn 2026 that older measures still carry (measureseries.js, FINER).
    'Generative Hyphen' => ['Generative hyphae'],
    'Skeletthyphen' => ['Skeletal hyphae'],
    'Bindehyphen' => ['Binding hyphae'],
    'Hyphen Trama' => ['Hyphae trama'],
    // Parts (photowindow.js, MEASURE_PARTS).
    'Keimporus' => ['Germ pore'],
    'Ornamenthöhe' => ['Ornament height'],
    'Öltropfen' => ['Guttule'],
    'Sterigmenlänge' => ['Sterigma length'],
    'Kopfbreite' => ['Head width'],
    'Halsbreite' => ['Neck width'],
    'Ektalexcipulum' => ['Ectal excipulum'],
    'Medullarexcipulum' => ['Medullary excipulum'],
    // Marks from the fixed lists of before 29.12.2026; older measures carry them, nothing offers them any more (measureseries.js).
    'Chrysozystide' => ['Chrysocystidium'],
    'Gloeozystide' => ['Gloeocystidium'],
    'Lamprozystide' => ['Lamprocystidium'],
    'Leptozystide' => ['Leptocystidium'],
    'Generative Hyphe' => ['Generative hypha'],
    'Skeletthyphe' => ['Skeletal hypha'],
    'Bindehyphe' => ['Binding hypha'],
    'Setalhyphe' => ['Setal hypha'],
    'Exkreszenz' => ['Excrescence'],
];

/** A stored word as it is shown: international where the table knows it, else as it was typed. */
function vocab(?string $word): string
{
    static $forms = null;
    if ($forms === null) {
        $forms = [];
        foreach (VOCABULARY as $german => $f) {
            $forms[mb_strtolower($german)] = $f;
        }
    }
    $word = trim((string) $word);
    return $forms[mb_strtolower($word)][0] ?? $word;
}
