import {maxHP,pokemonMoves,usableMoves,damageFormula,captureChance,BALLS} from '../../src/core.mjs';
import {cooldownSeconds,readCooldowns,rememberCooldowns,tickCooldowns} from '../../src/cooldowns.mjs';
import {canAct,canMove,canDodge,applyStatus,clearFrozenSleepByDamage,crowdDamageGrace,tickCombatStatus,HARD_STATUSES,IMMOBILE_STATUSES} from '../../src/status-rules.mjs';
import {openingResponseDelay,CAPTURE_SAFETY_SECONDS,WILD_OPENING_REACTION_SECONDS} from '../../src/combat-rules.mjs';
import {createGuardian,guardianBusy,stepGuardian,cancelGuardian,breakEmberCharge,enterFinalStage,guardianArt} from './guardian-patterns.mjs';
import {JOHTO_LEVEL_CAP} from './progression.mjs';
import {Vector3,Line3} from '../../vendor/three.module.js';

// Johto owns encounter presentation and its season-two level cap. The released
// Kanto core owns HP, moves, damage, status rules, cooldowns and capture odds.
// This adapter is memory-only: the caller passes a live expedition individual.
const running=b=>b&&['active','weakened'].includes(b.phase);
const noEvent=()=>{};
const mapMoves=options=>options.movesById||options.moveById||(options.moves instanceof Map?options.moves:new Map((options.moves||[]).map(m=>[m.id,m])));
function visualPosition(actor){
 const model=actor?.model;if(!model)return null;
 if(typeof model.getWorldPosition==='function')return model.getWorldPosition(new Vector3());
 const p=model.position;return Number.isFinite(p?.x)&&Number.isFinite(p?.z)?new Vector3(p.x,Number.isFinite(p.y)?p.y:0,p.z):null;
}
// The three guardian apparitions hover above the battlefield for presentation.
// Their temporary collision anchor stays on the terrain, like Kanto's actors.
function worldPosition(actor){const p=visualPosition(actor);if(p&&Number.isFinite(actor.groundCombatY))p.y=actor.groundCombatY;return p;}
// src/combat-feedback.mjs actorRadius/contactReach, kept renderer-independent.
const actorRadius=a=>Math.max(.48,Math.min(1.55,(a.model?.userData?.height||1)*.28));
const contactReach=(a,b)=>actorRadius(a)+actorRadius(b)+.45;
function refreshDistance(b){const a=worldPosition(b.hero),t=worldPosition(b.enemy);if(a&&t)b.distance=a.distanceTo(t);return b.distance;}
function emission(actor){
 const model=actor.model;model?.updateMatrixWorld?.(true);
 const point=model?.userData?.visualRoot?.getWorldPosition?.(new Vector3())||visualPosition(actor);
 if(!point)return null;
 const height=model?.userData?.height||1;return point.add(new Vector3(0,Math.max(.55,height*([6,9,3].includes(actor.species.id)?.78:.6)),0));
}
function spatialSnapshot(source,target,move){
 const from=worldPosition(source),to=worldPosition(target);if(!from||!to)return null;
 const center=(move.engine.template==='radial-aoe'?from:to).clone();
 return {from,to,aim:visualPosition(target).add(new Vector3(0,.65,0)),center,armed:false};
}
function inImpactSpace(b,task){
 const {source,target,move,spatial}=task,e=move.engine;
 if(!spatial)return b.distance<=e.range+.001;
 const from=worldPosition(source),to=worldPosition(target);if(!from||!to)return false;
 if(['ground-aoe','radial-aoe','trap'].includes(e.template))return to.distanceTo(spatial.center)<(e.radius||4)+1;
 if(e.template==='beam'){
  const start=emission(source),at=visualPosition(target).add(new Vector3(0,.65,0));
  return !!start&&new Line3(start,spatial.aim).closestPointToPoint(at,true,new Vector3()).distanceTo(at)<2+actorRadius(target);
 }
 if(e.template==='cone'){
  const delta=to.sub(from),distance=delta.length();
  const forward=source.model?.getWorldDirection?.(new Vector3())||new Vector3(Math.sin(source.model?.rotation?.y||0),0,Math.cos(source.model?.rotation?.y||0));forward.y=0;forward.normalize();
  return distance<=e.range&&delta.normalize().dot(forward)>.55;
 }
 if(e.template==='dash')return from.distanceTo(to)<=contactReach(source,target)+.12;
 return from.distanceTo(to)<=e.range+.001;
}
function validSpecies(s){return !!s&&Number.isInteger(s.id)&&Array.isArray(s.types)&&Array.isArray(s.learnset)&&s.baseStats&&['hp','attack','defense','specialAttack','specialDefense'].every(k=>Number.isFinite(s.baseStats[k]));}
function actor(species,level,{pokemon=null,boss=false,hp,status=null,statusTime=0}={}){
 const maximum=maxHP(species,level)*(boss?4:1);
 return {id:species.id,species,level,pokemon,boss,faction:pokemon?'player':'wild',hp:Math.max(0,Math.min(maximum,hp??maximum)),maxHp:maximum,status,statusTime:status?statusTime:0,shield:0,buff:0,debuff:0,invincible:0,dodgeCooldown:0,actionTime:0,castSerial:0,interruptResistance:0,angry:boss,weakened:false,captureFailures:0,attackCycle:0};
}
export function createFieldActor(pokemon,species){
 if(!validSpecies(species)||species.id!==pokemon?.id||!pokemon.uid||!Number.isInteger(pokemon.level)||pokemon.level<1||pokemon.level>JOHTO_LEVEL_CAP||!Number.isFinite(pokemon.hp)||pokemon.hp<0)throw Error('동료 개체와 실제 포켓몬 정보가 필요해요.');
 return actor(species,pokemon.level,{pokemon,hp:pokemon.hp,status:pokemon.status||null,statusTime:pokemon.statusTime??6});
}
function syncFieldActor(a){if(a?.pokemon){a.pokemon.hp=Math.max(0,a.hp);a.pokemon.status=a.status;a.pokemon.statusTime=a.statusTime;}return a;}
function clearBossActions(b){
 b.pending.length=0;b.projectiles.length=0;b.dashes.length=0;b.bufferedAttack=null;
 if(b.hero.dash?.target===b.enemy)b.hero.dash=null;
 b.enemy.dash=null;b.enemy.recoil=null;b.enemy.actionTime=0;b.enemy.action=null;b.enemy.castSerial++;
}
function sync(b){
 syncFieldActor(b.hero);
 rememberCooldowns(b.cooldownGame);
 if(b.phase!=='captured'){
  if(b.hero.hp<=0)b.phase='defeated';
  else if(b.enemy.boss && b.enemy.hp<=0){
   if(!b.enemy.weakened)clearBossActions(b);
   b.enemy.hp=0;b.enemy.weakened=true;b.enemy.angry=false;b.phase='weakened';
  }else if(b.enemy.hp<=0){b.enemy.fainted=true;b.phase='fainted';}
  else if(b.enemy.hp<=b.enemy.maxHp/2 && enterFinalStage(b.guardian))clearBossActions(b);
 }
 b.telegraph=running(b)&&b.pending.some(t=>t.source===b.enemy&&!t.trapPulse&&t.delay>0&&t.serial===b.enemy.castSerial);
 return b;
}
export function supportedBattleMoves(partner,species,movesById){
 // The released core repairs unsupported IDs. Repair only a display copy here:
 // an older/newer expedition's saved move choices must never be erased.
 const display=structuredClone(partner);
 if(Array.isArray(display.moveIds)){
  if(!Array.isArray(display.knownMoveIds))display.knownMoveIds=[...display.moveIds];
  if(!Array.isArray(display.pendingMoveIds))display.pendingMoveIds=[];
 }
 const moves=pokemonMoves(display,species,movesById);
 for(const key of ['moveIds','knownMoveIds','pendingMoveIds'])if(!Array.isArray(partner[key]))partner[key]=[...display[key]];
 return moves;
}
export function createBattle(species,partner,options={}){
 const {partnerSpecies,legendary=false,eventId=null,level,random=Math.random,distance=2.2,typeChart}=options;
 if(!validSpecies(species)||!validSpecies(partnerSpecies)||!partner?.uid||!Number.isInteger(partner.level)||partner.level<1||partner.level>JOHTO_LEVEL_CAP||!Number.isInteger(level)||level<1||level>JOHTO_LEVEL_CAP||!Number.isFinite(partner.hp)||partner.hp<0||typeof random!=='function'||!typeChart||typeof typeChart!=='object')throw Error('실제 포켓몬·기술·타입 정보와 유효한 레벨이 필요해요.');
 const movesById=mapMoves(options);if(!(movesById instanceof Map)||!movesById.size)throw Error('관동 전투 기술 데이터가 필요해요.');
 const activeMoves=supportedBattleMoves(partner,partnerSpecies,movesById);for(const move of activeMoves)cooldownSeconds(move);
 const previous=options.heroActor,reuse=previous?.pokemon===partner&&previous.pokemon.uid===partner.uid&&previous.species?.id===partner.id&&validSpecies(previous.species);
 const hero=reuse?previous:createFieldActor(partner,partnerSpecies);
 if(reuse){hero.species=partnerSpecies;hero.level=partner.level;hero.maxHp=maxHP(partnerSpecies,partner.level);hero.hp=Math.max(0,Math.min(hero.maxHp,partner.hp));hero.status=partner.status||null;hero.statusTime=partner.statusTime??hero.statusTime??6;}
 const oldEnemy=options.enemyActor,reuseEnemy=oldEnemy?.id===species.id&&oldEnemy.species?.id===species.id&&oldEnemy.level===level&&oldEnemy.boss===!!legendary&&oldEnemy.hp>0&&!oldEnemy.captured&&!oldEnemy.fainted&&!oldEnemy.capturing;
 const enemy=reuseEnemy?oldEnemy:actor(species,level,{boss:legendary});enemy.species=species;if(!reuseEnemy)enemy.attackTimer=2+random()*3;
 if(legendary&&!reuseEnemy)hero.invincible=Math.max(hero.invincible||0,4);
 const cooldownGame=options.cooldownGame||{player:hero,activeMoves,cooldowns:[],basicCooldown:0,save:{collection:options.collection||[partner]},emit:noEvent};
 if(cooldownGame.player!==hero||!Array.isArray(cooldownGame.activeMoves)||!Array.isArray(cooldownGame.cooldowns)||!Array.isArray(cooldownGame.save?.collection))throw Error('같은 동료의 공통 기술 재사용 상태가 필요해요.');
 if(!options.cooldownGame)readCooldowns(cooldownGame);
 const battle={speciesId:species.id,eventId,legendary:!!legendary,level,hero,enemy,activeMoves:cooldownGame.activeMoves,movesById,typeChart,cooldownGame,phase:'active',turn:0,telegraph:false,captureAttempts:0,captureCooldown:0,distance:Math.max(0,Number(distance)||0),random,pending:[],projectiles:[],dashes:[],elapsed:0};
 battle.guardian=legendary?createGuardian(options.guardianRealm,species.id):null;
 battle.protectedEscapeCast=options.protectedEscapeCast||(()=>false);battle.areaTargets=options.areaTargets||null;battle.battleKey=options.battleKey??null;battle.fieldActor=options.fieldActor||null;
 for(const[name,target,key]of[['hp',enemy,'hp'],['maxHp',enemy,'maxHp'],['heroHp',hero,'hp'],['heroMaxHp',hero,'maxHp'],['attackIn',enemy,'attackTimer']])Object.defineProperty(battle,name,{enumerable:true,get:()=>target[key],set:value=>{target[key]=value;}});
 Object.defineProperty(battle,'bufferedAttack',{enumerable:true,get:()=>hero.bufferedAttack?.battle===battle?hero.bufferedAttack:null,set:value=>{if(value)hero.bufferedAttack={...value,battle};else if(hero.bufferedAttack?.battle===battle)hero.bufferedAttack=null;}});
 Object.defineProperties(battle,{cooldowns:{enumerable:true,get:()=>cooldownGame.cooldowns},basicCooldown:{enumerable:true,get:()=>cooldownGame.basicCooldown,set:v=>{cooldownGame.basicCooldown=v;}},cooldown:{enumerable:true,get:()=>Math.max(hero.actionTime,battle.captureCooldown)},guard:{enumerable:true,get:()=>hero.invincible>0}});
 return sync(battle);
}

function castDelay(move,basic,distance){
 const e=move.engine;
 if(['heal','shield','buff'].includes(e.template))return 0;
 if(['ground-aoe','radial-aoe','trap'].includes(e.template))return Math.max(.5,e.castTime);
 if(['projectile','homing'].includes(e.template))return (basic?.06:e.castTime)+distance/(e.projectileSpeed||18);
 if(e.template==='dash')return (basic?.08:e.castTime)+Math.min(.42,Math.max(0,distance-2.2)/19+.04);
 return basic?.1:e.castTime;
}
function provoke(b,move,basic){
 if(!b.enemy.angry&&b.enemy.attackCycle===0)b.enemy.attackTimer=openingResponseDelay(move,{basic,distance:b.distance,contact:worldPosition(b.hero)&&worldPosition(b.enemy)?contactReach(b.hero,b.enemy):2.2});
 b.enemy.angry=true;
}
function scheduleMove(b,source,target,move,{basic=false,random=b.random}={}){
 const e=move.engine,serial=++source.castSerial,spatial=spatialSnapshot(source,target,move),count=e.template==='multi-hit'?(e.hitCount||3):1;
 const delay=spatial&&['projectile','homing'].includes(e.template)?(basic?.06:e.castTime):spatial&&e.template==='dash'?(basic?.08:e.castTime):castDelay(move,basic,b.distance);
 source.actionTime=basic?.3:e.castTime+.22;
 if(e.template==='multi-hit')source.actionTime=Math.max(source.actionTime,e.castTime+(count-1)*.14+.14);
 if(e.template==='heal'){source.hp=Math.min(source.maxHp,source.hp+Math.round(source.maxHp*(e.healFraction||.35)));return {delay,serial};}
 if(e.template==='shield'){source.shield=6;return {delay,serial};}
 if(e.template==='buff'){source.buff=9;return {delay,serial};}
 const guardianBudget=b.guardian && source===b.enemy && target===b.hero ? {remaining:Math.ceil(target.maxHp*.30)} : null;
 const kind=spatial&&['projectile','homing'].includes(e.template)?'projectile-release':spatial&&e.template==='dash'?'dash-release':'impact';
 for(let i=0;i<count;i++)b.pending.push({kind,delay:delay+i*.14,source,target,move,serial,guardianBudget,multiplier:count>1?1/count:1,knockbackScale:i<count-1?0:1,random,spatial});
 if(e.template==='trap')for(let i=1;i<=3;i++)b.pending.push({kind:'impact',delay:delay+i*.8,source,target,move,serial,guardianBudget,multiplier:.16,random,spatial,trapPulse:true});
 return {delay,serial};
}

// The argument object selects the released game's ordinary basic action (-1)
// or one of the actual four move slots. There is no generic damage fallback.
export function attackBattle(battle,{slot=-1,random=battle?.random||Math.random}={}){
 if(!running(battle)||battle.phase==='weakened'||battle.guardian?.phase==='transition'||!canAct(battle.hero)||battle.capture)return {ok:false,reason:'지금은 기술을 사용할 수 없어요.'};
 const b=battle,p=b.hero;refreshDistance(b);
 if(p.actionTime>.08){if(p.actionTime<.22)b.bufferedAttack={slot,expires:b.elapsed+.3};return {ok:false,buffered:!!b.bufferedAttack};}
 if(!Number.isInteger(slot)||slot< -1||slot>=b.activeMoves.length)return {ok:false,reason:'기술 슬롯을 확인해 주세요.'};
 const basic=slot<0,base=basic?b.movesById.get(p.species.basicActionId||33):b.activeMoves[slot];
 if(!base?.engine)return {ok:false,reason:'사용할 기술 데이터가 없어요.'};
 const move=basic?{...base,engine:{...base.engine,range:3.8,power:Math.round(base.engine.power*.58),castTime:.12},feedback:{...base.feedback,tier:'light'}}:base;
 if((basic?b.basicCooldown:b.cooldowns[slot])>0)return {ok:false,reason:'기술을 다시 준비하고 있어요.'};
 const self=['heal','buff','shield'].includes(move.engine.template);
 const objective=guardianArt(b.guardian)?.targetPoint?.(b.guardian,worldPosition(p),move);
 if(!self&&!objective&&(b.enemy.hp<=0||b.distance>move.engine.range+.001))return {ok:false,reason:'기술이 닿는 거리로 다가가 주세요.'};
 if(basic)b.basicCooldown=.9;else b.cooldownGame.cooldowns[slot]=cooldownSeconds(move);
 rememberCooldowns(b.cooldownGame);
 if(move.engine.power>0||move.engine.template==='debuff'&&(move.engine.status&&move.engine.status!=='none'||move.engine.statChanges?.length))provoke(b,move,basic);
 let delay;
 if(objective){
  delay=basic?.1:Math.max(.1,move.engine.castTime);
  p.actionTime=delay+.18;
  b.pending.push({kind:'guardian-objective',delay,serial:++p.castSerial,source:p,move,objective,cycle:b.guardian.cycle});
 }else ({delay}=scheduleMove(b,p,b.enemy,move,{basic,random}));
 b.turn++;sync(b);
 return {ok:true,objective,queued:delay>0,moveId:move.id,move,slot,basic,castTime:delay,damage:0,weakened:false};
}

function remainingHp(b,actor,damage){
 const floor=actor===b.enemy&&b.guardian?.stage===1 ? Math.min(actor.hp,Math.floor(actor.maxHp/2)) : 0;
 return Math.max(floor,actor.hp-damage);
}
function impact(b,task){
 const {source,target,move,multiplier,random}=task,e=move.engine;
 if(b.phase==='weakened'||b.guardian?.phase==='transition'||(source===b.enemy&&source.hp<=0)||target===b.enemy&&b.guardian?.concealed)return null;
 if(task.trapPulse){if(source.hp<=0||task.spatial&&!task.spatial.armed)return null;}
 else if(!task.released&&(!canAct(source)||source.castSerial!==task.serial))return null;
 if(task.spatial&&e.template==='trap'&&!task.trapPulse)task.spatial.armed=true;
 if(target.hp<=0||target.capturing||target.invincible>0||!task.released&&!inImpactSpace(b,task))return null;
 if(e.template==='dash'&&!task.spatial&&b.distance>2.2&&!canMove(source))return null;
 const occupiedAtHit=!!target.status,result=damageFormula(source,target,move,b.typeChart,random);
 if(source.faction==='player'&&target.faction==='wild'&&!target.angry&&target.attackCycle===0)target.attackTimer=WILD_OPENING_REACTION_SECONDS;
 if(result.effectiveness===0){target.angry=true;return {type:'immune',source:source.faction,target:target.faction,sourceActor:source,targetActor:target,battleKey:b.battleKey,moveId:move.id,damage:0,effectiveness:0};}
 const critical=result.damage>0&&random()<.0625;
 let damage=Math.round(result.damage*(critical?1.4:1)*multiplier*(source.buff>0?1.35:1)*(source.debuff>0?.7:1)*(target.shield>0?.3:1)*(target===b.enemy&&b.guardian?.phase==='recovery'?1.25:1));
 if(source.boss)damage=Math.round(damage*.75);
 if(task.maxDamage!==undefined)damage=Math.min(damage,task.maxDamage);
 else if(b.guardian && source===b.enemy && target===b.hero){
  // Spread one ordinary cast's budget across its hits. Marked guardian specials set their own cap.
  const totalWeight=e.template==='trap' && task.guardianBudget ? 1+.16*3 : 1;
  const share=Math.min(1,Math.max(0,multiplier/totalWeight));
  damage=Math.min(damage,Math.ceil(target.maxHp*.30*share),task.guardianBudget?.remaining??Infinity);
 }
 if(damage>0&&!crowdDamageGrace(target,source))return null;
 if(damage>0)crowdDamageGrace(target,source,{commit:true});
 const oldHp=target.hp;
 target.hp=remainingHp(b,target,damage);target.angry=true;
 if(task.guardianBudget)task.guardianBudget.remaining-=oldHp-target.hp;
 if(b.guardian&&source===b.hero&&target===b.enemy&&target.hp<oldHp){
  if(b.guardian.phase==='recovery')b.guardian.counterDamage=oldHp-target.hp;
  else if(b.guardian.kind==='ember'&&b.guardian.phase==='warning')breakEmberCharge(b.guardian,worldPosition(b.hero));
  guardianArt(b.guardian)?.onStrike?.(b.guardian,worldPosition(b.hero),move,oldHp-target.hp);
 }
 clearFrozenSleepByDamage(target,Math.min(oldHp-target.hp,damage));
 if(damage>0){target.hit=critical?.22:.13;target.invincible=Math.max(target.invincible||0,.065);target.dash=null;const recoil=b.resolveHitReaction?.(source,target,move,{damage,effectiveness:result.effectiveness,critical,knockbackScale:task.knockbackScale??1});if(recoil){target.recoil=recoil;target.action='recoil';target.actionTime=recoil.duration;}}
 if(move.type==='psychic'&&damage>0)target.suspension=.3;
 const protectedCast=b.protectedEscapeCast(target);
 if(!protectedCast&&(!target.boss||move.feedback?.tier==='signature'&&target.interruptResistance<=0)){target.castSerial++;if(target.boss)target.interruptResistance=3.5;}
 if(e.recoilFraction&&damage>0)source.hp=remainingHp(b,source,Math.round(Math.min(oldHp,damage)*e.recoilFraction));
 const statusApplied=e.status&&e.status!=='none'&&random()<(move.power===0?1:e.statusChance)&&applyStatus(target,e.status,e.statusDuration||6,{occupiedAtHit});
 if(statusApplied&&IMMOBILE_STATUSES.includes(target.status)){target.dash=null;if(HARD_STATUSES.includes(target.status)||!protectedCast)target.castSerial++;}
 if(e.template==='debuff'&&!target.status)target.debuff=7;
 if(e.drainFraction)source.hp=Math.min(source.maxHp,source.hp+Math.round(damage*e.drainFraction));
 return {type:'hit',source:source.faction,target:target.faction,sourceActor:source,targetActor:target,battleKey:b.battleKey,moveId:move.id,damage:oldHp-target.hp,calculatedDamage:damage,effectiveness:result.effectiveness,critical,statusApplied:!!statusApplied,status:target.status};
}
function resolveTask(b,task){
 if(task.kind==='guardian-objective'){
  const g=b.guardian,source=task.source;
  if(b.phase!=='active'||source!==b.hero||!canAct(source)||source.castSerial!==task.serial||g?.cycle!==task.cycle)return [];
  const removed=guardianArt(g)?.strikeTarget?.(g,worldPosition(source),task.move,worldPosition(b.enemy),task.objective);
  return removed ? [{type:'objective-hit',sourceActor:source,point:task.objective,moveId:task.move.id}] : [];
 }
 if(task.source!==b.hero||!['ground-aoe','radial-aoe','cone','trap'].includes(task.move.engine.template)||typeof b.areaTargets!=='function')return [impact(b,task)].filter(Boolean);
 const seen=new Set(),events=[],targets=[{battle:b,actor:task.target},...(b.areaTargets()||[])];
 for(const entry of targets){const other=entry?.battle,target=entry?.actor;if(!other||!target||seen.has(target)||target.faction!=='wild'||target.hp<=0)continue;seen.add(target);
  const hit=impact(other,{...task,target});sync(other);if(hit)events.push(hit);
 }
 return events;
}
export function applyBattleHit(b,source,target,move,{multiplier=1,random=b?.random||Math.random,knockbackScale=1,maxDamage}={}){
 if(!running(b)||!source||!target||!move?.engine)return null;const before=b.enemy.weakened;
 const result=impact(b,{source,target,move,multiplier,random,knockbackScale,maxDamage,released:true});sync(b);
 return result?{...result,weakened:!before&&b.enemy.weakened,fainted:b.phase==='fainted',defeated:b.phase==='defeated'}:null;
}
function releaseSpatial(b,task){
 const {source,target,move}=task;
 if(!canAct(source)||source.castSerial!==task.serial||target.hp<=0)return null;
 if(task.kind==='projectile-release'){
  const position=emission(source);if(!position)return null;
  b.projectiles.push({position,direction:task.spatial.aim.clone().sub(position).normalize(),speed:move.engine.projectileSpeed||18,life:2.5,homing:move.engine.template==='homing',task});return null;
 }
 if(inImpactSpace(b,task))return impact(b,task);
 if(!canMove(source))return null;
 const from=worldPosition(source),to=worldPosition(target),distance=from.distanceTo(to),direction=to.sub(from);direction.y=0;direction.normalize();
 const time=Math.min(.42,(distance-contactReach(source,target))/19+.04),dash={direction,time,speed:19,target,move,serial:source.castSerial};
 source.dash=dash;b.dashes.push({task,dash,remaining:time});source.actionTime=Math.max(source.actionTime,time);return null;
}
function advanceSpatial(b,dt,events){
 for(let i=b.dashes.length-1;i>=0;i--){
  const d=b.dashes[i],{task}=d,{source}=task;if(source.capturing)continue;d.remaining-=dt;
  const valid=canMove(source)&&source.castSerial===task.serial;
  if(valid&&inImpactSpace(b,task)){const hit=impact(b,task);if(hit)events.push(hit);if(source.dash===d.dash)source.dash=null;b.dashes.splice(i,1);}
  else if(!valid||d.remaining<=0||source.dash!==d.dash){if(source.dash===d.dash)source.dash=null;b.dashes.splice(i,1);}
 }
 for(let i=b.projectiles.length-1;i>=0;i--){
  const q=b.projectiles[i],at=visualPosition(q.task.target);q.life-=dt;
  if(!at){b.projectiles.splice(i,1);continue;}at.y+=.7;
  if(q.homing)q.direction.lerp(at.clone().sub(q.position).normalize(),dt*7).normalize();
  q.position.addScaledVector(q.direction,q.speed*dt);
  if(q.position.distanceTo(at)<1.05&&q.task.target.hp>0){const hit=impact(b,{...q.task,released:true});if(hit)events.push(hit);q.life=0;}
  if(q.life<=0)b.projectiles.splice(i,1);
 }
}
function tickActor(a,dt){
 for(const key of ['invincible','shield','buff','debuff','dodgeCooldown','actionTime','interruptResistance','hit','suspension','phaseDodge','signatureTime'])a[key]=Math.max(0,(a[key]||0)-dt);
 if(!a.actionTime)a.action=null;
 if(['burn','poison'].includes(a.status)&&a.hp>1)a.hp=Math.max(1,a.hp-dt*a.maxHp*.012);
 tickCombatStatus(a,dt);
}
export function tickFieldActor(a,dt,{syncPokemon=!!a?.pokemon}={}){if(!a||a.capturing||!Number.isFinite(dt)||dt<=0||dt>.25)return null;tickActor(a,dt);if(a.faction==='wild'&&Number.isFinite(a.attackTimer))a.attackTimer-=dt;return syncPokemon?syncFieldActor(a):a;}
export function enemyEngaged(b,distance=b.distance){return !!b&&(b.enemy.boss||b.enemy.angry||(b.enemy.species.ai||[]).some(v=>['aggressive','territorial','ambush'].includes(v))&&distance<9);}
export function battleHasPendingEffects(b){return !!b&&b.hero?.hp>0&&(b.projectiles.length>0||b.dashes.length>0||b.pending.some(t=>t.source.hp>0&&(t.trapPulse||t.source===b.hero&&['ground-aoe','radial-aoe','cone','trap'].includes(t.move.engine.template))));}
function enemyMove(b){
 const a=b.enemy,reach=worldPosition(a)&&worldPosition(b.hero)?contactReach(a,b.hero):2.2,candidates=usableMoves(a.species,a.level,b.movesById).filter(m=>(m.engine?.power||0)>0&&m.engine.range>=b.distance&&(a.status!=='trap'||m.engine.template!=='dash'||b.distance<=reach));
 const signature=b.movesById.get(a.species.signatureMoveId);if(a.boss&&signature&&signature.engine.range>=b.distance&&!candidates.includes(signature))candidates.push(signature);
 candidates.sort((x,y)=>(y.engine.power||y.power)-(x.engine.power||x.power));
 return candidates.length?candidates[a.attackCycle%candidates.length]:b.movesById.get(33);
}
function advanceGuardian(b,dt,random,events){
 const g=b.guardian,model=b.enemy.model;
 if(!g||!model)return;
 if(b.phase!=='active'||b.capture||!canAct(b.enemy)||!canMove(b.enemy)){
  if(guardianBusy(g)&&g.phase!=='opening'&&(g.phase!=='transition'||b.phase!=='active')){
   cancelGuardian(g);
   if(g.pose){model.position.y=g.pose.y;b.enemy.combatPositionVersion=(b.enemy.combatPositionVersion||0)+1;}
   if(!b.capture)model.visible=true;
   g.pose=null;
  }
  if(b.phase!=='active')g.phase='finished';
  return;
 }
 const ready=!b.enemy.actionTime&&!b.enemy.recoil&&!b.pending.some(t=>t.source===b.enemy)&&!b.projectiles.some(p=>p.task.source===b.enemy)&&!b.dashes.some(d=>d.task.source===b.enemy);
 const previousCast=g.castMoveId, previousCycle=g.cycle;
 const hit=stepGuardian(g,dt,worldPosition(b.hero),visualPosition(b.enemy),{random,canStart:ready,healthFraction:b.enemy.hp/b.enemy.maxHp});
 if(g.castMoveId && (g.phase==='active'||g.phase==='warning') && (g.castMoveId!==previousCast || g.cycle!==previousCycle)){
  const move=b.movesById.get(g.castMoveId);
  if(move)events.push({type:'guardian-cast',move,moveId:move.id,sourceActor:b.enemy,targetActor:b.hero});
 }
 if(g.healAmount>0){
  const restored=Math.min(g.healAmount,Math.max(0,Math.floor(b.enemy.maxHp/2)-b.enemy.hp));
  g.healAmount=0;
  if(restored>0 && b.enemy.hp>0){b.enemy.hp+=restored;events.push({type:'guardian-heal',moveId:105,amount:restored,sourceActor:b.enemy});}
 }
 if(g.pose){
  const p=g.pose;
  if(model.position.x!==p.x||model.position.y!==p.y||model.position.z!==p.z){
   Object.assign(model.position,{x:p.x,y:p.y,z:p.z});b.enemy.combatPositionVersion=(b.enemy.combatPositionVersion||0)+1;
  }
  if(model.rotation){
   if(Number.isFinite(g.facingYaw))model.rotation.y=g.facingYaw;
   else if(g.kind==='rainbow' && g.stage===1 && !guardianArt(g) && g.start && g.end)model.rotation.y=Math.atan2(g.end.x-g.start.x,g.end.z-g.start.z);
  }
 }
 model.visible=!g.concealed;
 if(hit){
  const maxDamage=Math.ceil(b.hero.maxHp*(g.stage===2 ? .2 : .4));
  const event=applyBattleHit(b,b.enemy,b.hero,b.movesById.get(g.strikeMoveId||g.castMoveId||g.spec.move),{multiplier:g.spec.power,random,knockbackScale:.4,maxDamage});
  if(event)events.push(event);
 }
}
export function tickBattle(battle,dt,{random=battle?.random||Math.random,advanceHero=true,advanceCooldowns=true}={}){
 if((!running(battle)&&!battleHasPendingEffects(battle))||!Number.isFinite(dt)||dt<=0||dt>.25)return null;
 const b=battle,wasWeakened=b.enemy.weakened,events=[];refreshDistance(b);b.elapsed+=dt;b.captureCooldown=Math.max(0,b.captureCooldown-dt);
 if(advanceHero)tickActor(b.hero,dt);if(b.phase==='active'&&!b.enemy.capturing)tickActor(b.enemy,dt);if(advanceCooldowns)tickCooldowns(b.cooldownGame,dt);
 if(b.guardian?.stage===1 && b.enemy.hp<=b.enemy.maxHp/2)sync(b);
 const due=[];b.pending=b.pending.filter(task=>{task.delay-=dt;if(task.delay<=1e-9){due.push(task);return false;}return true;});
 for(const task of due){if(task.kind==='projectile-release'||task.kind==='dash-release'){const event=releaseSpatial(b,task);if(event)events.push(event);}else events.push(...resolveTask(b,task));sync(b);if(b.hero.hp<=0||b.phase==='weakened'||b.guardian?.phase==='transition')break;}
 if(b.phase==='active'&&b.bufferedAttack&&b.hero.actionTime<=.08){const queued=b.bufferedAttack;b.bufferedAttack=null;if(queued.expires>=b.elapsed){const result=attackBattle(b,{slot:queued.slot,random});if(result.ok)events.push({type:'windup',source:'player',sourceActor:b.hero,targetActor:b.enemy,battleKey:b.battleKey,moveId:result.moveId,move:result.move,basic:result.basic,objective:result.objective,castTime:result.castTime});}}
 advanceGuardian(b,dt,random,events);
 if(b.phase==='active'&&!b.enemy.capturing&&!guardianBusy(b.guardian)){b.enemy.attackTimer-=dt;if(enemyEngaged(b)&&b.distance<16&&b.enemy.attackTimer<=0&&canAct(b.enemy)&&b.enemy.actionTime===0&&!b.enemy.recoil){const move=enemyMove(b),reach=worldPosition(b.enemy)&&worldPosition(b.hero)?contactReach(b.enemy,b.hero):2.2;if(move?.engine&&b.distance<=move.engine.range+.001&&(b.enemy.status!=='trap'||move.engine.template!=='dash'||b.distance<=reach)){b.enemy.attackCycle++;let chosen=move;if(b.enemy.boss&&!b.guardian&&b.enemy.hp<b.enemy.maxHp*.5&&b.enemy.attackCycle%3===0)chosen={...move,engine:{...move.engine,template:b.enemy.id===145?'beam':'ground-aoe',range:24,radius:b.enemy.id===150?6:4,castTime:1.1},feedback:{...move.feedback,tier:'signature'}};const {delay}=scheduleMove(b,b.enemy,b.hero,chosen,{random});events.push({type:'windup',source:'wild',sourceActor:b.enemy,targetActor:b.hero,battleKey:b.battleKey,moveId:chosen.id,move:chosen,castTime:delay});b.enemy.attackTimer=b.enemy.boss?2.6:3.1+random()*1.4;}}}
 if(b.hero.hp>0)advanceSpatial(b,dt,events);sync(b);
 let captureResult=null;if(running(b)&&b.capture){b.capture.time+=dt;if(b.capture.time>=3.9-1e-9){captureResult=b.capture.result;b.capture=null;b.enemy.capturing=false;if(captureResult.caught){b.enemy.captured=true;b.phase='captured';}else{b.enemy.captureFailures++;b.enemy.angry=!b.enemy.weakened;b.phase=b.enemy.weakened?'weakened':'active';}}}
 const weakened=!wasWeakened&&b.enemy.weakened,fainted=b.phase==='fainted',defeated=b.phase==='defeated';
 if(!events.length&&!weakened&&!fainted&&!defeated&&!captureResult)return null;
 return {damage:events.filter(e=>e.target==='player').reduce((n,e)=>n+e.damage,0),dealt:events.filter(e=>e.target==='wild').reduce((n,e)=>n+e.damage,0),weakened,fainted,defeated,events,...(captureResult?{captureResult}:{})};
}
export function guardBattle(battle){
 if(battle?.phase!=='active'||!dodgeFieldActor(battle.hero))return false;sync(battle);return true;
}
export function dodgeFieldActor(p){
 if(!canDodge(p)||p.dodgeCooldown>0)return false;
 p.castSerial=(p.castSerial||0)+1;p.recoil=null;p.actionTime=0;
 // A dodge may overlap longer opening or capture protection.
 p.invincible=Math.max(p.invincible||0,.45);p.dodgeCooldown=1.5;
 if(p.species.types.some(t=>['psychic','ghost'].includes(t)))p.phaseDodge=.3;
 return true;
}
export function tickFieldCooldowns(collection,dt){
 if(!Array.isArray(collection)||!Number.isFinite(dt)||dt<=0||dt>.25)return false;
 tickCooldowns({player:{pokemon:{cooldowns:{},basicCooldown:0}},activeMoves:[],cooldowns:[],basicCooldown:0,save:{collection},emit:noEvent},dt);
 return true;
}
export function throwAtBattle(battle,species,inventory,random=battle?.random||Math.random,{ball='poke-ball',deferResolution=false}={}){
 if(!running(battle)||!canAct(battle.hero)||(!battle.enemy.boss&&battle.enemy.hp<=0))return {ok:false,reason:'지금은 포획할 수 없는 대상이에요.'};
 if(battle.capture)return {ok:false,reason:'포획 결과를 기다려 주세요.'};
 if(refreshDistance(battle)>18)return {ok:false,reason:'포켓몬에게 조금 더 가까이 다가가 주세요.'};
 if(battle.captureCooldown>0)return {ok:false,reason:'잠시 뒤 다시 던져 주세요.'};
 if(battle.enemy.boss&&(battle.enemy.hp!==0||battle.phase!=='weakened'))return {ok:false,reason:'전설의 체력을 0으로 낮춘 뒤 볼을 던질 수 있어요.'};
 if(!BALLS[ball]||!Number.isInteger(inventory?.[ball])||inventory[ball]<1)return {ok:false,reason:'선택한 볼이 부족해요.'};
 const b=battle,target=b.enemy;inventory[ball]--;b.captureAttempts++;b.captureCooldown=.2;b.hero.invincible=Math.max(b.hero.invincible,CAPTURE_SAFETY_SECONDS);
 const retry=target.weakened?Math.min(.65,.2+target.captureFailures*.12):Math.min(.24,target.captureFailures*.06);
 const chance=Math.min(.98,captureChance(target.species,target.hp,target.maxHp,ball,target.status)+retry),caught=random()<chance;
 const result={ok:true,caught,chance,remaining:inventory[ball],ball};
 if(deferResolution){b.capture={time:0,result};target.capturing=true;sync(b);return {...result,deferred:true};}
 if(caught){target.captured=true;b.phase='captured';}else{target.captureFailures++;target.angry=!target.weakened;}
 sync(b);return result;
}
