<?php
/**
 * The help, chapter 2, first half: the Fundbrowser — the tiles, an open
 * find, its fields, photos, files and place. What is done with a single
 * photo, and everything after it, stands in photos.php.
 */

declare(strict_types=1);

help_section('fundbrowser');
help_p(
    t('Der Fundbrowser zeigt deine Funde mit ihren Fotos. Hier bearbeitest du einen Fund am Computer: Angaben eintragen, Fotos ordnen, Sporen messen, Tafeln gestalten. Er zeigt auch die Funde, die andere mit dir teilen.'),
    t('**Der Fundbrowser speichert von selbst**, etwa eine Sekunde nach jeder Änderung. Rechts neben den Reitern steht „Gespeichert“ oder „Nicht gespeichert“.'),
);
help_hint(t('Der Fundbrowser ist für den Computer gedacht und braucht eine Verbindung. Am Handy bearbeitest du deine Funde im Punktfenster ([[fenster]]).'));

help_section('kacheln');
help_shot('fundbrowser', t('Der Fundbrowser mit Seitenleiste, Suche und Kacheln'), [5 => 'fund']);
help_legend([
    t('**Die Ansichten.** „Funde“ zeigt alle Funde. „Kultur“ zeigt Aufsammlungen mit den Arten daraus ([[aufsammlung]]), „Listen“ die Punkte deiner normalen Listen, „Bildarchive“ ältere Fotos ([[bildarchive]]). Eine Ansicht erscheint nur, wenn es etwas zu zeigen gibt.'),
    t('**Die Suche** findet Art, Fundnummer, Ort, Tour, Finder und Datum schon beim Tippen, auch mehrere Wörter zugleich. Sie zeigt auch Funde ohne Fotos.'),
    t('**Auch Funde ohne Fotos zeigen.** Ohne diesen Knopf stehen in der Ansicht „Funde“ nur Funde mit Fotos.'),
    t('**Die Seitenleiste** grenzt nach Person und Jahr ein. Ihre Kante lässt sich ziehen; das Zeichen daran klappt sie ein.'),
    t('**Eine Kachel** ist ein Fund. Ein Klick öffnet ihn. Zeigst du mit der Maus darauf, erscheint ein Fadenkreuz: Es führt zur Stelle auf der Karte.'),
    t('**Kachelgröße:** Der Regler macht die Kacheln größer oder kleiner.'),
]);
help_p(t('Die neuesten Funde stehen immer oben. Nach Notizen, Fundfeldern, Messtischblatt oder Schutzgebiet suchst du mit dem Filter auf der Karte ([[filter]]) oder unter Organisieren ([[organisieren]]). Mit den Pfeiltasten gehst du durch die Kacheln, {Enter} öffnet den Fund.'));

help_section('fund');
help_shot('fund', t('Ein geöffneter Fund mit Kopf, Reitern und Übersicht'), [3 => 'bestimmung', 4 => 'loeschen', 6 => 'angaben', 7 => 'fotos']);
help_legend([
    t('**Zurück** führt zu den Kacheln, oder zur Karte, wenn du von dort gekommen bist.'),
    t('**Name und Fakten.** Den Ort beschreibt YASAIMAPP selbst: Genauigkeit, Höhe, Gemeinde, Messtischblatt und Schutzgebiet. Dazu kommen die Rote Liste und die Angaben der DGfM zur Art. Zeigst du mit der Maus auf ein Stück, erklärt es sich. Bei einem neuen Fund dauert das ein paar Sekunden.'),
    t('**Der Umschalter** wechselt zwischen dem Fund, dem Mikroskop ([[mikroskop]]) und der Bestimmung ([[bestimmung]]). Das Mikroskop erscheint nur, wenn eine Kamera eingerichtet ist.'),
    t('**Auf der Karte zeigen** und der **Papierkorb** ([[loeschen]]).'),
    t('**Die Reiter.** „Übersicht“, „Fotos“ und „Fundpunkt“ stehen immer da. „Tafeln“, „Dateien“ und „Sequenzen“ erscheinen, wenn es etwas darin gibt. Mit dem **Plus** legst du sie an.'),
    t('**Die Angaben** zum Fund ([[angaben]]).'),
    t('**Die Fotos.** Ein Klick auf eines öffnet es groß im Reiter „Fotos“. Gibt es eine Tafel, schalten zwei Knöpfe am Rand zwischen Tafel und Fotos um.'),
    t('**Speicherstand:** „Gespeichert“ oder „Nicht gespeichert“.'),
]);
help_p(t('Öffnest du einen Fund später wieder, steht er so da, wie du ihn verlassen hast, mit demselben Reiter und demselben Foto. Den nächsten Fund öffnest du über die Kacheln. {Esc} führt dorthin zurück, außer in den Reitern „Fotos“ und „Tafeln“: Dort beendet {Esc} das gerade benutzte Werkzeug.'));
help_hint(t('Das kleine Zeichen am unteren Rand des Kopfes klappt den ganzen Kopf ein. So bleibt mehr Platz für Fotos.'));

/* ===== What a find says =================================================== */
help_section('angaben');
help_p(t('Diese Felder gibt es im Fundbrowser unter „Übersicht“ und am Handy im Punktfenster unter „Text“. Welche Fundfelder erscheinen, hängt von der Liste ab, in der der Fund liegt.'));
help_shot('angaben', t('Die Felder eines Funds: Art, Fundfelder, Notiz, Fundnummer, Fundzeit und Koordinaten'), [1 => 'art', 2 => 'fundfelder', 3 => 'nummer-zeit-ort']);
help_legend([
    t('**Art:** der Name des Funds, mit Vorschlägen beim Tippen ([[art]]).'),
    t('**Die Fundfelder** ([[fundfelder]]) und die **Notiz** für alles, was sonst keinen Platz hat.'),
    t('**Fundnummer, Fundzeit, Koordinaten** ([[nummer-zeit-ort]]).'),
]);
help_p(t('Der **Rahmen um ein Feld** bedeutet: Hier kannst du schreiben. Was bei einem fremden Fund ohne Rahmen steht, darfst du nur lesen ([[mitbesitz]]).'));

help_section('art');
help_p(t('Liegt der Fund in einer Artenliste, schlägt das Feld ab drei Buchstaben Namen aus ihrer Gruppe vor. **Wortanfänge genügen:** Mit `bol edu` findest du Boletus edulis. Auch deutsche Namen gehen.'));
help_shot('art-vorschlaege', t('Vorschläge beim Tippen im Feld „Art“'));
help_legend([
    t('**Schon gefundene Arten** stehen oben, zuerst die von der heutigen Tour. Auch die mit dir geteilten Funde zählen dabei. Daneben steht, warum eine Art vorne steht, zum Beispiel „±30 Tage“ (um diese Jahreszeit schon gefunden) oder „20 km“ (in der Nähe schon gefunden).'),
    t('**Die übrigen Namen** kommen aus der Pilzliste der DGfM und anderen Artenlisten, mit Autor, deutschem Namen und Rote-Liste-Kategorie.'),
]);
help_p(t('**Synonyme:** Tippst du einen alten Namen, findet YASAIMAPP ihn und trägt den aktuellen ein.'));
help_p(t('**Wählst du einen Namen aus der Liste**, trägt YASAIMAPP dich als Bestimmer ein, wenn dort noch niemand steht, und setzt die Bestimmungssicherheit auf „makroskopisch sicher“. War die Bestimmung anders, ändere beides.'));
help_p(t('Du kannst auch jeden eigenen Text eingeben. Mit diesen Zusätzen sagst du, dass etwas offen ist:'));
help_table([
    [t('Zusatz'), t('Bedeutung'), t('Bestimmungssicherheit wird')],
    ['`sp.`', t('nur die Gattung ist sicher'), t('unbestimmt')],
    ['`cf.`', t('wahrscheinlich diese Art, noch zu prüfen'), t('unsicher')],
    ['`aff.`', t('dieser Art ähnlich, aber nicht dieselbe'), t('unsicher')],
    ['`agg.`, `s. l.`', t('Artengruppe, im weiten Sinn'), t('unsicher')],
]);
help_hint(t('Der Filter findet diese Zusätze wieder ([[filter]]). Für eine Art, die noch keinen Namen hat, kannst du einen Arbeitsnamen anlegen ([[arten]]).'));

help_section('fundfelder');
help_p(t('Eine Artenliste bringt diese Felder mit. Keines davon musst du ausfüllen. Normale Listen haben nur die Felder, die du ihnen selbst gibst ([[liste-bearbeiten]]).'));
help_table([
    [t('Feld'), t('Was hinein kommt')],
    [t('**Finder**, **Bestimmer**'), t('Wer den Fund gemacht und wer ihn bestimmt hat. Namen, die du schon benutzt hast, werden vorgeschlagen. Mehrere Personen trennst du mit „und“ oder „&“, nicht mit einem Komma.')],
    [t('**Bestimmungssicherheit**'), t('Makroskopisch, mikroskopisch oder genetisch sicher, unsicher, unbestimmt.')],
    [t('**Anzahl / Menge**'), t('Zum Beispiel „5“ oder „sehr viele“.')],
    [t('**Substrat / Wirt**'), t('Worauf der Pilz wächst. Vorgeschlagen werden Pflanzen, Insekten und Pilze.')],
    [t('**Begleitvegetation**'), t('Bäume und Pflanzen in der Nähe. Schreibe jede in eine eigene Zeile.')],
    [t('**Geruch**, **Geschmack**'), t('Frei getippt oder über „Auswählen“ angehakt.')],
    [t('**Sporenpulverfarbe**'), t('Über „Farbe wählen“ aus einer Farbtafel oder frei getippt.')],
    [t('**Beleg aufbewahrt**'), t('Setze den Haken, wenn du ein Exemplar aufhebst. Dann erscheint das Feld „Beleg-Nr.“ mit einem Vorschlag.')],
    [t('**Fundbeschreibung**'), t('Merkmale und Beobachtungen, höchstens 500 Zeichen. Längeres kommt in die Notiz.')],
]);
help_p(t('Kommt ein Fund in eine andere Liste, bleibt alles erhalten, was schon eingetragen ist. Felder, die die neue Liste nicht hat, stehen dann unten. Leerst du sie, verschwinden sie.'));

help_section('nummer-zeit-ort');
help_p(
    t('**Fundnummer.** YASAIMAPP vergibt sie selbst, nach dem Muster, das du in den Einstellungen festlegst ([[fundnummer]]). Du kannst sie überschreiben. Gibt es die Nummer schon, steht darunter eine Warnung. Ohne eigenes Muster bekommt jeder Fund eine Nummer, die mit „Y-“ anfängt.'),
    t('**Fundzeit** ist der Zeitpunkt, an dem du den Punkt gesetzt hast. Trägst du einen Fund erst zu Hause ein, ändere sie. Nach ihr richten sich Sortierung, Zeitfilter und der Ordner in deiner Cloud.'),
    t('**Koordinaten** entstehen beim Setzen. Das Kopierzeichen kopiert sie. Mit dem Stift gibst du eine andere Position ein, entweder in Dezimalgrad, zum Beispiel `51.123456, 7.654321`, oder als Link aus einer Kartenseite, in dem die Koordinate steht.'),
);
help_hint(t('Für Grad und Minuten, UTM oder ein Messtischblatt ist der Stift nicht gemacht. Gib solche Angaben auf der Karte in die Suche ein ([[suche]]).'));

/* ===== Photos ============================================================= */
help_section('fotos');
help_p(t('Fotos liegen in voller Größe in **deiner eigenen Cloud** ([[cloud]]). Ohne Cloud speichert YASAIMAPP nur kleine Belegfotos, die du mit der Handykamera aufnimmst.'));
help_shot('fotos', t('Der Reiter „Fotos“ im Fundbrowser'), [1 => 'motivnamen', 5 => 'fotofenster']);
help_legend([
    t('**Die Motivnamen** ordnen die Fotos in Gruppen. Ein Klick auf ein Symbol zeigt nur diese Gruppe ([[motivnamen]]).'),
    t('**Hochladen** nimmt mehrere Dateien auf einmal, auch RAW-Dateien. YASAIMAPP fragt, wer die Fotos gemacht hat und was sie zeigen. Am Computer kannst du die Fotos auch einfach auf die Seite ziehen und dort loslassen.'),
    t('**Die Fotos der Gruppe.** Ein Klick zeigt ein Foto rechts groß. Die Kante der Leiste lässt sich ziehen.'),
    t('**Mehrere Fotos auswählen.** Damit benennst du viele Fotos auf einmal, exportierst sie, verschiebst sie in einen anderen Fund oder löschst sie.'),
    t('**Das große Foto** mit allen Werkzeugen zum Messen und Bearbeiten ([[fotofenster]]).'),
]);
help_point(t('Am Handy fotografieren'));
help_p(
    t('**„Foto“** im Punktfenster öffnet die Kamera. Mit einer Cloud fragt YASAIMAPP danach nach dem Motivnamen. Das Foto hängt sofort am Fund, „Speichern“ brauchst du dafür nicht. Ohne Empfang wartet es auf dem Handy, eine Sanduhr zeigt es an.'),
    t('**„Hochladen“** nimmt fertige Dateien, zum Beispiel aus einer Kamera. Dafür brauchst du eine verbundene Cloud.'),
);
help_point(t('Mehrere Fotos auf einmal'));
help_p(t('Klicke auf das Kästchen rechts neben dem Gruppennamen und hake die Fotos an. {Umschalt} + Klick nimmt alle dazwischen. Unten erscheint der Knopf „… ausgewählt“. Sein Fenster ändert Motivname, Medium und Maßstab für alle und kann sie auch löschen. Von dort **exportierst** du die Fotos auch ([[exportieren]]) oder verschiebst sie **in einen anderen Fund**. Beim Verschieben bleiben Maßstab und Messungen erhalten. Das geht nur bei deinen eigenen Funden.'));
help_hint(t('**Für gelöschte Fotos gibt es in YASAIMAPP keinen Papierkorb.** Löschst du ein Foto, ist es auch in deiner Cloud weg, und bei jedem, der den Fund mitbesitzt.'));

help_section('motivnamen');
help_p(t('Der Motivname sagt, was ein Foto zeigt: Hauptmotiv, Habitat, Schnittbild, Sporen. Er steht auch im Dateinamen in deiner Cloud.'));
help_shot('motivname', t('Das Fenster, in dem du einen Motivnamen wählst'));
help_p(t('Beim Hochladen klickst du auf einen der Namen, unter „Makro“ für Fotos mit der Kamera oder unter „Mikro“ für Fotos durch das Mikroskop. Fehlt einer, schreibe ihn unter „Eigener Name“. Er steht dann auch künftig zur Wahl. Brauchst du ihn nicht mehr, klicke auf den Papierkorb daneben.'));
help_list([
    t('**Reihenfolge der Gruppen:** Hauptmotiv, Arrangement, Studio, Belegfoto, Größenvergleich, Habitat und Substrat stehen vorne, danach folgen die übrigen Namen in der Reihenfolge deiner Liste.'),
    t('**Reihenfolge in einer Gruppe:** Ziehe ein Foto an seinen Platz. Am Handy hältst du es dafür kurz gedrückt.'),
    t('**Das erste Hauptmotiv** ist das Foto, das auf der Kachel und am Namensschild erscheint.'),
]);

help_section('dateien');
help_p(
    t('**Dateien** sind alles andere, was zu deinem Fund gehört: Notizen, PDFs, Tabellen, RAW-Dateien. Ziehe sie in den Reiter „Dateien“, auch ganze Ordner. Sie liegen in deiner Cloud beim Fund, und **nur du siehst sie**. Dafür brauchst du eine verbundene Cloud.'),
    t('**Sequenzen** sind DNA-Sequenzen zu deinem Fund. „Sequenz hinzufügen“ nimmt FASTA oder die reinen Basen, dazu Marker, Zugangsnummer, Labor und Primer. Eine gespeicherte Sequenz lässt sich nicht ändern, nur löschen und neu eintragen.'),
    t('Unter deinen Sequenzen zeigt YASAIMAPP, was es zu dieser Art schon gibt: **Typus-Sequenzen** aus GenBank und **Artenhypothesen** aus UNITE. Du kannst sie als FASTA-Datei speichern und vergleichen.'),
);
help_hint(t('Fehlt der Reiter, klicke im Fundbrowser auf das Plus neben den Reitern. Sequenzen gibt es nur bei Funden in einer Artenliste.'));

help_section('fundpunkt');
help_p(t('Hier geht es um die Stelle, an der der Fund liegt, und um seine Listen.'));
help_shot('fundpunkt', t('Der Reiter „Fundpunkt“ im Fundbrowser'), [3 => 'flaeche', 4 => 'direkt', 5 => 'listen']);
help_legend([
    t('**Position setzen:** Klicke danach auf die richtige Stelle oder ziehe den Punkt dorthin. Ohne diesen Knopf bewegt sich nichts, damit du den Fund nicht aus Versehen verschiebst. Höhe, Gemeinde und Messtischblatt passen sich von selbst an.'),
    t('**Richtung zeigen:** Auf der Karte zeigt dir ein Pfeil am Bildschirmrand, in welcher Richtung der Fund liegt und wie weit er entfernt ist. Das hilft im Wald, eine alte Stelle wiederzufinden. Einen Weg sucht YASAIMAPP dabei nicht.'),
    t('**Fläche:** Mit „Umriss ziehen“ wird aus dem Punkt eine Fläche ([[flaeche]]).'),
    t('**Direkt teilen** zeigt diesen einen Fund einem Freund, ohne eine Liste zu teilen ([[direkt]]).'),
    t('**Listen:** in welchen Listen der Fund liegt. Wählst du eine andere Artenliste, zieht er um.'),
]);
help_p(t('**Am Handy** heißt der Knopf „Marker verschieben“. Das Fenster tritt zur Seite, du ziehst den Marker und tippst auf „Fertig“. Gültig wird es erst mit „Speichern“.'));
