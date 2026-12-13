import * as THREE from '../../vendor/three.module.js';
import {CombatFeedback,feedbackProfile,hitReaction} from '../../src/combat-feedback.mjs';
import {combatMotionTiming} from '../../src/game.mjs';
import {TYPE_COLORS} from '../../src/core.mjs';
import {createCaptureBall} from '../../src/ball-visuals.mjs';
import {HERO_PRESENTATIONS} from '../../src/signatures.mjs';
import {foldedAfterCrash} from './guardian-posture.mjs';

const UP=new THREE.Vector3(0,1,0);
const positionOf=node=>node.getWorldPosition(new THREE.Vector3());
const pointOf=(node,id)=>{node.updateMatrixWorld?.(true);const p=node.userData.visualRoot?.getWorldPosition?.(new THREE.Vector3())||positionOf(node);return p.add(new THREE.Vector3(0,Math.max(.55,(node.userData.height||1)*([3,6,9].includes(id)?.78:.6)),0));};
const targetPointOf=(node,height=.65)=>positionOf(node).add(new THREE.Vector3(0,height,0));
const collisionPoint=actor=>{const p=positionOf(actor.model);if(Number.isFinite(actor.groundCombatY))p.y=actor.groundCombatY;return p;};

/** The original Kanto effects and rig poses, adapted to Johto's viewport.
 * This object owns presentation only. Combat HP, distance, hit timing, capture
 * and rewards stay with the battle controller supplied by the application.
 */
export class JohtoCombatPresentation {
 constructor(scene){
  this.owner=scene;this.active=false;this.disposed=false;this.serial=0;this.tasks=[];this.projectiles=[];this.views=new Map();this.battles=new Set();
  this.effects=new THREE.Group();this.effects.name='johto-kanto-combat-effects';scene.scene.add(this.effects);
  const owner=scene;
  this.world={scene:this.effects,effects:this.effects,camera:scene.camera,orbit:scene.orbit,quality:scene.quality||scene.storyProgress?.settings?.quality||'auto',height:(x,z)=>owner.surfaceHeight(x,z),shake:0,impulse:new THREE.Vector3(),
   ring:(point,color,radius,life=.6)=>this.ring(point,color,radius,life),
   burst:(point,color,count=6,scale=1)=>this.burst(point,color,count,scale)};
  this.game={world:this.world,motionPreference:scene.motionPreference,save:{settings:{...(scene.storyProgress?.settings||{}),motion:!scene.reducedMotion&&scene.storyProgress?.settings?.motion!==false},playTime:0},
   audio:{combat:(...args)=>owner.audio?.combat?.(...args),note:(...args)=>owner.audio?.note?.(...args)},
   emit:(type,...args)=>{this.lastEvent={type,args};},player:null};
  this.feedback=new CombatFeedback(this.game);this.game.feedback=this.feedback;scene.combatPresentation=this;
 }
 begin(battle){
  this.clear();if(this.disposed||!battle?.hero?.model||!battle?.enemy?.model)return false;
  this.battle=battle;this.active=true;this.view(battle.hero);this.view(battle.enemy);this.game.player=this.view(battle.hero);this.pendingReactions=[];Object.assign(this.game.save.settings,this.owner.storyProgress?.settings||{},{motion:!this.owner.reducedMotion&&this.owner.storyProgress?.settings?.motion!==false});this.world.quality=this.owner.quality||this.game.save.settings.quality||'auto';
  this.resolveReaction=(source,target,move,options)=>{let profile=feedbackProfile(move);if(HERO_PRESENTATIONS[source.species.id]&&(source.species.signatureMoveId===move.id||move.feedback?.hero)&&(move.engine.power??move.power)>=75)profile={...profile,tier:'signature'};const direction=positionOf(target.model).sub(positionOf(source.model));direction.y=0;direction.normalize();const recoil=hitReaction(this.view(target),profile,direction);recoil.distance*=options.knockbackScale;this.pendingReactions.push({source,target,moveId:move.id,knockbackScale:options.knockbackScale});return recoil;};
  return this.attachBattle(battle);
 }
 attachBattle(battle){
  if(!this.active||this.disposed||!battle?.hero?.model||!battle?.enemy?.model)return false;
  this.battles.add(battle);this.view(battle.hero);this.view(battle.enemy);battle.resolveHitReaction=this.resolveReaction;return true;
 }
 focusBattle(battle){if(!this.active)return this.begin(battle);if(!this.attachBattle(battle))return false;this.battle=battle;this.game.player=this.view(battle.hero);return true;}
 restoreActorHeight(actor){if(actor?.source.presentationLift){if(Math.abs(actor.node.position.y-actor.presentedY)<1e-5)actor.node.position.y-=actor.source.presentationLift;actor.source.presentationLift=0;}}
 removeActor(source){const view=this.views.get(source);if(!view)return false;this.restoreActorHeight(view);for(let i=this.projectiles.length-1;i>=0;i--)if(this.projectiles[i].target===view)this.removeProjectile(i);this.views.delete(source);for(const b of this.battles)if(b.enemy===source){if(b.resolveHitReaction===this.resolveReaction)delete b.resolveHitReaction;this.battles.delete(b);}return true;}
 view(source){
  if(!source?.model)return null;
  let view=this.views.get(source);if(view?.node===source.model)return view;
  const node=source.model,model=Object.create(node);
  // Johto's partner is a child of scene.player; shared effects require WORLD
  // coordinates. Only the read-only presentation bridge changes coordinates.
  Object.defineProperties(model,{
   position:{get:()=>positionOf(node)},quaternion:{get:()=>node.getWorldQuaternion(new THREE.Quaternion())},
   rotation:{get:()=>new THREE.Euler().setFromQuaternion(node.getWorldQuaternion(new THREE.Quaternion()))},
   scale:{get:()=>node.getWorldScale(new THREE.Vector3())},
  });
  const species=source.species||{...node.userData.info,id:source.id||node.userData.id};
  view={...source,species,model,node,source,baseY:node.position.y,presentedY:node.position.y,positionVersion:source.combatPositionVersion||0,action:'',actionTime:0,hit:0,recoil:null,combatMotion:null,castSerial:0};
  this.views.set(source,view);return view;
 }
 face(actor,target){
  const from=positionOf(actor.node),to=positionOf(target.node),yaw=Math.atan2(to.x-from.x,to.z-from.z);
  const rotation=new THREE.Quaternion().setFromAxisAngle(UP,yaw);
  if(actor.node.parent)rotation.premultiply(actor.node.parent.getWorldQuaternion(new THREE.Quaternion()).invert());
  actor.node.quaternion.copy(rotation);
 }
 schedule(delay,callback){if(this.tasks.length>=64)return;this.tasks.push({remaining:Math.max(0,delay),serial:this.serial,callback});}
 attack(source,targetSource,move,{pattern=false,objective=null}={}){
  if(!this.active||this.disposed||!move?.engine)return false;
  const actor=this.view(source),target=this.view(targetSource);if(!actor||!target)return false;
  if(objective){
   const node=new THREE.Object3D();
   node.position.set(objective.x,this.owner.surfaceHeight(objective.x,objective.z),objective.z);
   this.face(actor,{node});
  }else this.face(actor,target);
  actor.castSerial++;actor.sourceCastSerial=source.castSerial;actor.action='attack';actor.combatMotion={move,basic:Boolean(move.basic),serial:actor.castSerial,elapsed:0,...combatMotionTiming(move,Boolean(move.basic))};actor.actionTime=actor.combatMotion.duration;
  // Guardian patterns own their hit geometry. The monster still uses its move-specific cast animation.
  if(objective){this.objectiveEffect(objective,false);return true;}
  this.feedback.windup(actor,target,move);
  if(pattern)return true;
  const template=move.engine.template,castTarget=targetPointOf(target.node),castCenter=collisionPoint(template==='radial-aoe'?source:targetSource);
  if(['heal','shield','buff'].includes(template)){this.feedback.support(actor,move);return true;}
  if(['ground-aoe','radial-aoe','trap'].includes(template))this.ring(castCenter,TYPE_COLORS[move.type]||0xffffff,move.engine.radius||4,Math.max(.6,move.engine.castTime||0));
  const cast=actor.castSerial,sourceCast=source.castSerial;
  this.schedule(actor.combatMotion.castTime,()=>{
   if(actor.castSerial!==cast||source.castSerial!==sourceCast||!actor.node.parent||!target.node.parent)return;
   const from=pointOf(actor.node,actor.species.id),to=castTarget.clone();
   if(['projectile','homing'].includes(template)){this.launch(actor,target,move,from,to);return;}
   if(['ground-aoe','radial-aoe','trap'].includes(template)){this.feedback.area(move,castCenter.clone(),move.engine.radius||4,actor);if(template==='trap')for(let i=1;i<=3;i++)this.schedule(i*.8,()=>{if(source.hp>0)this.feedback.area(move,castCenter.clone(),move.engine.radius||4,actor);});}
   else if(template==='cone'){const forward=actor.node.getWorldDirection(new THREE.Vector3());forward.y=0;forward.normalize();this.feedback.travel(actor,target,move,from,from.clone().addScaledVector(forward,move.engine.range*.8));}
   else{const releaseTo=template==='beam'?to:targetPointOf(target.node,template==='debuff'?.7:.65);this.feedback.travel(actor,target,move,from,releaseTo);}
  });
  if(template==='multi-hit')for(let i=1;i<(move.engine.hitCount||3);i++)this.schedule(actor.combatMotion.castTime+i*.14,()=>{if(source.castSerial===sourceCast&&source.hp>0&&targetSource.hp>0)this.feedback.travel(actor,target,move,pointOf(actor.node,actor.species.id),targetPointOf(target.node));});
  return true;
 }
 objectiveEffect(point,broken){
  const ground=new THREE.Vector3(point.x,this.owner.surfaceHeight(point.x,point.z)+.35,point.z);
  this.ring(ground,broken?0x99ece3:0xffd18a,broken?1.35:.65,.35);
  if(broken)this.burst(ground,0xffdc95,8,.8);
 }
 launch(actor,target,move,from,to){
  if(this.projectiles.length>=32)return;
  const geometry=this.feedback.projectile(move,actor.species.signatureMoveId===move.id),material=new THREE.MeshBasicMaterial({color:TYPE_COLORS[move.type]||0xffffff,side:THREE.DoubleSide,toneMapped:false,transparent:true,opacity:.95});
  const mesh=new THREE.Mesh(geometry,material);mesh.position.copy(from);this.feedback.styleProjectile(mesh,move);this.effects.add(mesh);
  this.projectiles.push({mesh,actor,target,move,direction:to.clone().sub(from).normalize(),speed:move.engine.projectileSpeed||18,life:2.5,homing:move.engine.template==='homing',trail:0});
 }
 removeProjectile(index){const [projectile]=this.projectiles.splice(index,1);if(!projectile)return;projectile.mesh.removeFromParent();projectile.mesh.geometry.dispose();projectile.mesh.material.dispose();}
 impact(source,targetSource,move,damage=0,effectiveness=1){
  if(!this.active||this.disposed||!move?.engine)return false;
  const actor=this.view(source),target=this.view(targetSource);if(!actor||!target)return false;
  const options=damage&&typeof damage==='object'?{...damage}:{damage:Number(damage)||0,effectiveness};
  if(options.effectiveness===0)return true;
  const pending=this.pendingReactions?.findIndex(p=>p.source===source&&p.target===targetSource&&p.moveId===move.id);if(pending>=0){options.knockbackScale=this.pendingReactions[pending].knockbackScale;this.pendingReactions.splice(pending,1);}
  for(let i=this.projectiles.length-1;i>=0;i--){const p=this.projectiles[i];if(p.actor===actor&&p.target===target&&p.move.id===move.id)this.removeProjectile(i);}
  this.feedback.impact(actor,target,move,options);return true;
 }
 beginCapture(ball='poke-ball',battle=this.battle){
  if(!this.active||!battle?.capture||this.disposed)return false;
  this.attachBattle(battle);this.endCapture();const target=battle.enemy.model,mesh=createCaptureBall(ball),from=positionOf(battle.hero.model).add(new THREE.Vector3(0,.9,0)),to=positionOf(target).add(new THREE.Vector3(0,.5,0));
  mesh.position.copy(from);this.effects.add(mesh);this.captureVisual={battle,mesh,target,from,to,time:0,stage:0,shake:0,visible:target.visible};this.owner.audio?.play?.('throw');return true;
 }
 endCapture(){
  const c=this.captureVisual;if(!c)return false;c.target.visible=c.visible;c.mesh.removeFromParent();const geometries=new Set(),materials=new Set();c.mesh.traverse(o=>{if(o.geometry)geometries.add(o.geometry);for(const m of Array.isArray(o.material)?o.material:o.material?[o.material]:[])materials.add(m);});for(const g of geometries)g.dispose();for(const m of materials)m.dispose();this.captureVisual=null;return true;
 }
 updateCapture(dt){
  const c=this.captureVisual;if(!c)return;c.time=c.battle?.capture?.time??Math.min(3.9,c.time+dt);
  if(c.time<.7){const t=c.time/.7;c.mesh.position.copy(c.from).lerp(c.to,t);c.mesh.position.y+=Math.sin(t*Math.PI)*2.8;c.mesh.rotation.z+=dt*12;}
  else if(c.time<1.1){if(c.stage===0){c.stage=1;this.owner.audio?.play?.('shake');this.burst(c.to,0xffcdc0,25,1);c.target.visible=false;}c.mesh.position.copy(c.to);c.mesh.position.y=this.owner.surfaceHeight(c.to.x,c.to.z)+.22;}
  else if(c.time<3.9){const shake=Math.floor((c.time-1.1)/.85);if(shake!==c.shake){c.shake=shake;this.owner.audio?.play?.('shake');}c.mesh.rotation.z=Math.sin((c.time-1.1)*15)*.32*Math.max(0,1-((c.time-1.1)%.85)*1.8);}
 }
 updateCamera(dt){
  if(this.disposed||!Number.isFinite(dt)||dt<=0)return;dt=Math.min(.05,dt);const motion=!this.feedback.reducedMotion(),camera=this.owner.camera;
  if(motion&&camera){if(this.world.shake>0){camera.position.x+=(Math.random()-.5)*this.world.shake;camera.position.y+=(Math.random()-.5)*this.world.shake;}if(this.world.impulse){camera.position.add(this.world.impulse);this.world.impulse.multiplyScalar(Math.exp(-dt*25));}}
  this.world.shake=Math.max(0,this.world.shake-dt*2);
 }
 dodge(source){
  if(!source?.model||this.disposed)return false;const point=positionOf(source.model);
  if(source.species.types.some(t=>['psychic','ghost'].includes(t)))for(let i=0;i<3;i++)this.feedback.emit('ring',point.clone().add(new THREE.Vector3(0,.7+i*.4,0)),TYPE_COLORS[source.species.types[0]],.5+i*.2,.35);
  else this.world.ring(point,0xd5edcf,1.5,.35);this.owner.audio?.play?.('dodge');return true;
 }
 ring(point,color,radius,life=.6){
  const mesh=this.feedback?.emit('ring',point.clone().add(new THREE.Vector3(0,.06,0)),color,radius,life,null,{opacity:.6,grow:.08,billboard:false});if(mesh)mesh.rotation.x=-Math.PI/2;return mesh;
 }
 burst(point,color,count=6,scale=1){
  for(let i=0;i<Math.min(24,count);i++){const angle=i/Math.max(1,count)*Math.PI*2;this.feedback?.emit('orb',point,color,.08*scale,.35,new THREE.Vector3(Math.cos(angle)*scale,.8,Math.sin(angle)*scale),{gravity:2});}
 }
 statusPose(actor,dt,random=Math.random){
  const source=actor.source;if(source.capturing||source.hp<=0)return false;
  if(actor.positionVersion!==(source.combatPositionVersion||0)||Math.abs(actor.node.position.y-actor.presentedY)>1e-5){actor.baseY=actor.node.position.y;actor.positionVersion=source.combatPositionVersion||0;}
  const lift=source.suspension>0?Math.sin(source.suspension/.3*Math.PI)*.5:0;actor.node.position.y=actor.baseY+lift;actor.presentedY=actor.node.position.y;source.presentationLift=lift;source.presentationAppliedY=positionOf(actor.node).y;
  if(source.status&&random()<dt*4){this.world.burst(positionOf(actor.node).add(new THREE.Vector3(0,.7,0)),TYPE_COLORS[({burn:'fire',poison:'poison',paralysis:'electric',sleep:'psychic',freeze:'ice'})[source.status]||'normal'],3,.3);return true;}return false;
 }
 update(dt,{feedback=true}={}){
  if(this.disposed)return;if(!this.active){if(feedback)this.feedback.update(Math.max(0,Math.min(.1,Number(dt)||0)));return;}
  dt=Math.max(0,Math.min(.1,Number(dt)||0));this.game.save.playTime+=dt;Object.assign(this.game.save.settings,this.owner.storyProgress?.settings||{},{motion:!this.owner.reducedMotion&&this.owner.storyProgress?.settings?.motion!==false});this.game.motionPreference=this.owner.motionPreference;this.world.quality=this.owner.quality||this.game.save.settings.quality||'auto';
  for(let i=this.tasks.length-1;i>=0;i--){const task=this.tasks[i];task.remaining-=dt;if(task.remaining<=0){this.tasks.splice(i,1);if(task.serial===this.serial)task.callback();}}
  for(let i=this.projectiles.length-1;i>=0;i--){
   const p=this.projectiles[i],to=targetPointOf(p.target.node,.7);p.life-=dt;p.trail-=dt;
   if(p.homing)p.direction.lerp(to.clone().sub(p.mesh.position).normalize(),dt*7).normalize();
   p.mesh.position.addScaledVector(p.direction,p.speed*dt);
   if(p.trail<=0){p.trail=.075;this.feedback.trail(p);}
   if(p.life<=0||p.mesh.position.distanceTo(to)<1.05)this.removeProjectile(i);
  }
  this.updateCapture(dt);if(feedback)this.feedback.update(dt);
  for(const actor of this.views.values()){
   if(actor.source.capturing){actor.node.userData.update?.(dt,{});continue;}
   this.statusPose(actor,dt);
   if(actor.source.faction==='player')actor.node.visible=(actor.source.phaseDodge||0)<.04||(actor.source.phaseDodge||0)>.24;
   actor.actionTime=Math.max(0,actor.actionTime-dt);actor.hit=Math.max(0,actor.hit-dt);
   if(actor.combatMotion){actor.combatMotion.elapsed+=dt;if(actor.combatMotion.elapsed>=actor.combatMotion.duration||actor.action==='recoil'||actor.source.castSerial!==actor.sourceCastSerial){actor.combatMotion=null;if(actor.action==='attack'&&actor.source.castSerial!==actor.sourceCastSerial){actor.action='';actor.actionTime=0;}}}
   if(actor.recoil){actor.recoil.time+=dt;if(actor.recoil.time>=actor.recoil.duration)actor.recoil=null;}
   if(actor.actionTime===0)actor.action='';
   const atEncounter=actor.node===this.owner.encounter;
   const grounded=atEncounter&&foldedAfterCrash(this.battle?.guardian);
   const action=actor.source.hp<=0?'faint':grounded?'animation.ho_oh.ground_idle':actor.action||(atEncounter?this.owner.encounterInfo?.airAnimation:'')||'';
   actor.node.userData.update?.(dt,{moving:Boolean(actor.source.dash||(actor.source===this.battle?.hero?this.owner.moving:actor.source.moving)),battle:true,action,combatMotion:actor.combatMotion,recoil:actor.recoil?{elapsed:actor.recoil.time,duration:actor.recoil.duration}:null,hitFlash:actor.hit>0?1:0,reducedMotion:this.owner.reducedMotion||this.owner.motionPreference?.matches===true});
  }
 }
 clear(){
  for(const battle of this.battles)if(battle.resolveHitReaction===this.resolveReaction)delete battle.resolveHitReaction;this.battles.clear();
  this.endCapture();this.serial++;this.active=false;this.tasks=[];
  for(let i=this.projectiles.length-1;i>=0;i--)this.removeProjectile(i);
  this.feedback?.clear();
  for(const actor of this.views.values()){this.restoreActorHeight(actor);actor.node.userData.update?.(0,{battle:false,action:'',combatMotion:null,recoil:null,hitFlash:0,reducedMotion:this.owner.reducedMotion});}
  this.views.clear();this.pendingReactions=[];this.battle=null;if(this.game)this.game.player=null;
 }
 dispose(){if(this.disposed)return;this.clear();this.feedback.dispose();this.effects.removeFromParent();this.disposed=true;if(this.owner.combatPresentation===this)this.owner.combatPresentation=null;}
}
