import en from './en.json' with {type:'json'};

// Keep original strings for lossless language changes in the research views.
const storeKey='nereis-language';
const names=['de','en'];
const initial=()=>{
  try{
    const param=new URL(location.href).searchParams.get('lang');
    if(names.includes(param))return param;
    if(names.includes(localStorage.getItem(storeKey)))return localStorage.getItem(storeKey);
  }catch{}
  return 'de';
};
let current=initial();
export const language=()=>current;
const dict=en;
const entries=new Map(Object.entries(dict).map(([de,eng])=>[de.normalize('NFC'),eng]));
const esc=s=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
const parts=[...entries.keys()].filter(k=>k.length>1).sort((a,b)=>b.length-a.length).map(esc);
const phrases=new RegExp('(?<![\\p{L}\\p{M}])(?:'+parts.join('|')+')(?![\\p{L}\\p{M}])','gu');
const months={'Jan.':'Jan','Feb.':'Feb','März':'Mar','Apr.':'Apr','Mai':'May','Juni':'Jun','Juli':'Jul','Aug.':'Aug','Sept.':'Sep','Sep.':'Sep','Okt.':'Oct','Nov.':'Nov','Dez.':'Dec'};
const numbers=s=>s.replace(/\b(?:\d{1,3}(?:\.\d{3})+(?:,\d+)?|\d+,\d+)(?!\d)/g,n=>n.replaceAll('.',',@').replace(/,(?!@)/g,'.').replaceAll(',@',','));
const plain=s=>numbers(s)
 .replace(/(°|m\/s) O\b/g,'$1 E')
 .replace(/\b(und|mit|bei)\b/g,k=>({und:'and',mit:'with',bei:'at'})[k]);
export function english(text){
  if(text==null)return '';
  const src=String(text);
  if(!src.trim()||/^https?:\/\//i.test(src)||/^\d\d:\d\d(?::\d\d)?$/.test(src))return src;
  let s=src.trim().replace(/\s+/g,' ').normalize('NFC');
  const wrap=out=>src.slice(0,src.length-src.trimStart().length)+out+src.slice(src.trimEnd().length);
  if(entries.has(s))return wrap(entries.get(s));
  if(!/\p{L}/u.test(s))return numbers(src);
  s=s.replace(/^(.+) im Freiflug besuchen$/,'Visit $1 in free flight')
    .replace(/(\d{1,2})\. (Jan\.|Feb\.|März|Apr\.|Mai|Juni|Juli|Aug\.|Sept?\.|Okt\.|Nov\.|Dez\.) (\d{4})/g,(_,d,m,y)=>d+' '+months[m]+' '+y)
    .replace(/(\d\d)\.(\d\d)\.(\d\d), (\d\d:\d\d)/g,'20$3-$2-$1 $4')
    .replace(/^(\d+) fehlt in der Wolkenreihe\./,'No cloud measurements for $1.')
    .replace(/^Neptun-Sonne-Versatz-/,'Neptune-Sun-lag-')
    .replace(/Ziehe (die Erde|Triton|den Umriss) über Neptun\./,'Drag $1 across Neptune.')
    .replace(/Der Fleck wandert mit (.+?) m\/s nach Westen\./,'The spot moves west at $1 m/s.')
    .replace(/^(\S+(?: N [15])?) besucht$/,'Visited $1');
  // Translate fixed fragments inside data-bearing strings. Format numbers only
  // outside dictionary entries, where they are still in the source locale.
  let start=0,out='';
  for(const z of s.matchAll(phrases)){
    out+=plain(s.slice(start,z.index))+entries.get(z[0]);start=z.index+z[0].length;
  }
  return wrap(out+plain(s.slice(start)));
}
export function localize(s){return current==='en'?english(s):String(s)}
export function chooseLanguage(next){
  if(!names.includes(next))return;
  current=next;
  try{localStorage.setItem(storeKey,current)}catch{}
}
export const langButton='<button class="lang-switch" data-language aria-label="Auf Englisch wechseln" title="English (Y)"><span>DE</span><i>/</i><span>EN</span></button>';


// Research views insert new elements as data changes. Translate only
// new or changed nodes. Keep originals per node so switching is lossless,
// including when two source labels share one English translation.
const raw=new WeakMap();
const readable=['aria-label','title','aria-valuetext','alt','placeholder'];
let observer;
function display(n,attr,force){
  const value=attr?n.getAttribute(attr):n.nodeValue;
  if(!value?.trim())return;
  const memo=raw.get(n);
  const old=memo?.[attr];
  if(value===old?.view&&!force)return;
  const source=value===old?.view?old.source:value;
  if(current==='de'&&value===source&&!old)return;
  const view=localize(source);
  if(view!==source||old){
    const row=memo||{};
    row[attr]={source,view};raw.set(n,row);
  }
  if(view!==value){if(attr)n.setAttribute(attr,view);else n.nodeValue=view}
}
function walk(n,force=false){
  if(n.nodeType===3){display(n,'',force);return}
  if(n.nodeType!==1||n.hasAttribute('data-native')||n.matches('svg.icon,i[data-icon],script,style'))return;
  if(n.hasAttribute('data-language')){
    n.setAttribute('aria-label',current==='de'?'Auf Englisch wechseln':'Switch to German');
    n.setAttribute('title',current==='de'?'English (Y)':'Deutsch (Y)');return;
  }
  for(const key of readable)if(n.hasAttribute(key))display(n,key,force);
  for(let child=n.firstChild;child;child=child.nextSibling)walk(child,force);
}
export function attachLanguages(root,onchange,cycleViewLanguage){
  const run=()=>{
    observer?.disconnect();
    document.documentElement.lang=current;
    document.title=localize('Neptun');
    const meta=document.querySelector('meta[name=description]');
    if(meta)display(meta,'content',true);
    walk(root,true);
    observer??=new MutationObserver(changes=>{
      for(const row of changes){
        // Native bilingual components have already selected the language.
        // Never translate their numeric values a second time on insertion.
        const target=row.target.nodeType===1?row.target:row.target.parentElement;
        if(target?.closest('[data-native]'))continue;
        if(row.type==='childList'){
          for(const n of row.addedNodes)if(n.isConnected)walk(n);
        }else if(row.type==='characterData')display(row.target,'',false);
        else if(!row.target.hasAttribute('data-language'))display(row.target,row.attributeName,false);
      }
    });
    observer.observe(root,{childList:true,subtree:true,characterData:current==='en',attributes:current==='en',attributeFilter:current==='en'?readable:undefined});
  };
  const set=next=>{
    if(next===current)return;
    chooseLanguage(next);run();onchange();
  };
  const toggle=()=>set(current==='de'?'en':'de');
  document.addEventListener('click',e=>{
    const button=e.target.closest('[data-language]');
    if(!button)return;
    e.preventDefault();e.stopPropagation();toggle();button.blur();
  },true);
  document.addEventListener('keydown',e=>{
    if(e.key.toLowerCase()==='y'&&!e.altKey&&!e.ctrlKey&&!e.metaKey&&!e.repeat&&!e.target.matches('input:not([type=range]),textarea')){
      e.preventDefault();e.stopPropagation();
      if(!cycleViewLanguage?.())toggle();
    }
  },true);
  addEventListener('storage',e=>{if(e.key===storeKey&&names.includes(e.newValue))set(e.newValue)});
  run();
}
