'use strict';
// v5.3.11: every Pages build stamps this file so Safari can detect a new Service Worker.
// The Service Worker scope remains Bio-Class; original lesson repositories are never intercepted.
const BUILD_ID='__GG_BUILD_ID__';
const SHELL='gg-room-shell-v5.3.11-'+BUILD_ID;
const META='gg-room-offline-meta-v1';
const CACHE_PREFIX='gg-module-v1-';
const ROOT=new URL('./',self.location.href);
const STATE_URL=new URL('./__gg_offline_state__',ROOT).href;
const CORE=['./','./index.html','./style.css','./app.js','./apps.json','./taxonomy.html',
  './manifest.webmanifest','./offline.html','./offline.css','./offline.js',
  './offline-catalog.json','./portal-version.json','./assets/brand-butterfly.png','./assets/brand-turtle.png',
  './assets/app-icon-180.png','./assets/app-icon-192.png','./assets/app-icon-512.png'];
const coreURLs=new Set(CORE.map(p=>new URL(p,ROOT).href));
const networkFirstPaths=new Set(['/', '/index.html', '/app.js', '/style.css', '/apps.json',
  '/offline.html', '/offline.js', '/offline.css', '/offline-catalog.json', '/taxonomy.html', '/portal-version.json'].map(p=>p==='/'?ROOT.pathname:ROOT.pathname.replace(/\/$/,'')+p));
self.addEventListener('install',event=>event.waitUntil((async()=>{
 const cache=await caches.open(SHELL);
 await cache.addAll(CORE.map(path=>new Request(new URL(path,ROOT),{cache:'reload'})));
 await self.skipWaiting();
})()));
self.addEventListener('activate',event=>event.waitUntil((async()=>{
 const keys=await caches.keys();
 // Keep offline lessons and their saved download states untouched.
 await Promise.all(keys.filter(k=>(k.startsWith('gg-room-shell-')&&k!==SHELL)||k.startsWith('gg-classroom-v')).map(k=>caches.delete(k)));
 await self.clients.claim();
 // Updating the SW alone doesn't replace a v4 document already displayed on an iPad.
 // Navigation requests from an actively shown homepage can be refreshed safely.
 // Use a query that also bypasses v4's exact-URL, cache-first fetch rule.
 const windows=await self.clients.matchAll({type:'window',includeUncontrolled:true});
 await Promise.all(windows.map(async client=>{
  try{
   const u=new URL(client.url);
   const isHome=u.origin===ROOT.origin&&(u.pathname===ROOT.pathname||u.pathname===ROOT.pathname+'index.html');
   if(isHome&&!u.hash&&client.visibilityState==='visible'&&typeof client.navigate==='function'){
    const fresh=new URL('./',ROOT);
    fresh.searchParams.set('sw_update',BUILD_ID);
    await client.navigate(fresh.href);
   }
  }catch(_err){/* iPad Safari may disallow automatic navigation; the standalone refresh.html page remains available. */}
 }));
})()));
async function activeVersion(id){
 try{
  const cache=await caches.open(META);
  const res=await cache.match(STATE_URL);
  const state=res?await res.json():null;
  return state?.modules?.[id]?.version||null;
 }catch{return null;}
}
async function shellNetworkFirst(req,key){
 const cache=await caches.open(SHELL);
 try{
  // Online: revalidate on every navigation, preventing an old app.js/index.html
  // from persisting forever. If offline, fall back to the last working cache.
  const resp=await fetch(req,{cache:'no-cache'});
  if(resp.ok){await cache.put(key,resp.clone());return resp;}
  const saved=await cache.match(key);return saved||resp;
 }catch(err){
  const saved=await cache.match(key);
  if(saved)return saved;
  throw err;
 }
}
self.addEventListener('fetch',event=>{
 const req=event.request;
 if(req.method!=='GET')return;
 const url=new URL(req.url);
 if(url.origin!==ROOT.origin||!url.pathname.startsWith(ROOT.pathname))return;
 if(url.searchParams.has('__gg_download')){event.respondWith(fetch(req));return;}
 // The version probe MUST go to the network, with an offline-only fallback.
 if(url.pathname===ROOT.pathname+'portal-version.json'){
  // Fresh network response required. A stale cache must never prove 'latest'.
  event.respondWith(fetch(req,{cache:'no-store'}));return;
 }
 const appPart=url.pathname.slice((ROOT.pathname+'apps/').length);
 if(url.pathname.startsWith(ROOT.pathname+'apps/')&&appPart){
  const id=appPart.split('/')[0];
  event.respondWith((async()=>{
   const version=await activeVersion(id);
   if(version){
    const cache=await caches.open(CACHE_PREFIX+id+'-'+version);
    const exact=new URL(url.href);
    if(exact.pathname.endsWith('/'))exact.pathname+='index.html';
    exact.search='';exact.hash='';
    const hit=await cache.match(exact.href);
    if(hit)return hit;
   }
   return fetch(req);
  })());
  return;
 }
 const core=new URL(req.url);core.search='';core.hash='';
 if(coreURLs.has(core.href)){
  if(req.mode==='navigate'||networkFirstPaths.has(url.pathname)){
   event.respondWith(shellNetworkFirst(req,core.href));
  }else{
   event.respondWith(caches.open(SHELL).then(c=>c.match(core.href)).then(hit=>hit||fetch(req)));
  }
 }
});
