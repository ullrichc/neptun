# How we simulate Neptune

[Deutsch](PHYSIK.md) · [Controls](README.md) · [Research and library](https://neptun-nereis.ullrich-macros.chatgpt.site/Literatur/Neptun-Literatur.html?lang=en#research) · 13 December 2026

**What really moves?** Gravity shapes the calculated camera paths. A model wind field moves the clouds. In wind drift the camera follows the local flow.

## Free exploration and sky positions

The [simulation](https://neptun-nereis.ullrich-macros.chatgpt.site/?lang=en) and the [guided tour](https://neptun-nereis.ullrich-macros.chatgpt.site/?lang=en&view=tour) start at 00:00 TDB on your device’s local calendar date. TDB is the time scale of the orbit data. In the [Solar system](https://neptun-nereis.ullrich-macros.chatgpt.site/?lang=en&view=map) you can choose any date from 1 January 2026 through 31 December 2035. Today resets the date. Outside that range, the closest available date applies. Some scenes use fixed times on 13 December 2026 to show the vortex at 00:56 TDB and Triton at 20:00 TDB in sunlight.

[JPL Horizons](https://ssd.jpl.nasa.gov/horizons/manual.html) provides positions and velocities for all eight planets and Pluto relative to the Sun and for [16 moons](https://science.nasa.gov/neptune/moons/facts/) relative to Neptune. Depending on the object, `tools/horizons.py` stores a sample every 1, 2, 6 or 24 hours. `src/ephemeris.js` uses Hermite interpolation with six adjacent pairs of position and velocity. Differences from 78 independent Horizons queries between samples stayed below 57 m. This checks interpolation accuracy. Uncertainty in actual orbits can be much larger, particularly for small outer moons.

**Sky** · The scene shows geometric positions at a common instant. It omits light-time corrections and aberration. The readouts use the centres of the bodies. Light travel time equals distance divided by 299,792.458 km/s. The [solar discs](https://neptun-nereis.ullrich-macros.chatgpt.site/?lang=en&view=sky&body=sun) use the distances of Earth and Neptune from the Sun on the same date. Angular diameter in arcminutes is `2 × arcsin(695,700 km / distance) × 180 / π × 60` using the nominal solar radius in [IAU Resolution B3](https://www.iau.org/static/resolutions/IAU2015_English.pdf#page=7). On 13 December 2026 the Sun spans 32.48′ from Earth and 1.07′ from Neptune. Irradiance follows the inverse-square law. On 13 December 2026 Neptune receives about 1/921 of the solar power per unit area that Earth receives, above both atmospheres. On 13 December 2026, Earth is 1.86° from the Sun as seen from Neptune. Light travel time to Earth is about 4 h 07 min.

**Orientation** · The reference plane is the J2000 ecliptic. Neptune’s [pole from NAIF](https://naif.jpl.nasa.gov/pub/naif/generic_kernels/pck/pck00011.tpc) is fixed at the epoch of 13 December 2026. The weather model uses an arbitrary prime meridian. The 9,096 star directions come from the [Bright Star Catalogue V/50](https://cdsarc.cds.unistra.fr/viz-bin/cat/V/50) by Hoffleit and Warren. They refer to J2000 and omit parallax and proper motion. The renderer brightens dim points of light. Point sizes and halos do not represent angular diameters.

**Orbital planes** · The [planetary orbits](https://ssd.jpl.nasa.gov/planets/approx_pos.html) tilt slightly from the ecliptic. From distant Neptune the orbits appear nearly edge-on. Ecliptic latitude is the signed angle of the line of sight above the J2000 ecliptic, positive northward. At the initial date the Sun lies at +1.382°, Earth at +1.391° and Saturn at +0.882°. Earth and the Sun differ in latitude by just 0.009°. Their full angular separation is 1.86°.

**Orbits** · The orthographic map rotates three-dimensional positions from a top view at 0° to an edge-on view at 90°. All axes use the same distance scale. The moon overview includes a magnified north-polar view from Naiad to Triton. Markers follow Horizons. The orange dot marks Pluto itself. The orange ellipse approximates the solar orbit of the centre of mass of Pluto and its moons. Ellipses for planets and outer moons approximate instantaneous two-body orbits. For the inner moons and Triton, the lines trace the positions over roughly one revolution. The free camera holds a chosen viewpoint without thrust or orbital integration.

**Clouds and scale** · [Cloud flight](https://neptun-nereis.ullrich-macros.chatgpt.site/?lang=en&view=clouds) begins on the day side in low sunlight. Incoming rays encounter high methane ice clouds first. Their shadows on lower layers draw on [Voyager images](https://science.nasa.gov/image-article/apod-1999-october-05-two-hours-before-neptune/). Turquoise arrows follow local air. Gold arrows trace the 0.2 or 1 bar layer depending on altitude. Arrow speeds use the selected reference frame. Arrows on the globe trace two model hours of motion at 1 bar.

**[Drift with the wind](https://neptun-nereis.ullrich-macros.chatgpt.site/?lang=en&view=drift)** · The camera follows an air parcel. The model samples local wind along the path from latitude, longitude, pressure and model time. It includes zonal flow, vortices, gusts, updrafts and downdrafts. The camera instantly takes on the local air velocity.

In Neptune’s rotating frame, eastward, northward and upward wind components in km/s give `dλ/dt = u/(r cos φ)`, `dφ/dt = v/r` and `dh/dt = w`. Angles are in radians. Here `r` is the local radius of the 1 bar surface plus altitude. The fourth-order Runge–Kutta method uses steps of at most two model seconds. Drift stops at the limits of the model. The upper limit is 470 km. The lower limit is −85 km in cloud flight and −128.9 km in free flight. Press `C` to stop drifting at the current location.

**Horizon rendering** · With the camera and resolution fixed, each pixel keeps its viewing direction. The volume renderer filters fine cloud structures according to the increasing footprint of the pixel with distance. The strength of haze above the ice clouds is illustrative.

**[Free flight](https://neptun-nereis.ullrich-macros.chatgpt.site/?lang=en&view=free)** · Press `G` to take over the current perspective. On the orbit map you start in the sky over Neptune. In the cutaway you start at the selected depth. Flight speed measures camera travel per real second. The camera slows near moons and clouds. It can cross dense layers. On a moon close-up, the camera initially follows the moon. Press `C` to switch between co-rotating and space-fixed views. `V` freezes the frame. When comparing the full disc of Neptune or a moon, the reference plane lies at a distance of `√(d² − R²)`. Here `d` is the camera's distance to the centre of that body and `R` is Neptune’s equatorial radius or the model radius of the moon. This matches the diameter ratio to the apparent disc. Close up, the plane passes through the point where the line of sight meets a reference. The [Triton view](https://neptun-nereis.ullrich-macros.chatgpt.site/?lang=en&view=moon) uses one camera for both bodies. About 5,153 km above the moon, Neptune spans nearly 7.9°, about 16 times the [width of a full Moon from Earth](https://science.nasa.gov/mission/hubble/observatory/hubble-vs-roman/).

## 1. What the instruments measure

| Instrument | Meaning |
| --- | --- |
| Altitude | Radial height above the oblate 1 bar reference level. Negative values lie below it. Neptune has no ground to stand on. |
| Heading and pitch | Heading clockwise from north. Zero pitch means a horizontal view. Local up points away from the center. Heading becomes undefined when looking straight up or down. |
| Local wind | Air speed relative to the rotating planet. The camera can move independently. |
| Carried by wind | Total path length due to wind since you switched drift on, including turns and vertical motion. This excludes planetary rotation and your own camera movements. |
| Show wind | Turquoise marks air at camera height. Gold shows clouds at a different altitude. |
| Size comparison | The outline applies at the indicated distance. Closer clouds look larger and more distant ones look smaller. |

**Try it** · Open [Cloud flight](https://neptun-nereis.ullrich-macros.chatgpt.site/?view=clouds&lang=en) and select “With Neptune”. At 12.2° N and 42.7 km altitude, the model without local gusts gives 0.0915 bar and 187.3 m/s westward, equivalent to 674 km/h. The 0.2 bar clouds move at 209 m/s. Set 120× and select “Show wind”. Over 120 model seconds, the air near the camera travels 22.48 km and the cloud layer travels 25.08 km. Now choose “Drift with the wind”. The turquoise dots stay with you. Over the same interval, the cloud layer moves about 2.60 km past you.

## 2. Flight dynamics

The inertial frame is centred on Neptune. The positive Y axis points north. Longitude increases eastward and latitude is planetocentric. The calculation begins in a circular orbit 14,500 km above the equator. The orbital equations use kilometres and seconds.

| Quantity | Value in the model | Basis |
| --- | --- | --- |
| Equatorial and polar radii | 24,764 and 24,341 km | [NASA fact sheet](https://nssdc.gsfc.nasa.gov/planetary/factsheet/neptunefact.html) |
| Gravitational parameter GM | 6,835,099.97 km³/s² | [JPL satellite systems](https://ssd.jpl.nasa.gov/sats/phys_par/) |
| J₂ and J₄ | 0.00340843 and −0.00003340 at a 25,225 km reference radius | [Helled et al., table 1](https://doi.org/10.1088/0004-637X/726/1/15) |
| Reference rotation | 16.11 h | [Voyager and NASA](https://nssdc.gsfc.nasa.gov/planetary/factsheet/neptunefact.html) and [uncertainty in the deep rotation](https://doi.org/10.3847/PSJ/ae6251) |
| Sun | Tides use a fixed direction and 30.07 au. Lighting follows the ephemeris. during a flight | [JPL constants](https://ssd.jpl.nasa.gov/astro_par.html) and chosen geometry |

`src/physics.js` derives acceleration from the potential including J₂ and J₄. For the Sun and seven moons, `src/moons.js` subtracts acceleration at Neptune from the acceleration at the camera. The seven moons are Naiad, Thalassa, Despina, Galatea, Larissa, Proteus and Triton. Other moons and rings exert no force in this model.

A fourth-order Runge–Kutta method integrates the orbit with steps of at most four seconds. The solver searches within each step for the instant when the camera is closest to the planet or moon. Circularisation uses an idealised change in velocity.

The planetary flyby shows the sunlit part of the path, including the horizon ahead. Low orbit shows a full revolution after the approach. Switching on the extra light only changes the image. Sun elevation still refers to the local horizon.

### Flight times from the first visible frame

`node tools/checkpoints.mjs` reproduces the numbers for the initial simulation date. The time slider starts at the beginning of the visible approach. Altitude is relative to the planet’s 1 bar level or the moon’s mean radius. Speed is relative to the body being visited.

| Target | Time to target | Altitude | Speed | Sun elevation |
|---|---:|---:|---:|---:|
| Start of circular orbit | 3067.6 s | 2,000 km | 16.02 km/s | 67.3° |
| Neptune flyby | 2751.1 s | 800 km | 18.19 km/s | 69.3° |
| Triton flyby | 899.6 s | 1,483 km | 6.44 km/s | 73.8° |

Solar elevation uses each body's radial vertical. Relative speed at Triton is 6.44 km/s. The decimal places help reproduce the numerical results. They do not imply real navigation accuracy.

## 3. Gas, winds and clouds

The [Voyager table](https://atmos.nmsu.edu/planetary_datasets/neptunetempprestable.txt) provides temperatures from about 0.35 mbar to 6.27 bar. The model uses 72 K at 1 bar. The [radio occultation analysis](https://ntrs.nasa.gov/citations/19920044002) discusses uncertainties. Extensions outside the observed interval reach 30 bar below and 10⁻¹⁶ bar above. These assumptions and the mean molar mass of 2.02–2.68 g/mol affect the derived heights.

The profile approximates hydrostatic equilibrium. Between nodes the code interpolates log pressure, temperature and molar mass against altitude. Density and sound speed follow from `ρ = p M / (Rgas T)` and `c = √(1.4 p / ρ)`. The ideal gas approximation has limits at high pressure and in very rarefied gas.

**Wind profile.** The model samples figure 2 of [NASA Neptune-GRAM](https://ntrs.nasa.gov/citations/20260008847) at 2° latitude intervals. It rounds to 5 m/s, mirrors the profile at the equator and sets the polar wind to zero. At 1 bar values range from 405 m/s westward to 270 m/s eastward. Below 1 bar in pressure, speed decreases by 200 m/s per bar of pressure drop down to zero. Deeper levels keep the 1 bar speed. [NASA](https://science.nasa.gov/neptune/neptune-facts/) cites peaks above 2,000 km/h. There is no evidence for a local measurement of 2,500 km/h at the example site. An average profile can miss extreme speeds.

| Weather feature | Observational analogue and drift | Model addition |
| --- | --- | --- |
| Southern vortex | [1989 Great Dark Spot](https://doi.org/10.1029/2019GL081961), about 15,300 × 6,500 km and 308 m/s westward | Elliptical vortex with an assumed peak extra speed of 35 m/s |
| Northern vortex | [NDS-2018 in December 2020](https://ntrs.nasa.gov/citations/20220009409), 7,031 × 3,767 km and 346.7 m/s westward | 20 m/s near 10 bar following a [vortex model by Wong et al.](https://doi.org/10.1029/2026GL122748) |
| Equatorial storm | [2017 bright cloud complex](https://arxiv.org/abs/1811.08468), about 8,500 km and 237.4 m/s westward | Variable updraft with no assumed dark vortex |

The three analogues come from different years. The scenario puts them together. Drift moves a weather pattern and does not add a second wind to the gas velocity. An elliptical stream function represents the anticyclonic horizontal motion in a local tangent plane. Circulation peaks at 10 bar. Time-dependent gusts and vertical flows supplement it. The model does not solve three-dimensional turbulence or vortex formation and decay from conservation laws.

### What can you see from space?

Neptune looks pale blue. The cloud bands are faint in visible light. The atmosphere looks calmer in the [Hubble map of 1 September 2026](https://archive.stsci.edu/hlsp/opal/opal-neptune-cycle-33) than in the model. The simulation also shows the Great Dark Spot and the bright clouds along its southern edge. [Voyager 2 photographed both in 1989](https://www.jpl.nasa.gov/images/pia02210-neptune/). This vortex is absent from the 2026 reference map.

For visible light we use maps from five years and a spectrum of Neptune. We estimate the brightness near the north pole where the observations are unreliable. A dark band undulates around the planet near 60° south. [Chavez and colleagues](https://doi.org/10.1016/j.icarus.2023.115604) tracked this wave from 2019 to 2021. It moved east by nearly five degrees of longitude per Earth day. We use that rate to animate the wave. Its exact position on a later date is uncertain.

Open **Data & sources → Compare Hubble and model** to see both images from the same direction. [Clouds from orbit to cloud flight](CLOUDS.md#clouds-from-orbit-to-cloud-flight) explains how we estimate and check the colours and bands.

### What you see as you approach a cloud

From orbit you can pick out broad bands and vortices. As you approach, you can see individual clouds rising from a bank and casting shadows. All longitudes meet at each pole. There we use distances in three dimensions to shape the clouds. This avoids artificial spokes at the poles.

In the model, the upper ice layer is centred 29.7 km above the level where the pressure is 1 bar. At the ice layer the pressure is about 0.2 bar. Click on the planet to mark where your line of sight crosses this layer. The weather readings at 1 bar describe the same latitude and longitude farther down.

The upper clouds follow the prevailing wind at 0.2 bar. For the lower deck we use the wind at 1 bar. These winds are estimates. Modelled vortices and gusts also bend fine filaments. Sunlight reaches each cloud at a different angle. When you look towards the horizon, you see distant clouds through a longer stretch of haze.

Pause time and you can return to the same bank by a different route. The model illustrates possible cloud shapes, densities and shadows. Observations cannot tell us what the weather looked like in this much detail on a particular date.

[Irwin et al.](https://doi.org/10.1029/2022JE007189) describe the aerosol layers. Default colors approximate the [reconstructed visible appearance](https://www.ox.ac.uk/news/2024-01-05-new-images-reveal-what-neptune-and-uranus-really-look-0). Display settings, exposure and the virtual light affect what you see.

## 4. Recording observations

**Model notes** · The logbook records when you opened it separately from model time. Astronomical positions use TDB, Barycentric Dynamical Time. In the archive, the date refers to the selected observation. A saved view can be reopened. A different window size changes the framing, and fine cloud detail can vary.

## 5. Evidence in the archive

- **Solar cycle** · `tools/solar.py` extracts 498 points from figure 8 of [Chavez et al.](https://doi.org/10.1016/j.icarus.2023.115667) and averages them by calendar year. The [LASP UV series](https://lasp.colorado.edu/lisird/data/composite_lyman_alpha/) supplies solar Lyman-α flux at 1 au. The 2026 series ends on December 10 here. The cloud data cover 28 years between 1994 and 2022, with no 1999 value. Each year has equal weight. Pearson r is about 0.74, 0.77, 0.56 and 0.18 when the UV signal leads by 0, 1, 2 and 3 years. The paper reports 0.72 for no lag and 0.56 for two years. Different series, rounding and calendar bins affect the values. The linear fit illustrates a hypothesis. It cannot establish a fixed lag or a solar cause for stronger storms. [Other influences](https://doi.org/10.1029/2025JE009520) remain possible.
- **Northern vortex** · `tools/hubble.py` averages eleven [Hubble F467M maps](https://doi.org/10.17909/99vs-b998) from 2018 to 2022 onto 0.5° cells. The maps show ΔI/F relative to the background. Percentages from [Wong et al.](https://doi.org/10.1016/j.icarus.2022.115123) describe the fitted contrast, which is a different quantity. Missing cells remain blank. The vortex was [undetected in September 2022](https://doi.org/10.1029/2026GL122748). The maps use planetographic latitude. The last tour stop shows the same maps in chronological order. Visits were unevenly spaced. The sequence gives each map equal time without interpolating between observations. A dashed line marks the equator. The four corners indicate where to look for the spot and do not measure its size. Hatching represents missing data. Credit for the adapted grids goes to NASA, ESA, STScI and M. H. Wong's team under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
- **ALMA** · `tools/alma.py` extracts 143 temperature estimates and their one-sigma intervals from figure 6 of [Carrión-González et al.](https://doi.org/10.1051/0004-6361/202557802). The observation dates to April 30, 2016. One retrieval fits a polynomial, the other estimates individual pressure levels. Both depend on the assumed CO profile. The cells cover 90° S to 53° N. The second method stops at 0.4 bar. The archive compares locally reconstructed columns with the Voyager profile. Free flight retains the default profile.

## 6. Below the clouds

Press `J` to explore the interior and choose one of six hypotheses under “Model”. Changing models preserves the selected depth. The sections illustrate possible compositions. Press `L` for a virtual light source. Colors, visibility and interior motion are illustrative.

| Model | Data and assumptions |
| --- | --- |
| N124 and N126 | [Militzer](https://doi.org/10.3847/1538-4357/adef48) and the [published profiles](https://doi.org/10.5281/zenodo.15848859) under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). `tools/interior.py` takes 4,097 layers per model, uses the equation-of-state density and compresses the values. The models differ in heat transport through superionic water. Zero temperatures in the core mean “unknown”. |
| N1 to N4 | [Morf and Helled](https://doi.org/10.1051/0004-6361/202556911), figures 4, 5 and A.3. N1 and N4 contain more water, N2 and N3 more rock. The program digitizes density and temperature curves. It uses N4 for obscured outer segments and N124 near the outer boundary. It approximates mass and hydrostatic pressure by integration over spherical shells. The resulting central pressures are about 1,298, 1,572, 901 and 959 GPa. |

Equivalent depth refers to the equatorial radius. The atmospheric profile joins the chosen interior model at 30 bar. The code blends the depth scales down to 500 km. Pressure and density depend on the chosen model. Temperature can jump at the join. Gravity follows approximately from enclosed mass and volume-equivalent radius. It vanishes at the center. `G` moves a camera. No working spacecraft travels through these depths.

**Diamonds?** [Frost et al.](https://doi.org/10.1038/s41550-023-02147-x) observed diamond formation in a hydrocarbon sample at about 19–27 GPa and above 2,500 K. The optional scene magnifies the crystals. Their number, size and motion are illustrative. Whether diamonds rain inside Neptune remains open.

## 7. Moons and rings

The tidal model approximates satellite motion with Keplerian ellipses from [JPL mean orbital elements](https://ssd.jpl.nasa.gov/sats/elem/). The code transforms the reference axes of the outer orbits. Initial phases come from different epochs. The displayed sky uses the dated positions described above. The flyby applies the calculated relative trajectory to Triton’s displayed position. For small moons even the [radii are estimates](https://arxiv.org/abs/2410.00108). Triton rotates synchronously and orbits retrograde. Its surface uses a downsampled [Voyager mosaic by NASA/JPL-Caltech/LPI, P. Schenk and USGS](https://astrogeology.usgs.gov/search/map/triton_voyager_2_global_color_mosaic_600m). The renderer fills gaps and generates the other moons' terrain.

The [Adams ring](https://pds-rings.seti.org/neptune/neptune_tables.html) lies about 62,933 km from the center. Its arcs move at [820.11178° per day](https://doi.org/10.1051/0004-6361/202141598) in the model. In the Webb image from July 12, 2022, [Sincérité](https://lte.observatoiredeparis.psl.eu/Discovery-of-a-new-arc-in-one-of-Neptune-s-rings) trails the Fraternité peak by 8 ± 1°. Absolute phase, widths, contrasts and the Égalité offset are schematic. Enhanced brightness makes the faint rings visible.

## 8. Camera, scale and sound

Press `G` to leave the calculated path for free flight. The flight pauses while you look around. Press `G` again to resume the path with the previous view and time.

Press `V` to compare sizes at the current viewpoint. The scale uses the diameter of a full disc or the distance to a pressure level, a moon or the ring plane. Neptune spans about 3.88 Earth diameters at the equator. [GeographicLib](https://geographiclib.sourceforge.io/html/js/) calculates the distance and direction on Earth from the map centre to each [Natural Earth](https://www.naturalearthdata.com/) vertex. The flat map preserves distances from its centre. Distances between other points can differ.

The cutaway and overlay share one length scale. When diving, the viewing ray intersects the nearest boundary of the selected model or the 1-bar surface. The simulation scales both semiaxes by the relative radius of each boundary. An intersection can occur before or beyond the ray's closest approach to the centre. This is a geometric distance in a model. The dense interior would be opaque.

Web Audio synthesises the sounds. Wind direction, speed and gusts affect the sound in the atmosphere. It falls silent when the camera drifts with the air. Sound cannot travel through a vacuum. Inside the planet, tones illustrate the model’s pressure and density.
