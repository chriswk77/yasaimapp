<?php
/**
 * The help, chapter 3: the administration, tab by tab in the order of its row.
 */

declare(strict_types=1);

help_section('verwaltung');
help_p(t('In der Verwaltung stellst du ein, wie YASAIMAPP arbeitet. Hier ordnest du auch viele Funde auf einmal, verbindest deine Cloud und lädst Karten für unterwegs. Sie öffnet sich mit dem Reiter, den du zuletzt benutzt hast.'));
help_shot('verwaltung', t('Die Reiter der Verwaltung'));
help_table([
    [t('Reiter'), t('Wofür')],
    [t('**Einstellungen** [[einstellungen]]'), t('Konto, Farben, Sprache, Artenlisten, Fundnummern, Fotos, DGfM-Kartierung, Geräte.')],
    [t('**Kontakte** [[kontakte]]'), t('Freunde und Arbeitsgruppen.')],
    [t('**Offline** [[offline]]'), t('Karten und Schutzgebiete für unterwegs.')],
    [t('**Gemeinsam** [[gemeinsam]]'), t('Was du teilst und was andere mit dir teilen; Exkursionen.')],
    [t('**Organisieren** [[organisieren]]'), t('Deine Funde als Tabelle: umsortieren, nummerieren, exportieren.')],
    [t('**Cloud** [[cloud]]'), t('Der Speicher für deine Fotos und die Datensicherung.')],
    [t('**Bildarchive** [[bildarchive]]'), t('Ältere Fotos, die nicht zu Funden in YASAIMAPP gehören.')],
    [t('**Import** [[import]]'), t('Funde aus anderen Programmen übernehmen.')],
    [t('**Papierkorb** [[papierkorb]]'), t('Gelöschte Funde zurückholen oder endgültig entfernen.')],
]);
help_p(t('Am Handy stehen die Reiter in einem Menü oben auf der Seite. Einen Knopf „Speichern“ gibt es für jeden Abschnitt einzeln. Er ist blass, solange du nichts geändert hast.'));

/* ===== Settings =========================================================== */
help_section('einstellungen');
help_p(t('Manches gilt für dein Konto und damit auf allen Geräten, anderes nur für das Gerät, an dem du gerade sitzt:'));
help_table([
    [t('Gilt für dein Konto'), t('Gilt nur für dieses Gerät')],
    [t('Name, E-Mail-Adresse, Passwort, Sprache'), t('Hintergrund und Markierungsfarbe')],
    [t('Artenlisten, Arbeitsnamen, Fundnummern'), t('welche Listen eingeschaltet sind, Filter, Grundkarte')],
    [t('Maßstab-Vorlagen, Farben der Messlinien, Wasserzeichen'), t('Mikroskop-Kamera')],
    [t('DGfM-Kartierung'), t('heruntergeladene Karten, Schutzgebiete und das KI-Werkzeug')],
]);

help_section('konto');
help_list([
    t('**Vor- und Nachname** stehen bei deinen Funden als Finder. Auch deine Freunde sehen sie.'),
    t('**E-Mail-Adresse:** Damit meldest du dich an. **Bestätige sie** über den Link, den YASAIMAPP dir schickt. Ohne bestätigte Adresse kannst du ein vergessenes Passwort nicht selbst zurücksetzen. Änderst du die Adresse, gilt die neue erst, wenn du den Link in der Mail angeklickt hast.'),
    t('**Passwort:** mindestens zehn Zeichen. Nach einer Änderung meldest du dich auf deinen anderen Geräten neu an und koppelst die App neu ([[geraete]]).'),
]);
help_p(t('**Konto löschen:** Schreibe dem Betreiber von der E-Mail-Adresse, mit der du angemeldet bist. Seine Adresse und was dabei gelöscht wird, steht in der Datenschutzerklärung. Der Link dazu steht auf der Seite „Konto“.'));

help_section('oberflaeche');
help_p(
    t('**Farben:** Wähle einen dunklen oder hellen Hintergrund und eine Markierungsfarbe. Das gilt sofort und nur für dieses Gerät. Du kannst also am Handy hell und am Computer dunkel arbeiten.'),
    t('**Sprache:** Deutsch, Englisch oder automatisch wie dein Gerät. Sie gilt auf allen Geräten. Was du selbst eingibst, wird nicht übersetzt.'),
);
help_shot('oberflaeche', t('Farben und Sprache in den Einstellungen'));

help_section('arten');
help_p(t('**Artenlisten.** Für jede Gruppe gibt es eine Liste: Pilze, Flechten, Pflanzen, Insekten, Vögel und weitere. Pilze, Flechten und Pflanzen sind von Anfang an eingeschaltet. Setzt du einen weiteren Haken und speicherst, erscheint die Liste in der Seitenleiste ([[listen]]). Ausschalten kannst du nur eine Artenliste ohne Funde.'));
help_shot('arten', t('Die Artenlisten in den Einstellungen'));
help_p(t('**„Schon gefundene Arten zuerst vorschlagen“** ordnet die Vorschläge im Feld „Art“ ([[art]]). Ohne den Haken stehen sie nach dem Alphabet.'));
help_point(t('Arbeitsnamen'));
help_p(t('Ein Arbeitsname ist für eine Art, die in keiner Namensliste steht, zum Beispiel eine, die gerade erst beschrieben wird. Du legst Gattung und Namen fest, dazu wenn nötig einen Zusatz wie „sp. nov.“ oder „ined.“. Danach wird er vorgeschlagen wie jeder andere Name. Du kannst ihn mit Freunden teilen.'));
help_p(t('Ist die Art veröffentlicht, klicke an ihrem Namen auf „Veröffentlicht als …“. YASAIMAPP benennt dann alle Funde um, auch die deiner Freunde, die den Arbeitsnamen benutzt haben.'));

help_section('fundnummer');
help_p(t('Jeder Fund in einer Artenliste bekommt eine Fundnummer. Ohne eigenes Muster vergibt YASAIMAPP Nummern wie `Y-123`. Mit einem Muster bestimmst du selbst, wie sie aussehen:'));
help_table([
    [t('Baustein'), t('Steht für'), t('Beispiel')],
    ['`JJJJ`, `JJ`', t('das Jahr'), '`2026`, `26`'],
    ['`MM`, `TT`', t('Monat und Tag'), '`08`, `14`'],
    ['`NNNN`', t('die laufende Nummer mit so vielen Stellen, wie N dastehen'), '`0042`'],
    [t('alles andere'), t('bleibt, wie du es schreibst'), '`AB-`'],
]);
help_shot('fundnummer', t('Das Muster für die Fundnummer mit Vorschau'));
help_p(
    t('Aus `AB-JJJJ-NNNN` wird also `AB-2026-0042`. Führst du schon ein Fundbuch auf Papier, trage einfach deine letzte Nummer ein, zum Beispiel `00543`; YASAIMAPP zählt mit 00544 weiter. Unter dem Feld siehst du, welche Nummer dein nächster Fund bekommt.'),
    t('Steht ein Datum im Muster, kannst du die Zählung jedes Jahr, jeden Monat oder jeden Tag neu beginnen lassen. Aufsammlungen und Belege können eine eigene Nummernreihe haben.'),
);
help_hint(t('Ein neues Muster gilt nur für neue Funde. Ältere Funde nummerierst du unter Organisieren um ([[auswahl]]).'));

help_section('messen');
help_p(t('Der Reiter „Fotos“ hat vier Teile:'));
help_list([
    t('**Messen:** Farbe und Schriftgröße von Maßstabsbalken und Messlinien.'),
    t('**Maßstab-Vorlagen:** Eine Vorlage sagt, wie viele Mikrometer ein Pixel ist, eine je Objektiv.'),
    t('**Mikroskop-Kamera:** eine Kamera an diesem Computer einrichten ([[mikroskop]]).'),
    t('**Export:** Vorlagen für Wasserzeichen. Eine Vorlage besteht aus einem Hinweis wie „© Name 2026“, einem Schutzgitter über das ganze Foto oder deinem Logo.'),
]);
help_shot('vorlagen', t('Die Seite „Maßstab-Vorlagen“'));
help_point(t('Eine Maßstab-Vorlage anlegen'));
help_list([
    t('Fotografiere mit dem Objektiv ein Objektmikrometer, mit derselben Kamera und denselben Einstellungen wie später deine Präparate.'),
    t('Klicke auf „Neue Vorlage …“, wähle das Foto und gib der Vorlage einen Namen, zum Beispiel „100x Öl“.'),
    t('Trage eine Länge ein, die du auf dem Mikrometer ablesen kannst, und klicke auf ihren Anfang und ihr Ende. Je länger die Strecke, desto genauer.'),
], true);
help_p(t('Für ein zweites Mikroskop legst du mit „Neues Gerät …“ eigene Vorlagen an. Vorlagen brauchen eine verbundene Cloud, weil das Eichbild dort liegt.'));
help_p(t('**Mikrofotos verkleinern:** Von Anfang an verkleinert YASAIMAPP Mikrofotos beim Hochladen auf 2048 Pixel. Das spart viel Platz, und für Messungen genügt es. Willst du die volle Größe behalten, nimm den Haken weg.'));

help_section('dgfm');
help_p(t('Du kannst deine Pilzfunde an die Kartierung der Deutschen Gesellschaft für Mykologie melden. **Das ist zuerst ausgeschaltet.** Mit deiner Zustimmung gehen sie zweimal im Jahr, Anfang Juni und Anfang Dezember, von selbst an die Landeskoordinatoren, zusammen mit deinem Namen und deiner E-Mail-Adresse.'));
help_shot('dgfm', t('Die Seite „DGfM-Kartierung“'));
help_list([
    t('**Welche Funde gehen mit?** Funde aus Deutschland, mit Datum, mit einem Namen aus der Artenliste der DGfM und sicher bestimmt. Namen mit cf., aff. oder sp. bleiben hier.'),
    t('**Wie genau wird der Ort gemeldet?** Zuerst nur der Quadrant des Messtischblatts, das sind etwa 5,5 × 6 Kilometer. Nach deiner Zustimmung erscheint der Reiter „Genauigkeit“. Dort wählst du feinere Stufen und legst Ausnahmen fest, etwa für Speisepilze, Rote-Liste-Arten oder einzelne Arten. Passen mehrere Regeln, gilt die gröbste. Auf dieser Seite gilt jede Änderung sofort.'),
    t('**Berichtigungen** gehen beim nächsten Termin von selbst mit, wenn du einen gemeldeten Fund umbenennst oder löschst.'),
]);
help_p(t('Du kannst die Zustimmung jederzeit zurücknehmen: Haken weg, speichern. Was schon gemeldet ist, bleibt dort. Voraussetzung ist eine bestätigte E-Mail-Adresse ([[konto]]).'));

help_section('geraete');
help_p(t('**Gekoppelte Apps:** Damit die Android-App deine aufgezeichneten Wege hochladen kann, koppelst du sie einmal mit deinem Konto. Klicke auf „Gerät hinzufügen“, gib dem Gerät einen Namen und scanne den QR-Code mit dem Handy. Bist du schon am Handy, tippe auf „In der App öffnen“. Der Schlüssel wird nur dieses eine Mal gezeigt; geht er verloren, koppelst du einfach neu.'));
help_shot('geraete', t('Gekoppelte Apps und angemeldete Browser'));
help_p(t('**Angemeldete Browser** zeigt, wo du mit „Angemeldet bleiben“ angemeldet bist. **Hast du ein Handy verloren, trenne es hier und melde seine Browser ab.** Danach kommt es nicht mehr an deine Funde.'));

/* ===== Contacts =========================================================== */
help_section('kontakte');
help_p(t('Mit Freunden kannst du Listen teilen, gemeinsam kartieren und chatten. **Eine Freundschaft allein zeigt noch niemandem deine Funde.** Was jemand sieht, bestimmst du beim Teilen ([[teilen]]).'));

help_section('freunde');
help_shot('freunde', t('Die Seite „Freunde“ mit Freundesliste und Anfragen'));
help_legend([
    t('**Deine Freunde.**'),
    t('**Melden:** Benimmt sich jemand daneben, schickst du damit eine Nachricht an den Betreiber. Die Freundschaft bleibt bestehen, der andere erfährt nichts davon.'),
    t('**Blockieren** beendet die Freundschaft.'),
    t('**Neu:** Suche nach Name oder E-Mail-Adresse. Ein Klick auf die Person schickt die Anfrage sofort ab. Sie braucht ein Konto bei YASAIMAPP.'),
    t('**Anfragen,** die auf dich warten, nimmst du hier an oder lehnst sie ab. Auch die Karte zeigt sie dir.'),
]);
help_point(t('Was beim Blockieren geschieht'));
help_p(t('Eure Freundschaft endet, der gemeinsame Chat wird gelöscht. Ihr verlasst gegenseitig eure Arbeitsgruppen und geteilten Listen, und ihr findet euch in der Suche nicht mehr. Seid ihr beide in der Liste einer dritten Person, bleibt ihr dort, seht aber die Funde des anderen nicht mehr. Deine eigenen Funde und Fotos bleiben vollständig.'));
help_p(t('Unter „Blockierte Personen“ hebst du die Blockierung wieder auf. Danach könnt ihr euch neu anfragen; das Frühere kommt nicht von selbst zurück.'));

help_section('gruppen');
help_p(t('Eine Arbeitsgruppe fasst Freunde zusammen, damit du mit allen auf einmal teilen kannst, zum Beispiel „Kartierung Nordhang“. Lege sie mit „Neu“ an, klicke sie an und nimm rechts Freunde auf.'));
help_hint(t('**Wer in die Gruppe kommt, sieht sofort alles, was du mit ihr teilst.** Entfernst du jemanden, sieht er es sofort nicht mehr. In den Arbeitsgruppen siehst du nur deine eigenen, nicht die, in denen andere dich führen.'));

/* ===== Offline ============================================================ */
help_section('offline');
help_p(t('Hier lädst du herunter, was du ohne Empfang brauchst. Alles liegt nur auf dem Gerät, auf dem du es lädst. **Lade es also dort, wo du es im Wald benutzt:** am Handy, und in der App oder in dem Browser, mit dem du kartierst ([[app-browser|App oder Browser?]]).'));

help_section('gebiete');
help_p(t('Ein Offline-Gebiet besteht aus zwei Dingen: dem **Umriss**, den du auf allen deinen Geräten siehst, und den **Karten**, die nur auf diesem Gerät liegen.'));
help_shot('gebiete', t('Die Liste der Offline-Gebiete'));
help_list([
    t('**„Neu“** führt dich zur Karte. Umrande das Gebiet, Ecke für Ecke ([[flaeche]]), und gib ihm einen Namen.'),
    t('**„Herunterladen“** öffnet ein Fenster. Wähle die Karten, zum Beispiel OpenStreetMap und Luftbild. Daneben steht, wie viel Platz jede braucht.'),
    t('**Wähle die höchste Zoomstufe.** Stufe 18 reicht für die Suche im Wald. Stufe 19 zeigt mehr, braucht aber etwa viermal so viel Platz.'),
    t('**Lege fest, wie lange die Karten bleiben sollen**, zum Beispiel vier Wochen oder dauerhaft. Danach löscht YASAIMAPP sie von selbst, der Umriss bleibt.'),
], true);
help_shot('laden', t('Das Fenster „Karten auf dieses Gerät“'));
help_p(t('Lade im WLAN und sperre das Handy dabei nicht, sonst hält das Laden an. Wird es unterbrochen, macht „Weiterladen“ dort weiter.'));
help_table([
    [t('Knopf'), t('Was er tut')],
    [t('**Zeigen/Editieren**'), t('Springt zum Gebiet. Dort änderst du den Umriss.')],
    [t('**Vom Gerät löschen**'), t('Entfernt nur die Karten von diesem Gerät. Damit machst du Platz.')],
    [t('**Löschen**'), t('Entfernt das ganze Gebiet, auf allen Geräten.')],
]);

help_section('daten');
help_list([
    t('**Schutzgebiete:** Klicke auf ein Bundesland, dann liegen seine Nationalparke, Naturschutz- und FFH-Gebiete auf dem Gerät. Ein weiterer Klick löscht sie wieder. Bist du nahe an einer Landesgrenze unterwegs, lade beide Länder.'),
    t('**KI-Werkzeug:** die Dateien für „Entfernen“ und „Erweitern“ bei der Fotobearbeitung ([[ausbessern]]).'),
    t('**Volle Fotos:** Der Computer hebt Fotos auf, die du in voller Größe angesehen hast. Sie öffnen sich dann schneller. Wie viel Platz sie höchstens belegen, stellst du hier ein.'),
]);
help_shot('daten', t('Die Karte der Bundesländer unter „Offline-Daten“'));
help_hint(t('Die Artnamen für die Vorschläge lädt YASAIMAPP von selbst.'));

/* ===== Together =========================================================== */
help_section('gemeinsam');
help_p(t('Es gibt fünf Wege, Funde mit anderen zu teilen oder gemeinsam zu sammeln:'));
help_table([
    [t('Weg'), t('Wann er passt')],
    [t('**Eine Liste teilen** [[teilen]]'), t('Freunde sollen deine Funde sehen, alle oder nur einen Teil.')],
    [t('**Gemeinsame Autoliste** [[autolisten]]'), t('Ihr kartiert zusammen ein Gebiet; jeder behält seine Funde in seiner Artenliste.')],
    [t('**Gemeinsame Liste** [[gemeinsame-listen]]'), t('Ihr pflegt zusammen eine kleine Arbeitsliste, zum Beispiel Brandflächen.')],
    [t('**Direkt teilen** [[direkt]]'), t('Du willst einem Freund einen einzelnen Fund zeigen.')],
    [t('**Exkursion** [[exkursionen]]'), t('Viele Leute sammeln einen Tag lang für dich, auch ohne Konto.')],
]);
help_hint(t('**Wer einen Fund sieht, sieht ihn ganz:** genaue Stelle, alle Felder, Notiz und alle Fotos.'));

help_section('freigaben');
help_p(t('Die Seite „Geteilt“ zeigt auf einen Blick, wer was sieht. „Nach Freunden“ beantwortet die Frage: Was sieht dieser Freund von mir? Der Stift führt zur Liste auf der Karte, dort änderst du die Rechte.'));
help_shot('geteilt', t('Die Übersicht „Geteilt“ in der Verwaltung'));
help_p(t('Unter „Mit dir geteilt“ stehen die Listen deiner Freunde. Die Tür „Nicht mehr sehen“ entfernt eine Liste bei dir. Zurück bekommst du sie nur, wenn dein Freund sie erneut mit dir teilt.'));

help_section('direkt');
help_p(t('Einen einzelnen Fund zeigst du einem Freund am Fund selbst: Reiter „Fundpunkt“, Haken neben dem Namen ([[fundpunkt]]). Es gilt sofort, und dein Freund bekommt eine Nachricht im Chat. Er sieht den Fund mit allen Fotos, ändern kann er nichts.'));
help_p(t('Die Seite „Direkt geteilt“ zeigt links, was du so teilst, und rechts, was dir andere so zeigen. Nimmst du den Haken weg, sieht dein Freund den Fund nicht mehr.'));

help_section('exkursionen');
help_p(t('Mit einer Exkursion sammeln viele Leute in einem festen Zeitraum für dich. **Die Teilnehmer brauchen kein Konto.** Sie scannen einen QR-Code, geben ihren Namen an und setzen Punkte. Du bekommst alle Funde.'));
help_shot('exkursionen', t('Die Liste deiner Exkursionen'));
help_list([
    t('**Anlegen:** Klicke auf „Neu“ und trage Name und Zeitfenster ein. Du bestimmst, ob Fotos erlaubt sind und wie viele. Weitere Leiter wählst du aus deinen Freunden.'),
    t('**Karte für unterwegs:** Wähle eines deiner Offline-Gebiete ([[gebiete]]). Die Teilnehmer laden es sich dann aufs Handy.'),
    t('**Einladen:** „QR“ zeigt den Code und den Link. Schicke ihn vorher herum: Wer schon zu Hause beitritt, kann die Karte im WLAN laden. Funde eintragen geht ab dem Start.'),
    t('**Unterwegs:** Gäste sehen nur ihre eigenen Funde. Du siehst alle, in der Seitenleiste unter „Exkursionen“ ([[exkursionen-leiste]]).'),
    t('**Danach:** Die Exkursion steht unter Organisieren → Touren. Dort bearbeitest und exportierst du ihre Funde und machst einen Fundbericht daraus ([[export]]).'),
], true);
help_p(t('Wer ein Konto hat, nimmt damit teil. Seine Funde bleiben seine eigenen, du darfst sie bearbeiten. Ein Gast, der seine E-Mail-Adresse angegeben hat, bekommt seine Funde später in sein Konto, sobald er eines mit dieser bestätigten Adresse hat.'));
help_p(t('Nach dem Ende zeigt der Link eine Abschlussseite mit Karte und Artenliste, ohne Namen. Jeder, der den Link hat, kann sie sehen.'));
help_hint(t('**Löschst du eine Exkursion, sind die Funde der Gäste endgültig weg**, samt Fotos. Exportiere sie vorher. Funde von Teilnehmern mit Konto bleiben bei ihnen.'));

/* ===== Organising ========================================================= */
help_section('organisieren');
help_p(t('Hier stehen deine Funde als Tabelle. Das ist der Ort, um viele auf einmal zu ändern, zu nummerieren oder herauszugeben.'));
help_shot('organisieren', t('Organisieren mit Listen, Tabelle und Knöpfen'), [3 => 'filter', 6 => 'auswahl']);
help_legend([
    t('**Listen und Touren.** Hake an, was die Tabelle zeigen soll. Ist nichts angehakt, zeigt sie alles.'),
    t('**Der Stift** an einer Liste oder Tour: umbenennen, in eine Mappe legen, mit einer anderen zusammenführen, löschen. Beim Zusammenführen ziehen alle Funde um, und die erste Liste verschwindet.'),
    t('**Filter und Spalten.** Der Filter arbeitet wie auf der Karte ([[filter]]). „Spalten“ bestimmt, was die Tabelle zeigt.'),
    t('**Der Tabellenkopf:** Der Pfeil sortiert, das Feld darunter sucht in dieser Spalte.'),
    t('**Ein Fund.** Der Stift öffnet ein Fenster mit seinen Angaben, ein Klick auf ein Foto das Fotofenster.'),
    t('**Die Knöpfe** für die gewählten Funde ([[auswahl]]). Es erscheinen nur die, die gerade möglich sind.'),
]);
help_p(t('Neue Mappen, Farben und das Teilen gehören zur Seitenleiste der Karte ([[leiste]]).'));

help_section('auswahl');
help_p(t('Hake Funde in der Tabelle an. **Das Kästchen im Tabellenkopf wählt alle Funde, die der Filter durchlässt**, auch die weiter unten. Dann wählst du, was mit ihnen geschehen soll:'));
help_table([
    [t('Knopf'), t('Was er tut')],
    [t('**Listen …**'), t('Legt die Funde in Listen oder nimmt sie heraus. Ein Strich im Kästchen heißt: Ein Teil der Funde liegt schon darin. Nur was du anklickst, ändert sich.')],
    [t('**Tour …**'), t('Gibt allen eine Tour. Leiter können Funde auch einer Exkursion zuordnen.')],
    [t('**Feld setzen …**'), t('Trägt in alle denselben Wert ein, zum Beispiel den Finder. Was vorher dort stand, wird überschrieben.')],
    [t('**Fundnummern …**'), t('Vergibt neue Nummern. Das Fenster fragt Schritt für Schritt und zeigt jede neue Nummer, bevor es speichert. Auf Wunsch kommen die alten Nummern in die Notiz.')],
    [t('**In den Papierkorb**'), t('Legt alle gewählten Funde in den Papierkorb ([[papierkorb]]).')],
]);
help_hint(t('„Feld setzen“ und „Fundnummern“ lassen sich nicht rückgängig machen. Exportiere die Funde vorher als CSV, dann hast du den alten Stand ([[export]]).'));
help_p(t('**„Autoliste …“** erscheint, sobald ein Filter eingestellt ist. Sie wird aus den Listen links und dem Filter gemacht, nicht aus den angehakten Funden ([[autolisten]]).'));

help_section('export');
help_p(t('**„Export …“** gibt die gewählten Funde als Datei heraus. **Ist kein Fund gewählt, nimmt YASAIMAPP alle, die die Tabelle zeigt.**'));
help_table([
    [t('Format'), t('Wofür')],
    ['**CSV**', t('Tabelle für Excel oder LibreOffice, mit allen Angaben. Auch geeignet, um Funde wieder zu importieren.')],
    ['**GeoJSON**', t('Für Kartenprogramme wie QGIS.')],
    ['**KML**', t('Für Google Earth.')],
    ['**GPX**', t('Für GPS-Geräte.')],
    [t('**MykIS-Tabelle**'), t('Für die Pilzkartierung der DGfM, wenn du deine Funde selbst abgeben willst. Wie genau der Ort mitgeht, wählst du im Fenster.')],
]);
help_p(t('Fotos sind in keiner dieser Dateien.'));
help_hint(t('Zeigt ein Tabellenprogramm beim Messtischblatt etwas wie `27/2` statt `5815/431`, hat es den Schrägstrich als Rechnung verstanden. In der Datei steht der richtige Wert.'));
help_point(t('Der Fundbericht'));
help_p(t('„Fundbericht …“ macht aus denselben Funden ein Dokument zum Drucken oder Speichern als PDF. Du wählst Liste oder Kacheln, die Größe der Fotos, eine Übersichtskarte und welche Angaben darin stehen. Auf Wunsch fasst er gleiche Arten zu einer Zeile zusammen. Messwerte und Sequenzen druckt er mit.'));
help_shot('fundbericht', t('Das Fenster „Fundbericht“'));

/* ===== The cloud ========================================================== */
help_section('cloud');
help_p(t('Eine Cloud ist ein Speicher im Internet, der dir gehört. YASAIMAPP legt dort **deine Fotos in voller Größe** und jede Nacht eine **Sicherung deiner Funde** ab. Es bekommt nur einen eigenen Ordner; deine übrigen Dateien sieht es nicht.'));
help_shot('cloud', t('Die Seite „Cloud“ mit den Anbietern'));
help_table([
    [t('Anbieter'), t('Fotos'), t('Datensicherung')],
    ['**pCloud**', t('ja'), t('ja')],
    ['**Google Drive**', t('ja'), t('ja')],
    ['**OneDrive**', t('noch nicht'), t('ja')],
    [t('**S3-Speicher**'), t('noch nicht'), t('ja')],
]);
help_p(t('Klicke auf „Verbinden“ und stimme auf der Seite des Anbieters zu. Mit einer Cloud kannst du Fotos aus Dateien hochladen, mikroskopieren, Fotos bearbeiten und Dateien an Funde hängen. Ohne Cloud bleiben kleine Belegfotos auf dem Server von YASAIMAPP.'));
help_point(t('Was in deiner Cloud liegt'));
help_p(t('Funde mit Artnamen liegen unter `Arten`, geordnet nach Gruppe, Gattung und Art, mit einem Ordner je Fund. Punkte aus normalen Listen liegen unter `Listen`, gelöschte Funde unter `Papierkorb`. Eine Datei heißt zum Beispiel:'));
help_p('`Boletus edulis 2026-08-14 DE,NI, Rusteberg 01 Hauptmotiv.jpg`');
help_p(t('**Benennst du einen Fund um, ändern sich auch die Namen in der Cloud von selbst.** Verschiebe die Dateien dort nicht von Hand. In die Fotodateien schreibt YASAIMAPP außerdem die Koordinaten des Funds, den Maßstab und, wenn der Fund sicher bestimmt ist, den Artnamen. Bedenke das, wenn du eine Datei direkt aus der Cloud weitergibst. „Foto exportieren“ lässt den Fundort weg ([[exportieren]]).'));
help_point(t('Einstellungen der Cloud'));
help_list([
    t('**Volle Größe auch über mobile Daten:** Ohne diesen Haken lädt das Handy Fotos aus der Kamera unterwegs verkleinert hoch. Im WLAN gehen sie immer in voller Größe.'),
    t('**Verbindung prüfen** sagt, ob alles klappt und wie viel Platz belegt ist.'),
    t('**In andere Cloud umziehen …** kopiert alle Fotos zu einem anderen Anbieter. Das läuft von selbst weiter, auch wenn du den Browser schließt. In der alten Cloud wird nichts gelöscht.'),
    t('**Trennen** beendet die Verbindung. Deine Dateien bleiben in der Cloud, YASAIMAPP kann sie aber nicht mehr zeigen.'),
]);
help_hint(t('**Kommen Fotos nicht in deine Cloud**, etwa weil sie voll ist, liegen sie zuerst auf dem Server von YASAIMAPP. Du bekommst eine E-Mail und eine Meldung auf der Karte. Frühestens nach sieben Tagen werden sie dort gelöscht. Lade sie vorher herunter oder mach Platz in deiner Cloud.'));

help_section('sicherung');
help_p(t('Jede Nacht schreibt YASAIMAPP deine Funde als Tabellen in den Ordner `Datensicherung` in deiner Cloud, eine Datei je Monat, zum Beispiel `Funde 2026-08.csv`. Du musst nichts dafür tun. „Jetzt sichern“ erledigt es sofort. Gesichert werden deine eigenen Funde, nicht die deiner Freunde. Mit dem Import holst du die Tabellen wieder herein ([[import]]).'));
help_p(t('**Ein Spiegel, kein Archiv:** Löschst du einen Fund, fehlt er in der nächsten Nacht auch in der Sicherung. Gegen versehentliches Löschen schützt dich der Papierkorb ([[papierkorb]]).'));

/* ===== Archives, import, trash ============================================ */
help_section('bildarchive');
help_p(t('Hast du viele Fotos aus früheren Jahren, die nach Arten benannt oder sortiert sind? Dann hänge den Ordner hier an. YASAIMAPP liest die Artnamen aus Ordnern und Dateinamen und zeigt die Fotos bei der passenden Art. **Es entstehen keine Funde**, und in deinem Ordner ändert sich nichts.'));
help_list([
    t('Erzeuge bei pCloud für den Ordner einen Link zum Teilen. Andere Anbieter gehen hier noch nicht.'),
    t('Füge den Link in das Feld ein und klicke auf „Anhängen“.'),
    t('YASAIMAPP zeigt, welche Namen es nicht erkannt hat. Schreibe die Art daneben oder hake „weglassen“ an.'),
], true);
help_shot('bildarchive', t('Die Seite „Bildarchive“'));
help_p(t('Die Fotos findest du im Fundbrowser unter „Bildarchive“ ([[kacheln]]) und in der Bestimmung unter „Funde“ ([[bestimmung]]). YASAIMAPP liest den Ordner jede Nacht neu.'));
help_hint(t('**Alle deine Freunde sehen das Archiv, sobald du den Ordner anhängst**, auch die Fundorte. Unter „Freunde“ auf dieser Seite legst du für jeden fest, ob er die Fotos, die Fundorte und welche Arten er sieht.'));

help_section('import');
help_p(t('Funde aus anderen Programmen holst du mit einer Datei herein. YASAIMAPP erkennt das Format selbst.'));
help_shot('import', t('Die Fläche für die Dateien beim Import'));
help_table([
    [t('Woher'), t('Welche Datei')],
    [t('**Meine Pilze**'), t('die CSV-Datei aus der App')],
    [t('**Google Maps**'), t('die ZIP-Datei von Google Takeout')],
    [t('**Google Earth, My Maps**'), 'KML, KMZ'],
    [t('**GPS-Geräte und Wander-Apps**'), t('GPX; übernommen werden Wegpunkte, keine Wege')],
    [t('**QGIS und andere Karten**'), 'GeoJSON'],
    [t('**Eigene Tabellen**'), t('CSV; du sagst, in welcher Spalte Name und Koordinaten stehen')],
    [t('**YASAIMAPP**'), t('alle Exporte und die Tabellen aus der Datensicherung')],
]);
help_list([
    t('**Datei ablegen:** Ziehe sie auf die Fläche oder klicke darauf. Mehrere auf einmal gehen auch.'),
    t('**Vorschau prüfen:** Noch ist nichts gespeichert. Die Tabelle zeigt jeden Fund und ob es ihn schon gibt. Bei Konflikten entscheidest du, etwa wenn eine Fundnummer doppelt ist oder ein Fund umbenannt wurde. Jede Art von Konflikt hat ihre eigene Farbe.'),
    t('**„Einspielen“** legt die Funde an, in einer eigenen neuen Liste.'),
    t('**„Sind das Funde?“** Lege sie in eine Artenliste, zum Beispiel „Pilze“. Erst dann haben sie Fundfelder und zählen als Funde. Wählst du „Später“, findest du den Knopf unter „Bisherige Importe“ wieder.'),
], true);
help_p(t('**Ging etwas schief?** Unter „Bisherige Importe“ nimmst du mit „Zurücknehmen“ einen ganzen Import zurück. Seine Funde kommen in den Papierkorb. Was vorher schon da war, bleibt.'));

help_section('papierkorb');
help_p(t('Gelöschte Funde liegen hier, bis du sie endgültig entfernst. **Der Papierkorb leert sich nie von selbst.** „Zurückholen“ bringt einen Fund mit Fotos und Listen zurück, „Auf der Karte“ zeigt dir vorher, wo er lag.'));
help_shot('papierkorb', t('Der Papierkorb mit gelöschten Funden'));
help_table([
    [t('Abschnitt'), t('Was darin liegt')],
    [t('**Deine Funde**'), t('Was du selbst gelöscht hast.')],
    [t('**Ausgestiegen**'), t('Funde mit mehreren Besitzern, die du verlassen oder abgegeben hast ([[loeschen]]). Mit „Zurückholen“ bist du wieder Mitbesitzer.')],
    [t('**Gemeinsame Liste**'), t('Was aus einer gemeinsamen Liste genommen wurde. Jedes Mitglied kann es zurückholen.')],
    [t('**Exkursion**'), t('Gelöschte Funde einer Exkursion, sichtbar für ihre Leiter.')],
]);
help_hint(t('**„Endgültig“ löscht den Fund mit allen Fotos und Dateien, auch in deiner Cloud.** Das lässt sich nicht rückgängig machen. Gelöschte Listen kommen nicht in den Papierkorb; ihre Funde bleiben erhalten.'));
