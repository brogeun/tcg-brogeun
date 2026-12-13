import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../games/kanto151/vendor/three.module.js';
import {wildAttackPlan,attackBusySeconds} from '../games/kanto151/src/combat-tactics.mjs';
import {beginPsychic,weakenPsychic,inDanger,snapshot} from '../games/kanto151/src/psychic-patterns.mjs';

const base={type:'psychic',engine:{power:80,status:'stun',recoilFraction:.25,template:'beam'},feedback:{}};
function setup(){
 const a={id:150,faction:'wild',boss:true,hp:100,maxHp:100,castSerial:0,model:new T.Group()};
 const p={hp:100,model:new T.Group()};
 p.model.position.x=8;
 const g={player:p,wild:[a],save:{playTime:0},regionEpoch:3,hits:0,queue:[],
   world:{height:()=>0,effects:new T.Group(),ring(){},burst(){},beam(){}},
   schedule(t,fn){this.queue.push(fn);},hit(){this.hits++;}};
 function cast(hp=100){
   a.hp=hp; a.castSerial++;
   const plan=wildAttackPlan(a,base,{cycle:a.castSerial});
   assert.ok(attackBusySeconds(plan)<plan.interval);
   assert.equal(plan.move.engine.recoilFraction,0);
   assert.equal(plan.move.engine.status,'none');
   beginPsychic(g,T,a,p,plan.move,x=>!x.status);
   assert.equal(g.world.effects.children.length,1);
   return a.mindCast.zone;
 }
 return {a,p,g,cast,finish:()=>g.queue.shift()()};
}
test('phases start with a teaching move and repeat deterministically',()=>{
 const {a,g,cast,finish}=setup();
 const attacks=[];
 for(const hp of [100,80,70,63,51,40,30,20,19]){
   attacks.push(cast(hp).kind);finish();assert.equal(g.world.effects.children.length,0);
 }
 assert.deepEqual(attacks,['ray','pulse','echo','mirage','ray','eye','mirage','echo','rest']);
 assert.equal(g.hits,9);
 assert.equal(base.engine.recoilFraction,.25);
 assert.equal(a.mindPhase,4);
});
test('reach queries do not change sequence and other bosses keep their plan',()=>{
 const {a}=setup();
 for(let i=0;i<8;i++)wildAttackPlan(a,base);
 assert.equal(a.mindPhase,undefined);
 for(const id of [144,145,146,151])assert.ok(!wildAttackPlan({...a,id,hp:30},base,{cycle:3}).move.engine.psychic);
 assert.equal(wildAttackPlan({...a,faction:'player'},base),null);
});
test('memory targets previous position and simultaneous overlaps hit only once',()=>{
 const {p,g,cast,finish}=setup();
 cast();p.model.position.z+=3;finish();
 assert.equal(g.hits,0);
 const zone=cast(65);
 assert.deepEqual(zone.centers,[{x:8,z:3},{x:8,z:0}]);
 p.model.position.z=1.5;finish();assert.equal(g.hits,1);
});
test('the dashed projection is safe, both solid lanes hit and stop at their ends',()=>{
 const {p,cast,finish}=setup();
 cast(70);finish();const zone=cast(66);
 for(const l of zone.lanes)assert.equal(inDanger(zone,{x:8,z:l.at}),l.live);
 assert.equal(inDanger(zone,{x:-1,z:0}),false);
 assert.equal(inDanger(zone,{x:zone.length+.1,z:0}),false);
 p.model.position.z=zone.lanes.find(l=>!l.live).at;
 assert.ok(!inDanger(zone,p.model.position));finish();
});
test('the eye opens an exact four-second counter window',()=>{
 const {a,p,g,cast,finish}=setup();
 const zone=cast(40);
 assert.ok(inDanger(zone,p.model.position));
 p.model.position.set(zone.center.x,0,zone.center.z);
 g.save.playTime=2.4;finish();
 assert.equal(g.hits,0);assert.equal(a.mindBreakUntil,6.4);
});
for(const kind of ['eye','ray','mirage','pulse','echo','rest'])test(kind+' never asks for a blocked escape',()=>{
 const {a,g,p}=setup();g.canStandAt=()=>false;
 const zone=snapshot(g,a,p,{kind,cycle:1});
 assert.ok(!inDanger(zone,p.model.position));
});
for(const cancel of ['status','serial','capture','map','partner','despawn','weaken'])test('cancellation on '+cancel,()=>{
 const {a,g,cast,finish}=setup();
 cast(35);
 if(cancel==='status')a.status='freeze';
 if(cancel==='serial')a.castSerial++;
 if(cancel==='capture')a.capturing=true;
 if(cancel==='map')g.regionEpoch++;
 if(cancel==='partner')g.player={};
 if(cancel==='despawn')g.wild=[];
 if(cancel==='weaken'){
   a.hp=19;weakenPsychic(g,a);assert.ok(a.weakened);assert.equal(a.actionTime,5);
   a.actionTime=1;weakenPsychic(g,a);assert.equal(a.actionTime,1);
 }
 a.mindCast?.tick();finish();
 assert.equal(g.hits,0);assert.equal(g.world.effects.children.length,0);assert.equal(a.mindCast,null);
});
test('old scheduled impact cannot clear a newer cast',()=>{
 const {a,g,cast,finish}=setup();
 cast(65);const z=cast(55);finish();assert.equal(a.mindCast.zone,z);finish();
 assert.equal(g.hits,1);assert.equal(g.world.effects.children.length,0);
});
