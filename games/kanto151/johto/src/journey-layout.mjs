import { TOWN_LAYOUTS, ROUTE_DATA, ROUTE29_BOUNDS, ROUTE29_TREES, ROUTE29_ROCKS, ROUTE29_POND } from './journey-world-data.mjs';
import { getJourneyExits, WORLD_REGIONS } from './world-map.mjs';

const CACHE = new Map();
const rect = (id,x,z,w,d) => ({id,x,z,halfWidth:w/2,halfDepth:d/2});
export const isJourneyRegion = id => Object.hasOwn(TOWN_LAYOUTS,id) || Object.hasOwn(ROUTE_DATA,id);
export function distanceToSegment(x,z,a,b) {
  const dx=b[0]-a[0],dz=b[1]-a[1],n=dx*dx+dz*dz;
  const t=n?Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[1])*dz)/n)):0;
  return Math.hypot(x-a[0]-dx*t,z-a[1]-dz*t);
}
const roadDistance=(layout,x,z)=>Math.min(...layout.paths.flatMap(path=>path.points.slice(1).map((b,i)=>distanceToSegment(x,z,path.points[i],b)-path.width/2)));
const onRoad=(layout,x,z,margin=0)=>roadDistance(layout,x,z)<=-margin;

function routeLayout(id) {
  const config=ROUTE_DATA[id],exits=getJourneyExits(id),theme=config.theme;
  const layout={bounds:{minX:-28,maxX:28,minZ:-20,maxZ:20},theme,solids:[],water:[],walkways:[],paths:[{points:config.path,width:4.3}],trees:[],rocks:[],grass:[],wildlife:[],exits,buildings:[],landmarks:[]};
  if(id==='route29'){
    layout.bounds={...ROUTE29_BOUNDS};
    layout.paths=[{points:[[-29,6],[-23,6],[-15,4],[-6,4],[3,6],[12,6],[21,4],[29,4]],width:4.4},{points:[[0,-15],[1,-14],[1,-8],[3,-4],[0,-3],[0,5]],width:3.3}];
    layout.solids=[rect('shelter',-2.9,-10.55,4.4,3.75),...ROUTE29_TREES.map(t=>({id:'tree',x:t.x,z:t.z,radius:.46*t.scale})),...ROUTE29_ROCKS.map(r=>({id:'rock',x:r.x,z:r.z,radius:r.r}))];
    layout.water=[{id:'pond',...ROUTE29_POND}];
    layout.grass=[{x:-12.5,z:-.8,halfWidth:5.8,halfDepth:3.5},{x:6.6,z:-4.1,halfWidth:5,halfDepth:3.8},{x:20,z:-6,halfWidth:4,halfDepth:3.4},{x:12.8,z:11.6,halfWidth:2,halfDepth:2}];
  } else {
    for(const exit of exits){
      const end=[exit.x,exit.z];
      if(!onRoad(layout,...end,-.1)||id==='route41'&&exit.direction==='south'){
        let target=[0,0],best=Infinity;for(const path of layout.paths)for(let i=1;i<path.points.length;i++){const a=path.points[i-1],b=path.points[i],dx=b[0]-a[0],dz=b[1]-a[1],den=dx*dx+dz*dz,t=den?Math.max(0,Math.min(1,((end[0]-a[0])*dx+(end[1]-a[1])*dz)/den)):0,p=[a[0]+dx*t,a[1]+dz*t],d=Math.hypot(end[0]-p[0],end[1]-p[1]);if(d<best){best=d;target=p;}}
        const inside=[end[0]+(exit.direction==='west'?5:exit.direction==='east'?-5:0),end[1]+(exit.direction==='north'?5:exit.direction==='south'?-5:0)];layout.paths.push({points:[end,inside,target],width:4.3});
      }
    }
    if(['pond','coast','rain'].includes(theme))layout.water.push(rect('pond',17,-10,13,9));
    if(theme==='lake')layout.water.push(rect('lake',5,-3,25,21));
    if(theme==='shore')layout.water.push(rect('sea',12,0,34,40));
    if(theme==='sea')layout.water.push(rect('sea',0,0,56,40));
    if(['cave','mountain-cave','ice'].includes(theme)){
      for(const [x,z,w,d] of [[-20,-12,14,10],[17,-12,17,9],[-21,13,12,10],[20,13,14,10]]){
        if(onRoad(layout,x,z,-Math.max(w,d)*.55))continue;
        layout.solids.push(rect('rock-wall',x,z,w,d));
      }
      layout.water.push(rect(theme==='ice'?'frozen-pool':'cave-pool',18,0,10,7));
    }
    if(['cliff','mountain'].includes(theme)){
      for(const [x,z,w,d] of [[-20,-12,13,9],[18,-12,15,10],[-20,12,14,10],[20,13,12,10]]){
        if(!onRoad(layout,x,z,-Math.max(w,d)*.55))layout.solids.push(rect('cliff',x,z,w,d));
      }
    }
    const hiddenForest=['cave','mountain-cave','ice','sea'].includes(theme);
    if(!hiddenForest)for(let i=0;i<78;i++){
      const x=-26.5+(i*7.719)%53,z=-18.2+(i*4.987)%36.4;
      if(onRoad(layout,x,z,-2.0)||layout.water.some(w=>insideWater(w,x,z,2)))continue;
      if(exits.some(e=>Math.hypot(x-e.x,z-e.z)<4.5))continue;
      if(layout.solids.some(o=>!clearOf(o,x,z,1.8)))continue;
      const tree={x,z,scale:.78+(i%4)*.065,tint:i%4};layout.trees.push(tree);layout.solids.push({id:'tree',x,z,radius:.45*tree.scale});
    }
    if(theme==='ruins')for(const [x,z]of[[-18,-9],[-18,0],[-18,9],[16,-10],[16,10]])if(!onRoad(layout,x,z,-2.3))layout.solids.push(rect('ancient-pillar',x,z,1.8,1.8));
    for(const [x,z]of[[-10,-2],[9,10],[-15,11],[16,-11]])if(!layout.solids.some(o=>!clearOf(o,x,z,3))&&!layout.water.some(w=>insideWater(w,x,z,3)))layout.grass.push({x,z,halfWidth:3.4,halfDepth:3.1});
  }
  if(id==='route34'||id==='route39'){
    const prop={id:id==='route39'?'ranch-house':'day-care',x:-18,z:1,halfWidth:3.5,halfDepth:2.6};layout.solids.push(prop);layout.buildings.push({name:id==='route39'?'튼튼목장':'포켓몬 키우미집',kind:'house',x:prop.x,z:prop.z,width:7,depth:5.2});
  }
  const pool=id==='route29'?[161,161,179,179,165,163,194]:(WORLD_REGIONS[id]?.wildlife || config.species);
  const sites=id==='route29'?[[-13,-1.5],[-9.5,.1],[6,-4],[9,-2.5],[20,-6],[-18,-6.2],[13.6,11]]:[[-10,-2],[9,10],[-15,11],[16,-11],[-8,8],[8,-3],[0,5]];
  layout.wildlife=sites.map(([x,z],i)=>{
    const speciesId=pool[i%pool.length],aquatic=[170,171,211,222,223,224,226,230].includes(speciesId)&&layout.water.length>0;
    let spawn={x,z};
    if(aquatic){let best=Infinity;for(const water of layout.water){for(let nz=water.z-(water.halfDepth||water.rz)+.7;nz<=water.z+(water.halfDepth||water.rz)-.7;nz+=.65)for(let nx=water.x-(water.halfWidth||water.rx)+.7;nx<=water.x+(water.halfWidth||water.rx)-.7;nx+=.65){const d=(nx-x)**2+(nz-z)**2;if(d<best&&canSwimLayout(layout,nx,nz,.55)){spawn={x:nx,z:nz};best=d;}}}}
    else if(!isWalkableLayout(layout,x,z,.55))spawn=nearestSafe(layout,x,z,.55);
    const nocturnal=[163,164,167,168,198,200].includes(pool[i%pool.length]);
    return {key:`${id}-${i}`,speciesId,x:spawn.x,z:spawn.z,radius:2.5,period:nocturnal?'night':'any',medium:aquatic?'water':'ground',habitat:{x:spawn.x,z:spawn.z,halfWidth:2.6,halfDepth:2.3}};
  });
  return layout;
}

function clearOf(s,x,z,r) {
  if(s.radius!=null)return Math.hypot(x-s.x,z-s.z)>=s.radius+r;
  return Math.abs(x-s.x)>=s.halfWidth+r||Math.abs(z-s.z)>=s.halfDepth+r;
}
function insideWater(w,x,z,r=0) {
  return w.rx!=null ? ((x-w.x)/(w.rx+r))**2+((z-w.z)/(w.rz+r))**2<1 : Math.abs(x-w.x)<w.halfWidth+r&&Math.abs(z-w.z)<w.halfDepth+r;
}
function isWalkableLayout(layout,x,z,r=.47) {
  if(!Number.isFinite(x)||!Number.isFinite(z))return false;
  const b=layout.bounds;
  if(x<b.minX+r||x>b.maxX-r||z<b.minZ+r||z>b.maxZ-r)return false;
  if(layout.solids.some(s=>!clearOf(s,x,z,r)))return false;
  if(layout.water.some(w=>insideWater(w,x,z,r))){
    const deck=layout.walkways.some(w=>Math.abs(x-w.x)<=w.halfWidth-r&&Math.abs(z-w.z)<=w.halfDepth-r);
    if(!deck&&!(layout.theme&&onRoad(layout,x,z,r+.05)))return false;
  }
  return true;
}
function nearestSafe(layout,x,z,r=.47) {
  if(isWalkableLayout(layout,x,z,r))return {x,z};
  const b=layout.bounds;let best={x:0,z:0},distance=Infinity;
  for(let nz=b.minZ+r;nz<=b.maxZ-r;nz+=.5)for(let nx=b.minX+r;nx<=b.maxX-r;nx+=.5){const d=(nx-x)**2+(nz-z)**2;if(d<distance&&isWalkableLayout(layout,nx,nz,r)){best={x:nx,z:nz};distance=d;}}
  return best;
}
export function getJourneyLayout(id) {
  if(!isJourneyRegion(id))return null;
  if(!CACHE.has(id)){
    const data=TOWN_LAYOUTS[id];
    CACHE.set(id,data?{...data,exits:getJourneyExits(id)}:routeLayout(id));
  }
  return CACHE.get(id);
}
export function isJourneyWalkable(id,x,z,radius=.47) {const layout=getJourneyLayout(id);return !!layout&&isWalkableLayout(layout,x,z,radius);}
export function safeJourneyPosition(id,x=0,z=0) {
  const layout=getJourneyLayout(id);if(!layout)return {x,z};
  return nearestSafe(layout,Number.isFinite(x)?x:0,Number.isFinite(z)?z:0);
}
export function moveInJourney(id,from,to) {
  const layout=getJourneyLayout(id);if(!layout)return {...from};
  const dx=to.x-from.x,dz=to.z-from.z,steps=Math.max(1,Math.ceil(Math.hypot(dx,dz)/.15));let{x,z}=from;
  for(let i=0;i<steps;i++){
    if(isWalkableLayout(layout,x+dx/steps,z))x+=dx/steps;
    if(isWalkableLayout(layout,x,z+dz/steps))z+=dz/steps;
  }
  return {x,z};
}

// A swimmer must remain in actual water beside reachable ground. The same test
// governs authored spawns and every later roaming step, not just the first frame.
function waterApproachDistance(layout,x,z){
  let nearest=Infinity;
  const consider=(px,pz)=>{const d=Math.hypot(px-x,pz-z);if(d<nearest&&isWalkableLayout(layout,px,pz,.47))nearest=d;};
  for(const path of layout.paths||[])for(let i=1;i<path.points.length;i++){
    const a=path.points[i-1],b=path.points[i],dx=b[0]-a[0],dz=b[1]-a[1],den=dx*dx+dz*dz;
    const t=den?Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[1])*dz)/den)):0;
    const cx=a[0]+dx*t,cz=a[1]+dz*t,d=Math.hypot(x-cx,z-cz),toward=Math.min(d,path.width/2-.62);
    consider(cx+(d?(x-cx)/d*toward:0),cz+(d?(z-cz)/d*toward:0));
    consider(cx,cz);
  }
  for(const water of layout.water){
    if(water.rx!=null){
      const angle=Math.atan2((z-water.z)/water.rz,(x-water.x)/water.rx);
      for(const offset of[0,-.18,.18])consider(water.x+Math.cos(angle+offset)*(water.rx+.62),water.z+Math.sin(angle+offset)*(water.rz+.62));
    }else{
      const clamp=(n,lo,hi)=>Math.max(lo,Math.min(hi,n));
      consider(water.x-water.halfWidth-.62,clamp(z,water.z-water.halfDepth-.62,water.z+water.halfDepth+.62));
      consider(water.x+water.halfWidth+.62,clamp(z,water.z-water.halfDepth-.62,water.z+water.halfDepth+.62));
      consider(clamp(x,water.x-water.halfWidth-.62,water.x+water.halfWidth+.62),water.z-water.halfDepth-.62);
      consider(clamp(x,water.x-water.halfWidth-.62,water.x+water.halfWidth+.62),water.z+water.halfDepth+.62);
    }
  }
  for(const deck of layout.walkways){const clamp=(n,lo,hi)=>Math.max(lo,Math.min(hi,n));consider(clamp(x,deck.x-deck.halfWidth+.62,deck.x+deck.halfWidth-.62),clamp(z,deck.z-deck.halfDepth+.62,deck.z+deck.halfDepth-.62));}
  return nearest;
}
function canSwimLayout(layout,x,z,radius=.35){
  if(!Number.isFinite(x)||!Number.isFinite(z))return false;
  const b=layout.bounds;if(x<b.minX+radius||x>b.maxX-radius||z<b.minZ+radius||z>b.maxZ-radius)return false;
  if(!layout.water.some(w=>insideWater(w,x,z,-radius)))return false;
  if(layout.theme&&onRoad(layout,x,z,-radius))return false;
  return waterApproachDistance(layout,x,z)<=2.9;
}
export function isJourneyWater(id,x,z,radius=.35){const layout=getJourneyLayout(id);return !!layout&&canSwimLayout(layout,x,z,radius);}

