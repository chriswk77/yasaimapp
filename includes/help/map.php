<?php
/**
 * The help, chapter 1: the map — header, moving about, a new find, the
 * layers, the sidebar with lists and filters, the point window of the phone.
 * How a chapter is written: includes/help.php.
 */

declare(strict_types=1);

help_section('karte');
help_p(t('Auf der Karte liegen deine Funde als Marker. Links steht die Seitenleiste mit deinen Listen und Funden, oben die Kopfzeile mit den drei Bereichen von YASAIMAPP.'));
help_shot('karte', t('Die Karte am Computer: Kopfzeile, Seitenleiste, Karte mit Markern'), [
    1 => 'kopfzeile', 2 => 'suche', 3 => 'kopfzeile', 4 => 'leiste', 5 => 'leiste', 6 => 'marker', 7 => 'layer', 8 => 'gps', 9 => 'setzen', 10 => 'zoomen',
]);
help_legend([
    t('**Die Bereiche:** Karte, Fundbrowser und Verwaltung ([[kopfzeile]]).'),
    t('**Die Suche** nach einem Ort oder einer Koordinate ([[suche]]).'),
    t('**Uhr, Chat, Vollbild, Hilfe und Abmelden** ([[kopfzeile]]).'),
    t('**Die Seitenleiste** mit den Reitern „Listen“ und „Punkte“ ([[leiste]]).'),
    t('**Der Griff** klappt die Seitenleiste ein und aus. Ziehst du daran, wird sie breiter oder schmaler.'),
    t('**Die Karte** mit deinen Funden ([[marker]]).'),
    t('**Die Kartenlayer:** Grundkarte und Ebenen wählen ([[layer]]).'),
    t('**Standort** schaltet das GPS ein ([[gps]]).'),
    t('**Punkt setzen** trägt einen neuen Fund ein ([[setzen]]).'),
    t('**Der Kompass** dreht die Karte in deine Blickrichtung ([[zoomen]]).'),
]);
help_point(t('Die Karte am Handy'));
help_p(t('Am Handy füllt die Karte den ganzen Bildschirm. Die Kopfzeile gibt es dort nicht: Abmelden, Hilfe, Suche und Verwaltung stehen oben in der Seitenleiste.'));
help_shots([
    ['karte-handy', t('Die Karte am Handy'), [1 => 'leiste', 2 => 'chat', 3 => 'layer', 4 => 'gps', 5 => 'setzen']],
    ['leiste-handy', t('Die Seitenleiste am Handy')],
], true);
help_legend([
    t('**Seitenleiste ausklappen.** „Schließen“ unten in der Leiste führt zurück zur Karte.'),
    t('**Chats mit Freunden** ([[chat]]). Die Sprechblase erscheint, sobald du Freunde hast.'),
    t('**Die Kartenlayer** ([[layer]]).'),
    t('**Standort** ([[gps]]).'),
    t('**Punkt setzen** ([[setzen]]).'),
    t('**Abmelden, Hilfe, Suche, Verwaltung** stehen am Handy oben in der Seitenleiste.'),
]);

help_section('kopfzeile');
help_p(t('Am Computer steht die Kopfzeile auf jeder Seite. Du wechselst mit ihr zwischen den Bereichen. Karte und Fundbrowser bleiben dabei im Hintergrund offen: Kommst du zurück, steht alles so da, wie du es verlassen hast.'));
help_shot('kopfzeile', t('Die Kopfzeile am Computer'), [2 => 'fundbrowser', 3 => 'verwaltung', 4 => 'suche', 5 => 'uhr', 6 => 'chat']);
help_legend([
    t('**Karte:** alles, was in diesem Kapitel steht.'),
    t('**Fundbrowser:** deine Funde als Kacheln; ein geöffneter Fund mit Angaben, Fotos, Messungen und Tafeln ([[fundbrowser]]).'),
    t('**Verwaltung:** Einstellungen, Freunde, Offline-Karten, Listen und Funde ordnen, Cloud, Import, Papierkorb ([[verwaltung]]).'),
    t('**Suche** nach einem Ort oder einer Koordinate ([[suche]]). Sie steht nur auf der Karte.'),
    t('**Uhr, Eieruhr und Wecker** ([[uhr]]).'),
    t('**Chats mit Freunden** ([[chat]]). Ein Punkt am Symbol heißt: Jemand hat geschrieben.'),
    t('**Vollbild** blendet die Leisten des Browsers aus. {Esc} beendet das Vollbild. Willst du im Vollbild nur ein Fenster schließen, drücke {^}, die Taste links neben der 1.'),
    t('**Hilfe** und ganz rechts **Abmelden.** Abmelden gilt nur für diesen Browser. Was für unterwegs auf dem Gerät liegt, bleibt dort liegen.'),
]);
help_point(t('Tasten auf der Karte'));
help_table([
    [t('Taste'), t('Was sie tut')],
    ['{S}', t('setzt den Cursor in die Suche')],
    ['{Esc}', t('bricht das Setzen eines Punktes ab, schließt das oberste Fenster')],
    ['{<}', t('zeigt alle Tasten und Mausgriffe, die gerade gelten. Auf amerikanischen Tastaturen: {Umschalt} und {,}')],
    ['{^}', t('ersetzt {Esc} im Vollbild')],
]);

help_section('suche');
help_p(t('Tippe einen Ort oder eine Koordinate in das Suchfeld. Die Karte springt dorthin und zeigt ein **Fadenkreuz**. Ein Fund entsteht dabei nicht. Soll genau dort einer hin, heißt der Knopf unten jetzt „Punkt hier“ und setzt ihn an das Fadenkreuz.'));
help_p(t('Bei Ortsnamen erscheinen ab drei Buchstaben Vorschläge. Bei Koordinaten springt die Karte schon beim Tippen. YASAIMAPP erkennt die Schreibweise von selbst:'));
help_table([
    [t('Schreibweise'), t('Beispiel')],
    [t('Dezimalgrad, auch aus Google Maps kopiert'), '`50.08241, 8.24312`'],
    [t('Grad, Minuten und Sekunden'), '`50°04\'56,7"N 8°14\'35,2"E`'],
    [t('UTM'), '`32U 476000 5553000`'],
    [t('Gauß-Krüger'), '`3476000 5553000`'],
    [t('Messtischblatt, auch Viertel und kleiner'), '`5817` · `5817/4` · `5817/433`'],
    [t('Plus Code'), '`8G4C+9M Frankfurt`'],
    [t('Link aus Google Maps oder OpenStreetMap, in dem die Koordinate steht'), t('Kurzlinks gehen nicht.')],
]);
help_p(t('Das Kreuz im Feld oder {Esc} leert die Suche und nimmt das Fadenkreuz weg.'));
help_hint(t('Koordinaten gehen auch ohne Empfang. Ortsnamen brauchen eine Verbindung: Gesucht wird bei OpenStreetMap, dorthin geht nur der eingetippte Text. Deine eigenen Funde findest du über den Filter ([[filter]]).'));

help_section('uhr');
help_p(t('Ein Klick auf die Uhr in der Kopfzeile öffnet dieses Fenster. Die Eieruhr hilft zum Beispiel, wenn ein Präparat einwirken soll. Uhr und Wecker gibt es nur am Computer.'));
help_shot('uhr', t('Das Fenster mit Uhr, Eieruhr und Wecker'));
help_legend([
    t('**Die Uhr.** Ein Klick wechselt in der Kopfzeile zwischen Zeigern und Ziffern.'),
    t('**Die Eieruhr.** Die Knöpfe starten sofort. Für andere Zeiten trägst du die Minuten ein und klickst „Starten“. Mit Ziffern in der Kopfzeile läuft die Zeit dort sichtbar herunter.'),
    t('**Der Wecker** klingelt zu einer Uhrzeit. Unter „Wofür?“ kannst du dir eine Notiz machen. Eine Uhrzeit, die heute schon vorbei ist, gilt für morgen.'),
]);
help_p(t('Du kannst mehrere Uhren zugleich stellen. Es klingelt eine Minute lang; mit „In 5 Minuten noch einmal“ verschiebst du es.'));
help_hint(t('Es klingelt nur, solange YASAIMAPP in einem Browser offen ist.'));

help_section('chat');
help_p(t('Über die Sprechblase schreibst du mit Freunden. Am Computer sitzt sie in der Kopfzeile, am Handy oben auf der Karte. Sie erscheint, sobald du mindestens einen Freund hast ([[freunde]]).'));
help_shot('chat', t('Ein Chat mit einem Freund'));
help_p(t('Es gibt zwei Arten von Chats:'));
help_list([
    t('**Der Chat mit einem Freund.** Nur ihr beide lest ihn.'),
    t('**Der Chat einer Liste.** Du öffnest ihn über die Sprechblase an der Liste in der Seitenleiste ([[geteilt]]). Es lesen alle mit, die an der Liste mitarbeiten oder sie über eine Arbeitsgruppe sehen. Wer später dazukommt, liest auch das Frühere. „Wer liest mit“ zeigt dir die Namen.'),
]);
help_p(
    t('Graue Zeilen schreibt YASAIMAPP selbst, zum Beispiel wenn jemand in einer gemeinsamen Liste einen Fund geändert hat.'),
    t('Mit **„Zitieren“** antwortest du auf eine bestimmte Nachricht. Markierst du vorher einen Teil des Textes, wird nur dieser Teil zitiert. Am Computer schickt {Enter} die Nachricht ab, {Umschalt} + {Enter} macht eine neue Zeile. Du kannst dort mehrere Chats nebeneinander öffnen, verschieben und zuklappen.'),
);
help_hint(t('Nachrichten lassen sich nicht nachträglich ändern oder löschen. Eine Benachrichtigung aufs Handy oder per E-Mail gibt es nicht; der Punkt an der Sprechblase zeigt, dass jemand geschrieben hat. „Melden“ und „Blockieren“ findest du unter Kontakte ([[freunde]]).'));

help_section('zoomen');
help_table([
    ['', t('Mit der Maus'), t('Mit dem Finger')],
    [t('**Größer, kleiner**'), t('Mausrad. Die Karte zoomt an der Stelle, über der die Maus steht.'), t('Zwei Finger auseinander- oder zusammenziehen.')],
    [t('**Eine Stufe größer**'), t('Doppelklick'), t('Zweimal tippen')],
    [t('**Verschieben**'), t('Linke Maustaste halten und ziehen.'), t('Mit einem Finger ziehen.')],
    [t('**Drehen**'), t('Rechte Maustaste halten und ziehen.'), t('Zwei Finger auf der Karte drehen.')],
]);
help_p(
    t('**Der Kompass** unten rechts dreht die Karte in deine Blickrichtung: Was vor dir liegt, liegt dann auch auf der Karte oben. Der Standort schaltet sich dabei mit ein. Ein zweiter Klick auf den Kompass stellt Norden wieder nach oben. Das ist auch der schnellste Weg zurück, wenn du die Karte versehentlich gedreht hast.'),
    t('**Der Maßstabsbalken** unten links zeigt, wie viele Meter ein Stück der Karte gerade sind.'),
);

help_section('gps');
help_p(
    t('Der Knopf **„Standort“** schaltet das GPS ein. Beim ersten Mal fragt der Browser, ob YASAIMAPP deinen Standort kennen darf. Das musst du erlauben, sonst bleibt der Knopf ohne Wirkung.'),
    t('Die Karte springt zu dir und zeigt dich als **blauen Punkt**. Beim Gehen läuft sie mit. Der helle Kegel am Punkt zeigt, in welche Richtung du schaust oder gehst.'),
    t('Um den Punkt liegt ein **größerer Kreis**. Er zeigt, wie genau das GPS gerade ist: Irgendwo in diesem Kreis stehst du. Unter Bäumen oder zwischen Häusern ist er groß, unter freiem Himmel schrumpft er meist auf wenige Meter. Solange der Knopf pulsiert, ist die Ortung noch ungenau. Warte dann mit dem Setzen eines Punktes lieber ein paar Sekunden.'),
    t('Verschiebst du die Karte selbst, folgt sie dir nicht mehr; der blaue Punkt bleibt. Ein Tipp auf „Standort“ lässt sie wieder mitlaufen, ein weiterer Tipp schaltet den Standort aus.'),
);
help_hint(t('Freier Himmel hilft: weg von Hauswänden, raus aus dem Auto. Firefox ortet am Android-Handy ungenauer als Chrome. Ein Computer ohne GPS kennt seinen Standort nur grob.'));

help_section('setzen');
help_p(t('Mit dem Knopf unten in der Mitte trägst du einen neuen Fund ein. Wo der Punkt landet, hängt davon ab, was die Karte gerade zeigt:'));
help_list([
    t('**Dein Standort ist eingeschaltet und auf der Karte zu sehen:** Der Knopf heißt „Punkt hier“ und setzt den Fund genau an deinen Standort. Genauigkeit und Höhe werden mitgespeichert.'),
    t('**Das Fadenkreuz einer Suche ist zu sehen ([[suche]]):** Der Knopf heißt auch dann „Punkt hier“ und setzt den Fund an die gesuchte Stelle.'),
    t('**Sonst** heißt er „Punkt setzen“. Klicke danach auf die Stelle in der Karte. Ein zweiter Klick auf den Knopf oder {Esc} bricht ab.'),
]);
help_shot('setzen', t('Nach „Punkt setzen“ wartet die Karte auf einen Klick'));
help_hint(t('Am Handy zeigt der Knopf nur ein Plus. Ob der Punkt an deinen Standort kommt, siehst du daran, dass dein blauer Punkt im Bild ist.'));
help_p(t('Danach fragt ein Fenster nach Tour und Listen ([[tour]]). Mit „Weiter“ ist der Fund angelegt. Am Handy öffnet sich das Punktfenster ([[fenster]]), am Computer der Fundbrowser ([[fund]]). Der Cursor steht im Feld „Art“, du kannst also gleich tippen.'));
help_p(t('In einer Artenliste bringt der neue Fund schon etwas mit: die Fundzeit von der Uhr deines Geräts, deinen Namen als Finder und die Bestimmungssicherheit „unbestimmt“. Ohne Empfang geht das alles genauso; der Fund wird später übertragen ([[ohne-empfang]]).'));

help_section('tour');
help_shot('tour', t('Das Fenster nach „Punkt setzen“: Tour und Listen'), [1 => 'tour', 5 => 'listen']);
help_legend([
    t('**Tour:** der Name des heutigen Ausflugs. Vorgeschlagen wird „Tagestour“. Jeder Fund, den du heute setzt, bekommt diesen Namen, so findest du den Ausflug später als Ganzes wieder. Änderst du den Namen der laufenden Tour, gilt der neue Name für alle Funde dieser Tour.'),
    t('**Neue Tour** beendet die laufende Tour und beginnt eine zweite am selben Tag, zum Beispiel nach einem Ortswechsel.'),
    t('**Ohne Tour** nimmt die nächsten Funde aus der Tour heraus. Der Knopf bleibt gedrückt, bis du ihn wieder löst oder die Seite neu lädst.'),
    t('**Aufsammlung** wählst du, wenn du kein bestimmbares Exemplar hast, sondern Material mitnimmst, das zu Hause in Kultur kommt ([[aufsammlung]]).'),
    t('**In welche Listen?** Vorgeschlagen werden die Listen, die du in der Seitenleiste eingeschaltet hast. Von den **Artenlisten** (runde Kästchen) wählst du eine, von den übrigen Listen (eckige Kästchen) beliebig viele dazu. Sind mehrere Artenlisten eingeschaltet, ist die zuletzt benutzte gewählt.'),
    t('**Listen ändern** zeigt alle deine Listen, auch die ausgeschalteten.'),
]);
help_p(t('Eine Tour endet mit dem Tag. Nur wenn du über Mitternacht hinaus unterwegs bist, läuft sie weiter. Touren umbenennen, zusammenlegen oder nachträglich vergeben kannst du unter Organisieren ([[organisieren]]).'));

help_section('flaeche');
help_p(
    t('Manche Funde sind kein Punkt, sondern eine Fläche: eine Brandstelle, ein Bestand, ein Untersuchungsgebiet. **Halte dafür den Knopf „Punkt setzen“ etwa eine halbe Sekunde gedrückt.** Dann klickst du eine Ecke nach der anderen in die Karte. „Ecke zurück“ nimmt die letzte Ecke wieder weg, „Fertig“ schließt die Fläche ab drei Ecken.'),
);
help_shot('flaeche', t('Eine Fläche wird umrandet; oben stehen Ecke zurück, Verwerfen und Fertig'));
help_p(t('Den Umriss änderst du später am Fund ([[fundpunkt]]). Dabei gilt überall dasselbe:'));
help_list([
    t('Eine Ecke **ziehen** verschiebt sie.'),
    t('Ein Klick **auf die Linie** setzt eine neue Ecke.'),
    t('Eine Ecke **gedrückt halten** oder mit der rechten Maustaste anklicken löscht sie. Drei Ecken müssen bleiben.'),
]);
help_hint(t('Siehst du keine Ecken zum Anfassen, zoome näher heran.'));

help_section('marker');
help_p(t('Farbe und Form eines Markers kommen von der Liste, in der der Fund liegt ([[liste-bearbeiten]]). Ein Fund ohne Liste ist grau. Ist ein Marker blasser als die anderen, wartet der Fund noch auf die Übertragung. Der Marker einer Aufsammlung zeigt eine Zahl: So viele Arten hast du daraus schon bestimmt.'));
help_p(t('**Am Computer** öffnet ein Klick auf den Marker ein Namensschild:'));
help_shot('schild', t('Das Namensschild unter einem Marker'), [2 => 'fund']);
help_legend([
    t('**Name und Hauptmotiv** des Funds. Ein Klick in die freie Karte schließt das Schild wieder.'),
    t('**Der Stift** öffnet den Fund im Fundbrowser. Bei einem Fund, den du nur ansehen darfst, steht hier ein Auge.'),
]);
help_p(t('**Am Handy** öffnet ein Tipp auf den Marker gleich das Punktfenster ([[fenster]]).'));
help_hint(t('Liegen mehr als 2000 Funde im Ausschnitt, zeigt die Karte nicht alle und sagt es dir. Zoome dann näher heran.'));

help_section('layer');
help_p(t('Das Symbol oben rechts öffnet die Kartenwahl. Oben steht die **Grundkarte**, von der immer genau eine zu sehen ist. Darunter stehen die **Ebenen**, die sich darüberlegen, auch mehrere zugleich ([[ebenen-karte]]).'));
help_shot('layer', t('Die Kartenwahl mit Grundkarten und Ebenen'), [1 => 'layer', 2 => 'ebenen-karte']);
help_table([
    [t('Grundkarte'), t('Was sie zeigt')],
    [t('**OpenStreetMap**'), t('Eine topografische Karte mit Wald, Wiese, Moor, Fels, Wegen, Gipfeln und Hausnummern.')],
    [t('**Luftbild**'), t('Satelliten- und Luftbilder. Aus der Nähe erscheinen in Deutschland, Österreich, der Schweiz und Teilen Italiens die schärferen amtlichen Bilder.')],
    [t('**Stadtplan Wiesbaden**'), t('Der amtliche Stadtplan, nur für Wiesbaden.')],
]);
help_p(t('Zeigst du mit der Maus auf einen Eintrag, erklärt er sich. YASAIMAPP merkt sich deine Auswahl, und zwar **für jede Grundkarte getrennt**: Über dem Luftbild können andere Ebenen liegen als über OpenStreetMap.'));

help_section('ebenen-karte');
help_table([
    [t('Ebene'), t('Was sie zeigt')],
    [t('**Geländeschummerung**'), t('Berge und Täler als Schatten.')],
    [t('**Höhenlinien**'), t('Je näher du heranzoomst, desto enger die Abstände. Unten links steht, wie viele Höhenmeter zwischen zwei Linien liegen.')],
    [t('**Gesteinstyp (Kalk/Silikat)**'), t('Das Ausgangsgestein in Deutschland. Es sagt nichts über die Chemie des Bodens darüber.')],
    [t('**Baumarten (10 m)**'), t('Die vorherrschende Baumart je Feld von 10 × 10 Metern, aus Satellitenbildern von 2022.')],
    [t('**Schutzgebiete**'), t('Nationalparke, Naturschutzgebiete und FFH-Gebiete in Deutschland, ab einem mittleren Zoom. Ein Klick in ein Gebiet zeigt Name und Größe, wenn vorhanden mit der Verordnung oder den geschützten Arten und Lebensräumen.')],
    [t('**Regen vor 8–21 Tagen**, **Wuchschance**'), t('Siehe [[wetter]].')],
    [t('**Wegstrecken**'), t('Aufgezeichnete Wege, siehe [[wege]].')],
]);
help_shot('ebenen', t('Die Karte mit einer farbigen Ebene und ihrer Legende'));
help_p(t('Zu den farbigen Ebenen gibt es unten links eine **Legende**. Ein Klick auf ihre Überschrift klappt sie zu. Bei Baumarten, Gesteinstyp und Schutzgebieten kannst du einzelne Zeilen anklicken: Dann verschwindet zum Beispiel nur die Fichte von der Karte.'));
help_hint(t('Antwortet ein Kartendienst nicht, sagt YASAIMAPP es dir. Meist hilft es, es später noch einmal zu versuchen.'));

help_section('wetter');
help_p(
    t('**Regen vor 8–21 Tagen** zeigt, wie viel Regen in den zwei Wochen fiel, die eine Woche zurückliegen. Viele Pilze brauchen etwa eine Woche zum Wachsen, deshalb zählt der Regen von gestern noch nicht. Den genauen Zeitraum nennt die Legende.'),
    t('**Wuchschance** schätzt in fünf Stufen, wie gut Pilze gerade wachsen können. In die Schätzung gehen Regen, Bodenfeuchte, Bodenwärme, Frost und Wind ein. **Klicke auf eine freie Stelle der Karte**, dann siehst du die Gründe, und was gerade am meisten bremst.'),
);
help_hint(t('Beide Ebenen gelten für Deutschland und werden einmal am Tag erneuert. Die Wuchschance ist eine grobe Schätzung und kein Versprechen: Sie kennt weder den Standort im Einzelnen noch die Art.'));

help_section('wege');
help_p(
    t('Die App für Android kann deinen Weg aufzeichnen, auch bei ausgeschaltetem Bildschirm. Dafür koppelst du sie einmal mit deinem Konto ([[geraete]]). Im Browser lässt sich kein Weg aufzeichnen, nur ansehen.'),
    t('Die Ebene **„Wegstrecken“** zeigt die aufgezeichneten Wege. Der helle Punkt ist der Anfang, der dunkle das Ende. Ein Klick auf einen Weg öffnet ein Fenster mit Datum, Länge, Dauer und Höhenprofil. Dort kannst du:'),
);
help_list([
    t('**Teilen:** schneidet den Weg an der angeklickten Stelle in zwei Stücke. So trennst du zum Beispiel die Heimfahrt ab und löschst sie.'),
    t('**Zuordnen:** gibt den Weg einer anderen Tour oder einer Exkursion.'),
    t('**Löschen:** entfernt den Weg endgültig. Für Wege gibt es keinen Papierkorb.'),
]);
help_hint(t('Teilst du eine Liste, sehen die anderen auch die Wege der Touren, auf denen Funde dieser Liste liegen. Der Filter der Seitenleiste ([[filter]]) wirkt auch auf die Wege.'));

/* ===== The sidebar ======================================================== */
help_section('leiste');
help_p(
    t('Die Seitenleiste hat zwei Reiter. Unter **„Listen“** bestimmst du, was auf der Karte zu sehen ist. Unter **„Punkte“** stehen die Funde, die gerade zu sehen sind, und der Filter. Die Zahlen an den Reitern sagen, wie viele Listen eingeschaltet und wie viele Funde sichtbar sind.'),
    t('Am Computer klappt der Griff an der Kante die Leiste ein und aus; ziehst du daran, wird sie breiter. Am Handy wechselst du auch durch Wischen zwischen den beiden Reitern.'),
);

help_section('listen');
help_p(t('Eine Liste sammelt Funde und gibt ihnen Farbe und Form auf der Karte. Es gibt drei Arten von Listen:'));
help_table([
    [t('Art der Liste'), t('Wofür')],
    [t('**Artenliste**'), t('Für deine Funde, eine je Gruppe: Pilze, Flechten, Pflanzen und so weiter. Im Feld „Art“ schlägt sie Namen aus ihrer Gruppe vor, sie bringt die Fundfelder mit, und ihre Funde bekommen eine Fundnummer. Du schaltest Artenlisten in der Verwaltung ein und aus ([[arten]]).')],
    [t('**Normale Liste**'), t('Für alles andere: Parkplätze, Brandstellen, Orte, die du noch besuchen willst. Du legst sie mit „Neue Liste“ an, so viele du möchtest.')],
    [t('**Autoliste**'), t('Füllt sich selbst über einen Filter, zum Beispiel mit allen Funden aus deinem Hausrevier ([[autolisten]]).')],
]);
help_p(t('Ein Fund liegt in höchstens einer Artenliste und in beliebig vielen normalen Listen.'));
help_shot('leiste-listen', t('Der Reiter „Listen“ mit Mappen, Listen und geteilten Listen'), [5 => 'geteilt', 6 => 'exkursionen-leiste']);
help_legend([
    t('**Meine Listen.** Ein Klick auf eine Überschrift klappt ihren Teil zu. Zugeklappt zeigt sie zum Beispiel „2/5“: Zwei von fünf Listen sind eingeschaltet.'),
    t('**Eine Mappe** fasst Listen zusammen, sonst tut sie nichts. Ihr Kästchen schaltet alle Listen darin ein oder aus; ein Strich im Kästchen heißt, dass nur ein Teil eingeschaltet ist. Ein Klick auf den Namen klappt die Mappe auf und zu.'),
    t('**Eine Liste.** Das Kästchen blendet ihre Funde auf der Karte ein oder aus. Der **Stift** öffnet das Fenster „Liste bearbeiten“ ([[liste-bearbeiten]]).'),
    t('**Ohne Liste** steht nur da, solange es Funde gibt, die in keiner Liste liegen.'),
    t('**Geteilt:** Listen und Funde deiner Freunde und gemeinsame Listen ([[geteilt]]).'),
    t('**Exkursionen,** die du leitest ([[exkursionen-leiste]]).'),
    t('**Neue Liste** und **Neue Mappe.** Welche Listen in einer Mappe liegen, stellst du an jeder Liste ein.'),
]);
help_p(t('Ist keine Liste eingeschaltet, ist auch die Karte leer. Welche Listen eingeschaltet sind, merkt sich das Gerät: Am Handy kann also anderes zu sehen sein als am Computer.'));

help_section('liste-bearbeiten');
help_p(t('Das Fenster öffnest du mit dem Stift an der Liste. Es hat drei Teile und **speichert von selbst**; unten steht, ob alles gespeichert ist. Eine neue Liste entsteht, sobald sie einen Namen hat.'));
help_shot('liste', t('Das Fenster „Liste bearbeiten“ mit Aussehen, Inhalt und Teilen'), [3 => 'teilen']);
help_legend([
    t('**Aussehen:** Name, Mappe, Farbe und die Form der Markierung. Die Form wählst du aus Zeichen wie Pilz, Reh, Käfer, Feuer oder Parkplatz. Bei einer Artenliste steht der Name fest.'),
    t('**Inhalt:** Hier steht, was für eine Liste es ist. Unter **„Eigene Felder“** gibst du allen Funden dieser Liste zusätzliche Felder, zum Beispiel „Zustand der Fläche“. Ein Feld ist einzeilig, mehrzeilig oder eine Auswahl, deren Werte du durch Komma trennst. Mit dem Haken „Arten“ schlägt das Feld beim Tippen Artnamen vor.'),
    t('**Teilen:** wer die Liste sieht und was er darf ([[teilen]]).'),
]);
help_hint(t('Benennst du ein eigenes Feld um, zeigen die Funde das Feld unter dem neuen Namen leer. Mit dem alten Namen sind die Einträge wieder da.'));
help_point(t('Eine Liste löschen'));
help_p(t('„Liste löschen“ entfernt nur die Liste. **Die Funde darin bleiben erhalten.** Was in keiner anderen Liste liegt, findest du danach unter „Ohne Liste“. Eine gelöschte Liste lässt sich nicht zurückholen. Eine Artenliste kannst du nur löschen, wenn keine Funde mehr in ihr liegen.'));

help_section('teilen');
help_p(t('Du teilst eine Liste mit Freunden oder mit deinen Arbeitsgruppen ([[kontakte]]). Das geht im Fenster „Liste bearbeiten“ unter **„Teilen“**. Eine geteilte Liste gehört weiter dir, und jeder Fund gehört dem, der ihn eingetragen hat.'));
help_shot('teilen', t('Der Teil „Teilen“ mit Freunden und Arbeitsgruppen'));
help_legend([
    t('**Der Haken** teilt die Liste mit diesem Freund. Nach einer Rückfrage gilt es sofort. Dein Freund sieht jetzt alle Funde der Liste mit allen Fotos, auch die, die später dazukommen. **Ändern darf er nichts**, bis du es erlaubst.'),
    t('**Das Zahnrad** öffnet das Fenster, in dem du festlegst, was dieser Freund sieht und darf.'),
    t('**Die Zeile unter dem Namen** fasst zusammen, was gerade gilt.'),
]);
help_shot('rechte', t('Das Fenster mit dem Filter und den Rechten für einen Freund'), [1 => 'filter']);
help_legend([
    t('**Filter:** Dein Freund sieht dann nur die Funde, die dazu passen, zum Beispiel nur die aus einem bestimmten Gebiet oder nur eine Gattung. Du kannst den Filter jederzeit ändern. Hast du auf der Karte einen Bereich gezeichnet ([[filter]]), übernimmst du ihn hier mit einem Klick.'),
    t('**Alles erlauben** setzt alle Haken auf einmal.'),
    t('**Die Rechte.** Jeder Haken erlaubt genau eine Sache, jeder Freund kann andere Rechte haben. Drei haben Folgen, die du kennen solltest:'),
    t('**Übernehmen** speichert Filter und Rechte.'),
]);
help_list([
    t('**„Fotos an Punkte hängen“:** Wer ein Foto an deinen Fund hängt, wird Mitbesitzer dieses Funds ([[mitbesitz]]).'),
    t('**„Punkte in deinen Papierkorb legen“:** Zurückholen kannst nur du.'),
    t('**„eigene Punkte in die Liste setzen“:** Damit wird aus der Liste eine gemeinsame Liste ([[gemeinsame-listen]]). Das geht nur bei normalen Listen.'),
]);
help_p(
    t('Teilst du mit einer **Arbeitsgruppe**, gilt es für alle Mitglieder, auch für die, die du später aufnimmst. Hat ein Freund einen eigenen Haken und ist zugleich in der Gruppe, bekommt er beides zusammen.'),
    t('Nimmst du den Haken weg, verschwindet die Liste bei deinem Freund. An den Funden ändert sich nichts. Eine Übersicht über alles, was du teilst, steht in der Verwaltung ([[freigaben]]).'),
);
help_hint(t('Mit einer Liste sehen die anderen auch deine aufgezeichneten Wege von Touren, auf denen Funde dieser Liste liegen ([[wege]]). Der Filter für einen Freund gilt für die Funde, nicht für diese Wege.'));

help_section('autolisten');
help_p(
    t('Eine Autoliste merkt sich einen Filter statt einzelner Funde. Neue Funde, die dazu passen, stehen von selbst in ihr; was nicht mehr passt, fällt heraus. So bekommst du ein Revier, eine Gemeinde oder eine Gattung als eigene Liste, ohne deine Funde umzusortieren.'),
    t('**So legst du eine an:** Öffne Verwaltung → Organisieren ([[organisieren]]), wähle links die Listen, aus denen sie schöpfen soll, und stelle den Filter ein. Erst dann erscheint der Knopf „Autoliste …“. Was die Tabelle in diesem Moment zeigt, zeigt danach auch die Autoliste.'),
    t('Einen gezeichneten Bereich, eine Gemeinde, ein Messtischblatt, Höhe, Zeit, Text, Systematik, Gefährdung und Speisewert kann sie sich merken, die Filtergruppe „Bestimmung“ nicht. Ihr Filter lässt sich später nicht ändern. Brauchst du einen anderen, legst du eine neue Autoliste an und löschst die alte. Deine Funde bleiben davon unberührt.'),
);
help_point(t('Gemeinsam sammeln: die gemeinsame Autoliste'));
help_p(t('Willst du mit Freunden ein Gebiet kartieren, ist die gemeinsame Autoliste der richtige Weg. Jeder trägt seine Funde wie gewohnt in seine eigene Artenliste ein. Alles, was zum Filter passt, erscheint von selbst in der gemeinsamen Autoliste, und alle sehen es.'));
help_list([
    t('Lege eine Autoliste aus deinen Artenlisten an, zum Beispiel aus „Pilze“ mit einem gezeichneten Bereich.'),
    t('Öffne an ihr „Liste bearbeiten“ → „Teilen“ und klicke unter „Gemeinsam sammeln“ auf **„Freunde einladen …“**.'),
    t('Jeder Freund bekommt auf seiner Karte eine Einladung. Er sieht den Filter, das Gebiet, wer noch eingeladen ist und wie viele seiner Funde heute dazu passen. Erst wenn er zustimmt, stehen seine Funde in der Liste.'),
], true);
help_shot('einladung', t('Die Einladung in eine gemeinsame Autoliste'));
help_p(
    t('Jeder bestimmt selbst, was die anderen an **seinen** Funden dürfen, und kann das später am Stift der Liste ändern. Gebiet und Personen stehen nach dem Einladen fest. Für andere Personen oder ein anderes Gebiet legst du eine neue Autoliste an.'),
    t('Wer nicht mehr mitmachen will, wählt am Stift der Liste „Nicht mehr mitmachen“. Seine Funde verschwinden aus der Liste und bleiben in seinen eigenen Listen. Zurückkehren kann er in diese Liste nicht. Löscht der Besitzer die Autoliste, endet sie für alle; die Funde bleiben bei ihren Findern.'),
);

help_section('geteilt');
help_p(t('Unter „Geteilt“ in der Seitenleiste steht, was deine Freunde dir zeigen, nach Personen geordnet. Darunter stehen die gemeinsamen Listen ([[gemeinsame-listen]]).'));
help_shot('leiste-geteilt', t('Der Teil „Geteilt“ in der Seitenleiste'), [4 => 'chat', 5 => 'gemeinsame-listen']);
help_legend([
    t('**„Von …“** fasst zusammen, was dieser Freund mit dir teilt. Das Kästchen schaltet alles darunter ein oder aus.'),
    t('**Eine Liste deines Freunds.** Schalte sie ein, dann siehst du ihre Funde auf der Karte. Eine neu geteilte Liste ist zuerst ausgeschaltet.'),
    t('**Der Stift** öffnet ein Fenster. Es sagt dir, was du an den Funden darfst, und du gibst der Liste dort eine eigene Farbe und Form. Das gilt nur für dich, auf allen deinen Geräten. Mit **„Nicht mehr sehen“** verschwindet die Liste bei dir.'),
    t('**Die Sprechblase** öffnet den Chat mit diesem Freund oder den Chat der gemeinsamen Liste.'),
    t('**Gemeinsame Listen:** Hier setzen mehrere Personen Punkte.'),
]);
help_p(t('Unter **„Direkt geteilt“** stehen einzelne Funde, die dir ein Freund ohne Liste gezeigt hat ([[direkt]]). Die Tür an der Zeile entfernt den Fund bei dir.'));
help_p(t('Wie sich ein fremder Fund öffnet und warum manches darin nur Text ist, steht unter [[mitbesitz]]. Geteilte Funde siehst du auch ohne Empfang.'));

help_section('gemeinsame-listen');
help_p(
    t('In einer gemeinsamen Liste setzen mehrere Personen Punkte. Sie entsteht, wenn der Besitzer einer **normalen** Liste einem Freund oder einer Arbeitsgruppe das Recht „eigene Punkte in die Liste setzen“ gibt ([[teilen]]).'),
    t('**Wofür sie gedacht ist:** für kleine Arbeitslisten, die eine Gruppe zusammen pflegt. Zum Beispiel Brandflächen, Untersuchungsgebiete mit Umriss oder Stellen, die alle im Blick behalten wollen. Für gemeinsames Kartieren von Arten nimm die gemeinsame Autoliste ([[autolisten]]): Dort bleibt jeder Fund in der Artenliste seines Finders.'),
);
help_list([
    t('**Ein Punkt gehört dem, der ihn gesetzt hat.** Bearbeiten darf ihn trotzdem jeder, der in der Liste mitarbeitet.'),
    t('**Jede Änderung steht im Chat der Liste:** wer was geändert, hinzugefügt oder herausgenommen hat.'),
    t('**Löschen heißt hier: aus der Liste nehmen.** Der Punkt kommt in den Papierkorb der Liste. Jedes Mitglied kann ihn dort zurückholen ([[papierkorb]]).'),
    t('**Wer geht, nimmt seine Punkte mit.** Sie liegen danach in einer eigenen Liste mit dem Zusatz „(ehemals gemeinsam)“.'),
]);
echo '<span id="listenadministrator" class="help-anchor"></span>';
help_point(t('Listenadministrator'));
help_p(
    t('Der Besitzer einer gemeinsamen Liste ist ihr Listenadministrator. Er bestimmt, wer die Liste sieht und was jeder darf, im Fenster „Liste bearbeiten“ unter „Teilen“.'),
    t('Löscht er die Liste oder sein Konto, während andere noch mitarbeiten, geht die Liste nicht verloren. **Listenadministrator wird, wer am längsten mitarbeitet.** YASAIMAPP sagt es ihm beim nächsten Öffnen der Karte. Alle anderen bleiben dabei. Die eigenen Punkte des bisherigen Besitzers gehen mit ihm zurück in eine eigene Liste. Erst wenn niemand mehr mitarbeitet, wird die Liste wirklich gelöscht.'),
);

help_section('exkursionen-leiste');
help_p(t('Hier stehen die Exkursionen, die du leitest oder mitleitest. Schaltest du eine ein, siehst du die Funde aller Teilnehmer dieser Exkursion auf der Karte. „Alle Exkursionen“ zeigt alle zusammen. Wie du eine Exkursion anlegst, steht unter [[exkursionen]].'));

help_section('punkte');
help_p(t('Der Reiter zeigt alle Funde, die gerade auf der Karte sichtbar sind: aus den eingeschalteten Listen und durch den Filter hindurch.'));
help_shot('leiste-punkte', t('Der Reiter „Punkte“'), [1 => 'filter']);
help_legend([
    t('**Filter** klappt die Filtergruppen auf ([[filter]]). Die Zahl daran sagt, wie viele Bedingungen gerade wirken.'),
    t('**Die Anzahl** der Funde und der verschiedenen Namen.'),
    t('**Sortieren** nach Zeit, die neuesten zuerst, oder nach Namen. Nach Namen sind gleiche Arten zusammengefasst; ein Klick klappt eine Art auf.'),
    t('**Ein Fund.** Ein Klick zeigt ihn auf der Karte. Unter dem Namen stehen Fundnummer, Datum, Gemeinde, Höhe und die Zahl der Fotos. „wartet“ heißt: noch nicht übertragen. Bei einem fremden Fund steht der Name des Finders davor.'),
    t('**Der Stift** öffnet den Fund: am Computer im Fundbrowser, am Handy im Punktfenster. Am Computer erscheint er, wenn die Maus auf der Zeile steht; ein Doppelklick auf die Zeile tut dasselbe.'),
]);

help_section('filter');
help_p(
    t('Der Filter blendet Funde aus, die du gerade nicht brauchst, auf der Karte und in der Liste zugleich. Er hat acht Gruppen. **Alle Bedingungen müssen zusammen erfüllt sein.** Dieselben Gruppen gibt es unter Organisieren ([[organisieren]]) und beim Teilen einer Liste ([[teilen]]).'),
    t('**Ein eingestellter Filter bleibt eingestellt**, auch wenn du ihn zuklappst oder die App neu startest. Fehlt ein Fund auf der Karte, schau zuerst auf die Zahl am Knopf „Filter“. Der Papierkorb daneben löscht alle Bedingungen auf einmal.'),
);
help_shot('filter-gruppen', t('Die acht Gruppen des Filters'));
help_legend([
    static function (): void {
        help_p(t('**Text** sucht in Name, Notiz, allen Feldern, Fundnummer, Gemeinde, Messtischblatt und Schutzgebiet.'));
        help_shot('filter-text', t('Der Textfilter mit einer Zeile „enthält“'));
        help_p(t('Eine Zeile ist eine Bedingung. Das Zeichen vor dem Feld stellt um zwischen „enthält“ und „enthält nicht“. **Mehrere Zeilen gelten alle zugleich. Ein Komma innerhalb einer Zeile heißt oder.**'));
        help_point(t('Beispiel 1: nur zwei Arten'));
        help_p(t('Du willst alle Funde von Boletus edulis und Boletus reticulatus sehen. Schreibe beide in eine Zeile, mit Komma: `Boletus edulis, Boletus reticulatus`. Stünden sie in zwei Zeilen, müsste ein Fund beides zugleich sein, und die Karte bliebe leer.'));
        help_point(t('Beispiel 2: alles außer zwei Gattungen'));
        help_p(t('Du willst alles außer Morcheln und Verpeln. Stelle eine Zeile auf „enthält nicht“ und trage `Morchella, Verpa` ein.'));
    },
    static function (): void {
        help_p(t('**Zeit.** „Letzte Tour …“ zeigt deine letzten Ausflüge, auch die mit dir geteilten, und wählt einen davon. Oder du gibst einen Zeitraum an. Der kleine Pfeil übernimmt das Datum von „von“ nach „bis“, für einen einzelnen Tag. Der Regler „Jahre“ wählt ganze Jahre.'));
        help_shot('filter-zeit', t('Der Zeitfilter'));
        help_p(t('„ohne Fundzeit“ zeigt nur Funde, die keine Fundzeit haben. Solche entstehen meist durch einen Import.'));
    },
    static function (): void {
        help_p(t('**Ort:** Bereiche, die du selbst zeichnest, Bundesländer, Gemeinden und Messtischblätter. Bei Messtischblättern gehen auch Viertel und Sechzehntel, mehrere trennst du durch Komma.'));
        help_shot('filter-ort', t('Der Ortsfilter'));
        help_p(t('**„Bereich zeichnen …“** brauchst du, wenn du nur ein Revier oder eine Wiese sehen willst. Klicke auf der Karte eine Ecke nach der anderen an und dann auf „Fertig“ ([[flaeche]]). Bei mehreren Bereichen genügt es, wenn ein Fund in einem davon liegt. Das Kreuz am Bereich nimmt ihn wieder aus dem Filter.'));
    },
    t('**Höhe:** ein Regler mit zwei Enden, von 0 bis 2500 Metern. Steht das obere Ende ganz rechts, zählen auch höhere Funde.'),
    static function (): void {
        help_p(t('**Bestimmung** findet, was noch zu bestimmen ist.'));
        help_shot('filter-bestimmung', t('Der Filter nach Bestimmung und Material'));
        help_p(t('**„nur nicht bestimmte“** zeigt Funde mit einem offenen Zusatz im Namen (sp., cf., aff., s. l., agg.) und Funde, deren Bestimmungssicherheit „unbestimmt“ ist. Darunter wählst du einzelne Kürzel oder Stufen. „bearbeitet“ heißt: Eigene Fotos in deiner Cloud hängen am Fund.'));
    },
    t('**Systematik:** Reich, Stamm, Klasse, Ordnung, Familie, Gattung. Wählst du eine Gattung, füllen sich die Ränge darüber von selbst. Angeboten wird nur, was in deinen Funden vorkommt.'),
    t('**Gefährdung:** die Kategorien der Roten Liste. Mehrere Haken heißen: eine davon genügt. „nur Verantwortungsarten“ zeigt Arten, für die Deutschland nach der Liste der DGfM besonders verantwortlich ist.'),
    t('**Speisewert:** Speisepilz, uneinheitlich beurteilt oder Giftpilz, nach den Listen der DGfM. Eine Art kann in mehreren dieser Listen stehen.'),
]);
help_hint(t('Der Filter wirkt auch auf Wegstrecken: Ein Weg bleibt sichtbar, solange ein passender Fund an ihm liegt. Willst du einen Filter dauerhaft behalten, mach eine Autoliste daraus ([[autolisten]]).'));

/* ===== The phone's point window =========================================== */
help_section('fenster');
help_p(
    t('Am Handy bearbeitest du einen Fund im Punktfenster. Es öffnet sich nach dem Setzen eines Punktes, beim Tippen auf einen Marker und über den Stift im Reiter „Punkte“. Am Computer nimmst du dafür den Fundbrowser ([[fund]]); das Punktfenster erscheint dort nur ohne Empfang.'),
    t('Tippst du im Reiter „Punkte“ auf eine Zeile, zeigt die Karte zuerst, wo der Fund liegt. Unten erscheint eine Zeile mit seinem Namen; der Stift darin öffnet das Fenster.'),
);
help_shots([
    ['punkt-text', t('Das Punktfenster am Handy, Reiter „Text“'), [1 => 'angaben', 2 => 'fenster', 3 => 'art', 5 => 'loeschen']],
    ['punkt-anhaenge', t('Das Punktfenster am Handy, Reiter „Anhänge“'), [6 => 'fotos']],
    ['punkt-fundpunkt', t('Das Punktfenster am Handy, Reiter „Fundpunkt“'), [7 => 'fundpunkt']],
], true);
help_legend([
    t('**Der Kopf** zeigt den Namen des Funds, darunter Fundnummer, Genauigkeit und Höhe.'),
    t('**Die drei Reiter.** „Text“ enthält alle Angaben, „Anhänge“ die Fotos, Sequenzen und Dateien, „Fundpunkt“ den Ort und die Listen.'),
    t('**Text:** Art, Fundfelder, Notiz, Fundnummer, Fundzeit und Koordinaten. Was die einzelnen Felder tun, steht unter [[angaben]].'),
    t('**Die Fußzeile.** „Foto“ öffnet die Kamera. „Speichern“ speichert die Angaben und schließt das Fenster.'),
    t('**Der Papierkorb** löscht den Fund ([[loeschen]]).'),
    t('**Anhänge:** die Fotos, nach Motivnamen geordnet ([[fotos]]). Sequenzen und Dateien findest du unter eigenen Knöpfen, sobald es welche gibt ([[dateien]]).'),
    t('**Fundpunkt:** die Richtung zum Fund, Marker verschieben, Umriss, direkt teilen und die Listen ([[fundpunkt]]).'),
]);
help_p(t('**Das Punktfenster speichert nicht von selbst.** Schließt du es mit Änderungen, fragt es: speichern oder verwerfen? Fotos sind die Ausnahme, sie hängen sofort am Fund. Hat sich die Seite geschlossen, während die Kamera offen war, stehen deine Eingaben danach wieder da.'));

help_section('aufsammlung');
help_p(
    t('Eine Aufsammlung ist Material, aus dem du die Arten erst zu Hause bestimmst: Losung vom Reh, Rinde in der feuchten Kammer, Streu. Du setzt im Wald **einen** Punkt und trägst später alle Arten ein, die daran wachsen.'),
);
help_shot('aufsammlung', t('Eine Aufsammlung mit den Arten, die aus ihr bestimmt wurden'));
help_list([
    t('**Anlegen:** Wähle nach „Punkt setzen“ im Fenster den Knopf „Aufsammlung“ ([[tour]]). Gib ihr eine Bezeichnung, zum Beispiel „Rehlosung am Waldrand“.'),
    t('**In Kultur:** Trage ein, seit wann das Material in Kultur ist und wann du die Kultur beendet hast.'),
    t('**Art hinzufügen:** Jede Art, die du bestimmst, wird ein eigener Fund mit eigenen Fotos und eigener Fundnummer. Ort, Datum und Finder übernimmt sie von der Aufsammlung. YASAIMAPP rechnet dazu aus, nach wie vielen Tagen die Art erschienen ist.'),
    t('**In Fund umwandeln:** War es doch ein einzelner Fund, machst du aus einer Aufsammlung ohne Arten einen normalen Fund. Zurück geht das nicht.'),
], true);
help_p(t('Auf der Karte steht nur der Marker der Aufsammlung; eine Zahl zeigt, wie viele Arten er enthält. Ändern sich Ort oder Sammeldatum, änderst du sie an der Aufsammlung, und alle Arten ziehen mit. Aufsammlungen haben eine eigene Nummernreihe ([[fundnummer]]).'));
help_hint(t('Liegt eine Aufsammlung in einer gemeinsamen Liste, können auch andere Arten daraus eintragen. Diese Funde gehören dann ihnen. Arten eintragen geht nur mit Verbindung.'));

help_section('ohne-empfang');
help_p(
    t('Im Wald fehlt oft der Empfang. YASAIMAPP funktioniert dort weiter, wenn du die Karte vorher einmal mit Verbindung geöffnet hast. Deine Funde und Listen, die mit dir geteilten Funde und die Namen für die Artvorschläge liegen dann schon auf dem Gerät.'),
    t('**Lade vorher die Karte des Gebiets**, in das du gehst ([[gebiete]]). Ohne sie siehst du nur Kartenteile, die du kurz zuvor schon angesehen hast.'),
);
help_table([
    [t('Geht ohne Empfang'), t('Braucht eine Verbindung')],
    [t('Punkte setzen, Funde bearbeiten und löschen'), t('Fundbrowser und Verwaltung')],
    [t('Fotos aufnehmen'), t('Fotos aus einer Datei hochladen, Dateien und Sequenzen')],
    [t('Standort, Richtung zum Fund, Koordinaten suchen'), t('Ortsnamen suchen')],
    [t('Artnamen vorschlagen'), t('Internet-Links, Listen teilen, Mappen')],
]);
help_p(
    t('Was du ohne Empfang einträgst, wartet auf dem Gerät und wird übertragen, sobald du wieder Verbindung hast. Dafür musst du YASAIMAPP geöffnet haben. Eine Anzeige wie „3 lokal“ sagt dir, wie viele Eingaben noch warten. Über **„Ansehen“** siehst du sie und stößt die Übertragung selbst an.'),
);
help_list([
    t('**„Eine Änderung wurde nicht gespeichert“:** Der Server hat eine Eingabe abgelehnt, zum Beispiel weil dir das Recht dazu fehlt. Das Fenster nennt den Grund.'),
    t('**„Überschriebene Änderungen“:** Du hast dasselbe Feld auf zwei Geräten geändert. Es gilt die jüngere Eingabe, die andere kannst du hier zurückholen.'),
    t('**„Der Gerätespeicher ist voll“:** Lade die Seite nicht neu, sondern sorge zuerst für Empfang, damit deine Eingaben übertragen werden. Danach machst du unter Offline Platz ([[offline]]).'),
]);
