import {TARGET_TAP_SLOP,TARGET_TAP_MAX_MS} from './target-selection.mjs';
// Each finger owns one action until released; gestures never synthesize attack taps.
export function installTouchSteering(g,canvas){
 let move=null,look=null,viewportWidth=innerWidth,orientation=globalThis.screen?.orientation?.type;g.touchMove={x:0,z:0,run:false};
 const stick=document.querySelector('#touch-stick'),knob=stick?.querySelector('i');
 const release=p=>{if(p&&canvas.hasPointerCapture(p.id))canvas.releasePointerCapture(p.id);};
 const finish=id=>{if(move?.id===id){const p=move;move=null;g.touchMove={x:0,z:0,run:false};stick?.classList.add('hidden');stick?.classList.remove('is-running');release(p);}if(look?.id===id){const p=look;look=null;release(p);}};
 const secondary=new Map();
 const clear=()=>{secondary.clear();if(move)finish(move.id);if(look)finish(look.id);};
 const active=()=>g.phase==='playing'&&!g.panel&&!g.transitioning&&!g.restoring&&!g.survivalDying&&!g.partnerChanging;
 // A second touchscreen contact often sends pointerup without click. Restrict
 // the fallback to explicit combat buttons while another finger steers the view.
 const hud=document.querySelector('#hud');
 const buttons='[data-move],#touch-dodge,#touch-lock,#touch-skills,#escape-button,#throw-button,#field-dodge,#target-lock,#escape-action,#capture';
 let clicked=null;
 hud?.addEventListener('pointerdown',e=>{
  if(e.pointerType!=='touch')return;
  clicked=null;
  if(e.isPrimary!==false||(!move&&!look)||!active())return;
  const button=e.target.closest(buttons);
  if(!button||button.disabled)return;
  if(move)move.tap=false;
  if(look)look.tap=false;
  secondary.set(e.pointerId,{button,epoch:g.regionEpoch});
 });
 hud?.addEventListener('pointercancel',e=>secondary.delete(e.pointerId));
 hud?.addEventListener('lostpointercapture',e=>secondary.delete(e.pointerId));
 hud?.addEventListener('pointerup',e=>{
  const contact=secondary.get(e.pointerId);
  if(!contact)return;
  secondary.delete(e.pointerId);
  const {button,epoch}=contact;
  if(!active()||g.regionEpoch!==epoch||button.disabled||!button.contains(document.elementFromPoint(e.clientX,e.clientY)))return;
  clicked={id:e.pointerId,button};
  button.click();
 });
 hud?.addEventListener('click',e=>{
  // A browser that also dispatches the native click must only act once.
  if(e.pointerType==='touch'&&e.pointerId===clicked?.id&&clicked.button.contains(e.target)){
   e.preventDefault();e.stopImmediatePropagation();clicked=null;
  }
 },true);
 canvas.addEventListener('pointerdown',e=>{if(e.pointerType!=='touch'||!active())return;e.preventDefault();g.audio.start();if(move)move.tap=false;if(look)look.tap=false;const p={id:e.pointerId,x:e.clientX,y:e.clientY,lastX:e.clientX,lastY:e.clientY,moved:false,tap:!move&&!look&&e.isPrimary!==false,tapX:e.clientX,tapY:e.clientY,downAt:Number.isFinite(e.timeStamp)?e.timeStamp:performance.now(),epoch:g.regionEpoch};if(e.clientX<innerWidth*.5){if(move)return;move=p;if(stick){stick.style.left=p.x+'px';stick.style.top=p.y+'px';stick.classList.remove('hidden');knob.style.transform='translate(-50%,-50%)';}}else{if(look)return;look=p;}canvas.setPointerCapture(e.pointerId);});
 canvas.addEventListener('pointermove',e=>{if(e.pointerType!=='touch')return;if(!active()){clear();return;}const pointer=move?.id===e.pointerId?move:look?.id===e.pointerId?look:null;if(pointer&&Math.hypot(e.clientX-pointer.tapX,e.clientY-pointer.tapY)>=TARGET_TAP_SLOP)pointer.tap=false;if(move?.id===e.pointerId){if(move.rebase){move.x+=e.clientX-move.lastX;move.y+=e.clientY-move.lastY;move.rebase=false;if(stick){stick.style.left=move.x+'px';stick.style.top=move.y+'px';}}move.lastX=e.clientX;move.lastY=e.clientY;const dx=e.clientX-move.x,dy=e.clientY-move.y,r=Math.hypot(dx,dy),power=Math.min(1,Math.max(0,(r-8)/48));g.touchMove={x:r?dx/r*power:0,z:r?-dy/r*power:0,run:false};
 const arena=!!(g.world?.bossArena||g.target?.boss);
 // Preserve field movement. A full walking stroke starts running in a boss arena.
 const limit=arena?56:88;
 g.touchMove.run=r>=(arena&&move.running?52:limit);move.running=g.touchMove.run;
 const knobRadius=42*Math.min(1,r/limit);
 stick?.classList.toggle('is-running',g.touchMove.run);
 if(knob)knob.style.transform=`translate(calc(-50% + ${r?dx/r*knobRadius:0}px),calc(-50% + ${r?dy/r*knobRadius:0}px))`;g.expedition?.mark('move');}else if(look?.id===e.pointerId){if(look.rebase){look.lastX=e.clientX;look.lastY=e.clientY;look.rebase=false;return;}if(!look.moved&&Math.hypot(e.clientX-look.x,e.clientY-look.y)<5)return;look.moved=true;g.world.encounterFocus=null;g.world.orbit.yaw-=(e.clientX-look.lastX)*.005*g.save.settings.camera;g.world.orbit.pitch=Math.max(.27,Math.min(1.18,g.world.orbit.pitch+(e.clientY-look.lastY)*.003));look.lastX=e.clientX;look.lastY=e.clientY;g.expedition?.mark('camera');}});
 canvas.addEventListener('pointerup',e=>{const p=move?.id===e.pointerId?move:look?.id===e.pointerId?look:null;const elapsed=(Number.isFinite(e.timeStamp)?e.timeStamp:performance.now())-(p?.downAt||0),tap=p&&p.tap&&active()&&p.epoch===g.regionEpoch&&elapsed>=0&&elapsed<=TARGET_TAP_MAX_MS&&Math.hypot(e.clientX-p.tapX,e.clientY-p.tapY)<TARGET_TAP_SLOP;finish(e.pointerId);if(tap)g.selectTargetAt?.(e.clientX,e.clientY);});for(const type of ['pointercancel','lostpointercapture'])canvas.addEventListener(type,e=>finish(e.pointerId));
 window.addEventListener('blur',clear);window.addEventListener('resize',()=>{const nextOrientation=globalThis.screen?.orientation?.type;if(innerWidth!==viewportWidth||orientation!==nextOrientation)clear();else{if(move){move.rebase=true;move.tap=false;}if(look){look.rebase=true;look.tap=false;}}viewportWidth=innerWidth;orientation=nextOrientation;});document.addEventListener('visibilitychange',()=>{if(document.hidden)clear();});
 return clear;
}
