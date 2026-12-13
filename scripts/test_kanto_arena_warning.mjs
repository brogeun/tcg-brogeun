import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as THREE from '../games/kanto151/vendor/three.module.js';
import {damageFormula} from '../games/kanto151/src/core.mjs';
import {wildAttackPlan} from '../games/kanto151/src/combat-tactics.mjs';
import {beginArenaWarning,warningHits,warningZone} from '../games/kanto151/src/arena-warning.mjs';
const read=name=>JSON.parse(readFileSync(new URL('../games/kanto151/data/'+name+'.json',import.meta.url),'utf8'));
const species=new Map(read('species').map(x=>[x.id,x])),chart=read('type-chart');
const base={type:'normal',engine:{power:60,template:'melee',range:3.8,castTime:.2}};
function fixture(id=145,cycle=3,r=.48){
 const make=(id,x,z)=>({id,species:species.get(id),level:65,hp:40,maxHp:100,model:{position:new THREE.Vector3(x,2,z)}});
 const actor={...make(id,0,0),boss:true,faction:'wild',castSerial:1},player={...make(94,6,0),faction:'player'};
 const plan=wildAttackPlan(actor,base,{cycle}),move=plan.move,queue=[],hits=[];
 const game={player,wild:[actor],save:{playTime:0},regionEpoch:1,world:{bossArena:{},effects:new THREE.Group()},
  schedule(delay,action){queue.push({delay,action});},hit(a,p,m){if(!p.invincible)hits.push(m.type);}};
 const begin=()=>beginArenaWarning(game,THREE,actor,player,move,a=>a.hp>0&&!a.status,r);
 return {actor,player,plan,move,game,queue,hits,begin,finish:()=>queue.shift().action()};
}
for(const [id,cycle,type,duration] of [[144,3,'ice',1.15],[145,3,'electric',1.1],[146,3,'fire',1.05],[151,3,'psychic',1.15],[151,6,'psychic',1.15]]){
 test('late boss '+id+' cast '+cycle+' keeps its power and timing, marks one shape and cleans up',()=>{
  const f=fixture(id,cycle),{actor,move,game,player}=f;
  assert.equal(move.type,type);assert.equal(move.engine.power,60);assert.equal(move.engine.arenaWarning,true);
  assert.equal(base.type,'normal');assert.equal(base.engine.arenaWarning,undefined);
  assert.equal(wildAttackPlan(actor,base,{cycle:cycle-1}).move.engine.arenaWarning,undefined);
  assert.equal(wildAttackPlan({...actor,hp:50},base,{cycle}).move.engine.arenaWarning,undefined);
  if(id===151)assert.ok(damageFormula(actor,player,move,chart,()=>.5).damage>0);
  player.model.position.x=3;f.begin();
  assert.equal(f.queue[0].delay,duration);
  const [mesh]=game.world.effects.children;
  assert.equal(mesh.name,'arena-attack-warning');
  assert.equal(game.world.effects.children.length,1);
  game.save.playTime=duration/2;
  actor.arenaCast.tick();assert.equal(mesh.material.uniforms.progress.value,.5);
  assert.deepEqual(f.hits,[]);f.finish();
  assert.deepEqual(f.hits,[type]);assert.equal(game.world.effects.children.length,0);
  assert.equal(actor.arenaCast,null);
 });
}
test('floor disks use their exact radius, ignore elevation and remain fixed during windup',()=>{
 for(const [id,cycle,center,radius] of [[144,3,0,4.2],[151,6,6,3.2]]){
  const f=fixture(id,cycle);f.begin();const z=f.actor.arenaCast.zone;
  f.actor.model.position.set(5,0,0);f.player.model.position.set(center,90,radius+.001);
  assert.equal(warningHits(z,{x:center,z:radius-.001,y:999}),true);
  assert.equal(warningHits(z,{x:center,z:radius}),false);
  f.finish();assert.equal(f.hits.length,0);
 }
});
test('capsule ends at the locked point, even for the largest partner',()=>{
 const f=fixture(145,3,1.55);f.begin();const z=f.actor.arenaCast.zone;
 assert.ok(warningHits(z,{x:6,z:3.54}));assert.ok(!warningHits(z,{x:6,z:3.56}));
 assert.ok(!warningHits(z,{x:9.56,z:0}));
 f.player.model.position.z=3.6;f.finish();assert.equal(f.hits.length,0);
});
test('cone respects the original .55 cosine and range without following late movement',()=>{
 const f=fixture(146);f.begin();const z=f.actor.arenaCast.zone;
 assert.ok(warningHits(z,{x:11.9,z:0}));assert.ok(!warningHits(z,{x:12.1,z:0}));
 assert.ok(warningHits(z,{x:5.6,z:8.3}));assert.ok(!warningHits(z,{x:5.4,z:8.5}));
 f.player.model.position.set(0,0,5);f.finish();assert.equal(f.hits.length,0);
});
test('a protected target still uses the shared immunity check',()=>{
 const f=fixture();f.player.invincible=2;f.begin();f.finish();assert.deepEqual(f.hits,[]);
});
for(const reason of ['serial','status','capture','arena','epoch','despawn','partner','exit']){
 test('interrupt '+reason+' cancels scheduled impact and frees geometries once',()=>{
  const f=fixture();f.begin();const {game,actor}=f,cast=actor.arenaCast;
  const [mesh]=game.world.effects.children;let disposed=0;
  for(const x of [mesh.material,mesh.geometry])x.addEventListener('dispose',()=>disposed++);
  if(reason==='serial')actor.castSerial++;
  if(reason==='status')actor.status='sleep';
  if(reason==='capture')actor.capturing=true;
  if(reason==='arena')game.world.bossArena={};
  if(reason==='epoch')game.regionEpoch++;
  if(reason==='despawn')game.wild=[];
  if(reason==='partner')game.player={};
  if(reason==='exit')cast.cancel();
  cast.tick();cast.cancel();f.finish();
  assert.equal(disposed,2);assert.equal(game.world.effects.children.length,0);
  assert.equal(actor.arenaCast,null);assert.equal(f.hits.length,0);
 });
}
test('obsolete callbacks do not remove a new warning',()=>{
 const f=fixture();f.begin();f.actor.castSerial++;f.begin();const next=f.actor.arenaCast;
 f.finish();assert.equal(f.actor.arenaCast,next);f.finish();assert.deepEqual(f.hits,['electric']);
});
test('level-floor beam sidesteps are reachable with 0.30s reaction and walking, including against the rim',()=>{
 for(const id of [145,151]){
  const f=fixture(id);const travel=4.8*(f.move.engine.castTime-.30);
  for(const r of [0,4,8,11,12.45]){
   for(let a=0;a<36;a++){
    const angle=a*Math.PI/18,x=Math.cos(angle),z=Math.sin(angle);
    const p=f.player.model.position,o=f.actor.model.position;
    p.set(r,0,0);o.set(r-6*x,2,-6*z);
    if(Math.hypot(o.x,o.z)>12.45)continue;
    const zone=warningZone(f.actor,f.player,f.move,1.55);
    // One of two perpendicular directions or a shallow inward adjustment.
    let success=false;
    for(let k=0;k<72;k++){
     const q={x:r+travel*Math.cos(k*Math.PI/36),z:travel*Math.sin(k*Math.PI/36)};
     if(Math.hypot(q.x,q.z)<=12.45&&!warningHits(zone,q)){success=true;break;}
    }
    assert.ok(success,'no route at r='+r+' angle='+a);
   }
  }
 }
});
