import * as THREE from '../../vendor/three.module.js';
import {canEncounterLegend} from './campaign.mjs';
import {LEGEND_REALMS,realmHeight,safeRealmPosition} from './legend-realms.mjs';
import {createLegendWorld} from './legend-world.mjs';
import {addLegendGateLandmark} from './legend-gates.mjs';

import {createGuardianSigns} from './guardian-signs.mjs';
import {hasBeastRemnant} from './beast-effects.mjs';
export class LegendRealmScene{
 constructor(host){this.host=host;this.id=null;this.world=null;this.model=null;this.loading=null;this.loadError=null;this.token=0;this.revealElapsed=0;this.revealStarted=false;this.revealDone=false;this.previewOnly=false;this.hidden=new Map();this.gates=null;this.gateKey='';}
 status(realm){const e=this.host.storyProgress||{};return e.dex?.[realm.speciesId]?.caught?'remembered':canEncounterLegend(e,realm.speciesId)?'ready':'locked';}
 get state(){if(!this.id)return null;const realm=LEGEND_REALMS[this.id];return {...realm,previewOnly:this.previewOnly,remembered:this.status(realm)==='remembered',loading:!!this.loading,revealing:this.revealStarted&&!this.revealDone,revealElapsed:this.revealElapsed,ready:!!this.model&&!this.loading,loadError:this.loadError};}
 fieldGates(){const h=this.host;if(this.id)return [];return Object.values(LEGEND_REALMS).filter(r=>r.region===h.region&&r.space===(h.caveSpace!=='field'?h.caveSpace:h.towerSpace||'field')).filter(r=>this.status(r)!=='locked').map(r=>({id:'legend-gate-'+r.id,kind:'legend-gate',typeId:'legend-gate',realmId:r.id,speciesId:r.speciesId,region:r.region,point:[...r.gate],x:r.gate[0],z:r.gate[1],radius:3.2,title:r.name,actionLabel:r.name+' 안으로',label:'숨은 길 · '+r.name}));}
 interactions(){
  if(!this.id)return this.fieldGates();const realm=LEGEND_REALMS[this.id],base={region:realm.region,realmId:realm.id,radius:3.2};
  const point=(id,kind,p,title,action,body)=>({...base,id,kind,typeId:kind,point:[...p],x:p[0],z:p[1],title,actionLabel:action,label:title,body});
  const result=[point('legend-exit','legend-exit',realm.exit,'돌아가는 길','들어온 길로 돌아가기')];
  for(const [i,lore]of realm.lore.entries())result.push(point('legend-lore-'+i,'legend-lore',lore.point,lore.title,'흔적 살펴보기',lore.body));
  if(!this.previewOnly&&this.status(realm)==='ready')result.push(point('legend-encounter','legend-encounter',realm.altar,realm.pokemon+'의 기척',this.model?'전설과 마주하기':this.loading?'모습을 준비하는 중':'기척 다시 살펴보기'));
  return result;
 }
 syncGates(){
  const h=this.host;if(!h.level)return;
  if(this.id){if(this.gates)this.gates.visible=false;return;}
  const space=h.caveSpace!=='field'?h.caveSpace:h.towerSpace||'field',relevant=Object.values(LEGEND_REALMS).filter(r=>r.region===h.region&&r.space===space),key=[h.region,space,...relevant.map(r=>r.id+this.status(r))].join(':');
  if(key===this.gateKey&&this.gates?.parent){this.gates.visible=!this.id;return;}
  this.gates?.removeFromParent();this.gates=null;this.gateKey=key;if(!relevant.length)return;
  const root=this.gates=new THREE.Group();root.name='legend-hidden-path-markers';root.userData.legendGates=true;h.level.add(root);
  for(const realm of relevant){
   const group=new THREE.Group(),[x,z]=realm.gate,status=this.status(realm);group.name='legend-entrance-'+realm.id;group.position.set(x,h.surfaceHeight(x,z),z);root.add(group);
   addLegendGateLandmark(h,group,realm,status);
  }
  root.visible=!this.id;
 }
 hide(object){if(object&&!this.hidden.has(object)){this.hidden.set(object,object.visible);object.visible=false;}}
 enforceIsolation(){
  if(!this.id)return;const h=this.host;
  for(const object of h.level.children)if(object!==this.world.root)this.hide(object);
  for(const object of h.actors.children)if(object!==h.player&&object!==h.playerRing&&object!==this.model&&object!==h.encounter)this.hide(object);
  this.hide(h.markers);this.hide(h.memoryGroup);this.hide(h.journeyGuides?.root);
 }
 enter(id,{previewOnly=false}={}){
  const h=this.host,realm=LEGEND_REALMS[id];
  if(!realm||this.id||h.disposed||h.arrival?.active||h.encounter||h.movementLocked||(!previewOnly&&h.region!==realm.region))return {ok:false,reason:'현재 만남이나 이동을 마친 뒤 숨은 길을 찾아 주세요.'};
  const gate=this.fieldGates().find(g=>g.realmId===id);
  if(!previewOnly&&(!gate||h.distanceTo(gate)>gate.radius))return {ok:false,reason:realm.locked};
  const context={position:{...h.playerPosition},expedition:{...h.expeditionPosition},orbit:{...h.orbit},partnerYaw:h.partner?.rotation.y};
  let world;
  try{
   world=createLegendWorld(THREE,id,{reducedMotion:h.reducedMotion,remembered:!previewOnly&&this.status(realm)==='remembered'});
   h.cancelTimeEcho?.();h.cancelHoohMemory?.();h.cancelLugiaMemory?.();h.cancelRedMemory?.();h.cancelDragonMemory?.();h.hidePokemon();h.clearCue?.();h.keys.clear();h.setMove(0,0);
   this.context=context;this.id=id;this.world=world;this.previewOnly=previewOnly;this.token++;h.epoch++;this.revealStarted=false;this.revealDone=false;this.revealElapsed=0;this.loadError=null;this.loading=null;h.level.add(world.root);this.enforceIsolation();
   const [x,z]=realm.spawn,[nextX,nextZ]=realm.paths[0].b;
   h.orbit.yaw=Math.atan2(x-nextX,z-nextZ);h.orbit.pitch=.58;h.orbit.distance=30;
   if(h.partner)h.partner.rotation.y=Math.atan2(nextX-x,nextZ-z);
   h.setPlayerPosition(x,z);h.applyLighting();
   return {ok:true,realm:id};
  }catch(error){
   if(this.id)this.leave();else world?.dispose();
   h.reportError?.(error,'전설의 공간');return{ok:false,reason:error.message};
  }
 }
 get exteriorPosition(){return this.context?.expedition;}
 async prepareModel(){
  if(this.loading)return this.loading;
  if(!this.id||this.model||this.loadError)return !!this.model;
  const h=this.host,realm=LEGEND_REALMS[this.id];if(!this.previewOnly&&this.status(realm)!=='ready')return false;
  const token=this.token,id=this.id,row=h.storyProgress?.legendEncounters?.[realm.speciesId],shiny=this.previewOnly?false:row?.shiny===true;
  const request=Promise.resolve().then(async()=>{let model;
   try{
    model=await h.resources.create(realm.speciesId,{shiny,maxDimension:realm.scale,scale:1,grounded:true});
    if(this.token!==token||this.id!==id||h.disposed||!this.previewOnly&&this.status(realm)!=='ready'){model.userData.release?.();return false;}
    const air=realm.air&&model.userData.animationNames?.find(n=>n.endsWith('.air_idle'));if(air)model.userData.update?.(0,{action:air});
    if(realm.speciesId===249)model.userData.bones?.get('wings_open')?.scale.setScalar(1);
    model.updateMatrixWorld(true);let box=new THREE.Box3().setFromObject(model),size=box.getSize(new THREE.Vector3());const longest=Math.max(size.x,size.y,size.z,.001);model.scale.multiplyScalar(realm.scale/longest);model.updateMatrixWorld(true);box=new THREE.Box3().setFromObject(model);size=box.getSize(new THREE.Vector3());
    model.position.set(realm.boss[0],realmHeight(id,...realm.boss)+realm.air-Math.min(0,box.min.y),realm.boss[1]);model.rotation.y=.06;model.name='legend-realm-'+realm.speciesId;model.userData.visualOnly=this.previewOnly;model.userData.realmDimensions={x:size.x,y:size.y,z:size.z};model.userData.realmAnimation=air;
    model.visible=this.revealStarted||this.revealDone;this.model=model;h.actors.add(model);return true;
   }catch(error){model?.userData.release?.();if(this.token===token){this.loadError=error.message;h.reportError?.(error,'전설의 기척');}return false;}
   finally{if(this.token===token)this.loading=null;}
  });this.loading=request;return request;
 }
 retryModel(){this.loadError=null;return this.prepareModel();}
 claimModel(id){
  if(!this.id||this.previewOnly||LEGEND_REALMS[this.id].speciesId!==Number(id)||!this.model||!this.revealDone)return null;
  const h=this.host,realm=LEGEND_REALMS[this.id],model=this.model;this.model=null;h.hidePokemon();h.encounter=model;h.encounterInfo={id:Number(id),legendary:true,featured:true,airAnimation:model.userData.realmAnimation||null,x:model.position.x,z:model.position.z,baseY:model.position.y,floating:realm.air>0,dimensions:model.userData.realmDimensions,centerY:model.position.y+(model.userData.realmDimensions?.y||3)/2};return model;
 }
 finishReveal(){if(!this.model)return;this.model.visible=true;this.revealDone=true;this.revealElapsed=this.host.reducedMotion?1.2:4;this.world?.setReveal(0);}
 tick(dt){
  if(!this.id)return;const h=this.host,realm=LEGEND_REALMS[this.id];this.enforceIsolation();
  this.world.setBattle(!!h.encounter);
  if(!this.model&&!h.encounter&&!this.loading&&!this.loadError&&h.playerPosition.z<17&&(this.previewOnly||this.status(realm)==='ready'))this.prepareModel();
  if(this.model){
   if(!this.revealStarted&&!this.revealDone&&h.playerPosition.z<9){this.model.visible=true;this.revealStarted=true;this.revealElapsed=0;}
   if(this.revealStarted&&!this.revealDone){this.revealElapsed+=dt;const duration=h.reducedMotion?1.2:4;this.world.setReveal(Math.sin(Math.min(1,this.revealElapsed/duration)*Math.PI));if(this.revealElapsed>=duration)this.finishReveal();}
   this.model.userData.update?.(h.reducedMotion?0:dt,{moving:false,action:this.model.userData.realmAnimation||'',reducedMotion:!!h.reducedMotion});
  }
 }
 applyLighting(){
  if(!this.id)return false;const h=this.host,r=LEGEND_REALMS[this.id];h.scene.background.setHex(r.sky);h.scene.fog=new THREE.Fog(r.fog,45,140);h.camera.far=190;h.camera.updateProjectionMatrix();h.sun.color.setHex(r.sun);h.sun.intensity=r.theme==='abyss'?1.25:r.theme==='time'?1.85:2.45;h.sun.position.set(-28,52,23);h.sun.target.position.set(0,0,-8);h.hemi.color.setHex(r.accent);h.hemi.groundColor.setHex(r.ground);h.hemi.intensity=r.theme==='abyss'?1.75:1.9;h.rim.color.setHex(r.accent);h.rim.intensity=.75;h.renderer.toneMappingExposure=r.theme==='abyss'?1.1:1.03;return true;
 }
 showGuardian(g){
  if(!this.id||!this.world)return;
  const visible=g?.kind===this.id&&(['transition','warning','active','recovery'].includes(g.phase)||hasBeastRemnant(g));
  if(visible&&!this.signs)this.signs=createGuardianSigns(THREE,this.world.root,realmHeight(this.id,0,0),this.host.encounter,this.host.camera,()=>this.host.partner);
  this.signs?.update(visible?g:null,this.host.reducedMotion,this.host.storyProgress?.settings?.bossHints);
  const info=this.host.encounterInfo;
  if(visible&&g.pose&&info){
   info.x=g.pose.x;info.z=g.pose.z;info.baseY=g.pose.y;info.centerY=g.pose.y+(info.dimensions?.y||2)/2;
  }
 }
 leave({restore=true}={}){
  if(!this.id)return {ok:false};const h=this.host,context=this.context;this.token++;this.loading=null;this.loadError=null;this.model?.userData.release?.();this.model=null;this.signs?.dispose();this.signs=null;h.hidePokemon();this.world?.dispose();this.world=null;this.id=null;this.context=null;this.previewOnly=false;this.revealStarted=false;this.revealDone=false;this.revealElapsed=0;
  for(const[o,v]of this.hidden)if(o.parent)o.visible=v;this.hidden.clear();h.epoch++;h.keys.clear();h.setMove(0,0);
  if(restore&&context){
   Object.assign(h.orbit,context.orbit);if(h.partner&&Number.isFinite(context.partnerYaw))h.partner.rotation.y=context.partnerYaw;
   h.setPlayerPosition(context.position.x,context.position.z);h.applyLighting();h.loadWildlife?.(h.epoch);
  }
  this.syncGates();return {ok:true};
 }
 dispose(){this.leave({restore:false});this.gates?.removeFromParent();this.gates=null;this.gateKey='';}
}
