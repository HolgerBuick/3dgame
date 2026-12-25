// The game as an app: service worker, pictures for offline use, automatic update, install.
import { t } from './i18n.js';

const $ = id => document.getElementById(id);
export const pageUrl = location.href.split('#')[0].split('?')[0];
export const saveData = () => !!(navigator.connection && navigator.connection.saveData);

// g: what it needs from the game (index.html)
export function initPwa(g){
const {toast, SCANS} = g;
let swReg = null;
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js', {updateViaCache:'none'}).then(r => swReg = r).catch(() => {});
// The scans are big (about 40 MB): an installed app fetches them for offline use by itself, in the browser only on request.
let offlineBusy = false;
async function offlineState(){                      // are all scans on the device?
  if (!('caches' in window)) return false;
  for (const k in SCANS) if (!(await caches.match(SCANS[k].file, {ignoreSearch:true}))) return false;
  return true;
}
async function offlineLabel(){ if (!offlineBusy) $('offlinetxt').textContent = t(await offlineState() ? 'All pictures work offline ✓' : 'Save all pictures for offline (40 MB)'); }
async function saveOffline(quiet){
  if (offlineBusy) return;
  const reg = await navigator.serviceWorker.ready; if (!reg.active) return;
  if (await offlineState()){ if (!quiet) toast(t('All pictures work offline ✓')); return; }
  const ch = new MessageChannel(); offlineBusy = true; if (!quiet) toast(t('Saving the pictures for offline use …'));
  ch.port1.onmessage = e => {
    const {done, total, end, failed} = e.data; $('offlinetxt').textContent = t('Saving … {k} of {n}', {k:done, n:total});
    if (end){ offlineBusy = false; offlineLabel(); if (!quiet) toast(t(failed ? 'Not all pictures could be saved – try again later' : 'All pictures work offline ✓')); }
  };
  reg.active.postMessage('scans', [ch.port2]);
}

// ---- automatic update: compare the page we are running with the one on the server ----
// The page we run is the copy stored by the service worker (or, without it, the first one we fetch).
const hashText = t => { let h = 2166136261; for (let i=0;i<t.length;i++){ h ^= t.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
const CODE_FILES = [pageUrl, new URL('js/consts.js', pageUrl).href, new URL('js/motifs.js', pageUrl).href, new URL('js/mathmotifs.js', pageUrl).href, new URL('js/scenes.js', pageUrl).href, new URL('js/scenes2.js', pageUrl).href, new URL('js/scenes3.js', pageUrl).href, new URL('js/scenes4.js', pageUrl).href, new URL('js/living.js', pageUrl).href, new URL('js/live.js', pageUrl).href, new URL('js/relief.js', pageUrl).href, new URL('js/mathmotifs2.js', pageUrl).href, new URL('js/mathmotifs3.js', pageUrl).href, new URL('js/generate.js', pageUrl).href, new URL('js/genworker.js', pageUrl).href, new URL('js/scanmesh.js', pageUrl).href, new URL('js/puzzle.js', pageUrl).href, new URL('js/sound.js', pageUrl).href, new URL('js/i18n.js', pageUrl).href, new URL('js/facts.js', pageUrl).href, new URL('js/album.js', pageUrl).href, new URL('js/photo.js', pageUrl).href, new URL('style.css', pageUrl).href, new URL('js/volume.js', pageUrl).href, new URL('js/tour.js', pageUrl).href, new URL('js/albumui.js', pageUrl).href, new URL('js/pwa.js', pageUrl).href];   // the game is more than one file: all of them count for updates
let runningHash = null, updateReady = false;
async function runningPageHash(){
  try { if ('caches' in window){
    let all = '';
    for (const u of CODE_FILES){ const r = await caches.match(u, {ignoreSearch:true}); if (!r) return null; all += await r.text(); }
    return hashText(all);
  } } catch {}
  return null;
}
function applyUpdate(){
  g.save();
  // keep the player's progress and settings across the reload
  try { sessionStorage.setItem('cubeswap-resume', JSON.stringify(g.settings())); } catch {}
  location.reload();
}
async function checkForUpdate(){
  if (!navigator.onLine || updateReady) return;
  try {
    if (swReg) swReg.update().catch(() => {});
    if (runningHash === null) runningHash = await runningPageHash();
    let all = '';
    for (const u of CODE_FILES){ const res = await fetch(u, {cache:'no-store'}); if (!res.ok) return; all += await res.text(); }
    const latest = hashText(all);
    if (runningHash === null){ runningHash = latest; return; }
    if (latest !== runningHash){
      updateReady = true;
      if (!g.inProgress()) applyUpdate();                         // nothing to lose: just load the new version
      else { $('update').hidden = false; toast(t('A new version is ready – tap ⟳ at the bottom (or it loads after this level)')); }
    }
  } catch {}
}
$('update').onclick = applyUpdate;
setTimeout(checkForUpdate, 4000);                                   // shortly after start
setInterval(checkForUpdate, 30*60*1000);                            // every 30 minutes
document.addEventListener('visibilitychange', () => { if (!document.hidden) checkForUpdate(); });   // app comes back to the front
addEventListener('online', checkForUpdate);
const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
const isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
let installEvt = null;
addEventListener('beforeinstallprompt', e => { e.preventDefault(); installEvt = e; if (!standalone) $('install').hidden = false; });
addEventListener('appinstalled', () => { $('install').hidden = true; toast(t('Installed – find Cube Swap on your home screen')); });
if (isIOS && !standalone) $('install').hidden = false;       // iOS has no install prompt: show how to do it
$('install').onclick = async () => {
  if (installEvt){ installEvt.prompt(); const r = await installEvt.userChoice; if (r.outcome === 'accepted') $('install').hidden = true; installEvt = null; }
  else $('ioshint').hidden = false;
};
if ('serviceWorker' in navigator){
  $('offline').hidden = false; $('offline').onclick = () => saveOffline();
  if (standalone && !saveData()) setTimeout(() => saveOffline(true), 9000);
  addEventListener('appinstalled', () => saveOffline(true));
}
$('ioshintclose').onclick = () => { $('ioshint').hidden = true; };

return {offlineLabel, checkForUpdate, get updateReady(){ return updateReady; }};
}
