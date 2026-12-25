import {skyPair} from './sky-pair.js';
import {startAtlas} from './atlas.js';
const params=new URLSearchParams(location.search);
async function main(){
  try{
    await startAtlas(params,skyPair);
  }catch(error){
    const info=document.getElementById('load-info');
    info.textContent=(document.documentElement.lang==='en'?'Could not start the 3D view. ':'Die 3D-Ansicht konnte nicht starten. ')+error.message;
    console.error(error);
  }
}
if(document.readyState==='loading')window.addEventListener('DOMContentLoaded',main,{once:true});
else main();
