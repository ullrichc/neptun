import {ALMA,baseline,makeColumn} from './thermal.js';
import {altAtPressure} from './physics.js';
import {clamp} from './constants.js';
import {num} from './format.js';
import {icon} from './icons.js';
const {lat,p,levels}=ALMA;
const angle=x=>num(Math.abs(x))+'°'+(x<0?' S':x>0?' N':'');
const pressure=x=>num(x,x<.01?3:x<.1?2:x<1?1:0)+' bar';
const methods=['Polynom','Einzelpunkte'];
const t=v=>num(v,1)+' K';
export const thermalGuide=`
  <h3>Wo ist die Atmosphäre besonders kalt?</h3>
  <p>ALMA beobachtete Neptun am 30. April 2016 bei einer Frequenz von rund 345,8 GHz. Die Spektrallinie von Kohlenmonoxid verrät, wie sich die Temperatur mit der Höhe ändert. Das Teleskop hat die Temperaturen indirekt erfasst.</p>
  <p>Carrión-González und Kollegen bestimmten die Temperatur auf zwei Wegen. Sie passten ein Polynom achten Grades an die Spektren an. Daneben bestimmten sie die Temperatur an einzelnen Druckpunkten. Beide Verfahren setzen für alle Breiten dasselbe CO-Profil voraus.</p>
  <p>Die Grafik zeigt die Mediane und die Unsicherheiten von einer Standardabweichung aus Abbildung 6. Wir haben die Diagrammkoordinaten ausgelesen und auf 0,1 K gerundet. Bei 1 bar fehlt die zweite Reihe. Nördlich von 53° N fehlen beide Reihen. Die Farbfelder stehen für Messpunkte. Ihre Abstände entsprechen keinen Entfernungen.</p>
  <h3>Was ändert die Temperatur?</h3>
  <p>A zeigt das Standardprofil nach Voyager 2, B das ausgewählte ALMA-Profil. Wir interpolieren zwischen den Medianen in der Breite und im Logarithmus des Drucks. Die 1-bar-Fläche bleibt auf Höhe null. Wärmere Schichten dehnen sich aus. So verschiebt sich die Höhe, auf der ein bestimmter Druck herrscht.</p>
  <p><a target="_blank" rel="noopener" href="https://doi.org/10.1051/0004-6361/202557802">Carrión-González et al. (2026) · A&amp;A</a> · <a target="_blank" rel="noopener" href="https://arxiv.org/abs/2605.19875">arXiv</a> · <a target="_blank" rel="noopener" href="https://atmos.nmsu.edu/planetary_datasets/neptunetempprestable.txt">Voyager 2</a></p>`;
function color(k){
  if(k==null)return '';
  const c=[[42,51,71,158],[49,47,122,211],[54,40,179,207],[62,102,212,190],[73,231,211,123],[90,246,132,88],[115,164,50,91]];
  let i=1;while(i<c.length-1&&c[i][0]<k)i++;
  const a=c[i-1],b=c[i],u=clamp((k-a[0])/(b[0]-a[0]),0,1);
  return 'rgb('+[1,2,3].map(j=>Math.round(a[j]*(1-u)+b[j]*u)).join(',')+')';
}
export class ThermalPanel{
  constructor(el,save,signal){
    this.el=el;
    this.x=1;this.y=4;this.method=0;
    const find=this.$=s=>el.querySelector(s);
    el.innerHTML=`<div class="th-box">
      <div class="th-head"><div><div class="eyebrow">ALMA · 30. April 2016</div><h2>Temperatur nach Breite und Druck</h2></div>
        <div class="choice">${methods.map((s,i)=>`<button data-method="${i}">${s}</button>`).join('')}</div>
      </div>
      <p class="th-intro">Wähle ein Farbfeld. Vergleiche die Temperaturen aus den ALMA-Daten mit den Werten von Voyager 2.</p>
      <div class="th-field" role="group" aria-label="Temperatur in Kelvin"></div>
      <div class="th-scale"><span>42 K</span><em></em><span>115 K</span></div>
      <div class="th-tool"><span>13 Breiten · 6 Druckstufen</span>
        <button data-arch="explain">${icon('info',17)}Daten und Quellen</button>
        <button data-thermal="csv">${icon('file',16)}CSV</button>
      </div>
    </div>
    <aside class="th-side">
      <div class="eyebrow">Profil am Messpunkt</div><h2></h2>
      <div class="th-estimates"></div>
      <p class="th-study">Das CO-Profil bleibt über alle Breiten gleich. Die Intervalle zeigen die Unsicherheit der Auswertung.</p>
      <p class="th-altitudes"></p>
      <small>A · Voyager 2 &nbsp; B · ALMA</small>
    </aside>`;
    find('.th-scale em').style.background='linear-gradient(to right,'+Array.from({length:74},(_,i)=>color(42+i)).join(',')+')';
    el.addEventListener('click',e=>{
      const a=e.target.closest('button');
      if(!a)return;
      if(a.dataset.method!=null)this.method=+a.dataset.method;
      else if(a.dataset.xy)[this.x,this.y]=a.dataset.xy.split(',').map(Number);
      else if(a.dataset.thermal==='csv'){save(...this.csv());return}
      else return;
      this.update();
    },{signal});
  }
  key(e){
    if(!e.code.startsWith('Arrow'))return;
    e.preventDefault();
    this.x=clamp(this.x+(e.code==='ArrowRight')-(e.code==='ArrowLeft'),0,lat.length-1);
    this.y=clamp(this.y+(e.code==='ArrowDown')-(e.code==='ArrowUp'),0,p.length-1);
    this.update();
  }
  update(){
    for(const i of [0,1])this.$('[data-method="'+i+'"]').setAttribute('aria-pressed',String(i===this.method));
    const {x,y,method}=this;
    const top=`<div class="th-row th-axis"><span>bar</span>${lat.map((a,i)=>`<span class="${i===x?'active':''}">${angle(a)}</span>`).join('')}</div>`;
    this.$('.th-field').innerHTML=top+p.map((pressureValue,j)=>`<div class="th-row">
      <span class="${j===y?'active':''}">${pressure(pressureValue).split(' ')[0]}</span>
      ${lat.map((a,i)=>{
        const value=levels[j][method]?.[i]?.[0];
        const selected=x===i&&y===j;
        const label=angle(a)+' · '+pressure(pressureValue)+' · '+(value!=null?t(value):'Keine Daten');
        return `<button data-xy="${i},${j}" aria-label="${label}" title="${label}" tabindex="${selected?0:-1}" aria-pressed="${selected}" style="background-color:${color(value)};color:${value>51&&value<85?'#06223a':'#fff'}" class="${value==null?'blank':''}"><span>${value==null?'–':num(value)}</span></button>`;
      }).join('')}
    </div>`).join('');
    this.$('.th-side h2').textContent=angle(lat[x])+' · '+pressure(p[y]);
    const base=baseline(p[y]);
    this.$('.th-estimates').innerHTML=[...methods,'Standardprofil'].map((m,i)=>{
      const q=i===2?[base]:levels[y][i]?.[x];
      return `<div class="${i===method?'th-active':''}"><span>${m}</span><b>${q?t(q[0]):'–'}</b><small>${i===2?'Voyager 2':q?num(q[1],1)+'–'+t(q[2])+' · 1σ':'Keine Daten'}</small></div>`;
    }).join('');
    const z=altAtPressure(p[y]),column=makeColumn(lat[x],method);
    const mid=altAtPressure(p[y],column);
    this.$('.th-altitudes').innerHTML=`<span>${method===1&&y===5?'Bei 1 bar gilt für B das Standardprofil.':'Höhe der Druckfläche'}</span><b>A · ${num(z,1)} km &nbsp; B · ${num(mid,1)} km</b>`;
  }
  csv(){
    const rows=[];
    for(const [j,l] of levels.entries())for(const [m,c] of l.entries())for(const [i,row] of c.entries()){
      const z=altAtPressure(p[j],makeColumn(lat[i],m));
      rows.push([lat[i],p[j],methods[m],...row,baseline(p[j]),z,altAtPressure(p[j]),'https://doi.org/'+ALMA.doi]);
    }
    return ['ALMA-2016.csv',['Breite °','Druck bar','Verfahren','Median K','1σ min K','1σ max K','Standardprofil K','Höhe B km','Höhe A km','Quelle'],rows];
  }
}
