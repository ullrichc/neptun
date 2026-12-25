import {elements,altitude,maxStep,step} from './physics.js';

// Numerical check for the first unpowered approach above 600 km.
export function forecast(flight){
  const r=flight.r.clone(),v=flight.v.clone(),points=[r.clone()];
  const duration=Math.min(85000,elements(r,v).period*1.003);
  let t=0, low=altitude(r);
  while(t<duration&&r.length()<2e6 && altitude(r)>600){
    const limit=t+duration/340;
    while(t<limit&&altitude(r)>600){
      const dt=Math.min(maxStep(altitude(r)),limit-t);
      step(r,v,dt,null,220,flight.time+t,'storm',flight.tides);t+=dt;
      low=Math.min(low,altitude(r));
    }
    points.push(r.clone());
  }
  return {points,low};
}
