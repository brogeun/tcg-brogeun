import {buildingPalette} from './building-palettes.mjs';
import {createFacilityMarkers,buildingVisualSeed} from './facility-markers.mjs';
import {createUnderstory} from './understory.mjs';
import {createScenicKit} from './scenic-kit.mjs';
import {createJohtoMaterial} from './surface-materials.mjs';
import {GOLDENROD_LAYOUT as layout,paths,buildings,flowerBeds,park,fountain,pond,trees,rocks,benches,ROUTE36_GATE,heightAt,pathDistance,waterAt,onDeck,isGoldenrodWalkable as isAreaWalkable} from './goldenrod-layout.mjs';

export function createGoldenrodWorld(THREE,{reducedMotion:initialReducedMotion=false}={}){
 const root=new THREE.Group();root.name='goldenrod-national-park-composition';
 const scenicKit=createScenicKit(THREE);let scenicContext=null;
 const facilityMarkers=createFacilityMarkers(THREE,{region:'goldenrod'});
 const waterMaterials=[],resources=new Set(),materials=new Map(),batches=new Map(),lamps=[],windowMaterials=[],canopyMaterials=[],waterDetails=[],occluders=[];
 let reducedMotion=Boolean(initialReducedMotion),activeBuilding=null,activeLayer='body';
 const focusUniform={value:new THREE.Vector2()},fadeUniform={value:0};
 const geo=g=>{resources.add(g);return g;};
 const mat=(color,extra={})=>{const role=extra.role||'plain',key=color+'-'+role+JSON.stringify(extra);if(!materials.has(key)){const m=createJohtoMaterial(THREE,{color,region:'goldenrod',role,roughness:.87,...extra});materials.set(key,m);if(role==='water')waterMaterials.push(m);}return materials.get(key);};
 const cloneSurface=m=>{const clone=m.clone();clone.onBeforeCompile=m.onBeforeCompile;clone.customProgramCacheKey=m.customProgramCacheKey;if(m.userData.johtoTime)clone.userData.johtoTime=m.userData.johtoTime;return clone;};
 const cube=geo(new THREE.BoxGeometry(1,1,1)),ball=geo(new THREE.IcosahedronGeometry(1,1)),round=geo(new THREE.SphereGeometry(1,12,8)),cylinder=geo(new THREE.CylinderGeometry(1,1,1,12)),cone=geo(new THREE.ConeGeometry(1,1,8));
 const dummy=new THREE.Object3D();
 function batch(g,color,x,y,z,sx=1,sy=1,sz=1,rx=0,ry=0,rz=0,canopy=false,role='plain'){role=role==='plain'&&g.userData.scenicType==='cover'?'foliage':role;const key=g.uuid+'-'+(scenicContext?.kind==='building'?scenicContext.id:'')+'-'+role+'-'+color+'-'+canopy+'-'+(activeBuilding?.id||'scenery')+'-'+activeLayer;if(!batches.has(key))batches.set(key,{g,color,role,canopy,occluder:activeBuilding,layer:activeLayer,items:[]});batches.get(key).items.push({x,y,z,sx,sy,sz,rx,ry,rz,scenic:scenicContext||(g.userData.scenicType==='cover'?{kind:'cover',id:'cover',x,y,z,scale:sy,rotation:ry,collisionRadius:0,slot:'cover',layer:'body'}:null)});}
 function mesh(g,color,x,y,z,sx=1,sy=1,sz=1,parent=root,extra={}){let material=mat(color,extra);if(activeBuilding){material=cloneSurface(material);resources.add(material);activeBuilding.materials.push({material,layer:activeLayer});}const m=new THREE.Mesh(g,material);m.position.set(x,y,z);m.scale.set(sx,sy,sz);m.castShadow=true;m.receiveShadow=extra.role!=='water';parent.add(m);return m;}
 const box=(x,y,z,w,h,d,c,ry=0,role='plain')=>batch(cube,c,x,y,z,w,h,d,0,ry,0,false,role);
 const sph=(x,y,z,r,c,sx=1,sy=1,sz=1,canopy=false,role='plain')=>batch(ball,c,x,y,z,r*sx,r*sy,r*sz,0,0,0,canopy,role);
 const cyl=(x,y,z,r,h,c,role='plain')=>batch(cylinder,c,x,y,z,r,h,r,0,0,0,false,role);
 const rng=(()=>{let n=4046810;return()=>{n=(n*1664525+1013904223)>>>0;return n/4294967296;};})();
 function emitScenic(template,{kind,id,x,y,z,scale=1,rotation=0,palette={},collisionRadius=0}){
  const previous=scenicContext,colors={...{bark:0x71634b,wood:0x907650,leaf:0x5e7b45,stone:0x8c9380,moss:0x637342,wall:0xd6cfb0,trim:0xb5a17d,glass:0x7eaaa6,roof:0x68847b,dark:0x484f3c,metal:0x6a7569},...palette};
  for(const part of template.parts){
   scenicContext={kind,id,x,y,z,scale,rotation,collisionRadius:collisionRadius*scale,templateBounds:template.bounds,spec:template.spec,slot:part.slot,layer:part.layer};
   const color=new THREE.Color(colors[part.slot]??colors[part.role]??0xabb18f).multiplyScalar(part.tone??1).getHex();
   const previousLayer=activeLayer;activeLayer=part.layer; batch(part.geometry,color,x,y,z,scale,scale,scale,0,rotation,0,Boolean(part.canopy),part.role); activeLayer=previousLayer;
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
 function scenicMetadata(instance,batch){if(!batch.items[0]?.scenic)return;if(batch.g.userData.scenicSlot==='leaf')scenicLeafSight(instance.material);instance.name='scenic-'+batch.items[0].scenic.kind+'-'+batch.g.userData.scenicSlot;instance.userData.scenicInstances=batch.items.map(item=>item.scenic);}

 function ribbon(points,width,color,offset=.035,role='path'){const curve=new THREE.CatmullRomCurve3(points.map(([x,z])=>new THREE.Vector3(x,0,z)),false,'catmullrom',.3),steps=Math.max(32,Math.ceil(curve.getLength()*1.5)),across=4,p=[],idx=[],uv=[];for(let i=0;i<=steps;i++){const t=i/steps,q=curve.getPoint(t),d=curve.getTangent(t),l=Math.hypot(d.x,d.z)||1;for(let k=0;k<=across;k++){const side=(k/across-.5)*width,x=q.x-d.z/l*side,z=q.z+d.x/l*side;p.push(x,heightAt(x,z)+offset+.05,z);uv.push(k/across,t*curve.getLength());}if(i<steps)for(let k=0;k<across;k++){const n=i*(across+1)+k;idx.push(n,n+1,n+across+1,n+1,n+across+2,n+across+1);}}const g=geo(new THREE.BufferGeometry());g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();const m=mesh(g,color,0,0,0,1,1,1,root,{side:THREE.DoubleSide,role});m.castShadow=false;return m;}
 function surface(points,color,offset=.025,role='plain'){
  const xs=points.map(p=>p[0]),zs=points.map(p=>p[1]),minX=Math.min(...xs),maxX=Math.max(...xs),minZ=Math.min(...zs),maxZ=Math.max(...zs),vertices=[],indices=[],step=.7;
  const inside=(x,z)=>{let result=false;for(let i=0,j=points.length-1;i<points.length;j=i++){const a=points[i],b=points[j];if((a[1]>z)!==(b[1]>z)&&x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0])result=!result;}return result;};
  // Fine ground-following cells keep the plaza below its paths instead of crossing them.
  for(let x=minX;x<maxX;x+=step)for(let z=minZ;z<maxZ;z+=step){const xx=Math.min(x+step,maxX),zz=Math.min(z+step,maxZ);if(!inside((x+xx)/2,(z+zz)/2))continue;const n=vertices.length/3;for(const[qx,qz]of[[x,z],[xx,z],[x,zz],[xx,zz]])vertices.push(qx,heightAt(qx,qz)+offset+.015,qz);indices.push(n,n+2,n+1,n+1,n+2,n+3);}
  const g=geo(new THREE.BufferGeometry());g.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));g.setIndex(indices);g.computeVertexNormals();const m=mesh(g,color,0,0,0,1,1,1,root,{side:THREE.DoubleSide,role});m.castShadow=false;return m;
 }
 // A warm, open landscape instead of a city-sized block of buildings.
 const p=[],colors=[],idx=[],nx=192,nz=152;
 for(let ix=0;ix<=nx;ix++){const x=-125+ix*250/nx;for(let iz=0;iz<=nz;iz++){const z=-100+iz*200/nz,h=heightAt(x,z),v=Math.sin(x*.33+Math.cos(z*.17))*Math.sin(z*.29)*.025;const c=new THREE.Color(0x7c8758);const parkD=((x-park.x)/park.rx)**2+((z-park.z)/park.rz)**2;if(parkD<1)c.lerp(new THREE.Color(0x89935f),.23);c.offsetHSL(v*.3,0,v);p.push(x,h,z);colors.push(c.r,c.g,c.b);if(ix<nx&&iz<nz){const a=ix*(nz+1)+iz,b=a+nz+1;idx.push(a,a+1,b,b,a+1,b+1);}}}
 const terrain=geo(new THREE.BufferGeometry());terrain.setAttribute('position',new THREE.Float32BufferAttribute(p,3));terrain.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));terrain.setIndex(idx);terrain.computeVertexNormals();const ground=mesh(terrain,0xffffff,0,0,0,1,1,1,root,{vertexColors:true,role:'ground'});ground.castShadow=false;
 surface([[-67,17],[-49,12],[-30,18],[-24,30],[-28,50],[-43,53],[-65,47]],0xada582,.04,'courtyard');
 for(const path of paths){ribbon(path.points,path.width+.55,0x98a778,.025,'verge');ribbon(path.points,path.width,path.id.startsWith('park')||path.id==='fountain-ring'?0xded6b7:0xd1bd91,.048);}
 for(const path of [{width:4.2,points:[[-49,58],[-50,71],[-57,85]]},{width:3.5,points:[[55,-57],[60,-68],[72,-82]]}]){ribbon(path.points,path.width+.5,0x98a778,.026,'verge');ribbon(path.points,path.width,0xd1bd91,.048);}
 // The formal oval stays open: low flower borders never wall off a habitat.
 for(const [bedIndex,bed]of flowerBeds.entries()){
  const points=[],cornerRadius=1.6,palette=[0xe4c47e,0xb4a1ce,0xdeb0ad,0xe1dfb1],petal=palette[bedIndex];
  for(let corner=0;corner<4;corner++){const sx=corner===0||corner===3?1:-1,sz=corner<2?1:-1,cx=bed.x+sx*(bed.rx-cornerRadius),cz=bed.z+sz*(bed.rz-cornerRadius);for(let k=0;k<=12;k++){const a=corner*Math.PI/2+k/12*Math.PI/2;points.push([cx+Math.cos(a)*cornerRadius,cz+Math.sin(a)*cornerRadius]);}}
  surface(points,0x7fa063,.025);
  for(let i=0;i<points.length;i++){const a=points[i],b=points[(i+1)%points.length],length=Math.hypot(b[0]-a[0],b[1]-a[1]),n=Math.max(1,Math.ceil(length/.5)),angle=-Math.atan2(b[1]-a[1],b[0]-a[0]);for(let k=0;k<n;k++){const t=(k+.5)/n,x=a[0]+(b[0]-a[0])*t,z=a[1]+(b[1]-a[1])*t;box(x,heightAt(x,z)+.1,z,length/n*.94,.16,.3,0xb2b79d,angle);}}
  for(let i=0;i<225;i++){const x=bed.x+(rng()*2-1)*(bed.rx-.9),z=bed.z+(rng()*2-1)*(bed.rz-.9),y=heightAt(x,z);cyl(x,y+.23,z,.018,.4,0x719151);sph(x,y+.47,z,.18,i%4?petal:0xeee0b3,1.22,.52,1.1);if(i%3===0)sph(x+.04,y+.51,z-.02,.055,0xc6a96d,1,.5,1);}
 }
 // A low stone fountain anchors four paths without dominating the grassy park.
 const fy=heightAt(fountain.x,fountain.z);cyl(fountain.x,fy+.05,fountain.z,4.3,.13,0xbfc2aa);cyl(fountain.x,fy+.32,fountain.z,3.1,.5,0x9dab9d);cyl(fountain.x,fy+.57,fountain.z,2.95,.12,0xc5c9b2);const basin=mesh(geo(new THREE.CircleGeometry(2.75,48)),0x74aca6,fountain.x,fy+.65,fountain.z,1,1,1,root,{roughness:.22,metalness:.12});basin.rotation.x=-Math.PI/2;basin.castShadow=false;cyl(fountain.x,fy+1.1,fountain.z,.45,1.2,0xa3b7aa);cyl(fountain.x,fy+1.7,fountain.z,1.1,.18,0xc1c9b4);
 const sprayM=new THREE.LineBasicMaterial({color:0xc5e6d4,transparent:true,opacity:.65});resources.add(sprayM);for(let k=0;k<8;k++){const a=k/8*6.28,points=[];for(let i=0;i<=20;i++){const t=i/20;points.push(new THREE.Vector3(fountain.x+Math.cos(a)*2.2*t,fy+1.85+1.1*Math.sin(t*Math.PI)-1.2*t,fountain.z+Math.sin(a)*2.2*t));}const g=geo(new THREE.BufferGeometry().setFromPoints(points));root.add(new THREE.Line(g,sprayM));}const jet=mesh(cylinder,0xaad9cf,fountain.x,fy+2.1,fountain.z,.065,.7,.065,root,{transparent:true,opacity:.66,emissive:0x81b6a9,emissiveIntensity:.15});jet.castShadow=false;waterDetails.push(jet);
 // Short lanterns, timber benches and a small entrance pergola provide a human scale.
 for(const b of benches){const y=heightAt(b.x,b.z),group=new THREE.Group();group.position.set(b.x,y,b.z);group.rotation.y=b.angle;root.add(group);const seat=mesh(cube,0x9d8766,0,.65,0,1.8,.15,.72,group);mesh(cube,0xb19b75,0,1.1,-.32,1.8,.65,.12,group);for(const x of[-.64,.64])mesh(cube,0x7b876c,x,.3,0,.12,.6,.5,group);}
 for(const [x,z]of[[-12,-5],[-12,-37],[40,-5],[40,-37],[14,-46],[-27,15],[-47,32],[-31,37],[-59,32]]){const y=heightAt(x,z);cyl(x,y+1.55,z,.07,3.1,0x7b846e);box(x,y+3.08,z,.66,.14,.66,0x78826c);const lamp=mesh(cube,0xf0dba4,x,y+2.82,z,.4,.46,.4,root,{emissive:0xc1a269,emissiveIntensity:.12});lamps.push(lamp);}
 activeBuilding={id:'park-pergola',x:-6.5,z:-3,w:9.1,d:2.2,h:4.2,base:0,top:4.3,materials:[],roofOpacity:1,bodyOpacity:1};occluders.push(activeBuilding);activeLayer='roof';
 for(const x of[-10,-3]){const y=heightAt(x,-3);box(x,y+1.8,-3,.3,3.6,.3,0x8b9270);}box(-6.5,3.6,-3,8.2,.28,.6,0xa9ae7d);for(let k=0;k<8;k++)box(-10.3+k*1.1,3.85,-3,.2,.2,2.0,0xa9ae7d);for(const x of[-10.5,-2.5])sph(x,3.8,-3,.55,0x78955c,1,.5,1);
 activeBuilding=null;activeLayer='body';
 // Compact Goldenrod architecture: one tower, one shop, a centre and two modest homes.
 function roof(b,y){const previousLayer=activeLayer;activeLayer='roof';const g=geo(new THREE.BufferGeometry()),w=b.w/2+.65,d=b.d/2+.65;g.setAttribute('position',new THREE.Float32BufferAttribute([-w,0,-d,w,0,-d,0,2.0,-d,-w,0,d,w,0,d,0,2.0,d],3));g.setIndex([0,1,2,3,5,4,0,2,5,0,5,3,1,4,5,1,5,2]);g.computeVertexNormals();mesh(g,b.roof,b.x,y,b.z,1,1,1,root,{role:'roof',side:THREE.DoubleSide});box(b.x,y-.1,b.z,b.w+1.4,.18,b.d+1.4,0x8b8d73,0,'roof');activeLayer=previousLayer;}
 function window(x,y,z,w=1.3,h=1.25){const m=mesh(cube,0x7eaaa6,x,y,z,w,h,.14,root,{emissive:0xd6bd7b,emissiveIntensity:.025});windowMaterials.push(m.material);box(x,y,z+.1,.08,h+.08,.08,0xdedbc1);box(x,y,z+.1,w+.08,.08,.08,0xdedbc1);}
 for(const b of buildings){const y=heightAt(b.x,b.z),front=1;activeBuilding={...b,base:y,top:y+b.h+2.4,materials:[],roofOpacity:1,bodyOpacity:1};occluders.push(activeBuilding);activeLayer='body';const model=scenicKit.building({kind:b.kind,region:'goldenrod',seed:buildingVisualSeed(b.id),width:b.w,depth:b.d,wallHeight:b.h+.3,roofHeight:['radio','shop'].includes(b.kind)?.6:2.0,roofStyle:['radio','shop'].includes(b.kind)?'flat':'gable',wallStyle:'plaster',eave:.6,front,porchDepth:0,footDepth:.2});emitScenic(model,{kind:'building',id:b.id,x:b.x,y,z:b.z,rotation:0,palette:buildingPalette(b.kind,'goldenrod',buildingVisualSeed(b.id)),collisionRadius:0});box(b.x,y+.38,b.z+b.d/2+.6,2.3,.22,1.1,0xc2c6a8);const emblemFace=b.z+front*(b.d/2+.05);if(b.kind==='shop'){const marker=facilityMarkers.add({id:b.id,kind:b.kind,x:b.x,y:y+b.h-.2,z:emblemFace+.225,front,width:2.2,height:.58});for(const material of marker.materials)activeBuilding.materials.push({material,layer:'body'});}activeBuilding=null;activeLayer='body';}
 // Slender antenna bracing and a roof dish make the skyline recognisable at a distance.
 const rb=buildings.find(b=>b.id==='radio'),ry=heightAt(rb.x,rb.z)+rb.h+.6,antenna=[];
 for(let floor=0;floor<8;floor++){const y=ry+floor*1.8,r=1.15*(1-floor/10);for(let side=0;side<3;side++){const a=side/3*6.28,na=(side+1)/3*6.28,nr=1.15*(1-(floor+1)/10);antenna.push(rb.x+Math.cos(a)*r,y,rb.z+Math.sin(a)*r,rb.x+Math.cos(a)*nr,y+1.8,rb.z+Math.sin(a)*nr);antenna.push(rb.x+Math.cos(a)*r,y,rb.z+Math.sin(a)*r,rb.x+Math.cos(na)*r,y,rb.z+Math.sin(na)*r);antenna.push(rb.x+Math.cos(a)*r,y,rb.z+Math.sin(a)*r,rb.x+Math.cos(na)*nr,y+1.8,rb.z+Math.sin(na)*nr);}}
 const antennaG=geo(new THREE.BufferGeometry());antennaG.setAttribute('position',new THREE.Float32BufferAttribute(antenna,3));const antennaM=new THREE.LineBasicMaterial({color:0x7f8e86});resources.add(antennaM);root.add(new THREE.LineSegments(antennaG,antennaM));cyl(rb.x,ry+16,rb.z,.06,4.2,0x7f8e86);const beacon=mesh(round,0xb56e60,rb.x,ry+18.2,rb.z,.18,.18,.18,root,{emissive:0xa25949,emissiveIntensity:.2});lamps.push(beacon);const dish=mesh(geo(new THREE.SphereGeometry(1.2,16,9,0,Math.PI*2,0,Math.PI/2)),0xc4c9b7,rb.x+2.8,ry+1.0,rb.z+1.2,1,1,1,root,{side:THREE.DoubleSide});dish.rotation.z=-Math.PI*.35;
 // Water, reeds and pale stones at the park's quieter outer pond.
 const shape=new THREE.Shape();for(let i=0;i<=72;i++){const a=i/72*6.28,x=pond.x+Math.cos(a)*pond.rx,z=pond.z+Math.sin(a)*pond.rz;i?shape.lineTo(x,-z):shape.moveTo(x,-z);}shape.closePath();const pondG=geo(new THREE.ShapeGeometry(shape));pondG.rotateX(-Math.PI/2);const water=mesh(pondG,0x487b70,0,-.13,0,1,1,1,root,{role:'water',roughness:.25,metalness:.1,side:THREE.DoubleSide});water.castShadow=false;
 box(35.8,.25,22.1,2.6,.36,8.3,0x9a8e6e);for(let z=18.2;z<26.1;z+=.6)box(35.8,.49,z,2.65,.12,.5,0xbaaa83);for(const z of[18.3,25.8])for(const x of[34.65,36.95])cyl(x,.42,z,.12,.85,0x8c8065);
 for(let i=0;i<90;i++){const a=i/90*6.28,x=pond.x+Math.cos(a)*(pond.rx+.45+rng()*.25),z=pond.z+Math.sin(a)*(pond.rz+.35+rng()*.2);if(onDeck(x,z,-2)||pathDistance(x,z)<.6)continue;const y=heightAt(x,z),h=.4+rng()*.45;cyl(x,y+h/2,z,.025,h,0x73935e);if(i%3===0)cyl(x,y+h+.08,z,.06,.23,0x9d8357);if(i%2===0)sph(x,y+.12,z,.22+rng()*.2,0xc0c6ac,1,.5,.9);}
 // Edge trees provide shade without taking the place of the broad lawns.
 const foliage=[0x395f3e,0x426b40,0x517b43,0x67894b,0x31573d],visualTrees=[...trees];
 for(let i=0;i<560;i++){const x=-106+rng()*212,z=-83+rng()*166;if(Math.abs(x)<76&&Math.abs(z)<61)continue;if((z>53&&Math.abs(x+50)<7)||(x>49&&z<-51&&Math.abs(x-(55+(-z-57)*.55))<6))continue;if(visualTrees.some(t=>Math.hypot(x-t.x,z-t.z)<3.3))continue;visualTrees.push({x,z,scale:.9+rng()*.5,tint:Math.floor(rng()*5),angle:rng()*6.28});}
 for(const [index,t] of visualTrees.entries()){const y=heightAt(t.x,t.z),kind=t.kind==='fir'?'fir':t.kind==='old'?'old':'broadleaf';const treeHeight=6.1,treeWidth=4.95,treeDepth=4.6;const model=scenicKit.tree({kind,seed:index%4,height:treeHeight,width:treeWidth,depth:treeDepth,trunkRadius:0.38,lowWoodHeight:2.7});emitScenic(model,{kind:'tree',id:'tree-'+index,x:t.x,y,z:t.z,scale:t.scale,rotation:t.angle,palette:{bark:0x80684b,leaf:foliage[t.tint%foliage.length]},collisionRadius:0.38});}
 function crownMaterial(color,vertexColors=false){const m=createJohtoMaterial(THREE,{color,region:'goldenrod',role:'foliage',vertexColors,roughness:.95,transparent:true,depthWrite:false});const surfaceCompile=m.onBeforeCompile,surfaceKey=m.customProgramCacheKey();m.onBeforeCompile=shader=>{surfaceCompile.call(m,shader);shader.uniforms.parkFocus=focusUniform;shader.uniforms.parkWalking=fadeUniform;shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nuniform vec2 parkFocus; uniform float parkWalking; varying float parkVisibility;').replace('#include <project_vertex>','vec4 parkWorld = modelMatrix * instanceMatrix * vec4(transformed,1.0);\nparkVisibility = mix(1.0, mix(.2,1.0,smoothstep(4.0,10.0,distance(parkWorld.xz,parkFocus))),parkWalking);\n#include <project_vertex>');shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nvarying float parkVisibility;').replace('#include <dithering_fragment>','#include <dithering_fragment>\ngl_FragColor.a *= parkVisibility;');};m.customProgramCacheKey=()=>surfaceKey+'-goldenrod-nearby-canopy-fade';canopyMaterials.push(m);resources.add(m);return m;}
 for(const [index,r] of rocks.entries()){const model=scenicKit.rock({seed:index%4,radius:0.57,width:1.14,depth:1.14,height:0.8264999999999999,groundDepth:.2});emitScenic(model,{kind:'rock',id:'rock-'+index,x:r.x,y:heightAt(r.x,r.z),z:r.z,scale:r.scale,rotation:r.angle,palette:{stone:0x8e9888,moss:0x647b48},collisionRadius:0.57});}
 // Low stone-and-moss banks make Route 36's single narrow gap legible.
 const gate=ROUTE36_GATE;for(const side of [-1,1])for(let i=0;i<14;i++){
  const along=side*(gate.halfGap+1.65+i*2.7),x=gate.x+gate.tx*along,z=gate.z+gate.tz*along;
  if(x>79||z< -64)continue;
  const model=scenicKit.rock({seed:i%4,radius:1.65,width:3.3,depth:2.6,height:1.7+(i%3)*.2,groundDepth:.2});
  emitScenic(model,{kind:'rock',id:`route36-ridge-${side}-${i}`,x,y:heightAt(x,z)-.04,z,rotation:-Math.atan2(gate.tz,gate.tx),palette:{stone:0x8e9888,moss:0x647b48},collisionRadius:0});
 }
 const blade=scenicKit.cover({kind:'grass',seed:0,width:0.24,height:0.58,depth:0.2,centered:false}).parts[0].geometry;
 for(let i=0;i<4000;i++){const x=-72+rng()*144,z=-57+rng()*114;if(waterAt(x,z,.5)||onDeck(x,z,-.5)||pathDistance(x,z)<.55||!isAreaWalkable(x,z,.15)||buildings.some(b=>Math.abs(x-b.x)<b.w/2+2&&Math.abs(z-b.z)<b.d/2+2))continue;const y=heightAt(x,z),s=.45+rng()*.65;batch(blade,[0x627b3e,0x758c4a,0x486641,0x8d9c59][i%4],x,y+.025,z,s,s,s,0,rng()*6.28);if(i%9===0){cyl(x,y+.3,z,.015,.38,0x789657);sph(x,y+.49,z,.1,[0xe1d5a6,0xc9bdcc,0xd5c28e][i%3],1,.6,1);}}
 for(const b of batches.values()){let material=b.canopy?crownMaterial(b.color,Boolean(b.g.attributes.color)):mat(b.color,{role:b.role,vertexColors:Boolean(b.g.attributes.color),...(b.g.userData.scenicType==='building'&&b.g.userData.scenicSlot==='glass'?{roughness:.23,metalness:.12}:{}),...(b.g.userData.scenicSlot==='glass'?{emissive:0xffd19a,emissiveIntensity:.04}:{})});if(b.occluder){material=cloneSurface(material);resources.add(material);b.occluder.materials.push({material,layer:b.layer});}const inst=new THREE.InstancedMesh(b.g,material,b.items.length);let i=0;for(const t of b.items){dummy.position.set(t.x,t.y,t.z);dummy.rotation.set(t.rx,t.ry,t.rz);dummy.scale.set(t.sx,t.sy,t.sz);dummy.updateMatrix();inst.setMatrixAt(i++,dummy.matrix);}scenicMetadata(inst,b);if(b.g.userData.scenicSlot==='glass')windowMaterials.push(inst.material);inst.castShadow=b.g.userData.scenicType!=='cover';inst.receiveShadow=true;root.add(inst);}
 const understory=createUnderstory(THREE,{region:'goldenrod'});root.add(understory.root);root.add(facilityMarkers.root);
 let disposed=false;
 return{root,layout,
  get roofStatus(){return occluders.map(({id,x,z,roofOpacity,bodyOpacity})=>({id,x,z,opacity:roofOpacity,bodyOpacity}));},
  setReducedMotion(value){reducedMotion=Boolean(value);},
  setActorPosition(x,z,walking){focusUniform.value.set(x,z);fadeUniform.value=walking?1:0;},
  updateOcclusion(player,camera,dt=.016){updateScenicSight(player,camera);
   if(disposed||!player||!camera)return;focusUniform.value.set(player.x,player.z);fadeUniform.value=1;
   const dx=camera.position.x-player.x,dz=camera.position.z-player.z,len=Math.hypot(dx,dz)||1;
   for(const b of occluders){
    const rx=b.x-player.x,rz=b.z-player.z,t=(rx*dx+rz*dz)/len,side=Math.abs(rx*dz-rz*dx)/len,rayY=player.y+1.3+(camera.position.y-player.y)*Math.max(0,t/len);
    const near=Math.abs(rx)<b.w/2+1.8&&Math.abs(rz)<b.d/2+2.3,between=t>0&&t<18&&side<Math.max(b.w,b.d)*.55&&rayY<b.top+.6;
    const roofTarget=(near||between)?.24:1,bodyTarget=between&&rayY<b.base+b.h+.7?.24:1;
    b.roofOpacity+=(roofTarget-b.roofOpacity)*(1-Math.exp(-dt*10));b.bodyOpacity+=(bodyTarget-b.bodyOpacity)*(1-Math.exp(-dt*10));
    if(Math.abs(b.roofOpacity-roofTarget)<.003)b.roofOpacity=roofTarget;if(Math.abs(b.bodyOpacity-bodyTarget)<.003)b.bodyOpacity=bodyTarget;
    for(const {material,layer}of b.materials){const opacity=layer==='roof'?b.roofOpacity:b.bodyOpacity,transparent=opacity<.997;if(material.transparent!==transparent){material.transparent=transparent;material.needsUpdate=true;}material.opacity=opacity;material.depthWrite=!transparent;}
   }
  },
  setTimeOfDay(value){facilityMarkers.setTimeOfDay(value);for(const m of waterMaterials)if(m.userData.johtoWaterLight)m.userData.johtoWaterLight.value=value==='night'?.38:1;const night=value==='night';for(const lamp of lamps)lamp.material.emissiveIntensity=night?.8:.12;for(const material of windowMaterials)material.emissiveIntensity=night?.6:.025;},
  tick(dt,time=0){if(disposed)return;for(const material of waterMaterials)if(material.userData.johtoTime)material.userData.johtoTime.value=reducedMotion?0:time;if(disposed||reducedMotion)return;for(const jet of waterDetails)jet.scale.y=.7+Math.sin(time*1.5)*.04;},
  dispose(){if(disposed)return;disposed=true;facilityMarkers.dispose();understory.dispose();root.removeFromParent();root.traverse(o=>{if(o.isInstancedMesh)o.dispose();});scenicKit.dispose();for(const r of resources)r.dispose();for(const m of materials.values())m.dispose();root.clear();batches.clear();}
 };
}
