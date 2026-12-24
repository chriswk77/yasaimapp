<?php
/**
 * The help, before its chapters: how the application is meant, and whether to
 * open it as an app or in a browser. Both without a number — they are not
 * parts of YASAIMAPP but what one should know before the first find.
 */

declare(strict_types=1);
?>
<section class="help-mantra" id="mantra">
    <h2><?= h(t('So ist die App gedacht')) ?></h2>
<?php
help_p(
    t('YASAIMAPP kartiert **Arten**. Jeder Fund kommt in die **Artenliste** seiner Gruppe: Pilze zu Pilzen, Flechten zu Flechten, Pflanzen zu Pflanzen. Sortiere deine Funde nicht nach Orten, Wäldern oder Gemeinden. Wo ein Fund liegt, weiß die Karte von selbst. Ort, Gemeinde, Messtischblatt oder ein eigenes Gebiet findest du jederzeit über den Filter ([[filter]]) und über Autolisten ([[autolisten]]) wieder.'),
    t('Nach dem ersten Anmelden hast du bereits die Mappe „Meine Funde“ mit drei Artenlisten: Flechten, Pflanzen und Pilze. Weitere Artenlisten, zum Beispiel für Vögel oder Insekten, schaltest du in der Verwaltung ein ([[arten]]).'),
    t('**Überlege dir vor dem Losgehen, was du heute hauptsächlich kartierst**, und schalte in der Seitenleiste nur diese eine Artenliste ein, zum Beispiel „Pilze“. Beim Setzen eines Punktes ist sie dann schon gewählt, und jeder Fund braucht nur noch einen Klick auf „Weiter“. Findest du zwischendurch eine Flechte, wählst du im selben Fenster „Listen ändern“ und nimmst die andere Liste.'),
);
?>
</section>

<?php /* APP OR BROWSER, BEFORE ANYTHING ELSE (27.09.2026, after a 350 MB
     offline area and the question in which storage it had landed): the app
     and every browser keep their own storage, so where one works decides
     where the offline maps lie. The order was given: the app first, without
     it Chrome — it gets on better with the phone's GPS than Firefox —, and
     never both side by side. */ ?>
<section class="help-mantra" id="app-browser">
    <h2><?= h(t('App oder Browser?')) ?></h2>
<?php
help_p(
    t('YASAIMAPP läuft auf zwei Wegen: als App für Android oder im Browser, zum Beispiel in Chrome oder Firefox. **Jeder Weg hat seinen eigenen Speicher.** Was du in der App auf das Handy lädst, liegt nur in der App. Was du in Chrome lädst, liegt nur in Chrome.'),
    t('**Ein Beispiel:** Du lädst in Chrome ein Offline-Gebiet mit 350 MB herunter. Öffnest du im Wald die App, sind die Karten dort nicht da. Du müsstest das Gebiet in der App ein zweites Mal laden.'),
    t('Dasselbe gilt für vieles, was sich die Oberfläche merkt: Farben, eingeschaltete Listen, Filter, die Grundkarte und die laufende Tour. **Deine Funde und Listen selbst sind überall dieselben**, denn sie liegen auf dem Server. Nur Punkte, die du ohne Empfang gesetzt hast, warten dort auf die Übertragung, wo du sie gesetzt hast.'),
);
help_p(t('**Unsere Empfehlung:**'));
help_list([
    t('**Installiere die App.** Sie zeichnet deinen Weg auch auf, wenn der Bildschirm aus ist.'),
    t('**Ohne App nimm am Handy Chrome.** Chrome arbeitet mit dem GPS des Handys besser zusammen als Firefox.'),
    t('**Bleib bei einem Weg.** Wer wechselt, hat alles doppelt auf dem Handy, unterschiedliche Einstellungen und Punkte, die an zwei Stellen auf Empfang warten.'),
], true);
?>
</section>
<?php
