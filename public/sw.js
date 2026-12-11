const CACHE='col-shell-v2';
const SHELL=['/','/styles.css','/app.js','/manifest.webmanifest','/icons/icon.svg'];
const NETWORK_FIRST=new Set(['/','/index.html','/app.js','/styles.css','/manifest.webmanifest']);
self.addEventListener('install',event=>event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(SHELL)).then(()=>self.skipWaiting())));
self.addEventListener('activate',event=>event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(key=>key.startsWith('col-shell-')&&key!==CACHE).map(key=>caches.delete(key)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',event=>{
 const request=event.request,url=new URL(request.url);
 if(request.method!=='GET'||url.origin!==self.location.origin)return;
 if((url.pathname==='/api/latest'&&url.searchParams.get('fast')==='1')||(url.pathname==='/api/feed'&&url.searchParams.get('page')==='1')){
  event.respondWith(caches.open(CACHE).then(async cache=>{
   const cached=await cache.match(request);
   const refresh=fetch(request).then(response=>{if(response.ok)cache.put(request,response.clone());return response;});
   if(cached){event.waitUntil(refresh.catch(()=>{}));return cached;}
   return refresh;
  }));
  return;
 }
 if(url.pathname.startsWith('/api/'))return;
 if(NETWORK_FIRST.has(url.pathname)){
  event.respondWith(fetch(request,{cache:'no-store'}).then(response=>{
   if(response.ok){const copy=response.clone();caches.open(CACHE).then(cache=>cache.put(request,copy));}
   return response;
  }).catch(()=>caches.match(request).then(cached=>cached||caches.match('/'))));
  return;
 }
 event.respondWith(caches.match(request).then(cached=>cached||fetch(request).then(response=>{
  if(response.ok&&request.destination!=='document'){const copy=response.clone();caches.open(CACHE).then(cache=>cache.put(request,copy));}
  return response;
 }).catch(()=>cached||caches.match('/'))));
});
