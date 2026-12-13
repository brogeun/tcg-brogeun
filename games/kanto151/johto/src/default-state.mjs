import {newSave} from '../../src/core.mjs';
import {ensureSupplies} from '../../src/supplies.mjs';
import {WORLD_REGION_IDS} from './world-map.mjs';
import {isRuntimeRegion} from '../../src/side-regions.mjs';

const object=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
const finite=v=>Number.isFinite(v)&&v>=0;
const UID=/^[A-Za-z0-9_.:-]{1,100}$/;
// Earlier development files omit these runtime fields. If present, apply the
// released game's ranges without discarding future/unknown saved move IDs.
export function validateDefaultState(e,invalid){
 if(e.playTime!==undefined&&!finite(e.playTime))invalid('탐험 시간');
 if(e.worldTime!==undefined&&(!finite(e.worldTime)||e.worldTime>=24))invalid('세계 시간');
 if(e.survival!==undefined){
  const n=e.survival;
  if(!object(n)||!finite(n.hunger)||n.hunger>100||!finite(n.thirst)||n.thirst>100||!Array.isArray(n.drops)||n.drops.length>24)invalid('허기와 갈증');
  const seen=new Set();for(const d of n.drops){if(!object(d)||typeof d.id!=='string'||!UID.test(d.id)||seen.has(d.id)||typeof d.region!=='string'||!WORLD_REGION_IDS.includes(d.region)&&!isRuntimeRegion(d.region)||![d.x,d.z,d.createdAt].every(Number.isFinite)||Math.abs(d.x)>(WORLD_REGION_IDS.includes(d.region)?76:70)||Math.abs(d.z)>(WORLD_REGION_IDS.includes(d.region)?76:70)||d.createdAt<0)invalid('식량 드롭');seen.add(d.id);}
  try{ensureSupplies({survival:structuredClone(n),inventory:structuredClone(e.inventory),playTime:e.playTime??0});}catch{invalid('휴대 식량 보관 기록');}
  const j=n.johtoSupplies;
  if(j!==undefined){
   if(!object(j)||j.version!==1||!object(j.trees)||!object(j.sources))invalid('성도 채집 기록');
   for(const[id,row]of Object.entries(j.trees))if(!UID.test(id)||!object(row)||!finite(row.readyAt)||!Number.isSafeInteger(row.attempts)||row.attempts<1)invalid('성도 과실나무 기록');
   for(const[id,row]of Object.entries(j.sources))if(!UID.test(id)||!object(row)||typeof row.discovered!=='boolean'||typeof row.unlocked!=='boolean'||row.unlocked&&!row.discovered)invalid('성도 수원 기록');
  }
 }
 if(e.settings!==undefined){
  const s=e.settings;if(!object(s))invalid('설정');
  if(s.bossHints!==undefined&&typeof s.bossHints!=='boolean')invalid('보스 패턴 힌트 설정');
  if(s.volume!==undefined&&(!Number.isFinite(s.volume)||s.volume<0||s.volume>1)||s.quality!==undefined&&!['auto','high','low'].includes(s.quality)||s.motion!==undefined&&typeof s.motion!=='boolean'||s.camera!==undefined&&(!Number.isFinite(s.camera)||s.camera<.2||s.camera>3))invalid('설정 값');
 }
 for(const p of e.collection){
  if(p.friendship!==undefined&&(!finite(p.friendship)||p.friendship>255))invalid('친밀도');
  if(p.status!==undefined&&p.status!==null&&(typeof p.status!=='string'||p.status.length>40))invalid('상태 이상');
  for(const key of ['moveIds','knownMoveIds','pendingMoveIds'])if(p[key]!==undefined&&(!Array.isArray(p[key])||p[key].length>(key==='moveIds'?4:1000)||new Set(p[key]).size!==p[key].length||p[key].some(id=>!Number.isSafeInteger(id)||id<1)))invalid('기술 선택 기록');
  if(p.cooldowns!==undefined&&(!object(p.cooldowns)||Object.entries(p.cooldowns).some(([id,n])=>!/^\d+$/.test(id)||!Number.isSafeInteger(+id)||+id<1||!finite(n)||n>120)))invalid('기술 대기 시간');
  if(p.basicCooldown!==undefined&&(!finite(p.basicCooldown)||p.basicCooldown>120))invalid('일반 공격 대기 시간');
 }
}

export function prepareDefaultState(e){
 const fresh=newSave(),source=e.kantoSnapshot||{};
 for(const key of ['survival','worldTime','weather','playTime','settings'])if(e[key]===undefined||e[key]===null){e[key]=structuredClone(source[key]??fresh[key]);if(key==='survival'&&source.survival?.provisions===undefined)delete e.survival.provisions;}
 // An existing empty/missing inventory entry means none are owned. Do not
 // refill it from an old snapshot every time a region or save is loaded.
 if(e.inventory===undefined)e.inventory=structuredClone(source.inventory??fresh.inventory);
 e.settings.bossHints??=false;
 return e;
}
