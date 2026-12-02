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
const PORTAL_VERSION='5.3.11';
const fallbackData={"version":"5.3.11","title":"剛剛の數位小教室","topics":[{"id":"plant","name":"植物","children":[{"id":"plant-classification","name":"分類","url":"https://pipipopo7410.github.io/Plant-Classification/"},{"id":"plant-physiology","name":"運輸與光合","url":"https://pipipopo7410.github.io/Plant-2-Physiology/"},{"id":"plant-reproduction","name":"生殖與遺傳","url":"https://pipipopo7410.github.io/Plant-Reproduction/"}]},{"id":"nutrition","name":"養分","children":[{"id":"digestion-simulator","name":"人體消化","url":"https://pipipopo7410.github.io/Digestion-Simulator/"},{"id":"enzyme","name":"酵素","url":"https://pipipopo7410.github.io/Enzyme-PhET/"}]},{"id":"circulation","name":"循環","children":[{"id":"circulation-2d","name":"2D 血液循環","url":"https://pipipopo7410.github.io/Circulation-2D/"},{"id":"circulation-3d-new","name":"3D 血液循環","url":"https://pipipopo7410.github.io/Circulation-3D/"}]},{"id":"nervous-topic","name":"神經","children":[{"id":"nervous","name":"字卡","url":"https://pipipopo7410.github.io/Nervous-WordCards/"},{"id":"nervous-3d","name":"3D","url":"https://pipipopo7410.github.io/Nervous-3D/"}]},{"id":"glucose","name":"血糖","url":"https://pipipopo7410.github.io/Glucose-WordCards/"},{"id":"ammonia","name":"排氨","url":"https://pipipopo7410.github.io/Ammonia-WordCards/"},{"id":"reproduction","name":"生殖","url":"https://pipipopo7410.github.io/Chromosome-Counting/"},{"id":"genetics","name":"遺傳","url":"https://pipipopo7410.github.io/Genetics-Monsters/"},{"id":"taxonomy","name":"分類","children":[{"id":"taxonomy-1","name":"整體複習","url":"https://pipipopo7410.github.io/Taxonomy-Key/","entry":{"type":"taxonomy","stage":1},"checkFiles":["https://pipipopo7410.github.io/Taxonomy-Key/stage1.html"]},{"id":"taxonomy-2","name":"單一生物特徵","url":"https://pipipopo7410.github.io/Taxonomy-Key/","entry":{"type":"taxonomy","stage":2},"checkFiles":["https://pipipopo7410.github.io/Taxonomy-Key/stage2.html"]},{"id":"taxonomy-3","name":"分類判斷","url":"https://pipipopo7410.github.io/Taxonomy-Key/","entry":{"type":"taxonomy","stage":3},"checkFiles":["https://pipipopo7410.github.io/Taxonomy-Key/stage3.html"]},{"id":"taxonomy-4","name":"檢索表練習","url":"https://pipipopo7410.github.io/Taxonomy-Key/","entry":{"type":"taxonomy","stage":4},"checkFiles":["https://pipipopo7410.github.io/Taxonomy-Key/stage4.html"]}]},{"id":"ecology-mark-recapture","name":"捉放法","url":"https://pipipopo7410.github.io/Ecology-MarkRecapture/"},{"id":"bio-pk","name":"雙人 PK","url":"https://pipipopo7410.github.io/Bio-PK/","style":"gray"},{"id":"external-human-atlas","name":"3D 人體","url":"https://human-atlas-2s7.pages.dev/","external":true,"credit":"undergravity","repo":"https://github.com/undergravity/human-atlas"},{"id":"external-bioscape","name":"3D 細胞","url":"https://sldyns.github.io/bioscape/#/","external":true,"credit":"Kun Qian（錢坤）","repo":"https://github.com/sldyns/bioscape"}]};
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
function sectionTopic(){const m=location.hash.match(/^#\/([a-zA-Z0-9_-]+)$/);return m?catalog.find(t=>t.id===m[1]&&t.children):null;}
function destination(e){
  const id=e.entry?.type==='taxonomy'?'taxonomy':e.id;
  const local=cachedModules.has(id);
  if(e.entry?.type==='taxonomy')return `./taxonomy.html?stage=${e.entry.stage}${local?'&local=1':''}`;
  // 捉放法鏡像可能因建置失敗而不存在；由 click handler 驗證後才使用。
  if(e.id==='ecology-mark-recapture')return e.url;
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
function goHome(){if(location.hash){history.pushState(null,'',location.pathname+location.search);render();applyPendingUpdate();}}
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
function render(){
  const current=sectionTopic(),entries=current?current.children:catalog;
  section.hidden=!current;
  if(current)sectionName.textContent=current.name;
  grid.classList.toggle('children',!!current);
  const offset=current?catalog.findIndex(t=>t.id===current.id)*2:0;
  const tiles=entries.map((e,i)=>{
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
      else a.style.backgroundColor=e.id==='ecology-mark-recapture'?'#E8F2DF':palette[(i+offset)%palette.length];
      const title=document.createElement('span');title.textContent=e.name;a.append(title);
      if(e.children){a.href='#/'+e.id;a.addEventListener('click',evt=>{evt.preventDefault();history.pushState(null,'',a.getAttribute('href'));render();});}
      else {
        a.href=destination(e);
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


// v5.3.8: check the deployed build once on page entry, or on explicit user request.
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
  if(PORTAL_BUILD_ID==='__GG_BUILD_ID__'){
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
