// Abre na hora com a versão guardada no aparelho e busca a nova em segundo plano.
const CACHE='financas-v13';
const BASICO=['./','index.html','mm-fb.js','config.js','manifest.webmanifest','icon-192.png','icon-512.png','favicon-64.png'];
// Guardados já na primeira visita, para o login salvo também funcionar sem internet.
const EXTRA=['app','auth','firestore'].map(n=>'https://www.gstatic.com/firebasejs/10.12.2/firebase-'+n+'.js').concat('https://fonts.googleapis.com/css2?family=Figtree:wght@400;500;600;700;800&display=swap');
self.addEventListener('install',e=>{ e.waitUntil(caches.open(CACHE).then(async c=>{ await c.addAll(BASICO.map(u=>new Request(u,{cache:'reload'}))); await Promise.race([Promise.allSettled(EXTRA.map(u=>c.add(u))),new Promise(r=>setTimeout(r,5000))]); }).then(()=>self.skipWaiting())); });
self.addEventListener('activate',e=>{ e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==CACHE&&k.startsWith('financas-')).map(k=>caches.delete(k)))).then(()=>self.clients.claim())); });
self.addEventListener('fetch',e=>{
  const u=new URL(e.request.url), meu=u.origin===location.origin;
  if(e.request.method!=='GET') return;
  if(!meu&&!['www.gstatic.com','fonts.googleapis.com','fonts.gstatic.com'].includes(u.hostname)) return;
  e.respondWith(caches.open(CACHE).then(async c=>{
    const salvo=await c.match(e.request,{ignoreSearch:meu,ignoreVary:true});
    const rede=fetch(e.request).then(r=>{ if(r.ok||r.type==='opaque') c.put(e.request,r.clone()); return r; });
    if(salvo){ rede.catch(()=>{}); return salvo; }
    return rede.catch(async er=>{ if(e.request.mode==='navigate') return c.match('index.html'); throw er; });
  }));
});
