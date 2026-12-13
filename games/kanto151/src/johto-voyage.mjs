import {loadSave,SAVE_KEY,LEGACY_SAVE_KEY} from './core.mjs';
import {ACCOUNT_SAVE_META_KEY} from './account-save.mjs';

const base = 'tcghub:kanto151:johto:v1:';
const validVersion = /^[a-f0-9]{64}$/;
const profileKeys = new Set([null,SAVE_KEY,SAVE_KEY+':backup',LEGACY_SAVE_KEY,LEGACY_SAVE_KEY+':backup',ACCOUNT_SAVE_META_KEY]);

function profileFor(kanto, storage) {
  const uid = kanto?.collection?.[0]?.uid;
  if (typeof uid !== 'string' || !/^[a-zA-Z0-9_.-]{1,80}$/.test(uid)) throw Error('관동 탐험에서 저장한 동료를 찾지 못했어요.');
  const raw = storage.getItem(ACCOUNT_SAVE_META_KEY);
  const meta = raw === null ? null : JSON.parse(raw);
  if (raw !== null && !(meta?.schema === 1 && (meta.ownerUserId === null || typeof meta.ownerUserId === 'string'))) {
    throw Error('관동에서 이 기기의 계정 연결을 확인해 주세요.');
  }
  const account = meta?.ownerUserId == null ? 'device' : 'account-' + encodeURIComponent(meta.ownerUserId);
  return {uid, prefix:base + account + ':' + uid + ':'};
}

export function hasJohtoVoyage(kanto, storage=globalThis.localStorage) {
  if (!kanto?.collection?.length) return false;
  const {prefix} = profileFor(kanto, storage);
  return storage.getItem(prefix+'state') !== null || storage.getItem(prefix+'backup') !== null;
}

export function getJohtoVoyageVersion(kanto, storage=globalThis.localStorage) {
  if (!kanto?.collection?.length) return null;
  const {prefix,uid} = profileFor(kanto,storage);
  for (const key of ['state','backup']) {
    try {
      const envelope = JSON.parse(storage.getItem(prefix+key));
      if (envelope?.format !== 'kanto151-johto-development') continue;
      const expedition = verifyOwner(envelope.expedition,uid);
      if (validVersion.test(expedition.voyagePackVersion)) return expedition.voyagePackVersion;
    } catch { /* A valid backup may still contain the committed version. */ }
  }
  return null;
}

function storageFor(storage, prefix, codec, canWrite=()=>true) {
  const keyFor = key => prefix + (key === codec.DEVELOPMENT_STORAGE_KEY ? 'state' :
    key === codec.DEVELOPMENT_BACKUP_KEY ? 'backup' : 'extra:'+key);
  function writable() {
    if (!canWrite()) throw Error('이 탐험의 저장 연결이 종료됐어요. 첫 화면에서 다시 이어가 주세요.');
  }
  return {
    getItem(key) { return storage.getItem(keyFor(key)); },
    setItem(key, value) { writable(); storage.setItem(keyFor(key), value); },
    removeItem(key) { writable(); storage.removeItem(keyFor(key)); },
    matchesEvent(key, ledger) { return typeof key === 'string' && key.startsWith(keyFor(ledger)); },
  };
}

function verifyOwner(expedition, uid) {
  if (expedition?.preview !== false || expedition.kantoSnapshot?.collection?.[0]?.uid !== uid) {
    throw Error('이 관동 탐험과 성도 기록의 주인이 일치하지 않아요. 저장은 그대로 보관됩니다.');
  }
  return expedition;
}

function seedVoyageBackup(records, codec, uid) {
  // A second full write can exceed quota after the primary was committed.
  // Departure remains successful; a subsequent boarding retries a missing copy.
  try {
    const backupKey = codec.DEVELOPMENT_BACKUP_KEY;
    if (records.getItem(backupKey) !== null) return;
    const primary = records.getItem(codec.DEVELOPMENT_STORAGE_KEY);
    if (primary === null) return;
    verifyOwner(codec.loadDevelopmentExpedition(records),uid);
    records.setItem(backupKey,primary);
    if (records.getItem(backupKey) !== primary) records.removeItem(backupKey);
  } catch { /* Keep the verified primary and the original Kanto save. */ }
}

function browserLocks(locks) {
  if (!locks?.request) throw Error('이 브라우저에서는 다른 탭과 안전하게 기록을 나눌 수 없어요. 최신 브라우저에서 다시 열어 주세요.');
  return locks;
}

function savedProfile(storage) {
  const kanto = loadSave(storage);
  if (!kanto?.starter) throw Error('관동 선착장에서 먼저 탐험을 저장해 주세요.');
  return {kanto, ...profileFor(kanto, storage)};
}

export function getSavedJohtoPackVersion(storage=globalThis.localStorage) {
  const kanto = loadSave(storage);
  return kanto?.starter ? getJohtoVoyageVersion(kanto,storage) : null;
}

// The first valid state IS the departure. There is no second flag to write
// before or after it, and a repeated click never rebuilds an existing roster.
export async function commitJohtoVoyage(kanto, version, storage=globalThis.localStorage, {resumeOnly=false,locks=globalThis.navigator?.locks}={}) {
  if (!validVersion.test(version)) throw Error('확인된 성도 콘텐츠 버전이 필요해요.');
  const {prefix,uid} = profileFor(kanto, storage);
  const codec = await import('../johto/src/development-storage.mjs');
  const {createExpedition} = await import('../johto/src/campaign.mjs');
  const manager = browserLocks(locks);
  return manager.request(prefix+'departure', async () => {
    const current = savedProfile(storage);
    if (prefix !== current.prefix) throw Error('관동 탐험이 바뀌었어요. 현재 선착장에서 다시 출항해 주세요.');
    const records = storageFor(storage,prefix,codec);
    const previous = codec.loadDevelopmentExpedition(records);
    if (!previous && resumeOnly) throw Error('이 기기에 이어갈 성도 기록이 없어요. 관동 선착장에서 확인해 주세요.');
    if (previous) verifyOwner(previous,uid);
    const versionChanged = previous?.voyagePackVersion !== version;
    if (versionChanged || records.getItem(codec.DEVELOPMENT_BACKUP_KEY) === null) {
      await manager.request(prefix+'play',{ifAvailable:true}, async lock => {
        if (!lock) {
          if (versionChanged) throw Error('다른 탭에서 성도 탐험을 마친 뒤 다시 출항해 주세요.');
          return;
        }
        const latest = savedProfile(storage);
        if (prefix !== latest.prefix) throw Error('현재 관동 기록을 다시 확인해 주세요.');
        const existing = codec.loadDevelopmentExpedition(records);
        if (!existing && (previous || resumeOnly)) throw Error('이어갈 성도 기록이 사라졌어요. 관동 선착장에서 확인해 주세요.');
        const next = existing ? verifyOwner(existing,uid) : createExpedition(latest.kanto);
        if (next.voyagePackVersion !== version) {
          next.voyagePackVersion = version;
          codec.storeDevelopmentExpedition(next,records);
        }
        seedVoyageBackup(records,codec,uid);
      });
    }
    const url = new URL('../johto/index.html',import.meta.url);
    url.searchParams.set('pack',version);
    url.searchParams.set('voyage','1');
    return {url,resumed:!!previous};
  });
}

// The game writes some last-minute progress synchronously on pagehide. Keep
// its writer exclusive for the page lifetime; a terminated tab releases its
// Web Lock automatically, without a timed lease or reliance on unload events.
export async function openJohtoVoyage(version, storage=globalThis.localStorage, locks=globalThis.navigator?.locks) {
  const {prefix,uid} = savedProfile(storage);
  const codec = await import('../johto/src/development-storage.mjs');
  const manager = browserLocks(locks);
  return new Promise((resolve,reject) => {
    manager.request(prefix+'play',{ifAvailable:true}, async lock => {
      if (!lock) throw Error('다른 탭에서 이 성도 탐험이 열려 있어요. 해당 탭을 닫고 다시 이어가 주세요.');
      if (savedProfile(storage).prefix !== prefix) throw Error('관동 탐험이 바뀌었어요. 첫 화면에서 다시 이어가 주세요.');
      let active = true;
      let release;
      const lifetime = new Promise(done => { release = done; });
      const records = storageFor(storage,prefix,codec,()=>active);
      const close = () => { active=false; release(); };
      const expedition = codec.loadDevelopmentExpedition(records);
      if (!expedition) throw Error('성도로 출항한 기록이 없어요. 관동 선착장에서 출항해 주세요.');
      verifyOwner(expedition,uid);
      if (!validVersion.test(version) || expedition.voyagePackVersion !== version) {
        throw Error('같은 탐험이 더 최근 콘텐츠에 연결돼 있어요. 관동 첫 화면에서 이어가 주세요.');
      }
      resolve({
        expedition, records, close, version,
        profileChangedBy(key) { return profileKeys.has(key); },
        checkProfile() {
          try {
            if (active && savedProfile(storage).prefix === prefix) return true;
          } catch { /* The Kanto save or account was cleared by another tab. */ }
          close();
          return false;
        },
      });
      await lifetime;
    }).catch(reject);
  });
}
