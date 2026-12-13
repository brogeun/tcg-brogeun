import * as THREE from '../vendor/three.module.js';
import {createDetailBatches} from './environment-detail.mjs';

// A dry-land warehouse and windbreak frame the existing local harbor. The ferry,
// ticket booth, promenade and departure gate remain owned by harbor-world.mjs.
const hash=n=>{const a=Math.sin(n*127.13+43.7)*43758.5453;return a-Math.floor(a);};
const inside=(x,z,p)=>{let yes=false;for(let i=0,j=p.length-1;i<p.length;j=i++){const a=p[i],b=p[j];if((a[1]>z)!==(b[1]>z)&&x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0])yes=!yes;}return yes;};
const wet=(c,x,z)=>c.waterBodies.some(b=>inside(x,z,b.polygon)&&!(b.holes||[]).some(h=>inside(x,z,h.polygon||h)));
const distance=(x,z,p)=>{let best=Infinity;for(let i=1;i<p.points.length;i++){const a=p.points[i-1],b=p.points[i],dx=b[0]-a[0],dz=b[1]-a[1],t=Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz)));best=Math.min(best,Math.hypot(x-a[0]-dx*t,z-a[1]-dz*t));}return best;};
export const HARBOR_WAREHOUSE=Object.freeze({x:-13.75,z:-14.25,width:10,depth:10.5,height:4.4,roofRise:1.7});
export const HARBOR_COAST_ROCKS=Object.freeze([[-28,-20,1.1,.9,1.7],[-27,1,1.15,1.4,1.5],[-14,-21.7,1.35,.7,1.6]]);
function reserved(x,z,pad=0){
 const w=HARBOR_WAREHOUSE;
 return Math.abs(x-w.x)<w.width/2+pad&&Math.abs(z-w.z)<w.depth/2+pad
  ||x>-16.7-pad&&x<-4.6+pad&&z>-7.8-pad&&z<1.8+pad
  ||x>.3-pad&&x<25+pad&&z>-12.6-pad&&z<1.6+pad
  ||HARBOR_COAST_ROCKS.some(([a,b,w,d])=>Math.abs(x-a)<w+pad&&Math.abs(z-b)<d+pad);
}
function clear(c,x,z,tree=false){
 const margin=tree?1.05:.25,b=c.playableBounds;
 if(x<b.min[0]+.7||x>b.max[0]-.7||z<b.min[1]+.7||z>b.max[1]-.7||wet(c,x,z)||reserved(x,z,tree ? .65 : .2))return false;
 if(c.paths.some(p=>distance(x,z,p)<p.width/2+margin))return false;
 if(tree&&c.ecologyPockets.some(p=>Math.hypot((x-p.center[0])/(p.radius[0]+1.05),(z-p.center[1])/(p.radius[1]+1.05))<1))return false;
 if(Math.hypot(x-c.safePoint.position.x,z-c.safePoint.position.z)<6.5+margin)return false;
 if(c.entrances.some(e=>Math.hypot(x-e.position.x,z-e.position.z)<3+margin))return false;
 if(tree&&c.props.some(p=>p.collision&&Math.hypot(x-p.x,z-p.z)<p.collision.radius+1.05))return false;
 return true;
}
export function harborExpeditionComposition(c){
 if(c?.id!=='harbor')return c;
 return {...c,palette:{...c.palette,ground:'#7b835c',path:'#b6a27a',canopy:'#6c8057',water:'#447e7a',sky:'#afc4c3',fog:'#b0bdae',accent:'#bccb9f'},
  props:c.props.map(p=>p.rendererKey==='quaternius/TwistedTree_3'&&p.x===-18&&p.z===-18?{...p,x:-26,z:-21}:p.rendererKey==='quaternius/TwistedTree_3'&&p.x===-11&&p.z===-16?{...p,x:-5,z:-18}:p),
  materialOverrides:{...(c.materialOverrides||{}),'harbor-windbreak':{canopy:'#758153',bark:'#665a45',roughness:1},'harbor-understory':{color:'#aab181',canopy:'#7b8c59',roughness:1}},
  groundPatches:[...(c.groundPatches||[]),{center:[-13.5,-12.5],radius:[9,9],color:'#8e7d5b',strength:.7},{center:[-25,-10],radius:[5.5,12],color:'#5a6748',strength:.55},{center:[-1,11],radius:[5,12],color:'#a8a17b',strength:.38}]
 };
}
export function harborExpeditionPlan(c){
 if(c?.id!=='harbor')return [];
 const plan=[],trees=[[-27.7,-15.5,7.7],[-27.5,-10.5,8],[-27.6,-4,7.8],[-25.3,-22,7.5],[-21.8,-21.7,8.2],[-18.1,-22,7.6],[-9,-21.8,7.2],[-3.5,-17.7,6.6],[-27.5,1.8,7.8]];
 for(const [i,[x,z,height]]of trees.entries())if(clear(c,x,z,true))plan.push({path:`quaternius/Pine_${i%3===0?1:2}`,x,z,height,rotation:hash(i+31)*6.28,collision:{radius:.34},materialVariant:'harbor-windbreak'});
 let seed=0;
 for(const [cx,cz,rx,rz,n]of [[-26.5,-10,2,11,145],[-21.8,-21.6,7,1.2,90],[-27,4,1.5,4,75],[-6.5,19.9,4,1.4,85]])for(let i=0;i<n;i++){
  const a=i*2.3999632297,r=Math.sqrt((i+.5)/n),x=cx+Math.cos(a)*r*rx,z=cz+Math.sin(a)*r*rz;
  if(!clear(c,x,z))continue;
  const pocket=c.ecologyPockets.find(p=>Math.hypot((x-p.center[0])/p.radius[0],(z-p.center[1])/p.radius[1])<1.1),s=++seed;
  if(i%29===0&&!pocket)plan.push({path:'nature/plant_bushDetailed',x,z,height:.6+hash(s)*.2,rotation:a,materialVariant:'harbor-understory'});
  else plan.push({kind:'grass',x,z,height:pocket ? .28+hash(s)*.15 : .45+hash(s)*.42,seed:s});
 }
 return plan;
}
export function harborExpeditionObstacles(c){
 if(c?.id!=='harbor')return [];
 const obb=(id,x,z,w,d,h)=>({type:'obb',structureId:'harbor-expedition-'+id,x,z,halfWidth:w/2,halfDepth:d/2,rotation:0,h,bottomY:.36,topY:.36+h,r:Math.min(w,d)/2,cameraRadius:Math.min(w,d)/2});
 return [obb('warehouse-west',-18.75,-14.25,.28,10.5,4.4),obb('warehouse-east',-8.75,-14.25,.28,10.5,4.4),obb('warehouse-north',-13.75,-19.5,10,.28,4.4),obb('warehouse-front-left',-17,-9,3.5,.28,4.4),obb('warehouse-front-right',-10.25,-9,3,.28,4.4),obb('warehouse-cargo',-17.3,-17.9,1.65,1.6,1.55),...HARBOR_COAST_ROCKS.map(([x,z,w,d,h],i)=>obb('shore-rock-'+i,x,z,w*1.6,d*1.6,h))];
}
export function buildHarborExpedition(world,c){
 if(c?.id!=='harbor')return [];
 const body=createDetailBatches(world,{prefix:'harbor-expedition'}),roof=createDetailBatches(world,{prefix:'harbor-expedition-roof'}),wood={surface:'wood',roughness:1},metal={surface:'metal',roughness:.9,metalness:.12},stone={surface:'rock',roughness:1};
 const box=(x,y,z,w,h,d,color='#827254',material=wood,target=body,yaw=0)=>target.add(new THREE.BoxGeometry(w,h,d),color,[x,y,z],[0,yaw,0],[1,1,1],material);
 const beam=(a,b,width=.13,color='#584d3b',target=body)=>{const from=new THREE.Vector3(...a),to=new THREE.Vector3(...b),q=new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),to.clone().sub(from).normalize()),e=new THREE.Euler().setFromQuaternion(q);target.add(new THREE.BoxGeometry(width,from.distanceTo(to),width),color,from.add(to).multiplyScalar(.5).toArray(),e.toArray().slice(0,3),[1,1,1],wood);};
 const g=world.height(-13.75,-14.25),floor=g+.10,eave=g+4.4,peak=eave+1.7;
 for(let i=0;i<29;i++)box(-18.7+(i+.5)*9.9/29,floor-.045,-14.25,9.9/29-.016,.09,10.35,i%4?'#8e7d5c':'#796c4f');
 const siding=(cx,cz,length,axis,door=false)=>{
  const n=Math.ceil(length/.39);
  for(let i=0;i<n;i++){
   const u=-length/2+(i+.5)*length/n,x=cx+(axis==='x'?u:0),z=cz+(axis==='z'?u:0);
   if(door&&x>-15.2&&x<-11.8)continue;
   const h=4.35+(hash(i+cx*3+cz*5)-.5)*.1,tone=new THREE.Color('#99815b').lerp(new THREE.Color('#6f684c'),hash(i*11+cx+cz));
   box(x,g+h/2,z,axis==='x'?length/n-.025:.21,h,axis==='z'?length/n-.025:.21,tone);
  }
 };
 siding(-18.75,-14.25,10.5,'z');siding(-8.75,-14.25,10.5,'z');siding(-13.75,-19.5,10,'x');siding(-13.75,-9,10,'x',true);
 for(const x of[-18.75,-8.75])for(const z of[-19.5,-9])box(x,g+2.2,z,.25,4.5,.25,'#5d543e');
 for(const z of[-19.5,-9])for(const y of[.4,4.15])box(-13.75,g+y,z,10.3,.15,.28,'#5e543d');
 for(const x of[-18.75,-8.75])for(const y of[.4,4.15])box(x,g+y,-14.25,.28,.15,10.5,'#5e543d');
 for(const [x,yaw]of[[-15.6,-.6],[-11.3,.65]])box(x,g+1.72,-8.7,1.4,3.4,.14,'#857452',wood,body,yaw);
 box(-13.5,g+3.7,-8.83,4.1,.24,.3,'#514a39');
 // South-facing high windows give the large wall a readable scale.
 for(const x of[-17.1,-10]){
  box(x,g+2.6,-8.83,1.5,1.25,.065,'#2e423b',metal);
  for(const dx of[-.8,0,.8])box(x+dx,g+2.6,-8.76,.08,1.4,.14,'#645c43');
  for(const dy of[-.68,.68])box(x,g+2.6+dy,-8.76,1.75,.08,.15,'#645c43');
 }
 const face=(vertices,color,target=roof,material=metal)=>{const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));geo.computeVertexNormals();target.add(geo,color,[0,0,0],[0,0,0],[1,1,1],material);};
 for(const side of[-1,1]){
  const a=[-13.75,peak,-20.1],b=[-13.75+side*5.6,eave,-20.1],d=[-13.75,peak,-8.4],e=[-13.75+side*5.6,eave,-8.4];
  face(side<0?[...a,...b,...e,...a,...e,...d]:[...a,...e,...b,...a,...d,...e],side<0?'#53634f':'#63735a');
  for(let z=-19.9;z<-8.3;z+=1.25)beam([-13.75,peak+.035,z],[-13.75+side*5.6,eave+.035,z],.045,'#4e5845',roof);
 }
 for(const z of[-19.5,-9]){
  face([-18.75,eave,z,-8.75,eave,z,-13.75,peak-.06,z,-18.75,eave,z,-13.75,peak-.06,z,-8.75,eave,z],'#716b4d',body,wood);
  beam([-18.75,eave,z],[-13.75,peak-.08,z],.18);beam([-13.75,peak-.08,z],[-8.75,eave,z],.18);
 }
 for(const z of[-18.9,-14.2,-9.7])beam([-18.65,eave-.06,z],[-8.85,eave-.06,z],.13,'#574d38',roof);
 // Consolidated cargo stays under the rear eaves, leaving a clear doorway.
 for(const [x,z,w,d,h]of[[-17.3,-17.9,1.65,1.6,1],[-17.3,-17.9,1.45,1.4,.55]]){
  const y=x===-17.3&&h<1?g+1.275:g+.5;box(x,y,z,w,h,d,'#97815b');
  for(const dy of[-h*.35,h*.35])box(x,y+dy,z,w+.04,.06,d+.04,'#665b42');
 }
 for(let i=0;i<4;i++)box(-9.7,g+.12+i*.12,-17.9,1.4,.15,.22,'#8a7a57',wood,body,.12+i*.05);
 for(const [i,[x,z,w,d,h]]of HARBOR_COAST_ROCKS.entries())body.add(new THREE.DodecahedronGeometry(1,0),'#77796a',[x,world.height(x,z)+h*.36,z],[hash(i)*.12,hash(i+9)*6.28,hash(i+4)*.1],[w,h*.7,d],stone);
 const meshes=body.flush(),roofs=roof.flush(),obstacles=harborExpeditionObstacles(c);
 world.walkSurfaces??=[];world.walkSurfaces.push({kind:'harbor-warehouse-floor',x:-13.75,z:-14.25,rotation:0,width:9.8,length:10.25,y:floor,blend:.5});
 world.colliders.push(...obstacles);world.cutawayMeshes??=[];
 for(const mesh of roofs)world.cutawayMeshes.push({mesh,zone:[-18.75,-19.5,-8.75,-9]});
 world.harborExpedition={meshes:[...meshes,...roofs],colliders:obstacles.length,warehouse:HARBOR_WAREHOUSE,drawCalls:meshes.length+roofs.length,triangles:[...meshes,...roofs].reduce((sum,m)=>sum+m.geometry.attributes.position.count/3,0)};
 return world.harborExpedition.meshes;
}
