import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../games/kanto151/vendor/three.module.js';
import {combatFrame,limitToArena} from '../games/kanto151/src/boss-arena.mjs';
import {createLandscape} from '../games/kanto151/src/arena-landscape.mjs';

test('arena motion is free within 13m and clamped radially at the rim',()=>{
 for(const r of [0,.1,4.2,12.95,13,14,200])
  for(let i=0;i<128;i++){
   const a=i*Math.PI/64,x=Math.cos(a),z=Math.sin(a);
   const [u,v]=limitToArena(r*x,r*z);
   assert.ok(Math.abs(u-Math.min(r,13)*x)<1e-6&&Math.abs(v-Math.min(r,13)*z)<1e-6);
  }
});

test('combat camera keeps both actors in frame after a resize or orbit',()=>{
 const cam=new T.PerspectiveCamera(45,1,.15,360);
 const hero=new T.Vector3(0,0,0),boss=new T.Vector3(0,1.2,-4.5);
 for(const aspect of [390/844,320/568,1,844/390,568/320]){
  cam.aspect=aspect;cam.updateProjectionMatrix();
  for(const pitch of [.32,.72,1.4])for(let j=0;j<16;j++){
   const yaw=j*Math.PI/8;
   for(const r of [0,4.5,12.99])for(let i=0;i<24;i++){
    hero.set(r*Math.sin(i*Math.PI/12),0,r*Math.cos(i*Math.PI/12));
    const f=combatFrame({pitch,yaw,distance:18},aspect,hero,boss,4);
    cam.position.set(f.x+Math.sin(yaw)*Math.cos(f.pitch)*f.d,f.y+Math.sin(f.pitch)*f.d,f.z+Math.cos(yaw)*Math.cos(f.pitch)*f.d);
    cam.lookAt(f.x,f.y,f.z);cam.updateMatrixWorld(true);
    for(const q of [hero,boss,new T.Vector3(boss.x,5.2,boss.z)]){
     const p=q.clone().project(cam);
     assert.ok(Math.abs(p.x)<1&&Math.abs(p.y)<1&&Math.abs(p.z)<1,JSON.stringify({aspect,pitch,yaw,r,i,p}));
    }
   }
  }
 }
});
for(const id of [144,145,146,150,151])test('landscape '+id+' has no obstacles, textures or leaked buffers',()=>{
 const group=new T.Group(),arena=createLandscape(T,id);group.add(arena.root);
 let count=0,disposed=0,draws=0,triangles=0;
 const materials=new Set();
 arena.root.traverse(obj=>{
  if(!obj.isMesh)return;
  assert.ok(!obj.material.map);materials.add(obj.material);
  count++;obj.geometry.addEventListener('dispose',()=>disposed++);
  const a=obj.geometry.attributes.position;
  for(let i=0;i<a.count;i++)if(a.getY(i)>.1)assert.ok(Math.hypot(a.getX(i),a.getZ(i))>13);
 });
 for(let i=0;i<32;i++){
  arena.orient(i*Math.PI/16);draws=triangles=0;
  arena.root.traverseVisible(o=>{
   if(o.isMesh){draws++;triangles+=o.geometry.attributes.position.count/3;}
  });
  assert.ok(draws<=18&&triangles<20000,JSON.stringify({draws,triangles}));
 }
 assert.equal(materials.size,2);
 for(const mat of materials)mat.addEventListener('dispose',()=>disposed++);
 arena.dispose();assert.equal(group.children.length,0);assert.equal(disposed,count+materials.size);
});
