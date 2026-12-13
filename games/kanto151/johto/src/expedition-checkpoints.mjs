import {maxHP} from '../../src/core.mjs';
import {checkpointBlock} from '../../src/checkpoints.mjs';
import {upgradeExpedition} from './campaign.mjs';
import {OLIVINE_LAYOUT} from './olivine-layout.mjs';
import {MAHOGANY_LAYOUT} from './mahogany-layout.mjs';
import {BLACKTHORN_LAYOUT} from './blackthorn-layout.mjs';

const clone=x=>structuredClone(x),prefix='kanto151:johto:checkpoint:v1:',limit=25*1024*1024;
const center=(region,id,point)=>({region,id,point});
export const CHECKPOINT_STATIONS=Object.freeze([
 center('dawn','rest',[-10,-3]),center('wakaba','coastal-center',[-56,7.3]),center('violet','violet-center',[47,5.4]),center('ilex','azalea-center',[62,2.8]),center('goldenrod','goldenrod-center',[-57,45.4]),center('ecruteak','ecruteak-center',[-38,38.2]),
 ...[['whirl',OLIVINE_LAYOUT],['mahogany',MAHOGANY_LAYOUT],['blackthorn',BLACKTHORN_LAYOUT]].flatMap(([region,layout])=>layout.centers.map(c=>center(region,c.id,[c.x,c.z])))
].map(x=>Object.freeze({...x,point:Object.freeze(x.point)})));
const owner=e=>e.kantoSnapshot?.collection?.[0]?.uid;
export const expeditionCheckpointKey=e=>{const uid=owner(e);if(typeof uid!=='string'||!/^[A-Za-z0-9_.-]{1,80}$/.test(uid))throw Error('복귀 기록의 원본 개체 번호를 확인할 수 없어요.');return prefix+uid;};
const digest=text=>{let h=2166136261;for(let i=0;i<text.length;i++)h=Math.imul(h^text.charCodeAt(i),16777619);return(h>>>0).toString(16);};
function parseRecord(raw,e,byId){
 if(typeof raw!=='string'||new TextEncoder().encode(raw).length>limit)throw Error('성도 복귀 기록이 너무 크거나 올바르지 않아요.');
 const r=JSON.parse(raw);if(r?.schema!=='johto-checkpoint'||r.version!==1||r.owner!==owner(e)||typeof r.snapshot!=='string'||r.checksum!==digest(r.snapshot)||!Number.isFinite(Date.parse(r.savedAt)))throw Error('성도 복귀 기록이 손상되었거나 다른 원본의 기록이에요.');
 const save=upgradeExpedition(JSON.parse(r.snapshot)),p=save.collection.find(p=>p.uid===save.party[0]),station=CHECKPOINT_STATIONS.find(s=>s.id===r.station&&s.region===save.region);
 if(owner(save)!==owner(e)||JSON.stringify(save.kantoSnapshot)!==JSON.stringify(e.kantoSnapshot)||!station||!p||p.hp<maxHP(byId.get(p.id),p.level)*.25||p.status||save.survival?.hunger<25||save.survival?.thirst<25||Math.hypot(save.position[0]-station.point[0],save.position[1]-station.point[1])>10)throw Error('안전한 성도 복귀 기록을 확인할 수 없어요.');
 return {...r,save};
}
function writeChecked(storage,key,value){const previous=storage.getItem(key);try{storage.setItem(key,value);if(storage.getItem(key)!==value)throw Error('기록 보관을 확인하지 못했어요.');}catch(error){try{if(previous===null)storage.removeItem(key);else storage.setItem(key,previous);}catch{}throw error;}}
function recordFor(e,station,kind){const snapshot=JSON.stringify(e);return{schema:'johto-checkpoint',version:1,owner:owner(e),station:station.id,kind,savedAt:new Date().toISOString(),snapshot,checksum:digest(snapshot)};}
export function initializeExpeditionCheckpoint(e,byId,storage=globalThis.localStorage,{replaceSource=false}={}){
 const key=expeditionCheckpointKey(e),raw=storage.getItem(key);if(raw!==null){try{return parseRecord(raw,e,byId);}catch(error){
  let prior;try{prior=JSON.parse(raw);}catch{throw error;}
  if(!replaceSource||prior?.schema!=='johto-checkpoint'||prior.owner!==owner(e)||typeof prior.snapshot!=='string'||prior.checksum!==digest(prior.snapshot))throw error;
  const old=upgradeExpedition(JSON.parse(prior.snapshot));if(JSON.stringify(old.kantoSnapshot)===JSON.stringify(e.kantoSnapshot))throw error;
  writeChecked(storage,key+':previous-source:'+digest(raw),raw);
 }}
 const safe=upgradeExpedition(e),region=({ruins_alph:'violet',ice_path:'mahogany',dragon_den:'blackthorn'})[e.region]||e.region,station=CHECKPOINT_STATIONS.filter(s=>s.region===region).sort((a,b)=>Math.hypot(e.position[0]-a.point[0],e.position[1]-a.point[1])-Math.hypot(e.position[0]-b.point[0],e.position[1]-b.point[1]))[0]||CHECKPOINT_STATIONS.find(s=>s.region==='wakaba'),p=safe.collection.find(p=>p.uid===safe.party[0]);
 safe.region=station.region;safe.position=[...station.point];p.hp=Math.max(p.hp,Math.ceil(maxHP(byId.get(p.id),p.level)*.5));p.status=null;if(p.statusTime!==undefined)p.statusTime=0;safe.survival.hunger=Math.max(35,safe.survival.hunger);safe.survival.thirst=Math.max(35,safe.survival.thirst);
 const record=recordFor(safe,station,'initial');parseRecord(JSON.stringify(record),e,byId);writeChecked(storage,key,JSON.stringify(record));return {...record,save:safe};
}
export function saveExpeditionCheckpoint(e,byId,{stationId,position,actor,battle,busy=false,persist=()=>true,storage=globalThis.localStorage}={}){
 const station=CHECKPOINT_STATIONS.find(s=>s.id===stationId&&s.region===e.region),point=position||e.position;
 const reason=checkpointBlock({player:actor,save:e,phase:'playing',transitioning:busy,capture:battle?.capture,tasks:battle?.pending||[],projectiles:battle?.projectiles||[],wild:battle?[battle.enemy]:[]});
 if(reason)return{ok:false,reason};if(!station||Math.hypot(point[0]-station.point[0],point[1]-station.point[1])>4.5)return{ok:false,reason:'쉼터의 기록대 가까이 다가가 주세요.'};
 const snapshot=upgradeExpedition(e);snapshot.position=[...point];const record=recordFor(snapshot,station,'manual'),key=expeditionCheckpointKey(e),raw=JSON.stringify(record);parseRecord(raw,e,byId);
 const before=storage.getItem(key);let touched=false;
 try{if(before!==null)writeChecked(storage,key+':before-station',before);touched=true;writeChecked(storage,key,raw);if(persist()!==true)throw Error('이어하기 기록을 보관하지 못했어요.');return{ok:true,record:{...record,save:snapshot}};}
 catch(error){let rollback;if(touched)try{if(before===null)storage.removeItem(key);else storage.setItem(key,before);if(storage.getItem(key)!==before)throw Error('이전 복귀 기록의 복원 확인에 실패했어요.');}catch(failure){rollback=failure;}return{ok:false,reason:error.message+(rollback?' 이전 복귀 기록은 사전 사본에 보관했지만 복원을 확인하지 못했어요. 현재 기록을 파일로 내보내 주세요. '+rollback.message:' 이전 복귀 기록을 유지했어요.')};}
}
export function prepareExpeditionCheckpointRestore(e,record,byId,storage=globalThis.localStorage){
 const checked=parseRecord(JSON.stringify(record),e,byId),key=expeditionCheckpointKey(e)+':before-recovery',archive=JSON.stringify({format:'kanto151-johto-development',expedition:e});
 if(new TextEncoder().encode(archive).length>limit)throw Error('복귀 전 기록 사본이 너무 커요. 파일로 내보내 주세요.');
 writeChecked(storage,key,archive);const next=checked.save;next.settings=clone(e.settings);return next;
}
export function checkpointSummary(record){return record?`${record.kind==='initial'?'최초 안전 기록':'쉼터에서 남긴 기록'} · ${new Date(record.savedAt).toLocaleString('ko-KR')}`:'복귀 기록 없음';}
