import {rareNestInfo,rollRareNest} from '../../src/rare-encounters.mjs';
import {encounterLevel} from './progression.mjs';
import {investigationSite,investigationsIn} from './habitat-distribution.mjs';
import {rollWildShiny} from './wild-encounter-rules.mjs';

const object=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
const clock=e=>Number.isFinite(e.playTime)?e.playTime:0;
const ledger=e=>e.rareInvestigations?.sites||{};
function sharedView(e,site){
 const row=ledger(e)[site.id],key=site.biomeId+':'+site.speciesId;
 return {playTime:clock(e),expedition:{rareNests:{[key]:row}}};
}
export function investigationInfo(e,id){
 const site=investigationSite(id);if(!site)return null;
 return {...rareNestInfo(sharedView(e,site),site),site,active:ledger(e)[id]?.active||null};
}
export function validateInvestigations(e,invalid=reason=>{throw Error(reason);}){
 const all=e.rareInvestigations;if(all===undefined)return;
 if(!object(all)||all.version!==1||!object(all.sites)||Object.keys(all).some(k=>!['version','sites'].includes(k)))return invalid('희귀 조사 형식');
 for(const [id,row] of Object.entries(all.sites)){
  if(!investigationSite(id)||!object(row)||!Number.isFinite(row.readyAt)||row.readyAt<0||!Number.isInteger(row.misses)||row.misses<0||row.misses>=5||!Number.isSafeInteger(row.serial)||row.serial<0||Object.keys(row).some(k=>!['readyAt','misses','serial','active'].includes(k)))return invalid('희귀 조사 기록');
  const a=row.active;
  if(a!==undefined&&(!object(a)||Object.keys(a).some(k=>!['level','shiny','serial'].includes(k))||!Number.isInteger(a.level)||a.level<1||a.level>200||typeof a.shiny!=='boolean'||!Number.isSafeInteger(a.serial)||a.serial<1||a.serial!==row.serial))return invalid('조사에서 만난 개체');
 }
}
/** Commit the shared roll before loading a model. Synchronous mutation blocks
 * duplicate clicks. A failed write restores exactly the previous ledger. */
export function attemptInvestigation(e,id,{position=e.position,random=Math.random,persist=()=>true,hasCapacity=true}={}){
 const info=investigationInfo(e,id);if(!info)return {ok:false,reason:'알 수 없는 조사 장소입니다.'};
 const {site}=info,p=Array.isArray(position)?position:[position?.x,position?.z];
 if(e.region!==site.region||!p.every(Number.isFinite)||p.length!==2||Math.hypot(p[0]-site.point[0],p[1]-site.point[1])>site.radius)return {ok:false,reason:'흔적 가까이 다가가 주세요.'};
 if(info.active)return {ok:true,found:true,resumed:true,active:info.active};
 if(info.remaining)return {ok:false,remaining:info.remaining,reason:`조금 전에 살펴본 곳이에요. 잠시 주변을 둘러본 뒤 다시 찾아보세요. (다시 살펴보기까지 약 ${Math.ceil(info.remaining/60)}분)`};
 if(!hasCapacity)return {ok:false,reason:'주변의 만남을 마친 뒤 흔적을 살펴봐 주세요.'};
 const before=e.rareInvestigations,previous=before?structuredClone(before):undefined;
 const roll=rollRareNest(sharedView(e,site),site,random),serial=(ledger(e)[id]?.serial||0)+(roll.found?1:0);
 if(!Number.isSafeInteger(serial))return {ok:false,reason:'조사 기록의 개체 번호를 확인해 주세요.'};
 const active=roll.found?{serial,level:encounterLevel(e,{region:site.region,random}),shiny:rollWildShiny(random)}:undefined;
 e.rareInvestigations??={version:1,sites:{}};
 e.rareInvestigations.sites[id]={...roll.record,serial,...(active?{active}:{})};
 try{if(persist(e)!==true)throw Error('조사 기록을 보관하지 못했어요.');}
 catch(error){if(previous)e.rareInvestigations=previous;else delete e.rareInvestigations;return {ok:false,reason:error.message};}
 return {ok:true,found:roll.found,resumed:false,active,remaining:site.respawnSeconds};
}
export function investigationConfigs(e,region){
 return investigationsIn(region).flatMap(site=>{
  const active=ledger(e)[site.id]?.active;if(!active)return [];
  const point=site.spawnPoint||site.point;
  return [{key:'investigation-'+site.id,speciesId:site.speciesId,x:point[0],z:point[1],radius:2,medium:'ground',period:'any',place:site.place,investigationId:site.id,...active}];
 });
}
export function investigationMatches(e,config){
 const active=ledger(e)[config.investigationId]?.active;
 return !!active&&active.serial===config.serial&&active.shiny===config.shiny&&active.level===config.level;
}
// Retreat and model failures retain the same encounter. Only a matching
// captured/defeated individual clears it; no EXP or currency is awarded here.
export function settleInvestigation(e,id,serial){
 const row=ledger(e)[id];if(!row?.active||row.active.serial!==serial)return false;
 delete row.active;return true;
}
