import {parse} from 'acorn';
import {readdir,readFile,writeFile} from 'node:fs/promises';
const all=new Map();
const norm=s=>s.replace(/\s+/g,' ').trim();
const record=(phrase,file,must=false)=>{
  phrase=norm(phrase).replaceAll('&amp;','&').replaceAll('&nbsp;',' ');
  if(phrase.length<2||!/[A-Za-zÄÖÜäöüß]/.test(phrase)||/^(\.|#|\/|https?:|@|[a-z]+:|data:|[0-9])/.test(phrase)&&!phrase.includes(' ')||/^\d*px |^\s*\.|^\[[a-z]|^\w{0,3}\/\w{1,2}$|[{}<>]|^(data|aria|#)[-\w]+|^Key[A-Z]|^Arrow[A-Z]|^Shift[A-Z]|^Alt[A-Z]|^Digit[0-9]/.test(phrase))return;
  if(!must&&(/^[a-z0-9-\s_]+$/.test(phrase)&&!phrase.includes(' ')))return;
  if(!all.has(phrase))all.set(phrase,file);
};
function html(str,file){
  for(const [,s] of str.matchAll(/(?:aria-label|aria-valuetext|alt|title|placeholder)="([^"]+)"/g))record(s,file,true);
  for(const s of str.split(/<[^<>]*>/))record(s,file,true);
}
function visit(n,file){
  if(!n||typeof n!=='object')return;
  if(n.type==='Literal'&&typeof n.value==='string'){
    if(n.value.includes('<')||n.value.includes('title="')||n.value.includes('aria-label='))html(n.value,file);
    else record(n.value,file);
  }
  if(n.type==='TemplateLiteral'){
    const s=n.quasis.map(q=>q.value.cooked).join('∗');
    if(!/\b(?:void main|uniform|vec3)\b/.test(s))html(s,file);
  }
  for(const v of Object.values(n))visit(v,file);
}
for(const f of ['index.html','physics.js','observation.js','size.js','air-tracks.js','pose.js','rings.js','moons.js','archive.js','solar.js','archive-plot.js','view.js','format.js','interior.js','thermal-panel.js']){
  const code=await readFile('src/'+f,'utf8');
  if(f.endsWith('.html'))html(code.replace(/<head>[\s\S]+?<\/head>/,''),f);
  else visit(parse(code,{ecmaVersion:'latest',sourceType:'module'}),f);
}
const content=Array.from(all,([de,file],i)=>[i,file,de]);
await writeFile('../pruefung/phrases.json',JSON.stringify(content,null,1));
console.log(content.length);
for(const f of new Set(all.values())){
  const c=content.filter(([,a])=>a===f);
  console.log(f,c[0][0],c.at(-1)[0]);
}
