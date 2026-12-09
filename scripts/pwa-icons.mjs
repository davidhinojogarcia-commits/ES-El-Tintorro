import sharp from 'sharp';
import {fileURLToPath} from 'node:url';
import {join} from 'node:path';
const dir=fileURLToPath(new URL('../public/',import.meta.url));
const source=fileURLToPath(new URL('./assets/icon-source.webp',import.meta.url));
for(const [name,size] of [['icon-192.png',192],['icon-512.png',512],['apple-touch-icon.png',180],['favicon.png',48]]){
 await sharp(source).resize(size,size,{fit:'fill'}).removeAlpha().png().toFile(join(dir,name));
}
// The same artwork, with the central symbol kept inside the maskable safe circle.
const inset=await sharp(source).resize(384,384).removeAlpha().png().toBuffer();
await sharp(inset).extend({top:64,bottom:64,left:64,right:64,extendWith:'copy'}).removeAlpha().png().toFile(join(dir,'icon-maskable-512.png'));
