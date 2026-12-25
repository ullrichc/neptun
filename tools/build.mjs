import {prepareReader} from './reader.mjs';
import {build} from 'esbuild';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
process.chdir(fileURLToPath(new URL('../',import.meta.url)));
await mkdir('dist/assets',{recursive:true});
await prepareReader('Neptun');
const fonts=[
  ['head','@fontsource-variable/space-grotesk','space-grotesk-latin-wght-normal.woff2','300 700'],
  ['text','@fontsource-variable/manrope','manrope-latin-wght-normal.woff2','200 800'],
  ['mono','@fontsource/ibm-plex-mono','ibm-plex-mono-latin-500-normal.woff2','500']
];
const txt=p=>readFile(p,'utf8');
const css=await txt('src/styles.css')+'\n'+await txt('src/archive.css')+'\n'+await txt('src/atlas.css')+'\n'+await txt('src/journal.css')+'\n'+await txt('src/explore.css')+'\n'+await txt('src/cloud-compare.css')+'\n'+await txt('src/tour.css'), page=await txt('src/index.html');
const symbol=await txt('src/emblem.svg');
const license=`Neptun · https://github.com/ullrichc/neptun

Für den eigenen Quellcode des Projekts gilt die Apache License 2.0.
Für Bibliotheken, Schriften, Bilder und Daten Dritter gelten deren jeweilige Bedingungen.

The project's original source code is licensed under the Apache License 2.0.
Third-party libraries, fonts, images and data retain their respective terms.

${await txt('LICENSE')}

${await txt('DATA-CREDITS.txt')}

`+(await Promise.all(['three','fflate',...fonts.map(f=>f[1])].map(async id=>'== '+id+' ==\n\n'+await txt('node_modules/'+id+'/LICENSE')))).join('\n\n')+
  '\n\n== geographiclib-geodesic ==\n\n'+await txt('node_modules/geographiclib-geodesic/LICENSE.txt');
await writeFile('dist/lizenzen.txt',license);
for(const offline of [false,true]){
  const asset=offline?'dataurl':'file';
  const js=await build({entryPoints:['src/main.js'],bundle:true,format:'iife',minify:true,legalComments:'inline',target:'es2021',
      plugins:offline?[]:[{name:'ephemeris',setup(b){
        b.onLoad({filter:/horizons\.bin$/},async({path})=>({contents:await readFile(path),loader:'file'}));
      }}],
      loader:{'.glsl':'text','.bin':'binary','.webp':asset,'.jpg':asset,'.png':asset},outfile:'dist/simulation.js',assetNames:'assets/[name]',write:!offline,charset:'utf8'});
  let face='';
  for(const [name,folder,file,weight] of fonts){
    const data=await readFile('node_modules/'+folder+'/files/'+file);
    if(!offline)await writeFile('dist/assets/'+name+'.woff2',data);
    const url=offline?'data:font/woff2;base64,'+data.toString('base64'):'assets/'+name+'.woff2';
    face+='@font-face{font-family:'+name+';font-weight:'+weight+';font-display:swap;src:url('+url+') format("woff2")}\n';
  }
  let html=page.replaceAll('{{MARK}}',()=>symbol).replace('{{ICON}}','data:image/svg+xml;base64,'+Buffer.from(symbol).toString('base64'))
    .replace('{{CSS}}',()=>'<style>'+face+css+'</style>')
    .replace('{{LICENSE}}',()=>offline?'data:text/plain;charset=utf-8;base64,'+Buffer.from(license).toString('base64'):'lizenzen.txt')
    .replace('{{JS}}',()=>offline?'<script>'+js.outputFiles[0].text.replaceAll(/<\/script/gi,'<\\/script')+'</script>':'<script src="simulation.js"></script>');
  const to=offline?'../Neptun.html':'dist/index.html';
  await writeFile(to,html);
  console.log(resolve(to),Buffer.byteLength(html));
}
