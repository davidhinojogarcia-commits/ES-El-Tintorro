import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const {version}=JSON.parse(readFileSync(new URL('../package.json',import.meta.url),'utf8'));
const lock=JSON.parse(readFileSync(new URL('../package-lock.json',import.meta.url),'utf8'));
assert.equal(lock.version,version);assert.equal(lock.packages[''].version,version);
for(const page of ['index.html','admin/index.html']){
 const html=readFileSync(new URL('../out/'+page,import.meta.url),'utf8');
 assert.ok(html.includes('data-app-version="'+version+'"'),page+' sin la versión del paquete');
 assert.ok(html.includes('>v'+version+'</footer>'),page+' sin la versión visible');
 console.log('Versión visible verificada en '+page+': '+version);
}
