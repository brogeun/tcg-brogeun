import * as THREE from '../../vendor/three.module.js';
import {cycleWildTarget,pickWildTargetAt,TARGET_TAP_SLOP} from '../../src/target-selection.mjs';
import {fieldPath} from '../../src/pathfinding.mjs';
export {TARGET_TAP_SLOP};
const movementKeys=['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'];
export class JohtoFieldControls{
 constructor(api){this.api=api;this.models=new WeakMap();this.selected=null;this.targetCycle=null;this.route=[];this.ray=new THREE.Raycaster();this.marker=null;}
 clear({target=true}={}){this.route=[];this.api.getScene()?.setMove(0,0);if(target){this.selected=null;this.targetCycle=null;if(this.marker)this.marker.visible=false;}}
 candidates(){
  const scene=this.api.getScene(),entries=this.api.getBattles?.()||[],active=entries.filter(e=>['active','weakened'].includes(e.battle.phase)).map(e=>e.battle.enemy);
  const actors=scene.getFieldWildlife({includeReserved:true}).filter(d=>!d.inCombat).map(d=>{
   const owner=scene.wildlife.find(a=>a.roamer.config.key===d.key),model=owner?.model||(d.uniqueEncounterId==='redGyarados'?scene.redGyaradosModel:null);if(!model)return null;
   let a=this.models.get(model);if(!a){a={model,key:d.key};this.models.set(model,a);}const saved=this.api.getWildActor?.(owner||model);
   Object.assign(a,{id:d.speciesId,key:d.key,model,descriptor:d,hp:saved?.hp??1,capturing:saved?.capturing||false});return a;
  }).filter(Boolean);return [...active,...actors];
 }
 adapter(){const scene=this.api.getScene(),actor=this.api.getActor();return{phase:'playing',panel:this.api.isPaused(),transitioning:this.api.isBusy(),player:{...actor,model:scene.player},wild:this.candidates(),target:this.selected,targetCycle:this.targetCycle,regionEpoch:scene.epoch,world:{camera:scene.camera,renderer:scene.renderer,level:scene.targetScenery}};}
 lock(direction=1){const g=this.adapter(),target=cycleWildTarget(g,direction);if(target===undefined)return false;this.selected=target;this.targetCycle=g.targetCycle;if(target)this.api.selectBattle?.(target.key);this.updateMarker();return !!target;}
 pick(x,y){const target=pickWildTargetAt(this.adapter(),x,y,this.ray);if(!target)return false;this.selected=target;this.targetCycle=null;this.api.selectBattle?.(target.key);this.updateMarker();return true;}
 nearest(max=22){const s=this.api.getScene();return this.candidates().filter(a=>a.hp>0&&!a.capturing).map(a=>[a,Math.hypot(a.model.position.x-s.player.position.x,a.model.position.z-s.player.position.z)]).filter(([,d])=>d<max).sort((a,b)=>a[1]-b[1])[0]?.[0]||null;}
 target(max=22){const s=this.api.getScene(),live=this.candidates(),selected=live.find(a=>a.model===this.selected?.model||a.key===this.selected?.key);if(selected&&Math.hypot(selected.model.position.x-s.player.position.x,selected.model.position.z-s.player.position.z)<max)return selected;return this.nearest(max);}
 walkTo(x,z){
  if(this.api.isBusy()||this.api.isPaused())return false;const scene=this.api.getScene();
  const allowed=(a,b)=>scene.isFieldPositionAllowed?.(a,b)??scene.wildlifeWalkable(scene.region,a,b,'ground');
  if(!Number.isFinite(x)||!Number.isFinite(z)||!allowed(x,z)){this.route=[];scene.setMove(0,0);return false;}
  const game={world:{},player:{model:scene.player},canStandAt:allowed,canStepTo:(nx,nz,previous)=>{const p=scene.resolveFieldMovement(previous,{x:nx,z:nz});return Math.hypot(p.x-nx,p.z-nz)<.04;}};
  this.route=fieldPath(game,{x,z});return this.route.length>0;
 }
 walkAt(x,y){
  const scene=this.api.getScene(),rect=scene.renderer.domElement.getBoundingClientRect();this.ray.setFromCamera({x:(x-rect.left)/rect.width*2-1,y:-(y-rect.top)/rect.height*2+1},scene.camera);
  const point=new THREE.Vector3(),height=scene.surfaceHeight(scene.player.position.x,scene.player.position.z),plane=new THREE.Plane(new THREE.Vector3(0,1,0),-height);
  if(!this.ray.ray.intersectPlane(plane,point))return false;return this.walkTo(point.x,point.z);
 }
 update(){
  const scene=this.api.getScene();if(!scene)return;
  if(movementKeys.some(k=>scene.keys.has(k))){if(this.route.length){this.route=[];scene.setMove(0,0);}}
  else if(this.route.length){const p=scene.playerPosition,to=this.route[0],dx=to.x-p.x,dz=to.z-p.z,d=Math.hypot(dx,dz);if(d<.18){this.route.shift();if(!this.route.length)scene.setMove(0,0);}else{const yaw=scene.orbit.yaw;scene.setMove((dx*Math.cos(yaw)-dz*Math.sin(yaw))/d,(dx*Math.sin(yaw)+dz*Math.cos(yaw))/d);}}
  this.updateMarker();
 }
 updateMarker(){
  const scene=this.api.getScene(),battle=this.api.getBattle();if(this.selected)this.selected=this.candidates().find(a=>a.model===this.selected.model&&a.hp>0)||null;const target=this.selected?.model||battle?.enemy.model;
  if(!target?.parent||target.visible===false||this.api.isPaused()){if(this.marker)this.marker.visible=false;return;}
  if(!this.marker)this.marker=scene.ring(scene.actors,0,0,1.2,1.36,0xeed9a1,.8,.05);
  this.marker.visible=true;const p=target.getWorldPosition(new THREE.Vector3());this.marker.position.set(p.x,scene.surfaceHeight(p.x,p.z)+.08,p.z);
 }
}
