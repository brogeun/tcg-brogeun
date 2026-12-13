import {Game} from '../../src/game.mjs';
import {newSave,maxHP,ITEMS,BALLS,unlockMoveChoices,advanceSurvival,survivalDamageFraction} from '../../src/core.mjs';
import {ensureSupplies,claimRations,refillCanteen} from '../../src/supplies.mjs';
import {drinkWater} from '../../src/core.mjs';
import {prepareDefaultState,validateDefaultState} from './default-state.mjs';
import {healAtCamp,REST_RULES} from '../../src/rest.mjs';
import {awardJohtoExp,johtoExpNeeded,JOHTO_LEVEL_CAP} from './progression.mjs';
import {prepareSudowoodoReunion} from './acquisition.mjs';
import {Vector3} from '../../vendor/three.module.js';
import {supportedBattleMoves} from './combat.mjs';
export {REST_RULES};
export const supportedExpeditionMoves=supportedBattleMoves;
const clone=value=>structuredClone(value);
const nothing=()=>{};
const sessions=new WeakMap();
export const EXPEDITION_ITEMS=Object.freeze({...BALLS,...ITEMS,'sun-stone':Object.freeze({name:'태양의돌',price:ITEMS['leaf-stone'].price})});
function plain(value){return !!value&&typeof value==='object'&&!Array.isArray(value);}
function missing(target,source){for(const[key,value]of Object.entries(source)){if(target[key]===undefined)target[key]=clone(value);else if(plain(target[key])&&plain(value))missing(target[key],value);}return target;}

export function prepareExpeditionDefaults(expedition,byId,movesById){
 const e=prepareDefaultState(expedition),fresh=newSave(),snapshot=e.kantoSnapshot||{};
 for(const key of ['survival','worldTime','weather','playTime','settings']){
  const fallback=clone(snapshot[key]??fresh[key]);
  if(key==='survival'&&e.survival?.provisions===undefined)delete fallback.provisions;
  if(e[key]===undefined||e[key]===null)e[key]=fallback;
  else if(plain(e[key])&&plain(fallback))missing(e[key],fallback);
 }
 if(!plain(e.survival)||!plain(e.settings))throw Error('탐험 상태와 설정 기록을 확인해 주세요.');
 const missingNeeds=clone(fresh.survival);delete missingNeeds.provisions;
 missing(e.survival,missingNeeds);missing(e.settings,fresh.settings);
 e.inventory??={};
 if(!plain(e.inventory))throw Error('가방 기록을 확인해 주세요.');
 for(const id of Object.keys(BALLS))if(e.inventory[id]===undefined)e.inventory[id]=0;
 if(e.coins===undefined)e.coins=snapshot.coins??fresh.coins;
 if(!Number.isFinite(e.playTime)||e.playTime<0||!Number.isFinite(e.worldTime)||e.worldTime<0||e.worldTime>=24||!Number.isFinite(e.coins)||e.coins<0)throw Error('탐험 시간과 보유금 기록을 확인해 주세요.');
 ensureSupplies(e);
 for(const p of e.collection){const species=byId.get(p.id);if(!species)throw Error('포켓몬 정보를 찾을 수 없어요.');supportedExpeditionMoves(p,species,movesById);}
 validateDefaultState(e,reason=>{throw Error('성도 개발 기록이 올바르지 않습니다: '+reason);});return e;
}

function coordinates(value){if(Array.isArray(value))return{x:value[0],z:value[1]};return{x:value?.x??0,z:value?.z??0};}
function adapter(e,byId,movesById,options={}){
 const individual=e.collection.find(p=>p.uid===e.party[0]),originalActor=options.actor;
 const active=options.withoutPlayer?null:originalActor?.pokemon||individual,species=active&&byId?.get(active.id),point=coordinates(options.position??e.position);
 // The visible partner is parented under the field actor. Its local (0,0)
 // cannot be compared with a town facility's world coordinates.
 const model=originalActor?.model,worldPosition=model?.getWorldPosition?model.getWorldPosition(new Vector3()):model?.position??e.position??point;
 const player=active?{...(originalActor||{}),pokemon:active,species,level:active.level,hp:originalActor?.hp??active.hp,maxHp:maxHP(species,active.level),status:originalActor?.status??active.status,statusTime:originalActor?.statusTime??active.statusTime??6,model:{position:coordinates(worldPosition)},actionTime:originalActor?.actionTime||0}:null;
 const session=sessions.get(e)||{};sessions.set(e,session);
 const g={save:e,byId,moveById:movesById,phase:'playing',capture:options.capture||null,player,wild:[],tasks:[],projectiles:[],activeMoves:player&&movesById?supportedExpeditionMoves(active,species,movesById):[],cooldowns:[],basicCooldown:active?.basicCooldown||0,supplyGuardUntil:session.supplyGuardUntil||0,compositions:{regions:{[e.region]:{safePoint:{position:point}}}},audio:{play:nothing},emit:nothing,persist:options.persist||(()=>true),notify:options.notify||nothing,refreshMoves(){if(this.player&&movesById)this.activeMoves=supportedExpeditionMoves(this.player.pokemon,this.player.species,movesById);},showMoveChoice(uid,moveId,automatic){options.onMoveChoice?.(uid,moveId,automatic);},biomeById:{get(id){return{name:id,connections:[]};}}};
 g.itemTransaction=change=>{const hadSavedAt=Object.hasOwn(e,'savedAt'),result=Game.prototype.itemTransaction.call(g,change);if(!result&&!hadSavedAt)delete e.savedAt;return result;};
 g.supplyBlocked=()=>Game.prototype.supplyBlocked.call(g);
 g.supplyTransaction=change=>{const result=Game.prototype.supplyTransaction.call(g,change);session.supplyGuardUntil=g.supplyGuardUntil;return result;};
 g.consumeSupply=id=>Game.prototype.consumeSupply.call(g,id);
 function syncActor(){if(originalActor&&player)for(const key of ['hp','maxHp','level','status','statusTime','hardStatusGuard'])if(player[key]!==undefined)originalActor[key]=player[key];}
 return {g,syncActor};
}

export function healExpedition(e,byId,{position,persist,notify,rescue=false,actor}={}){
 let reunited=false;
 const persistRest=()=>{
  const tree=e.uniqueEncounters?.sudowoodo,before=tree?.reunionReady,changed=!rescue&&prepareSudowoodoReunion(e);
  const rollback=()=>{if(changed){if(before===undefined)delete tree.reunionReady;else tree.reunionReady=before;}};
  try{const saved=typeof persist==='function'?persist():true;if(saved!==true)rollback();else reunited=changed;return saved;}
  catch(error){rollback();throw error;}
 };
 const {g,syncActor}=adapter(e,byId,null,{position,persist:persistRest,notify,actor});
 const healed=healAtCamp(g,{rescue});syncActor();
 if(healed&&reunited)notify?.('꼬지모가 금빛 자연공원 동쪽에 다시 나타났어요.');
 return healed;
}
export function purchaseExpeditionItem(e,id,{persist,notify}={}){
 const {g}=adapter(e,null,null,{persist,notify,withoutPlayer:true});
 if(id!=='sun-stone')return Game.prototype.buy.call(g,id);
 const item=EXPEDITION_ITEMS[id];if(e.coins<item.price){g.notify('돈이 부족해요.');return false;}
 return g.itemTransaction(()=>{e.coins-=item.price;e.inventory[id]=(e.inventory[id]||0)+1;return true;});
}
export function useExpeditionItem(e,id,uid,byId,movesById,options={}){
 const {g,syncActor}=adapter(e,byId,movesById,options),p=e.collection.find(p=>p.uid===(uid??e.party[0]));
 if(id!=='rare-candy'){const applied=Game.prototype.useItem.call(g,id,uid??e.party[0]);syncActor();return applied;}
 if(!p||(e.inventory[id]||0)<=0||p.level>=JOHTO_LEVEL_CAP)return false;
 let newMoves=[];
 const applied=g.itemTransaction(()=>{
  const species=byId.get(p.id);supportedExpeditionMoves(p,species,movesById);
  // The shared candy action always leaves exactly one new level and zero
  // residual EXP, including old level-100 partners with banked experience.
  p.exp=0;awardJohtoExp(p,species,johtoExpNeeded(p.level));
  const display=clone(p);if(Array.isArray(display.moveIds)){display.knownMoveIds??=[...display.moveIds];display.pendingMoveIds??=[];}
  supportedExpeditionMoves(display,species,movesById);newMoves=unlockMoveChoices(display,species,movesById);
  for(const key of ['knownMoveIds','pendingMoveIds'])for(const moveId of display[key])if(!p[key].includes(moveId))p[key].push(moveId);
  e.inventory[id]--;
  if(g.player){g.player.hp=g.player.pokemon.hp;g.player.status=g.player.pokemon.status;g.player.level=g.player.pokemon.level;g.player.maxHp=maxHP(g.player.species,g.player.level);}
  return true;
 });
 if(applied){g.refreshMoves();if(newMoves.length)g.showMoveChoice(p.uid,newMoves[0],true);}syncActor();return applied;
}
export function performExpeditionSupplyAction(e,change,byId,movesById,options={}){
 const {g,syncActor}=adapter(e,byId,movesById,options);let result;
 // Released field berries are eaten directly and do not start the portable
 // supply input guard. Retain rollback without adding a new berry delay.
 if(options.inputGuard===false){g.supplyGuardUntil=0;result=Game.prototype.supplyTransaction.call(g,change);}
 else result=g.supplyTransaction(change);
 syncActor();return result;
}
export const claimExpeditionRations=(e,byId,movesById,options={})=>performExpeditionSupplyAction(e,claimRations,byId,movesById,options);
export const drinkExpeditionWater=(e,byId,movesById,options={})=>performExpeditionSupplyAction(e,drinkWater,byId,movesById,options);
export const refillExpeditionCanteen=(e,byId,movesById,options={})=>performExpeditionSupplyAction(e,refillCanteen,byId,movesById,options);
export function tickExpeditionClockAndNeeds(e,dt,{moving=false,actor,byId,needsDt=dt}={}){
 if(!Number.isFinite(dt)||dt<=0||dt>.25||!Number.isFinite(needsDt)||needsDt<0||needsDt>1)return null;
 e.playTime+=dt;e.worldTime=(e.worldTime+dt/30)%24;advanceSurvival(e,needsDt,moving);
 const p=actor?.pokemon||e.collection.find(p=>p.uid===e.party[0]);let damage=0;
 if(p&&(e.survival.hunger===0||e.survival.thirst===0)){
  const maximum=actor?.maxHp??maxHP(byId?.get(p.id),p.level);damage=needsDt*maximum*survivalDamageFraction(e);
  p.hp=Math.max(0,(actor?.hp??p.hp)-damage);if(actor)actor.hp=p.hp;
 }
 return {damage,fainted:!!p&&p.hp===0,hunger:e.survival.hunger,thirst:e.survival.thirst,worldTime:e.worldTime,playTime:e.playTime};
}
