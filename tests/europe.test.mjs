import test from 'node:test';
import assert from 'node:assert/strict';
import {planeXY,references} from '../src/size.js';
import {SurfaceMap,drift} from '../src/geodesy.js';
import {R,POLAR,place,RAD} from '../src/physics.js';
import berlinBorder from '../assets/berlin.json' with {type:'json'};

test('Lokale Karte · WGS84-Maßstab für Stadt und Kontinent, Länge und Richtung erhalten',()=>{
  const center=references.berlin.center;
  const equator=planeXY(1,0,[0,0]);
  assert.ok(Math.abs(equator[0]-6378.137*Math.PI/180)<1.e-7);
  for(const [lon,lat] of [...berlinBorder.flat(),[-.11867,51.50194],[17,53],[51.41,11.8]]){
    const [x,y]=planeXY(lon,lat,center);
    const reverse=drift(lat,lon,center[1],center[0],6378.137,6356.752314245,false);
    assert.ok(Math.abs(Math.hypot(x,y)-reverse.dist)<1.e-7);
  }
  const [x,y]=planeXY(-.11867,51.50194,center);
  assert.ok(Math.hypot(x,y)>931&&Math.hypot(x,y)<937);
  assert.ok(x<0&&y<0);
});

const close=(a,b,d=1e-10)=>assert.ok(Math.abs(a-b)<d,`${a} ≠ ${b}`);
test('Blickpunkt und Abplattung bleiben am Äquator, an den Polen und bei schräger Sicht erhalten',()=>{
  for(const obs of [-90,-65,0,9.2,67,90]){
    const above=place(-82,obs,1600).normalize(),m=new SurfaceMap(above);
    close(m.axis,Math.hypot(Math.sin(obs*RAD),POLAR/R*Math.cos(obs*RAD)));
    for(const [x,y] of [[0,0],[.12,.09],[.65,-.48],[.999,0],[.72,-.93]]){
      const xy=m.bound(x,y);
      const {lat,lon}=m.unproject(xy),phi=lat*RAD;
      const centric=Math.atan2(POLAR*POLAR*Math.sin(phi),R*R*Math.cos(phi))/RAD;
      const p=place(lon-82,centric,29.7),hit=m.pin(p);
      const [u,v,z]=m.projector(xy)(0,0);
      close(hit[0],xy[0]);close(hit[1],xy[1]);
      close(u,xy[0]);close(v,xy[1]);assert.ok(z>0);
    }
  }
});
test('Direkte Geodäten auf Neptun und die Verdeckung am Rand stimmen mit Referenzwerten überein',()=>{
  const map=new SurfaceMap(place(0,0,22000).normalize());
  // Compared with the Python implementation of GeographicLib 2.1.
  for(const [lat,lon,x,y,X,Y,Z] of [
    [0,0,0,6378.137,0,.25452127060242,.96589223868675],
    [45,12,-1334,-2544,.10977706952759,.61175601538768,.7749730400344],
    [-74,5,442,384,.04347971909427,-.93904780282338,.29220551914747],
    [0,82,6340,0,.99323427356472,0,-.11612785116570]
  ]){
    const phi=lat*RAD,u=Math.atan2(POLAR*Math.sin(phi),R*Math.cos(phi));
    const anchor=[Math.sin(lon*RAD)*Math.cos(u),POLAR/R*Math.sin(u)];
    const p=map.projector(anchor)(x,y);
    close(p[0],X);close(p[1],Y);close(p[2],Z);
    if(p[2]>0){
      const end=map.unproject(p);
      const back=drift(lat,lon,end.lat,end.lon,R,POLAR,false);
      close(back.x,x,1e-6);close(back.y,y,1e-6);
    }
  }
  close(drift(0,0,0,180).dist,77135.38455242,1e-6);
});
