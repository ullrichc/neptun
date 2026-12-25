# Wolken vom Orbit bis zum Wolkenflug

Eine Wolkenbank hat bei einer bestimmten Modellzeit einen festen Ort auf dem Planeten. Die Kamera kann sich ihr von verschiedenen Seiten nähern. Beim Abstieg kommen Lücken, Schatten und einzelne Wolkenkuppen hinzu. Der Blickwinkel ändert sich, und der Wind trägt die Wolken weiter. Der Flugweg selbst beeinflusst ihre Form und Lage nicht.

## So teilen sich die Ansichten die Arbeit

- `src/clouds/geometry.glsl` berechnet, wo der Blickstrahl die Wolkenschicht über dem abgeplatteten Planeten trifft. Am Horizont kann Eis sichtbar sein, obwohl der Strahl die Höhe von 1 bar verfehlt.
- `field.glsl` berechnet Bänder, Wirbel und kleinere Wolkenfelder aus Ort und Modellzeit. An den Polen wechselt die Darstellung stufenlos zu einer Karte ohne zusammenlaufende Längengrade. Die kleinen Strukturen liegen im dreidimensionalen Raum.
- `orbit.glsl` zeigt das Wolkenfeld aus der Ferne. `volume.glsl` berechnet aus der Nähe, wie viel Licht die Wolken durchlassen und wohin sie Schatten werfen. Unter 265 km nimmt dieser Anteil je nach Blickwinkel zu. Die Grenze bei 470 km steuert die Bedienung. Dort beginnt kein neues Wolkenmuster.
- `program.js` hält drei unterschiedlich große Ausschnitte des Wetterfelds im Grafikspeicher. Ihre Lage folgt der Kamera. Bei einem Sprung der Zeit oder des Blickwinkels verwirft `src/air-resolve.js` unpassende Bildreste. Das Logbuch merkt sich Ort, Blick und Zeit. Alte Einträge zeigen das neue Wolkenmodell.
- `model.js` liefert beiden Ansichten dieselbe Modellzeit. Für die feinen Strukturen überblendet das Modell zwei Muster über 900 Sekunden, für die großen über 36.000 Sekunden. Diese Zeitspannen begrenzen die Verzerrung durch den Wind. Sie geben keine gemessene Lebensdauer von Wolken oder Stürmen an.

## Welche Wolken hat Hubble gemessen?

Hubble misst, wie viel Licht der Planet bei verschiedenen Wellenlängen zurückwirft. In der Einstellung **Naturnah** siehst du eine Annäherung an die Farben im sichtbaren Licht. **Kontrast** hebt schwache Unterschiede hervor. Die Bänder, die hellere Nordpolregion auf Uranus und das gewellte Band im Süden Neptuns folgen Beobachtungen. Die Simulation setzt Beispiele aus verschiedenen Jahren zusammen. Sie zeigt eine mögliche Wetterlage. Auch für die Form einzelner Wolken aus der Nähe, den Dunst und den Schattenwurf fehlen direkte Beobachtungen.

### So leiten wir die Muster ab

1. **Bänder.** Wir nutzen [Hubbles OPAL-Karten](https://archive.stsci.edu/hlsp/opal) für blaues, grünes und rotes Licht. Die Messwerte stammen aus den Filtern F467M, F547M und F657N. Mit den Angaben des OPAL-Teams rechnen wir die Zählraten in den Helligkeitswert I/F um. Der Wert vergleicht das zurückgeworfene Licht mit dem Licht, das eine ideal streuende, weiße Fläche bei senkrechter Beleuchtung zurückwerfen würde. Pro Breitengrad wählen wir den Median der verfügbaren Längen. Wir glätten das Profil über benachbarte Breiten mit einer Gaußkurve von 0,65° Standardabweichung. Die Karten verwenden die Richtung senkrecht zur Oberfläche, die Kamera den Winkel vom Planetenzentrum aus. Wir rechnen die Breiten um. 44° in der Karte entsprechen bei Uranus 42,67° und bei Neptun 43,01° auf der Kameraanzeige.
2. **Uranus.** Für den Norden zählen die Beobachtungen aus [2026](https://archive.stsci.edu/hlsp/opal/opal-uranus-cycle-34) zu 55 %, die aus 2025 zu 30 % und die aus 2024 zu 15 %. Die Nordpolhaube gehört zu dieser Jahreszeit. Weiter südlich ergänzen wir die Werte mit früheren Karten von 2023, 2021, 2018 und 2014. Für 2014 verwenden wir im Roten die relativen Helligkeitsunterschiede im Filter F658N. Zwischen 30° und 40° Süd geht das Profil in den Mittelwert von 29° bis 34° Süd über. Dieser Teil des Planeten liegt für Hubble inzwischen weitgehend im Verborgenen.
3. **Neptun.** Für die Bänder gewichten wir die erste Umdrehung von [2026](https://archive.stsci.edu/hlsp/opal/opal-neptune-cycle-33) mit 60 % und zwei Karten aus 2025 mit 25 % und 15 %. Zwischen 33° und 44° Nord geht das Profil in den Mittelwert von 27° bis 33° Nord über. Im Süden suchen wir im blauen Licht zwischen 54° und 70° Süd die dunkelste Stelle für jeden Längengrad. Eine Sinuskurve beschreibt, wie die Breite dieses Bandes mit der Länge schwankt. Die erste Karte ergibt rund 62,5° Süd und 1,45° Ausschlag. Bei der zweiten Umdrehung sind es 62° Süd und 2,15°. Das Modell startet mit der Lage vom 31. August 2026 und bewegt die Welle pro Erdentag um 4,866° nach Osten. [Chavez et al.](https://doi.org/10.1016/j.icarus.2023.115604) maßen diese Drift von 2019 bis 2021. Wo die Welle an einem späteren Datum steht, bleibt offen.
4. **Helle Wolken.** Im roten Licht suchen wir nach kleinen Flecken, die heller sind als ihre Umgebung. Wir verwenden vier getrennte Karten je Planet. Für Uranus stammen sie aus 2024, zweimal aus 2025 und aus 2018. Für Neptun stammen sie aus 2018, 2019, 2026 und 2015. Immer zwei aufeinanderfolgende Karten gehen mit dem Wind ineinander über. Diese Folge beschreibt weder die Lebensdauer noch die Häufigkeit der Wolken. Die dunklen Wirbel folgen historischen Vorbildern. Ihre Positionen und die Helligkeit ihrer Begleitwolken haben wir für die Simulation gewählt.
5. **Farben.** Für jeden Planeten nehmen wir ein mittleres Spektrum aus den Hubble-Messungen mit STIS. Dazu nutzen wir sonnige Orte zwischen 35° Süd und Nord und lassen den äußersten Rand weg. Wir verwenden [Uranus von 2002](https://archive.stsci.edu/prepds/uranus-stis/index.html) und [Neptun von 2003](https://doi.org/10.5281/zenodo.5837531). Wir passen das Spektrum mit den drei [Filterkurven](https://svo2.cab.inta-csic.es/theory/fps/) an die Messwerte für jede Breite an. Zwischen den Filtern interpolieren wir die Korrekturen linear. Außerhalb gilt jeweils der Randwert. Das Verfahren folgt in vereinfachter Form [Irwin et al., Abschnitt 2.2](https://academic.oup.com/mnras/article/527/4/11521/7511973). Wir nutzen das Sonnenspektrum außerhalb der Erdatmosphäre aus ASTM G173 und das Farbsehen nach CIE 2015 für ein 10° großes Gesichtsfeld. Die drei Filterwerte lassen sich so mit einer Matrix in lineares sRGB umrechnen. Die Darstellung nutzt die Belichtung 1,24. Wir nähern die Helligkeit zum Rand der Scheibe hin mit den Minnaert-Werten von OPAL an. Bei streifendem Licht und nahe der Nachtseite begrenzen wir diese Korrektur. Das ist eine Näherung für den Bildschirm.

### Wie gut stimmen die Bänder überein?

Für den Test lassen wir die zweite Umdrehung aus dem Jahr 2026 beim Berechnen der Profile weg. Sie stammt aus derselben Beobachtungsreihe. Wir vergleichen die Breitenprofile vor der Bildschirmdarstellung. Die Zahlen geben den quadratischen Mittelwert der Differenzen in I/F an. Kleine Werte zeigen, dass Hubble bei der zweiten Umdrehung ähnlich helle Bänder sah. Sie sagen wenig darüber aus, ob ein bestimmter Sturm zu einer bestimmten Zeit an der richtigen Stelle steht.

| Planet und geprüfte Breiten | F467M | F547M | F657N |
|---|---:|---:|---:|
| Uranus, 6° bis 86° Nord | 0,00099 | 0,00082 | 0,00168 |
| Neptun, 86° Süd bis 33° Nord | 0,00246 | 0,00193 | 0,00060 |

Das Bildpaar unter **Daten & Quellen** zeigt die Beobachtung und die Simulation bei gleicher Blickrichtung und frontaler Beleuchtung. Für beide Bilder nehmen wir dieselbe Farbmatrix. Beim Hubble-Bild projizieren wir die Messkarte der zweiten Umdrehung direkt auf den abgeplatteten Planeten. Für das Modell berechnen wir Wolken, Sterne, Ringe und den Helligkeitsverlauf bis zur Nachtseite. Dadurch wirken die Ränder der beiden Scheiben etwas verschieden. Schraffuren kennzeichnen flache Blickwinkel und unzuverlässige Breiten. In der Kontrollansicht liegen 74° N auf Uranus und 19° S auf Neptun in der Mitte. Beide Ansichten blicken auf 12° W. Die zwei festen Bilder in `assets/sky-*.webp` zeigen die Ansicht zum Vergleich. Sie steuern das Wetter im Flug nicht.

### Wie du die Berechnung wiederholst

`src/sky-observations.js` enthält die vorberechneten Werte. Weder der Browser noch `npm run build` müssen sie herunterladen. Für eine neue Berechnung listet `tools/visible-sources.json` die Quellen und SHA-256-Prüfsummen auf. Verwende einen eigenen Datenordner außerhalb des Projekts. Wir haben die Berechnung mit Python 3.13, NumPy 2.5.5, SciPy 1.18.1, Astropy 8.0.3 und colour-science 0.4.7 geprüft.

- `python tools/visible.py ../hubble-cache --fetch --check` lädt fehlende Dateien und prüft das Ergebnis.
- `python tools/visible.py ../hubble-cache --check` prüft mit den vorhandenen Daten. Ohne `--check` schreibt das Programm die vorberechneten Werte neu.
- `/check?set=disk` zeigt den Planeten aus verschiedenen Richtungen. `/check?set=detail&sun=sky` zeigt die Wirbel beim Sonnenstand der Simulation. `/check?set=colours` vergleicht die Farben der Grafik mit der Rechnung aus den drei Filtern.

## Einen weiteren Planeten ergänzen

1. Übernimm die gemeinsamen Dateien aus demselben Stand. Jedes Projekt kann danach für sich laufen. `node tools/cloud-core.mjs <Pfad-zum-anderen-Projekt>` vergleicht den gemeinsamen Code und die Tests.
2. Trage in `src/constants.js` und `src/physics.js` die Radien in Kilometern, die Drehung mit Vorzeichen, das Druckprofil, die Winde und die Wirbel ein. `WIND_1_BAR` enthält hier 46 Werte in m/s im Abstand von 2° vom Äquator bis zum Pol. Der gemeinsame Code setzt für beide Halbkugeln denselben Grundwind bei gleicher absoluter Breite voraus.
3. Passe `src/cloud-profile.js` an. Lege Höhe, Druck und Dicke der oberen Schicht, die untere Schicht, die Windwerte und die Farben fest. `iceHeight` zählt ab der Höhe von 1 bar. `iceHalf` gibt die halbe Dicke an. `hazeTop` liegt über der oberen Schicht und unter 185 km. Wähle `flightHeight` so, dass die Kamera über den Wolken beginnt. `jetScale` und `jetLoss` müssen zusammen den Grundwind der oberen Schicht aus `jet` wiedergeben.
4. Erzeuge passende Karten mit `tools/weather.mjs`. Ordne jedem Eintrag aus `STORMS` genau einen Ausschnitt aus `STORM_RECTS` in derselben Reihenfolge zu. Für eine Atmosphäre ohne Wirbel akzeptiert der Wolkencode zwei leere Listen. Prüfe dann auch Tour und Flugziele. `src/cosmos.glsl` enthält die Farben der Wolkendecke und die Ansichten des jeweiligen Planeten.
5. Wenn es passende Messdaten gibt, übergib sie als `visible`. Der Datensatz enthält 361 Breiten mit je drei Helligkeitswerten, drei Minnaert-Werte, eine 3 × 3-Farbmatrix sowie eine oder vier Karten für helle Wolken. Den Datensatz für einen weiteren Planeten musst du aus dessen Messungen ableiten. Ohne Messdaten kannst du `visible` weglassen. Dann nutzt die Simulation die Modellfarben des Planeten.
6. Prüfe das Profil und seine Grenzen im Browser. Falls ein Planet andere Strömungen oder mehr als zwei sichtbare Schichten braucht, erweitere das physikalische Modell, die gemeinsame Darstellung und die Tests zusammen.

Die Simulation schätzt, wo die Wolken dicht sind und wie sie Licht streuen. Die untere Schicht verwendet bei beiden Eisriesen den Wind bei 1 bar. Die gewählte Höhe von −10,5 km beschreibt ihre optische Wirkung. Aus ihr lässt sich kein Druckmesswert ableiten. Einzelne Wolkenformen veranschaulichen das Modell. Die Hintergründe und Quellen stehen in [PHYSIK.md](PHYSIK.md).

## So lässt sich der Anflug prüfen

Starte nach `npm test` und `npm run build` den lokalen Test mit `node tools/cloud-check.mjs`. Öffne in einem Browser mit WebGL 2 den ausgegebenen Link **WebGL**. Die Routen für die Tests bleiben lokal.

- `/check?set=matched&w=310&h=180` zeigt einen etwa 155 km breiten Ausschnitt bei 89,8° N, 82,2° W zur selben Modellzeit. Vergleiche die Formen bei 6.545, 340,3 und 191,3 km. Der Wert `r` misst, wie ähnlich sich die hellen und dunklen Stellen im Vergleich zum ersten Bild verteilen. Je näher er bei 1 liegt, desto stärker ähneln sich die Bilder. Das sagt nichts über die Genauigkeit des Wettermodells aus.
- `approach` behält den Blickwinkel bei. `poles` zeigt beide Pole. `history` vergleicht den direkten Anflug mit einem Umweg. `motion` prüft die Bewegung im Wind sowie Übergänge an Äquator, Pol und Datumsgrenze. `edges` prüft kleine Höhenänderungen. Mit `/check?set=horizon&hs=33` kannst du oberhalb und unterhalb des Horizonts nach Streifen suchen.
- `/check?set=pause&w=960&h=540` vergleicht ein Standbild der Automatik mit der Grafikstufe „Hohe Qualität“. Nach einer Viertelsekunde ohne Kamerabewegung berechnet die Automatik das Bild in Streifen. Sie zeigt das vollständige Bild, sobald der letzte Streifen fertig ist. Jede Bewegung bricht die Arbeit ab. So bleiben die Bedienelemente ansprechbar.
- `/check?set=timing&t=18450` misst auch den Fall, in dem jeweils zwei Wolkenmuster gleichzeitig beitragen. Die Zeiten schließen das Auslesen der Grafikkarte ein. Die Bildrate im Flug kann abweichen. **A/B** vergleicht mit dem Stand beim Start des lokalen Servers.

---

# Clouds from orbit to cloud flight

A cloud bank occupies a particular place on the planet at a given model time. As you approach it, you see gaps, shadows and individual cloud tops. Your viewing angle changes and the wind carries the clouds along. The route you took to get there has no effect on their location or shape.

## How the views work together

- `src/clouds/geometry.glsl` finds where a viewing ray meets the cloud layer above the oblate planet. At the horizon the ray can reach the ice even when it misses the 1-bar level.
- `field.glsl` uses position and model time to compute bands, vortices and smaller cloud fields. Towards the poles it blends in a map that avoids converging lines of longitude. Small features occupy three-dimensional space.
- `orbit.glsl` shows the field from a distance. Up close, `volume.glsl` estimates how light travels through the clouds and where they cast shadows. Below 265 km this contribution increases with proximity and depends on the viewing angle. The controls change at 470 km. The cloud pattern continues across that altitude.
- `program.js` caches three views of the weather field at different scales. They follow the camera. When time or the viewing angle changes abruptly, `src/air-resolve.js` discards obsolete samples. The logbook records position, direction and time. Earlier entries now show the new clouds.
- `model.js` uses the same clock for both views. The model blends two patterns over 900 seconds for fine detail and over 36,000 seconds for large features. These intervals limit stretching by the wind. They do not measure cloud or storm lifetimes.

## What did Hubble measure?

Hubble measures how much light the planet reflects at different wavelengths. **Natural** approximates the colours a human observer might see. **Contrast** brings out faint features. The bands, the bright northern hood on Uranus and the wave around Neptune's south pole follow observations. The simulation combines examples from different years to show a possible weather pattern. We have no close-up observations of individual clouds, local haze or shadows.

### From measurements to cloud patterns

1. **Bands.** We use [Hubble OPAL maps](https://archive.stsci.edu/hlsp/opal) taken through blue, green and red filters F467M, F547M and F657N. We use the OPAL team's factors to convert count rates to radiance factors (I/F). They compare the reflected light with what a perfectly diffusing white surface would reflect under normal illumination. We take the median across valid longitudes at each latitude and smooth the profile with a Gaussian of standard deviation 0.65°. The maps use planetographic latitude, the angle of the local surface normal. Navigation uses planetocentric latitude, the angle at the planet's centre. We convert between the two. A map latitude of 44° corresponds to 42.67° on Uranus and 43.01° on Neptune in the camera readout.
2. **Uranus.** The north combines [2026](https://archive.stsci.edu/hlsp/opal/opal-uranus-cycle-34) observations (55%) with 2025 (30%) and 2024 (15%). The northern hood reflects this season. Farther south we use earlier maps from 2023, 2021, 2018 and 2014. For red in 2014 we use relative brightness variations from F658N. Between 30° and 40° south the profile blends into the mean from 29° to 34° south. Hubble now has a poor view of these latitudes.
3. **Neptune.** The bands combine the first rotation from [2026](https://archive.stsci.edu/hlsp/opal/opal-neptune-cycle-33) (60%) and two maps from 2025 (25% and 15%). We blend the poorly constrained north from 33° to 44° north into the mean from 27° to 33° north. At each longitude we look for the darkest latitude in blue light between 54° and 70° south. A sinusoid describes how the latitude of the band varies with longitude. The first map gives a band near 62.5° south with an amplitude of 1.45°. The second gives 62° south and 2.15°. The model starts with the phase on 31 August 2026 and moves the wave 4.866° east per Earth day. [Chavez et al.](https://doi.org/10.1016/j.icarus.2023.115604) measured that drift between 2019 and 2021. Its position on a later date is uncertain.
4. **Bright clouds.** In red light we look for small patches that are brighter than their surroundings. We keep four maps per planet. For Uranus they come from 2024, two rotations in 2025 and 2018. For Neptune they come from 2018, 2019, 2026 and 2015. The simulation blends successive pairs of maps and carries their patterns along with the wind. The sequence cannot tell us how often these clouds occur or how long they last. Historical storms inspired the dark vortices. We chose their locations and the brightness of their companion clouds for the simulation.
5. **Colour.** We take a mean spectrum from Hubble STIS measurements of each planet. We use illuminated regions between 35° south and north and exclude the outermost limb. Our references are [Uranus in 2002](https://archive.stsci.edu/prepds/uranus-stis/index.html) and [Neptune in 2003](https://doi.org/10.5281/zenodo.5837531). We use the three [filter responses](https://svo2.cab.inta-csic.es/theory/fps/) to adjust each spectrum to the measured values at each latitude. We interpolate the corrections linearly between filters and hold the nearest value outside their range. This simplifies the approach in [Irwin et al., section 2.2](https://academic.oup.com/mnras/article/527/4/11521/7511973). We use the extraterrestrial solar spectrum from ASTM G173 and the CIE 2015 10° observer. A matrix then takes three filter measurements to linear sRGB. We apply a display exposure of 1.24. We approximate limb darkening with OPAL's Minnaert coefficients and limit the correction near the limb and terminator. These colours approximate the view on a screen.

### How closely do the bands match?

We leave out the second rotation of 2026 when building the profiles and use it to check the result. It comes from the same observation campaign. These are root mean square differences in I/F between latitude profiles before rendering. Low values indicate similar band brightness on the second rotation. They do not measure where an individual storm should appear on a given date.

| Planet and latitudes tested | F467M | F547M | F657N |
|---|---:|---:|---:|
| Uranus, 6° to 86° north | 0.00099 | 0.00082 | 0.00168 |
| Neptune, 86° south to 33° north | 0.00246 | 0.00193 | 0.00060 |

The image pair under **Data & sources** uses the same viewing direction, frontal illumination and colour matrix for each image. The Hubble view projects the second rotation directly onto the oblate planet. The simulation also renders clouds, stars, rings and the brightness gradient towards the night side. As a result, the limbs look slightly different. Hatching masks grazing angles and unreliable latitudes. The images are centred at 74° N on Uranus and 19° S on Neptune, both at 12° W. The fixed views in `assets/sky-*.webp` serve only for comparison and have no effect on the simulated weather.

### Reproducing the calculation

`src/sky-observations.js` contains the precomputed values, so the browser and `npm run build` can work offline. `tools/visible-sources.json` lists source URLs and SHA-256 checksums. Choose a cache outside the project. We tested with Python 3.13, NumPy 2.5.5, SciPy 1.18.1, Astropy 8.0.3 and colour-science 0.4.7.

- `python tools/visible.py ../hubble-cache --fetch --check` downloads missing input files and checks the result.
- `python tools/visible.py ../hubble-cache --check` checks the result offline. Omit `--check` to regenerate the data.
- `/check?set=disk` shows the planet from different angles. `/check?set=detail&sun=sky` shows the vortices at the simulation's solar angle. `/check?set=colours` compares rendered colours with the estimates from three filters.

## Adding another planet

1. Use the same revision of the shared files. Each project can then run independently. Run `node tools/cloud-core.mjs <path-to-other-project>` to compare the shared code and tests.
2. Set the radii in km, signed spin rate, pressure profile, winds and vortices in `src/constants.js` and `src/physics.js`. Here `WIND_1_BAR` holds 46 values in m/s at 2° intervals from equator to pole. The shared code assumes the same background wind at equal absolute latitudes in both hemispheres.
3. In `src/cloud-profile.js` specify the upper layer's altitude, pressure and thickness, the lower layer, winds and colours. `iceHeight` is relative to the 1-bar level. `iceHalf` is half the layer thickness. Place `hazeTop` above the upper layer and below 185 km. Set `flightHeight` to start the camera above the clouds. Check that `jetScale` and `jetLoss` reproduce the upper layer's background wind from `jet`.
4. Generate the maps with `tools/weather.mjs`. Give each vortex in `STORMS` one matching `STORM_RECTS` region in the same order. For an atmosphere without vortices the cloud code accepts two empty lists. Check the tour and flight destinations as well. `src/cosmos.glsl` holds the planet's cloud deck colours and specialised views.
5. Where suitable observations exist, pass them as `visible`. The dataset contains 361 latitudes with three radiance factors each, three Minnaert coefficients, a 3 × 3 colour matrix and one or four bright-cloud maps. Derive a new dataset from the new planet’s observations. If observations are unavailable, omit `visible` to use the planet's model colours.
6. Check the profile and its limits in a browser. If a planet requires different winds or more than two visible layers, extend the physics, shared rendering code and tests together.

The simulation estimates cloud density and light scattering. On both ice giants the lower layer uses the wind at 1 bar. The chosen height of −10.5 km describes its optical effect. It does not represent a pressure measurement. Individual cloud shapes illustrate the model. See [PHYSICS.md](PHYSICS.md) for the science and sources.

## Checking the approach

After `npm test` and `npm run build` run `node tools/cloud-check.mjs`. Open the **WebGL** link it prints in a WebGL 2 browser. Test routes stay local.

- `/check?set=matched&w=310&h=180` compares a patch about 155 km wide at 89.8° N, 82.2° W at a single model time. Look for the same shapes at 6,545, 340.3 and 191.3 km. The closer the brightness correlation `r` is to 1, the more similar the distribution of light and dark areas to the first image. This check measures visual continuity. It cannot establish the accuracy of the weather model.
- `approach` keeps the viewing angle fixed. `poles` shows both poles. `history` compares a direct approach with a detour. `motion` checks wind drift and crossings at the equator, pole and date line. `edges` tests small changes in altitude. Use `/check?set=horizon&hs=33` to look for banding above and below the horizon.
- `/check?set=pause&w=960&h=540` compares a settled Automatic frame with High quality. After the camera has been still for a quarter of a second, Automatic renders the frame in strips and presents it when the last strip is complete. Any movement cancels the work to keep the controls responsive.
- `/check?set=timing&t=18450` includes a case where both patterns contribute at each scale. Timings include a readback from the graphics card. The frame rate during flight can differ. **A/B** compares the current code with the snapshot taken when the local server started.
