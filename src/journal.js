export {entryDestination} from './journal-store.js';
import {localView,JournalStore,createDraft,editDraft,searchNotes,planetTitle,localText,backup,noteLimit} from './journal-store.js';

const pictogram='<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 4H5a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2h13a2 2 0 0 0 2-2v-7"/><path d="m8 16 1-4L18.6 2.4a1.8 1.8 0 0 1 2.6 2.6L11.6 15Z"/><path d="m16 5 3 3"/></svg>';
export function journalButton(lang){
  const name=({de:'Logbuch',en:'Logbook',it:'Diario di bordo',fr:'Journal de bord'})[lang]||'Logbuch';
  return `<button type="button" class="journal-launch" data-journal data-native aria-label="${name}" title="${name} (N)" aria-keyshortcuts="N">${pictogram}<span>${name}</span></button>`;
}
const escape=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
const action=(k,t,style='',attrs='')=>`<button type="button" data-j="${k}" class="${style}" ${attrs}>${escape(t)}</button>`;
function file(name,content,type){
  const a=document.createElement('a');
  a.download=name;a.href=URL.createObjectURL(new Blob([content],{type}));a.click();
  setTimeout(()=>URL.revokeObjectURL(a.href),10000);
}
export function attachJournal(options){
  const {world,lang,snapshot,freeze=()=>{},unfreeze=()=>{},restore,canRestore}=options;
  const store=new JournalStore(world);
  const el=document.createElement('dialog');
  el.id='ice-journal';el.setAttribute('aria-labelledby','ij-title');el.dataset.native='';
  el.dataset.world=world;document.body.append(el);
  const toast=document.createElement('div');toast.className='ice-toast';toast.hidden=true;toast.setAttribute('role','status');
  document.body.append(toast);
  const $=sel=>el.querySelector(sel);
  const local=(en)=>options.translate?.(lang(),en)??en;
  const l=(de,en)=>lang()==='de'?de:local(en);
  const tr=s=>lang()==='de'?localText(s,'de'):local(localText(s,'en'));
  const html=s=>escape(tr(s));
  const when=iso=>new Date(iso).toLocaleString(l('de-DE','en-GB'),{year:'numeric',month:'short',day:'numeric',hour:'2-digit',minute:'2-digit',second:'2-digit'});
  const warn=()=>l('Der Browser konnte die Notiz nicht dauerhaft speichern. Sichere sie jetzt als Datei.','Your browser could not save this note permanently. Back it up to a file now.');
  let current,active,opener,query='',mode='write',selected,timer,toastTimer,confirming=false,dirty=false;
  const titleOf=c=>[html(planetTitle[c.world]),escape(options.localTitle?.(c,lang())??tr(c.title))].filter(Boolean).join(' · ');
  function report(msg,bad=false){
    const status=$('#ij-status');if(!status)return;
    status.textContent=msg;status.classList.toggle('ij-error',bad);
  }
  function flash(msg){
    const owner=document.querySelector('dialog[open]')||document.body;
    if(toast.parentElement!==owner)owner.appendChild(toast);
    toast.hidden=false;toast.textContent=msg;clearTimeout(toastTimer);
    toastTimer=setTimeout(()=>{toast.hidden=true;document.body.appendChild(toast)},4000);
  }
  function footer(){
    const local=location.protocol==='file:'?l('Nur in diesem Browser für diese Datei','In this browser for this file only'):
      l('Nur in diesem Browser für diese Website','In this browser for this site only');
    return `<footer><span>${local}</span><div>${action('export',l('Sichern','Back up'),'ij-link')}
      ${action('import',l('Einlesen','Import'),'ij-link')}<input type="file" id="ij-file" accept=".json,application/json" hidden></div></footer>`;
  }
  function context(entry){
    const c=entry.context;
    return `<section class="ij-context"><h3>${titleOf(c)}</h3>
      ${c.subtitle?`<p>${html(c.subtitle)}</p>`:''}
      <time datetime="${escape(entry.created)}">${when(entry.created)}</time>
      ${c.facts.length?`<details><summary>${l('Details zur Ansicht','View details')}</summary><dl>${c.facts.map(([label,value])=>`<div><dt>${html(label)}</dt><dd>${html(value)}</dd></div>`).join('')}</dl></details>`:''}</section>`;
  }
  function entries(){
    const list=searchNotes(store.all(),query,c=>options.localTitle?.(c,lang()));
    $('#ij-list').innerHTML=list.length?list.map(e=>`<button type="button" data-j="read" data-id="${escape(e.id)}" class="ij-entry">
      <small>${e.status==='draft'?l('Entwurf · ','Draft · '):e.status==='legacy'?l('Archiv · ','Archive · '):''}${when(e.created)}</small>
      <strong>${titleOf(e.context)}</strong>${e.context.subtitle?`<span class="ij-subject">${html(e.context.subtitle)}</span>`:''}
      <span>${escape(e.text.slice(0,240))}</span></button>`).join(''):
      `<p class="ij-empty">${query?l('Keine passenden Einträge.','No matching entries.'):l('Noch keine Einträge. Schreib auf, was dir auffällt.','Your logbook is empty. Write down what you notice.')}</p>`;
  }
  function writeBody(){
    return `${context(active)}
      <label class="ij-label" for="ij-text">${active.parent?l('Notiz bearbeiten','Edit note'):l('Deine Beobachtung','Your observation')}</label>
      <textarea id="ij-text" rows="5" maxlength="${noteLimit}" placeholder="${l('Was fällt dir auf?','What do you notice?')}" dir="auto">${escape(active.text)}</textarea>
      <div class="ij-actions">${action('save',l('Speichern','Save'),'ij-primary',active.text.trim()?'':'disabled') }
      ${action('discard',l('Verwerfen','Discard'),'ij-link',active.text||active.parent?'':'hidden')}</div>`;
  }
  function detailBody(){
    const s=selected,draft=s.status==='draft',legacy=s.status==='legacy';
    const target=canRestore?.(s.context);
    return `${action('list',l('← Alle Einträge','← All entries'),'ij-link')}
      ${context(s)}<p class="ij-prose" dir="auto">${escape(s.text)}</p>
      ${target?`<div class="ij-actions">${action('restore',target,'ij-primary')}</div>`:''}
      <div class="ij-actions">${!legacy?action('edit',draft?l('Weiterschreiben','Continue writing'):l('Bearbeiten','Edit'),'ij-link')+action('delete',l('Löschen','Delete'),'ij-link ij-danger'):''}
      ${action('new',l('Neue Notiz','New note'),'ij-link')}</div>`;
  }
  function display(next,focus=true){
    mode=next;confirming=false;
    const writing=mode==='write',count=store.all().length;
    el.innerHTML=`<div class="ij-shell"><header><h2 id="ij-title">${pictogram}${l('Logbuch','Logbook')}</h2>
      ${action('close','×','ij-close','aria-label="'+l('Logbuch schließen','Close logbook')+'"')}</header>
      <nav aria-label="${l('Im Logbuch','In the logbook')}">${action('write',active.parent?l('Bearbeiten','Edit'):l('Notiz','Note'),'',writing?'aria-current="page"':'')}
      ${action('list',l('Einträge','Entries')+' · '+count,'',writing?'':'aria-current="page"')}</nav>
      <div class="ij-scroll">${writing?writeBody():mode==='read'?detailBody():
        `<input type="search" id="ij-search" value="${escape(query)}" aria-label="${l('Logbuch durchsuchen','Search logbook')}" placeholder="${l('Einträge durchsuchen …','Search entries …')}"><div id="ij-list"></div>`}
        <div id="ij-confirm" hidden></div>
      </div>
      <div id="ij-status" role="status" aria-live="polite"></div>${footer()}</div>`;
    if(mode==='list')entries();
    if(writing)$('#ij-text').value=active.text;
    if(store.blocked||store.memory.size)report(warn(),true);
    else if(writing&&store.get(active.id))report(l('Entwurf gespeichert.','Draft saved.'));
    if(focus)focusField();
  }
  function focusField(){
    const node=mode==='write'?$('#ij-text'):mode==='list'?$('#ij-search'):$('[data-j=list].ij-link');
    node?.focus({preventScroll:true});
  }
  function saveDraft(){
    clearTimeout(timer);
    if(!dirty)return;
    dirty=false;
    if(!active.text.trim()){
      if(store.get(active.id))store.remove(active.id);
      report('');return;
    }
    active.updated=new Date().toISOString();
    if(store.put(active))report(l('Entwurf gespeichert.','Draft saved.'));
    else report(warn(),true);
  }
  function fitEditor(){
    if(!el.open)return;
    const screen=window.visualViewport;
    const height=screen?.height??innerHeight;
    const compact=height<550||height<innerHeight-100;
    el.toggleAttribute('data-compact',compact);
    el.toggleAttribute('data-short',height<350);
    el.style.setProperty('--ij-top',(screen?.offsetTop??0)+'px');
    el.style.setProperty('--ij-height',height+'px');
    if(compact&&el.contains(document.activeElement)&&document.activeElement?.matches('textarea,input[type=search]'))
      document.activeElement.scrollIntoView({block:'nearest'});
  }
  window.addEventListener('resize',fitEditor);
  window.visualViewport?.addEventListener('resize',fitEditor);
  function open(source){
    if(el.open)return;
    opener=source||document.activeElement;
    const now=new Date().toISOString();
    el.lang=lang();
    const c=snapshot();
    current=createDraft(c,now);active=current;query='';dirty=false;selected=null;
    freeze();
    try{
      display('write',false);
      el.showModal();
      focusField();fitEditor();
    }catch(error){if(el.open)el.close();unfreeze();throw error}
  }
  function close(){
    if(!el.open)return;
    saveDraft();el.close();
    unfreeze();
    if(opener?.isConnected)opener.focus?.({preventScroll:true});
    else document.querySelector('[data-journal]')?.focus({preventScroll:true});
  }
  function ask(what){
    confirming=true;
    const box=$('#ij-confirm');box.hidden=false;
    box.innerHTML=`<strong>${what==='delete'?l('Eintrag löschen?','Delete entry?'):l('Entwurf verwerfen?','Discard draft?')}</strong><div class="ij-actions">
      ${action('cancel',l('Abbrechen','Cancel'))}${action(what+'-yes',what==='delete'?l('Löschen','Delete'):l('Verwerfen','Discard'),'ij-danger')}</div>`;
    box.querySelector('button').focus();box.scrollIntoView({block:'nearest'});
  }
  function cancel(){
    confirming=false;$('#ij-confirm').hidden=true;
    focusField();
  }
  function press(id,button){
    if(id==='close'){close();return}
    if(id==='save'){
      if(!active.text.trim())return;
      clearTimeout(timer);dirty=false;
      if(store.save(active)){close();flash(l('Notiz gespeichert.','Note saved.'))}
      else report(warn(),true);
      return;
    }
    saveDraft();
    if(id==='write'){display('write');return}
    if(id==='new'){active=current;display('write');return}
    if(id==='list'){display('list');return}
    if(id==='read'){
      selected=store.get(button.dataset.id);
      if(selected)display('read');else display('list');
      return;
    }
    if(id==='edit'){
      active=selected.id===current.id?current:editDraft(selected);
      display('write');return;
    }
    if(id==='restore'){
      const c=structuredClone(selected.context),key=selected.id;
      close();
      try{restore(c,key)}catch{flash(l('Diese Ansicht lässt sich nicht mehr öffnen.','This view is no longer available.'))}
      return;
    }
    if(id==='delete'||id==='discard'){ask(id);return}
    if(id==='cancel'){cancel();return}
    if(id==='discard-yes'||id==='delete-yes'){
      if(!confirming)return;
      const item=id==='discard-yes'?active:selected;
      if(store.get(item.id)&&!store.remove(item.id)){
        report(l('Der Eintrag ließ sich nicht löschen.','Could not delete the entry.'),true);return;
      }
      if(item.id===current.id)current=createDraft(current.context,current.created);
      if(item.id===active.id||item.id===active.parent)active=current;
      display(id==='discard-yes'?'write':'list');return;
    }
    if(id==='export'){
      const entries=store.all();
      if(!entries.length){report(l('Es gibt noch keine Einträge.','There are no entries yet.'));return}
      file(l('Logbuch','Logbook')+'-'+new Date().toISOString().slice(0,10)+'.json',backup(entries),'application/json');
      report(l('Die Sicherung enthält alle Notizen, Entwürfe und ihre Angaben zur Ansicht.',
        'The backup includes all notes, drafts and view details.'));return;
    }
    if(id==='import')$('#ij-file').click();
  }
  el.addEventListener('cancel',e=>{e.preventDefault();confirming?cancel():close()});
  el.addEventListener('click',e=>{
    const button=e.target.closest('button[data-j]');
    if(button)press(button.dataset.j,button);
  });
  el.addEventListener('input',e=>{
    if(e.target.id==='ij-text'){
      active.text=e.target.value;dirty=true;
      $('[data-j=save]').disabled=!active.text.trim();
      $('[data-j=discard]').hidden=!active.text&&!active.parent;
      if(confirming){$('#ij-confirm').hidden=true;confirming=false}
      clearTimeout(timer);timer=setTimeout(saveDraft,300);
    }else if(e.target.id==='ij-search'){query=e.target.value;entries()}
  });
  el.addEventListener('change',async e=>{
    if(e.target.id!=='ij-file')return;
    const source=e.target.files?.[0];if(!source)return;
    e.target.value='';
    try{
      const data=await source.text();
      const {added,temporary}=store.merge(data);
      query='';saveDraft();display('list');
      if(temporary)report(warn(),true);
      else report(l(added===1?'Ein Eintrag ergänzt.':added+' neue Einträge. Vorhandene Einträge bleiben erhalten.',
        added===1?'One entry added.':added+' entries added. Existing entries are unchanged.'));
    }catch{report(l('Die Datei ist keine gültige Logbuchsicherung.','This file is not a valid logbook backup.'),true)}
  });
  document.addEventListener('click',e=>{
    const source=e.target.closest?.('[data-journal]');
    if(source){e.preventDefault();e.stopPropagation();open(source)}
  },true);
  window.addEventListener('keydown',e=>{
    if(el.open){
      e.stopImmediatePropagation();
      if((e.ctrlKey||e.metaKey)&&e.key==='Enter'&&mode==='write'){e.preventDefault();press('save')}
      return;
    }
    if(e.key.toLowerCase()==='n'&&!e.altKey&&!e.ctrlKey&&!e.metaKey&&!e.repeat&&!e.isComposing&&
      !e.target.closest?.('input:not([type=range]),select,textarea,[contenteditable=true],[role=textbox]')){
      e.preventDefault();e.stopImmediatePropagation();open();
    }
  },true);
  window.addEventListener('pagehide',saveDraft);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)saveDraft()});
  window.addEventListener('storage',e=>{
    if(el.open&&mode==='list'&&e.key?.startsWith('ice-journal:'))entries();
  });
  return {open,close,get visible(){return el.open},load(id,area){
    const c=localView(new URL(location.href),area,world)??store.get(id)?.context;
    if(c?.area===area&&c.world===world&&canRestore?.(c))return c;
    flash(l('Diese Ansicht fehlt hier. Lies die Sicherung in diesem Logbuch ein.',
      'This view is missing here. Import the backup in this logbook.'));
    return null;
  }};
}
