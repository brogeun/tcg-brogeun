import {strict as assert} from 'node:assert';
import {test} from 'node:test';
import * as T from '../games/kanto151/vendor/three.module.js';
import {LEGEND_REALMS,isRealmWalkable,moveInRealm,realmHeight} from '../games/kanto151/johto/src/legend-realms.mjs';
import {createLegendWorld} from '../games/kanto151/johto/src/legend-world.mjs';
for(const [key,realm] of Object.entries(LEGEND_REALMS))test(key,()=>{
 const w=createLegendWorld(T,key),g=realmHeight(key,0,0);
 let triangles=0,calls=0;
 w.root.traverse(m=>{
  if(m.isMesh)triangles+=((m.geometry.index||m.geometry.attributes.position).count/3)*(m.count||1);
  if(m.isMesh||m.isPoints)calls++;
  assert.ok(!m.isLight&&!m.material?.map);
 });
 console.log(key,{calls,triangles},w.stats);
 assert.ok(triangles<50000 && calls<=40);
 assert.equal(w.stats.drawCalls,calls); assert.equal(w.stats.triangles,triangles);
 const points=[[...realm.spawn],...realm.paths.flatMap(({a,b})=>[a,b]),realm.altar,realm.boss];
 let p={x:points[0][0],z:points[0][1]};
 for(const [x,z]of points){
   p=moveInRealm(key,p,{x,z});assert.ok(Math.hypot(p.x-x,p.z-z)<.01);
 }
 for(let a=0;a<Math.PI*2;a+=.025){
  const {x,z,rx,rz}=realm.arena;
  assert.ok(isRealmWalkable(key,x+rx*Math.cos(a),z+rz*Math.sin(a)));
 }
 const props=w.root.getObjectByName('landmarks'),m=new T.Matrix4(),a=realm.arena;
 assert.ok(props);
 for(let i=0;i<props.count;i++){
   props.getMatrixAt(i,m);
   const pos=new T.Vector3().setFromMatrixPosition(m).add(props.parent.position);
   const scale=new T.Vector3().setFromMatrixScale(m);
   if(pos.y+scale.y/2<g+.22)continue;
   const edgeX=Math.max(0,Math.abs(pos.x-a.x)-scale.x/2);
   const edgeZ=Math.max(0,Math.abs(pos.z-a.z)-scale.z/2);
   assert.ok(Math.hypot(edgeX/a.rx,edgeZ/a.rz)>=1,'obstructed '+[pos.x,pos.z]);
 }
 const altar=w.root.getObjectByName('realm-altar');assert.ok(altar.visible);
 w.setBattle(true);assert.ok(!altar.visible);w.setBattle(false);assert.ok(altar.visible);
 const fx=w.root.getObjectByName('ambient-motion');
 w.setReducedMotion(true);const old=fx.instanceMatrix.array.slice();
 w.tick(.16,2);assert.deepEqual(fx.instanceMatrix.array,old);
 w.setReducedMotion(false);w.tick(.16,3);assert.notDeepEqual(fx.instanceMatrix.array,old);
 w.dispose();w.dispose();assert.ok(w.disposed && w.root.children.length===0);
});
