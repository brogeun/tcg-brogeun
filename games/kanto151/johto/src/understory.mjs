import {habitatSurfaceAt} from './habitat-ecology.mjs';
import {CatmullRomCurve3,Vector3} from '../../vendor/three.module.js';
import * as coast from './coastal-layout.mjs';
import * as violet from './violet-layout.mjs';
import * as forest from './azalea-layout.mjs';
import * as park from './goldenrod-layout.mjs';
import * as autumn from './ecruteak-layout.mjs';
import * as islands from './olivine-layout.mjs';
import * as lake from './mahogany-layout.mjs';
import * as mountain from './blackthorn-layout.mjs';
import {waterDistanceAt} from './water-domain.mjs';
import {getTravelPortals} from './field-interactions.mjs';
import {createScenicKit} from './scenic-kit.mjs';
import {createJohtoMaterial} from './surface-materials.mjs';

// This cosmetic layer reads the native layouts without changing their anchors,
// random streams, terrain, collision, interaction points or encounter population.
const AREAS = {wakaba:coast,violet,ilex:forest,goldenrod:park,ecruteak:autumn,whirl:islands,mahogany:lake,blackthorn:mountain};
export const UNDERSTORY_REGIONS = Object.freeze(Object.keys(AREAS));
export const UNDERSTORY_LIMITS = Object.freeze({plants:960,templates:4,drawCalls:12,triangles:70000,heightMin:.18,heightMax:.65});
const THEMES = {
 wakaba:{palette:[0x627b3e,0x758c4a,0x8d9c59],fern:.22},
 violet:{palette:[0x617744,0x758951,0x89965e],fern:.28},
 ilex:{palette:[0x3f603b,0x627b3e,0x758c4a],fern:.50},
 goldenrod:{palette:[0x667d42,0x7c8b4c,0x929d60],fern:.20},
 ecruteak:{palette:[0x747044,0x8a8050,0x9d8a57],fern:.28},
 whirl:{palette:[0x617846,0x7b8c54,0x939c66],fern:.18},
 mahogany:{palette:[0x4e6a43,0x6b7e49,0x83935b],fern:.34},
 blackthorn:{palette:[0x59724b,0x748758,0x8b9a69],fern:.18},
};
const TAU = Math.PI * 2;
const CURVED_REGIONS = new Set(['wakaba','violet','ilex','goldenrod','ecruteak']);
const paintedRouteCache = new Map();
function paintedRoutes(region,area){
 if(!CURVED_REGIONS.has(region))return [];
 if(!paintedRouteCache.has(region))paintedRouteCache.set(region,area.paths.map(route=>{
  const curve=new CatmullRomCurve3(route.points.map(([x,z])=>new Vector3(x,0,z)),false,'catmullrom',region==='wakaba'?.32:.3);
  return{width:route.width,points:curve.getPoints(Math.ceil(curve.getLength()*3)).map(p=>[p.x,p.z])};
 }));
 return paintedRouteCache.get(region);
}
const hash = text => {let n=2166136261;for(const char of String(text))n=Math.imul(n^char.charCodeAt(0),16777619);return n>>>0;};
const randomFrom = seed => () => {seed|=0;seed=seed+0x6d2b79f5|0;let n=Math.imul(seed^seed>>>15,1|seed);n^=n+Math.imul(n^n>>>7,61|n);return((n^n>>>14)>>>0)/4294967296;};
const point = value => Array.isArray(value)?{x:value[0],z:value[1]}:value;
const circleClear = (item,p,r) => Math.hypot(item.x-p.x,item.z-p.z)>=item.radius+r;
const boxClear = (item,p,w,d,margin=0) => Math.abs(item.x-p.x)>=w/2+item.radius+margin||Math.abs(item.z-p.z)>=d/2+item.radius+margin;
function segmentDistance(x,z,a,b){const dx=b[0]-a[0],dz=b[1]-a[1],t=Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz||1)));return Math.hypot(x-a[0]-dx*t,z-a[1]-dz*t);}
function routesClear(item,routes,margin){return routes.every(route=>route.points.every((p,i)=>!i||segmentDistance(item.x,item.z,route.points[i-1],p)>=route.width/2+item.radius+margin));}

function reservations(region,area){
 const result=[{...area.spawn,radius:5},...(area.exits||[]).map(p=>({...p,radius:6})),...(area.centers||[]).map(p=>({...p,radius:4})),...getTravelPortals(region).map(p=>({...p,radius:p.radius+2}))];
 for(const p of area.landmarks||[])result.push({...p,radius:p.kind==='habitat'?4:3.5});
 for(const p of area.wildlife||[])result.push({...p,radius:Math.max(2.4,(p.radius||2)*.7+1.5)});
 for(const value of Object.values(area.storySites||{})){
  if(value.space&&value.space!=='field')continue;
  const p=point(value.point||value);if(Number.isFinite(p?.x)&&Number.isFinite(p?.z))result.push({...p,radius:5.2});
 }
 for(const p of [area.caveEntrance,area.iceEntrance,area.denEntrance])if(p)result.push({...p,radius:(p.radius||3.4)+2.2});
 if(area.memory){const p=area.memory;result.push({x:p.walkX,z:p.walkZ,radius:5}, {...p,radius:5});}
 if(region==='wakaba')result.push({x:47,z:19,radius:5}); // Projected silver chart / research table.
 if(region==='violet')result.push({x:-43,z:14,radius:5.5}); // Actual open Alph doorway.
 if(region==='ilex')result.push({x:area.shrine.interactionX,z:area.shrine.interactionZ,radius:5.2});
 return result;
}

function clearAt(region,area,item,reserved){
 const {x,z,radius}=item;
 if(![x,z,radius].every(Number.isFinite)||radius<=0)return false;
 // Native pathDistance already subtracts the complete authored half width.
 if(area.pathDistance(x,z)<radius+1.0||waterDistanceAt(region,x,z)<radius+1.15)return false;
 if(!area.isAreaWalkable(x,z,radius+.12))return false;
 if(!routesClear(item,[...(area.bridges||[]),...(area.decks||[]),...(area.shoreLinks||[])],.9))return false;
 // Extra plants must also clear the actual curved ribbon, not only its native
 // control-point polyline. Cache the same authored curve once per region.
 if(!routesClear(item,paintedRoutes(region,area),.5))return false;
 if(area.onBridge?.(x,z,-radius-.9)||area.onDeck?.(x,z,-radius-.9)||area.onPier?.(x,z,-radius-.9))return false;
 if(reserved.some(p=>!circleClear(item,p,p.radius)))return false;
 for(const b of [...(area.buildings||[]),...(area.towers||[]),...(area.lighthouse?[area.lighthouse]:[])]){
  if(!boxClear(item,b,b.w,b.d,1.3))return false;
  // Keep a wide approach in front of both south- and north-facing doorways.
  const front=region==='ilex'||region==='violet'&&b.kind==='shop'?-1:1;
  if(!boxClear(item,{x:b.x,z:b.z+front*(b.d/2+2.0)},3.2,4.4,.3))return false;
  if(b.door&&!circleClear(item,b.door,4))return false;
 }
 if((area.flowerBeds||[]).some(b=>!boxClear(item,b,b.rx*2,b.rz*2,.8)))return false;
 // Broad plants remain grounded on gentle terrain. No cover is placed on a
 // bridge's synthetic height or on an abrupt bank/step with a floating edge.
 const y=area.heightAt(x,z);
 for(const [dx,dz] of [[radius,0],[-radius,0],[0,radius],[0,-radius]]){
  if(!area.isAreaWalkable(x+dx,z+dz,.08)||Math.abs(area.heightAt(x+dx,z+dz)-y)>.17)return false;
 }
 return true;
}

/** Public pure clearance check: uses the same conservative full plant footprint. */
export function understoryClearance(region,item){
 const area=AREAS[region];if(!area)throw new TypeError(`Unknown understory region: ${region}`);
 return clearAt(region,area,item,reservations(region,area));
}

/** Reproducible planted islands, with quiet gaps between existing trees/rocks. */
const preparedPlans=new Map();
export function planUnderstory(region){
 if(preparedPlans.has(region))return preparedPlans.get(region);
 const area=AREAS[region],theme=THEMES[region];if(!area)throw new TypeError(`Unknown understory region: ${region}`);
 const reserved=reservations(region,area),plan=[];
 const anchors=[...(area.trees||[]).map((p,i)=>({...p,id:`tree-${i}`,kind:'tree'})),...(area.rocks||[]).map((p,i)=>({...p,id:`rock-${i}`,kind:'rock'}))]
  .sort((a,b)=>hash(`${region}/${a.id}/order`)-hash(`${region}/${b.id}/order`));
 for(const anchor of anchors){
  if(plan.length>UNDERSTORY_LIMITS.plants-8)break;
  const random=randomFrom(hash(`${region}/${anchor.id}/understory-v1`));
  if(random()<.24)continue; // A fixed share of the woodland floor stays bare.
  const angle=random()*TAU,reach=(anchor.kind==='rock'?.65*(anchor.scale||1):.45)+.85+random()*.65;
  const cx=anchor.x+Math.cos(angle)*reach,cz=anchor.z+Math.sin(angle)*reach,cluster=[];
  for(let i=0;i<8;i++){
   const turn=angle+i*2.399963,spread=i===0?0:.25+Math.sqrt(i/8)*(.75+random()*.35);
   const fern=random()<theme.fern,variant=fern?2+(i%2):i%2,width=(fern?.88:.72)+random()*.42,depth=width*(.72+random()*.23);
   const height=(fern?.30:.34)+random()*(fern?.32:.29),x=cx+Math.cos(turn)*spread,z=cz+Math.sin(turn)*spread;
   const item={id:`${anchor.id}-understory-${i}`,clusterId:anchor.id,anchorKind:anchor.kind,anchorX:anchor.x,anchorZ:anchor.z,
    kind:fern?'fern':'grass',variant,palette:i%3,x,z,width,depth,height,radius:Math.hypot(width,depth)/2,rotation:random()*TAU};
   const climate=habitatSurfaceAt(region,x,z);item.height=Math.max(UNDERSTORY_LIMITS.heightMin,item.height*(1-climate.frost*.55-climate.dry*.22));
   if(!clearAt(region,area,item,reserved)||plan.some(p=>p.clusterId!==anchor.id&&Math.hypot(p.x-x,p.z-z)<.55))continue;
   cluster.push({...item,y:area.heightAt(x,z)-.025});
  }
  // A surviving plant still reads as part of a planted bed, never a lone marker.
  if(cluster.length>=3)plan.push(...cluster.map(Object.freeze));
 }
  const result=Object.freeze(plan);preparedPlans.set(region,result);return result;
}

/** Owns only the appended cosmetic group. Call dispose before its parent's
 * generic InstancedMesh traversal; removing root prevents double disposal. */
export function createUnderstory(THREE,{region}={}){
 const plan=planUnderstory(region),root=new THREE.Group(),kit=createScenicKit(THREE),materials=[],instances=[];
 root.name=`johto-understory-${region}`;root.userData.cosmeticUnderstory=true;
 const templates=Array.from({length:4},(_,variant)=>kit.cover({kind:variant<2?'grass':'fern',seed:variant,width:1,depth:1,height:1}).parts[0].geometry);
 const buckets=new Map();for(const p of plan){const key=p.variant*3+p.palette;if(!buckets.has(key))buckets.set(key,[]);buckets.get(key).push(p);}
 const matrix=new THREE.Object3D();let triangles=0;
 for(let palette=0;palette<3;palette++)materials.push(createJohtoMaterial(THREE,{color:THEMES[region].palette[palette],region,role:'foliage',vertexColors:true,roughness:.98}));
 for(const [key,plants] of buckets){
  const variant=Math.floor(key/3),geometry=templates[variant],mesh=new THREE.InstancedMesh(geometry,materials[key%3],plants.length);
  mesh.name=`understory-${variant<2?'grass':'fern'}-${variant}-${key%3}`;
  mesh.userData.cosmeticUnderstory=true;mesh.userData.understoryPlants=plants;
  // Existing scenic-kit audits can also identify this appended non-solid layer.
  mesh.userData.scenicInstances=plants.map(p=>({kind:'cover',id:`understory-${p.id}`,x:p.x,y:p.y,z:p.z,scale:p.height,rotation:p.rotation,collisionRadius:0,slot:'cover',layer:'body',understory:true}));
  for(const [index,p] of plants.entries()){matrix.position.set(p.x,p.y,p.z);matrix.rotation.set(0,p.rotation,0);matrix.scale.set(p.width,p.height,p.depth);matrix.updateMatrix();mesh.setMatrixAt(index,matrix.matrix);}
  mesh.castShadow=false;mesh.receiveShadow=true;mesh.computeBoundingBox();mesh.computeBoundingSphere();root.add(mesh);instances.push(mesh);
  triangles+=geometry.attributes.position.count/3*plants.length;
 }
 const stats=Object.freeze({region,plants:plan.length,clusters:new Set(plan.map(p=>p.clusterId)).size,templates:templates.length,drawCalls:instances.length,triangles,
  grass:plan.filter(p=>p.kind==='grass').length,ferns:plan.filter(p=>p.kind==='fern').length,maxHeight:Math.max(0,...plan.map(p=>p.height))});
 let disposed=false;
 return {root,plan,stats,dispose(){if(disposed)return;disposed=true;root.removeFromParent();for(const mesh of instances)mesh.dispose();kit.dispose();for(const material of materials)material.dispose();root.clear();}};
}
