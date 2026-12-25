// Neptunzentriertes Inertialsystem. Längen in km, Zeit in s, +Y ist Norden.
// Die Aerodynamik rechnet lokal in SI. Quellen und Herleitung siehe PHYSIK.md.
import { Vector3 as V } from 'three';
export const R = 24764, POLAR = 24341, GM = 6835099.97;
export const J2 = .00340843, J4 = -.00003340, RREF = 25225;
export const OMEGA = 2*Math.PI/(16.11*3600);
export const HOME = R+14500;
export const RAD = Math.PI/180, DEG=1/RAD;
export const NORTH = new V(0,1,0);
export const SUN = new V(.725,.45,.52).normalize();
export const clamp=(v,lo,hi)=>Math.max(lo,Math.min(v,hi));
export const mix=(a,b,t)=>a+(b-a)*t;
export const modulo=(x,period)=>((x%period)+period)%period;
