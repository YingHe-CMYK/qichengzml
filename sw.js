/* Same-origin classroom files only. Chat, recordings, requests to external services
   and private data never enter this cache. A new build receives its own namespace. */
const CACHE='qczml-0b75936177e5807e', scope=self.registration.scope;
const home=new URL('./',scope).href;
self.addEventListener('install',e=>e.waitUntil((async()=>{
 const c=await caches.open(CACHE);
 const r=await fetch(home,{cache:'reload'});
 if(!r.ok||!r.headers.get('content-type')?.includes('text/html'))throw Error('classroom unavailable');
 await c.put(home,r);
 await self.skipWaiting()
})()));
self.addEventListener('activate',e=>e.waitUntil((async()=>{
 for(const k of await caches.keys())if(k.startsWith('qczml-')&&k!==CACHE)await caches.delete(k);
 await self.clients.claim()
})()));
async function page(req){
 const c=await caches.open(CACHE), old=await c.match(home);
 const abort=new AbortController(),timer=setTimeout(()=>abort.abort(),6500);
 try{
  const r=await fetch(req,{signal:abort.signal});
  if(r.ok&&r.headers.get('content-type')?.includes('text/html')){
   const copy=r.clone();await c.put(home,copy).catch(()=>{});return r;
  }
  return old||r
 }catch(err){if(old)return old;throw err}
 finally{clearTimeout(timer)}
}
async function serve(req){
 const c=await caches.open(CACHE),key=req.url;
 let r=await c.match(key);
 if(!r){
  try{
   r=await fetch(key,{credentials:'same-origin',referrerPolicy:'no-referrer'});
   if(r.status!==200||!/^(audio|image)\//i.test(r.headers.get('content-type')||''))return fetch(req);
   await c.put(key,r.clone()).catch(()=>{})
  }catch{return fetch(req)}
 }
 const range=req.headers.get('range');
 if(!range)return r;
 const m=/^bytes=(\d*)-(\d*)$/.exec(range);
 if(!m)return fetch(req);
 const b=await r.arrayBuffer(),n=b.byteLength;
 const start=m[1]?Number(m[1]):Math.max(0,n-Number(m[2])),end=m[1]&&m[2]?Math.min(Number(m[2]),n-1):n-1;
 if(start>=n||end<start)return new Response(null,{status:416,headers:{'Content-Range':'bytes */'+n}});
 return new Response(b.slice(start,end+1),{status:206,headers:{'Content-Type':r.headers.get('content-type'),'Accept-Ranges':'bytes','Content-Range':'bytes '+start+'-'+end+'/'+n,'Content-Length':String(end-start+1)}})
}
self.addEventListener('fetch',e=>{
 const r=e.request;
 if(r.method!=='GET'||!r.url.startsWith(scope))return;
 const file=r.url.slice(scope.length).split('?')[0];
 if(r.mode==='navigate'&&(!file||file==='index.html'))e.respondWith(page(r));
 else if(/^(assets\/(studio\/ai-[\w-]+\.mp3|morning\/wake-0[1-6]\.mp3|martin\/[\w./-]+\.(png|jpg))|icon-\d+\.png)$/.test(file)&&!r.url.includes('?'))e.respondWith(serve(r))
});

self.addEventListener('message',e=>{
 if(!Array.isArray(e.data?.warm))return;
 const xs=[...new Set(e.data.warm)].filter(s=>typeof s==='string'&&s.startsWith(scope+'assets/')&&!s.includes('..')&&!s.includes('?')&&/\.(mp3|jpg|png)$/.test(s)&&new URL(s).href===s).slice(0,10);
 e.waitUntil(Promise.all(xs.map(async url=>{
  try{const c=await caches.open(CACHE);if(!await c.match(url))await c.add(url)}catch{}
 })))
});
self.addEventListener('push',e=>e.waitUntil(self.registration.showNotification('Martin · 到时间啦',{body:'좋은 아침! 点开查看床头闹钟。',tag:'martin-wake',icon:new URL('icon-192.png',scope).href})))
self.addEventListener('notificationclick',e=>{
 e.notification.close()
 e.waitUntil((async()=>{
 for(const c of await self.clients.matchAll({type:'window'})){
 if(c.url.startsWith(scope)){await c.focus();c.postMessage({wake:true});return}
 }
 await self.clients.openWindow(home+'#wake')
 })())
})
