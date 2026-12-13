import {hasLegacyTogepiRecord} from './legacy-togepi.mjs';
import {upgradeExpedition} from './campaign.mjs';

// Local Johto development only. These two keys are deliberately unrelated to
// Kanto saves, Kakao accounts, and the separate one-time encounter ledgers.
export const DEVELOPMENT_STORAGE_KEY='kanto151:johto:development:v1';
export const DEVELOPMENT_BACKUP_KEY=DEVELOPMENT_STORAGE_KEY+':backup';
export const DEVELOPMENT_STORAGE_MAX_BYTES=25*1024*1024;
const FORMAT='kanto151-johto-development';
const encoder=new TextEncoder();
const object=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
function storageOrThrow(storage){
 if(!storage||typeof storage.getItem!=='function'||typeof storage.setItem!=='function'||typeof storage.removeItem!=='function')throw Error('이 브라우저의 성도 개발 기록을 보관할 수 없습니다. 개발 기록을 파일로 내보내 주세요.');
 return storage;
}
function checkedText(raw){
 if(typeof raw!=='string'||encoder.encode(raw).byteLength>DEVELOPMENT_STORAGE_MAX_BYTES)throw Error('성도 개발 기록은 25MB 이하의 저장 자료여야 합니다.');
 return raw;
}
function decode(raw){
 let value;try{value=JSON.parse(checkedText(raw));}catch(error){throw Error('성도 개발 기록을 읽을 수 없습니다: '+error.message);}
 if(!object(value)||value.format!==FORMAT||!object(value.expedition))throw Error('성도 개발 기록의 보관 형식이 올바르지 않습니다.');
 // upgradeExpedition clones, validates both generations, and freezes only the
 // original Kanto snapshot. The returned development collection remains live.
 return upgradeExpedition(value.expedition);
}
function encoded(expedition){
 const copy=upgradeExpedition(expedition);
 let raw;try{raw=JSON.stringify({format:FORMAT,expedition:copy});}catch{throw Error('성도 개발 기록을 저장할 자료로 만들지 못했습니다.');}
 checkedText(raw);return raw;
}
function restoreValue(storage,key,value){
 if(value===null)storage.removeItem(key);else storage.setItem(key,value);
 if(storage.getItem(key)!==value)throw Error('이전 기록 복원 확인에 실패했습니다.');
}

/** Returns a validated copy, or null only when neither local record exists.
 * Recovery reads the backup without overwriting the corrupt source evidence. */
export function loadDevelopmentExpedition(storage=globalThis.localStorage){
 storageOrThrow(storage);
 const main=storage.getItem(DEVELOPMENT_STORAGE_KEY);
 let mainError;
 if(main!==null){try{return decode(main);}catch(error){mainError=error;}}
 const backup=storage.getItem(DEVELOPMENT_BACKUP_KEY);
 if(backup!==null){try{return decode(backup);}catch(error){throw Error('성도 개발 기록과 백업을 모두 불러오지 못했습니다. 새 기록을 시작하기 전에 보관 자료를 확인해 주세요. '+(mainError?.message||'주 기록 없음')+' / '+error.message);}}
 if(mainError)throw Error('성도 개발 기록을 불러오지 못했고 복구할 백업도 없습니다. '+mainError.message);
 return null;
}

/** Writes a new validated record. A valid old main record becomes the backup.
 * Failed writes are rolled back; the previous valid record is never silently
 * replaced by a fresh expedition or by invalid/corrupt source text. */
export function storeDevelopmentExpedition(expedition,storage=globalThis.localStorage){
 storageOrThrow(storage);
 const next=encoded(expedition);
 const main=storage.getItem(DEVELOPMENT_STORAGE_KEY);
 const backup=storage.getItem(DEVELOPMENT_BACKUP_KEY);
 if(next===main)return false;
 let backupValue=main;
 let mainValid=false;
 if(main!==null){try{const valid=decode(main);if(hasLegacyTogepiRecord(main))backupValue=encoded(valid);mainValid=true;}catch{/* Keep the last good backup. */}}
 let touchedBackup=false,touchedMain=false;
 try{
  if(mainValid){
   touchedBackup=true;storage.setItem(DEVELOPMENT_BACKUP_KEY,backupValue);
   if(storage.getItem(DEVELOPMENT_BACKUP_KEY)!==backupValue)throw Error('백업 기록의 보관 확인에 실패했습니다.');
  }
  touchedMain=true;storage.setItem(DEVELOPMENT_STORAGE_KEY,next);
  if(storage.getItem(DEVELOPMENT_STORAGE_KEY)!==next)throw Error('새 기록의 보관 확인에 실패했습니다.');
  return true;
 }catch(error){
  const failures=[];
  if(touchedMain)try{restoreValue(storage,DEVELOPMENT_STORAGE_KEY,main);}catch(rollback){failures.push(rollback.message);}
  if(touchedBackup)try{restoreValue(storage,DEVELOPMENT_BACKUP_KEY,backup);}catch(rollback){failures.push(rollback.message);}
  throw Error('성도 개발 기록을 저장하지 못했습니다. '+(failures.length?'이전 기록 복원도 확인할 수 없어 개발 기록을 파일로 내보내야 합니다. '+failures.join(' / '):'이전 기록을 유지했습니다.')+' '+error.message);
 }
}
