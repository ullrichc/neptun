// An optional fixed comparison in the sources drawer. Opening it does
// not move the camera or change the simulated time, weather or colours.
export function pairMarkup(data,l,icon,link){
  if(!data)return '';
  const tab=(id,de,en)=>`<button type="button" data-disc="${id}" aria-pressed="${id==='observed'}">${l(de,en)}</button>`;
  const figure=(id,alt,caption)=>`<figure data-photo="${id}" ${id==='model'?'hidden':''}>
    <img width="620" height="488" src="${data[id]}" alt="${l(...alt)}">
    <figcaption>${l(...caption)}</figcaption></figure>`;
  return `<details class="ax-pair">
    <summary class="ax-study"><span><strong>${l('Hubble und Modell vergleichen','Compare Hubble and model')}</strong>
      <small>${l('Sichtbares Licht','Visible light')} · ${l(...data.date)}</small></span>${icon('down',18)}</summary>
    <div class="ax-pictures">
      <div role="group" aria-label="${l('Bild auswählen','Choose image')}">
        ${tab('observed','Hubble','Hubble')}${tab('model','Modell','Model')}
      </div>
      <div aria-live="polite">
        ${figure('observed',data.measuredAlt,data.measuredCaption)}
        ${figure('model',data.modelAlt,data.modelCaption)}
      </div>
      <p>${l('Beide Bilder zeigen denselben Ausschnitt. Die Farben der Hubble-Karte leiten wir aus drei Filtern ab. Am Rand der Scheibe schätzt das Modell die Helligkeit etwas anders.',
        'Both images show the same view. We approximate the colours in the Hubble map from three filters. The model uses a different estimate of brightness near the limb.')}</p>
      ${link(data.url,l('Zur Hubble-Messkarte','View Hubble data'))}
    </div>
  </details>`;
}
export function pictureChoice(menu){
  if(!menu||menu.hidden)return;
  return menu.querySelector('.ax-pair[open] [data-disc][aria-pressed=true]')?.dataset.disc;
}
function show(panel,id){
  for(const button of panel.querySelectorAll('[data-disc]'))
    button.setAttribute('aria-pressed',String(button.dataset.disc===id));
  for(const fig of panel.querySelectorAll('[data-photo]'))fig.hidden=fig.dataset.photo!==id;
}
export function bindPictures(menu,selected){
  const panel=menu.querySelector('.ax-pair');
  if(!panel)return;
  restorePictures(menu,selected);
  panel.addEventListener('click',e=>{
    const button=e.target.closest('button[data-disc]');
    if(button)show(panel,button.dataset.disc);
  });
}
export function restorePictures(menu,selected){
  const panel=menu.querySelector('.ax-pair');
  if(!panel)return;
  panel.open=selected==='observed'||selected==='model';
  show(panel,panel.open?selected:'observed');
}
