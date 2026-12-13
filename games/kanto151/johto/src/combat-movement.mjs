import {guardianBusy} from './guardian-patterns.mjs';
import * as THREE from '../../vendor/three.module.js';
import {contactReach} from '../../src/combat-feedback.mjs';
import {canMove,canDodge} from '../../src/status-rules.mjs';
import {inHabitat} from './wildlife-roaming.mjs';
import {moveInCoastal} from './coastal-layout.mjs';
import {moveInViolet} from './violet-layout.mjs';
import {moveInAlph} from './alph-layout.mjs';
import {moveInAzalea} from './azalea-layout.mjs';
import {moveInGoldenrod} from './goldenrod-layout.mjs';
import {moveInEcruteak} from './ecruteak-layout.mjs';
import {moveInOlivine} from './olivine-layout.mjs';
import {moveInMahogany} from './mahogany-layout.mjs';
import {moveInIce} from './ice-layout.mjs';
import {moveInBlackthorn} from './blackthorn-layout.mjs';
import {moveInDragonDen} from './dragon-den-layout.mjs';
import {moveInInterior} from './ecruteak-interiors.mjs';
import {moveInWhirlInterior} from './whirl-interiors.mjs';
import {isJourneyRegion,moveInJourney} from './journey-layout.mjs';
import {moveWildToward,wildLocomotionProfile} from '../../src/wild-roaming.mjs';
import {SWIMMERS} from '../../src/ecology.mjs';
import {enemyEngaged,dodgeFieldActor} from './combat.mjs';

// Released Kanto Game.dodge / updateWild values. Status permissions and Johto's
// existing map movement functions are shared directly; this module never owns
// damage, dodge invulnerability, cooldowns, accounts or saved positions.
export const KANTO_DODGE_MOTION=Object.freeze({duration:.3,speed:21});
export const KANTO_PURSUIT_MOTION=Object.freeze({speed:2.8,bossSpeed:3.8,stopDistance:2.2,maxDistance:26});
const movers={wakaba:moveInCoastal,violet:moveInViolet,ruins_alph:moveInAlph,ilex:moveInAzalea,goldenrod:moveInGoldenrod,ecruteak:moveInEcruteak,whirl:moveInOlivine,mahogany:moveInMahogany,ice_path:moveInIce,blackthorn:moveInBlackthorn,dragon_den:moveInDragonDen};
const dodgeContexts=new WeakMap();
const fieldContexts=new WeakMap();
const live=b=>!!b&&['active','weakened'].includes(b.phase)&&b.hero?.hp>0&&b.enemy?.hp>0;
const worldPosition=node=>node?.getWorldPosition?node.getWorldPosition(new THREE.Vector3()):new THREE.Vector3(node?.position?.x||0,node?.position?.y||0,node?.position?.z||0);

function inputDirection(scene){
 const keys=scene.keys||new Set(),input=scene.input||{};
 let x=(Number(input.x)||0)+(keys.has('KeyD')||keys.has('ArrowRight')?1:0)-(keys.has('KeyA')||keys.has('ArrowLeft')?1:0);
 let z=(Number(input.z)||0)+(keys.has('KeyS')||keys.has('ArrowDown')?1:0)-(keys.has('KeyW')||keys.has('ArrowUp')?1:0);
 const length=Math.hypot(x,z),yaw=scene.orbit?.yaw||0;
 if(length>.1){if(length>1){x/=length;z/=length;}return new THREE.Vector3(x*Math.cos(yaw)+z*Math.sin(yaw),0,-x*Math.sin(yaw)+z*Math.cos(yaw));}
 const node=scene.partner,direction=node?.getWorldDirection?node.getWorldDirection(new THREE.Vector3()):new THREE.Vector3(Math.sin(node?.rotation?.y||0),0,Math.cos(node?.rotation?.y||0));
 direction.y=0;return direction.lengthSq()>1e-8?direction.normalize():new THREE.Vector3(0,0,1);
}

/** Call AFTER guardBattle succeeds. It already owns Kanto's .45 invulnerability
 * and 1.5 cooldown; this helper adds only its missing .3-second physical dash.
 */
export function startBattleDodge(scene,battle){
 if(!live(battle)||scene.disposed||scene.arrival?.active||!canDodge(battle.hero)||battle.hero.dash?.dodge)return false;
 battle.hero.dash={direction:inputDirection(scene),time:KANTO_DODGE_MOTION.duration,speed:KANTO_DODGE_MOTION.speed,dodge:true};
 dodgeContexts.set(battle.hero,{scene,epoch:scene.epoch,region:scene.region});return true;
}
function fieldContext(actor){let b=fieldContexts.get(actor);if(!b){b={hero:actor,enemy:{hp:1},phase:'active'};fieldContexts.set(actor,b);}return b;}
export function startFieldDodge(scene,actor){if(!actor||scene.disposed||scene.arrival?.active||!canDodge(actor)||actor.dodgeCooldown>0)return false;if(!dodgeFieldActor(actor))return false;return startBattleDodge(scene,fieldContext(actor));}
export function tickFieldMovement(scene,actor,dt){
 if(!actor||scene.disposed||scene.arrival?.active||!Number.isFinite(dt)||dt<=0||dt>.25)return null;
 const b=fieldContext(actor),recoiling=!!actor.recoil,recoiled=moveRecoil(scene,b,actor,dt),dodged=moveDodge(scene,b,dt)||recoiled;
 if(actor.model)actor.model.visible=(actor.phaseDodge||0)<.04||(actor.phaseDodge||0)>.24;
 return {dodged,moved:dodged,dodging:!!actor.dash,recoiling};
}

function legacyWalkable(scene,x,z){
 if(Math.abs(x)>23||Math.abs(z)>23)return false;
 return (scene.solids||[]).every(s=>s.halfWidth!=null?Math.abs(x-s.x)>=s.halfWidth+.47||Math.abs(z-s.z)>=s.halfDepth+.47:Math.hypot(x-s.x,z-s.z)>=s.radius+.47);
}
function resolveStaticStep(scene,from,to){
  if(scene.legendRealm)return scene.resolveFieldMovement(from,to);
 if(scene.caveSpace&&scene.caveSpace!=='field')return moveInWhirlInterior(scene.caveSpace,from,to);
 if(scene.towerSpace&&scene.towerSpace!=='field')return moveInInterior(scene.towerSpace,from,to);
 if(movers[scene.region])return movers[scene.region](from,to);
 if(isJourneyRegion(scene.region))return moveInJourney(scene.region,from,to);
 // The retained Silver workshop uses the scene's original small-map solids.
 if(scene.region!=='silver')return from;
 if(legacyWalkable(scene,to.x,to.z))return to;
 if(legacyWalkable(scene,to.x,from.z))return{x:to.x,z:from.z};
 if(legacyWalkable(scene,from.x,to.z))return{x:from.x,z:to.z};
 return from;
}
function resolvePlayerStep(scene,from,to){return scene.resolveFieldMovement?scene.resolveFieldMovement(from,to):resolveStaticStep(scene,from,to);}
// A resolved physical step must not invoke the scene's warp/camera reset.
// The camera follows the actor through its normal per-frame interpolation.
function commitPlayerStep(scene,point){
 if(scene.player?.position?.set)scene.player.position.set(point.x,scene.surfaceHeight?.(point.x,point.z)??scene.player.position.y,point.z);
 else scene.setPlayerPosition(point.x,point.z);
}
function enemyContext(scene,battle){
 const enemy=battle.enemy,fieldActor=scene.legendRoom?null:(battle.fieldActor||scene.wildlife?.find(a=>a.model===enemy.model)),config=fieldActor?.roamer?.config,medium=config?.medium||battle.medium||'ground',point=worldPosition(enemy.model);
 const legal=(x,z)=>{
  if(scene.isFieldPositionAllowed?.(x,z,.6,{wild:true,medium})===false)return false;
  if(config)return inHabitat(config,x,z)&&scene.wildlifeWalkable(scene.region,x,z,medium);
  if(medium==='water'&&typeof scene.wildlifeWalkable==='function')return scene.wildlifeWalkable(scene.region,x,z,medium);
  const p=resolvePlayerStep(scene,{x:point.x,z:point.z},{x,z});return Math.hypot(p.x-x,p.z-z)<.05;
 };
 const height=(x,z)=>{
  if(Number.isFinite(enemy.groundCombatY)){const lift=Math.abs(point.y-enemy.presentationAppliedY)<1e-5?enemy.presentationLift||0:0;enemy.combatVisualOffset??=point.y-lift-enemy.groundCombatY;return (scene.surfaceHeight?.(x,z)??enemy.groundCombatY)+enemy.combatVisualOffset;}
  return scene.wildlifeHeight?.(x,z,medium,scene.region)??scene.surfaceHeight?.(x,z)??point.y;
 };
 return {enemy,fieldActor,config,medium,point,legal,height};
}
function commitEnemy(scene,context,x,z){
 const {enemy,fieldActor,height}=context,y=height(x,z),world=new THREE.Vector3(x,y,z);
 if(enemy.model.parent)enemy.model.parent.worldToLocal(world);enemy.model.position.copy(world);
 enemy.presentationLift=0;enemy.combatPositionVersion=(enemy.combatPositionVersion||0)+1;
 if(Number.isFinite(enemy.groundCombatY))enemy.groundCombatY=scene.surfaceHeight?.(x,z)??enemy.groundCombatY;
 if(fieldActor){const r=fieldActor.roamer;r.x=x;r.z=z;r.targetX=x;r.targetZ=z;r.yaw=enemy.model.rotation.y;}
 if(scene.encounter===enemy.model&&scene.encounterInfo){const info=scene.encounterInfo;info.x=x;info.z=z;info.baseY=y;info.centerY=y+(info.dimensions?.y||enemy.model.userData.height||2)/2;}
}
function moveRecoil(scene,battle,actor,dt){
 const r=actor.recoil;if(!r||actor.capturing)return false;r.time+=dt;
 const speed=r.distance/r.duration*Math.max(0,1-r.time/r.duration)*2,from=actor===battle.hero?scene.playerPosition:worldPosition(actor.model),to={x:from.x+r.direction.x*speed*dt,z:from.z+r.direction.z*speed*dt};let moved=false;
 if(actor===battle.hero){const next=resolvePlayerStep(scene,from,to);moved=Math.hypot(next.x-from.x,next.z-from.z)>1e-7;if(moved)commitPlayerStep(scene,next);}
 else{const c=enemyContext(scene,battle),candidate=c.legal(to.x,to.z)?to:c.legal(to.x,from.z)?{x:to.x,z:from.z}:c.legal(from.x,to.z)?{x:from.x,z:to.z}:from;moved=Math.hypot(candidate.x-from.x,candidate.z-from.z)>1e-7;if(moved)commitEnemy(scene,c,candidate.x,candidate.z);}
 if(r.time>=r.duration)actor.recoil=null;return moved;
}
function moveDodge(scene,battle,dt){
 const hero=battle.hero,dash=hero.dash,context=dodgeContexts.get(battle.hero);
 if(!dash||!dash.dodge&&!dash.target)return false;
 if(!canMove(hero)||dash.dodge&&(!context||context.scene!==scene||context.epoch!==scene.epoch||context.region!==scene.region)||dash.target&&(dash.target.hp<=0||dash.serial!==hero.castSerial)){hero.dash=null;dodgeContexts.delete(battle.hero);return false;}
 const from=scene.playerPosition,target=dash.target?worldPosition(dash.target.model):null,reach=target?contactReach(hero,dash.target):0;
 const gap=target?Math.hypot(from.x-target.x,from.z-target.z):Infinity;
 const travel=Math.min(dash.speed*Math.min(dt,dash.time),target?Math.max(0,gap-reach):Infinity),steps=Math.max(1,Math.ceil(travel/.12));let point={x:from.x,z:from.z};
 for(let n=0;n<steps;n++)point=resolvePlayerStep(scene,point,{x:point.x+dash.direction.x*travel/steps,z:point.z+dash.direction.z*travel/steps});
 const moved=Math.hypot(point.x-from.x,point.z-from.z)>1e-7;
 if(moved){commitPlayerStep(scene,point);if(scene.partner)scene.partner.rotation.y=Math.atan2(dash.direction.x,dash.direction.z);scene.moving=true;hero.moving=true;}
 dash.time=Math.max(0,dash.time-dt);
 if(!moved||dash.time<1e-8||target&&Math.hypot(point.x-target.x,point.z-target.z)<=reach+.12){hero.dash=null;dodgeContexts.delete(battle.hero);}
 return moved;
}
function pursueEnemy(scene,battle,dt){
 const enemy=battle.enemy;enemy.moving=false;
 if(enemy.capturing||!enemy.model)return false;
 const dash=enemy.dash?.target?enemy.dash:null;
 if(dash&&(!canMove(enemy)||dash.target.hp<=0||dash.serial!==enemy.castSerial)){enemy.dash=null;return false;}
 const c=enemyContext(scene,battle),{point,legal,medium}=c,player=scene.playerPosition,dx=player.x-point.x,dz=player.z-point.z,distance=Math.hypot(dx,dz);
 if(!enemyEngaged(battle,distance)||!canMove(enemy)||!dash&&enemy.actionTime>0||enemy.recoil)return false;
 const reach=dash?contactReach(enemy,dash.target):KANTO_PURSUIT_MOTION.stopDistance;
 if(distance<=reach||distance>=KANTO_PURSUIT_MOTION.maxDistance){if(dash)enemy.dash=null;return false;}
 if(!legal(point.x,point.z))return false;
 if(dash){
  const travel=Math.min(dash.speed*Math.min(dt,dash.time),distance-reach),x=point.x+dash.direction.x*travel,z=point.z+dash.direction.z*travel,n=Math.max(1,Math.ceil(travel/.12));let clear=true;
  for(let i=1;i<=n;i++)if(!legal(point.x+(x-point.x)*i/n,point.z+(z-point.z)*i/n)){clear=false;break;}
  dash.time=Math.max(0,dash.time-dt);if(!clear||dash.time<=1e-8)enemy.dash=null;if(!clear)return false;
  commitEnemy(scene,c,x,z);enemy.model.rotation.y=Math.atan2(dash.direction.x,dash.direction.z);enemy.moving=true;if(Math.hypot(player.x-x,player.z-z)<=reach+.12)enemy.dash=null;return true;
 }
 // Reuse Kanto's pursuit, including its parity-based turns and stalled-corner
 // local path search. Johto's authored map remains the collision authority.
 const proxy={...enemy,model:{position:point.clone(),rotation:{y:enemy.model.rotation.y},userData:enemy.model.userData}};
 const swimming=medium==='water'&&(SWIMMERS.has(enemy.id)||['swim','wade'].includes(wildLocomotionProfile(enemy).locomotion));
 const world={composition:{playableBounds:{min:[-10000,-10000],max:[10000,10000]},safePoint:{position:{x:1e6,z:1e6},radius:0},paths:[],waterBodies:swimming?[{kind:'water',surfaceY:point.y-.08,polygon:[[-10000,-10000],[10000,-10000],[10000,10000],[-10000,10000]]}]:[]},collision:(x,z)=>legal(x,z)?[x,z]:[x+10,z+10],height:(x,z)=>c.height(x,z)};
 const neighbours=(battle.areaTargets?.()||[]).map(v=>v.actor).filter(a=>a&&a!==enemy&&a.model).map(a=>({hp:a.hp,capturing:a.capturing,model:{position:worldPosition(a.model)}}));
 const moved=moveWildToward({world,wild:[proxy,...neighbours]},proxy,new THREE.Vector3(player.x,point.y,player.z),dt,enemy.boss?KANTO_PURSUIT_MOTION.bossSpeed:KANTO_PURSUIT_MOTION.speed);
 enemy.pursuit=proxy.pursuit;enemy.roaming=proxy.roaming;if(!moved)return false;
 enemy.model.rotation.y=proxy.model.rotation.y;commitEnemy(scene,c,proxy.model.position.x,proxy.model.position.z);enemy.moving=true;return true;
}
function separateEnemy(scene,battle){
 const a=battle.enemy;if(!a.model||a.hp<=0||a.capturing)return false;const c=enemyContext(scene,battle),p=scene.playerPosition,delta=new THREE.Vector3(c.point.x-p.x,0,c.point.z-p.z),gap=delta.length();
 if(gap>=1.45||gap<=.001)return false;delta.multiplyScalar((1.45-gap)/gap);const to={x:c.point.x+delta.x,z:c.point.z+delta.z},from=c.point,next=c.legal(to.x,to.z)?to:c.legal(to.x,from.z)?{x:to.x,z:from.z}:c.legal(from.x,to.z)?{x:from.x,z:to.z}:from;
 if(Math.hypot(next.x-from.x,next.z-from.z)<1e-7)return false;commitEnemy(scene,c,next.x,next.z);return true;
}

/** Run once per unpaused, non-busy battle frame BEFORE scene.update. Suppress
 * ordinary walking (movementSpeed=0) while hero.dash exists to avoid double steps.
 */
export function tickBattleMovement(scene,battle,dt,{advanceHero=true}={}){
 if(!battle)return null;
 if(!live(battle)||scene.disposed||scene.arrival?.active){if(battle.hero?.dash)battle.hero.dash=null;if(battle.enemy?.dash)battle.enemy.dash=null;dodgeContexts.delete(battle.hero);return null;}
 const valid=Number.isFinite(dt)&&dt>0&&dt<=.25;
 const hold=guardianBusy(battle.guardian);
 const recoiling=!!battle.hero.recoil,recoiled=valid&&advanceHero?moveRecoil(scene,battle,battle.hero,dt):false; if(valid)moveRecoil(scene,battle,battle.enemy,dt);
 const dodged=(valid&&advanceHero?moveDodge(scene,battle,dt):false)||recoiled,pursued=valid&&!hold?pursueEnemy(scene,battle,dt):false;
 if(valid&&!hold)separateEnemy(scene,battle);
 const enemy=worldPosition(battle.enemy.model),player=scene.playerPosition;
 battle.distance=Math.hypot(player.x-enemy.x,player.z-enemy.z);
 return {dodged,pursued,dodging:Boolean(battle.hero.dash),recoiling,distance:battle.distance};
}
