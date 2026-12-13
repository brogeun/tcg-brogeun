// Absolute site root also works when the game is mounted below a subdirectory.
export const packRoot = new URL('../', import.meta.url);
const hashPattern = /^[0-9a-f]{64}$/;
const encoder = new TextEncoder();

export function packLocations(root = packRoot) {
  const key = tail => new URL('__johto_pack__/' + tail, root).href;
  return {
    content: 'johto-content-v1:' + root.href,
    state: 'johto-install-v1:' + root.href,
    blob: hash => key('blob/' + hash),
    ready: version => key('ready/' + version),
    handoff: clientId => key('handoff/' + clientId),
    manifest: key('manifest'),
  };
}

async function digestHex(bytes) {
  const hash = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(hash), n => n.toString(16).padStart(2, '0')).join('');
}

export async function checkPackManifest(value) {
  if (!value || !hashPattern.test(value.version) || !Array.isArray(value.files) || !value.files.length) {
    throw Error('성도 파일 목록이 올바르지 않습니다.');
  }
  const paths = new Set();
  let previous = '';
  let totalBytes = 0;
  for (const file of value.files) {
    const path = file?.path;
    if (typeof path !== 'string' || path <= previous || /[\\%:#?\x00-\x1f]/.test(path) ||
        path.split('/').some(part => !part || part === '.' || part === '..') ||
        !Number.isSafeInteger(file.bytes) || file.bytes < 0 || !hashPattern.test(file.sha256)) {
      throw Error('성도 파일 목록에 잘못된 항목이 있습니다.');
    }
    previous = path;
    paths.add(path);
    totalBytes += file.bytes;
  }
  const inventory = value.files.map(file => file.sha256 + ' ' + file.bytes + ' ' + file.path + '\n').join('');
  if (!Number.isSafeInteger(totalBytes) || !paths.has('johto/index.html') ||
      await digestHex(encoder.encode(inventory)) !== value.version) {
    throw Error('성도 파일 목록의 버전을 확인할 수 없습니다.');
  }
  return {version: value.version, files: value.files, totalBytes};
}

export async function validatedBytes(response, file) {
  if (!response?.ok || response.status !== 200) return null;
  const bytes = await response.arrayBuffer();
  if (bytes.byteLength !== file.bytes || await digestHex(bytes) !== file.sha256) return null;
  return bytes;
}

// Store decoded bytes without the transfer's Content-Encoding or Vary headers.
export function assetResponse(bytes, type, path) {
  const extension = path.split('.').at(-1).toLowerCase();
  const types = {html:'text/html; charset=utf-8',js:'text/javascript',mjs:'text/javascript',json:'application/json',
    css:'text/css',png:'image/png',jpg:'image/jpeg',webp:'image/webp',svg:'image/svg+xml',woff2:'font/woff2'};
  return new Response(bytes, {headers:{'Content-Type': types[extension] || type || 'application/octet-stream'}});
}

export async function fetchPackAsset(file, {root, content, locations, request, signal}) {
  const options = {cache:'no-store', credentials:'same-origin', signal, headers:{'X-Johto-Pack-Source':'origin'}};
  let response = await request(new URL(file.path, root), options);
  let bytes = await validatedBytes(response, file);
  // Pages can append analytics to HTML at the edge. Its binary copy must still
  // match the very same manifest entry before it can enter the offline cache.
  if (!bytes && response.status === 200 && file.path.endsWith('.html')) {
    response = await request(new URL(file.path + '.bin', root), options);
    bytes = await validatedBytes(response, file);
  }
  if (!bytes) {
    const error = Error('성도 파일 확인 실패 · ' + file.path + '. 다시 시도하면 이 파일부터 복구합니다.');
    if ([200, 404, 410].includes(response.status)) error.code = 'JOHTO_PACK_SOURCE_CHANGED';
    throw error;
  }
  signal?.throwIfAborted();
  const asset = assetResponse(bytes, response.headers.get('Content-Type'), file.path);
  await content.put(locations.blob(file.sha256), asset.clone());
  return asset;
}

// The deployment builder and browser derive the same order and byte ranges
// from the verified inventory. No bundle index or additional startup fetch.
export function johtoBundleGroups(entries, version) {
  const groups = [];
  let group;
  for (const file of entries) {
    if (!group || group.bytes + file.bytes > 960 * 1024) {
      group = {path:'johto/bundles/' + version + '-' + groups.length + '.bin', bytes:0, files:[]};
      groups.push(group);
    }
    group.files.push(file);
    group.bytes += file.bytes;
  }
  return groups.filter(item => item.files.length >= 3);
}

async function readBundle(group, root, request, signal) {
  const response = await request(new URL(group.path, root), {
    cache:'no-store', credentials:'same-origin', signal, headers:{'X-Johto-Pack-Source':'origin'}
  });
  if (response.status !== 200 || !response.body) return null;
  // Limit decoded data to the exact expected size even if a mirror returns
  // unrelated or malformed bytes. Each slice is also verified independently.
  const output = new Uint8Array(group.bytes);
  const reader = response.body.pipeThrough(new DecompressionStream('gzip')).getReader();
  let cursor = 0;
  try {
    while (true) {
      signal.throwIfAborted();
      const {done,value} = await reader.read();
      if (done) return cursor === group.bytes ? output : null;
      if (cursor + value.length > output.length) return null;
      output.set(value,cursor);
      cursor += value.length;
    }
  } finally { await reader.cancel().catch(()=>{}); }
}


async function activateWorker(root, signal) {
  signal?.throwIfAborted();
  if (!globalThis.navigator?.serviceWorker) throw Error('성도 파일을 보관할 수 없습니다. HTTPS로 게임을 열어 주세요.');
  const scope = root.href;
  const script = new URL('johto-pack-sw.js', root);
  const existing = await navigator.serviceWorker.getRegistration(scope);
  const registered = existing?.active || existing?.waiting || existing?.installing;
  if (existing?.scope === scope && registered && registered.scriptURL !== script.href) {
    throw Error('게임의 오프라인 저장 서비스가 이미 연결되어 있습니다. 다운로드 연결을 확인해 주세요.');
  }
  const registration = existing?.scope === scope && existing.active?.scriptURL === script.href ? existing :
    await navigator.serviceWorker.register(script, {scope, type:'module', updateViaCache:'none'});
  if (registration.active?.state === 'activated') return;
  const worker = registration.installing || registration.waiting || registration.active;
  if (!worker) throw Error('성도 다운로드 준비를 다시 시도해 주세요.');
  await new Promise((resolve, reject) => {
    const finish = error => {
      clearTimeout(timer);
      worker.removeEventListener('statechange', changed);
      signal?.removeEventListener('abort', aborted);
      if (error) reject(error); else resolve();
    };
    const changed = () => {
      if (worker.state === 'activated') finish();
      if (worker.state === 'redundant') finish(Error('성도 다운로드 준비에 실패했습니다.'));
    };
    const aborted = () => finish(signal.reason);
    const timer = setTimeout(() => finish(Error('성도 다운로드 준비 시간이 초과되었습니다. 다시 시도해 주세요.')), 30000);
    worker.addEventListener('statechange', changed);
    signal?.addEventListener('abort', aborted, {once:true});
    if (signal?.aborted) aborted(); else changed();
  });
}

async function pinDepartureClient(root, version) {
  const service = globalThis.navigator?.serviceWorker;
  if (!service) throw Error('오프라인 출항 연결을 확인해 주세요.');
  const script = new URL('johto-pack-sw.js', root).href;
  if (service.controller?.scriptURL !== script) {
    await new Promise((resolve, reject) => {
      const done = () => {
        if (service.controller?.scriptURL !== script) return;
        clearTimeout(timer); service.removeEventListener('controllerchange', done); resolve();
      };
      const timer = setTimeout(() => {
        service.removeEventListener('controllerchange', done);
        reject(Error('파일은 보관되었습니다. 게임을 다시 열어 출항해 주세요.'));
      }, 10000);
      service.addEventListener('controllerchange', done); done();
    });
  }
  await new Promise((resolve, reject) => {
    const channel = new MessageChannel();
    const finish = ok => {
      clearTimeout(timer); channel.port1.close();
      if (ok) resolve(); else reject(Error('출항 파일 연결을 다시 시도해 주세요.'));
    };
    const timer = setTimeout(() => finish(false), 20000);
    channel.port1.onmessage = event => finish(event.data?.ready === true);
    try { service.controller.postMessage({type:'JOHTO_BIND_DEPARTURE', version}, [channel.port2]); }
    catch { finish(false); }
  });
}

export function createJohtoPack({root = packRoot, storage = globalThis.caches,
  request = globalThis.fetch, activate = activateWorker, pin = pinDepartureClient, locks = globalThis.navigator?.locks} = {}) {
  const locations = packLocations(root);
  async function openCaches() {
    if (!storage || !crypto.subtle) throw Error('이 환경에서는 성도 파일을 안전하게 보관할 수 없습니다.');
    return Promise.all([storage.open(locations.content), storage.open(locations.state)]);
  }
  async function plan({signal, verify = false, version} = {}) {
    const [content, state] = await openCaches();
    let manifest;
    if (hashPattern.test(version || '')) {
      const committed = await state.match(locations.ready(version));
      if (committed) {
        try {
          const pinned = await checkPackManifest(await committed.json());
          if (pinned.version === version) manifest = pinned;
        } catch { /* The online inventory can repair damaged metadata. */ }
      }
    }
    if (!manifest) {
      const saved = await state.match(locations.manifest);
      let response;
      try {
        response = await request(new URL('johto/pack-manifest.json', root), {cache:'no-store', signal});
        if (!response.ok) throw Error('성도 파일 목록을 불러오지 못했습니다.');
      } catch (error) {
        if (!saved || signal?.aborted) throw error;
        response = saved;
      }
      manifest = await checkPackManifest(await response.json());
      if (response !== saved) await state.put(locations.manifest, Response.json(manifest));
    }
    const present = new Set((await content.keys()).map(entry => entry.url));
    const missing = new Set();
    let downloadBytes = 0;
    for (const file of manifest.files) {
      signal?.throwIfAborted();
      const key = locations.blob(file.sha256);
      let available = present.has(key);
      if (available && verify) {
        try { available = !!await validatedBytes(await content.match(key), file); } catch { available = false; }
      }
      if (!available && !missing.has(file.sha256)) {
        missing.add(file.sha256);
        downloadBytes += file.bytes;
      }
    }
    return {manifest, version:manifest.version, totalBytes:manifest.totalBytes, downloadBytes};
  }
  async function install({manifest: supplied, onProgress = () => {}, signal, allowDownload = true} = {}) {
    const manifest = supplied ? await checkPackManifest(supplied) : (await plan({signal})).manifest;
    const run = async () => {
      signal?.throwIfAborted();
      const [content, state] = await openCaches();
      // Registration is retained by the browser. An existing activated worker
      // can serve a verified pack even when its script cannot be fetched again.
      await activate(root, signal);
      const entries = [...new Map(manifest.files.map(file => [file.sha256, file])).values()];
      const totalBytes = entries.reduce((n, file) => n + file.bytes, 0);
      let next = 0, completedBytes = 0, completedFiles = 0, failure;
      const stop = new AbortController();
      const cancel = () => stop.abort(signal.reason);
      signal?.addEventListener('abort', cancel, {once:true});
      if (signal?.aborted) cancel();
      const progress = phase => onProgress({phase, completedBytes, totalBytes, completedFiles, totalFiles:entries.length});
      const present = new Set((await content.keys()).map(entry => entry.url));
      const pending = new Set(entries);
      const completed = (file, phase) => {
        completedBytes += file.bytes;
        completedFiles++;
        progress(phase);
      };
      // Never request content while inspecting a gate or auto-resuming. Small
      // repairs and partially installed groups use only the missing files.
      async function receiveBundles() {
        if (!allowDownload || typeof globalThis.DecompressionStream !== 'function' || entries.length < 32) return;
        const groups = johtoBundleGroups(entries, manifest.version).filter(group =>
          group.files.every(file => !present.has(locations.blob(file.sha256))));
        if (groups.reduce((sum,g)=>sum+g.files.length,0) < 32) return;
        let cursor = 0, unavailable = false;
        async function receive() {
          while (!unavailable && cursor < groups.length) {
            stop.signal.throwIfAborted();
            const group = groups[cursor++];
            let data;
            try { data = await readBundle(group,root,request,stop.signal); }
            catch { stop.signal.throwIfAborted(); }
            // A previous deployment or unsupported decoder can serve the
            // original assets instead. Do not probe every missing bundle.
            if (!data) { unavailable = true; return; }
            let offset = 0;
            for (let i = 0; i < group.files.length; i += 4) {
              stop.signal.throwIfAborted();
              const writes = group.files.slice(i,i+4).map(async file => {
                const bytes = data.subarray(offset,offset + file.bytes);
                offset += file.bytes;
                if (await digestHex(bytes) !== file.sha256) return;
                stop.signal.throwIfAborted();
                await content.put(locations.blob(file.sha256), assetResponse(bytes,null,file.path));
                pending.delete(file);
                completed(file,'download');
              });
              const failed = (await Promise.allSettled(writes)).find(row=>row.status==='rejected');
              if (failed) throw failed.reason;
            }
          }
        }
        // At most two decoded chunks and eight concurrent cache writes on mobile.
        await Promise.all([receive(),receive()].map(job => job.catch(error=>{
          if (!failure) failure = error;
          stop.abort(error);
        })));
      }
      let remaining;

      async function worker() {
        try {
          while (next < remaining.length) {
            stop.signal.throwIfAborted();
            const file = remaining[next++];
            const key = locations.blob(file.sha256);
            const local = present.has(key) ? await content.match(key) : undefined;
            let bytes;
            if (local) {
              try { bytes = await validatedBytes(local, file); } catch { /* Repair unreadable cached bytes. */ }
            }
            if (!bytes) {
              if (!allowDownload) {
                if (local) await content.delete(key);
                const error = Error('일부 성도 파일을 다시 받아야 합니다.');
                error.code = 'JOHTO_PACK_REPAIR_REQUIRED';
                throw error;
              }
              await fetchPackAsset(file, {root, locations, content, request, signal:stop.signal});
            }
            completed(file,bytes ? 'verify' : 'download');
          }
        } catch (error) {
          if (!failure) failure = error;
          stop.abort(error);
        }
      }
      try {
        progress('verify');
        await receiveBundles();
        if (failure) throw failure;
        remaining = [...pending];
        await Promise.all(Array.from({length:Math.min(8, remaining.length)}, worker));
        if (failure) throw failure;
        stop.signal.throwIfAborted();
        const confirmed = new Set((await content.keys()).map(entry => entry.url));
        if (entries.some(file => !confirmed.has(locations.blob(file.sha256)))) {
          const error = Error('보관한 성도 파일 일부가 사라졌습니다. 남은 파일을 이어받아 주세요.');
          error.code = 'JOHTO_PACK_REPAIR_REQUIRED';
          throw error;
        }
        // Per-version immutable commit. Interruptions leave reusable blobs
        // but cannot create a partly installed, authoritative inventory.
        await state.put(locations.ready(manifest.version), Response.json(manifest));
        await pin(root, manifest.version);
        progress('ready');
        return {version:manifest.version, totalBytes:manifest.totalBytes};
      } finally { signal?.removeEventListener('abort', cancel); }
    };
    try {
      return locks ? await locks.request('johto-install:' + root.href, {signal}, run) : await run();
    } catch (error) {
      if (error?.name === 'QuotaExceededError') throw Error('성도 파일을 보관할 공간이 부족합니다. 공간을 확보하고 이어받아 주세요.', {cause:error});
      throw error;
    }
  }
  return {plan, install};
}

export const getJohtoPackPlan = options => createJohtoPack().plan(options);
export const installJohtoPack = options => createJohtoPack().install(options);

export async function requireJohtoPackControl(version) {
  if (!hashPattern.test(version) || globalThis.navigator?.serviceWorker?.controller?.scriptURL !== new URL('johto-pack-sw.js', packRoot).href) {
    throw Error('성도 파일 연결을 복구하려면 선착장에서 다시 입장해 주세요.');
  }
  const locations = packLocations();
  const record = await (await caches.open(locations.state)).match(locations.ready(version));
  if (!record || (await checkPackManifest(await record.json())).version !== version) {
    throw Error('성도 파일 기록을 복구하려면 선착장으로 돌아가 주세요.');
  }
}
