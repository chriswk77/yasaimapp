# Die Fundbuch-Schnittstelle — Version 2

Stand: 01.01.2027. Gebaut sind Stufe 1 (mehrere Fundbücher, Version 2, Migration 0210) und Stufe 2 (Kommentare, Migration 0211; Antworten aus dem Chat, Migration 0219); die Bilder folgen (Abschnitt 13).

**Diese Schnittstelle ist der Standard für jede Seite außerhalb von
YASAIMAPP, die Inhalte daraus zeigt** — nicht nur für das erste Fundbuch.
Was eine weitere Seite davon fertig vorfindet, steht in Abschnitt 12.

**Wer eine eigene Seite anschließen will, liest nicht dieses Dokument,
sondern die Anleitung** (01.01.2027): `includes/homepage_guide.txt`, in
YASAIMAPP herunterzuladen unter Einstellungen → Homepage. Sie ist für
Menschen und für KIs geschrieben, trägt die Adresse des eigenen YASAIMAPP
und ein lauffähiges Beispiel. Dieses Dokument hält fest, was entschieden
wurde und warum. Ändert sich der Vertrag, ändern sich beide;
`tests/homepage_guide.php` hält die Anleitung am Code fest.

Wo „heute" steht, ist Version 1 gemeint, wie sie am 02.12.2026 lief.


## 1. Worum es geht

Ein **Fundbuch** zeigt Funde aus YASAIMAPP auf einer eigenen Homepage.

| Begriff | Bedeutung |
|---|---|
| **Paket** | Ein fertiges Fundbuch-Design: ein kleiner Ordner PHP ohne Datenbank, mit eigenem Repository. Es hat eine Ausrichtung — eher Tafeln, eher viele Bilder, oder beides — und muss nicht alles können. |
| **Homepage** | So heißt die Verbindung für den Nutzer seit dem 01.01.2027, im Tab und in allen Texten: Er zeigt Funde auf seiner Homepage, ob mit dem fertigen Fundbuch oder mit einer eigenen Seite. In Code und Datenbank bleibt es `find_book`. |
| **Fundbuch** | Für den Nutzer das fertige Paket zum Herunterladen. In diesem Dokument auch die Verbindung selbst: Ein installiertes Paket auf einer Homepage: Paket + Adresse + eigener Schlüssel + Einstellungen. Ein Konto hat meist eines, selten zwei. |
| **Freigabe** | Der Haken an einem Fund, dass seine Tafel (später: welche Bilder) in genau diesem Fundbuch erscheint. |

Was bleibt wie heute:

- **Das Paket holt, YASAIMAPP reicht einmal durch.** Jede Tafelseite wird
  einmal aus der Cloud geholt, fertig gemacht und durchgereicht; danach
  liegt sie auf der Homepage. Kein Besucher der Homepage erreicht
  YASAIMAPP, und auf dem YASAIMAPP-Server bleibt nichts liegen.
- **Ein eigener Schlüssel pro Fundbuch**, kein Gerätetoken. Er öffnet nur
  das, was für dieses Fundbuch freigegeben ist. YASAIMAPP kennt nur seinen
  Hashwert.
- **Ein Vertrag:** Felder kommen hinzu, keines wird umbenannt. Ein Paket,
  das vor einem Jahr installiert wurde, läuft weiter.


## 2. Der wichtigste Grundsatz

**YASAIMAPP schickt nur, was freigegeben UND eingeschaltet ist.**

Ist im Fundbuch der Schlüsselweg ausgeschaltet, steht er nicht in der
Antwort — er verlässt den Server gar nicht. Ein Paket kann also nichts
zeigen, was sein Besitzer nicht für genau dieses Fundbuch erlaubt hat.
Deshalb ist auch ein selbstgebautes Paket kein Risiko: Es bekommt nicht
mehr als ein Paket aus dem Katalog.

Für alle Fundbücher gleich bleibt nur der Rahmen: eigener Fund, nicht im
Papierkorb, für dieses Fundbuch angehakt, alle anderen Fotografen
einverstanden. Welche Bestimmungen gezeigt werden, ist eine Einstellung
des Fundbuchs (Abschnitt 4; heute fest: nur sichere, nur bis zur Art).


## 3. Was ein Paket über sich sagt

Jedes Paket trägt eine Datei `fundbuch.json` und schickt ihren Inhalt bei
jeder Abfrage mit (Abschnitt 6). YASAIMAPP merkt sich die letzte und zeigt
beim Einrichten genau die Einstellungen, die das Paket kann.

```json
{
  "package":  "tafelbuch",
  "name":     "Tafelbuch",
  "version":  "2.0.0",
  "api":      [2],
  "homepage": "https://github.com/…/tafelbuch",
  "shows":    ["plates"],
  "supports": ["facts", "description", "keyings",
               "place", "colours", "operator"]
}
```

| Feld | Bedeutung |
|---|---|
| `package` | Kennung, nur `a–z`, `0–9`, `-`. |
| `name`, `version`, `homepage` | Für die Anzeige in YASAIMAPP. |
| `api` | Welche Versionen dieser Schnittstelle das Paket spricht. YASAIMAPP antwortet in der höchsten gemeinsamen. |
| `shows` | Was das Paket zeigt: `plates` (Tafeln), später `pictures` (Bilder). |
| `refresh` | Freiwillig: ein Pfad unterhalb der eigenen Adresse, an dem das Paket sofort neu abholt, zum Beispiel `"pull.php?now=1"`. Siehe Abschnitt 9. |
| `operator` | Freiwillig: `{name, address, phone, mail}`, wie das Paket seinen Betreiber kennt. YASAIMAPP füllt damit einmal seine leeren Felder; was der Besitzer dort eingetragen hat, bleibt. Danach braucht das Paket eigene Angaben nicht mehr. |
| `supports` | Welche Einstellungen es umsetzt — nur Namen aus der Liste in Abschnitt 4. Unbekannte Namen werden übergangen. |

**Die Liste der Einstellungen legt YASAIMAPP fest, nicht das Paket.** Ein
Paket kann keine eigenen Schalter erfinden; es sagt nur, welche der
bekannten es versteht. So bleibt das Einstellungsfenster in YASAIMAPP
einfach und für jedes Paket gleich gebaut.


## 4. Die Einstellungen eines Fundbuchs (in YASAIMAPP)

Einstellungen → Homepage, ein Tab pro Homepage, die Einstellungen darin als Kacheln. Es erscheint nur,
was das Paket unter `supports` nennt.

| Einstellung | `supports` | Werte | Vorgabe |
|---|---|---|---|
| Adresse der Homepage | — | `https://…/` | — |
| Schlüssel | — | neu erzeugen, einmal gezeigt | — |
| Paket | — | aus der letzten Selbstbeschreibung; vor dem ersten Kontakt „wartet auf die Homepage" | — |
| Welche Funde | — | Haken pro Bestimmungssicherheit, dazu „auch offene Namen" — siehe unten | nur sichere, nur bis zur Art |
| Angaben | `facts` | **ein Haken pro Feld** — siehe unten | alle an, nur die Notiz aus |
| Fundbeschreibung | `description` | an/aus | an |
| Schlüsselwege | `keyings` | an/aus | an |
| Ort | `place` | drei Bereiche, siehe unten | Gemeinde und Quadrant |
| Farben | `colours` | Grund, Akzent, Schrift | die des Pakets |
| Betreiber | `operator` | Name, Anschrift, Telefon, E-Mail für Impressum und Datenschutz — **einmal für alle Fundbücher des Kontos** | was das Paket mitschickt (Abschnitt 3), sonst leer — dann nimmt das Paket seine eigenen Angaben |
| Kommentare | `comments` | an/aus — Abschnitt 9; erscheint nur, wenn das Paket es ausdrücklich kann | aus |
| Lizenz Tafeln | — (wenn `shows` `plates` enthält) | Liste unten | CC BY-NC 4.0 |
| Lizenz Bilder | — (wenn `shows` `pictures` enthält) | Liste unten | CC BY-NC 4.0 |

**Angaben, jede einzeln** (02.12.2026: „Das muss alles als Einstellungen
immer pro Fundbuch einzeln freigegeben werden können"). Jedes Feld, das
YASAIMAPP an einem Fund sammelt, ist ein eigener Haken:

- die festen Felder: Finder, Bestimmer, Bestimmungssicherheit,
  Anzahl / Menge, Substrat / Wirt, Begleitvegetation, Geruch, Geschmack,
  Sporenpulverfarbe, Beleg aufbewahrt, Beleg-Nr.;
- vom Punkt: Höhe, Schutzgebiet, Fundnummer, **Notiz** — die Notiz ist
  intern gedacht und darum als einzige von Haus aus aus;
- die **eigenen Felder der Listen**: jedes Feld, das in einer Liste des
  Kontos vorkommt, mit seinem Namen. Kommt ein neues hinzu, ist es in
  jedem Fundbuch erst einmal aus — was neu ist, geht nicht ungefragt
  hinaus.

Fundbeschreibung und Schlüsselwege haben eigene Haken, weil ein Paket sie
anders setzt als eine Zeile mit Etikett und Wert (die Beschreibung als
Fließtext am Ende, der Schlüsselweg als Folge von Schritten).

**Welche Funde:** Ein Haken pro Stufe der Bestimmungssicherheit —
makroskopisch sicher, mikroskopisch sicher, genetisch sicher (von Haus aus
an), unsicher, unbestimmt (aus). Dazu „auch offene Namen": Funde, deren
Name nicht bis zur Art reicht oder offen ist — nur die Gattung, „cf.",
„aff.", „s. l.", „agg." (von Haus aus aus). Ein Fund, der durch diese
Regel fällt, steht in `notes` (Abschnitt 6.1), damit der Besitzer sieht,
warum ein angehakter Fund fehlt.

**Ort, in drei Bereichen** (01.01.2027; vorher eine einzige Reihe von
Stufen). Jeder hat einen eigenen Haken und seine eigene Genauigkeit:

| Bereich | Genauigkeit |
|---|---|
| Ort | Land und Bundesland · Gemeinde · Ortsteil · Ortslage (der nächste Flurname, Weiler oder Wald im Umkreis von einem Kilometer) |
| Messtischblatt | nur das Blatt (`5617`) · Quadrant (`5617/3`, etwa 5,5 × 6 km) · Viertelquadrant (`5617/32`, etwa 2,8 × 3 km) · Sechzehntelquadrant (`5617/321`, etwa 1,4 × 1,5 km) |
| Koordinate | nur genau — mit Warnhinweis: seltene und geschützte Arten werden damit für jeden auffindbar |

Die Namen der Felder sind die der Kartierer: Ein Quadrant ist ein Viertel
des Blattes, ein Viertelquadrant ein Viertel davon.

**Einstellungen aus der Zeit der Stufen** zeigen weiter, was sie zeigten,
nie mehr. Die auf etwa 1 km gerundete Koordinate gibt es nicht mehr; wer
sie gewählt hatte, zeigt nun keine, bis er die genaue selbst anhakt.

**Lizenzen:** CC BY 4.0 · CC BY-SA 4.0 · CC BY-NC 4.0 · CC BY-NC-SA 4.0 ·
CC BY-NC-ND 4.0 · „Alle Rechte vorbehalten" (für eine Seite mit Login oder
Bezahlschranke). Jede Änderung kommt in eine **Lizenz-Chronik** des
Fundbuchs: ab wann welche Lizenz galt.

**Hinweise statt Sperren** (eine CC-Lizenz lässt sich für Kopien, die
schon draußen sind, nicht zurücknehmen; für neue Kopien darf sie sich
ändern, und dieselbe Tafel darf woanders unter anderen Bedingungen stehen):

- Wird die Lizenz eines Fundbuchs verschärft: „Was schon heruntergeladen
  wurde, bleibt unter der alten Lizenz nutzbar. Die neue gilt nur für neue
  Kopien."
- Steht eine Tafel in zwei Fundbüchern unter verschiedenen Lizenzen, im
  Weltkugel-Menü: „Diese Tafel steht auf example.org schon unter CC BY.
  Die strengere Lizenz hier schützt sie nicht, weil jeder sie dort frei
  holen kann."


## 5. Die Freigabe am Fund

Das Weltkugel-Menü im Kopf des Fundes im Fundbrowser:

- **Ein Haken pro Fundbuch:** „Auf example.org zeigen". Meist einer,
  selten zwei.
- **Der Zusatz zur Lizenz bleibt an der Tafel** (z. B. „Foto unten rechts
  mit freundlicher Genehmigung") und gilt in jedem Fundbuch.
- **Das Einverständnis der anderen Fotografen gilt pro Tafel UND pro
  Fundbuch.** Wer der einen Seite zugestimmt hat, hat damit keiner
  anderen zugestimmt. Fehlt eines, bleibt die Tafel in diesem Fundbuch
  draußen, in den anderen nicht.
- Wie heute: Kommt nach der Freigabe ein Bild eines weiteren Fotografen auf
  die Tafel, verschwindet sie aus jedem Fundbuch, bis er bestätigt ist.


## 6. Die Abfragen

Alle unter `<YASAIMAPP>/api/v1/publication.php`. Der Schlüssel steht im
Kopf `X-Fundbuch-Key: …` (oder `Authorization: Bearer …`; `?key=` nur für
Hosts, die keinen Kopf senden können — in der Adresse landet er in jedem
Zugriffsprotokoll).

### 6.1 Die Fundliste — `POST publication.php`

Der Inhalt der Anfrage ist die Selbstbeschreibung des Pakets
(`fundbuch.json`, Abschnitt 3). Ein POST, weil sie bei jeder Runde
mitkommt und so in YASAIMAPP immer aktuell ist.

**Ein GET ohne Inhalt bleibt Version 1** und antwortet wie heute — so
laufen Pakete weiter, die noch nichts von Version 2 wissen.

Antwort:

```json
{
  "v": 2,
  "book": {
    "url": "https://example.org/",
    "settings": {
      "colours": { "ground": "#0e110f", "accent": "#d9b26a", "text": "#ece8de" },
      "comments": false
    },
    "operator": { "name": "…", "address": "…", "phone": "…", "mail": "…" },
    "licences": {
      "plates": { "code": "CC BY-NC 4.0", "url": "https://creativecommons.org/licenses/by-nc/4.0/deed.de" }
    }
  },
  "finds": [
    {
      "id": "F-00042",
      "name": "Leotia lubrica",
      "german": "Grünes Gallertkäppchen",
      "genus": "Leotia",
      "date": "2026-10-04",
      "place": { "country": "Deutschland", "state": "Hessen", "municipality": "Musterdorf",
                 "mtb": "5716", "quarter": "2" },
      "facts": [["Finder", "…"], ["Bestimmer", "…"],
                ["Bestimmungssicherheit", "makroskopisch sicher"],
                ["Substrat / Wirt", "Quercus robur"],
                ["Sporenpulverfarbe", "weiß bis creme", "#F3E9D2"]],
      "description": "Alter Eichenbestand …",
      "keyings": [{ "book": "…", "year": 2012, "keys": ["…"], "steps": ["1a", "4b"],
                    "result": "Leotia lubrica", "remarks": ["…"], "by": "" }],
      "plates": [{ "id": "t12-1", "k": "3f9a…", "w": 1654, "h": 2339,
                   "credit": ["…"], "note": "" }],
      "comments": [{ "id": 7, "name": "Anna", "text": "Schöner Fund!",
                     "date": "2026-12-02T20:15:00+01:00" }]
    }
  ],
  "notes": ["…"]
}
```

- **Was ausgeschaltet ist, fehlt ganz** — kein leeres Feld, kein `null`.
  Ein Paket fragt also `if (isset($find['keyings']))`, nicht nach einer
  Einstellung.
- `place` enthält genau die Teile, die eingeschaltet sind, jeden für sich:
  `country` und `state`, dazu `municipality`, `district` (der Ortsteil) und
  `locality` (die Ortslage); `mtb` und `quarter`; `lat` und `lon`. Ein
  Paket darf sich auf keinen davon verlassen — auch `mtb` allein oder gar
  nichts ist möglich.
- `locality` ist nur der **nächste** Name, der Fund muss nicht darin
  liegen. Ein Paket schreibt deshalb „bei" davor.
- `quarter` hat eine bis drei Ziffern (`"3"`, `"32"`, `"321"`); ein Paket
  schreibt sie hinter das Blatt, wie sie kommen: `5617/321`.
- `book.settings` enthält nur, was das Paket unter `supports` nennt;
  `book.operator` ist `null`, solange Name oder Anschrift fehlen.
- `facts` sind die eingeschalteten Angaben, je `[Etikett, Wert]` (bei der
  Sporenpulverfarbe dazu die Farbe als `#rrggbb`), in der Reihenfolge
  des Punktfensters. Ein Paket zeigt sie, wie sie kommen; es muss kein
  Feld kennen, auch kein eigenes Feld einer Liste.
- `description` ist die Fundbeschreibung, getrennt, weil sie Fließtext
  ist. `keyings` die Schlüsselwege, nur bestätigte. `year` ist das
  Erscheinungsjahr des Buches und fehlt, wo es nicht bekannt ist. Endet einer in einer
  Art, die **mit Vorbehalt** bestätigt wurde, steht dort zusätzlich
  `"doubt": "cf"`, `"agg"` oder `"sl"`; `result` trägt das Kürzel dann
  schon im Namen. Ohne `doubt` ist die Art ohne Vorbehalt bestätigt. Ein
  Schritt mit Fragezeichen (`"12b?"`) war eine unsichere Entscheidung.
- `id` ist die Fundnummer, wenn sie eingeschaltet ist, sonst `f` und eine
  Zahl. Sie bildet die Adresse eines Fundes auf der Homepage — wer die
  Fundnummer später aus- oder einschaltet, ändert diese Adressen.
  `number` steht nur da, wenn die Fundnummer eingeschaltet ist — ein Paket
  zeigt sie von dort, nicht aus `id`.
- Gegenüber heute: `details` und `certainty` gehen in `facts` auf,
  `description` ist herausgelöst. `rights` wandert aufgeteilt nach
  `book.licences` (die Lizenz) und an die Tafel (`credit`, `note`).
- `comments` steht nur da, wenn das Fundbuch Kommentare annimmt
  (Abschnitt 9) — dann an jedem Fund, auch leer: `[]` heißt „noch keiner",
  ein fehlendes Feld „ausgeschaltet". Die ältesten zuerst; abgefangene
  fehlen.
- `notes` sagt dem Besitzer, warum ein angehakter Fund fehlt (keine
  sichere Bestimmung, ein Fotograf nicht bestätigt …). Ein Paket zeigt sie
  nur hinter seinem eigenen Schlüssel, nie Besuchern.

### 6.2 Eine Tafelseite — `GET publication.php?file=<id>`

Wie heute: in einer Antwort beide Größen — die Länge der kleinen Datei als
zehn Ziffern und ein Zeilenumbruch, die kleine Datei (720 px), die große
(unverändert aus der Cloud, höchstens 2600 px). Der Kopf
`X-Fundbuch-File` wiederholt das `k` der Seite.

`k` ist der Name der Datei auf der Homepage und **ändert sich, sobald sich
der Inhalt ändert** — die Tafel, ihr Zusatz, die Namen darauf, und neu
auch die Lizenz des Fundbuchs, denn sie steht in den Datei-Infos (XMP).
Ein Paket holt also genau dann neu, wenn ein `k` neu ist, und räumt Dateien
weg, deren `k` in keiner Liste mehr vorkommt.

Später, mit `pictures`: `?file=p<id>` für ein Bild, gleiche Form.


## 7. Das Fundbuch zum Herunterladen

Gebaut am 01.01.2027 anstelle eines Katalogs: Es gibt ein fertiges Paket,
und YASAIMAPP reicht es selbst aus. **Das Repository des Pakets bleibt
privat** („dass ich das erstmal privat pflege und es hier nur als Download
angeboten wird").

- **Wie es auf den Server kommt:** Das Paket legt sich bei jedem eigenen
  Hochladen als `fundbuch.zip` und `fundbuch.json` nach `data/packages/`.
  Der Ordner wird nicht ausgeliefert; nur `pages/homepage_package.php`
  reicht die Datei weiter, an angemeldete Nutzer.
- **Wie der Nutzer es bekommt:** Hinter dem Plus wählt er „Mit dem fertigen
  Fundbuch" oder „Mit meiner eigenen Seite". Beim Fundbuch steckt der
  Schlüssel schon im Download (`inc/fundbuch-key.php` mit Adresse und
  Schlüssel). Das geht nur in dem Augenblick, in dem der Schlüssel
  entsteht: Danach kennt YASAIMAPP nur noch seinen Hash.
- **Neue Versionen:** Meldet ein Fundbuch eine ältere Version als die auf
  dem Server, steht über seinen Einstellungen der Knopf zum Herunterladen.
  Dieser Download enthält keinen Schlüssel; der alte bleibt liegen.
- **Andere Installationen von YASAIMAPP** haben kein Paket in
  `data/packages/`. Dort fehlt die Auswahl, und es bleibt die Anleitung.

Ein fremdes Paket braucht keinen Eintrag: Man verbindet die Homepage mit
ihrer Adresse, das Paket stellt sich beim ersten Abholen selbst vor, und
die passenden Einstellungen erscheinen.


## 8. In der Datenbank

- **`map_find_books`** ersetzt `map_publications`: `id`, `user_id`,
  `site_url`, `key_hash`, `package` (die letzte Selbstbeschreibung als
  JSON), `settings` (JSON), `operator` (JSON), `created_at`,
  `last_fetch_at`. Mehrere Zeilen pro Konto.
- **`map_find_book_licences`**: `book_id`, `kind` (`plates`/`pictures`),
  `licence`, `from` — die Chronik; die jüngste Zeile gilt.
- **`map_find_book_plates`**: `book_id`, `plate_id`, `released_at`,
  `cleared_users` (JSON) — die Haken am Fund und das Einverständnis pro
  Fundbuch.
- **`map_find_book_comments`** (Migration 0211): `book_id`, `point_id`,
  `name`, `text`, `created_at`, `edited_at`, `caught_at` und
  `caught_reason` für die abgefangenen; seit 0219 `answer` (vom Besitzer
  geschrieben) und `seen_at` (im Chat gesehen).
- An `map_plates` bleibt `licence_note` (der Zusatz). `published_at`,
  `licence` und `cleared_users` dort werden nicht mehr gelesen.

**Der Umzug** übernimmt das bestehende Fundbuch als erste Zeile mit
**demselben Schlüssel-Hash** — die Homepage läuft ohne neuen Schlüssel
weiter — und jede heute veröffentlichte Tafel als Haken in diesem
Fundbuch, samt ihrem Einverständnis. Lizenz: CC BY-NC 4.0 ab dem Tag der
ersten Veröffentlichung.


## 9. Kommentare

**Noch nicht für alle (01.01.2027):** Vorerst gibt es Kommentare nur auf
Homepages von Administratoren (`find_book_comments_offered`). Weil sie hier
im Auftrag der Homepage liegen, gehört dazu ein Vertrag nach Art. 28 DSGVO;
den gibt es noch nicht. Bei allen anderen fehlt der Schalter, und die Liste nennt
`comments: false`.

Nur für Pakete, die `comments` unter `supports` nennen, und nur, wenn der
Besitzer sie bei diesem Fundbuch eingeschaltet hat. Ein Kommentar gehört
zu dem Fundbuch, auf dem er geschrieben wurde — steht derselbe Fund in
zwei Fundbüchern, hat jedes seine eigenen.

**Schreiben — `POST publication.php?comment`** mit dem Schlüssel wie
immer und diesem Inhalt:

```json
{ "find": "F-00042", "name": "Anna", "text": "Schöner Fund!" }
```

`find` ist die `id` des Fundes aus der Liste. **Die IP-Adresse des
Besuchers gibt das Paket nicht weiter.** Antworten:

| Antwort | heißt |
|---|---|
| `200 {"ok": true, "comment": {"id", "name", "text", "date"}}` | steht sofort; das Paket kann ihn gleich zeigen |
| `200 {"ok": true, "held": true}` | abgefangen; der Besucher erfährt nur „wird geprüft" |
| `422 {"error": "…"}` | abgelehnt; der Satz ist für den Besucher geschrieben (Link, Mail-Adresse, leer, zu lang) |
| `403` | Kommentare sind in diesem Fundbuch aus |
| `404` | diesen Fund zeigt das Fundbuch nicht (mehr) |

Name höchstens 60, Text höchstens 2000 Zeichen.

**Lesen:** mit der nächsten Liste, als `comments` am Fund (Abschnitt 6.1).
Was der Besitzer ändert oder löscht, kommt so beim nächsten Abholen an.
Ein Paket, das einen eben angenommenen Kommentar gleich zeigen will, hält
ihn selbst bereit, bis die nächste Liste ihn bringt (das Tafelbuch:
`inc/comments.php`).

**Was YASAIMAPP prüft** (`includes/find_book_comments.php`):

- **Abgelehnt:** Links und E-Mail-Adressen, leere oder zu lange Felder.
- **Abgefangen:** ein ganzes Wort aus den Listen in
  `includes/comment_words/` — die Spamliste
  `splorp/wordpress-comment-blacklist` (MIT, nur ihre Einträge aus
  reinen Wörtern; die Bruchstücke von Web-Adressen fingen „Fund" und
  „Foto"), `LDNOOBW` deutsch und englisch (CC BY 4.0) und eine eigene.
  `allow.txt` nimmt Wörter des Fachs aus („Stiel nackt", „in Rosetten").
  Abgefangenes steht in der Unterhaltung des Fundes, der Besitzer gibt es
  dort frei oder löscht es; nach 30 Tagen verschwindet es.
  Gemessen am 02.12.2026: an 7.195 Fundtexten fing die Liste nichts.

**Was das Paket selbst tun sollte**, weil nur es den Besucher sieht: ein
unsichtbares Feld, das nur ein Roboter ausfüllt; eine Mindestzeit
zwischen Seitenaufruf und Absenden; eine Bremse pro Besucher. Das
Tafelbuch: `comment.php` und `inc/comments.php` — fünf Versuche in zehn
Minuten, zwanzig am Tag, die Adresse nur als Prüfsumme mit dem Salz des
Tages, einen Tag lang.

**Der Besitzer antwortet im Chat** (Migration 0219). Jeder kommentierte
Fund ist dort eine eigene Unterhaltung. Seine Antwort kommt als weiterer
Eintrag in `comments`, mit seinem Namen und `"answer": true`; das Feld
fehlt bei den Kommentaren der Besucher. Ein Paket, das es nicht kennt,
zeigt die Antwort als gewöhnlichen Kommentar.

**Damit die Antwort nicht erst mit der nächsten Runde erscheint**, nennt
ein Paket in `fundbuch.json` unter `refresh` einen Pfad. Nach einer
Antwort, einer Freigabe oder einem Löschen im Chat ruft ihn der **Browser
des Besitzers** auf, nicht der Server von YASAIMAPP. Die Adresse muss
deshalb `Access-Control-Allow-Origin: *` senden und JSON antworten:
`{"done": true}`, wenn alles geholt ist, `{"done": false}`, solange noch
etwas fehlt (dann wird wieder gefragt), `{"idle": true}`, wenn die letzte
Runde zu kurz her ist (dann einmal nach gut einer Minute). Weil jeder sie
aufrufen kann, braucht sie selbst eine Bremse.

**Der Besitzer** liest, beantwortet, löscht und gibt Kommentare im Chat
frei. Einstellungen → Homepage nennt unter den Einstellungen nur die
kommentierten Funde, jeder mit dem Weg in seinen Chat.


## 10. Was sich für das bestehende Paket ändert

- Es schickt seine Selbstbeschreibung und liest Version 2.
- Farben, Betreiber und Lizenz kommen aus der Antwort; die festen Angaben
  in `inc/config.php` entfallen. Damit enthält das Repository keine
  persönlichen Daten mehr und kann als Paket für alle dienen
  (Abschnitt 7); die eigene Homepage ist nur noch eine Installation
  davon (Paket + Schlüssel).
- Es zeigt, was in der Antwort steht, und lässt weg, was fehlt.


## 11. Entschieden (02.12.2026)

1. **Angaben:** jedes gesammelte Feld ein eigener Haken pro Fundbuch,
   auch die Notiz und die eigenen Felder der Listen.
2. **Ort:** sechs Stufen, auch die genaue Koordinate. Abgelöst am
   01.01.2027 durch drei Bereiche mit eigener Genauigkeit (Abschnitt 4).
3. **Bestimmungssicherheit:** eine Einstellung pro Fundbuch.
4. **Lizenzen:** die sechs reichen vorerst.
5. **Name des ersten Pakets:** „Tafelbuch". Seit dem 01.01.2027 heißt es
   für den Nutzer „Fundbuch"; die Kennung bleibt `tafelbuch`.
6. **Reihenfolge:** erst Umbau und Version 2 mit dem bestehenden Paket als
   Beweis (sichtbar ändert sich nichts), dann Kommentare, dann Bilder.


## 12. Der Standard für jede weitere Seite (01.01.2027)

„Diesen Kommunikationsweg kannst du als Standard für weitere externe Seiten
bauen." Der Weg ist bewährt: Holen, Zeigen, Kommentieren und Antworten
laufen mit dem Tafelbuch im Betrieb. Eine weitere Seite — ein zweites
Fundbuch, eine Bilderseite, etwas anderes mit Inhalten aus YASAIMAPP —
geht deshalb denselben Weg und bekommt keinen eigenen daneben.

**In YASAIMAPP ist dafür nichts zu bauen.** Kein Teil davon kennt eine
bestimmte Homepage oder ein bestimmtes Paket:

| Was | Woher es kommt |
|---|---|
| eigener Schlüssel, eigene Einstellungen, Farben, Betreiber, Lizenz | Einstellungen → Homepage, sobald die Seite verbunden ist |
| Haken am Fund, Einverständnis der Fotografen | Weltkugel-Menü, ein Haken pro Seite |
| Kommentare samt Wortlisten, „Abgefangen" und Löschen | `"comments"` unter `supports` |
| Meldung neuer Kommentare, Antworten, Freigeben im Chat | kommt mit den Kommentaren, ohne weitere Angabe; bei mehreren Seiten steht die Adresse statt „Homepage" im Namen der Unterhaltung |
| Antwort sofort auf der Seite | ein Pfad unter `refresh` |

**Was die neue Seite selbst mitbringen muss:**

1. `fundbuch.json` mit eigener Kennung (Abschnitt 3);
2. das Abholen: die Liste, die fehlenden Dateien, das Aufräumen
   (Abschnitt 6) — mit einer Bremse, damit Besucher es anstoßen dürfen;
3. wenn sie Kommentare will: das Formular mit den drei Bremsen, die den
   Besucher sehen müssen (Abschnitt 9), und eine erkennbare Darstellung
   für `"answer": true`;
4. Impressum und Datenschutz, gefüllt aus `book.operator`;
5. ihre Gestaltung.

Punkt 1 bis 4 übernimmt man aus dem Tafelbuch: `pull.php`, `inc/pull.php`,
`inc/book.php`, `comment.php`, `inc/comments.php`, `refresh/`,
`impressum.php`, `datenschutz.php`. **Beim zweiten Paket** lohnt es sich,
diese Dateien in einen gemeinsamen Ordner zu ziehen, den beide Pakete
unverändert enthalten; vorher wüsste niemand, wo die Grenze liegt.

**Kann eine Seite etwas Neues**, bekommt es einen Namen unter `supports`
oder `shows` und ein eigenes Feld in der Antwort. Der Grundsatz aus
Abschnitt 2 gilt dafür genauso: Was nicht eingeschaltet ist, wird nicht
geschickt. Kein eigener Endpunkt pro Seite, kein Abruf aus der Datenbank
vorbei an `publication_plan()`.

**Nicht gemeint sind die Module in `modules/`.** Sie laufen innerhalb von
YASAIMAPP, für angemeldete Nutzer, und sprechen über
`includes/modules.php`. Diese Schnittstelle ist für Seiten, die jeder
sehen kann.


## 13. Vorgemerkt: Fundbücher mit Bildern

Noch nicht gebaut. Gewünscht ist (01.01.2027) ein Fundbuch, „was nicht nur
die Tafeln zeigt, sondern alle Bilder etc. Oder selektierte Bilder, die
man zeigen will. Vielleicht nur Bilder ohne Mikromerkmale."

Daraus drei Arten, Bilder auszuwählen, eine Einstellung pro Fundbuch:

1. **alle Bilder** des freigegebenen Fundes;
2. **alle ohne Mikrobilder**;
3. **einzeln angehakte** — ein Haken am Bild, wie heute an der Tafel.

Schon festgelegt ist die Form: `"pictures"` unter `shows`, `pictures` am
Fund, `?file=p<id>` für die Datei, eine eigene Lizenz (`kind` =
`pictures`).

**Was beim Bauen zu klären ist:**

- **Woran man ein Mikrobild erkennt.** Am Motivnamen: YASAIMAPP trennt
  Makro und Mikro schon, in zwei Listen pro Konto (`photo_titles_micro`
  und `photo_titles_micro_retired`, `includes/photos.php`; im Browser
  liest sie `pictureIsMicro`). Ein Bild ohne
  oder mit selbst erfundenem Namen ist damit nicht sicher einzuordnen.
  Vorschlag: Bei „ohne Mikrobilder" bleibt es draußen und steht in
  `notes` — zu wenig zeigen lässt sich nachholen, zu viel nicht.
- **Bearbeitete Bilder.** Zuschnitt, Farben und Ausbessern entstehen im
  Browser; der Server kennt nur das Original. Ohne Weiteres ginge also
  das unbearbeitete Foto hinaus. Vorschlag: wie bei den Tafelseiten — der
  Browser legt beim Freigeben das fertige Bild in die Cloud, und nur das
  wird durchgereicht.
- **Aufnahmeort in der Datei.** YASAIMAPP schreibt die genaue Koordinate
  des Fundes selbst in die Bilddateien (`includes/picture_stamps.php`).
  Sie muss heraus, sonst verrät das Bild, was die Einstellung zum Ort (Abschnitt 4)
  gerade verschweigt. Für die Tafelseiten nimmt `includes/publication.php`
  EXIF und XMP schon heraus; die Bilder müssen denselben Weg gehen, und
  ein Test muss es an einer Datei mit Koordinate nachweisen.
- **Bilder anderer.** Das Einverständnis gilt hier pro Bild und
  Fundbuch, nicht pro Tafel.
- **Funde ohne Tafel.** `publication_plan()` beginnt heute bei den Tafeln;
  ein Bilder-Fundbuch braucht auch Funde, die keine haben. Kommentare und
  Chat hängen am Fund und laufen dann unverändert mit.
- **Menge.** Alle Bilder eines Fundes sind ein Vielfaches der Tafelseiten.
  Das Abholen in Scheiben gibt es schon; der Platz auf der Homepage ist
  neu zu messen.
