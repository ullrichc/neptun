import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {extname,resolve,sep} from 'node:path';
const root=fileURLToPath(new URL('../dist/',import.meta.url));
const types={'.txt':'text/plain; charset=utf-8','.html':'text/html; charset=utf-8','.css':'text/css','.js':'application/javascript','.jpg':'image/jpeg','.png':'image/png','.webp':'image/webp','.woff2':'font/woff2'};
types['.bin']='application/octet-stream';
const server=createServer(async(req,res)=>{
  try{
    const url=new URL(req.url,'http://localhost');
    const path=decodeURIComponent(url.pathname).slice(1)||'index.html';
    const file=resolve(root,path);
    if(!file.startsWith(root)||!types[extname(file)])throw Error();
    const data=await readFile(file);
    res.writeHead(200,{'Content-Type':types[extname(file)],'Content-Length':data.length,'Cache-Control':'no-cache'});
    res.end(data);
  }catch{res.writeHead(404);res.end('Datei fehlt')}
});
const port=Number(process.env.PORT||4187);
server.listen(port,'127.0.0.1',()=>console.log('Local: http://127.0.0.1:'+server.address().port+'/'));
