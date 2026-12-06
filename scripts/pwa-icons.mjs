import sharp from 'sharp';
import {fileURLToPath} from 'node:url';
import {join} from 'node:path';
const dir=fileURLToPath(new URL('../public/',import.meta.url));
const source=join(dir,'icon-source.jpg');
for(const [name,size] of [['icon-192.png',192],['icon-512.png',512],['apple-touch-icon.png',180],['favicon.png',48]]){
 await sharp(source).resize(size,size,{fit:'fill'}).png().toFile(join(dir,name));
}
const inset=await sharp(source).resize(410,410).png().toBuffer();
await sharp({create:{width:512,height:512,channels:3,background:'#79000c'}}).composite([{input:inset,gravity:'centre'}]).png().toFile(join(dir,'icon-maskable-512.png'));
