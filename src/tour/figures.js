import {SUN} from '../solar.js';
import {atmosphere} from '../physics.js';
import {number,word} from './labels.js';
import {AIR_LEVELS,RADIATION} from './flight.js';

const imageInfo={
  voyager:['firstPhoto','Voyager 2 · NASA/JPL · PIA02210'],
  layers:['shadows','Voyager 2 · NASA/JPL · PIA00058'],
  plumes:['plume','Voyager 2 · NASA/JPL · PIA14448'],
  magnetism:['aurora','NASA, ESA, CSA, STScI · Hammel, Melin, Fletcher, Milam']
};

function photograph(a,id,l){
  const [key,credit]=imageInfo[id],src=a.pictures[id];
  const photo=id==='plumes'
    ?`<svg role="img" aria-label="${l(key)}" viewBox="0 0 1884 932"><image href="${src}" width="932" height="1884" transform="translate(1884 0) rotate(90)"/></svg>`
    :id==='voyager'
    ?`<svg role="img" aria-label="${l(key)}" viewBox="238 249 505 505"><image href="${src}" width="1000" height="1000"/></svg>`
    :`<img src="${src}" alt="${l(key)}">`;
  return `<figure class="gt-photo ${id}"><div>${photo}</div><figcaption>${l(key)}<small>${credit}</small></figcaption></figure>`;
}
const disc=(a,key)=>`<svg viewBox="0 0 440 440" class="gt-disc" aria-hidden="true">
  <defs><clipPath id="gt-mask-${key}"><ellipse cx="220" cy="220" rx="211" ry="${key==='uranus'?210:207}"/></clipPath></defs>
  <g clip-path="url(#gt-mask-${key})"><image href="${a.pictures[key]}" x="-90" y="-24" width="620" height="488" transform="translate(220 220) scale(${key==='uranus'?1:1.034}) translate(-220 -220)"/></g>
</svg>`;
function twins(a,l,n){
  const body=(id,d,m)=>`<div><div style="width:${100*d/51118}%">${disc(a,id)}</div><b>${l(id)}</b><span>${n(d)} km</span><span>${n(m,2)}</span></div>`;
  return `<figure class="gt-twins">
    <figcaption>${l('secondary')} · ${l('model')}</figcaption>
    <div>${body('uranus',51118,14.54)}${body('neptune',49528,17.15)}</div>
    <small>${l('diameter')} · ${l('mass')}</small></figure>`;
}
function heat(l,n){
  const row=key=>`<div class="gt-heat-row"><b>${l(key)}</b><strong>${n(RADIATION[key],key==='uranus'?2:1)}×</strong>
    <div><i style="width:${100/RADIATION.neptune}%"></i><i style="width:${100*(RADIATION[key]-1)/RADIATION.neptune}%"></i></div></div>`;
  return `<figure class="gt-heat"><figcaption>${l('output')}</figcaption>
    ${row('neptune')}${row('uranus')}
    <div class="gt-key"><span>${l('sunInput')}</span><span>${l('internal')}</span></div></figure>`;
}
function solar(l){
  const observations=SUN.filter(y=>y.year<=2022);
  const x=y=>54+(y-1994)/28*510;
  function series(key,y0,col){
    const max=Math.max(...observations.map(o=>o[key]??0));
    const y=v=>y0-1.2*v;
    let dots='',line='',start=true;
    for(const obs of observations){
      const value=obs[key];
      if(value===null){start=true;continue}
      const u=x(obs.year),v=y(value/max*100);
      line+=(start?'M':'L')+u+','+v; start=false;
      dots+=`<circle cx="${u}" cy="${v}" r="3.9"><title>${obs.year} · ${Math.round(100*value/max)} %</title></circle>`;
    }
    const grid=[0,50,100].map(v=>`<path d="M54 ${y(v)}h510" stroke="#93bbde38"/><text x="43" y="${y(v)+6}" text-anchor="end">${v}</text>`).join('');
    return `${grid}<text x="54" text-anchor="start" y="${y0-142}" fill="${col}" font-weight="700">${l(key==='uv'?'uv':'brightness')}</text>
      <path d="${line}" stroke="${col}" stroke-width="2.2" fill="none"/><g fill="${col}">${dots}</g>`;
  }
  return `<figure class="gt-chart">
    <svg viewBox="0 0 612 422" role="img" aria-label="${l('solarCycle')}">
    ${[1994,2001,2008,2015,2022].map(j=>`<path d="M${x(j)} 51v322" stroke="#93bbde2a"/><text x="${x(j)}" y="407">${j}</text>`).join('')}
    ${series('uv',170,'#ffd18d')}${series('cloud',373,'#8de6ff')}</svg>
    <figcaption>${l('bright')}<small>${l('gap')}</small></figcaption></figure>`;
}
export function descentTable(lang){
  const l=k=>word(lang,k),n=(v,d)=>number(lang,v,d);
  const pressures=['17 '+l('above'),'12 '+l('above'),l('sea'),'40 '+l('ocean'),'90 '+l('ocean')];
  const rows=AIR_LEVELS.map((h,i)=>{
    const {T,p}=atmosphere(h);
    return `<tr data-air="${i}"><td>${h>0?'+':''}${n(h)} km</td><td>${n(T-273.15)} °C <small>${n(T)} K</small></td>
      <td>${n(p,[3,1,0,0,0][i])} bar</td><td>${pressures[i]}</td></tr>`;
  });
  const headers=['height','temperature','pressure','zero'].map(k=>
    `<th scope="col" aria-label="${l(k)}">${k==='temperature'?`<span>${l(k)}</span><abbr title="${l(k)}">°C · K</abbr>`:l(k)}</th>`
  );
  return `<div class="gt-table"><table><thead><tr>${headers.join('')}</tr></thead><tbody>${rows.join('')}</tbody></table></div>`;
}
function seasons(a,l){
  const labels=['spring','summer','autumn','winter'];
  // A circular schematic of the northern seasons, with the same axial
  // orientation at the four points. Season lengths are mean durations.
  return `<figure class="gt-seasons">
    <svg viewBox="0 -6 640 474" role="img" aria-label="${l('north')}">
      <defs><clipPath id="gt-mini"><circle r="35"/></clipPath><radialGradient id="gt-star"><stop stop-color="#fff"/><stop offset=".25" stop-color="#ffe2a5"/><stop offset=".3" stop-color="#ffd274" stop-opacity=".5"/><stop offset="1" stop-color="#ffaa4400"/></radialGradient></defs>
      <ellipse cx="320" cy="224" rx="204" ry="146" stroke="#abdbff88" stroke-dasharray="4 5" fill="none" stroke-width="2"/>
      <circle cx="320" cy="224" r="85" fill="url(#gt-star)"/>
      <text x="320" y="283">${l('sun')}</text>
      ${[[320,81,20],[116,224,299],[320,370,454],[524,224,299]].map(([x,y,ty],i)=>`
        <g transform="translate(${x} ${y})">
          <g transform="rotate(28)"><path d="M0 -60v120" stroke="#93deff" stroke-width="2" />
          <circle r="35" fill="#326b90"/><image href="${a.pictures.neptune}" x="-53" y="-42" width="106" height="84" clip-path="url(#gt-mini)"/></g>
          <path d="M0 -35a35 35 0 0 1 0 70Z" fill="#000920a6" transform="rotate(${[270,180,90,0][i]})"/>
        </g><text x="${x}" y="${ty}">${l(labels[i])}</text>`).join('')}
    </svg>
    <figcaption>${l('north')} · ${l('diagram')}</figcaption></figure>`;
}

function magnet(a,l){
  return `<figure class="gt-magnet">
    <svg viewBox="0 0 640 440" role="img" aria-label="${l('magnetic')}">
      <defs><clipPath id="gt-globe"><ellipse rx="125" ry="123"/></clipPath></defs>
      <g transform="translate(292 224)">
        <image href="${a.pictures.neptune}" x="-188" y="-148" width="376" height="296" clip-path="url(#gt-globe)"/>
        <path d="M0 -196V190" stroke="#001934" stroke-width="5"/>
        <path d="M0 -196V190" stroke="#edf9ff" stroke-width="2" stroke-dasharray="6 4"/>
        <g transform="translate(38 42) rotate(47)">
          ${[66,104,144].map(x=>[1,-1].map(sign=>`<path d="M0 -46 C${sign*x} -225 ${sign*x} 225 0 46" fill="none" stroke="#7eeed78a" stroke-width="1.5"/>`).join('')).join('')}
          <path d="M0 -282V205" stroke="#132637" stroke-width="6"/><path d="M0 -282V205" stroke="#76ffe9" stroke-width="2.5"/>
          <circle r="5.5" fill="#76ffe9"/>
        </g>
        <path d="M0 -140 A105 105 0 0 1 77 -107" stroke="#ffc46d" stroke-width="3" fill="none"/>
        <text x="54" y="-149" fill="#ffda91">47°</text>
      </g>
    </svg>
    <figcaption class="gt-key"><span>${l('spin')}</span><span>${l('magnetic')}</span></figcaption>
  </figure>`;
}
function capture(l){
  return `<figure class="gt-capture"><svg viewBox="0 0 660 430" role="img" aria-label="${l('capture')}">
    <defs>
      <radialGradient id="gt-np" cx=".28" cy=".2" r=".74"><stop stop-color="#e7faff"/><stop offset=".68" stop-color="#76b7d4"/><stop offset="1" stop-color="#183254"/></radialGradient>
      <marker id="gt-out" markerWidth="8" markerHeight="8" refX="6" refY="3" orient="auto"><path d="M0 0L6 3L0 6Z" fill="#ffd38d"/></marker>
    </defs>
    <g fill="none" stroke-width="2">
      <ellipse cx="92" cy="170" rx="39" ry="25" stroke="#bed2ea" stroke-dasharray="5 6" transform="rotate(-35 92 170)"/>
      <path d="M110 135Q193 96 298 143" stroke="#bce9ff" stroke-dasharray="6 6"/>
      <path d="M300 142Q420 170 606 45" stroke="#ffd38d" marker-end="url(#gt-out)"/>
      <ellipse cx="405" cy="248" rx="192" ry="92" transform="rotate(24 405 248)" stroke="#97e4ff" />
    </g>
    <circle cx="61" cy="193" r="13" fill="#c6eaff"/><circle cx="123" cy="147" r="9" fill="#ffd38d"/>
    <circle cx="265" cy="186" r="43" fill="url(#gt-np)"/><circle cx="557" cy="345" r="13" fill="#c6eaff"/>
    <circle cx="479" cy="117" r="9" fill="#ffd38d"/>
    <text x="120" y="109" fill="#ffda9a">${l('companion')}</text><text x="70" y="235">${l('triton')}</text>
    <text x="284" y="261">${l('neptune')}</text><text x="482" y="67" fill="#ffda9a">${l('escape')}</text>
    <text x="441" y="403" fill="#9adfff">${l('capture')}</text>
    </svg><figcaption>${l('hypothesis')} · ${l('diagram')}</figcaption></figure>`;
}

export function illustration(a,id){
  const l=k=>word(a.tourLang,k),n=(v,d)=>number(a.tourLang,v,d);
  if((a.extra?a.extraPhoto:a.trail.photo)&&Object.hasOwn(imageInfo,id))return photograph(a,id,l);
  switch(id){
    case 'twins':return twins(a,l,n);
    case 'heat':return heat(l,n);
    case 'solar':return solar(l);
    case 'seasons':return seasons(a,l);
    case 'descent':return a.fold?'':descentTable(a.tourLang);
    case 'magnetism':return magnet(a,l);
    case 'capture':return capture(l);
    default:return '';
  }
}
