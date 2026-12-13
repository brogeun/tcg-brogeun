import * as combat from './combat.mjs';

const selectable=b=>b&&['active','weakened'].includes(b.phase);
const unfinished=b=>selectable(b)||Boolean(b?.capture)||Boolean(combat.battleHasPendingEffects?.(b));
const object=v=>v!==null&&typeof v==='object';

/** Memory-only encounters around one live companion. Save ownership, capture
 * rewards, field reservations, and result cleanup remain with the caller. */
export class EncounterGroup {
 constructor({heroActor=null,cooldownGame=null}={}){
  if(cooldownGame&&heroActor&&cooldownGame.player!==heroActor)throw Error('전장과 동료의 대기 시간 연결이 다릅니다.');
  this.entriesMap=new Map();this.selectedKey=null;
  this.heroActor=heroActor||cooldownGame?.player||null;this.cooldownGame=cooldownGame;
  this.areaTargets=()=>this.list.filter(e=>selectable(e.battle)&&e.battle.enemy?.hp>0).map(e=>({battle:e.battle,actor:e.battle.enemy}));
 }
 add(key,battle,meta={}){
  if(typeof key!=='string'||!key||this.entriesMap.has(key))throw Error('이미 참여했거나 올바르지 않은 전장 번호입니다.');
  if(!object(battle)||!object(battle.hero)||!object(battle.enemy)||!object(battle.cooldownGame)||battle.cooldownGame.player!==battle.hero)throw Error('실제 동료와 공통 대기 시간에 연결된 전장이 필요합니다.');
  if(this.heroActor&&battle.hero!==this.heroActor||this.cooldownGame&&battle.cooldownGame!==this.cooldownGame)throw Error('모든 전장은 같은 동료와 같은 기술 대기 시간을 사용해야 합니다.');
  if(this.list.some(e=>e.battle===battle||e.battle.enemy===battle.enemy))throw Error('같은 상대가 전장에 중복 참여할 수 없습니다.');
  this.heroActor??=battle.hero;this.cooldownGame??=battle.cooldownGame;
  const entry={...meta,key,battle};this.entriesMap.set(key,entry);this.ensureSelection();return entry;
 }
 ensureSelection(){
  if(!selectable(this.entriesMap.get(this.selectedKey)?.battle))this.selectedKey=this.activeList[0]?.key??null;
 }
 select(key){
  const entry=this.entriesMap.get(key);if(!entry||!selectable(entry.battle)){this.ensureSelection();return null;}
  this.selectedKey=key;return entry.battle;
 }
 remove(key){
  const entry=this.entriesMap.get(key);if(!entry)return null;
  this.entriesMap.delete(key);this.ensureSelection();return entry;
 }
 clear(){
  const entries=this.list;this.entriesMap.clear();this.selectedKey=null;this.heroActor=null;this.cooldownGame=null;return entries;
 }
 get list(){return [...this.entriesMap.values()];}
 get activeList(){return this.list.filter(e=>selectable(e.battle));}
 get selectedEntry(){this.ensureSelection();return this.entriesMap.get(this.selectedKey)||null;}
 get selected(){return this.selectedEntry?.battle||null;}
 get captureEntry(){return this.list.find(e=>Boolean(e.battle.capture))||null;}
 tick(dt,options={}){
  if(!Number.isFinite(dt)||dt<=0)return [];
  const entries=this.list,first=entries.find(e=>unfinished(e.battle)),results=[];
  for(const entry of entries){
   const advance=entry===first;
   const outcome=combat.tickBattle(entry.battle,dt,{...options,advanceHero:advance&&options.advanceHero!==false,advanceCooldowns:advance&&options.advanceCooldowns!==false});
   results.push({key:entry.key,battle:entry.battle,outcome});
  }
  this.ensureSelection();return results;
 }
}
