// The reader is a self-contained HTML file. tools/reader.mjs appends this
// module to the reader script so it can use the catalogue's own records,
// filters and navigation. Only small identifiers go into a note.
/* global READER_WORLD, state, lang, t, meta, params, items, matches, detail,
   recordIndex, stack, pane, limit, ready, pending, rev, includeExtras,
   reset, display, renderRows, showRecord, openIndex, problem, size */
import {attachJournal,entryDestination,journalButton} from './journal.js';

const world=READER_WORLD;
const $=q=>document.querySelector(q);
const tabs={catalog:['Katalog','Catalog'],research:['Forschungsstand','Research review'],method:['Suchmethode','Search method']};
const groups=()=>meta.groups.map(name=>[name,meta.english[name]??name]).concat([['Alle Einträge','All records']]);
const safeScroll=n=>Number.isFinite(n)?Math.min(1e7,Math.max(0,n)):0;
function headings(){
  const parent=state.tab==='method'?'#method':state.tab==='research'?'#'+lang:'';
  return parent?[...document.querySelectorAll(parent+' section h2')]:[];
}
function anchor(){
  const heads=headings();
  const top=heads.filter(h=>h.getBoundingClientRect().top<=145).at(-1);
  return top?{index:heads.indexOf(top),offset:top.getBoundingClientRect().top,text:top.textContent}:null;
}
function record(){
  const r=detail.open?items[recordIndex]:null;
  const section=anchor();
  const view={...state,term:state.term.slice(0,49000),lang,scroll:window.scrollY,section,filtersOpen:$('#filters').classList.contains('open')};
  const facts=[];
  const add=(de,en,value)=>{if(value!=null&&value!=='')facts.push([[de,en],value])};
  let title=tabs[state.tab],subtitle=section?.text||'';
  if(r){
    view.work={id:r.id,index:r.i,doi:r.doi||'',title:r.title,year:r.y,pane,limit,scroll:detail.scrollTop};
    title=['Publikation','Publication'];
    subtitle=r.title;
    add('Jahr','Year',r.y?String(r.y):'');
    add('Verfasst von','Authors',r.authors.slice(0,4).join(', ')+(r.authors.length>4?' …':''));
    add('Erschienen in','Published in',r.venue);
    add('DOI','DOI',r.doi);
    add('Katalognummer','Record ID',String(r.id));
  }
  if(state.tab==='catalog'){
    if(!r)subtitle=state.term?'„'+view.term+'“':groups()[state.group];
    if(r&&state.term)add('Suche','Query',view.term);
    if(r||state.term)add('Auswahl','Collection',groups()[state.group]);
    const translate=k=>k?[k,meta.english[k]??k]:'';
    add('Thema','Topic',translate(state.topic));
    add('Publikationsform','Record type',translate(state.form));
    add('Quelle','Index',state.source);
    add('Sprache','Language',state.lg);
    if(state.lo||state.hi)add('Zeitraum','Years',(state.lo||'…')+' – '+(state.hi||'…'));
    if(state.doi)add('DOI','DOI',['nur mit DOI','required']);
    if(state.merge)add('Ähnliche Titel','Similar titles',['gebündelt','grouped']);
    if(ready&&pending==null)add('Treffer','Matches',String(matches.length));
    add('Seite','Page',String(state.page+1));
  }
  add('Stand der Bibliothek','Catalog date',meta.date);
  return {world,area:'library',title,subtitle,facts,state:view};
}
function target(c){
  if(c.area==='pair'&&world==='uranus')return t('Vergleich öffnen','Open comparison');
  if(c.world!==world)return '';
  if(c.area==='atlas')return t('Zur Ansicht','Reopen view');
  if(c.area==='library'&&Object.hasOwn(tabs,c.state?.tab))
    return c.state.work?t('Publikation öffnen','Open publication'):t('Ansicht wieder öffnen','Reopen view');
  return '';
}
async function replay(s){
  if(!Object.hasOwn(tabs,s?.tab))return;
  clearTimeout(pending);pending=null;rev++;
  if(detail.open)detail.close();
  if(s.group>=3||s.work)await includeExtras();
  reset();
  state.tab=s.tab;
  if(['relevance','date','early','title','cited'].includes(s.sort))state.sort=s.sort;
  if(Number.isInteger(s.group)&&s.group>=0&&s.group<=4)state.group=s.group;
  for(const key of ['term','source','topic','form','lg','lo','hi']){
    if(typeof s[key]==='string')state[key]=s[key];
  }
  for(const key of ['merge','doi','journal'])state[key]=s[key]===true;
  $('#filters').classList.toggle('open',s.filtersOpen===true);
  display();
  if(s.tab==='catalog'&&Number.isInteger(s.page)&&s.page>=0&&s.page*size<matches.length){
    state.page=s.page;renderRows();
  }
  const section=s.section;
  const node=Number.isInteger(section?.index)?headings()[section.index]:null;
  const scroll=node&&Number.isFinite(section.offset)?window.scrollY+node.getBoundingClientRect().top-section.offset:s.scroll;
  window.scrollTo(0,safeScroll(scroll));
  const w=s.work;
  if(s.tab==='catalog'&&w){
    const same=r=>r.id===w.id&&(w.doi?r.doi===w.doi:r.title===w.title);
    const r=items.find(same)||items.find(v=>w.doi?v.doi===w.doi:v.title===w.title&&v.y===w.year);
    if(r){
      stack=[];
      pane=['refs','cites','similar'].includes(w.pane)?w.pane:'';
      limit=Number.isInteger(w.limit)?Math.max(25,Math.min(w.limit,items.length)):25;
      showRecord(r.i,'stay');
      detail.scrollTop=safeScroll(w.scroll);
    }else{
      $('#status').hidden=false;
      $('#status').textContent=t('Der Katalog enthält diese Publikation nicht mehr. Die Notiz bleibt erhalten.','This record is no longer in the catalog. Your note is still available.');
    }
  }
  try{
    const url=new URL(location.href);url.searchParams.delete('entry');url.searchParams.delete('q');
    url.hash=s.tab;history.replaceState(null,'',url);
  }catch{}
}
function restore(c,id){
  if(c.area==='library'){replay(c.state).catch(problem);return}
  const link=c.area==='pair'?(location.protocol==='file:'?document.documentElement.dataset.giants:'../eisriesen.html'):$('#home').href;
  const url=new URL(link,location.href);
  url.searchParams.set('lang',lang);
  location.assign(entryDestination(url,c,id));
}
function addButton(container,before){
  const button=container.querySelector('[data-journal]');
  if(button?.dataset.lang===lang)return;
  button?.remove();
  container.querySelector(before).insertAdjacentHTML('beforebegin',journalButton(lang));
  container.querySelector('[data-journal]').dataset.lang=lang;
}
const mainButton=()=>addButton($('.top .actions'),'#language');
new MutationObserver(mainButton).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
new MutationObserver(()=>{
  const head=detail.querySelector('.dialog-header');
  if(head)addButton(head,'[data-close]');
}).observe(detail,{childList:true});
mainButton();
const book=attachJournal({world,lang:()=>lang,snapshot:record,canRestore:target,restore});
openIndex().then(async()=>{
  const id=params.get('entry');
  if(!id)return;
  const c=book.load(id,'library');
  if(c?.area==='library'){
    await document.fonts?.ready;
    await replay(c.state);
  }
}).catch(problem);
