import {Game} from '../../src/game.mjs';
import {interactionInfo} from '../../src/interactions.mjs';
import {eatFoodDrop,drinkWater} from '../../src/core.mjs';
import {APPLE_TREES,WATER_SOURCES,harvestApple,treeWait,observeSources,sourceReady,refillCanteen,shouldDropFood} from '../../src/supplies.mjs';
import {performExpeditionSupplyAction} from './kanto-services.mjs';

const clone=v=>structuredClone(v),nothing=()=>{};
const position=p=>Array.isArray(p)?{x:p[0],z:p[1]}:{x:p?.x,z:p?.z};
const records=e=>e.survival.johtoSupplies||{version:1,trees:{},sources:{}};
const writable=e=>e.survival.johtoSupplies??={version:1,trees:{},sources:{}};
function treeView(e,d){
 const alias=APPLE_TREES[0].id;
 return {alias,save:{...e,survival:{...e.survival,provisions:{...e.survival.provisions,trees:{[alias]:clone(records(e).trees[d.id])}}}}};
}
function waterView(e,d){
 const alias=d.shortcut?WATER_SOURCES.find(s=>s.shortcut):WATER_SOURCES[0],old=records(e).sources[d.id];
 const opened=Boolean(d.unlocked||e.flags?.[d.shortcut]||e.expedition?.shortcuts?.includes(d.shortcut));
 return {alias,save:{...e,region:alias.region,expedition:{...e.expedition,shortcuts:opened?[alias.shortcut]:[]},survival:{...e.survival,provisions:{...e.survival.provisions,sources:{[alias.id]:clone(old)}}}}};
}
function gate(e,d,p){
 if(d.region!==e.region||![d.x,d.z,p.x,p.z].every(Number.isFinite))return '이 장소 가까이 다가가 주세요.';
 let save=e,i={...d};
 if(d.kind==='apple-tree')i.usedUntil=records(e).trees[d.id]?.readyAt;
 if(d.kind==='water-source'){const view=waterView(e,d);save=view.save;i={...d,kind:'drink',sourceId:view.alias.id};}
 const info=interactionInfo({save,player:{model:{position:p}},byId:new Map(),biomeById:{get:id=>({name:id})}},i);
 return info?.reason||'';
}

/** Author-owned positions come from the scene, while cooldown and discovery
 * records remain in survival so the shared supply transaction can undo them. */
export function observeFieldSupplySources(e,authored,p){
 const point=position(p);if(![point.x,point.z].every(Number.isFinite))return false;let changed=false;
 for(const d of authored.filter(d=>d.region===e.region&&d.kind==='water-source')){
  const {alias,save}=waterView(e,d),translated={x:alias.x+point.x-d.x,z:alias.z+point.z-d.z};
  if(observeSources(save,translated)){const row=save.survival.provisions.sources[alias.id];if(row){writable(e).sources[d.id]=clone(row);changed=true;}}
 }
 return changed;
}
export function getFieldSupplyProps(e,authored=[]){
 const props=authored.filter(d=>d.region===e.region).map(d=>{
  if(d.kind==='apple-tree'){const {alias,save}=treeView(e,d),wait=treeWait(save,alias);return {...d,ready:wait===0,wait};}
  if(d.kind==='water-source'){const {alias,save}=waterView(e,d),row=records(e).sources[d.id];return {...d,ready:sourceReady(save,alias),wait:0,discovered:row?.discovered===true,unlocked:row?.unlocked===true};}
  return {...d};
 });
 return [...props,...e.survival.drops.filter(d=>d.region===e.region).map(d=>({...d,kind:'food',dropId:d.id,ready:true}))];
}
export function interactFieldSupply(e,descriptor,{action,byId,movesById,persist,notify=nothing,position:p=e.position,actor,random=Math.random}={}){
 const point=position(p);let d=descriptor;
 if(d?.kind==='food'){const actual=e.survival.drops.find(drop=>drop.id===(d.dropId||d.id));if(!actual)return {ok:false,reason:'이미 사라진 열매입니다.'};d={...actual,kind:'food',dropId:actual.id};}
 if(!d||!['apple-tree','water-source','food'].includes(d.kind))return {ok:false,reason:'알 수 없는 보급 장소입니다.'};
 const reason=gate(e,d,point);if(reason){notify(reason);return {ok:false,reason};}
 let result;
 const applied=performExpeditionSupplyAction(e,s=>{
  if(d.kind==='apple-tree'){
   const {alias,save}=treeView(s,d);result=harvestApple(save,alias,random);if(result)writable(s).trees[d.id]=clone(save.survival.provisions.trees[alias]);return result;
  }
  if(d.kind==='water-source'){
   if(action!=='drink'&&action!=='fill')return false;
   const {alias,save}=waterView(s,d);if(!sourceReady(save,alias))return false;
   result=action==='fill'?refillCanteen(s):drinkWater(s);return result;
  }
  result=eatFoodDrop(s,d.dropId);return result;
 },byId,movesById,{persist,notify,actor,position:point,inputGuard:d.kind!=='food'});
 return {ok:!!applied,kind:d.kind,result:applied||false};
}
function dropGame(e,walkable){
 const g={save:e,world:{interactions:[],height:()=>0},canStandAt:(x,z)=>walkable(x,z)};
 g.removeFoodDrop=id=>Game.prototype.removeFoodDrop.call(g,id);return g;
}
export function maybeDropExpeditionFood(e,p,{captured=false,boss=false,random=Math.random,walkable}={}){
 if(captured||boss||typeof walkable!=='function'||!shouldDropFood(e,random))return null;
 return Game.prototype.spawnFoodDrop.call(dropGame(e,walkable),position(p));
}
export function expireExpeditionFoodDrops(e){
 const before=e.survival.drops.length;Game.prototype.expireFoodDrops.call(dropGame(e,()=>true));return before-e.survival.drops.length;
}
