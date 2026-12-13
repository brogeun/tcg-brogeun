import {buildingPalette} from './building-palettes.mjs';
import {createFacilityMarkers,buildingVisualSeed} from './facility-markers.mjs';
import {createUnderstory} from './understory.mjs';
import {createScenicKit} from './scenic-kit.mjs';
import {createJohtoMaterial} from './surface-materials.mjs';
import {layout,paths,buildings,towers,pond,trees,rocks,heightAt,pathDistance,waterAt,isAreaWalkable} from './ecruteak-layout.mjs';
import {INTERIORS} from './ecruteak-interiors.mjs';

export function createEcruteakWorld(THREE,{reducedMotion=false}={}){
 const root=new THREE.Group();root.name='ecruteak-native-maple-and-towers';
 const scenicKit=createScenicKit(THREE);let scenicContext=null;
 const facilityMarkers=createFacilityMarkers(THREE,{region:'ecruteak'});
 const outdoor=new THREE.Group();outdoor.name='exterior';root.add(outdoor);const roomGroups=new Map();
 const waterMaterials=[],resources=new Set(),materials=new Map(),batches=new Map(),lamps=[],windowMaterials=[],canopyMaterials=[],waterDetails=[],fallingLeaves=[],hangingBells=[],featherMaterials=[];
 const focusUniform={value:new THREE.Vector2()},fadeUniform={value:0};
 const structures=new Map([...buildings,...towers].map(b=>[b.id,{...b,opacity:1,materials:[]} ]));let structureContext=null;
 function structureMaterial(color,extra={}){if(!structureContext)return mat(color,extra);const m=cloneSurface(mat(color,extra));resources.add(m);structures.get(structureContext).materials.push(m);return m;}
 const geo=g=>{resources.add(g);return g;};
 const mat=(color,extra={})=>{const role=extra.role||'plain',key=color+'-'+role+JSON.stringify(extra);if(!materials.has(key)){const m=createJohtoMaterial(THREE,{color,region:'ecruteak',role,roughness:.87,...extra});materials.set(key,m);if(role==='water')waterMaterials.push(m);}return materials.get(key);};
 const cloneSurface=m=>{const clone=m.clone();clone.onBeforeCompile=m.onBeforeCompile;clone.customProgramCacheKey=m.customProgramCacheKey;if(m.userData.johtoTime)clone.userData.johtoTime=m.userData.johtoTime;return clone;};
 const cube=geo(new THREE.BoxGeometry(1,1,1)),ball=geo(new THREE.IcosahedronGeometry(1,1)),round=geo(new THREE.SphereGeometry(1,12,8)),cylinder=geo(new THREE.CylinderGeometry(1,1,1,12)),cone=geo(new THREE.ConeGeometry(1,1,8));
 const dummy=new THREE.Object3D();
 function batch(g,color,x,y,z,sx=1,sy=1,sz=1,rx=0,ry=0,rz=0,canopy=false,role='plain'){role=role==='plain'&&g.userData.scenicType==='cover'?'foliage':role;const key=g.uuid+'-'+(scenicContext?.kind==='building'?scenicContext.id:'')+'-'+role+'-'+color+'-'+canopy+'-'+(structureContext||'');if(!batches.has(key))batches.set(key,{g,color,role,canopy,structure:structureContext,items:[]});batches.get(key).items.push({x,y,z,sx,sy,sz,rx,ry,rz,scenic:scenicContext||(g.userData.scenicType==='cover'?{kind:'cover',id:'cover',x,y,z,scale:sy,rotation:ry,collisionRadius:0,slot:'cover',layer:'body'}:null)});}
 function mesh(g,color,x,y,z,sx=1,sy=1,sz=1,parent=outdoor,extra={}){const m=new THREE.Mesh(g,structureMaterial(color,extra));m.position.set(x,y,z);m.scale.set(sx,sy,sz);m.castShadow=true;m.receiveShadow=extra.role!=='water';parent.add(m);return m;}
 const box=(x,y,z,w,h,d,c,ry=0,role='plain')=>batch(cube,c,x,y,z,w,h,d,0,ry,0,false,role);
 const sph=(x,y,z,r,c,sx=1,sy=1,sz=1,canopy=false,role='plain')=>batch(ball,c,x,y,z,r*sx,r*sy,r*sz,0,0,0,canopy,role);
 const cyl=(x,y,z,r,h,c,role='plain')=>batch(cylinder,c,x,y,z,r,h,r,0,0,0,false,role);
 const rng=(()=>{let n=4046810;return()=>{n=(n*1664525+1013904223)>>>0;return n/4294967296;};})();
 function emitScenic(template,{kind,id,x,y,z,scale=1,rotation=0,palette={},collisionRadius=0}){
  const previous=scenicContext,colors={...{bark:0x71634b,wood:0x907650,leaf:0x5e7b45,stone:0x8c9380,moss:0x637342,wall:0xd6cfb0,trim:0xb5a17d,glass:0x7eaaa6,roof:0x68847b,dark:0x484f3c,metal:0x6a7569},...palette};
  for(const part of template.parts){
   scenicContext={kind,id,x,y,z,scale,rotation,collisionRadius:collisionRadius*scale,templateBounds:template.bounds,spec:template.spec,slot:part.slot,layer:part.layer};
   const color=new THREE.Color(colors[part.slot]??colors[part.role]??0xabb18f).multiplyScalar(part.tone??1).getHex();
    batch(part.geometry,color,x,y,z,scale,scale,scale,0,rotation,0,Boolean(part.canopy),part.role); 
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

 function ribbon(points,width,color,offset=.035,role='path'){const curve=new THREE.CatmullRomCurve3(points.map(([x,z])=>new THREE.Vector3(x,0,z)),false,'catmullrom',.3),steps=Math.max(32,Math.ceil(curve.getLength()*1.5)),across=4,p=[],idx=[],uv=[];for(let i=0;i<=steps;i++){const t=i/steps,q=curve.getPoint(t),d=curve.getTangent(t),l=Math.hypot(d.x,d.z)||1;for(let k=0;k<=across;k++){const side=(k/across-.5)*width,x=q.x-d.z/l*side,z=q.z+d.x/l*side;p.push(x,heightAt(x,z)+offset+.05,z);uv.push(k/across,t*curve.getLength());}if(i<steps)for(let k=0;k<across;k++){const n=i*(across+1)+k;idx.push(n,n+1,n+across+1,n+1,n+across+2,n+across+1);}}const g=geo(new THREE.BufferGeometry());g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();const m=mesh(g,color,0,0,0,1,1,1,outdoor,{side:THREE.DoubleSide,role});m.castShadow=false;return m;}
 function surface(points,color,offset=.025,role='plain'){
  const xs=points.map(p=>p[0]),zs=points.map(p=>p[1]),minX=Math.min(...xs),maxX=Math.max(...xs),minZ=Math.min(...zs),maxZ=Math.max(...zs),vertices=[],indices=[],step=.7;
  const inside=(x,z)=>{let result=false;for(let i=0,j=points.length-1;i<points.length;j=i++){const a=points[i],b=points[j];if((a[1]>z)!==(b[1]>z)&&x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0])result=!result;}return result;};
  // Fine ground-following cells keep the plaza below its paths instead of crossing them.
  for(let x=minX;x<maxX;x+=step)for(let z=minZ;z<maxZ;z+=step){const xx=Math.min(x+step,maxX),zz=Math.min(z+step,maxZ);if(!inside((x+xx)/2,(z+zz)/2))continue;const n=vertices.length/3;for(const[qx,qz]of[[x,z],[xx,z],[x,zz],[xx,zz]])vertices.push(qx,heightAt(qx,qz)+offset+.015,qz);indices.push(n,n+2,n+1,n+1,n+2,n+3);}
  const g=geo(new THREE.BufferGeometry());g.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));g.setIndex(indices);g.computeVertexNormals();const m=mesh(g,color,0,0,0,1,1,1,outdoor,{side:THREE.DoubleSide,role});m.castShadow=false;return m;
 }
 // Autumn ground and winding reference roads extend beyond the walkable map.
 const positions=[],colors=[],indices=[],nx=192,nz=152;
 for(let ix=0;ix<=nx;ix++){const x=-125+ix*250/nx;for(let iz=0;iz<=nz;iz++){const z=-100+iz*200/nz,h=heightAt(x,z),v=Math.sin(x*.33+Math.cos(z*.19))*Math.sin(z*.29)*.023,col=new THREE.Color(0x84815c).lerp(new THREE.Color(0x8d7d59),Math.max(0,Math.min(.25,(-x-13)/100)));col.offsetHSL(v*.4,0,v);positions.push(x,h,z);colors.push(col.r,col.g,col.b);if(ix<nx&&iz<nz){const a=ix*(nz+1)+iz,b=a+nz+1;indices.push(a,a+1,b,b,a+1,b+1);}}}
 const terrain=geo(new THREE.BufferGeometry());terrain.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));terrain.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));terrain.setIndex(indices);terrain.computeVertexNormals();const ground=mesh(terrain,0xffffff,0,0,0,1,1,1,outdoor,{vertexColors:true,role:'ground'});ground.castShadow=false;
 surface([[-45,17],[-34,12],[-17,19],[-4,27],[0,40],[-17,45],[-42,42]],0xaaa082,.03,'courtyard');
 for(const path of paths){ribbon(path.points,path.width+.6,0x929b72,.025,'verge');ribbon(path.points,path.width,0xd0c0a0,.048);}
 for(const path of[{width:4,points:[[-30,58],[-29,72],[-35,85]]},{width:3.3,points:[[64,57],[72,70],[86,84]]},{width:3.5,points:[[-73,3],[-88,6],[-106,4]]},{width:3.5,points:[[73,-2],[89,-6],[109,-3]]}]){ribbon(path.points,path.width+.5,0x929b72,.027,'verge');ribbon(path.points,path.width,0xd0c0a0,.048);}
 function roof(x,y,z,w,d,h,color,parent=outdoor){const g=geo(new THREE.BufferGeometry());g.setAttribute('position',new THREE.Float32BufferAttribute([-w/2,0,-d/2,w/2,0,-d/2,0,h,-d/2,-w/2,0,d/2,w/2,0,d/2,0,h,d/2],3));g.setIndex([0,1,2,3,5,4,0,2,5,0,5,3,1,4,5,1,5,2]);g.computeVertexNormals();mesh(g,color,x,y,z,1,1,1,parent,{role:'roof',side:THREE.DoubleSide});}
 // Traditional houses occupy one small southern clearing.
 for(const b of buildings){structureContext=b.id;const y=heightAt(b.x,b.z),front=1;const model=scenicKit.building({kind:b.kind,region:'ecruteak',seed:buildingVisualSeed(b.id),width:b.w,depth:b.d,wallHeight:b.h+.3,roofHeight:1.85,roofStyle:'gable',wallStyle:'plaster',eave:.6,front,porchDepth:0,footDepth:.2});emitScenic(model,{kind:'building',id:b.id,x:b.x,y,z:b.z,rotation:0,palette:buildingPalette(b.kind,'ecruteak',buildingVisualSeed(b.id)),collisionRadius:0});box(b.x,y+.38,b.z+b.d/2+.55,2.4,.2,1,0xc0c3a8);const emblemFace=b.z+front*(b.d/2+.05);structureContext=null;}
 // The burned shell is low and open; the bell tower rises intact above the maple canopy.
 structureContext='burned';const burned=towers[0],by=heightAt(burned.x,burned.z);box(burned.x,by+.2,burned.z,14,.4,12,0x93998b);box(burned.x,by+2.7,burned.z-4.8,12,5,.8,0x706b60);for(const dx of[-5.5,5.5]){box(burned.x+dx,by+3.2,burned.z,.65,6.1,9.7,0x675f52);box(burned.x+dx,by+7.2,burned.z,.55,2.5,.6,0x62594d);}for(const dx of[-4.6,-2.6,2.6,4.6])box(burned.x+dx,by+2.4,burned.z+5,.5,4.8,.5,0x756b57);box(burned.x,by+2.3,burned.z+5.03,3.1,4.4,.1,0x3b4139);box(burned.x,by+4.9,burned.z+4.9,11.3,.45,.8,0x70644f);roof(burned.x-3.2,by+5.4,burned.z-1.8,5.5,7.5,1.6,0x67665b);roof(burned.x+4.1,by+4.8,burned.z+1.4,3.6,5.7,.7,0x6a6659);for(let k=0;k<13;k++)box(burned.x-5+rng()*10,by+.45,burned.z-4+rng()*8,1.4,.25,.35,0x6c6657,rng()*2.5);box(burned.x,by+.28,burned.z+6,3.9,.2,1.3,0xb4b69c);
 function tierRoof(x,y,z,w,d,h,color){const v=[-w/2,0,-d/2,w/2,0,-d/2,w/2,0,d/2,-w/2,0,d/2,-w*.16,h,-d*.12,w*.16,h,-d*.12,w*.16,h,d*.12,-w*.16,h,d*.12],g=geo(new THREE.BufferGeometry());g.setAttribute('position',new THREE.Float32BufferAttribute(v,3));g.setIndex([0,4,5,0,5,1,1,5,6,1,6,2,2,6,7,2,7,3,3,7,4,3,4,0,4,7,6,4,6,5]);g.computeVertexNormals();mesh(g,color,x,y,z,1,1,1,outdoor,{side:THREE.DoubleSide});box(x,y-.1,z,w+.25,.2,d+.25,0x716d60);}
 structureContext='bell';const bell=towers[1],bellY=heightAt(bell.x,bell.z);box(bell.x,bellY+.25,bell.z,13,.5,11,0xa6ad98);
 for(const[i,f]of[{y:.55,w:12,d:10,h:4.4},{y:6.6,w:9.5,d:8.3,h:3.7},{y:11.9,w:7.6,d:6.7,h:3.2},{y:16.7,w:5.8,d:5.2,h:2.7}].entries()){box(bell.x,bellY+f.y+f.h/2,bell.z,f.w,f.h,f.d,0xc7bd9e);for(const dx of[-f.w/2+.3,f.w/2-.3])for(const dz of[-f.d/2+.25,f.d/2-.25])box(bell.x+dx,bellY+f.y+f.h/2,bell.z+dz,.34,f.h,.34,0x8c7c61);for(const dx of[-f.w*.28,0,f.w*.28])box(bell.x+dx,bellY+f.y+f.h*.55,bell.z+f.d/2+.03,.1,f.h*.65,.13,0x94886b);tierRoof(bell.x,bellY+f.y+f.h,bell.z,f.w+2.4,f.d+2.3,1.65,[0x9f8a6e,0x988469,0x8d816b,0x87806a][i]);}cyl(bell.x,bellY+22.6,bell.z,.13,3.1,0xb1a178);sph(bell.x,bellY+24.35,bell.z,.35,0xcbb683);box(bell.x,bellY+2,bell.z+5.08,2.9,3.7,.15,0x625d4e);box(bell.x,bellY+.32,bell.z+6,4.8,.3,1.6,0xb9bba1);
 structureContext=null;
 // A quiet pond and scattered stone lanterns tie the inhabited and wooded spaces together.
 const shape=new THREE.Shape();for(let i=0;i<=72;i++){const a=i/72*6.28,x=pond.x+Math.cos(a)*pond.rx,z=pond.z+Math.sin(a)*pond.rz;i?shape.lineTo(x,-z):shape.moveTo(x,-z);}shape.closePath();const pondG=geo(new THREE.ShapeGeometry(shape));pondG.rotateX(-Math.PI/2);const water=mesh(pondG,0x4d796a,0,-.13,0,1,1,1,outdoor,{role:'water',roughness:.22,metalness:.13,side:THREE.DoubleSide});water.castShadow=false;for(let i=0;i<46;i++){const a=i/46*6.28,x=pond.x+Math.cos(a)*(pond.rx+.6),z=pond.z+Math.sin(a)*(pond.rz+.4);sph(x,heightAt(x,z)+.1,z,.25+rng()*.2,0xaab39a,1,.5,.9);}
 for(const[x,z]of[[-38,39],[-19,33],[34,-24],[44,-27],[-46,-23],[-38,-23],[9,11],[43,6]]){const y=heightAt(x,z);cyl(x,y+.7,z,.22,1.4,0xa4aa92);box(x,y+1.5,z,.65,.4,.65,0xb7b99c);const lamp=mesh(cube,0xe4d5a6,x,y+1.5,z,.38,.28,.38,outdoor,{emissive:0xc4a76b,emissiveIntensity:.1});lamps.push(lamp);box(x,y+1.9,z,.95,.16,.95,0xa8ac91);}
 // Broad, irregular maple crowns; nearby canopies soften only while walking outdoors.
 const foliage=[0x8b5337,0xa66d38,0xb5904c,0x7e4937,0x947548,0x596a42],visualTrees=[...trees];for(let i=0;i<570;i++){const x=-106+rng()*212,z=-83+rng()*166;if(Math.abs(x)<76&&Math.abs(z)<61)continue;if((z>53&&(Math.abs(x+30)<6||Math.abs(x-(64+(z-57)*.7))<6))||(Math.abs(z-3)<7&&Math.abs(x)>70))continue;if(visualTrees.some(t=>Math.hypot(x-t.x,z-t.z)<3.3))continue;visualTrees.push({x,z,scale:.95+rng()*.47,tint:Math.floor(rng()*6),angle:rng()*6.28});}
 for(const [index,t] of visualTrees.entries()){const y=heightAt(t.x,t.z),kind=t.kind==='fir'?'fir':t.kind==='old'?'old':'broadleaf';const treeHeight=6.3,treeWidth=5.35,treeDepth=4.6;const model=scenicKit.tree({kind,seed:index%4,height:treeHeight,width:treeWidth,depth:treeDepth,trunkRadius:0.38,lowWoodHeight:2.7});emitScenic(model,{kind:'tree',id:'tree-'+index,x:t.x,y,z:t.z,scale:t.scale,rotation:t.angle,palette:{bark:0x6a5741,leaf:foliage[t.tint%foliage.length]},collisionRadius:0.38});}
 function crownMaterial(color,vertexColors=false){const m=createJohtoMaterial(THREE,{color,region:'ecruteak',role:'foliage',vertexColors,roughness:.95,transparent:true,depthWrite:false});const surfaceCompile=m.onBeforeCompile,surfaceKey=m.customProgramCacheKey();m.onBeforeCompile=shader=>{surfaceCompile.call(m,shader);shader.uniforms.mapleFocus=focusUniform;shader.uniforms.mapleWalking=fadeUniform;shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nuniform vec2 mapleFocus; uniform float mapleWalking; varying float mapleVisibility;').replace('#include <project_vertex>','vec4 mapleWorld = modelMatrix * instanceMatrix * vec4(transformed,1.0);\nmapleVisibility=mix(1.0,mix(.18,1.0,smoothstep(4.0,11.0,distance(mapleWorld.xz,mapleFocus))),mapleWalking);\n#include <project_vertex>');shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nvarying float mapleVisibility;').replace('#include <dithering_fragment>','#include <dithering_fragment>\ngl_FragColor.a*=mapleVisibility;');};m.customProgramCacheKey=()=>surfaceKey+'-ecruteak-maple-fade';resources.add(m);return m;}
 for(const [index,r] of rocks.entries()){const model=scenicKit.rock({seed:index%4,radius:0.58,width:1.16,depth:1.16,height:0.841,groundDepth:.2});emitScenic(model,{kind:'rock',id:'rock-'+index,x:r.x,y:heightAt(r.x,r.z),z:r.z,scale:r.scale,rotation:r.angle,palette:{stone:0x8e9888,moss:0x647b48},collisionRadius:0.58});}
 const blade=scenicKit.cover({kind:'grass',seed:0,width:0.2,height:0.5,depth:0.2,centered:false}).parts[0].geometry;for(let i=0;i<3900;i++){const x=-72+rng()*144,z=-57+rng()*114;if(waterAt(x,z,.5)||pathDistance(x,z)<.55||!isAreaWalkable(x,z,.16))continue;const y=heightAt(x,z),s=.45+rng()*.65;batch(blade,[0x6f7c49,0x879052,0x6c7045][i%3],x,y+.02,z,s,s,s,0,rng()*6.28);if(i%3===0)batch(cube,[0xc0a070,0xb58d67,0xa17957][i%3],x,y+.03,z,.14,.02,.1,0,rng()*6.28);}
 const leafGeo=geo(new THREE.PlaneGeometry(.28,.16));for(let i=0;i<24;i++){const x=-17+rng()*65,z=-39+rng()*55,y=heightAt(x,z)+1+rng()*4;const leaf=mesh(leafGeo,[0xc4a574,0xaf835c,0xc3a66d][i%3],x,y,z,1,1,1,outdoor,{side:THREE.DoubleSide,transparent:true,opacity:.7,depthWrite:false});leaf.castShadow=false;fallingLeaves.push({mesh:leaf,x,y,z,phase:rng()*6.28});}
 for(const b of batches.values()){const inst=new THREE.InstancedMesh(b.g,b.canopy?crownMaterial(b.color,Boolean(b.g.attributes.color)):(b.structure?(structureContext=b.structure,structureMaterial(b.color,{role:b.role,vertexColors:Boolean(b.g.attributes.color),...(b.g.userData.scenicType==='building'&&b.g.userData.scenicSlot==='glass'?{roughness:.23,metalness:.12}:{}),...(b.g.userData.scenicSlot==='glass'?{emissive:0xffd19a,emissiveIntensity:.04}:{})})):mat(b.color,{role:b.role,vertexColors:Boolean(b.g.attributes.color),...(b.g.userData.scenicType==='building'&&b.g.userData.scenicSlot==='glass'?{roughness:.23,metalness:.12}:{}),...(b.g.userData.scenicSlot==='glass'?{emissive:0xffd19a,emissiveIntensity:.04}:{})})),b.items.length);let i=0;for(const t of b.items){dummy.position.set(t.x,t.y,t.z);dummy.rotation.set(t.rx,t.ry,t.rz);dummy.scale.set(t.sx,t.sy,t.sz);dummy.updateMatrix();inst.setMatrixAt(i++,dummy.matrix);}scenicMetadata(inst,b);if(b.g.userData.scenicSlot==='glass')windowMaterials.push(inst.material);inst.castShadow=b.g.userData.scenicType!=='cover';inst.receiveShadow=true;outdoor.add(inst);}
 structureContext=null;
 // Native cutaway rooms are allocated once and switched without changing shared Pokémon assets.
 function buildRoom(id){
  const room=INTERIORS[id],group=new THREE.Group();group.name=id;group.visible=false;root.add(group);roomGroups.set(id,group);const ib=new Map();
  function part(g,color,x,y,z,sx=1,sy=1,sz=1,rx=0,ry=0,rz=0){const key=g.uuid+'-'+color;if(!ib.has(key))ib.set(key,{g,color,items:[]});ib.get(key).items.push({x,y,z,sx,sy,sz,rx,ry,rz});}
  const qbox=(x,y,z,w,h,d,c,ry=0)=>part(cube,c,x,y,z,w,h,d,0,ry),qcyl=(x,y,z,r,h,c)=>part(cylinder,c,x,y,z,r,h,r);
  const burn=id==='burned',wood=burn?0x736d5d:0xb5a07b,beam=burn?0x5e584c:0x8e7e62,b=room.bounds;
  let column=0;
  for(let x=b.minX+.53;x<b.maxX;x+=1.1,column++){
   let spans=[[b.minZ+.08,b.maxZ-.08]];
   if(room.hole){const dx=(x-room.hole.x)/(room.hole.rx+.45);if(Math.abs(dx)<1){const half=(room.hole.rz+.4)*Math.sqrt(1-dx*dx);spans=[[b.minZ+.08,room.hole.z-half],[room.hole.z+half,b.maxZ-.08]];}}
   if(id==='bell-upper'&&Math.abs(x-7)<2.1)spans=[[b.minZ+.08,8.9]];
   for(const [start,end]of spans){let cursor=start;while(cursor<end-.1){const length=Math.min(3.9+(column%3)*.65,end-cursor),z=cursor+length/2,color=[wood,burn?0x81735e:0xbda986,wood][column%3];qbox(x,-.12,z,1.04,.22,Math.max(.08,length-.055),color);if(length>1.3&&column%3===0)qbox(x+.27,.002,z,.018,.008,length*.82,burn?0x6a6456:0xa99775);cursor+=length;}}
  }
  if(id==='bell-upper'){
   // The landing faces a real gap in the north parapet, with sky between the posts.
   const opening=4.8,sideWidth=(b.maxX-b.minX-opening)/2;
   for(const side of [-1,1])qbox(side*(opening+sideWidth)/2,1,b.minZ+.1,sideWidth,2,.45,0xd1c7a8);
  }else qbox(0,1,b.minZ+.1,b.maxX-b.minX,2,.45,burn?0x777468:0xd1c7a8);
  for(const x of[b.minX+.1,b.maxX-.1])qbox(x,.85,0,.4,1.7,b.maxZ-b.minZ,beam);
  for(const s of room.solids.filter(s=>s.radius)){qcyl(s.x,3.1,s.z,s.radius*.85,6.2,beam);qbox(s.x,6.2,s.z,1.3,.3,1.3,wood);}
  for(const z of[b.minZ+1,b.maxZ-1])qbox(0,5.8,z,b.maxX-b.minX-.8,.45,.5,beam);
  if(burn){
   qbox(1,-4.2,-2,13,.3,11,0x7c8376);for(let i=0;i<35;i++){const x=-5+rng()*12,z=-6+rng()*8;qbox(x,-3.95,z,.9,.12,.4,0x676b60,rng()*2);}
   qbox(-9,.5,0,5.5,.5,1,0x665e4d,.1);for(let i=0;i<75;i++){const x=-14+rng()*28,z=-12+rng()*24;if(room.hole&&((x-room.hole.x)/(room.hole.rx+1))**2+((z-room.hole.z)/(room.hole.rz+1))**2<1)continue;qbox(x,.025,z,.25+rng()*.5,.025,.12+rng()*.3,0xa1a18d,rng()*6.28);}
   for(let i=0;i<7;i++)qbox(-12+i*3.8,5.5+(i%2)*.4,-5,.3,.4,10-i*.45,0x716654,i*.015);
   const traces=[{color:0xc3b784,points:[[-2.7,-3.93,-3.5],[-1.7,-3.93,-2.5],[-2.5,-3.93,-1.8],[-1.1,-3.93,-.5]]},{color:0xb98b70,points:[[1,-3.93,-3.3],[.1,-3.93,-1.7],[1.1,-3.93,-.8],[2,-3.93,-1.8],[1,-3.93,-3.3]]},{color:0x91b4ac,points:[[4,-3.93,-3],[3.3,-3.93,-1.7],[4,-3.93,-1],[4.7,-3.93,-1.7],[4,-3.93,-3]]}];
   for(const t of traces){const g=geo(new THREE.BufferGeometry().setFromPoints(t.points.map(p=>new THREE.Vector3(...p)))),m=new THREE.LineBasicMaterial({color:t.color,transparent:true,opacity:.6});resources.add(m);group.add(new THREE.Line(g,m));}
  }else{
   for(const x of(id==='bell-upper'?[-6,6]:[-6,0,6]))qbox(x,1.25,b.minZ+.35,.1,2.5,.2,beam);qbox(0,2.5,b.minZ+.3,12,.15,.2,beam);
   for(let i=0;i<6;i++){const z=id==='bell'?-8.7-i*.55:9.2+i*.25;qbox(id==='bell'?8:7,.12+i*.18,z,4.1,.24+i*.36,.6,0x9f8d6c);}
   if(id==='bell-upper'){
    for(const x of[-4.1,4.1])qbox(x,.4,-10.4,2.8,.7,1.1,0xb7aa84);
    qbox(0,.015,-10.5,4.8,.035,.75,0xb7aa84);
    for(const x of[-5.3,5.3])qbox(x,3.2,-11,.23,5.4,.23,beam);qbox(0,5.8,-11,11,.25,.3,beam);
    // The open frame reveals the scene's sky directly, without an opaque backdrop plane.
    for(const[x,y,z]of[[-8,4.7,-11.7],[8,4.7,-11.7],[-8,4.7,5.5],[8,4.7,5.5]]){const bellGroup=new THREE.Group();bellGroup.position.set(x,y,z);group.add(bellGroup);mesh(cone,0xb9a16b,0,-.2,0,.45,.6,.45,bellGroup,{roughness:.5,metalness:.2});mesh(cylinder,0xb4a16f,0,-.6,0,.42,.55,.42,bellGroup,{roughness:.5,metalness:.2});mesh(round,0x8b7b52,0,-1.02,0,.12,.12,.12,bellGroup);hangingBells.push(bellGroup);}
    const memory=room.points.find(p=>p.kind==='memory');
    const featherShape=new THREE.Shape();featherShape.moveTo(0,0);featherShape.quadraticCurveTo(.22,.55,0,1.2);featherShape.quadraticCurveTo(-.18,.6,0,0);const featherGeo=geo(new THREE.ShapeGeometry(featherShape));for(let i=0;i<7;i++){const feather=mesh(featherGeo,[0xc7a77f,0xc1b580,0xa7bea4,0xa5bdc5,0xb2a7c0,0xc3a6a8,0xc8b385][i],memory.x+(i-3)*.50,1.15+(i%3)*.30,memory.z-1.5,.8,.8,.8,group,{transparent:true,opacity:.22,side:THREE.DoubleSide,depthWrite:false});feather.rotation.z=(i-3)*.11;feather.castShadow=false;featherMaterials.push(feather.material);}
   }
  }
  for(const batch of ib.values()){const inst=new THREE.InstancedMesh(batch.g,mat(batch.color),batch.items.length);let i=0;for(const t of batch.items){dummy.position.set(t.x,t.y,t.z);dummy.rotation.set(t.rx,t.ry,t.rz);dummy.scale.set(t.sx,t.sy,t.sz);dummy.updateMatrix();inst.setMatrixAt(i++,dummy.matrix);}inst.castShadow=true;inst.receiveShadow=true;group.add(inst);}
 }
 for(const id of Object.keys(INTERIORS))buildRoom(id);
 const understory=createUnderstory(THREE,{region:'ecruteak'});outdoor.add(understory.root);outdoor.add(facilityMarkers.root);
 let disposed=false,currentSpace='field';
 return{root,layout,get space(){return currentSpace;},get occlusion(){return [...structures.values()].map(b=>({id:b.id,opacity:b.opacity}));},updateOcclusion(player,camera,dt){updateScenicSight(player,camera);
  const walking=currentSpace==='field';focusUniform.value.set(player.x,player.z);fadeUniform.value=walking?1:0;
  const px=player.x,pz=player.z,dx=camera.position.x-px,dz=camera.position.z-pz,len=dx*dx+dz*dz||1;
  for(const b of structures.values()){const t=Math.max(0,Math.min(1,((b.x-px)*dx+(b.z-pz)*dz)/len)),rx=px+dx*t,rz=pz+dz*t,behind=t>.005&&t<.95&&Math.abs(rx-b.x)<b.w*.65+1.5&&Math.abs(rz-b.z)<b.d*.65+1.5,near=Math.abs(px-b.x)<b.w*.55+2.5&&Math.abs(pz-b.z)<b.d*.55+2.5,target=walking&&(behind||near)?.19:1;b.opacity+= (target-b.opacity)*(1-Math.exp(-Math.max(0,dt)*10));if(Math.abs(b.opacity-target)<.002)b.opacity=target;for(const m of b.materials){const transparent=b.opacity<.997;if(m.transparent!==transparent){m.transparent=transparent;m.needsUpdate=true;}m.opacity=b.opacity;m.depthWrite=!transparent;}}
 },setReducedMotion(value){reducedMotion=Boolean(value);},setSpace(space){currentSpace=space;outdoor.visible=space==='field';for(const[id,group]of roomGroups)group.visible=id===space;},setMemoryStrength(value=0){for(const m of featherMaterials)m.opacity=.22+Math.max(0,value)*.45;},setActorPosition(x,z,walking){focusUniform.value.set(x,z);fadeUniform.value=walking?1:0;},setTimeOfDay(value){facilityMarkers.setTimeOfDay(value);for(const m of waterMaterials)if(m.userData.johtoWaterLight)m.userData.johtoWaterLight.value=value==='night'?.38:1;for(const lamp of lamps)lamp.material.emissiveIntensity=value==='night'?.8:.1;},tick(dt,time){if(disposed)return;for(const material of waterMaterials)if(material.userData.johtoTime)material.userData.johtoTime.value=reducedMotion?0:time;if(disposed||reducedMotion)return;if(currentSpace==='field')for(const l of fallingLeaves){l.mesh.position.set(l.x+Math.sin(time*.25+l.phase)*.4,l.y+Math.sin(time*.4+l.phase)*.35,l.z+Math.cos(time*.2+l.phase)*.4);l.mesh.rotation.set(.5,time*.12+l.phase,.2);}if(currentSpace==='bell-upper')for(const[ i,bell]of hangingBells.entries())bell.rotation.z=Math.sin(time*.6+i)*.025;},dispose(){if(disposed)return;disposed=true;facilityMarkers.dispose();understory.dispose();root.removeFromParent();root.traverse(o=>{if(o.isInstancedMesh)o.dispose();});scenicKit.dispose();for(const r of resources)r.dispose();for(const m of materials.values())m.dispose();root.clear();}};
}
