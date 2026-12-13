import {validateExpedition} from './campaign.mjs';

// This ledger never reads or writes a Kanto save/account key. It retains only
// the local development encounter's first terminal result and captured animal.
export const RED_GYARADOS_STORAGE_PREFIX='kanto151:johto:red-gyarados:v1:';
const SCHEMA='johto-red-gyarados-ledger',UID=/^[A-Za-z0-9_.-]{1,80}$/,queues=new WeakMap();
const clone=value=>structuredClone(value);
const object=value=>value!==null&&typeof value==='object'&&!Array.isArray(value);
const status=e=>e.uniqueEncounters?.redGyarados?.status||'available';
const terminal=value=>value==='captured'||value==='defeated';
function freeze(value){if(object(value)||Array.isArray(value)){for(const child of Object.values(value))freeze(child);Object.freeze(value);}return value;}
function storageOrThrow(storage){if(!storage||typeof storage.getItem!=='function'||typeof storage.setItem!=='function')throw Error('성도 고정 조우 기록을 보관할 수 없습니다. 개발 기록을 내보내 주세요.');return storage;}
async function scopeFor(e){
 if(e.preview)return 'preview';
 const uid=e.kantoSnapshot?.collection?.[0]?.uid;
 if(typeof uid!=='string'||!UID.test(uid))throw Error('관동 원본의 첫 개체 번호가 없어 고정 조우 기록을 구분할 수 없습니다.');
 if(!globalThis.crypto?.subtle)throw Error('고정 조우 기록의 식별자를 만들 수 없습니다. 개발 기록을 내보내 주세요.');
 const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(uid));
 return 'snapshot-'+Array.from(new Uint8Array(bytes),n=>n.toString(16).padStart(2,'0')).join('');
}
function parseLedger(raw,scope){
 if(raw===null)return null;
 if(typeof raw!=='string'||raw.length>200000)throw Error('성도 고정 조우 기록의 크기가 올바르지 않습니다.');
 let record;try{record=JSON.parse(raw);}catch{throw Error('성도 고정 조우 기록을 읽을 수 없습니다.');}
 if(!object(record)||record.schema!==SCHEMA||record.version!==1||record.scope!==scope||!terminal(record.status))throw Error('성도 고정 조우 기록의 형식이 올바르지 않습니다.');
 const p=record.pokemon;
 if(record.status==='captured'){
  if(!object(p)||p.id!==130||p.shiny!==true||typeof p.uid!=='string'||!UID.test(p.uid)||!Number.isInteger(p.level)||p.level<1||p.level>200||!Number.isFinite(p.exp)||p.exp<0||!Number.isFinite(p.hp)||p.hp<0)throw Error('보관된 붉은 갸라도스 개체가 올바르지 않습니다.');
 }else if(p!==undefined)throw Error('쓰러뜨린 고정 조우에 포획 개체가 들어 있습니다.');
 return record;
}
function capturedPokemon(e){const uid=e.uniqueEncounters.redGyarados.uid;return e.collection.find(p=>p.uid===uid);}
async function exclusive(storage,key,action){
 const previous=queues.get(storage)||Promise.resolve();
 const result=previous.catch(()=>{}).then(()=>globalThis.navigator?.locks?.request?globalThis.navigator.locks.request(key,async()=>action()):action());
 queues.set(storage,result.then(()=>{},()=>{}));return result;
}

/** Returns a validated clone. Existing terminal imports are authoritative and
 * are never rolled back, removed or replaced by another local ledger record. */
export async function restoreRedGyarados(expedition,storage=globalThis.localStorage){
 const next=clone(expedition);validateExpedition(next);
 if(terminal(status(next))){freeze(next.kantoSnapshot);return next;}
 storageOrThrow(storage);const scope=await scopeFor(next),key=RED_GYARADOS_STORAGE_PREFIX+scope,record=parseLedger(storage.getItem(key),scope);
 if(!record){freeze(next.kantoSnapshot);return next;}
 next.uniqueEncounters??={};
 if(record.status==='defeated')next.uniqueEncounters.redGyarados={status:'defeated'};
 else{
  if(next.collection.length>=20000)throw Error('붉은 갸라도스를 복구할 보관 공간이 부족합니다.');
  const pokemon=clone(record.pokemon),used=new Set(next.collection.map(p=>p.uid));
  // An identically named imported Kanto animal is still a separate individual.
  // Never overwrite/reuse that existing member, even if it is also shiny #130.
  if(used.has(pokemon.uid)){
   let n=next.nextUid;
   do{if(!Number.isSafeInteger(n)||n>=Number.MAX_SAFE_INTEGER)throw Error('복구 개체 번호를 만들 수 없습니다.');pokemon.uid='johto-red-gyarados-restored-'+n++;}while(used.has(pokemon.uid));
   next.nextUid=n;
  }
  next.collection.push(pokemon);
  if(next.party.length<6)next.party.push(pokemon.uid);
  next.uniqueEncounters.redGyarados={status:'captured',uid:pokemon.uid};
 }
 validateExpedition(next);freeze(next.kantoSnapshot);return next;
}

/** Available encounters cause no storage access. A terminal result is stored
 * once; later calls preserve the first result, including across cooperating tabs. */
export async function persistRedGyarados(expedition,storage=globalThis.localStorage){
 validateExpedition(expedition);const value=status(expedition);
 if(!terminal(value))return{written:false,status:'available'};
 storageOrThrow(storage);const scope=await scopeFor(expedition),key=RED_GYARADOS_STORAGE_PREFIX+scope;
 return exclusive(storage,key,()=>{
  const existing=parseLedger(storage.getItem(key),scope);
  if(existing)return{written:false,status:existing.status,scope};
  const record={schema:SCHEMA,version:1,scope,status:value,...(value==='captured'?{pokemon:clone(capturedPokemon(expedition))}:{})};
  const raw=JSON.stringify(record);parseLedger(raw,scope);storage.setItem(key,raw);
  if(storage.getItem(key)!==raw)throw Error('성도 고정 조우 기록을 보관하지 못했습니다. 개발 기록을 내보내 주세요.');
  return{written:true,status:value,scope};
 });
}
