// One key per record. Writing a note from a second tab cannot overwrite the
// first tab's whole log. An edit keeps its original until it has been saved.
const prefix='ice-journal:1:';
const edition='ice-giants-logbook/1';
const worlds=['uranus','neptune','pair'];
export const planetTitle={uranus:'Uranus',neptune:['Neptun','Neptune'],pair:['Uranus und Neptun','Uranus and Neptune']};
export const localText=(v,lang)=>Array.isArray(v)?v[lang==='en'?1:0]:v;
export const freshID=()=>globalThis.crypto?.randomUUID?.()||Date.now().toString(36)+'-'+Math.random().toString(36).slice(2);
export const noteLimit=50000;
const string=x=>typeof x==='string'&&x.length<=noteLimit;
const pair=x=>string(x)||(Array.isArray(x)&&x.length===2&&x.every(string));
const date=x=>string(x)&&x.length<50&&Number.isFinite(Date.parse(x));
const id=x=>typeof x==='string'&&/^[a-zA-Z0-9_-]{1,120}$/.test(x);
function simple(x,depth=0){
  if(depth>9)return false;
  if(x==null||Number.isFinite(x)||string(x)||typeof x==='boolean')return true;
  if(typeof x!=='object'||Object.keys(x).length>300)return false;
  return Object.entries(x).every(([k,v])=>!['__proto__','constructor','prototype'].includes(k)&&simple(v,depth+1));
}
function valid(entry){
  const c=entry?.context;
  return id(entry?.id)&&date(entry.created)&&date(entry.updated)&&string(entry.text)&&
    ['draft','note','legacy'].includes(entry.status)&&(!entry.parent||id(entry.parent))&&
    worlds.includes(c?.world)&&['atlas','library','pair','legacy'].includes(c.area)&&pair(c.title)&&
    (c.subtitle==null||pair(c.subtitle))&&Array.isArray(c.facts)&&c.facts.length<=100&&
    c.facts.every(row=>Array.isArray(row)&&row.length===2&&row.every(pair))&&simple(c.state)&&
    (entry.changes===undefined||date(entry.changes))&&(!entry.originalID||id(entry.originalID));
}
// File URLs may have one storage area per HTML file. Carry only the view in
// a local fragment. The note, its creation time and the rest of the journal
// stay in the originating file. Web pages on the same origin only need an ID.
const fragment='#ice-view=';
export function entryDestination(path,context,key,from=location.href){
  const url=new URL(path,from);
  url.searchParams.set('entry',key);
  if(url.protocol==='file:'&&new URL(from).protocol==='file:'){
    const {area,world,state}=context;
    url.hash=fragment+encodeURIComponent(JSON.stringify({area,world,state}));
  }
  return url;
}
export function localView(url,area,world){
  if(url.protocol!=='file:'||!url.hash.startsWith(fragment)||url.hash.length>1000000)return null;
  try{
    const c=JSON.parse(decodeURIComponent(url.hash.slice(fragment.length)));
    if(c?.area===area&&c.world===world&&c.state&&typeof c.state==='object'&&simple(c.state))return c;
  }catch{}
  return null;
}
const encode=entry=>JSON.stringify(entry);
export function createDraft(context,created=new Date().toISOString()){
  return {id:freshID(),created,updated:created,text:'',status:'draft',context:structuredClone(context)};
}
export function editDraft(entry){
  if(entry.status==='draft')return {...entry};
  return {...entry,id:freshID(),parent:entry.id,changes:entry.updated,status:'draft'};
}
export function searchNotes(entries,term,translatedTitle=null){
  const fold=s=>s.normalize('NFKD').replace(/\p{M}/gu,'').toLowerCase();
  const parts=fold(term).trim().split(/\s+/);
  return entries.filter(({text,context:c,created})=>{
    const words=fold([planetTitle[c.world],c.title,c.subtitle,c.facts,translatedTitle?.(c),created,text].flat(4).join(' '));
    return parts.every(w=>words.includes(w));
  });
}
function oldEntries(storage,world){
  if(world==='pair')return [];
  // Older saves stay untouched. Read only their original generated events.
  let list;
  const key=world==='uranus'?'caelus-log-v1':'nereis-log-v1';
  const previousName=new RegExp('\\b'+key.split('-')[0]+'\\b','gi');
  try{list=JSON.parse(storage.getItem(key))}catch{return []}
  if(!Array.isArray(list))return [];
  return list.flatMap((e,i)=>{
    if(!date(e?.when)||!string(e.description)||!string(e.title))return [];
    const clean=t=>t.replace(/^Start an der (?:Raum)?[Ss]tation(?: [^.]+)?\.\s*/,'').replace(previousName,'').trim();
    const context={world,area:'legacy',title:clean(e.title),subtitle:['Früheres Flugprotokoll','Earlier flight log'],facts:[]};
    if(Number.isFinite(e.time))context.facts.push([['Flugzeit','Flight time'],Math.round(e.time)+' s']);
    // Preserve the original measurements for the backup, including long series.
    return [{id:'old-'+world+'-'+Date.parse(e.when)+'-'+i,created:e.when,updated:e.when,
      status:'legacy',text:clean(e.description),context,readings:e.data??null}];
  });
}
export function backup(entries){
  return JSON.stringify({format:edition,entries},null,2);
}
export function parseBackup(raw){
  const data=JSON.parse(raw);
  if(data?.format!==edition||!Array.isArray(data.entries)||!data.entries.every(valid))throw Error('Invalid logbook');
  return data.entries;
}
export class JournalStore{
  constructor(world,storage){
    this.world=world;this.memory=new Map();this.blocked=false;
    try{
      this.storage=storage??window.localStorage;
      this.older=oldEntries(this.storage,world);
      void this.storage.length;
    }catch{this.blocked=true;this.older=[]}
  }
  all(){
    const items=new Map(this.older.map(e=>[e.id,e]));
    try{
      for(let i=0;i<this.storage.length;i++){
        const key=this.storage.key(i);
        if(!key?.startsWith(prefix))continue;
        try{
          const entry=JSON.parse(this.storage.getItem(key));
          if(valid(entry)&&key===prefix+entry.id)items.set(entry.id,entry);
        }catch{/* An unreadable record must not hide other entries. */}
      }
    }catch{this.blocked=true}
    for(const [k,v] of this.memory)items.set(k,v);
    return [...items.values()].sort((a,b)=>Date.parse(b.created)-Date.parse(a.created));
  }
  get(key){
    if(!id(key))return;
    if(this.memory.has(key))return this.memory.get(key);
    try{
      const data=this.storage.getItem(prefix+key);
      if(data){
        const e=JSON.parse(data);
        if(e.id===key&&valid(e))return e;
      }
    }catch{}
    return this.older.find(e=>e.id===key);
  }
  put(entry){
    if(!valid(entry))throw Error('Invalid note');
    const copy=structuredClone(entry);
    try{
      this.storage.setItem(prefix+copy.id,encode(copy));
      this.memory.delete(copy.id);this.blocked=false;
      return true;
    }catch{this.memory.set(copy.id,copy);this.blocked=true;return false}
  }
  remove(id){
    if(this.older.some(e=>e.id===id))return false;
    try{this.storage.removeItem(prefix+id)}catch{if(!this.memory.has(id))return false}
    this.memory.delete(id);return true;
  }
  save(draft){
    if(!draft.text.trim())return false;
    const {parent,changes,...note}=draft;
    const previous=parent&&this.get(parent);
    if(previous&&previous.updated===changes&&previous.status==='note')note.id=parent;
    note.updated=new Date().toISOString();note.status='note';
    // Unavailable storage leaves a recoverable draft, never a false success.
    if(!this.put(note)){
      this.memory.delete(note.id);
      this.memory.set(draft.id,structuredClone(draft));
      return false;
    }
    if(note.id!==draft.id)this.remove(draft.id);
    return true;
  }
  merge(raw){
    const imported=parseBackup(raw),present=this.all(),ids=new Set(present.map(x=>x.id));
    const signature=x=>JSON.stringify([x.originalID||x.id,x.created,x.status,x.text,x.context,x.readings]);
    const known=new Set(present.map(signature));
    let added=0,temporary=0;
    for(const entry of imported){
      const fingerprint=signature(entry);
      if(known.has(fingerprint))continue;
      if(ids.has(entry.id)){
        entry.originalID=entry.originalID||entry.id;
        entry.id=freshID();
      }
      // An imported draft must never overwrite a local note when completed.
      delete entry.parent;delete entry.changes;
      if(this.put(entry))added++;else temporary++;
      ids.add(entry.id);known.add(fingerprint);
    }
    return {added,temporary};
  }
}
