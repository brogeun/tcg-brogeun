import {createLandscape} from './arena-landscape.mjs';
import {beginArenaWarning} from './arena-warning.mjs';
import {currentLocale} from './i18n.mjs';

const radius=13;
export function limitToArena(x,z){
 const scale=radius/Math.max(radius,Math.hypot(x,z));
 return [x*scale,z*scale];
}
// Follow the midpoint without taking yaw away from the user. Horizontal and
// vertical extents are independent so a phone turned in mid-cast keeps both actors.
export function combatFrame(orbit,aspect,hero,foe,height=4){
 const yaw=orbit.yaw,sin=Math.sin(yaw),cos=Math.cos(yaw);
 const dx=foe.x-hero.x,dz=foe.z-hero.z;
 const width=Math.abs(dx*cos-dz*sin),depth=Math.abs(dx*sin+dz*cos);
 const pitch=Math.max(.51,Math.min(1.12,orbit.pitch));
 const portrait=aspect<.95;
 const dist=Math.max(orbit.distance,portrait?24:21,
  (width*.52+3.35)/(.36*aspect)+depth*.33,
  (depth*.51*Math.sin(pitch)+height*.46+2.3)/.30+depth*.25);
 return {x:(hero.x+foe.x)*.5,z:(hero.z+foe.z)*.5,y:Math.min(3.1,1.4+height*.21),pitch,d:dist};
}
function stopMovement(game){
 game.cancelCameraDrag?.();game.keys.clear();game.walkTarget=null;game.walkRoute=[];game.bufferedAttack=null;
 game.inputVector.set(0,0,0);
 if(game.player){
  game.player.castSerial=(game.player.castSerial||0)+1;
  game.player.dash=null;game.player.recoil=null;game.player.moving=false;game.player.combatMotion=null;
 }
}
function exitControl(game,arena){
 const button=document.createElement('button');
 button.id='arena-exit';button.type='button';
 button.style.cssText='position:fixed;z-index:12;right:var(--edge-right, max(8px, env(safe-area-inset-right)));top:calc(max(8px,env(safe-area-inset-top)) + 49px);width:76px;height:44px;padding:0;min-height:0;border:1px solid #a0b8b9aa;border-radius:10px;background:#142d35eb;color:#fff;font:bold 12px system-ui;touch-action:manipulation';
 const ko=currentLocale()==='ko-KR';
 const label=ko?'필드 복귀':'Retreat';
 let armedUntil=0;
 button.textContent=label;
 button.addEventListener('click',event=>{
  event.stopPropagation();
  if(!arena.canExit())return;
  if(armedUntil<=performance.now()){
   armedUntil=performance.now()+3000;button.textContent=ko?'전투 포기':'Confirm';
   button.style.background='#853822';return;
  }
  arena.retreat();
 });
 document.body.appendChild(button);
 return {update(){
  button.hidden=!arena.canExit();
  if(armedUntil&&(button.hidden||performance.now()>=armedUntil)){
   armedUntil=0;button.textContent=label;button.style.background='#142d35eb';
  }
 },dispose(){button.remove();}};
}

export function enterBossArena(game,T,boss){
 const w=game.world;
 if(w.bossArena||!game.player||!boss.boss||game.phase!=='playing')return false;
 const stage=createLandscape(T,boss.id);
 const home=game.player.model.position.clone(),rot=game.player.model.rotation.y;
 const stash=game.wild.filter(a=>a!==boss).map(a=>({a,visible:a.model.visible}));
 const saved={ground:w.ground,level:w.level.visible,orbit:{...w.orbit},palette:w.palette,focus:w.encounterFocus,
   camera:w.camera.position.clone(),target:w.cameraTarget.clone(),fireLight:w.fireLight,
   fog:w.scene.fog,cutaways:w.cutawayMeshes,interior:w.interiorBlend};
 const rayFloor=new T.Mesh(new T.CircleGeometry(radius,80),new T.MeshBasicMaterial({side:T.DoubleSide}));
 rayFloor.rotation.x=-Math.PI/2;rayFloor.updateMatrixWorld(true);
 game.tasks=[];game.clearProjectiles();game.feedback.clear();stopMovement(game);
 for(const {a} of stash){a.model.visible=false;a.label.style.display='none';a.dash=null;a.combatMotion=null;}
 game.wild=[boss];game.target=boss;
 w.level.visible=false;w.scene.add(stage.root);w.ground=rayFloor;w.palette=stage.palette;
 w.cutawayMeshes=[];w.interiorBlend=0;w.fireLight=null;w.encounterFocus=null;
 w.scene.fog=new T.Fog(stage.palette.fog,34,69);
 const altitude=[144,145,146].includes(boss.id)?1.2:1;
 boss.model.position.set(0,altitude,-4.5);boss.home.copy(boss.model.position);
 boss.model.rotation.y=0;boss.pocket=null;
 boss.attackTimer=Math.max(4.4,boss.attackTimer);
 game.player.model.position.set(0,0,4.5);game.player.model.rotation.y=Math.PI;
 Object.assign(w.orbit,{yaw:.62,pitch:.72,distance:22});
 w.cameraTarget.set(0,2,0);
 let control,first=true;
 const arena=w.bossArena={
  boss,home,stage,collision:limitToArena,beginArenaWarning,
  canExit:()=>game.phase==='playing'&&!game.panel&&!game.capture&&!game.transitioning&&!game.restoring&&!game.partnerChanging&&!game.survivalDying&&game.player?.hp>0,
  retreat(){
   if(w.bossArena!==arena||!arena.canExit())return;
   game.removeWild(boss);game.persist();game.emit('endCinematic');
  },
  frame(aim,hero){
   const f=combatFrame(w.orbit,w.camera.aspect,hero,boss.model.position,boss.model.userData.height);
   aim.set(f.x,f.y,f.z);stage.orient(w.orbit.yaw);control?.update();
   w.hemi.intensity=1.29;w.sun.intensity=2.3;w.rim.intensity=.72;
   // Keep far islands under the fog horizon even at portrait framing distances.
   w.scene.fog.near=f.d+9;w.scene.fog.far=f.d+43;
   if(first){
    first=false;w.cameraTarget.copy(aim);
    w.camera.position.set(f.x+Math.sin(w.orbit.yaw)*Math.cos(f.pitch)*f.d,f.y+Math.sin(f.pitch)*f.d,f.z+Math.cos(w.orbit.yaw)*Math.cos(f.pitch)*f.d);
   }
   return f;
  },
  close(){
   if(w.bossArena!==arena)return;
   w.bossArena=null;control?.dispose();stage.dispose();rayFloor.geometry.dispose();rayFloor.material.dispose();
   boss.mindCast?.cancel();boss.arenaCast?.cancel();game.tasks=[];game.clearProjectiles();game.feedback.clear();
   stopMovement(game);game.wild=stash.map(entry=>entry.a);
   for(const {a,visible} of stash){a.model.visible=visible;a.attackTimer=Math.max(1.25,a.attackTimer||0);}
   w.level.visible=saved.level;w.ground=saved.ground;w.palette=saved.palette;w.scene.fog=saved.fog;
   w.cutawayMeshes=saved.cutaways;w.interiorBlend=saved.interior;w.fireLight=saved.fireLight;w.encounterFocus=null;
   w.camera.position.copy(saved.camera);w.cameraTarget.copy(saved.target);Object.assign(w.orbit,saved.orbit);
   if(game.player){game.player.model.position.copy(home);game.player.model.rotation.y=rot;}
   game.target=null;
   document.body.removeAttribute('data-boss-arena');
  }
 };
 document.body.dataset.bossArena=String(boss.id);
 control=exitControl(game,arena);
 return true;
}
