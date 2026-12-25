# Wie wir Neptun simulieren

[English](PHYSICS.md) · [Steuerung](README.md) · [Forschungsstand und Literatur](https://neptun-nereis.ullrich-macros.chatgpt.site/Literatur/Neptun-Literatur.html?lang=de#research) · 13. Dezember 2026

**Was bewegt sich tatsächlich?** Die Gravitation lenkt die Kamera auf den vorberechneten Flugbahnen. Im Wolkenflug bewegt ein modelliertes Windfeld die Wolken. Bei der Winddrift folgt die Kamera der Strömung am aktuellen Ort.

## Freie Erkundung und Himmelspositionen

Die [Simulation](https://neptun-nereis.ullrich-macros.chatgpt.site/?lang=de) und die [Tour](https://neptun-nereis.ullrich-macros.chatgpt.site/?lang=de&view=tour) beginnen am heutigen Kalendertag deines Geräts um 00:00 TDB. TDB ist die Zeitskala der Bahndaten. Im [Sonnensystem](https://neptun-nereis.ullrich-macros.chatgpt.site/?lang=de&view=map) kannst du jeden Tag vom 1. Januar 2026 bis zum 31. Dezember 2035 wählen. „Heute“ setzt das Datum zurück. Außerhalb des Zeitraums gilt der nächstgelegene verfügbare Tag. Für einzelne Szenen nutzt die Tour feste Zeiten am 13. Dezember 2026. So liegen der Wirbel um 00:56 TDB und Triton um 20:00 TDB im Sonnenlicht.

[JPL Horizons](https://ssd.jpl.nasa.gov/horizons/manual.html) liefert die Orte und Geschwindigkeiten der acht Planeten und Plutos relativ zur Sonne und der [16 Monde](https://science.nasa.gov/neptune/moons/facts/) relativ zu Neptun. `tools/horizons.py` speichert je nach Objekt alle 1, 2, 6 oder 24 Stunden einen Wert. `src/ephemeris.js` interpoliert mit sechs benachbarten Wertepaaren nach Hermite. Bei 78 unabhängigen Abfragen zwischen den Stützstellen blieb die Abweichung unter 57 m. Das prüft die Interpolation. Die tatsächliche Bahn kann besonders bei kleinen äußeren Monden viel unsicherer sein.

**Himmel** · Das Modell zeigt die geometrischen Positionen zum selben Zeitpunkt. Es berücksichtigt weder die Verzögerung durch die Lichtlaufzeit noch die Aberration. Die Messwerte neben der Ansicht beziehen sich auf die Körpermittelpunkte. Die Lichtlaufzeit entspricht der Strecke geteilt durch 299.792,458 km/s. Der [Vergleich der Sonnenscheiben](https://neptun-nereis.ullrich-macros.chatgpt.site/?lang=de&view=sky&body=sun) nutzt die Abstände von Erde und Neptun zur Sonne am selben Datum. Der Winkeldurchmesser in Bogenminuten beträgt `2 × arcsin(695.700 km / Abstand) × 180 / π × 60`. Der nominelle Sonnenradius folgt der [IAU-Resolution B3](https://www.iau.org/static/resolutions/IAU2015_English.pdf#page=7). Am 13. Dezember 2026 misst die Sonnenscheibe von der Erde aus 32,48′, von Neptun aus 1,07′. Das Verhältnis der Strahlungsleistungen pro Fläche folgt dem umgekehrten Abstandsquadrat. Am 13. Dezember 2026 erreicht Neptun rund 1/921 der Bestrahlungsstärke an der Erde. Der Vergleich gilt außerhalb der Atmosphären. Am 13. Dezember 2026 steht die Erde von Neptun aus 1,86° neben der Sonne. Die Lichtlaufzeit zur Erde beträgt rund 4 h 07 min.

**Orientierung** · Das Modell nutzt die J2000-Ekliptik und hält Neptuns [Pol nach NAIF](https://naif.jpl.nasa.gov/pub/naif/generic_kernels/pck/pck00011.tpc) am 13. Dezember 2026 fest. Der Nullmeridian des Wetters ist frei gewählt. Die 9.096 Sternrichtungen stammen aus dem [Bright Star Catalogue V/50](https://cdsarc.cds.unistra.fr/viz-bin/cat/V/50) von Hoffleit und Warren. Sie gelten für J2000. Eigenbewegung und Parallaxe entfallen. Der Bildschirm verstärkt schwache Lichtpunkte. Die Punkte und ihre Leuchthöfe geben keine echten Winkeldurchmesser wieder.

**Bahnebenen** · Die [Planetenbahnen](https://ssd.jpl.nasa.gov/planets/approx_pos.html) neigen sich leicht gegen die Ekliptik. Vom fernen Neptun aus erscheinen die Bahnen fast von der Kante. Die ekliptikale Breite misst den Winkel der Blickrichtung zur J2000-Ekliptik. Ein Pluszeichen bedeutet nördlich. Am Startdatum beträgt sie für die Sonne +1,382°, für die Erde +1,391° und für Saturn +0,882°. Der Höhenunterschied zwischen Sonne und Erde beträgt nur 0,009°. Ihr gesamter Winkelabstand beträgt 1,86°.

**Bahnen** · Die Karte projiziert die drei Ortskoordinaten senkrecht auf die Bildebene. Der Blickwinkel reicht von der Draufsicht bei 0° bis zur Seitenansicht bei 90°. Für alle Achsen gilt derselbe Längenmaßstab. Das Detailbild in der Mondübersicht zeigt Naiad bis Triton vergrößert vom Nordpol aus. Die Punkte folgen Horizons. Der orange Punkt zeigt Pluto selbst. Die orange Ellipse beschreibt näherungsweise die Bahn des gemeinsamen Schwerpunkts von Pluto und seinen Monden um die Sonne. Die eingezeichneten Ellipsen der Planeten und äußeren Monde nähern eine momentane Zweikörperbahn an. Für die inneren Monde und Triton zeichnet das Programm die Positionen über ungefähr einen Umlauf nach. Die freie Kamera hält den gewählten Blickpunkt ohne Antrieb oder Bahnintegration.

**Wolken und Maßstab** · Beim [Wolkenflug](https://neptun-nereis.ullrich-macros.chatgpt.site/?lang=de&view=clouds) sieht die Kamera die Tagseite im flachen Sonnenlicht. Die Strahlen treffen zuerst auf höhere Methaneiswolken. Ihre Schatten auf tieferen Schichten orientieren sich an [Voyager-Aufnahmen](https://science.nasa.gov/image-article/apod-1999-october-05-two-hours-before-neptune/). Türkise Pfeile folgen der Luft vor Ort. Goldene Pfeile markieren je nach Höhe die Schicht bei 0,2 oder 1 bar. Die Geschwindigkeiten der Pfeile gelten im gewählten Bezugssystem. Das Windfeld auf dem Globus zeigt die Strecke in zwei Modellstunden bei 1 bar.

**[Mit dem Wind treiben](https://neptun-nereis.ullrich-macros.chatgpt.site/?lang=de&view=drift)** · Die Kamera folgt einem Luftpaket. Das Modell berechnet den Wind entlang der Strecke aus Breite, Länge, Druck und Modellzeit. Es berücksichtigt die Strömung entlang der Breitenkreise, Wirbel, Böen und vertikale Luftbewegungen. Die Kamera übernimmt die Geschwindigkeit der Luft sofort.

Die Kamera bewegt sich in einem Koordinatensystem, das sich mit Neptun dreht. Für die Windkomponenten nach Osten, Norden und oben in km/s gilt `dλ/dt = u/(r cos φ)`, `dφ/dt = v/r` und `dh/dt = w`. Die Winkel stehen im Bogenmaß. `r` ist der örtliche Radius der 1-bar-Fläche plus Höhe. Das Runge-Kutta-Verfahren vierter Ordnung rechnet mit Schritten von höchstens zwei Modellsekunden. Am Rand des Windmodells endet die Drift. Die obere Grenze liegt bei 470 km, die untere im Wolkenflug bei −85 km und im Freiflug bei −128,9 km. Mit `C` beendest du die Drift am erreichten Ort.

**Darstellung am Horizont** · Jeder Bildpunkt behält bei fester Kamera und Auflösung seine Blickrichtung. Mit der Entfernung wächst der Ausschnitt, den ein Bildpunkt abdeckt. Der Renderer filtert kleine Wolkenstrukturen entsprechend und berücksichtigt den Dunst oberhalb der Eiswolken. Die Stärke des Dunsts ist eine Annahme für die Darstellung.

**[Freiflug](https://neptun-nereis.ullrich-macros.chatgpt.site/?lang=de&view=free)** · `G` übernimmt die aktuelle Perspektive. Auf der Bahnkarte beginnt der Freiflug am Himmel über Neptun, im Querschnitt an der gewählten Tiefe. Das Flugtempo gibt den Weg der Kamera pro realer Sekunde an. Nahe an den Wolken und Monden sinkt das Kameratempo. Die Kamera kann dichte Schichten durchqueren. In der Nahansicht eines Mondes folgt sie zunächst dessen Bewegung. Mit `C` wechselst du zwischen dem mitrotierenden und dem raumfesten Blick. `V` hält den Bildausschnitt fest. Beim Vergleich der ganzen Scheibe von Neptun oder einem Mond bestimmt der Abstand `√(d² − R²)` die virtuelle Ebene. Dabei ist `d` die Entfernung der Kamera vom Zentrum und `R` der Äquatorradius von Neptun oder der Modellradius des Mondes. So stimmen die Breitenverhältnisse mit der sichtbaren Scheibe überein. Aus der Nähe gilt die Ebene am Treffpunkt des Blickstrahls. Der [Blick bei Triton](https://neptun-nereis.ullrich-macros.chatgpt.site/?lang=de&view=moon) zeigt beide Körper durch dieselbe Kamera. Rund 5.153 km über dem Mond misst Neptun knapp 7,9° am Himmel, etwa das 16-Fache des [Vollmonddurchmessers von der Erde aus](https://science.nasa.gov/mission/hubble/observatory/hubble-vs-roman/).

## 1. Was du messen kannst

| Anzeige | Was sie bedeutet |
| --- | --- |
| Höhe | Radialer Abstand zur abgeplatteten 1-bar-Fläche. Negative Werte liegen tiefer. Neptun hat keinen begehbaren Boden. |
| Kurs und Neigung | Kurs im Uhrzeigersinn ab Norden. 0° Neigung bedeutet waagerecht. Die lokale Vertikale zeigt vom Mittelpunkt nach außen. Bei senkrechtem Blick fehlt ein eindeutiger Kurs. |
| Wind vor Ort | Betrag der Luftgeschwindigkeit gegenüber dem mitrotierenden Planeten. Die Kamera kann sich ganz anders bewegen. |
| Vom Wind getragen | Strecke, die dich der Wind seit dem Einschalten getragen hat. Der Zähler erfasst auch Umwege und Höhenänderungen durch den Wind. Neptuns Drehung und eigene Steuermanöver zählen nicht mit. |
| Wind zeigen | Türkis markiert die Bewegung der Luft am Ort der Kamera. Gold steht für die Bewegung der Wolken in einer anderen Höhe. |
| Größenvergleich | Der Umriss gilt für die ausgewählte Entfernung. Näher gelegene Wolken erscheinen größer, weiter entfernte kleiner. |

**Ein Versuch zum Nachfliegen** · Öffne den [Wolkenflug](https://neptun-nereis.ullrich-macros.chatgpt.site/?view=clouds&lang=de) und wähle „Mit Neptun“. Bei 12,2° Nord und 42,7 km Höhe ergibt das Modell ohne zusätzliche Böen 0,0915 bar und 187,3 m/s nach Westen. Das sind 674 km/h. Bei 0,2 bar ziehen die Wolken mit 209 m/s. Stelle 120× ein und wähle „Wind zeigen“. In 120 Modellsekunden legt die Luft an der Kamera 22,48 km zurück, die Wolkenschicht 25,08 km. Wähle nun „Mit dem Wind treiben“. Die türkisen Punkte ruhen relativ zu dir. Die Wolkenschicht zieht in derselben Zeit noch rund 2,60 km an dir vorbei.

## 2. Flugmechanik

Wir rechnen vom Mittelpunkt Neptuns aus. Die positive Y-Achse zeigt zum Nordpol. Die Längengrade nehmen nach Osten zu. Das Modell nutzt planetozentrische Breiten. Die Bahnrechnung beginnt auf einer Kreisbahn 14.500 km über dem Äquator. Sie verwendet Kilometer und Sekunden.

| Größe | Wert im Modell | Grundlage |
| --- | --- | --- |
| Äquator- und Polradius | 24.764 und 24.341 km | [NASA-Faktenblatt](https://nssdc.gsfc.nasa.gov/planetary/factsheet/neptunefact.html) |
| Gravitationsparameter GM | 6.835.099,97 km³/s² | [JPL, Satellitensysteme](https://ssd.jpl.nasa.gov/sats/phys_par/) |
| J₂ und J₄ | 0,00340843 und −0,00003340 bei 25.225 km Bezugsradius | [Helled et al., Tabelle 1](https://doi.org/10.1088/0004-637X/726/1/15) |
| Referenzrotation | 16,11 h | [Voyager und NASA](https://nssdc.gsfc.nasa.gov/planetary/factsheet/neptunefact.html) und [Unsicherheit der inneren Rotation](https://doi.org/10.3847/PSJ/ae6251) |
| Sonne | Gezeitenrechnung mit 30,07 AE Abstand und fester Richtung. Das Licht folgt den Bahndaten. | [JPL-Konstanten](https://ssd.jpl.nasa.gov/astro_par.html) und gewählte Geometrie |

`src/physics.js` leitet die Beschleunigung aus dem Potential mit J₂ und J₄ ab. Für Sonne und sieben Monde zieht `src/moons.js` die Beschleunigung Neptuns von der Beschleunigung am Ort der Kamera ab. Die sieben Monde sind Naiad, Thalassa, Despina, Galatea, Larissa, Proteus und Triton. Die anderen Monde und die Ringe üben im Modell keine Kraft aus.

Ein Runge-Kutta-Verfahren vierter Ordnung berechnet die Bahn mit Zeitschritten von höchstens vier Sekunden. Wendet sich die Kamera vom Planeten oder Mond ab, sucht das Programm den genauen Zeitpunkt der größten Annäherung innerhalb des Rechenschritts. Für den Wechsel auf die Kreisbahn setzt es eine kurze, idealisierte Geschwindigkeitsänderung an.

Beim Vorbeiflug siehst du den hellen Teil der Bahn. Auch der nach vorne gerichtete Blick zum Horizont bleibt auf der Tagseite. Im tiefen Orbit siehst du nach dem Anflug einen ganzen Umlauf. Das zuschaltbare Licht verändert nur das Bild. Die Anzeige nennt weiter die Höhe der Sonne über der örtlichen Horizontebene.

### Flugzeiten ab dem ersten sichtbaren Bild

`node tools/checkpoints.mjs` berechnet die Beispielwerte für die Anfangszeit der Simulation. Der Regler beginnt mit dem sichtbaren Anflug. Die Höhe bezieht sich beim Planeten auf den Druck von einem Bar und beim Mond auf seinen mittleren Radius. Das Tempo bezieht sich auf den jeweiligen Himmelskörper.

| Ziel | Flugzeit bis zum Ziel | Höhe | Tempo | Sonnenhöhe |
|---|---:|---:|---:|---:|
| Eintritt in die Kreisbahn | 3067,6 s | 2.000 km | 16,02 km/s | 67,3° |
| Vorbeiflug an Neptun | 2751,1 s | 800 km | 18,19 km/s | 69,3° |
| Vorbeiflug an Triton | 899,6 s | 1.483 km | 6,44 km/s | 73,8° |

Die Sonnenhöhe bezieht sich auf die lokale Radialrichtung des jeweiligen Körpers. Bei Triton beträgt die Relativgeschwindigkeit 6,44 km/s. Die Dezimalstellen helfen beim Nachrechnen des Modells. Sie beschreiben keine erreichbare Navigationsgenauigkeit.

## 3. Gas, Wind und Wolken

Die [Voyager-Tabelle](https://atmos.nmsu.edu/planetary_datasets/neptunetempprestable.txt) liefert Temperaturen zwischen rund 0,35 mbar und 6,27 bar. Bei 1 bar setzt das Modell 72 K an. Die [Auswertung der Funkokkultation](https://ntrs.nasa.gov/citations/19920044002) beschreibt die Unsicherheiten. Außerhalb des Messintervalls ergänzt das Modell die Kurve bis 30 bar unten und 10⁻¹⁶ bar oben. Diese Fortsetzung und die angenommene mittlere molare Masse von 2,02 bis 2,68 g/mol beeinflussen die berechneten Höhen.

Das Profil nähert das hydrostatische Gleichgewicht an. Zwischen Stützpunkten interpoliert der Code den Logarithmus des Drucks, die Temperatur und die molare Masse über der Höhe. Aus `ρ = p M / (Rgas T)` und `c = √(1,4 p / ρ)` folgen Dichte und Schallgeschwindigkeit. Bei hohem Druck und in sehr dünner Luft stößt das ideale Gasmodell an Grenzen.

**Windprofil.** Grundlage ist Abbildung 2 des [NASA-Modells Neptune-GRAM](https://ntrs.nasa.gov/citations/20260008847). Das Programm nutzt Werte im Abstand von 2° Breite, rundet auf 5 m/s, spiegelt das Profil am Äquator und setzt den Polwert auf null. Bei 1 bar reichen die Werte von 405 m/s nach Westen bis 270 m/s nach Osten. Sinkt der Druck unter 1 bar, nimmt das Tempo pro bar Druckabfall um 200 m/s ab, höchstens bis null. Tiefer bleibt er im Modell konstant. Die [NASA](https://science.nasa.gov/neptune/neptune-facts/) nennt Spitzen von über 2.000 km/h. Daraus folgt kein lokaler Messwert von 2.500 km/h. Ein gemitteltes Windprofil erfasst solche Spitzen nur eingeschränkt.

| Wetterbild | Vorbild und beobachtete Drift | Was das Modell ergänzt |
| --- | --- | --- |
| Südwirbel | [Großer Dunkler Fleck von 1989](https://doi.org/10.1029/2019GL081961), rund 15.300 × 6.500 km und 308 m/s westwärts | Elliptischer Wirbel mit 35 m/s zusätzlicher Spitzengeschwindigkeit als Annahme |
| Nordwirbel | [NDS-2018 im Dezember 2020](https://ntrs.nasa.gov/citations/20220009409), 7.031 × 3.767 km und 346,7 m/s westwärts | 20 m/s nahe 10 bar nach einem [Wirbelmodell von Wong et al.](https://doi.org/10.1029/2026GL122748) |
| Äquatorsturm | [Heller Wolkenkomplex von 2017](https://arxiv.org/abs/1811.08468), rund 8.500 km und 237,4 m/s westwärts | Schwankender Aufwind, ohne angenommenen dunklen Wirbel |

Die drei Vorbilder stammen aus verschiedenen Jahren. Im Szenario treten sie gemeinsam auf. Die Drift bewegt das Wettermuster. Sie addiert sich nicht als zweiter Wind zur Gasgeschwindigkeit. Die dunklen Wirbel drehen sich antizyklonal. Eine elliptische Stromfunktion beschreibt die horizontale Bewegung in der lokalen Ebene. Das Maximum liegt bei 10 bar. Zeitlich veränderliche Böen und Aufwinde ergänzen die Strömung. Das Modell löst weder die dreidimensionale Turbulenz noch die Entstehung und das Zerfallen der Wirbel aus den Erhaltungsgleichungen.

### Welche Muster sieht man aus dem All?

Neptun wirkt blassblau. Im sichtbaren Licht heben sich die Wolkenbänder nur schwach ab. Auf der [Hubble-Karte vom 1. September 2026](https://archive.stsci.edu/hlsp/opal/opal-neptune-cycle-33) wirkt die Atmosphäre ruhiger als im Modell. Im Modell siehst du auch den Großen Dunklen Fleck und die hellen Wolken an seinem Südrand. [Voyager 2 fotografierte beide 1989](https://www.jpl.nasa.gov/images/pia02210-neptune/). Auf der Vergleichskarte von 2026 fehlt dieser Wirbel.

Für die Darstellung im sichtbaren Licht nutzen wir Messkarten aus fünf Jahren und ein Spektrum von Neptun. Am Nordpol fehlen verlässliche Messwerte. Dort schätzen wir die Helligkeit. In der Nähe von 60° Süd verläuft ein dunkles Band in leichten Wellen um Neptun. [Chavez et al.](https://doi.org/10.1016/j.icarus.2023.115604) verfolgten diese Welle von 2019 bis 2021. Sie wanderte pro Erdentag fast fünf Längengrade nach Osten. Das Modell verwendet diese Geschwindigkeit. Die genaue Position der Welle an einem späteren Tag kennen wir nicht.

Unter **Daten & Quellen → Hubble und Modell vergleichen** kannst du beide Bilder aus derselben Richtung betrachten. Wie wir die Farben und Bänder aus den Messungen ableiten und überprüfen, erfährst du in [Wolken vom Orbit bis zum Wolkenflug](CLOUDS.md).

### Was du beim Anflug auf eine Wolke siehst

Im Orbit erkennst du breite Bänder und Wirbel. Beim Anflug siehst du, wie sich einzelne Wolken daraus erheben und Schatten werfen. An beiden Polen laufen alle Längengrade zusammen. Dort berechnen wir die Wolkenform aus räumlichen Abständen. So entstehen am Pol keine künstlichen Speichen.

Im Modell liegt die Mitte der oberen Eisschicht 29,7 km über der Höhe, auf der der Druck 1 bar beträgt. Dort herrschen etwa 0,2 bar. Wenn du auf den Planeten klickst, markierst du den Punkt, an dem dein Blick diese Schicht trifft. Die Angaben zum Wetter bei 1 bar beziehen sich auf denselben Breiten- und Längengrad weiter unten.

Der Grundwind bei 0,2 bar bewegt die oberen Wolken. Für die tiefere Wolkendecke verwenden wir den Wind bei 1 bar. Wir können das Gas in diesen Höhen nur näherungsweise beschreiben. Im Modell verformen auch Wirbel und Böen die feinen Wolkenfäden. Die Sonne beleuchtet eine Wolke je nach Standort aus einem anderen Winkel. Je flacher du über die Wolken schaust, desto mehr Dunst liegt zwischen dir und den entfernten Wolken.

Bei angehaltener Zeit findest du dieselbe Wolkenbank wieder, auch wenn du einen Umweg fliegst. Die räumliche Form einzelner Wolken, ihre Dichte und die Stärke der Schatten beruhen auf Annahmen. Die Simulation zeigt, wie es dort aussehen könnte. Das Wetter an einem bestimmten Tag kennen wir so genau nicht.

[Irwin et al.](https://doi.org/10.1029/2022JE007189) beschreiben die Aerosolschichten. Die Standardfarben nähern sich dem [rekonstruierten sichtbaren Farbeindruck](https://www.ox.ac.uk/news/2024-01-05-new-images-reveal-what-neptune-and-uranus-really-look-0). Bildschirm, Belichtung und die virtuelle Lampe verändern ihn.

## 4. Beobachtungen festhalten

**Notizen zum Modell** · Das Logbuch unterscheidet den Zeitpunkt deiner Notiz von der Modellzeit. Für die astronomischen Bahndaten gilt TDB, die baryzentrische dynamische Zeit. Im Archiv steht das Datum der ausgewählten Beobachtung. Die Kamera kann eine frühere Ansicht wieder aufrufen. Bei einer anderen Fenstergröße ändert sich der Bildausschnitt. Einzelne feine Wolkenstrukturen können anders aussehen.

## 5. Was das Archiv belegt

- **Sonnenzyklus** · `tools/solar.py` liest 498 Punkte aus Abbildung 8 von [Chavez et al.](https://doi.org/10.1016/j.icarus.2023.115667) aus und mittelt sie je Kalenderjahr. Die [UV-Reihe von LASP](https://lasp.colorado.edu/lisird/data/composite_lyman_alpha/) liefert die solare Lyman-α-Strahlung bei 1 au. Das Jahr 2026 reicht hier bis zum 10. Dezember. Für die Wolken liegen 28 Jahreswerte von 1994 bis 2022 vor, 1999 fehlt. Jedes Jahr zählt gleich. Bei 0, 1, 2 und 3 Jahren Vorlauf des UV-Signals ergibt Pearson-r rund 0,74, 0,77, 0,56 und 0,18. Die Originalarbeit nennt 0,72 ohne und 0,56 mit zwei Jahren Vorlauf. Andere Zeitreihen, Rundung und Jahresgrenzen beeinflussen die Werte. Die lineare Anpassung ist eine Hypothese. Sie belegt weder einen festen Zeitverzug noch eine Ursache für stärkere Stürme. Auch [weitere Einflüsse](https://doi.org/10.1029/2025JE009520) kommen infrage.
- **Nordwirbel** · `tools/hubble.py` mittelt elf [F467M-Karten von Hubble](https://doi.org/10.17909/99vs-b998) aus den Jahren 2018 bis 2022 auf 0,5° je Zelle. Die Karten zeigen ΔI/F gegenüber dem Hintergrund. Die Prozentwerte aus den [Tabellen von Wong et al.](https://doi.org/10.1016/j.icarus.2022.115123) beschreiben den angepassten Kontrast. Die Einheit ist jeweils eine andere. Fehlende Daten bleiben leer. Im September 2022 gelang [kein Nachweis mehr](https://doi.org/10.1029/2026GL122748). Die Karten nutzen planetografische Breiten. Am Ende der Tour stehen dieselben Karten in zeitlicher Reihenfolge. Die Abstände zwischen den Beobachtungen variieren. Die Anzeige wechselt im gleichen Takt und berechnet keine Zwischenbilder. Die gestrichelte Linie zeigt den Äquator. Vier Ecken markieren die ungefähre Lage des Flecks. Sie messen seine Ausdehnung nicht. Schraffierte Flächen kennzeichnen fehlende Messwerte. Quelle der bearbeiteten Daten sind NASA, ESA, STScI und das Team um M. H. Wong, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
- **ALMA** · `tools/alma.py` liest 143 Schätzungen samt den Grenzen einer Standardabweichung aus Abbildung 6 von [Carrión-González et al.](https://doi.org/10.1051/0004-6361/202557802). Die Beobachtung stammt vom 30. April 2016. Ein Verfahren passt ein Polynom an, das andere bestimmt Werte für einzelne Druckstufen. Beide hängen vom angenommenen CO-Profil ab. Die Farbfelder decken 90° S bis 53° N ab. Das zweite Verfahren endet bei 0,4 bar. Das Archiv vergleicht lokal neu berechnete Säulen mit dem Voyager-Profil. Der freie Flug behält das Standardprofil.

## 6. Unter den Wolken

Öffne mit `J` das Innere und wähle unter „Modell“ eine der sechs Hypothesen. Beim Wechsel bleibt die Tiefe gleich. Die Schnittbilder zeigen mögliche Zusammensetzungen. Der Lichtschalter `L` setzt eine virtuelle Lichtquelle. Farben, Sichtweite und Strömungen im Inneren dienen der Anschauung.

| Modell | Daten und Annahmen |
| --- | --- |
| N124 und N126 | [Militzer](https://doi.org/10.3847/1538-4357/adef48) und [veröffentlichte Profildaten](https://doi.org/10.5281/zenodo.15848859) unter [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). `tools/interior.py` übernimmt je 4.097 Schichten, wählt die Dichte aus der Zustandsgleichung und komprimiert die Werte. Die Modelle unterscheiden sich beim Wärmetransport im superionischen Wasser. Die Nullwerte für die Kerntemperatur bedeuten „unbekannt“. |
| N1 bis N4 | [Morf und Helled](https://doi.org/10.1051/0004-6361/202556911), Abbildungen 4, 5 und A.3. N1 und N4 enthalten mehr Wasser, N2 und N3 mehr Gestein. Das Programm liest Dichte und Temperatur aus den Kurven ab. Es ergänzt verdeckte äußere Abschnitte mit N4 und die äußerste Hülle mit N124. Es integriert Masse und hydrostatischen Druck näherungsweise in Kugelschalen. Die so berechneten Zentraldrücke liegen bei rund 1.298, 1.572, 901 und 959 GPa. |

Die äquivalente Tiefe bezieht sich auf den Äquatorradius. Bei 30 bar schließt die Atmosphäre an das gewählte Modell an. Bis 500 km Tiefe gleicht der Code den Unterschied zwischen den Tiefenskalen aus. Druck und Dichte sind modellabhängig. An der Grenze kann die Temperatur springen. Die Schwere folgt näherungsweise aus der eingeschlossenen Masse und dem volumenäquivalenten Radius. Im Zentrum fällt sie auf null. `G` versetzt nur die Kamera. Es fliegt dort kein intaktes Fahrzeug.

**Diamanten?** [Frost et al.](https://doi.org/10.1038/s41550-023-02147-x) beobachteten die Bildung von Diamanten in einer Kohlenwasserstoffprobe. Im Versuch treten sie bei etwa 19 bis 27 GPa und über 2.500 K auf. Die optionale Szene vergrößert die Kristalle. Ihre Zahl, Größe und Bewegung sind frei gewählt. Ob es auf Neptun tatsächlich Diamanten regnet, bleibt offen.

## 7. Monde und Ringe

Für die Gezeitenkräfte nutzen wir angenäherte Keplerellipsen aus [mittleren Bahnelementen des JPL](https://ssd.jpl.nasa.gov/sats/elem/). Der Code wandelt die Bezugsachsen der äußeren Bahnen um. Die Phasen stammen aus verschiedenen Epochen. Die Ansicht zeigt die oben beschriebenen datierten Positionen. Beim Vorbeiflug versetzt die Kamera die berechnete Bahn relativ zu Triton an die angezeigte Mondposition. Bei kleinen Monden sind auch die [Radien Schätzungen](https://arxiv.org/abs/2410.00108). Triton rotiert gebunden und umläuft Neptun rückläufig. Seine Oberfläche nutzt das verkleinerte [Voyager-Mosaik von NASA/JPL-Caltech/LPI, P. Schenk und USGS](https://astrogeology.usgs.gov/search/map/triton_voyager_2_global_color_mosaic_600m). Die Grafik ergänzt Lücken und erzeugt die übrigen Mondoberflächen.

Der [Adams-Ring](https://pds-rings.seti.org/neptune/neptune_tables.html) liegt rund 62.933 km vom Zentrum entfernt. Die Bögen laufen im Modell mit [820,11178° pro Tag](https://doi.org/10.1051/0004-6361/202141598) um. [Sincérité](https://lte.observatoiredeparis.psl.eu/Discovery-of-a-new-arc-in-one-of-Neptune-s-rings) folgt dem Maximum von Fraternité im Webb-Bild vom 12. Juli 2022 um 8 ± 1°. Die absolute Phase, Breiten, Kontraste und der Abstand von Égalité sind schematisch. Verstärkte Helligkeit macht die dünnen Ringe sichtbar.

## 8. Kamera, Größenvergleich und Ton

Mit `G` wechselst du vom Kameraflug in den Freiflug. Die bisherige Flugbahn pausiert. Wenn du erneut `G` drückst, setzt du den Flug mit dem bisherigen Blick und der bisherigen Zeit fort.

Mit `V` vergleichst du Größen im aktuellen Bild. Die Simulation nutzt je nach Blick den Durchmesser einer ganzen Scheibe oder den Abstand zu einer Druckfläche, einem Mond oder der Ringebene. Neptuns Äquatordurchmesser entspricht etwa 3,88 Erddurchmessern. Die Umrisse beruhen auf [Natural Earth](https://www.naturalearthdata.com/). Auf der Erdoberfläche berechnet [GeographicLib](https://geographiclib.sourceforge.io/html/js/) die Entfernung und Richtung vom Mittelpunkt der Karte zu jedem Punkt am Rand. Die flache Karte bewahrt die Entfernungen vom Mittelpunkt. Zwischen zwei anderen Punkten kann die Strecke abweichen.

Im Schnittbild haben Schnitt und Umriss denselben Maßstab. Beim Tauchen schneidet der Blickstrahl die nächste Schichtgrenze des ausgewählten Modells oder die 1-bar-Fläche. Dazu skaliert die Simulation beide Halbachsen mit dem relativen Schichtradius. Die Grenze kann vor oder hinter dem Punkt liegen, an dem der Strahl dem Zentrum am nächsten kommt. Die Distanz folgt dem Modell. Im dichten Inneren könnte kein Auge so weit sehen.

Der Browser erzeugt die Töne mit Web Audio. Richtung, Stärke und Böigkeit der Strömung verändern den Windklang. Bei der Winddrift verstummt er, weil sich die Kamera mit der Luft bewegt. Im Vakuum breitet sich kein Schall aus. Im Inneren veranschaulichen Töne den Druck und die Dichte des gewählten Modells.
