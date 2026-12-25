import test from 'node:test';
import assert from 'node:assert/strict';
import {JournalStore,createDraft,editDraft,searchNotes,backup,parseBackup,localText,noteLimit} from '../src/journal-store.js';

class Memory{
  items=new Map();
  get length(){return this.items.size}
  key(i){return [...this.items.keys()][i]}
  getItem(key){return this.items.get(key)??null}
  setItem(key,v){if(this.full)throw Error('Storage limit');this.items.set(key,v)}
  removeItem(key){this.items.delete(key)}
}
const stamp='2026-12-19T13:42:00.415Z';
function record(text='Polare Wolken',n=1){
  const scene={world:'uranus',area:'atlas',title:['Monde','Moons'],subtitle:'Titania',
    facts:[[['Flugzeit','Flight time'],'00:01:14']],state:{time:20+n,page:'moons',look:[.3,-.4,.8],moon:17}};
  return {...createDraft(scene,stamp),text};
}

test('Eine neue Ansicht schreibt nichts. Der Entwurf behält den Moment des Öffnens.',()=>{
  const storage=new Memory(),store=new JournalStore('uranus',storage);
  const c=record().context,entry=createDraft(c,stamp);
  c.state.time=224;c.state.look[0]=44;c.facts[0][1]='00:09:17';
  assert.equal(entry.context.state.time,21);assert.equal(entry.context.state.look[0],.3);
  assert.equal(entry.context.facts[0][1],'00:01:14');
  assert.equal(store.save(entry),false);assert.equal(storage.length,0);
  entry.text='Erste Zeile\n<test> Erde & 氷';assert.ok(store.put(entry));
  const other=new JournalStore('pair',storage);
  assert.deepEqual(other.get(entry.id),entry);
  assert.ok(store.save(entry));
  assert.equal(other.all().length,1);const saved=other.get(entry.id);
  assert.equal(saved.created,stamp);assert.equal(saved.status,'note');
  assert.equal(saved.text,entry.text);
  assert.equal(localText(saved.context.title,'en'),'Moons');
  assert.equal(localText(saved.context.subtitle,'de'),'Titania');
});
test('Entwürfe und Änderungen behalten Datum und Ort, abgebrochene Änderungen schonen die Notiz',()=>{
  const store=new JournalStore('uranus',new Memory()),initial=record();
  assert.ok(store.save(initial));
  const note=store.get(initial.id),a=editDraft(note);
  a.text='Korrektur';store.put(a);
  assert.equal(store.all().length,2);assert.equal(store.get(initial.id).text,initial.text);
  assert.ok(store.remove(a.id));assert.deepEqual(store.get(initial.id),note);
  a.text='Korrigierte Notiz';store.put(a);store.save(a);
  const edited=store.get(initial.id);
  assert.equal(store.all().length,1);assert.equal(edited.text,a.text);
  assert.equal(edited.created,stamp);assert.deepEqual(edited.context,initial.context);
  assert.ok(store.remove(edited.id));assert.equal(store.all().length,0);
});
test('Zwei Fenster schreiben parallel und behalten auch die 151. Notiz',()=>{
  const storage=new Memory(),a=new JournalStore('uranus',storage),b=new JournalStore('uranus',storage);
  const first=record('Südpol'),last=record('Licht am Äquator');
  a.save(first);
  for(let i=1;i<156;i++)(i%2?a:b).save(record('Wolken '+i,i));
  b.save(last);assert.equal(a.all().length,157);
  assert.equal(b.get(first.id).text,'Südpol');
  assert.equal(searchNotes(b.all(),'AQUAtor titania moons')[0].id,last.id);
  assert.equal(searchNotes(b.all(),'sudpol FLUGZEIT')[0].id,first.id);
  const concurrent=editDraft(b.get(first.id));
  const changed={...a.get(first.id),updated:'2030-01-02T00:00:00.000Z',text:'Fassung im ersten Fenster'};
  a.put(changed);concurrent.text='Fassung im zweiten Fenster';b.save(concurrent);
  assert.equal(a.get(first.id).text,changed.text);
  assert.equal(a.get(concurrent.id).text,concurrent.text);
});
test('Sicherung kombiniert beide Planeten und die Literatur, auch beim zweiten Einlesen ohne Doppelungen',()=>{
  const db=new JournalStore('neptune',new Memory()),a=record(),b=record('Auch im infraroten Licht?');
  b.context={world:'neptune',area:'library',title:['Publikation','Publication'],subtitle:'Cloud record',
    facts:[['DOI','10.1029/2023gl102872']],state:{tab:'catalog',term:'Stürme',work:{id:'ABC'},scroll:246}};
  const c=record('Vergleich');c.context={world:'pair',area:'pair',title:['Drehung','Rotation'],facts:[],state:{seconds:56073}};
  db.save(a);db.save(b);db.put(c);
  const file=backup(db.all()),destination=new JournalStore('pair',new Memory());
  assert.deepEqual(destination.merge(file),{added:3,temporary:0});
  assert.deepEqual(destination.merge(file),{added:0,temporary:0});
  assert.deepEqual(destination.get(b.id).context,b.context);
  assert.equal(destination.get(c.id).status,'draft');
  assert.equal(searchNotes(destination.all(),'2023gl102872')[0].text,b.text);
  const changed=backup([{...db.get(a.id),text:'Ältere Fassung'}]);
  assert.equal(destination.merge(changed).added,1);
  assert.equal(destination.merge(changed).added,0);
  assert.equal(destination.get(a.id).text,a.text);
  assert.equal(destination.all().length,4);
});
test('Bei vollem Speicher bleibt der Text exportierbar und der letzte gespeicherte Stand bleibt erhalten',()=>{
  const storage=new Memory(),db=new JournalStore('uranus',storage),a=record();
  db.save(a);
  const edit=editDraft(db.get(a.id));edit.text='Auch bei Fehler behalten';
  storage.full=true;
  assert.equal(db.put(edit),false);assert.ok(db.blocked);
  assert.equal(db.save(edit),false);
  assert.equal(db.get(a.id).text,a.text);
  const file=backup(db.all());
  assert.equal(parseBackup(file).find(x=>x.id===edit.id).text,edit.text);
  storage.full=false;
  assert.ok(db.save(edit));assert.equal(db.get(a.id).text,edit.text);
  assert.equal(db.all().length,1);
});
test('Kaputte oder fremde Dateien ändern kein bestehendes Logbuch',()=>{
  const db=new JournalStore('uranus',new Memory()),real=record();db.save(real);
  const invalid=[null,{},'Wrong format',{id:'<br>'},{context:{area:'library'}},{created:'never'},
    {status:'auto'},{text:'x'.repeat(noteLimit+1)}];
  for(const item of invalid){
    assert.throws(()=>db.merge(backup([record(),typeof item==='object'&&item&&Object.keys(item).length?{...record(),...item}:item])));
  }
  assert.throws(()=>db.merge(backup([record()]).replace('"page": "moons"','"__proto__": {}')));
  assert.equal(db.all().length,1);
});
test('Ältere Flugprotokolle bleiben mit Zeit und Messwerten lesbar. Die Originaldaten ändern sich nicht.',()=>{
  for(const [world,key] of [['uranus','caelus-log-v1'],['neptune','nereis-log-v1']]){
    const storage=new Memory(),rows=[{when:stamp,title:'Tiefer Orbit',description:'Start an der Station Alpha. Orbit 1.',time:1200,data:[{p:1,T:70}]}];
    storage.setItem(key,JSON.stringify(rows));storage.setItem('ice-journal:1:broken','{');
    const db=new JournalStore(world,storage),old=db.all()[0];
    assert.equal(old.text,'Orbit 1.');assert.equal(old.status,'legacy');
    assert.equal(old.context.facts[0][1],'1200 s');assert.deepEqual(old.readings,rows[0].data);
    assert.deepEqual(JSON.parse(storage.getItem(key)),rows);
    assert.deepEqual(parseBackup(backup(db.all())),db.all());
    assert.equal(db.merge(backup(db.all())).added,0);
  }
});
