'use strict';
// v5：只有入口視覺、導覽與安裝說明。不要將「加入主畫面」誤認為所有教學網頁均可離線。
const palette=['#FBE5E9','#FCEBD9','#E7E3F5','#E1F0E9','#E5EAFB','#F9E3EF','#FFF0D9','#E6F0E9','#DFF2F1'];
const $=id=>document.getElementById(id);
const grid=$('grid'),section=$('section-bar'),sectionName=$('section-name');
const dialog=$('install-dialog');
let catalog=[];
let cachedModules=new Set();
const SITE_ROOT=new URL('./',location.href);
// Filled by GitHub Actions build with a unique deployment revision.
const PORTAL_BUILD_ID='__GG_BUILD_ID__';
const PORTAL_VERSION='__GG_PORTAL_VERSION__';
const fallbackData=__GG_FALLBACK_CATALOG__;
function isSafeUrl(x){try{const u=new URL(x,location.href);return u.protocol==='https:'||u.protocol==='http:';}catch{return false;}}
function normalize(list){
  if(!Array.isArray(list))throw new Error('單元格式錯誤');
  const ids=new Set();
  function norm(e){
    // Ignore obsolete repair entries if an iPad still has an older cached topic list.
    // The repair utility is a separate URL; never show it as a home tile.
    if(e?.id==='portal-upgrade')return null;
    if(!e||typeof e.id!=='string'||typeof e.name!=='string'||ids.has(e.id))return null;
    ids.add(e.id);const t={id:e.id,name:e.name};
    if(Array.isArray(e.children)&&e.children.length)t.children=e.children.map(norm).filter(Boolean);
    else if(e.developing===true)t.developing=true;
    else if(isSafeUrl(e.url))t.url=e.url;
    else return null;
    // These are links only: never convert external resources into offline modules.
    if(e.external===true && t.url && new URL(t.url,location.href).protocol==='https:'){
      t.external=true;
      t.credit=typeof e.credit==='string'?e.credit.slice(0,72):'';
    }
    if(e.style==='gray')t.style='gray';
    if(e.entry?.type==='taxonomy'&&[1,2,3,4].includes(e.entry.stage))t.entry={type:'taxonomy',stage:e.entry.stage};
    return t;
  }
  return list.map(norm).filter(Boolean);
}
async function getCatalog(){
  if(location.protocol==='file:')return normalize(fallbackData.topics);
  try{const r=await fetch('./apps.json?build='+encodeURIComponent(PORTAL_BUILD_ID),{cache:'no-store'});if(!r.ok)throw new Error('讀取失敗');return normalize((await r.json()).topics);}
  catch(err){console.warn('無法取得最新清單，使用本機備援',err);return normalize(fallbackData.topics);}
}
// Nested lesson categories: #/nervous-topic/nervous-activities, etc.
function sectionPath(){
 const match=location.hash.match(/^#\/([a-zA-Z0-9_-]+(?:\/[a-zA-Z0-9_-]+)*)$/);
 return match?match[1].split('/'):[];
}
function sectionTopic(){
 let entries=catalog, topic=null;
 for(const id of sectionPath()){
  topic=entries.find(e=>e.id===id&&Array.isArray(e.children));
  if(!topic)return null;
  entries=topic.children;
 }
 return topic;
}
function currentSectionHash(){return '#/'+sectionPath().join('/');}

function destination(e){
  const id=e.entry?.type==='taxonomy'?'taxonomy':e.id;
  const local=cachedModules.has(id);
  if(e.entry?.type==='taxonomy')return `./taxonomy.html?stage=${e.entry.stage}${local?'&local=1':''}`;
  // 捉放法鏡像可能因建置失敗而不存在；由 click handler 驗證後才使用。
  if(e.id==='ecology-mark-recapture')return e.url;
  // 消化網站有獨立的 PWA 與大量資源：連網時必須使用原始正式網址。
  // 只有真的離線、且已下載本站鏡像時，才使用本機的消化網站。
  if(e.id==='digestion-simulator')return (!navigator.onLine && local)
    ? `./apps/${encodeURIComponent(id)}/index.html` : e.url;
  return local?`./apps/${encodeURIComponent(id)}/index.html`:e.url;
}
async function refreshOfflineLocations(){
 try{
  const [meta,cachedCatalog]=await Promise.all([caches.open('gg-room-offline-meta-v1'),caches.match(new URL('./offline-catalog.json',SITE_ROOT).href)]);
  const r=cachedCatalog||(await fetch('./offline-catalog.json',{cache:'no-cache'}));
  if(!r.ok)return;
  const manifest=await r.json();
  const saved=await meta.match(new URL('./__gg_offline_state__',SITE_ROOT).href);
  if(!saved)return;
  const active=(await saved.json()).modules||{};
  const found=new Set();
  for(const mod of (manifest.modules||[])){
    if(!active[mod.id]?.version)continue;
    const appCache=await caches.open('gg-module-v1-'+mod.id+'-'+active[mod.id].version);
    if(await appCache.match(new URL(`./apps/${mod.id}/index.html`,SITE_ROOT).href))found.add(mod.id);
  }
  cachedModules=found;
  render();
 }catch(err){console.warn('目前不使用本機教材入口',err);}
}
function goHome(){
 const path=sectionPath();
 if(!path.length)return;
 const target=path.length>1?'#/'+path.slice(0,-1).join('/'):location.pathname+location.search;
 history.pushState(null,'',target);
 render();applyPendingUpdate();
}
function updateGridLayout(){
  if(grid.classList.contains('children')){
    grid.style.removeProperty('--home-cols');
    grid.style.removeProperty('--home-rows');
    return;
  }
  // Retain the familiar three-column order when there is enough height.
  // Grow columns only as necessary to keep future additions on one screen.
  const count=catalog.length;
  const width=grid.clientWidth||window.innerWidth;
  const height=grid.parentElement?.clientHeight||Math.max(260,window.innerHeight-100);
  let cols=width<650?2:3;
  const maxCols=Math.max(cols,Math.min(count,Math.floor(width/145)));
  const minTileHeight=width<650?83:95;
  if(count>12 && width>=650)cols=Math.max(cols,Math.ceil(count/4));
  while(cols<maxCols && Math.ceil(count/cols)*minTileHeight+(Math.ceil(count/cols)-1)*10>height)cols++;
  cols=Math.min(maxCols,cols);
  grid.style.setProperty('--home-cols',String(cols));
  grid.style.setProperty('--home-rows',String(Math.ceil(count/cols)));
}
// 原站的離線程式可能在導覽前就出錯。只對有該註冊的裝置預先確認備用頁。
async function prepareDigestionLink(a, url){
  if(!navigator.onLine || location.protocol==='file:' || !navigator.serviceWorker)return;
  try{
    const scope=new URL(url,location.href);
    if(scope.origin!==location.origin)return;
    const reg=await navigator.serviceWorker.getRegistration(scope.href);
    if(!reg?.active || reg.scope!==scope.href)return;
    const backup=new URL('./apps/digestion-simulator/index.html',SITE_ROOT);
    const check=await fetch(backup.href,{method:'HEAD',cache:'no-store'});
    if(check.ok && check.headers.get('content-type')?.includes('text/html') && navigator.onLine){
      a.href=backup.href;
    }
  }catch(_err){ /* 無法確認備用頁時，保留原連結。 */ }
}
function render(){
  const current=sectionTopic(),entries=current?current.children:catalog;
  section.hidden=!current;
  if(current)sectionName.textContent=current.name;
  grid.classList.toggle('children',!!current);
  grid.classList.toggle('tools-grid',current?.id==='learning-tools');
  grid.classList.toggle('nutrition-grid',current?.id==='nutrition');
  grid.classList.toggle('homeostasis-grid',current?.id==='homeostasis');
  const offset=current?catalog.findIndex(t=>t.id===current.id)*2:0;
  const tiles=entries.map((e,i)=>{
    if(e.developing){
      const card=document.createElement('button');
      card.type='button';card.disabled=true;card.className='tile developing';
      const title=document.createElement('span');title.textContent=e.name;
      const status=document.createElement('small');status.textContent='開發中';
      card.append(title,status);
      return card;
    }
    const a=document.createElement('a');a.className='tile';
    if(e.external){
      a.classList.add('tile-external');
      a.href=e.url;
      a.target='_blank';
      a.rel='noopener noreferrer';
      a.setAttribute('aria-label',`${e.name}，外部連結，需連網使用，作者 ${e.credit}`);
      const label=document.createElement('small');label.className='external-label';label.textContent='外部連結';
      const title=document.createElement('span');title.className='external-title';title.textContent=e.name;
      const credit=document.createElement('small');credit.className='external-credit';credit.textContent=`作者：${e.credit}`;
      a.append(label,title,credit);
    }else{
      // 教師自製教材沿用目前分頁；只有明確標為 external 的兩站才另開分頁。
      a.target='_self';
      if(e.style==='gray')a.classList.add('tile-gray');
      else {
        // Keep existing homeostasis colours when the two nitrogen lessons are paired.
        const slot=current?.id==='homeostasis'?({glucose:0,ammonia:1,'bean-co2':2,'nitrogen-waste-feynman':3}[e.id]??i):
          current?.id==='nutrition'?({'digestion-simulator':0,enzyme:1,'digestion-3d':2}[e.id]??i):i;
        a.style.backgroundColor=e.id==='ecology-mark-recapture'?'#E8F2DF':palette[(slot+offset)%palette.length];
      }
      const title=document.createElement('span');
      const paired=(current?.id==='homeostasis'&&(e.id==='ammonia'||e.id==='nitrogen-waste-feynman')) ||
        (current?.id==='nutrition'&&(e.id==='digestion-simulator'||e.id==='digestion-3d'));
      if(paired&&e.name.includes('\n')){
        const [main,...rest]=e.name.split('\n');
        title.textContent=main;
        const sub=document.createElement('small');sub.className='tile-subtitle';sub.textContent=rest.join('\n');
        title.append(sub);
        a.setAttribute('aria-label',main+' '+sub.textContent);
      }else title.textContent=e.name;
      a.append(title);
      if(e.children){a.href=(current?'#/'+sectionPath().concat(e.id).join('/'):'#/'+e.id);a.addEventListener('click',evt=>{evt.preventDefault();history.pushState(null,'',a.getAttribute('href'));render();});}
      else {
        a.href=destination(e);
        if(e.id==='digestion-simulator' && navigator.onLine && location.protocol!=='file:'){
          const ready=prepareDigestionLink(a,e.url);
          a.addEventListener('click',async evt=>{
            if(evt.defaultPrevented||evt.button!==0||evt.metaKey||evt.ctrlKey||evt.shiftKey||evt.altKey)return;
            evt.preventDefault();
            await Promise.race([ready,new Promise(resolve=>setTimeout(resolve,1500))]);
            if(sectionTopic()?.id==='nutrition')location.assign(navigator.onLine?a.href:destination(e));
          });
        }
        if(e.id==='ecology-mark-recapture'){
          // Same-origin mirror only when actually deployed (or available offline).
          // Otherwise use the known working original site in this same tab.
          a.addEventListener('click',async evt=>{
            if(evt.defaultPrevented||evt.button!==0||evt.metaKey||evt.ctrlKey||evt.shiftKey||evt.altKey)return;
            if(location.protocol==='file:')return;
            evt.preventDefault();
            const mirror=new URL('./apps/ecology-mark-recapture/index.html',SITE_ROOT);
            try{
              const cached=await caches.match(mirror.href);
              if(cached&&cached.ok){location.assign(mirror.href);return;}
            }catch(_err){}
            if(navigator.onLine){
              try{
                const check=await fetch(mirror.href,{method:'GET',cache:'no-store',signal:AbortSignal.timeout(4500)});
                if(check.ok&&check.headers.get('content-type')?.includes('text/html')){
                  location.assign(mirror.href);return;
                }
              }catch(_err){}
            }
            location.assign(e.url);
          });
        }
      }
    }
    return a;
  });
  grid.replaceChildren(...tiles);
  updateGridLayout();
}
$('back-button').addEventListener('click',goHome);
window.addEventListener('popstate',render);
window.addEventListener('hashchange',render);
window.addEventListener('resize',updateGridLayout);
// 網路狀態變動時，更新消化網站的原站／已下載鏡像連結。
window.addEventListener('online',render);
window.addEventListener('offline',render);
$('install-help').addEventListener('click',()=>dialog.showModal());
$('close-install').addEventListener('click',()=>{dialog.close();applyPendingUpdate();});
$('done-install').addEventListener('click',()=>{dialog.close();applyPendingUpdate();});
dialog.addEventListener('click',e=>{if(e.target===dialog){dialog.close();applyPendingUpdate();}});
(async()=>{
  catalog=await getCatalog();render();
  if(location.protocol!=='file:'&&'caches' in window)refreshOfflineLocations();
  if(location.protocol==='https:'&&'serviceWorker' in navigator){
    navigator.serviceWorker.register('./sw.js',{updateViaCache:'none'}).catch(err=>console.warn('首頁快取未啟用',err));
  }
})();


// One probe per page entry: check the deployed build once on page entry, or on explicit user request.
// Never poll periodically, check on focus/online, or erase offline lesson data.
const updateCheckButton=$('update-check');
const updateStatus=$('update-status');
let updateToastTimer=null;
let updateCheckInFlight=null;
let pendingBuildId=null;
function showUpdateStatus(message,sticky=false){
 if(!updateStatus)return;
 updateStatus.textContent=message;
 updateStatus.hidden=false;
 if(updateToastTimer)clearTimeout(updateToastTimer);
 if(!sticky)updateToastTimer=setTimeout(()=>{updateStatus.hidden=true;},3500);
}
function onHomeAndIdle(){return !document.hidden&&!location.hash&&!dialog.open;}
function canReloadToBuild(buildId){
 try{return sessionStorage.getItem('gg-portal-reloaded-for')!==buildId;}
 catch{return true;}
}
function rememberReload(buildId){
 try{sessionStorage.setItem('gg-portal-reloaded-for',buildId);}catch(_err){}
}
async function applyPendingUpdate(){
 if(!pendingBuildId||!onHomeAndIdle())return;
 const rev=pendingBuildId;
 if(!canReloadToBuild(rev)){
  showUpdateStatus('新版已發布，請關閉網站後重新開啟',true);
  return;
 }
 pendingBuildId=null;
 rememberReload(rev);
 showUpdateStatus('發現新版，正在更新首頁…',true);
 if('serviceWorker' in navigator){
  try{
   const r=await navigator.serviceWorker.getRegistration();
   if(r)await Promise.race([r.update(),new Promise(resolve=>setTimeout(resolve,2500))]);
  }catch(_err){}
 }
 // A normal reload is sufficient: the new worker uses network-first for the shell.
 // If the previous worker still controls navigation, the changed worker can claim it.
 location.reload();
}
async function checkPortalVersion(manual=false){
 if(updateCheckInFlight)return updateCheckInFlight;
 updateCheckInFlight=(async()=>{
  if(location.protocol==='file:'){
   if(manual)showUpdateStatus('測試檔無法查詢正式版本');return;
  }
  if(!navigator.onLine){if(manual)showUpdateStatus('目前離線，繼續使用已下載版本');return;}
  // A raw, unprocessed build token means Pages was published without the correct builder.
  if(PORTAL_BUILD_ID.startsWith('__GG_'+'BUILD_ID__')){
   if(manual)showUpdateStatus('版本建置未完成，請確認 GitHub Actions');
   return;
  }
  if(manual){updateCheckButton.disabled=true;showUpdateStatus('正在檢查最新版…',true);}
  try{
   const url=new URL('./portal-version.json',SITE_ROOT);
   url.searchParams.set('check',String(Date.now()));
   const res=await fetch(url.href,{cache:'no-store'});
   if(!res.ok)throw new Error('HTTP '+res.status);
   const data=await res.json();
   if(typeof data.buildId!=='string'||!data.buildId||typeof data.version!=='string')throw new Error('版本資料無效');
   if(data.buildId!==PORTAL_BUILD_ID){
    pendingBuildId=data.buildId;
    if(onHomeAndIdle())await applyPendingUpdate();
    else showUpdateStatus('新版已就緒，返回首頁後會自動更新',true);
   }else if(manual)showUpdateStatus('已是最新版 v'+data.version);
  }catch(err){
   if(manual){
    const detail=String(err?.message||'');
    if(detail.includes('HTTP 404'))showUpdateStatus('版本檔尚未部署，請確認 GitHub Actions');
    else if(detail.includes('版本資料無效'))showUpdateStatus('版本資料格式異常，請重新部署');
    else showUpdateStatus('版本檢查失敗，請確認網站部署或網路');
   }
  }
  finally{if(updateCheckButton)updateCheckButton.disabled=false;}
 })();
 try{await updateCheckInFlight;}finally{updateCheckInFlight=null;}
}
if(updateCheckButton)updateCheckButton.addEventListener('click',()=>checkPortalVersion(true));
if(location.protocol!=='file:'){
 // Exactly one automatic version probe per page entry. Further probes require
 // the teacher to press the update button; focus, reconnect and time do not poll.
 window.addEventListener('load',()=>{setTimeout(()=>checkPortalVersion(false),800);});
 // When an update was already discovered inside a submenu/dialog, apply it once
 // the pupil is safely back on a visible, idle homepage (no further network probe).
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)applyPendingUpdate();});
 window.addEventListener('popstate',applyPendingUpdate);
 window.addEventListener('hashchange',applyPendingUpdate);
}
