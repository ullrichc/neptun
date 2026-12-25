// Update the single-file literature reader without repacking records or
// fetching data. The version in dist also works in a standalone checkout.
import {build} from 'esbuild';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {resolve} from 'node:path';

export async function prepareReader(planet){
  const filename=planet+'-Literatur.html';
  const outer='../Literatur/'+filename,bundled='dist/Literatur/'+filename;
  await mkdir('dist/Literatur',{recursive:true});
  let html,external=true;
  try{html=await readFile(outer,'utf8')}catch(e){
    if(e.code!=='ENOENT')throw e;
    html=await readFile(bundled,'utf8');external=false;
  }
  const css=await readFile('src/journal.css','utf8')+'\n'+await readFile('src/reader-log.css','utf8');
  const js=await build({entryPoints:['src/reader-log.js'],bundle:true,format:'iife',minify:true,target:'es2021',
    write:false,charset:'utf8',define:{READER_WORLD:JSON.stringify(planet==='Uranus'?'uranus':'neptune')}});
  const inline=js.outputFiles[0].text.replaceAll(/<\/script/gi,'<\\/script');
  const place=(str,name,anchor,value,keep)=>{
    const start='/* reader-'+name+'-start */',end='/* reader-'+name+'-end */';
    const old=str.indexOf(start),a=old<0?str.lastIndexOf(anchor):old,b=old<0?a+(keep?0:anchor.length):str.indexOf(end,a)+end.length;
    if(a<0||b<a)throw Error('Missing reader marker '+name);
    return str.slice(0,a)+start+'\n'+value+'\n'+end+str.slice(b);
  };
  let output=place(html,'log-css','</style>',css,true);
  output=place(output,'log-js','openIndex().catch(problem);',inline,false);
  if(planet==='Uranus'&&!output.includes('data-giants="../Eisriesen.html"'))
    output=output.replace('<html ','<html data-giants="../Eisriesen.html" ');
  output=output.replace('pending=setTimeout(()=>goSearch(),100)','pending=setTimeout(()=>{pending=null;goSearch()},100)');
  if(external&&html!==output)await writeFile(outer,output);
  await writeFile(bundled,output);
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  process.chdir(fileURLToPath(new URL('../',import.meta.url)));
  await prepareReader(process.argv[2]);
}
