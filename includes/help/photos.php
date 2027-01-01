<?php
/**
 * The help, chapter 2, second half: the photo window with its two modes, the
 * plates, the microscope, the identification page, co-ownership, deleting.
 */

declare(strict_types=1);

help_section('fotofenster');
help_p(t('Hier steht ein Foto groß. Das Fenster hat zwei Betriebsarten: **Messen** und **Bearbeiten**. Am Handy gibt es nur „Messen“. „Bearbeiten“ geht bei Fotos, die in einer Cloud liegen.'));
help_shot('fotofenster', t('Das Fotofenster beim Messen'), [3 => 'massstab', 4 => 'messwerkzeuge', 5 => 'messwerkzeuge', 6 => 'statistik', 7 => 'exportieren']);
help_legend([
    t('**Messen oder Bearbeiten:** Der Umschalter wechselt die Betriebsart.'),
    t('**Der Motivname.** Ein Klick öffnet die Auswahl ([[motivnamen]]). Bei Mikrofotos wählst du rechts in der Leiste auch das **Medium**, zum Beispiel H₂O, KOH oder Melzer. Du kannst mehrere anhaken.'),
    t('**Der Maßstab** ([[massstab]]).'),
    t('**Die Messung:** was du misst, zum Beispiel Sporen oder Lamellen ([[messwerkzeuge]]).'),
    t('**Die Werkzeuge.** Zeigst du mit der Maus darauf, erscheinen Name, Erklärung und Taste.'),
    t('**Die Statistik** aller Messungen dieses Funds ([[statistik]]).'),
    t('**Exportieren** und der **Papierkorb** für dieses Foto ([[exportieren]]).'),
]);
help_p(t('Mit dem Mausrad oder zwei Fingern vergrößerst du. Mit gedrückter {Leertaste} verschiebst du das Foto, auch wenn du gerade ein Werkzeug benutzt. {Y} zeigt wieder das ganze Foto. {Esc} geht immer einen Schritt zurück, schließt das Fenster aber nicht. **{<} zeigt alle Tasten und Mausgriffe, die gerade gelten.**'));
help_hint(t('Steht links oben „Vorschaubild“, siehst du eine kleine Fassung. Am Computer lädt das Original von selbst, am Handy tippst du darauf. Motivname, Medium, Maßstab und Messungen werden sofort gespeichert; dafür brauchst du eine Verbindung.'));

help_section('massstab');
help_p(t('Zum Messen braucht YASAIMAPP einen Maßstab. Es gibt zwei Wege:'));
help_list([
    t('**Eine Vorlage wählen.** Hast du dein Mikroskop einmal geeicht, wählst du im Menü „Maßstab“ nur noch das Objektiv. Vorlagen legst du in den Einstellungen an ([[messen]]).'),
    t('**„Frei wählen …“:** Klicke im Foto auf Anfang und Ende einer Strecke, deren Länge du kennst, zum Beispiel auf ein Lineal. Trage dann die Länge ein.'),
]);
help_shot('massstab', t('Das Fenster „Maßstab setzen“ mit Länge, Einheit und Euro-Münzen'));
help_p(t('Liegt eine Euro-Münze im Foto, ziehe die Strecke quer über die Münze und wähle sie im Fenster aus. Eigene Gegenstände, die du öfter mitfotografierst, kannst du dir dort merken lassen, zum Beispiel ein Feuerzeug.'));
help_p(t('Jedes Foto mit Maßstab zeigt einen Maßstabsbalken. Du kannst ihn in eine andere Ecke ziehen.'));
help_hint(t('Fragt YASAIMAPP „Wie ist dieses Foto entstanden?“, dann ist das Foto kleiner als das Bild, mit dem du geeicht hast. Antworte genau: ausgeschnitten oder verkleinert. Eine falsche Antwort macht alle Messungen an diesem Foto falsch.'));

help_section('messwerkzeuge');
help_p(t('**Wähle zuerst unter „Messung“, was du misst**, zum Beispiel „Spores“ für Sporen. Ohne diese Wahl steht dort „Frei — ohne Speichern“: Du kannst ausprobieren, aber nichts davon wird gespeichert. Die Namen der Mikromerkmale stehen in der internationalen Form, damit auch Freunde aus anderen Ländern sie verstehen.'));
help_table([
    [t('Werkzeug'), t('So geht es'), t('Taste')],
    [t('**Strecke**'), t('Klicke auf Anfang und Ende.'), '{1}'],
    [t('**Gebogene Länge**'), t('Klicke mehrere Punkte entlang der Mitte. Ein Klick auf den letzten Punkt oder {Enter} beendet.'), '{2}'],
    [t('**Länge × Breite**'), t('Vier Klicks: erst das untere Ende, dann das obere, dann beide Seiten der Breite. So herum steht die Spore danach in der Auswertung und auf der Tafel. Das übliche Werkzeug für Sporen.'), '{3}'],
    [t('**Länge × Breite, gebogen**'), t('Für gebogene Sporen und Schläuche: erst ein Rahmen, dann die Länge, dann die Breite.'), '{4}'],
    [t('**Sondermessungen**'), t('Mehrere Maße an einer Zystide oder Paraphyse, nach Hebeloma, Conocybe oder Paraphyse.'), '{5}'],
    [t('**Lamellen zählen**'), t('Drei Klicks legen eine Ellipse um den Hut. Danach zählt jeder Klick eine Lamelle oder Lamellette.'), '{6}'],
    [t('**Poren zählen**'), t('Ziehe einen Rahmen auf und klicke jede Pore darin an.'), '{R}'],
    [t('**Bildausschnitt**'), t('Schneidet ein Stück aus, das du auf einer Tafel in eine Reihe stellen kannst.'), '{T}'],
    [t('**Text**, **Pfeil**'), t('Beschriften das Foto. Wähle dafür unter „Messung“ die Zeile „Beschriftung“. Beim Pfeil setzt der erste Klick die Spitze.'), '{Q} {W}'],
]);
help_p(
    t('YASAIMAPP bietet nur die Werkzeuge an, die zur gewählten Messung passen. **Fast alle brauchen zuerst einen Maßstab** ([[massstab]]). Ohne ihn gehen nur „Lamellen zählen“, „Bildausschnitt“, „Text“ und „Pfeil“.'),
    t('**Eine Messung ändern:** Klicke ohne Werkzeug auf die Linie ({A} legt das Werkzeug weg) und ziehe an den Punkten. **Das rote Kreuz löscht sie sofort**, ohne Rückfrage.'),
    t('**Messreihen:** Willst du etwas getrennt auswerten, zum Beispiel Sporen mit und ohne Perispor, lege mit dem Plus in der Kopfzeile eine eigene Messreihe an und gib ihr einen Namen. Der Stift benennt eine Messreihe um. „Die Linie misst“ sagt bei einer Strecke, was gemessen wird, etwa den Keimporus oder die Ornamenthöhe. Nur dann zählt die Strecke in der Statistik.'),
);
help_hint(t('**Der weiteste Punkt:** Halte beim Setzen des zweiten Endes die rechte Maustaste gedrückt und fahre um das Ende der Spore. YASAIMAPP merkt sich die am weitesten entfernte Stelle und setzt den Punkt beim Loslassen dorthin. {M} blendet alle Zeichnungen aus und wieder ein.'));

help_section('statistik');
help_p(t('Die Statistik steht rechts am Rand. Sie zählt **alle Fotos des Funds** zusammen, nicht nur das gezeigte. Ein Klick auf die schmale Leiste öffnet sie.'));
help_shot('statistik', t('Die Statistik mit Werten, Verteilung und den einzelnen Sporen'));
help_legend([
    t('**Die Werte**, wie man sie in einer Beschreibung angibt. Die Tabelle darunter erklärt sie.'),
    t('**Die Verteilung:** Jede Messung ist ein Punkt, quer die Länge, hoch die Breite. Innerhalb der durchgezogenen Ellipse liegen etwa zwei Drittel aller Werte. Was außerhalb der gestrichelten liegt, ist ein Ausreißer; er zählt trotzdem mit. Ein Klick auf einen Punkt öffnet das Foto dazu und markiert dort die Messung.'),
    t('**Die einzelnen Sporen**, ausgeschnitten und im gleichen Maßstab. Ein Klick springt zum Foto. „Reihenfolge“ sortiert nach Länge, Breite oder Q.'),
]);
help_table([
    [t('Beispiel'), t('Bedeutung')],
    ['`9,1 – 11,4 × 4,8 – 5,6 µm`', t('Länge × Breite, vom kleinsten zum größten Wert. So steht es bei zwei bis neun Messungen.')],
    ['`(8,9) 9,4 – 11,0 (11,8) × … µm`', t('Ab zehn Messungen. In der Mitte steht der Bereich ohne die kleinsten und die größten zehn Prozent, in Klammern der kleinste und der größte Wert.')],
    ['`Q = 1,82 – 2,15`', t('Länge geteilt durch Breite.')],
    ['`N = 26`', t('Anzahl der Messungen.')],
    ['`Ø 10,2 × 5,1 µm`', t('Mittelwerte.')],
]);
help_p(t('Bei gebogenen Sporen wählst du unter „Länge“: „gebogen“ misst entlang der Biegung, „klassisch“ gerade von Ende zu Ende, wie in der älteren Literatur. Auf Tafeln ([[tafeln]]) und im Fundbericht ([[export]]) erscheinen die Werte von selbst; Lamellen und Poren stehen nur auf Tafeln.'));

help_section('bearbeiten');
help_p(t('Unter „Bearbeiten“ verbesserst du ein Foto. **Das Original wird dabei nie verändert**, du kannst jederzeit dorthin zurück. Alles speichert von selbst.'));
help_shot('bearbeiten', t('Die Betriebsart „Bearbeiten“ mit Histogramm und Reglern'), [1 => 'bearbeitungen', 2 => 'zuschneiden']);
help_legend([
    t('**Die Bearbeitungen** dieses Fotos ([[bearbeitungen]]).'),
    t('**Die Reiter:** Einstellungen, Werkzeuge ([[zuschneiden]]), Masken ([[masken]]), Ausbessern ([[ausbessern]]), Ebenen ([[bildebenen]]) und Info. „Info“ zeigt Kamera, Belichtung und Datei.'),
    t('**Das Histogramm** zeigt, wie sich helle und dunkle Töne verteilen.'),
    t('**Die Regler.** Ein Doppelklick auf den Namen setzt einen Regler zurück.'),
    t('**Die Gruppen** der Regler.'),
]);
help_table([
    [t('Gruppe'), t('Wofür')],
    [t('**Farbe**'), t('Temperatur, Tönung, Kontrast, Dynamik, Sättigung. **„Farbstich“** entfernt einen Farbstich von selbst. Mit der Pipette klickst du dafür auf eine Stelle, die weiß oder grau sein soll.')],
    [t('**Licht**'), t('Belichtung, Lichter, Tiefen, Weiß, Schwarz. „Tiefen“ hellt dunkle Stellen auf, „Lichter“ holt Zeichnung in helle Stellen zurück.')],
    [t('**Gradationskurve**'), t('Helligkeit und Kontrast genau steuern, auch für Rot, Grün und Blau einzeln.')],
    [t('**Farbmischer**'), t('Ändert nur eine Farbe, zum Beispiel weniger Gelb auf weißen Hüten.')],
    [t('**Farbkorrektur**'), t('Gibt Lichtern, Mitteltönen und Tiefen je eine Farbe.')],
    [t('**Details**'), t('Klarheit, Dunst entfernen, Schärfen.')],
    [t('**Mikrofotos**'), t('Weißabgleich nach dem hellen, leeren Teil des Fotos oder nach einem Bereich, den du wählst.')],
]);
help_hint(t('Halte {O} gedrückt, um das Original zum Vergleich zu sehen.'));

help_section('masken');
help_p(t('Mit einer Maske änderst du nur einen Teil des Fotos. Wähle eine Form, ziehe sie im Foto auf und stelle dann die Regler ein. **Der rote Schleier zeigt, was sich ändert.**'));
help_shot('masken', t('Eine Maske im Foto mit rotem Schleier und ihren Reglern'));
help_list([
    t('**Ellipse** ({1}): Sie wirkt zuerst auf alles **außerhalb**. So dunkelst du die Umgebung eines Pilzes ab. „Umkehren“ dreht das um.'),
    t('**Verlauf** ({2}): Er wirkt auf einer Seite und läuft weich aus, zum Beispiel für einen zu hellen Hintergrund.'),
    t('**Pinsel** ({3}): Du malst die Stelle selbst aus. {B} malt, {E} radiert.'),
]);
help_p(t('Jede Maske hat im Foto einen weißen Punkt; ein Klick darauf wählt sie. In der Liste blendest du sie mit dem Auge aus oder löschst sie. Zwölf Masken sind möglich, davon vier Pinsel.'));

help_section('ausbessern');
help_p(t('Klicke auf eine störende Stelle oder male darüber, zum Beispiel über einen Krümel oder eine Tannennadel. YASAIMAPP ersetzt sie sofort. Für jede Stelle wählst du die Methode:'));
help_shot('ausbessern', t('Eine ausgebesserte Stelle mit ihrer Quelle'));
help_table([
    [t('Methode'), t('Was sie tut')],
    [t('**Angleichen**'), t('Nimmt die Struktur einer anderen Stelle und passt Helligkeit und Farbe an. Das ist die Voreinstellung.')],
    [t('**Kopieren**'), t('Übernimmt die andere Stelle genau so.')],
    [t('**Entfernen**'), t('Eine künstliche Intelligenz füllt die Stelle mit dem, was dahinter liegen könnte.')],
]);
help_p(t('Die Quelle sucht YASAIMAPP selbst. Du kannst Stelle und Quelle verschieben. „Größe“, „Weiche Kante“ und „Deckkraft“ gelten für die gewählte Stelle.'));
help_hint(t('**Entfernen** lädt beim ersten Mal rund 95 MB auf deinen Computer, nachdem du zugestimmt hast. Die KI rechnet auf deinem Gerät, deine Fotos schickt sie nirgendwohin. Für wissenschaftliche Fotos gilt: Was die KI einsetzt, ist erfunden. Entferne damit keine Merkmale.'));

help_section('zuschneiden');
help_p(t('Unter „Werkzeuge“ drehst, spiegelst und schneidest du das Foto zu.'));
help_shot('zuschneiden', t('Der Rahmen beim Zuschneiden'));
help_list([
    t('**Zuschneiden, Drehen** ({R}): Ziehe an Kanten und Ecken, um zuzuschneiden, und außerhalb des Rahmens, um zu drehen. Oben wählst du ein festes Verhältnis wie 1:1 oder 3:2. „Fertig“ übernimmt, „Abbrechen“ lässt alles, wie es war.'),
    t('**Ausrichten:** Ziehe eine Linie an etwas entlang, das waagrecht oder senkrecht stehen soll.'),
    t('**Erweitern:** Der Rahmen darf über das Foto hinausragen. Was außerhalb liegt, füllt die KI. Gefällt dir das Ergebnis nicht, füllt der runde Pfeil die Fläche noch einmal anders; mit „1“ und „2“ wählst du zwischen beiden.'),
]);
help_p(t('Den Zuschnitt kannst du später jederzeit ändern, es geht nichts verloren.'));

help_section('bildebenen');
help_p(
    t('Der Reiter „Ebenen“ setzt aus zwei bis vier fertigen Fotos eines zusammen. Du brauchst ihn vor allem für Fokusstapel: Hat dein Stapelprogramm mehrere Ergebnisse geliefert, holst du dir aus jedem die beste Stelle. „HDR“ verbindet verschieden belichtete Fotos.'),
);
help_shot('bildebenen', t('Der Reiter „Ebenen“ mit mehreren Fotos'));
help_list([
    t('Hake die Fotos an und klicke auf „Übereinanderlegen“. YASAIMAPP richtet sie aneinander aus.'),
    t('Das unterste Foto ist die Grundlage. **Male auf einer Ebene darüber**, dann erscheint dort dieses Foto. „Vorschlag aus der Schärfe“ nimmt dir einen Teil der Arbeit ab.'),
    t('„Verrechnen“ macht daraus ein neues Foto und legt es zum Fund. Danach fragt YASAIMAPP, ob die Einzelbilder gelöscht werden sollen.'),
], true);
help_p(t('Mit {Strg} + {Z}, am Mac {Cmd} + {Z}, nimmst du den letzten Schritt zurück. Deinen Arbeitsstand hebt YASAIMAPP auf, du kannst später weitermachen. „Ebenen“ gibt es nur im Fundbrowser, für deine eigenen Fotos.'));

help_section('bearbeitungen');
help_p(t('Von einem Foto kann es mehrere Bearbeitungen geben, zum Beispiel eine natürliche und eine kontrastreiche. Sie stehen oben als Zahlen. **„0“ ist das Original.** Der Stern markiert die Bearbeitung, die überall erscheint: auf Kacheln und auf Tafeln.'));
help_shot('bearbeitungen', t('Die Leiste „Bearbeitung“ mit Original, Zahlen und Stern'));
help_list([
    t('**Die erste Änderung** am Original legt von selbst Bearbeitung 1 an.'),
    t('**Das Plus** legt eine weitere an: als Kopie oder von vorne. Neun sind möglich.'),
    t('**{V}** blättert zum Vergleich durch alle.'),
    t('**„Gültig machen“** setzt den Stern auf die gezeigte Bearbeitung. Wählst du „0“ und machst sie gültig, erscheint überall wieder das Original.'),
]);
help_point(t('Freunde an deinen Fotos arbeiten lassen'));
help_p(t('Du kannst Freunden erlauben, deine Fotos zu bearbeiten: für eine ganze Liste mit dem Haken „deine Fotos bearbeiten“ ([[teilen]]) oder für ein einzelnes Foto mit dem Personen-Zeichen in dieser Leiste. Dein Freund legt dann **eigene** Bearbeitungen neben deine. Deine bleiben, wie sie sind, und nur du entscheidest, welche gültig ist. Gefällt dir seine, öffne sie und klicke auf „Gültig machen“.'));

help_section('exportieren');
help_p(t('„Foto exportieren“ lädt das Foto so herunter, wie du es gerade siehst, mit deiner Bearbeitung.'));
help_shot('exportfenster', t('Das Fenster „Foto exportieren“'));
help_list([
    t('**Format, Qualität und Größe:** Für das Internet genügen meist 2048 Pixel an der langen Kante. „Nachschärfen“ hilft bei stark verkleinerten Fotos.'),
    t('**Wasserzeichen:** Die Vorlagen dafür legst du in den Einstellungen an ([[messen]]).'),
    t('**Was steht auf dem Foto?** Auf Wunsch zeichnet YASAIMAPP den Maßstabsbalken, deine Messungen und deine Beschriftungen in das Foto. Ohne Haken bekommst du das reine Foto.'),
    t('**Was steht in der Datei?** Der Urheber steht immer darin. **Der Fundort ist zuerst ausgeschaltet.** Hakst du ihn an, kann jeder, der die Datei bekommt, die genaue Stelle auslesen.'),
    t('**Dateiname:** Du setzt ihn aus Bausteinen zusammen, zum Beispiel Art, Datum und Fundnummer.'),
]);
help_p(t('Du kannst auch **mehrere Fotos auf einmal** exportieren: Hake sie im Reiter „Fotos“ an ([[fotos]]), klicke unten auf „… ausgewählt“ und dann auf „Exportieren“. Du bekommst sie zusammen in einer ZIP-Datei oder jedes Foto einzeln. Das geht am Computer.'));

/* ===== Plates ============================================================= */
help_section('tafeln');
help_p(t('Eine Tafel ist ein A4-Blatt zu einem Fund, mit Fotos, Messwerten, Sporenreihen und Text. Du gestaltest sie am Computer. Jeder, der am Fund mitarbeitet, hat eine eigene Tafel mit bis zu sechs Seiten. Wer den Fund sieht, sieht auch die Tafeln.'));
help_shot('tafel', t('Eine Tafel im Fundbrowser mit Kachelleiste und Einstellungen'));
help_legend([
    t('**Die Seiten.** Das Plus fügt eine Seite hinzu.'),
    t('**Die Kachelleiste** enthält alles, was auf die Tafel kann: Fundangaben, Fotos, Messwerte, Verteilung, Sporen in einer Reihe und Bildausschnitte.'),
    t('**Das Blatt.** Ziehe etwas aus der Leiste darauf.'),
    t('**Die Einstellungen** für die ganze Tafel und für das, was du auf dem Blatt angeklickt hast: Beschriftung, Maßstab, Schriftgröße, Hintergrund.'),
    t('**Export** als PDF zum Drucken oder als JPG.'),
]);
help_point(t('So ordnest du an'));
help_list([
    t('**Auf den Rand einer Kachel ziehen** teilt sie dort. **In die Mitte ziehen** füllt eine leere Kachel; auf einer vollen liegt das Foto dann klein obenauf.'),
    t('**Die Linien** zwischen den Kacheln lassen sich verschieben.'),
    t('**Linien, runde Ecken und Schriftgröße** stellst du rechts unter „Allgemein“ ein. Das gilt für die ganze Tafel, und deine nächste neue Tafel beginnt genauso.'),
    t('**Den Ausschnitt eines Fotos ändern:** Doppelklick auf das Foto, dann mit dem Mausrad vergrößern und mit der Maus verschieben. Ein weiterer Doppelklick beendet es.'),
    t('**Ein Foto auswechseln:** Zeige auf die Kachel und wähle „Foto entfernen“. Was darauf lag, bleibt stehen. Ziehe dann ein anderes Foto in die Mitte, und es liegt wieder darunter.'),
    t('**Entfernen:** Ist die Kachel leer, entfernt „Kachel entfernen“ sie ganz, mit allem, was noch darauf liegt. Die Fotos selbst bleiben am Fund.'),
]);
help_p(t('Fundangaben und Messwerte bleiben aktuell: Korrigierst du den Namen am Fund oder misst weitere Sporen, ändert sich auch die Tafel. Sie **speichert von selbst**. Ein Rückgängig gibt es nicht.'));
help_hint(t('Mit einer verbundenen Cloud liegt jede Seite auch als JPG im Ordner des Funds, mit „00 Tafel“ im Namen. Hakst du bei den Fundangaben „GPS“ an, steht die genaue Koordinate für alle sichtbar auf der Tafel.'));

/* ===== The microscope ===================================================== */
help_section('mikroskop');
help_p(t('Hängt eine Kamera am Mikroskop und am Computer, fotografierst du direkt in YASAIMAPP. Jedes Foto geht mit Motivname, Maßstab und Medium zum Fund. Du brauchst dafür eine verbundene Cloud ([[cloud]]).'));
help_point(t('Einmal einrichten'));
help_p(t('Das geschieht unter Verwaltung → Einstellungen → Fotos → „Mikroskop-Kamera“. Viele Kameras arbeiten wie eine Webcam; dann genügt „Als Webcam einrichten“. Andere brauchen ein kleines Programm auf dem Computer. Wie man es baut, steht in einer Anleitung, die du dort herunterlädst. Die Einrichtung gilt für diesen Browser auf diesem Computer.'));
help_shot('mikroskop-einrichten', t('Die Seite „Mikroskop-Kamera“ in den Einstellungen'));
help_point(t('Mikroskopieren'));
help_list([
    t('Öffne den Fund im Fundbrowser und wähle oben **„Mikroskop“**. Du siehst das Livebild.'),
    t('Wähle Objektiv und Medium. YASAIMAPP fragt von selbst danach, auch wenn du am Revolver drehst. Hat sich nichts geändert, drück einfach die {Leertaste}. Dann bleibt beides, wie es war.'),
    t('**„Aufnehmen“** oder die {Leertaste} macht ein Foto. Klicke dann auf den Motivnamen, und das Foto ist gespeichert. Ein schon gewählter Motivname steht unter dem Foto oder unter deinem Rahmen. Passt er, drückst du nur noch einmal die {Leertaste}.'),
    t('**Stapeln:** Halte „Aufnehmen“ oder die {Leertaste} gedrückt und drehe dabei langsam am Feintrieb. Beim Loslassen rechnet YASAIMAPP daraus ein durchgehend scharfes Foto.'),
], true);
help_p(
    t('**Objektiv eichen:** Klicke auf das Maßstab-Zeichen neben „Objektiv“, lege ein Objektmikrometer auf und folge den Schritten. Das machst du einmal je Objektiv. Danach haben alle Fotos gleich den richtigen Maßstab.'),
    t('**Vergrößern:** Das Mausrad vergrößert das Livebild. Rechts oben siehst du dann klein das ganze Bild, und ein Rahmen zeigt, wo du gerade bist. Ziehst du den Rahmen, wandert das große Bild mit. {Y} zeigt wieder alles.'),
    t('**Weißabgleich:** Zieh im Livebild mit der rechten Maustaste ein Rechteck über eine helle Stelle ohne Pilz. YASAIMAPP gleicht die Farben danach ab. Das geht mit Kameras, die über das kleine Programm laufen. Bei einer Webcam regelt die Kamera die Farben selbst.'),
    t('**Der Kernbereich** ist ein Kreis. Bei manchen Objektiven bekommt alles am Bildrand farbige Säume. Leg den Kreis um den sauberen Teil, dann siehst du, wo du gut messen und fotografieren kannst. Er ist nur eine Sichthilfe, das Foto bleibt ganz.'),
    t('**Ausschneiden:** Das geht nach dem Aufnehmen, dort, wo du den Motivnamen wählst. Setze einen Rahmen um das, was du behalten willst. Gespeichert wird dann nur, was im Rahmen liegt, und zwar gerade gestellt. „Ganzes Bild“ nimmt den Rahmen wieder weg.'),
    t('**Rahmen mit vier Klicks:** Das passt gut, wenn etwas schräg liegt, zum Beispiel ein langer Ascus. Klicke zuerst auf das Ende, das im fertigen Foto unten sein soll, dann auf das andere Ende. Klicke danach links und rechts daneben. So breit wird der Ausschnitt. {Esc} verwirft die Punkte.'),
    t('**Rahmen aufziehen:** Zieh mit gedrückter Maustaste einen geraden Rahmen auf.'),
    t('**Rahmen wie zuletzt:** Klicke mit der rechten Maustaste auf die Stelle, zum Beispiel auf die nächste Spore. Der Rahmen ist so groß und so gedreht wie beim letzten Mal.'),
    t('**Rahmen ändern:** Du kannst ihn verschieben und an den Linien und Ecken größer oder kleiner ziehen. Hältst du {Shift} und drehst das Mausrad, wird er gleichmäßig größer oder kleiner, und seine Mitte bleibt stehen. Am runden Knopf drehst du ihn. Das kleine Dreieck im Rahmen zeigt mit der Spitze dorthin, wo im fertigen Foto oben ist.'),
    t('**{<}** zeigt auch hier, was Tasten und Maus gerade tun.'),
    t('Zwischen „Mikroskop“ und „Fund“ kannst du wechseln, die Kamera läuft weiter. Öffnest du einen anderen Fund, gehen die nächsten Fotos dorthin.'),
);
help_hint(t('Messungen im Livebild sind nur zum schnellen Nachsehen und werden nicht gespeichert. Miss am gespeicherten Foto ([[messwerkzeuge]]). Mikrofotos werden auf 2048 Pixel verkleinert; das schaltest du unter „Maßstab-Vorlagen“ aus ([[messen]]).'));

/* ===== Identification ===================================================== */
help_section('bestimmung');
help_p(t('Unter „Bestimmung“ findest du, was es zu einer Art anderswo gibt. Am Computer wählst du sie oben im geöffneten Fund, am Handy mit dem Zeichen neben „Art“.'));
help_shot('bestimmung', t('Die Seite „Bestimmung“ mit Internet-Links'));
help_list([
    t('**Internet-Links** führen zu Seiten über diese Art: Bildersuche, Pilzforen, Verbreitungskarten, Porträts, wissenschaftliche Arbeiten und DNA-Daten. Jede öffnet sich in einem neuen Tab.'),
    t('**Funde** zeigt alle Funde dieser Art mit Fotos, deine eigenen und die deiner Freunde, dazu ältere Fotos aus Bildarchiven ([[bildarchive]]). So vergleichst du schnell.'),
]);
help_p(t('Hat der Fund noch keinen Namen, erscheint das Feld **„Art suchen“**. Du kannst dort beliebige Arten nachschlagen; am Fund ändert sich dadurch nichts.'));

/* ===== Whose find is it =================================================== */
help_section('mitbesitz');
help_p(t('Ein **fremder Fund** ist einer, den dir jemand zeigt. Alles, was du nur lesen darfst, steht dort als Text ohne Rahmen; leere Felder fehlen. Felder mit Rahmen darfst du ändern. Was erlaubt ist, bestimmt der Besitzer beim Teilen ([[teilen]]).'));
help_point(t('Mitbesitzer'));
help_p(t('**Hängst du ein Foto oder eine Sequenz an den Fund eines anderen, wirst du Mitbesitzer.** Das ist gedacht für Funde, an denen mehrere arbeiten, zum Beispiel wenn einer sammelt und ein anderer mikroskopiert. Ein Feld auszufüllen oder zu messen macht dich nicht zum Mitbesitzer.'));
help_list([
    t('Du siehst **alle Fotos** des Funds, mit dem Namen des Fotografen daran.'),
    t('Du ordnest den Fund in **deine eigene Liste** ein, unabhängig vom Besitzer.'),
    t('Hast du eine Cloud verbunden, bekommst du von jedem Foto **eine Kopie** in deine Cloud. Verbindest du sie erst später, werden die Kopien nachgeholt.'),
    t('Du kannst eine **eigene Tafel** anlegen und den Fund direkt teilen.'),
]);
help_hint(t('**Löscht der Fotograf sein Foto, verschwindet es überall**, auch die Kopien in den Clouds der anderen. Endet eine Freundschaft, werden aus dem gemeinsamen Fund zwei getrennte, und jeder behält seinen.'));

help_section('loeschen');
help_p(t('Das Zeichen oben rechts am Fund zeigt dir, was passiert:'));
help_table([
    [t('Zeichen'), t('Was passiert')],
    [t('**Papierkorb**'), t('Dein Fund kommt in deinen Papierkorb und lässt sich von dort zurückholen ([[papierkorb]]).')],
    [t('**Tür „Abgeben“**'), t('Dein Fund hat Mitbesitzer. Er geht an den über, der am längsten dabei ist, und du steigst aus.')],
    [t('**Tür „Aussteigen“**'), t('Du bist Mitbesitzer und verlässt den Fund. Bei den anderen bleibt er.')],
]);
help_p(t('Auch nach „Abgeben“ und „Aussteigen“ kommst du über deinen Papierkorb zurück. Liegt der Fund in einer gemeinsamen Liste, fragt YASAIMAPP, ob du ihn nur aus der Liste nehmen oder ganz löschen willst. Löschst du einen fremden Fund, den du löschen darfst, landet er im Papierkorb des Besitzers, und nur der kann ihn zurückholen.'));
