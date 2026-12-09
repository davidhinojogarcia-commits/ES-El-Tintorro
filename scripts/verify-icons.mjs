import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import sharp from 'sharp';
const read=p=>readFileSync(new URL('../'+p,import.meta.url));
const {version}=JSON.parse(read('package.json'));
const manifest=JSON.parse(read('out/manifest.webmanifest'));
assert.equal(manifest.theme_color,'#123f39');assert.equal(manifest.id,'/');assert.equal(manifest.start_url,'/');assert.equal(manifest.display,'standalone');
for(const [name,size] of [['icon-192.png',192],['icon-512.png',512],['apple-touch-icon.png',180],['favicon.png',48],['icon-maskable-512.png',512]]){
 const img=sharp(read('out/'+name));const m=await img.metadata();
 assert.equal(m.width,size);assert.equal(m.height,size);assert.equal(m.hasAlpha,false);
 const {data,info}=await img.raw().toBuffer({resolveWithObject:true});
 const rgb=(x,y)=>Array.from(data.subarray((y*size+x)*info.channels,(y*size+x)*info.channels+3));
 for(const [x,y] of [[0,0],[size-1,0],[0,size-1],[size-1,size-1]]){const [r,g,b]=rgb(x,y);assert.ok(g>r&&g>b,'Fondo verde opaco en '+name);}
 console.log('Icono verde verificado:',name,size+'×'+size);
}
for(const icon of manifest.icons)assert.equal(new URL(icon.src,'https://example.test').searchParams.get('v'),version);
assert.ok(manifest.icons.some(i=>i.purpose==='maskable'));
for(const page of ['index.html','admin/index.html']){const html=read('out/'+page).toString();assert.ok(html.includes('/apple-touch-icon.png?v='+version));assert.ok(html.includes('/favicon.png?v='+version));}
