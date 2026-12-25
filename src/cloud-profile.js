import {R,POLAR} from './constants.js';
import {VISIBLE} from './sky-observations.js';

// One [left, top, width, height] per pattern from tools/weather.mjs.
// The cloud shaders also work with an empty list.
export const STORM_RECTS=Object.freeze([[0,0,1600,686],[0,700,730,404],[744,700,1104,1104]]);

// Physical km relative to the 1-bar ellipsoid and pressures in bar.
// The optical coefficients and the texture origin are illustrative.
export const CLOUDS=Object.freeze({
  // Three illustrative controls per storm. Strength of the deep spot,
  // strength of its bright companion and the companion's latitude sign.
  visible:VISIBLE,exposure:1.24,
  bandContrast:1.,tracerGain:1.,
  // Chavez et al. (2023), an illustrative continuation of the 2019–2021 rate.
  waveRate:4.866,
  companions:[[1.,1.,-1],[.48,.24,1],[0.,.55,0.]],
  radius:R,polar:POLAR,stormCount:STORM_RECTS.length,flightHeight:42.7,
  iceHeight:29.7,icePressure:.2,corePressure:10,
  jetScale:1,jetLoss:200*(1-.2),textureOffset:[.639,.287,.845],polarTone:.52,
  deckHeight:-10.5,deckPressure:1,
  night:[.022,.056,.132],nightScatter:[.27,.44,.74],twilight:[.00,.072,.237],
  litRim:[.022,.069,.17],haze:[.79,.947,1.],windFloor:-128.9,flightLatitude:12.2,
  skyHorizon:[.083,.34,.621],skyTop:[.009,.042,.113],
  darkRim:[.082,.18,.27],solarRim:[.51,.43,.341],
  sunTint:[.971,.995,1.035],sunDisc:[.000134,.000155],
  scatter:[.097,.284,.561],scatterSun:[.161,.191,.187],scatterGlow:[.277,.208,.169],
  ambientDark:[.021,.097,.192],ambientBright:[.284,.462,.719],
  skyFill:[.135,.153,.177],lamp:[.39,.63,.94]
});
