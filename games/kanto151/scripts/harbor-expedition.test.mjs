import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import * as THREE from '../vendor/three.module.js';
import {createHarborComposition,buildHarborScenery} from '../src/harbor-world.mjs';
import {withHarbor} from '../src/harbor-runtime.mjs';
import {harborExpeditionComposition,harborExpeditionPlan,buildHarborExpedition,HARBOR_WAREHOUSE} from '../src/harbor-expedition.mjs';
import {ecologyPosition,habitatValid,bodyAt} from '../src/ecology.mjs';

const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8'),data=JSON.parse(read('data/region-compositions.json'));
const source=read('src/region-world.mjs'),heightSource=source.slice(source.indexOf('export function insidePolygon'),source.indexOf('export async function buildRegion')).replace(/^export /gm,'');
const regionHeight=new Function(heightSource+';return regionHeight;')();
const worldSource=read('src/world.mjs'),collisionSource=worldSource.slice(worldSource.indexOf(' collision('),worldSource.indexOf(' burst('));
const collision=new Function('return ({'+collisionSource+'}).collision;')();
function fixture({legacy=false}={}){
 const c=harborExpeditionComposition(createHarborComposition(data.regions.waterside)),world={region:'harbor',composition:c,colliders:[],interactions:[],walkSurfaces:[],cutawayMeshes:[],level:new THREE.Group(),collision};
 world.height=(x,z)=>regionHeight(world,x,z);world.owned=o=>{o.userData.owned=true;world.level.add(o);return o;};
 for(const p of c.props)if(p.collision)world.colliders.push({x:p.x,z:p.z,r:p.collision.radius,h:p.bounds.height});
 if(legacy){const previous=globalThis.document;try{globalThis.document={createElement:()=>({width:0,height:0,getContext:()=>({fillRect(){},fillText(){}})})};buildHarborScenery(world);}finally{globalThis.document=previous;}}
 const oldColliders=world.colliders.map(p=>({...p})),oldInteractions=[...world.interactions],oldSurfaces=structuredClone(world.walkSurfaces);
 buildHarborExpedition(world,c);
 return {c,world,oldColliders,oldInteractions,oldSurfaces,dispose(){world.level.traverse(o=>{o.geometry?.dispose();o.material?.dispose();});world.level.clear();}};
}

test('dynamic harbor runtime remains idempotent and scenery clone preserves all departure and wildlife definitions',()=>{
 const input={biomes:JSON.parse(read('data/five-world.json')).biomes,compositions:data},before=JSON.stringify(input),once=withHarbor(input),twice=withHarbor(once);
 assert.equal(JSON.stringify(input),before);
 assert.deepEqual(twice,once);
 const harbor=once.compositions.regions.harbor,saved=JSON.stringify(harbor),c=harborExpeditionComposition(harbor);
 for(const key of['waterBodies','paths','mapFeatures','ecologyPockets','entrances','safePoint','structures','specialBindings','terrain'])assert.deepEqual(c[key],harbor[key],key);
 assert.equal(JSON.stringify(harbor),saved);assert.equal(c.props.length,harbor.props.length);
 assert.deepEqual(harborExpeditionPlan(c),harborExpeditionPlan(c));
 assert.deepEqual(harborExpeditionPlan({id:'waterside'}),[]);assert.deepEqual(buildHarborExpedition({},{id:'waterside'}),[]);
});

test('warehouse and windbreak leave all promenade, ticket, shore-walk and entrance path widths open',()=>{
 const {world,c,dispose}=fixture(),initialProps=world.colliders.filter(p=>!p.structureId);world.colliders=world.colliders.filter(p=>p.structureId);
 for(const p of harborExpeditionPlan(c).filter(p=>p.collision))world.colliders.push({x:p.x,z:p.z,r:p.collision.radius,h:p.height});
 for(const path of c.paths)for(let i=1;i<path.points.length;i++){
  const a=path.points[i-1],b=path.points[i],dx=b[0]-a[0],dz=b[1]-a[1],length=Math.hypot(dx,dz);
  for(let d=0;d<=length;d+=.2)for(const side of[-1,-.5,0,.5,1]){
   const x=a[0]+dx*d/length-dz/length*path.width*.5*side,z=a[1]+dz*d/length+dx/length*path.width*.5*side,[cx,cz]=world.collision(x,z,.6);
   assert.ok(Math.hypot(cx-x,cz-z)<.01,`${path.id} ${x},${z}`);
  }
 }
 assert.ok(initialProps.length>0);dispose();
});

test('all harbor habitat ellipses retain physical body clearance and every species can spawn normally',()=>{
 const {world,c,dispose}=fixture(),game={world,wild:[],save:{region:'harbor'}},newColliders=world.colliders.filter(p=>p.structureId),props=world.colliders.filter(p=>!p.structureId);
 for(const p of harborExpeditionPlan(c).filter(p=>p.collision))newColliders.push({x:p.x,z:p.z,r:p.collision.radius,h:p.height});
 world.colliders=newColliders;
 for(const p of c.ecologyPockets)for(const ring of[0,.25,.5,.75,1])for(let i=0;i<120;i++){
  const a=i*Math.PI/60,x=p.center[0]+Math.cos(a)*p.radius[0]*ring,z=p.center[1]+Math.sin(a)*p.radius[1]*ring,[cx,cz]=world.collision(x,z,.65);
  assert.ok(Math.hypot(cx-x,cz-z)<.01,`${p.id} body clearance`);
 }
 world.colliders.push(...props);
 for(const p of c.ecologyPockets)for(const speciesId of p.speciesIds){const a=ecologyPosition(game,{speciesId,method:p.method});assert.ok(a,String(speciesId));assert.ok(habitatValid(game,{id:speciesId,pocket:a.pocket},a.x,a.z));}
 dispose();
});

test('legacy ferry hull, boarding barrier, signs, ticket booth, gate and pier walk surface are preserved',()=>{
 const {world,oldColliders,oldInteractions,oldSurfaces,dispose}=fixture({legacy:true});
 assert.deepEqual(world.colliders.slice(0,oldColliders.length),oldColliders);
 assert.deepEqual(world.interactions,oldInteractions);assert.ok(world.interactions.some(p=>p.kind==='johto-gate'));
 assert.deepEqual(world.walkSurfaces.slice(0,oldSurfaces.length),oldSurfaces);
 const hull=world.colliders.find(p=>p.structureId==='harbor-ferry-hull'),barrier=world.colliders.find(p=>p.structureId==='harbor-boarding-barrier');
 assert.ok(hull&&barrier);assert.notDeepEqual(world.collision(21.1,-5.05,.6),[21.1,-5.05]);assert.notDeepEqual(world.collision(17.2,-.9,.6),[17.2,-.9]);
 for(let x=1;x<=16;x+=.25){const [cx,cz]=world.collision(x,-2,.6);assert.ok(Math.hypot(cx-x,cz+2)<.01,'promenade remains traversable');}
 dispose();
});

test('warehouse floor and door are dry and walkable, and all new geometry stays owned and bounded',()=>{
 const {world,c,dispose}=fixture(),p=harborExpeditionPlan(c),s=HARBOR_WAREHOUSE;
 for(const item of p.filter(p=>p.path))assert.ok(existsSync(new URL('../assets/environment/'+item.path+'.glb',import.meta.url)),item.path);
 assert.ok(p.filter(p=>p.kind==='grass').length>200);assert.ok(p.filter(p=>p.collision).length>=5);
 for(const [x,z]of[[s.x-s.width/2+.1,s.z-s.depth/2+.1],[s.x+s.width/2-.1,s.z+s.depth/2-.1],[s.x,s.z]])assert.equal(bodyAt(world,x,z),undefined,'floor never covers water');
 for(let z=-15;z<=-7;z+=.2){const [x2,z2]=world.collision(-13.5,z,.6);assert.ok(Math.hypot(x2+13.5,z2-z)<.01,'open warehouse doorway');}
 assert.ok(world.cutawayMeshes.length>0);assert.ok(world.harborExpedition.drawCalls<=7);assert.ok(world.harborExpedition.triangles<10000);
 for(const mesh of world.harborExpedition.meshes){assert.equal(mesh.userData.owned,true);for(const v of mesh.geometry.attributes.position.array)assert.ok(Number.isFinite(v));}
 const w=world.walkSurfaces.find(p=>p.kind==='harbor-warehouse-floor');assert.ok(w&&Math.abs(world.height(s.x,s.z)-w.y)<1e-9);
 dispose();
});
