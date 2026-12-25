// Read-only cross-project check. Each site can be built independently.
import {readFile,readdir} from 'node:fs/promises';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';

const [first,...rest]=process.argv.slice(2);
if(!first)throw Error('node tools/cloud-core.mjs <path to another planet> [...]');
const root=fileURLToPath(new URL('../',import.meta.url));
const files=async dir=>(await readdir(resolve(dir,'src/clouds'))).map(f=>'src/clouds/'+f);
const read=async(dir,file)=>{
  try{return (await readFile(resolve(dir,file),'utf8')).replaceAll('\r\n','\n')}
  catch(e){if(e.code!=='ENOENT')throw e;return null}
};
for(const next of [first,...rest]){
  const other=resolve(next);
  const shared=new Set([...(await files(root)),...(await files(other)),
    'src/cloud-motion.js','src/air-tracks.js','src/wind-drift.js','src/turbulence.js',
    'src/cloud-pacing.js','src/air-resolve.js','src/resolve.glsl','tools/cloud-core.mjs',
    'src/cloud-compare.js','src/cloud-compare.css',
    'tools/cloud-check.mjs','tools/visible.py','tests/cloud-optics.test.mjs',
    'tests/cloud-flight.js','tests/cloud-field.test.mjs','tests/cloud-reference.js']);
  const errors=[];
  for(const name of shared){
    const [a,b]=await Promise.all([read(root,name),read(other,name)]);
    if(a===null||a!==b)errors.push(name);
  }
  if(errors.length){
    console.error('Unterschiede / Differences · '+next+'\n'+errors.join('\n'));
    process.exitCode=1;
  }else console.log('Identisch / Identical · '+shared.size+' · '+next);
}
