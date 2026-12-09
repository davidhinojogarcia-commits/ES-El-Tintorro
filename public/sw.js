// No se almacenan datos de usuarios, credenciales ni respuestas de Firebase.
const CACHE='tintorro-offline-v3.2.0';
self.addEventListener('install',event=>event.waitUntil(caches.open(CACHE).then(c=>c.add('/offline.html')).then(()=>self.skipWaiting())));
self.addEventListener('activate',event=>event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('tintorro-offline-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',event=>{const r=event.request;if(r.method!=='GET'||r.mode!=='navigate'||new URL(r.url).origin!==self.location.origin)return;event.respondWith(fetch(r).catch(()=>caches.open(CACHE).then(c=>c.match('/offline.html')).then(response=>response||Response.error())));});
