// Recompute the figures for the camera flights. Distances in kilometres,
// velocities in km/s, times in seconds. Use the same sunlight as the atlas.
import {readFile} from 'node:fs/promises';
import {Sky} from '../src/ephemeris.js';
import * as system from '../src/moons.js';
import {SUN} from '../src/constants.js';
import {Journey,flybyMoon} from '../src/journey.js';
import {driftAlongWind} from '../src/wind-drift.js';
const sky=new Sky(await readFile(new URL('../assets/horizons.bin',import.meta.url)));
system.installMoonTracks?.(sky.rows);
SUN.copy(sky.planets[0]).normalize();
const round=n=>+n.toFixed(5);
const routes={};
for(const id of ['orbit','pass',flybyMoon.name.toLowerCase()]){
  const j=new Journey(id);
  const event=t=>{
    sky.set(t);j.seek(t);
    return {elapsed:round(t-j.start),h:round(j.alt),speed:round(j.speed),
      sun_deg:round(Math.asin(j.relative.clone().normalize().dot(sky.planets[0].clone().normalize()))*180/Math.PI)};
  };
  routes[id]={epoch:j.epoch,start:event(j.start),closest:event(j.turn),end:event(j.end)};
}
const point={lon:-80.2,lat:12.2,h:42.7};
const drift=[1,60,120].map(t=>({elapsed:t,km:round(driftAlongWind(point,0,t).km)}));
console.log(JSON.stringify({routes,point,drift},null,2));
