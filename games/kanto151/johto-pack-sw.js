import {packRoot, packLocations, checkPackManifest, validatedBytes, assetResponse, fetchPackAsset} from './src/johto-pack.mjs';

const locations = packLocations(packRoot);
const inventories = new Map();
const inflight = new Map();
const handoffs = new Map();
const hex = /^[0-9a-f]{64}$/;
const entry = new URL('johto/', packRoot);

self.addEventListener('install', event => event.waitUntil(self.skipWaiting()));
self.addEventListener('activate', event => event.waitUntil(self.clients.claim()));

// Before navigation the harbor itself must be able to import the verified
// campaign/save modules with the network offline. Bind only this client.
self.addEventListener('message', event => {
  const version = event.data?.version;
  const client = event.source;
  if (event.data?.type !== 'JOHTO_BIND_DEPARTURE' || !hex.test(version || '') ||
      !client?.id || client.type !== 'window' || !event.ports[0]) return;
  event.waitUntil((async () => {
    try {
      if (!await inventory(version)) throw Error('missing');
      const binding = {version, expires:Date.now() + 180000};
      const state = await caches.open(locations.state);
      await state.put(locations.handoff(client.id), Response.json(binding));
      handoffs.set(client.id, binding);
      event.ports[0].postMessage({ready:true});
      const active = new Set((await self.clients.matchAll({type:'window'})).map(page => locations.handoff(page.id)));
      const old = (await state.keys()).filter(key => key.url.startsWith(locations.handoff('')) && !active.has(key.url));
      await Promise.all(old.map(key => state.delete(key)));
    } catch { event.ports[0].postMessage({ready:false}); }
  })());
});

async function handoffVersion(id) {
  if (!id) return null;
  if (!handoffs.has(id)) {
    const found = await (await caches.open(locations.state)).match(locations.handoff(id));
    handoffs.set(id, found ? await found.json() : null);
  }
  const bound = handoffs.get(id);
  return bound?.expires > Date.now() ? bound.version : null;
}

function clientVersion(url) {
  const target = new URL(url);
  if (target.origin !== entry.origin || !target.pathname.startsWith(entry.pathname)) return null;
  const version = target.searchParams.get('pack');
  return hex.test(version || '') ? version : null;
}

async function inventory(version) {
  if (inventories.has(version)) return inventories.get(version);
  const response = await (await caches.open(locations.state)).match(locations.ready(version));
  if (!response) return null;
  const manifest = await checkPackManifest(await response.json());
  if (manifest.version !== version) return null;
  const paths = new Map(manifest.files.map(file => [new URL(file.path, packRoot).pathname, file]));
  inventories.set(version, paths);
  return paths;
}

function recovery() {
  return new Response('<!doctype html><html lang="ko"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">' +
    '<title>성도 파일 복구</title><main><h1>성도 파일을 확인해 주세요</h1><p>인터넷에 연결한 후 선착장에서 파일을 복구하면 저장한 탐험을 이어갈 수 있어요.</p>' +
    '<a href="' + new URL('index.html', packRoot).href + '">게임으로 돌아가기</a></main></html>',
    {status:503, headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'}});
}

async function homeNavigation(request) {
  try {
    return await fetch(request);
  } catch (error) {
    const state = await caches.open(locations.state);
    const prefix = locations.ready('');
    const versions = (await state.keys()).map(key => key.url).filter(url => url.startsWith(prefix))
      .map(url => url.slice(prefix.length)).filter(version => hex.test(version)).reverse();
    for (const version of versions) {
      try { if (!await inventory(version)) continue; } catch { continue; }
      // Only use this installed version to load the profile reader. The
      // actual voyage must use the version recorded for the current player.
      return new Response('<!doctype html><html lang="ko"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">' +
        '<title>탐험 이어하기</title><main><h1>오프라인 탐험</h1><p id="status">저장한 탐험을 확인하고 있어요.</p>' +
        '<a id="resume" hidden>성도 기록 이어하기</a></main><script type="module">' +
        'const status=document.querySelector("#status"),link=document.querySelector("#resume");try{' +
        'await new Promise((resolve,reject)=>{const ch=new MessageChannel(),timer=setTimeout(reject,15000);' +
        'ch.port1.onmessage=e=>{clearTimeout(timer);ch.port1.close();e.data?.ready?resolve():reject()};' +
        'navigator.serviceWorker.controller.postMessage({type:"JOHTO_BIND_DEPARTURE",version:' + JSON.stringify(version) + '},[ch.port2])});' +
        'const mod=await import("./src/johto-voyage.mjs"),selected=mod.getSavedJohtoPackVersion();' +
        'if(!selected||!' + JSON.stringify(versions) + '.includes(selected))throw Error();' +
        'link.href="./johto/index.html?voyage=1&pack="+selected;link.hidden=false;status.textContent="마지막으로 저장한 성도에서 이어갈 수 있어요.";' +
        '}catch{status.textContent="인터넷에 연결한 뒤 게임에서 탐험 기록을 확인해 주세요."}</script></html>',
        {headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'}});
    }
    throw error;
  }
}

async function signalRepair(event) {
  const client = event.clientId && await self.clients.get(event.clientId);
  if (client) client.postMessage({type:'JOHTO_PACK_RECOVERY_REQUIRED'});
  return Response.error();
}

async function readAsset(file) {
  const content = await caches.open(locations.content);
  const local = await content.match(locations.blob(file.sha256));
  if (local) {
    let bytes;
    try { bytes = await validatedBytes(local, file); } catch { /* Repair an unreadable entry. */ }
    if (bytes) return assetResponse(bytes, local.headers.get('Content-Type'), file.path);
  }
  // Files can be evicted independently after a successful boarding. Never
  // substitute newer, unverified network bytes for this page's pinned version.
  return fetchPackAsset(file, {root:packRoot, content, locations, request:fetch});
}

async function serve(event, pathname) {
  const {request} = event;
  const navigation = request.mode === 'navigate';
  const version = navigation ? clientVersion(request.url) :
    event.clientId ? clientVersion((await self.clients.get(event.clientId))?.url || packRoot.href) || await handoffVersion(event.clientId) : null;
  if (!version) return fetch(request);
  try {
    const files = await inventory(version);
    if (!files) return navigation ? recovery() : signalRepair(event);
    const file = files.get(pathname === entry.pathname ? entry.pathname + 'index.html' : pathname);
    if (!file) return fetch(request);
    const key = version + ':' + file.path;
    if (!inflight.has(key)) inflight.set(key, readAsset(file).finally(() => inflight.delete(key)));
    const asset = (await inflight.get(key)).clone();
    const range = request.headers.get('range');
    if (!range) return asset;
    const parts = /^bytes=(\d+)-(\d*)$/.exec(range);
    if (!parts) return asset;
    const start = Number(parts[1]), end = parts[2] ? Math.min(Number(parts[2]), file.bytes - 1) : file.bytes - 1;
    if (start > end) return new Response(null, {status:416, headers:{'Content-Range':'bytes */' + file.bytes}});
    return new Response((await asset.arrayBuffer()).slice(start, end + 1), {
      status:206, headers:{'Content-Type':asset.headers.get('Content-Type'),'Content-Range':'bytes '+start+'-'+end+'/'+file.bytes,
        'Accept-Ranges':'bytes','Content-Length':String(end-start+1)},
    });
  } catch {
    return navigation ? recovery() : signalRepair(event);
  }
}

self.addEventListener('fetch', event => {
  const url = new URL(event.request.url);
  if (event.request.method !== 'GET' || url.origin !== packRoot.origin || !url.pathname.startsWith(packRoot.pathname)) return;
  if (event.request.headers.get('X-Johto-Pack-Source') === 'origin') return;
  if (event.request.mode === 'navigate') {
    if (url.pathname === packRoot.pathname || url.pathname === new URL('index.html', packRoot).pathname) {
      event.respondWith(homeNavigation(event.request));
      return;
    }
    if (!clientVersion(url.href)) return;
  }
  event.respondWith(serve(event, url.pathname));
});
