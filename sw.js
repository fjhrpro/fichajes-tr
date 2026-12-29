const name='fichajes-tr-v21',assets=['./','./index.html','./style.css','./logic.js','./app.js','./app.webmanifest','./icon.png','./small.png','./profile.webp']
self.oninstall=e=>e.waitUntil(caches.open(name).then(c=>c.addAll(assets.map(a=>new Request(a,{cache:'reload'})))))
self.onactivate=e=>e.waitUntil(Promise.all([clients.claim(),caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('fichajes-tr-')&&k!==name).map(k=>caches.delete(k))))]))
self.onfetch=e=>{if(e.request.method==='GET'&&e.request.url.startsWith(self.registration.scope))e.respondWith(caches.open(name).then(c=>c.match(e.request,{ignoreSearch:true})).then(r=>r||fetch(e.request)))}
self.onnotificationclick=e=>{e.notification.close();e.waitUntil(clients.matchAll({type:'window'}).then(ws=>ws.find(w=>w.url.startsWith(self.registration.scope))?.focus()||clients.openWindow(self.registration.scope)))}


self.addEventListener('message',e=>{
 if(e.data==='apply-update')e.waitUntil(self.skipWaiting())
})
