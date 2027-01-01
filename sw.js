const version='ember-infinix-5';
const files=['./','./index.html','./island.js','./game.wasm','./drowned.webp','./lagoon.webp','./hero.webp','./grips.json','./cay.webp','./palms.webp','./shore.mp3','./icon192.png','./icon512.png','./manifest.webmanifest'];
self.addEventListener('install',event=>event.waitUntil((async()=>{
 const cache=await caches.open(version);
 await cache.addAll(files.map(path=>new Request(path,{cache:'reload'})));
})()));
self.addEventListener('activate',event=>event.waitUntil((async()=>{
 for(const key of await caches.keys())if(key.startsWith('ember-infinix-')&&key!==version)await caches.delete(key);
 await clients.claim();
})()));
self.addEventListener('fetch',event=>{
 const req=event.request;
 if(req.method!=='GET'||!req.url.startsWith(self.registration.scope))return;
 event.respondWith((async()=>{
  const cache=await caches.open(version);
  const hit=await cache.match(req,{ignoreSearch:true});
  if(!hit)return fetch(req);
  const range=/^bytes=(\d+)-(\d*)$/.exec(req.headers.get('range')||'');
  if(!range)return hit;
  const data=await hit.arrayBuffer(),n=data.byteLength,start=+range[1],end=range[2]?Math.min(+range[2],n-1):n-1;
  if(start>end)return new Response(null,{status:416});
  return new Response(data.slice(start,end+1),{status:206,headers:{'Content-Type':'audio/mpeg','Content-Range':'bytes '+start+'-'+end+'/'+n,'Content-Length':String(end-start+1),'Accept-Ranges':'bytes'}});
 })());
});
