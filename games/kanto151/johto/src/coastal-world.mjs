import {buildingPalette} from './building-palettes.mjs';
import {createFacilityMarkers,buildingVisualSeed} from './facility-markers.mjs';
import {createUnderstory} from './understory.mjs';
import {createScenicKit} from './scenic-kit.mjs';
import {createJohtoMaterial} from './surface-materials.mjs';
import {COASTAL_LAYOUT as layout,buildings,trees,rocks,paths,landmarks,shoreLinks,coastAt,heightAt,pathDistance,waterAt,onPier,isCoastalWalkable as isAreaWalkable} from './coastal-layout.mjs';

// Native, disposable Three.js scenery. This preview has no dependency on game state.
export function createCoastalWorld(THREE,{reducedMotion:initialReducedMotion=false}={}){
 const root=new THREE.Group();root.name='johto-area01-coast-meadow';
 const scenicKit=createScenicKit(THREE);let scenicContext=null;
 const facilityMarkers=createFacilityMarkers(THREE,{region:'wakaba'});
 const buildingGlassColors=new Set(buildings.map(b=>buildingPalette(b.kind,'wakaba',buildingVisualSeed(b.id)).glass));
 const waterMaterials=[],resources=new Set(),materials=new Map(),batches=new Map(),animated=[],roofOccluders=[];
 let reducedMotion=Boolean(initialReducedMotion);
 const C={grass:0x747e53,dark:0x465d40,wood:0x9b7652,woodLight:0xc0a072,cream:0xf5e9c8,trim:0xd9cba5,path:0xc5b18b,sand:0xc2b389,rock:0x9aab9c,water:0x3f7a76};
 const mat=(color,extra={})=>{const role=extra.role||'plain',key=color+'-'+role+JSON.stringify(extra);if(!materials.has(key)){const m=createJohtoMaterial(THREE,{color,region:'wakaba',role,roughness:.86,...extra});materials.set(key,m);if(role==='water')waterMaterials.push(m);}return materials.get(key);};
 const cloneSurface=m=>{const clone=m.clone();clone.onBeforeCompile=m.onBeforeCompile;clone.customProgramCacheKey=m.customProgramCacheKey;if(m.userData.johtoTime)clone.userData.johtoTime=m.userData.johtoTime;return clone;};
 const geo=g=>{resources.add(g);return g;};
 const cube=geo(new THREE.BoxGeometry(1,1,1)),ball=geo(new THREE.IcosahedronGeometry(1,1)),round=geo(new THREE.SphereGeometry(1,12,8)),cylinder=geo(new THREE.CylinderGeometry(1,1,1,10)),cone=geo(new THREE.ConeGeometry(1,1,8));
 const dummy=new THREE.Object3D();
 function batch(g,color,x,y,z,sx=1,sy=1,sz=1,rx=0,ry=0,rz=0,role='plain'){
  role=role==='plain'&&g.userData.scenicType==='cover'?'foliage':role;const key=g.uuid+'-'+(scenicContext?.kind==='building'?scenicContext.id:'')+'-'+role+'-'+color;let b=batches.get(key);if(!b){b={g,color,role,items:[]};batches.set(key,b);}b.items.push({x,y,z,sx,sy,sz,rx,ry,rz,scenic:scenicContext||(g.userData.scenicType==='cover'?{kind:'cover',id:'cover',x,y,z,scale:sy,rotation:ry,collisionRadius:0,slot:'cover',layer:'body'}:null)});
 }
 function mesh(g,color,x,y,z,sx=1,sy=1,sz=1,parent=root,extra={}){const m=new THREE.Mesh(g,mat(color,extra));m.position.set(x,y,z);m.scale.set(sx,sy,sz);m.castShadow=true;m.receiveShadow=extra.role!=='water';parent.add(m);return m;}
 const box=(x,y,z,w,h,d,color,ry=0,role='plain')=>batch(cube,color,x,y,z,w,h,d,0,ry,0,role);
 const sph=(x,y,z,r,color,sx=1,sy=1,sz=1,role='plain')=>batch(ball,color,x,y,z,r*sx,r*sy,r*sz,0,0,0,role);
 const cyl=(x,y,z,r,h,color,role='plain')=>batch(cylinder,color,x,y,z,r,h,r,0,0,0,role);
 function surface(points,color,y=.03,extra={}){const s=new THREE.Shape();points.forEach(([x,z],i)=>i?s.lineTo(x,-z):s.moveTo(x,-z));s.closePath();const g=geo(new THREE.ShapeGeometry(s));const p=g.attributes.position;for(let i=0;i<p.count;i++){const x=p.getX(i),z=-p.getY(i);p.setXYZ(i,x,heightAt(x,z)+y,z);}g.computeVertexNormals();const m=mesh(g,color,0,0,0,1,1,1,root,{role:'ground',side:THREE.DoubleSide,...extra});m.castShadow=false;return m;}
 function emitScenic(template,{kind,id,x,y,z,scale=1,rotation=0,palette={},collisionRadius=0}){
  const previous=scenicContext,colors={...{bark:0x71634b,wood:0x907650,leaf:0x5e7b45,stone:0x8c9380,moss:0x637342,wall:0xd6cfb0,trim:0xb5a17d,glass:0x7eaaa6,roof:0x68847b,dark:0x484f3c,metal:0x6a7569},...palette};
  for(const part of template.parts){
   scenicContext={kind,id,x,y,z,scale,rotation,collisionRadius:collisionRadius*scale,templateBounds:template.bounds,spec:template.spec,slot:part.slot,layer:part.layer};
   const color=new THREE.Color(colors[part.slot]??colors[part.role]??0xabb18f).multiplyScalar(part.tone??1).getHex();
    batch(part.geometry,color,x,y,z,scale,scale,scale,0,rotation,0,part.role); 
  }
  scenicContext=previous;
 }

 const scenicActor={value:new THREE.Vector3()};
 function updateScenicSight(player,camera){if(disposed||!player||!camera)return;scenicActor.value.set(player.x,player.y+1,player.z);}
 function scenicLeafSight(material){
  if(material.userData.scenicSight)return;material.userData.scenicSight=true;
  const original=material.onBeforeCompile,key=material.customProgramCacheKey();
  material.onBeforeCompile=shader=>{original.call(material,shader);shader.uniforms.scenicActor=scenicActor;shader.fragmentShader='uniform vec3 scenicActor;\n'+shader.fragmentShader;shader.fragmentShader=shader.fragmentShader.replace('#include <dithering_fragment>',`#include <dithering_fragment>
   vec3 scenicRay=cameraPosition-scenicActor;
   float scenicT=dot(johtoWorld-scenicActor,scenicRay)/max(dot(scenicRay,scenicRay),.001);
   float scenicDistance=length(johtoWorld-(scenicActor+scenicRay*clamp(scenicT,0.0,1.0)));
   float scenicFront=step(.005,scenicT)*(1.0-step(.97,scenicT));
   gl_FragColor.a*=mix(1.0,smoothstep(1.0,1.8,scenicDistance),scenicFront);
  `);};material.customProgramCacheKey=()=>key+'-scenic-actor-sight';material.transparent=true;material.depthWrite=false;material.needsUpdate=true;
 }
 function scenicMetadata(instance,batch){if(!batch.items[0]?.scenic)return;if(batch.g.userData.scenicSlot==='leaf')scenicLeafSight(instance.material);if(batch.items[0].scenic.kind==='building'&&batch.items[0].scenic.layer==='roof'){instance.material=cloneSurface(instance.material);resources.add(instance.material);}instance.name='scenic-'+batch.items[0].scenic.kind+'-'+batch.g.userData.scenicSlot;instance.userData.scenicInstances=batch.items.map(item=>item.scenic);}

 function ribbon(points,width,color,offset=.03,skipPier=false,role='path'){
  const c=new THREE.CatmullRomCurve3(points.map(([x,z])=>new THREE.Vector3(x,0,z)),false,'catmullrom',.32),steps=Math.max(32,Math.ceil(c.getLength()/1.1)),pos=[],idx=[],uv=[];
  for(let i=0;i<=steps;i++){const t=i/steps,p=c.getPoint(t),d=c.getTangent(t),l=Math.hypot(d.x,d.z)||1;for(const side of[-1,1]){const x=p.x-side*d.z/l*width/2,z=p.z+side*d.x/l*width/2;pos.push(x,heightAt(x,z)+offset,z);uv.push((side+1)/2,t*c.getLength());}if(i<steps){const q=c.getPoint((i+.5)/steps);if(!(skipPier&&onPier(q.x,q.z,-.05))){const j=i*2;idx.push(j,j+1,j+2,j+1,j+3,j+2);}}}
  const g=geo(new THREE.BufferGeometry());g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();const m=mesh(g,color,0,0,0,1,1,1,root,{side:THREE.DoubleSide,role});m.castShadow=false;return m;
 }
 // A continuous, curved coast: terrain vertices follow the shoreline instead of ending on a square slab.
 const landPos=[],landColors=[],landIdx=[],nx=136,nz=92;
 for(let ix=0;ix<=nx;ix++){const x=-78+ix*156/nx;for(let iz=0;iz<=nz;iz++){
  const z=-60+iz/nz*(coastAt(x)+60),h=heightAt(x,z),variation=Math.sin(x*.53+Math.sin(z*.23))*Math.cos(z*.39)*.025;
  const shore=coastAt(x)-z,shade=Math.max(0,Math.min(1,(-z-31)/25));
  const color=new THREE.Color(C.grass).lerp(new THREE.Color(0x536a49),shade*.26).lerp(new THREE.Color(C.sand),Math.max(0,1-shore/3.1));color.offsetHSL(variation*.3,0,variation);
  landPos.push(x,h,z);landColors.push(color.r,color.g,color.b);
  if(ix<nx&&iz<nz){const a=ix*(nz+1)+iz,b=a+nz+1;landIdx.push(a,a+1,b,b,a+1,b+1);}
 }}
 const landG=geo(new THREE.BufferGeometry());landG.setAttribute('position',new THREE.Float32BufferAttribute(landPos,3));landG.setAttribute('color',new THREE.Float32BufferAttribute(landColors,3));landG.setIndex(landIdx);landG.computeVertexNormals();
 const terrain=mesh(landG,0xffffff,0,0,0,1,1,1,root,{vertexColors:true,role:'ground'});terrain.castShadow=false;
 // The sea extends beyond the view; no exposed rectangular map base.
 const seaG=geo(new THREE.PlaneGeometry(600,420,1,1));seaG.rotateX(-Math.PI/2);
 const sea=mesh(seaG,C.water,0,-.48,90,1,1,1,root,{role:'water',roughness:.33,metalness:.10});sea.castShadow=false;sea.receiveShadow=false;
 const deep=mesh(geo(new THREE.PlaneGeometry(600,300)),0x205d6e,0,-.5,185,1,1,1,root,{role:'water'});deep.rotation.x=-Math.PI/2;deep.castShadow=false;
 // Shallow turquoise strip, cream sand and two broken foam lines follow the same coastline.
 const shorePoints=[];for(let x=-79;x<=79;x+=1.7)shorePoints.push([x,coastAt(x)-1.8]);
 ribbon(shorePoints,4.0,0xded3a6,.012,false,'ground');
 const foamLines=[];
 for(const delta of[1.0,3.3]){
  const v=[];for(let x=-82;x<82;x+=.7){const z=coastAt(x)+delta;v.push(x,-.40,z);}
  const g=geo(new THREE.BufferGeometry());g.setAttribute('position',new THREE.Float32BufferAttribute(v,3));const m=new THREE.Line(g,new THREE.LineBasicMaterial({color:delta<2?0xb2d7c8:0x66b7ad,transparent:true,opacity:delta<2?.68:.36}));resources.add(m.material);root.add(m);foamLines.push(m);m.visible=false;
 }
 const wavePositions=[];
 for(let i=0;i<150;i++){const x=-104+(i*23.747)%208,z=coastAt(x)+6+(i*9.223)%49,length=.65+(i%5)*.5;wavePositions.push(x,-.405,z,x+length,-.405,z+.05);}
 const waveG=geo(new THREE.BufferGeometry());waveG.setAttribute('position',new THREE.Float32BufferAttribute(wavePositions,3));const waveMat=new THREE.LineBasicMaterial({color:0x90c7bb,transparent:true,opacity:.32});resources.add(waveMat);const waves=new THREE.LineSegments(waveG,waveMat);root.add(waves);waves.visible=false;
 // Pond surface and its irregular banks are nested into the ground, with reeds and pale stones.
 const pondShape=new THREE.Shape();for(let i=0;i<=64;i++){const a=i/64*Math.PI*2,rad=1+.035*Math.sin(a*5);const x=18+Math.cos(a)*8.4*rad,z=14+Math.sin(a)*6.3*rad;i?pondShape.lineTo(x,-z):pondShape.moveTo(x,-z);}pondShape.closePath();
 const pondG=geo(new THREE.ShapeGeometry(pondShape));pondG.rotateX(-Math.PI/2);const pond=mesh(pondG,0x3f7a76,0,-.13,0,1,1,1,root,{role:'water',roughness:.34,metalness:.08,side:THREE.DoubleSide});pond.castShadow=false;
 const rand=(()=>{let n=1876501;return()=>{n=(n*1664525+1013904223)>>>0;return n/4294967296;};})();
 for(let i=0;i<42;i++){const a=i/42*Math.PI*2,x=18+Math.cos(a)*9.1,z=14+Math.sin(a)*6.9;if(pathDistance(x,z)<1.2)continue;sph(x,heightAt(x,z)+.18,z,.24+rand()*.22,i%3?0xc4c9a4:0xe1d8af,1,.55,1);}
 for(let i=0;i<80;i++){const a=rand()*6.28,x=18+Math.cos(a)*8.9,z=14+Math.sin(a)*6.9;if(pathDistance(x,z)<.8)continue;const y=heightAt(x,z),h=.42+rand()*.43;cyl(x,y+h/2,z,.035,h,0x5c925f);if(i%3===0)cyl(x,y+h+.08,z,.07,.28,0x8c7750);}
 // All roads are soft ribbons with a darker packed edge, not raised rectangular tiles.
 for(const p of paths){ribbon(p.points,p.width+.7,0x8f9f6b,.026,p.id==='west-pier','verge');ribbon(p.points,p.width,C.path,.042,p.id==='west-pier');}
 // Settlements occupy small clearings, leaving most of the island for habitat and exploration.
 surface([[34,2],[43,-3],[57,-4],[68,0],[69,12],[63,18],[44,19],[35,13]],0xa9a181,.025,{role:'courtyard'});
 surface([[-63,1],[-53,-2],[-44,3],[-42,14],[-48,20],[-59,19],[-65,10]],0xaaa282,.025,{role:'courtyard'});
 for(const p of paths.filter(p=>['village','route29','lab','shore','violet','west-pier','arrival'].includes(p.id))){ribbon(p.points,p.width,C.path,.064,p.id==='west-pier');}
 // Scattered short grass and light-catching meadow flecks use shared instance geometry.
 const bladeG=scenicKit.cover({kind:'grass',seed:0,width:0.24,height:0.62,depth:0.22,centered:false}).parts[0].geometry;
 for(let i=0;i<3700;i++){
  const x=-72+rand()*144,z=-54+rand()*83;if(waterAt(x,z,1)||pathDistance(x,z)<.9||!isAreaWalkable(x,z,.2)||buildings.some(b=>Math.abs(x-b.x)<b.w/2+2&&Math.abs(z-b.z)<b.d/2+2))continue;
  const y=heightAt(x,z),s=.52+rand()*.62,color=[0x627b3e,0x758c4a,0x3f603b,0x8d9c59][i%4];batch(bladeG,color,x,y+.025,z,s,s,s,0,rand()*6.28);
 }
 // Dense, irregular forest edges and small interior groves. Crowns have overlapping soft lobes.
 const leafColors=[0x395f3e,0x426b40,0x517b43,0x31573d,0x67894b];
 for(const [index,t] of trees.entries()){const y=heightAt(t.x,t.z),kind=t.kind==='fir'?'fir':t.kind==='old'?'old':'broadleaf';const fir=kind==='fir',treeHeight=fir?6.7:6,treeWidth=fir?4.2:4.7,treeDepth=fir?4.2:4.3;const model=scenicKit.tree({kind,seed:index%4,height:treeHeight,width:treeWidth,depth:treeDepth,trunkRadius:0.43,lowWoodHeight:2.7});emitScenic(model,{kind:'tree',id:'tree-'+index,x:t.x,y,z:t.z,scale:t.scale,rotation:t.angle,palette:{bark:0x6a5741,leaf:leafColors[t.tint%leafColors.length]},collisionRadius:0.43});}
 // Woodland undergrowth avoids the paths, creature clearings, doors and dock approaches.
 for(let i=0;i<570;i++){
  const x=-73+rand()*146,z=-54+rand()*82;if(waterAt(x,z,2)||pathDistance(x,z)<2.5||!isAreaWalkable(x,z,.7)||landmarks.some(l=>Math.hypot(x-l.x,z-l.z)<4.2))continue;
  if(z>-18&&Math.abs(x)<35&&rand()>.22)continue;
  const y=heightAt(x,z),s=.45+rand()*.50;sph(x,y+s*.36,z,s,i%3?0x66945a:0x82a561,1.3,.74,1);sph(x+.4,y+s*.3,z-.2,s*.67,0x769b5d,1,.85,1);
 }
 // A broad flower hill, a few coastal flowers and small maintained gardens near the two hubs.
 for(let i=0;i<540;i++){
  const a=rand()*6.28,r=Math.sqrt(rand()),x=-31+Math.cos(a)*r*12,z=-16+Math.sin(a)*r*9;
  if(pathDistance(x,z)<.65||!isAreaWalkable(x,z,.15))continue;
  const h=.25+rand()*.22,y=heightAt(x,z),col=[0xf6dfa1,0xf4ba9f,0xe6e2b1,0xe6b0b0,0xd2c1de][i%5];
  cyl(x,y+h/2,z,.026,h,0x698f54);sph(x,y+h,z,.105,col,1,.55,1);sph(x+.08,y+h+.025,z+.025,.083,col,1,.55,1);
 }
 for(const [index,r] of rocks.entries()){const model=scenicKit.rock({seed:index%4,radius:0.62,width:1.24,depth:1.24,height:0.899,groundDepth:.2});emitScenic(model,{kind:'rock',id:'rock-'+index,x:r.x,y:r.z>coastAt(r.x)?-.28:heightAt(r.x,r.z),z:r.z,scale:r.scale,rotation:r.angle,palette:{stone:0x8e9888,moss:0x647b48},collisionRadius:0.62});}
 // Low stepped rock ledges give the northern horizon depth without walling off the two paths.
 for(let i=0;i<42;i++){const x=-75+i*3.65,z=-57+Math.sin(i*.9)*.8;if(Math.abs(x+55)<5.8||Math.abs(x-56)<5.8)continue;const y=heightAt(x,z);sph(x,y+.6,z,2.35,i%3?0x849d83:0x9bac90,1.3,.58,1.1,'stone');sph(x+.3,y+1.7,z-1.0,1.85,0x96aa8c,1.13,.6,1.05,'stone');}
 function roof(x,z,w,d,h,color,base){
  const half=w/2+.5,depth=d+1.0,rise=1.9,s=new THREE.Shape();s.moveTo(-half,0);s.lineTo(0,rise);s.lineTo(half,0);s.closePath();const g=geo(new THREE.ExtrudeGeometry(s,{depth,bevelEnabled:false}));g.translate(0,0,-depth/2);mesh(g,color,x,base+h,z,1,1,1,root,{role:'roof'});
  box(x,base+h-.03,z,w+1,.18,d+1.0,new THREE.Color(color).multiplyScalar(.75).getHex(),0,'roof');
  const angle=Math.atan2(rise,half),slope=Math.hypot(half,rise),seam=new THREE.Color(color).lerp(new THREE.Color(0xe4efd1),.25).getHex();
  roofOccluders.push({x,z,w,d,top:base+h+rise,colors:[color,new THREE.Color(color).multiplyScalar(.75).getHex(),seam],opacity:1});
  for(const side of[-1,1])for(let zz=-depth/2+.28;zz<depth/2;zz+=.64)batch(cube,seam,x+side*half/2,base+h+rise/2+.035,z+zz,slope,.035,.05,0,0,-side*angle,'roof');
  box(x,base+h+rise+.06,z,.18,.15,depth+.22,seam,0,'roof');
 }
 function window(x,y,z,w=.95,h=1.07){box(x,y,z,w+.19,h+.17,.13,0xddcfaa);box(x,y,z+.09,w,h,.07,0x639c9b);box(x,y,z+.14,.065,h,.035,0xece5c5);box(x,y,z+.14,w,.06,.035,0xece5c5);box(x,y-h/2-.13,z+.06,w+.25,.12,.28,0xb9bb8b);}
 function garden(x,z,w=4){
  box(x,heightAt(x,z)+.06,z,w,.09,1.05,0x668c58);
  for(let i=0;i<Math.floor(w/.43);i++){const xx=x-w/2+.22+i*.43,y=heightAt(xx,z);cyl(xx,y+.21,z,.025,.35,0x609253);sph(xx,y+.41,z,.13,i%2?0xf3dba5:0xe8b9a1,1,.6,1);}
 }
 for(const b of buildings){const y=heightAt(b.x,b.z),front=1;roofOccluders.push({id:b.id,x:b.x,z:b.z,w:b.w,d:b.d,top:y+b.h+2.5,opacity:1,materials:[]});const model=scenicKit.building({kind:b.kind,region:'wakaba',seed:buildingVisualSeed(b.id),width:b.w,depth:b.d,wallHeight:b.h+.36,roofHeight:1.9,roofStyle:'gable',wallStyle:'plaster',eave:.6,front,porchDepth:0,footDepth:.2});emitScenic(model,{kind:'building',id:b.id,x:b.x,y,z:b.z,rotation:0,palette:buildingPalette(b.kind,'wakaba',buildingVisualSeed(b.id)),collisionRadius:0});for(let k=0;k<3;k++)box(b.x,y+.06,b.z+b.d/2+.75+k*.48,1.7,.11,.44,0xd9d1ad);if(b.kind==='center'){const g=geo(new THREE.RingGeometry(.52,.68,32));g.rotateX(-Math.PI/2);const ring=mesh(g,0x9bc998,b.x,heightAt(b.x,b.z+b.d/2+2.5)+.075,b.z+b.d/2+2.5);ring.castShadow=false;}if(b.kind==='lab'){const vane=new THREE.Group();vane.position.set(b.x+2.8,y+b.h+3,b.z-.8);root.add(vane);mesh(cylinder,0xc6cfb8,0,0,0,.065,3.2,.065,vane);const arm=mesh(cube,0xd8dfca,0,1.15,0,1.8,.06,.07,vane);animated.push({type:'vane',mesh:arm});garden(b.x-b.w/2-1.5,b.z+1.3,1.1);}if(b.kind==='house'){cyl(b.x-b.w/2-.7,y+.64,b.z+b.d/2,.07,1.2,0x8c7753);box(b.x-b.w/2-.7,y+1.2,b.z+b.d/2,.48,.38,.38,0xbc6755);garden(b.x+1.2,b.z-b.d/2-1,3.3);}const emblemFace=b.z+front*(b.d/2+.05);if(b.kind==='lab')facilityMarkers.add({id:b.id,kind:b.kind,x:b.x,y:y+b.h-.15,z:emblemFace+.22,front,width:2.2,height:.52,plate:true});}
 // Timber fences are short garden details; openings remain wide and visually obvious.
 function fence(x,z,len,axis='x'){
  for(let k=0;k<=len;k+=1.12){const xx=x+(axis==='x'?k:0),zz=z+(axis==='z'?k:0),y=heightAt(xx,zz);box(xx,y+.53,zz,.12,1.02,.14,0xdecba6,0,'wood');}
  for(const yy of[.38,.78]){if(axis==='x')box(x+len/2,heightAt(x+len/2,z)+yy,z,len,.105,.10,0xd4bd95,0,'wood');else box(x,heightAt(x,z+len/2)+yy,z+len/2,.10,.105,len,0xd4bd95,0,'wood');}
 }
 fence(36,14,7);fence(59,-15,7);fence(-61,-1,6);fence(-44,16,3,'z');
 // Two small piers: the original dawn landing silhouette survives in the southeast.
 function dock(x,start,end,width){
  const count=Math.ceil((end-start)/.48);for(let i=0;i<count;i++){const z=start+i*.48;box(x,.08,z,width,.22,.445,i%4?0xb99467:0xc5a276,0,'wood');}
  for(let z=start+1;z<end;z+=3.2)for(const side of[-1,1]){cyl(x+side*(width/2-.2),-.33,z,.16,2.0,0x795d43,'wood');cyl(x+side*(width/2-.2),.72,z,.13,.65,0xc1a176,'wood');}
  // Occasional low rails leave an open section for the imaginary gangway.
  for(const side of[-1,1]){const approach=x===-65&&side===1;box(x+side*(width/2-.2),.78,start+(approach?3.6:2.8),.09,.09,approach?3.2:4.8,0xbaa079,0,'wood');}
 }
 dock(53,30,48,4.0);dock(-65,23,34,3.4);
 // This short angled approach has the exact rectangular footprint used by
 // onShoreLink. It connects the landward path to the small western pier.
 for(const link of shoreLinks){const[a,b]=link.points,dx=b[0]-a[0],dz=b[1]-a[1],length=Math.hypot(dx,dz),angle=-Math.atan2(dz,dx),count=Math.ceil(length/.48);for(let i=0;i<count;i++){const t=(i+.5)/count,x=a[0]+dx*t,z=a[1]+dz*t;box(x,.09,z,length/count*.94,.22,link.width,i%4?0xb99467:0xc5a276,angle,'wood');if(i%5===0)for(const side of[-1,1])cyl(x-dz/length*(link.width/2-.18)*side,-.28,z+dx/length*(link.width/2-.18)*side,.13,1.5,0x795d43,'wood');}for(const side of[-1,1])box((a[0]+b[0])/2-dz/length*(link.width/2-.18)*side,.78,(a[1]+b[1])/2+dx/length*(link.width/2-.18)*side,length*.72,.08,.08,0xbaa079,angle,'wood');}
 const harborY=heightAt(55,28);
 box(55,harborY+.11,28,9,.20,6,0xb8b99c);
 for(let i=0;i<5;i++)box(51.8+i*1.25,harborY+.24,25.3,1.0,.09,.65,0xd8d4af);
 function lamp(x,z){const y=heightAt(x,z);cyl(x,y+1.7,z,.08,3.4,0x57746d);box(x,y+3.37,z,.48,.56,.48,0x6a8274);const m=mesh(cube,0xffe1a1,x,y+3.37,z,.31,.35,.31,root,{emissive:0xffc66b,emissiveIntensity:.6});m.castShadow=false;box(x,y+3.73,z,.69,.15,.67,0x5b7b71);}
 lamp(49.8,28);lamp(56.3,30);lamp(-61,21);lamp(45,14);
 // A small cream lighthouse, an open view deck, rope coils and mooring bollards.
 const ly=heightAt(66,28);cyl(66,ly+3.4,28,1.65,6.8,0xf1e4c3);cyl(66,ly+.55,28,1.95,.75,0xaab5a0);cyl(66,ly+5.55,28,1.69,.65,0x719f91);cyl(66,ly+7.13,28,2.05,.28,0x729181);
 const lantern=mesh(cylinder,0xffe8b2,66,ly+7.8,28,1.33,1.15,1.33,root,{emissive:0xffc166,emissiveIntensity:.4,roughness:.3});
 for(let i=0;i<8;i++){const a=i*Math.PI/4;cyl(66+Math.cos(a)*1.4,ly+7.82,28+Math.sin(a)*1.4,.065,1.4,0x66887d);}
 batch(cone,0x598f84,66,ly+8.95,28,2.0,1.35,2.0);cyl(66,ly+9.84,28,.065,1.0,0xabc7ae);
 box(66,ly+1.32,29.66,1.07,1.75,.15,0x648b7a);
 for(const [x,z]of[[56,33],[51.3,43],[-66,30]]){cyl(x,.49,z,.19,.69,0x5c746d);box(x,.83,z,.66,.12,.21,0x536c65);}
 for(const [x,z]of[[56,28],[57,29]]){cyl(x,harborY+.42,z,.46,.74,0xa88a60);cyl(x,harborY+.8,z,.49,.06,0xc6b087);}
 // Ferry hull is an original low-poly prop; boarding remains disabled in the surrounding preview UI.
 const ship=new THREE.Group();ship.position.set(61.3,-.24,42.5);ship.rotation.y=.08;root.add(ship);
 const shipRes=[];const shipBox=(x,y,z,w,h,d,c)=>mesh(cube,c,x,y,z,w,h,d,ship);
 const hullPos=[],hullIdx=[],rings=[[-.9,.70],[.0,1],[.58,1.02]];const N=18;
 for(const [y,s]of rings)for(let i=0;i<N;i++){const a=i/N*6.28,px=Math.cos(a)*2.75*s,pz=Math.sin(a)*6.4*s;hullPos.push(px,y,pz);}
 for(let r=0;r<2;r++)for(let i=0;i<N;i++){const a=r*N+i,b=r*N+(i+1)%N,c=a+N,d=b+N;hullIdx.push(a,b,c,b,d,c);}
 const hullG=geo(new THREE.BufferGeometry());hullG.setAttribute('position',new THREE.Float32BufferAttribute(hullPos,3));hullG.setIndex(hullIdx);hullG.computeVertexNormals();mesh(hullG,0xede2bf,0,0,0,1,1,1,ship,{side:THREE.DoubleSide});
 shipBox(0,.38,0,4.7,.27,10.5,0x9fbdab);shipBox(0,.66,-.8,4.2,.4,7.5,0xeff0ce);shipBox(0,1.55,-.8,3.65,1.65,5.5,0xf4e9cc);shipBox(0,2.45,-.8,4.0,.22,5.9,0x719c91);shipBox(0,2.9,-1.8,2.8,.7,2.3,0xe7dfbc);shipBox(0,3.36,-1.8,3.1,.18,2.65,0x598880);
 for(const side of[-1,1])for(let j=0;j<4;j++)shipBox(side*1.86,1.73,-2.5+j*1.2,.035,.64,.73,0x6b9a9c);
 shipBox(0,2.98,-.61,2.4,.38,.025,0x67999c);shipBox(.6,3.25,-3.2,.64,1.25,.7,0xc8ab74);shipBox(.6,3.93,-3.2,.73,.19,.8,0x6d8070);
 for(const side of[-1,1])for(let j=0;j<9;j++)mesh(cylinder,0xf0e7c9,side*2.14,1.15,-4.3+j, .045,.75,.045,ship);
 for(const side of[-1,1])shipBox(side*2.14,1.52,-.3,.06,.055,8.5,0xe9dfb6);
 for(const side of[-1,1])for(const zz of[-3,1,3]){const g=geo(new THREE.TorusGeometry(.34,.12,5,14));const m=mesh(g,0x557676,side*2.58,.45,zz,1,1,1,ship);m.rotation.y=Math.PI/2;}
 animated.push({type:'ship',mesh:ship,baseY:ship.position.y});
 // Trail markers use large readable arrows; no magical portal effect for walking exits.
 function sign(x,z,label,arrow='←'){
  const y=heightAt(x,z);cyl(x,y+.9,z,.09,1.8,C.wood);box(x,y+1.65,z,2.8,.85,.17,0xeadbb6);
  if(typeof document!=='undefined'){
   const canvas=document.createElement('canvas');canvas.width=768;canvas.height=192;const ctx=canvas.getContext('2d');ctx.fillStyle='#eadbb6';ctx.fillRect(0,0,768,192);ctx.strokeStyle='#b4a17b';ctx.lineWidth=9;ctx.strokeRect(10,10,748,172);ctx.fillStyle='#3c6554';ctx.font='600 57px Pretendard,"Malgun Gothic",sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(arrow+' '+label,384,100,715);const tex=new THREE.CanvasTexture(canvas);tex.colorSpace=THREE.SRGBColorSpace;resources.add(tex);const m=new THREE.MeshBasicMaterial({map:tex,side:THREE.DoubleSide});resources.add(m);const board=new THREE.Mesh(geo(new THREE.PlaneGeometry(2.75,.82)),m);board.position.set(x,y+1.65,z+.095);root.add(board);
  }
 }
 sign(-51,-39,'도라지 유적지대','↑');sign(51,-37,'검은먹 · 후반 길','↑');sign(42,-1,'29번 초원길','←');sign(48,24,'새벽물길 선착장','↓');sign(-49,9,'무궁 해안마을','←');sign(57,-5.6,'공박사 연구소','↑');
 // Benches and a chart table reward pausing at the coast without filling the habitats with buildings.
 function bench(x,z,angle=0){const y=heightAt(x,z);box(x,y+.62,z,2.4,.14,.67,0xae8d60,angle);for(const side of[-1,1])box(x+side*.86,y+.31,z,.11,.61,.46,0x678674,angle);box(x,y+1.06,z-.34,2.4,.48,.10,0xb99b71,angle);}
 bench(43,28);bench(-41,25);bench(-10,22);
 const ty=heightAt(47,19);box(47,ty+.9,19,2.2,.16,1.4,0xc4ad80);for(const xx of[-.75,.75])box(47+xx,ty+.4,19,.13,.9,.9,0x8c7b57);box(47,ty+1.0,19,1.8,.035,1.02,0xadc2a0);
 // Short warm beams from the low sun are supplied by the host; these leaves and lights react naturally.
 for(const [g,b]of batches){const im=new THREE.InstancedMesh(b.g,mat(b.color,{role:b.role,vertexColors:Boolean(b.g.attributes.color),...(b.g.userData.scenicType==='building'&&b.g.userData.scenicSlot==='glass'?{roughness:.23,metalness:.12}:{}),...(b.g.userData.scenicSlot==='glass'?{emissive:0xffd19a,emissiveIntensity:.04}:{}),side:b.g===bladeG?THREE.DoubleSide:THREE.FrontSide}),b.items.length);for(let i=0;i<b.items.length;i++){const a=b.items[i];dummy.position.set(a.x,a.y,a.z);dummy.rotation.set(a.rx,a.ry,a.rz);dummy.scale.set(a.sx,a.sy,a.sz);dummy.updateMatrix();im.setMatrixAt(i,dummy.matrix);}scenicMetadata(im,b);if(b.items[0]?.scenic?.kind==='building'&&b.items[0].scenic.layer==='roof'){const roof=roofOccluders.find(r=>r.id===b.items[0].scenic.id);if(roof)roof.materials.push(im.material);}im.castShadow=b.g!==bladeG;im.receiveShadow=true;im.frustumCulled=false;root.add(im);}
 const rippleG=geo(new THREE.RingGeometry(.5,.54,28));rippleG.rotateX(-Math.PI/2);
 for(let i=0;i<7;i++){const x=13+rand()*9,z=11+rand()*6;const m=mesh(rippleG,0xa5d8c1,x,-.10,z,1,1,1,root,{transparent:true,opacity:.11,depthWrite:false});m.castShadow=false;animated.push({type:'ripple',mesh:m,phase:i*.79});}
 const firePos=[];for(let i=0;i<50;i++){const a=i*2.399,r=3+(i%13)*.7;firePos.push(-4+Math.cos(a)*r,1.0+(i%7)*.24,-29+Math.sin(a)*r);}
 const fireG=geo(new THREE.BufferGeometry());fireG.setAttribute('position',new THREE.Float32BufferAttribute(firePos,3));const fireMat=new THREE.PointsMaterial({color:0xe2ef91,size:.18,transparent:true,opacity:.83,depthWrite:false,sizeAttenuation:true});resources.add(fireMat);const fireflies=new THREE.Points(fireG,fireMat);fireflies.visible=false;root.add(fireflies);
 const understory=createUnderstory(THREE,{region:'wakaba'});root.add(understory.root);root.add(facilityMarkers.root);
 let disposed=false,night=false;
 for(const roof of roofOccluders)if(!roof.materials)roof.materials=[...materials.values()].filter(m=>roof.colors.includes(m.color.getHex()));
 return {
  root,layout,
  get roofStatus(){return roofOccluders.map(({x,z,opacity})=>({x,z,opacity}));},
  setReducedMotion(value){reducedMotion=Boolean(value);},
  setTimeOfDay(value){facilityMarkers.setTimeOfDay(value);for(const m of waterMaterials)if(m.userData.johtoWaterLight)m.userData.johtoWaterLight.value=value==='night'?.38:1;night=value==='night';fireflies.visible=night;for(const m of materials.values()){const color=m.color.getHex();if([0x639c9b,0x6b9a9c,0x67999c].includes(color)||buildingGlassColors.has(color)){m.emissive.setHex(night?0xf7c77b:0);m.emissiveIntensity=night?.55:0;}if([0xffe1a1,0xffe8b2].includes(color))m.emissiveIntensity=night?1.7:.4;}},
  updateOcclusion(player,camera,dt=.016){updateScenicSight(player,camera);
   if(disposed||!player||!camera)return;
   const dx=camera.position.x-player.x,dz=camera.position.z-player.z,length=Math.hypot(dx,dz)||1;
   for(const roof of roofOccluders){
    const rx=roof.x-player.x,rz=roof.z-player.z,t=(rx*dx+rz*dz)/length;
    const side=Math.abs(rx*dz-rz*dx)/length,rayY=player.y+1.3+(camera.position.y-player.y)*Math.max(0,t/length);
    const near=Math.abs(rx)<roof.w/2+1.8&&Math.abs(rz)<roof.d/2+2.2;
    const between=t>0&&t<14&&side<Math.max(roof.w,roof.d)*.54&&rayY<roof.top+.8;
    const target=near||between?.26:1;roof.opacity+=(target-roof.opacity)*(1-Math.exp(-Math.max(0,dt)*10));
    if(Math.abs(roof.opacity-target)<.003)roof.opacity=target;
    for(const m of roof.materials){const transparent=roof.opacity<.997;if(m.transparent!==transparent){m.transparent=transparent;m.needsUpdate=true;}m.opacity=roof.opacity;m.depthWrite=!transparent;}
   }
  },
  tick(dt,time=0){if(disposed)return;for(const material of waterMaterials)if(material.userData.johtoTime)material.userData.johtoTime.value=reducedMotion?0:time;if(disposed||reducedMotion)return;for(const a of animated){if(a.type==='ship'){a.mesh.position.y=a.baseY+Math.sin(time*.75)*.07;a.mesh.rotation.z=Math.sin(time*.58)*.006;}else if(a.type==='vane')a.mesh.rotation.y=time*.08;else if(a.type==='ripple'){const f=(time*.12+a.phase)%1;a.mesh.scale.setScalar(.7+f*1.1);a.mesh.material.opacity=.10*(1-f);}}for(let i=0;i<foamLines.length;i++)foamLines[i].position.z=Math.sin(time*.54+i)*.18;waves.position.z=Math.sin(time*.38)*.4;waveMat.opacity=.26+Math.sin(time*.45)*.06;if(night){fireflies.position.y=Math.sin(time*.64)*.12;fireflies.position.x=Math.sin(time*.27)*.18;fireMat.opacity=.64+Math.sin(time*1.14)*.16;}},
  dispose(){if(disposed)return;disposed=true;facilityMarkers.dispose();understory.dispose();root.removeFromParent();root.traverse(o=>{if(o.isInstancedMesh)o.dispose();});scenicKit.dispose();for(const g of resources)g.dispose?.();for(const m of materials.values())m.dispose();root.clear();batches.clear();}
 };
}
