import {upgradeTogepiLedger} from './legacy-togepi.mjs';
import {receiveTogepi,validateExpedition} from './campaign.mjs';

export const ACQUISITION_STORAGE_PREFIX='kanto151:johto:acquisitions:v1:';
const SCHEMA='johto-acquisitions-ledger',UID=/^[A-Za-z0-9_.-]{1,80}$/;
const queues=new WeakMap(),MAX_BYTES=25*1024*1024,encoder=new TextEncoder();
const object=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
const clone=v=>structuredClone(v);
const terminalTree=v=>v==='captured'||v==='defeated';
function freeze(v){if(v&&typeof v==='object'){for(const c of Object.values(v))freeze(c);Object.freeze(v);}return v;}
function storageOrThrow(storage){if(!storage||typeof storage.getItem!=='function'||typeof storage.setItem!=='function'||typeof storage.removeItem!=='function')throw Error('성도 특수 획득 기록을 보관할 수 없습니다. 개발 기록을 내보내 주세요.');return storage;}
async function scopeFor(e){
 if(e.preview)return 'preview';
 const uid=e.kantoSnapshot?.collection?.[0]?.uid;
 if(typeof uid!=='string'||!UID.test(uid)||!globalThis.crypto?.subtle)throw Error('성도 특수 획득 기록의 관동 원본을 구분할 수 없습니다.');
 const bytes=await globalThis.crypto.subtle.digest('SHA-256',new TextEncoder().encode(uid));
 return 'snapshot-'+Array.from(new Uint8Array(bytes),n=>n.toString(16).padStart(2,'0')).join('');
}
function shape(v,keys){return object(v)&&Object.keys(v).every(k=>keys.includes(k));}
function validPokemon(p,ids){return object(p)&&ids.includes(p.id)&&typeof p.uid==='string'&&UID.test(p.uid)&&Number.isInteger(p.level)&&p.level>=1&&p.level<=200&&Number.isFinite(p.hp)&&p.hp>=0&&Number.isFinite(p.exp)&&p.exp>=0&&typeof p.shiny==='boolean'&&(p.status===undefined||p.status===null||typeof p.status==='string'&&p.status.length<=40)&&(p.friendship===undefined||Number.isFinite(p.friendship)&&p.friendship>=0&&p.friendship<=255);}
function parseLedger(raw,scope){
 if(raw===null)return null;
 if(typeof raw!=='string'||encoder.encode(raw).byteLength>MAX_BYTES)throw Error('성도 특수 획득 기록의 크기가 올바르지 않습니다.');
 let r;try{r=JSON.parse(raw);}catch{throw Error('성도 특수 획득 기록을 읽을 수 없습니다.');}
 upgradeTogepiLedger(r);
 if(!shape(r,['schema','version','scope','togepiGift','togepiPokemon','sudowoodo','sudowoodoPokemon'])||r.schema!==SCHEMA||r.version!==2||r.scope!==scope)throw Error('성도 특수 획득 기록의 형식이 올바르지 않습니다.');
 const gift=r.togepiGift;
 if(gift!==undefined){
  if(!shape(gift,['uid','shiny'])||typeof gift.shiny!=='boolean')throw Error('보관된 토게피 기록이 올바르지 않습니다.');
  if(gift.uid!==undefined?(!validPokemon(r.togepiPokemon,[175,176])||gift.uid!==r.togepiPokemon.uid||gift.shiny!==r.togepiPokemon.shiny):r.togepiPokemon!==undefined)throw Error('보관된 토게피 개체 연결이 올바르지 않습니다.');
 }else if(r.togepiPokemon!==undefined)throw Error('토게피 동료 기록을 찾을 수 없습니다.');
 const tree=r.sudowoodo;
 if(tree!==undefined){
  if(!shape(tree,['status','shiny','uid','reunionReady'])||!['available','captured','defeated'].includes(tree.status)||(tree.shiny!==undefined&&typeof tree.shiny!=='boolean')||(tree.reunionReady!==undefined&&(typeof tree.reunionReady!=='boolean'||tree.status!=='defeated')))throw Error('보관된 꼬지모 기록이 올바르지 않습니다.');
  if(tree.status==='captured'?(!validPokemon(r.sudowoodoPokemon,[185])||tree.uid!==r.sudowoodoPokemon.uid||tree.shiny!==r.sudowoodoPokemon.shiny):(tree.uid!==undefined||r.sudowoodoPokemon!==undefined))throw Error('보관된 꼬지모 개체 연결이 올바르지 않습니다.');
  if(tree.status==='available'&&typeof tree.shiny!=='boolean')throw Error('꼬지모의 첫 이로치 기록이 없습니다.');
 }else if(r.sudowoodoPokemon!==undefined)throw Error('조우 기록 없이 꼬지모 개체가 들어 있습니다.');
 if(gift===undefined&&tree===undefined)throw Error('특수 획득 기록의 내용이 비어 있습니다.');
 return r;
}
function fromExpedition(e){
 const current={},gift=e.acquisitions?.togepiGift;
 const owned=gift?.uid?e.collection.find(p=>p.uid===gift.uid):e.collection.find(p=>p.id===175||p.id===176);
 if(owned){
  current.togepiGift={uid:owned.uid,shiny:owned.shiny};
  current.togepiPokemon=clone(owned);
 }else if(gift)current.togepiGift=clone(gift);
 const tree=e.uniqueEncounters?.sudowoodo,treeOwned=e.collection.find(p=>p.id===185);
 if(tree?.status==='captured'){
  current.sudowoodo={...clone(tree),shiny:e.collection.find(p=>p.uid===tree.uid).shiny};current.sudowoodoPokemon=clone(e.collection.find(p=>p.uid===tree.uid));
 }else if(treeOwned){current.sudowoodo={status:'captured',uid:treeOwned.uid,shiny:treeOwned.shiny};current.sudowoodoPokemon=clone(treeOwned);}
 else if(tree?.status==='defeated')current.sudowoodo=clone(tree);
 else if(tree?.shiny!==undefined)current.sudowoodo={status:'available',shiny:tree.shiny};
 return current;
}
function progressedPokemon(old,p,allowEvolution=false){
 if(!old||!p||old.uid!==p.uid||old.shiny!==p.shiny)return old;
 if(old.id!==p.id&&!(allowEvolution&&old.id===175&&p.id===176))return old;
 if(p.level<old.level||p.level===old.level&&p.exp<old.exp)return old;
 return clone(p);
}
function merge(existing,incoming,scope){
 const r=existing?clone(existing):{schema:SCHEMA,version:2,scope};
 const previousGift=r.togepiGift,nextGift=incoming.togepiGift;
 if(nextGift){
  if(previousGift?.uid){
   if(previousGift.uid===nextGift.uid&&incoming.togepiPokemon)
    r.togepiPokemon=progressedPokemon(r.togepiPokemon,incoming.togepiPokemon,true);
  }else{
   if(previousGift&&previousGift.shiny!==nextGift.shiny)throw Error('먼저 보관한 토게피와 이로치 조건이 다릅니다.');
   r.togepiGift=clone(nextGift);
   if(incoming.togepiPokemon)r.togepiPokemon=clone(incoming.togepiPokemon);
  }
 }
 const old=r.sudowoodo,next=incoming.sudowoodo;
 if(next){
  if(!old){r.sudowoodo=clone(next);if(incoming.sudowoodoPokemon)r.sudowoodoPokemon=clone(incoming.sudowoodoPokemon);}
  else if(old.status==='captured'){
   if(old.status==='captured'&&next.status==='captured'&&old.uid===next.uid)r.sudowoodoPokemon=progressedPokemon(r.sudowoodoPokemon,incoming.sudowoodoPokemon);
  }else if(old.status==='defeated'){
   if(old.shiny!==undefined&&next.shiny!==undefined&&old.shiny!==next.shiny)throw Error('먼저 보관한 꼬지모와 이로치 기록이 다릅니다. 기록을 다시 불러와 주세요.');
   const shiny=old.shiny??next.shiny;
   if(next.status==='captured'){
    r.sudowoodo={status:'captured',uid:next.uid,shiny};r.sudowoodoPokemon=clone(incoming.sudowoodoPokemon);
   }else r.sudowoodo={status:'defeated',...(shiny!==undefined?{shiny}:{}),...(next.status==='defeated'&&next.reunionReady===true?{reunionReady:true}:{})};
  }else{
   if(next.shiny!==undefined&&next.shiny!==old.shiny)throw Error('먼저 보관한 꼬지모와 이로치 기록이 다릅니다. 기록을 다시 불러와 주세요.');
   if(terminalTree(next.status)){
    r.sudowoodo={...clone(next),shiny:old.shiny};if(next.status==='captured')r.sudowoodoPokemon=clone(incoming.sudowoodoPokemon);
   }
  }
 }
 return r;
}
async function exclusive(storage,key,action){
 const previous=queues.get(storage)||Promise.resolve();
 const result=previous.catch(()=>{}).then(()=>globalThis.navigator?.locks?.request?globalThis.navigator.locks.request(key,async()=>action()):action());
 queues.set(storage,result.then(()=>{},()=>{}));return result;
}
function registerRestored(e,p,ids){
 for(const id of ids){const d=e.dex[id]??={seen:false,caught:false,shinySeen:false,shinyCaught:false};d.seen=true;d.caught=true;if(p.shiny){d.shinySeen=true;d.shinyCaught=true;}const research=e.research[e.region]??={caught:[],sites:[]};if(!research.caught.includes(id))research.caught.push(id);}
}
function appendRestored(e,stored,kind){
 if(e.collection.length>=20000)throw Error('특수 획득 개체를 복구할 보관 공간이 부족합니다.');
 const p=clone(stored),used=new Set(e.collection.map(p=>p.uid));
 if(used.has(p.uid)){
  let n=e.nextUid;
  do{if(!Number.isSafeInteger(n)||n>=Number.MAX_SAFE_INTEGER)throw Error('특수 획득 개체 번호를 만들 수 없습니다.');p.uid=`johto-${kind}-restored-${n++}`;}while(used.has(p.uid));
  e.nextUid=n;
 }
 e.collection.push(p);if(e.party.length<6)e.party.push(p.uid);return p;
}

/** Restores monotonically recorded one-time acquisitions on a validated clone.
 * Existing owned animals/terminal imported branches always remain intact. */
export async function restoreAcquisitionRecords(expedition,storage=globalThis.localStorage){
 const e=clone(expedition);validateExpedition(e);storageOrThrow(storage);
 const scope=await scopeFor(e),r=parseLedger(storage.getItem(ACQUISITION_STORAGE_PREFIX+scope),scope),incoming=fromExpedition(e);
 // Normalize legacy owned animals without creating another copy or deleting
 // their moves, status, nickname, shiny identity, or other user-owned fields.
 if(incoming.togepiPokemon){
  (e.acquisitions??={}).togepiGift=incoming.togepiGift;
 }else if(r?.togepiPokemon){
  const p=appendRestored(e,r.togepiPokemon,'togepi');
  (e.acquisitions??={}).togepiGift={uid:p.uid,shiny:p.shiny};
  registerRestored(e,p,p.id===176?[175,176]:[175]);
 }else if(r?.togepiGift){
  if(incoming.togepiGift&&incoming.togepiGift.shiny!==r.togepiGift.shiny)throw Error('보관된 토게피와 이로치 조건이 다릅니다.');
  (e.acquisitions??={}).togepiGift=clone(r.togepiGift);
 }
 if(incoming.sudowoodo?.status==='captured'){
  if(e.uniqueEncounters?.sudowoodo?.status!=='captured'){e.uniqueEncounters??={};e.uniqueEncounters.sudowoodo=clone(incoming.sudowoodo);}
 }else if(r?.sudowoodo){
  e.uniqueEncounters??={};
  if(r.sudowoodo.status==='captured'){
   const p=appendRestored(e,r.sudowoodoPokemon,'sudowoodo');e.uniqueEncounters.sudowoodo={...clone(r.sudowoodo),uid:p.uid};registerRestored(e,p,[185]);
  }else e.uniqueEncounters.sudowoodo=incoming.sudowoodo?.status==='defeated'?{...clone(r.sudowoodo),...clone(incoming.sudowoodo)}:clone(r.sudowoodo);
 }
 // Resolve the ledger first so an already-recruited or evolved individual wins.
 if(e.acquisitions?.togepiGift&&!e.acquisitions.togepiGift.uid&&e.collection.length<20000){
  const result=receiveTogepi(e);
  if(!result.ok)throw Error(result.reason);
 }
 validateExpedition(e);freeze(e.kantoSnapshot);return e;
}

/** Retains the first shiny/terminal outcome and owned individual.
 * Returns the authoritative ledger statuses; it never removes owned members. */
export async function persistAcquisitionRecords(expedition,storage=globalThis.localStorage){
 validateExpedition(expedition);const incoming=fromExpedition(expedition);
 if(!incoming.togepiGift&&!incoming.sudowoodo)return {written:false};
 storageOrThrow(storage);const scope=await scopeFor(expedition),key=ACQUISITION_STORAGE_PREFIX+scope;
 return exclusive(storage,key,()=>{
  const before=storage.getItem(key),existing=parseLedger(before,scope),merged=merge(existing,incoming,scope),raw=JSON.stringify(merged);parseLedger(raw,scope);
  const result={written:raw!==before,scope,togepiGift:merged.togepiGift?clone(merged.togepiGift):null,sudowoodo:merged.sudowoodo?clone(merged.sudowoodo):null};
  if(raw===before)return result;
  try{storage.setItem(key,raw);if(storage.getItem(key)!==raw)throw Error('특수 획득 기록 보관 확인에 실패했습니다.');}
  catch(error){
   let restored=false;try{if(before===null)storage.removeItem(key);else storage.setItem(key,before);restored=storage.getItem(key)===before;}catch{/* Surface the failure; never reset the expedition. */}
   throw Error('성도 특수 획득 기록을 보관하지 못했습니다. '+(restored?'이전 보관 기록은 유지했습니다. ':'이전 보관 기록 복원도 확인하지 못했습니다. ')+'개발 기록을 파일로 내보내 주세요. '+error.message);
  }
  return result;
 });
}
