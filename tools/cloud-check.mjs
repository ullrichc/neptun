// Local, read-only WebGL comparison. The first bundle stays in RAM as a
// reference for the life of this process. No test route goes into dist/.
import {build} from 'esbuild';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {extname,resolve} from 'node:path';

process.chdir(fileURLToPath(new URL('../',import.meta.url)));
const root=fileURLToPath(new URL('../dist/',import.meta.url));
const types={'.txt':'text/plain; charset=utf-8','.html':'text/html; charset=utf-8','.js':'application/javascript',
  '.css':'text/css','.webp':'image/webp','.jpg':'image/jpeg','.woff2':'font/woff2'};
async function bundle(){
  const output=await build({entryPoints:['tests/cloud-flight.js'],bundle:true,format:'iife',target:'es2021',
    loader:{'.glsl':'text','.bin':'binary','.webp':'file','.jpg':'file'},charset:'utf8',
    publicPath:'/',assetNames:'assets/[name]',outdir:'dist',write:false});
  return output.outputFiles.find(f=>f.path.endsWith('.js')).contents;
}
const reference=await bundle();
const server=createServer(async(req,res)=>{
  try{
    const url=new URL(req.url,'http://127.0.0.1');
    const page=url.pathname==='/check';
    const js=url.pathname==='/flight.js';
    const file=resolve(root,decodeURIComponent(url.pathname.slice(1))||'index.html');
    if(!page&&!js&&(!file.startsWith(root)||!types[extname(file)]))throw Error();
    const data=page?'<!DOCTYPE html><html lang="en"><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>WebGL · Cloud flight</title><body><script src="/flight.js'+(url.searchParams.has('before')?'?before':'')+'"></script>':
      js?url.searchParams.has('before')?reference:await bundle():await readFile(file);
    res.writeHead(200,{'Content-Type':page?types['.html']:types[extname(file)],'Cache-Control':'no-store'});
    res.end(data);
  }catch{
    res.writeHead(404);res.end('Unavailable');
  }
});
server.listen(Number(process.env.PORT??0),'127.0.0.1',()=>{
  const base='http://127.0.0.1:'+server.address().port+'/';
  console.log('Local: '+base+'\nWebGL: '+base+'check');
});
