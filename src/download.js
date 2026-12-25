import {language,localize} from './i18n.js';
export function download(name,columns,rows){
  const eng=language()==='en';
  const quote=d=>'"'+String(typeof d==='number'?(eng?d.toFixed(7):d.toFixed(7).replace('.',',')):localize(d??'')).replaceAll('"','""')+'"';
  const lines=[columns,...rows].map(row=>row.map(quote).join(eng?',':';')).join('\r\n');
  const a=document.createElement('a');
  a.href=URL.createObjectURL(new Blob(['\ufeff'+lines],{type:'text/csv;charset=utf-8'}));
  a.download=localize(name);a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
}
