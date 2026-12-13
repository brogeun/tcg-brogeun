import test from 'node:test';
import assert from 'node:assert/strict';
import {installTouchSteering} from '../games/kanto151/src/touch-steering.mjs';

function rig(t,arena=true,control='#touch-dodge'){
 const canvas=new EventTarget(),hud=new EventTarget(),knob={style:{}};
 const classes=new Set(['hidden']);
 const stick={style:{},querySelector:()=>knob,classList:{
  remove:name=>classes.delete(name),add:name=>classes.add(name),
  toggle:(name,value)=>value?classes.add(name):classes.delete(name)
 }};
 const button={clicks:0,click(){this.clicks++;},contains:el=>el===button};
 const captures=new Set();
 canvas.setPointerCapture=id=>captures.add(id);
 canvas.hasPointerCapture=id=>captures.has(id);
 canvas.releasePointerCapture=id=>captures.delete(id);
 const doc=Object.assign(new EventTarget(),{
  querySelector:id=>id==='#hud'?hud:stick,
  elementFromPoint:()=>button
 });
 for(const [key,value] of Object.entries({document:doc,window:new EventTarget(),innerWidth:844})){
  const original=Object.getOwnPropertyDescriptor(globalThis,key);
  globalThis[key]=value;
  t.after(()=>{if(original)Object.defineProperty(globalThis,key,original);else delete globalThis[key];});
 }
 const game={phase:'playing',regionEpoch:1,audio:{start(){}},world:{bossArena:arena?{}:null,orbit:{yaw:0,pitch:.5}},
  save:{settings:{camera:1}},taps:0,selectTargetAt(){this.taps++;}};
 installTouchSteering(game,canvas);
 const fire=(node,type,id,x=100)=>{
  const e=Object.assign(new Event(type,{cancelable:true}),{
   pointerType:'touch',pointerId:id,isPrimary:id===1,clientX:x,clientY:160
  });
  return node.dispatchEvent(e);
 };
 hud.closest=selector=>selector.split(',').includes(control)?button:null;
 button.contains=el=>el===button||el===hud;
 return {game,button,classes,knob,captures,doc,
  steer:(type,x,id=1)=>fire(canvas,type,id,x),
  action:(type,id=2)=>fire(hud,type,id,790)};
}

test('arena sprint starts at full stick travel, tolerates thumb jitter, then clears on release',t=>{
 const {game,classes,knob,captures,steer}=rig(t);
 steer('pointerdown',100);
 steer('pointermove',155);
 assert.equal(game.touchMove.run,false);
 steer('pointermove',156);
 assert.equal(game.touchMove.run,true);
 assert.equal(game.touchMove.x,1);
 assert.ok(classes.has('is-running'));
 assert.match(knob.style.transform,/42px/);
 steer('pointermove',152);
 assert.equal(game.touchMove.run,true);
 steer('pointermove',151);
 assert.equal(game.touchMove.run,false);
 steer('pointermove',170);
 steer('pointerup',170);
 assert.deepEqual(game.touchMove,{x:0,z:0,run:false});
 assert.deepEqual([...classes],['hidden']);
 assert.equal(captures.size,0);
 assert.equal(game.taps,0);
});

test('field sprint retains the 88px threshold, rotation and cancellation clear movement',t=>{
 const {game,classes,captures,steer}=rig(t,false);
 steer('pointerdown');
 steer('pointermove',187);
 assert.equal(game.touchMove.run,false);
 steer('pointermove',188);
 assert.equal(game.touchMove.run,true);
 globalThis.innerWidth=390;
 window.dispatchEvent(new Event('resize'));
 assert.equal(game.touchMove.run,false);
 assert.equal(captures.size,0);
 steer('pointerdown');
 steer('pointermove',188);
 steer('pointercancel');
 assert.deepEqual([...classes],['hidden']);
 assert.equal(game.taps,0);
});

for(const control of ['#touch-dodge','#field-dodge','#touch-lock','#target-lock','#escape-action','#capture','#throw-button','#touch-skills','[data-move]'])
test('a second touch triggers '+control+' once without releasing steering',t=>{
 const {game,button,captures,steer,action}=rig(t,true,control);
 steer('pointerdown');
 steer('pointermove',160);
 action('pointerdown');action('pointerup');
 assert.equal(button.clicks,1);
 assert.equal(action('click'),false);
 assert.equal(game.touchMove.run,true);
 assert.ok(captures.has(1));
 steer('pointerup',160);
 assert.equal(game.taps,0);
 assert.equal(action('click',1),true);
});

test('a cancelled, outside, stale or interrupted button press cannot trigger combat',t=>{
 const {game,button,steer,action,doc}=rig(t);
 steer('pointerdown');
 action('pointerdown');action('pointercancel');action('pointerup');
 action('pointerdown');game.regionEpoch++;action('pointerup');
 action('pointerdown');doc.elementFromPoint=()=>null;action('pointerup');
 doc.elementFromPoint=()=>button;
 action('pointerdown');window.dispatchEvent(new Event('blur'));action('pointerup');
 assert.equal(button.clicks,0);
 assert.equal(game.taps,0);
 assert.equal(game.touchMove.run,false);
});

test('two stationary thumbs cannot accidentally select a target, a single tap still can',t=>{
 const {game,steer,action}=rig(t);
 steer('pointerdown');
 action('pointerdown');action('pointerup');
 steer('pointerup');
 assert.equal(game.taps,0);
 steer('pointerdown');steer('pointerup');
 assert.equal(game.taps,1);
});
