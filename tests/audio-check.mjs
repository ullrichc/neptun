// Render a two-channel sample of each scene into RAM. No access to system
// output or the user's microphone. Call with node tests/audio-check.mjs.
import {build} from 'esbuild';
import {writeFile} from 'node:fs/promises';
const js=String.raw`
import {Soundscape} from './src/audio.js';
const display=document.querySelector('pre');
const sampleRate=48000;
const wind={m:{flow:{vertical:6},relative:330,q:2600},load:.7};
const scenes={
  Weltraum:c=>{c.interior(false)},
  Wind:c=>{c.wind(wind,true)},
  Drift:c=>{c.wind(wind,true);c.wind(null,false)},
  Rückkehr:c=>{c.wind(wind,true);c.wind(null,false);c.wind(wind,true)},
  Links:c=>{c.wind(wind,true,wind.m.relative)},
  Rechts:c=>{c.wind(wind,true,-wind.m.relative)},
  Tiefe:c=>{c.depth({p:.003,rho:.009})},
  Kern:c=>{c.depth({p:1572,rho:10.9})},
  Austritt:c=>{c.depth({p:1572,rho:10.9});c.wind(null,false)},
  Stumm:c=>{c.wind(wind,true);c.stop()},
  Leise:c=>{c.level(25);c.wind(wind,true)},
  Maximal:c=>{c.level(100);c.wind(wind,true);c.chime()}
};
async function run(){
  let passed=true;
  const results={};
  for(const [name,fn] of Object.entries(scenes)){
    const ctx=new OfflineAudioContext(2,2*sampleRate,sampleRate);
    const sound=new Soundscape();
    sound.start(ctx);
    fn(sound);
    const data=await ctx.startRendering();
    const l=data.getChannelData(0),r=data.getChannelData(1);
    let sum=0,stereo=0,peak=0,n=0,left=0,right=0;
    for(let i=0;i<l.length;i++){
      peak=Math.max(peak,Math.abs(l[i]),Math.abs(r[i]));
      if(i<sampleRate*.8)continue;
      left+=l[i]**2;right+=r[i]**2;
      sum+=.5*(l[i]**2+r[i]**2);stereo+=(l[i]-r[i])**2;n++;
    }
    const rms=Math.sqrt(sum/n),delta=Math.sqrt(stereo/n);
    results[name]={rms,peak,delta};
    const side=name==='Links'?left>right*1.25:name==='Rechts'?right>left*1.25:true;
    const ok=side&&Number.isFinite(peak)&&peak<.95&&(['Weltraum','Stumm','Austritt','Drift'].includes(name)?rms<.00002:rms>.00015);
    if(!ok)passed=false;
    display.textContent+=name.padEnd(10)+(ok?'OK':'Fehler')+'  RMS '+rms.toFixed(7)+'  Peak '+peak.toFixed(5)+'  Stereo '+delta.toFixed(5)+'\n';
  }
  passed=passed&&results.Wind.rms>results.Leise.rms*2&&results.Wind.delta>.0001;
  passed=passed&&results.Kern.rms>results.Tiefe.rms*1.5;
  document.querySelector('h2').textContent=passed?'Audiotest bestanden':'Audiotest fehlgeschlagen';
}
run().catch(e=>{document.querySelector('h2').textContent='Testfehler';display.textContent+=e.message});
`;
const output=await build({stdin:{contents:js,resolveDir:process.cwd()},bundle:true,format:'iife',write:false});
await writeFile('dist/audio-check.html','<!doctype html><meta charset="utf-8"><h2>Teste Audioszenen</h2><pre></pre><script>'+output.outputFiles[0].text+'</script>');
