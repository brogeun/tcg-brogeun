import {buildingPalette} from './building-palettes.mjs';
import {createFacilityMarkers,buildingVisualSeed} from './facility-markers.mjs';
import {createUnderstory} from './understory.mjs';
import {createScenicKit} from './scenic-kit.mjs';
import {createJohtoMaterial} from './surface-materials.mjs';
import {VIOLET_LAYOUT as layout,paths,buildings,trees,rocks,ruinsPillars,lake,pond,heightAt,pathDistance,waterAt,onBridge,onIsland,isVioletWalkable as isAreaWalkable} from './violet-layout.mjs';

// Disposable native scenery. Creature models are loaded by preview.mjs from local resources.
export function createVioletWorld(THREE,{reducedMotion:initialReducedMotion=false}={}){
 const root=new THREE.Group();root.name='violet-lake-and-ruins-composition';
 const scenicKit=createScenicKit(THREE);let scenicContext=null;
 const facilityMarkers=createFacilityMarkers(THREE,{region:'violet'});
 const buildingGlassColors=new Set(buildings.map(b=>buildingPalette(b.kind,'violet',buildingVisualSeed(b.id)).glass));
 const waterMaterials=[],resources=new Set(),materials=new Map(),batches=new Map(),lamps=[],ripples=[],motes=[],roofOccluders=[];
 let reducedMotion=Boolean(initialReducedMotion);
 const C={grass:0x727f58,wood:0x8e7a64,cream:0xe8e1cd,stone:0xb5bab0,stoneDark:0x8c9b95,path:0xdad3b8,water:0x398d91,roof:0x827b99};
 const geo=g=>{resources.add(g);return g;};
 const mat=(color,extra={})=>{const role=extra.role||'plain',key=color+'-'+role+JSON.stringify(extra);if(!materials.has(key)){const m=createJohtoMaterial(THREE,{color,region:'violet',role,roughness:.9,...extra});materials.set(key,m);if(role==='water')waterMaterials.push(m);}return materials.get(key);};
 const cloneSurface=m=>{const clone=m.clone();clone.onBeforeCompile=m.onBeforeCompile;clone.customProgramCacheKey=m.customProgramCacheKey;if(m.userData.johtoTime)clone.userData.johtoTime=m.userData.johtoTime;return clone;};
 const cube=geo(new THREE.BoxGeometry(1,1,1)),ball=geo(new THREE.IcosahedronGeometry(1,1)),round=geo(new THREE.SphereGeometry(1,12,8)),cylinder=geo(new THREE.CylinderGeometry(1,1,1,10)),cone=geo(new THREE.ConeGeometry(1,1,8));
 const dummy=new THREE.Object3D();
 function batch(g,color,x,y,z,sx=1,sy=1,sz=1,rx=0,ry=0,rz=0,role='plain'){role=role==='plain'&&g.userData.scenicType==='cover'?'foliage':role;const key=g.uuid+'-'+(scenicContext?.kind==='building'?scenicContext.id:'')+'-'+role+'-'+color;if(!batches.has(key))batches.set(key,{g,color,role,items:[]});batches.get(key).items.push({x,y,z,sx,sy,sz,rx,ry,rz,scenic:scenicContext||(g.userData.scenicType==='cover'?{kind:'cover',id:'cover',x,y,z,scale:sy,rotation:ry,collisionRadius:0,slot:'cover',layer:'body'}:null)});}
 function mesh(g,color,x,y,z,sx=1,sy=1,sz=1,parent=root,extra={}){const m=new THREE.Mesh(g,mat(color,extra));m.position.set(x,y,z);m.scale.set(sx,sy,sz);m.castShadow=true;m.receiveShadow=extra.role!=='water';parent.add(m);return m;}
 const box=(x,y,z,w,h,d,c,ry=0,role='plain')=>batch(cube,c,x,y,z,w,h,d,0,ry,0,role);
 const sph=(x,y,z,r,c,sx=1,sy=1,sz=1,role='plain')=>batch(ball,c,x,y,z,r*sx,r*sy,r*sz,0,0,0,role);
 const cyl=(x,y,z,r,h,c,role='plain')=>batch(cylinder,c,x,y,z,r,h,r,0,0,0,role);
 const rng=(()=>{let n=818021;return()=>{n=(n*1664525+1013904223)>>>0;return n/4294967296;};})();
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

 function ribbon(points,width,color,offset=.04,role='path'){
  const curve=new THREE.CatmullRomCurve3(points.map(([x,z])=>new THREE.Vector3(x,0,z)),false,'catmullrom',.3),steps=Math.max(32,Math.ceil(curve.getLength()/1)),pos=[],idx=[],uv=[];
  for(let i=0;i<=steps;i++){const t=i/steps,p=curve.getPoint(t),d=curve.getTangent(t),length=Math.hypot(d.x,d.z)||1;for(const side of[-1,1]){const x=p.x-side*d.z/length*width/2,z=p.z+side*d.x/length*width/2;pos.push(x,heightAt(x,z)+offset,z);uv.push((side+1)/2,t*curve.getLength());}if(i<steps){const n=i*2;idx.push(n,n+1,n+2,n+1,n+3,n+2);}}
  const g=geo(new THREE.BufferGeometry());g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();const m=mesh(g,color,0,0,0,1,1,1,root,{side:THREE.DoubleSide,role});m.castShadow=false;return m;
 }
 function surface(points,color,offset=.04,role='plain'){const shape=new THREE.Shape();points.forEach(([x,z],i)=>i?shape.lineTo(x,-z):shape.moveTo(x,-z));shape.closePath();const g=geo(new THREE.ShapeGeometry(shape));const p=g.attributes.position;for(let i=0;i<p.count;i++){const x=p.getX(i),z=-p.getY(i);p.setXYZ(i,x,heightAt(x,z)+offset,z);}g.computeVertexNormals();return mesh(g,color,0,0,0,1,1,1,root,{side:THREE.DoubleSide,role});}
 // A rolling grassy ground, with damp hollows shaped into both bodies of water.
 const pos=[],colors=[],indices=[],nx=208,nz=156;
 // The visible landscape continues outside the playable bounds; there is no exposed square slab.
 for(let ix=0;ix<=nx;ix++){const x=-130+ix*260/nx;for(let iz=0;iz<=nz;iz++){const z=-100+iz*200/nz,h=heightAt(x,z),v=Math.sin(x*.41+Math.cos(z*.18))*Math.sin(z*.37)*.025;const c=new THREE.Color(C.grass).lerp(new THREE.Color(0x5a6b4d),Math.max(0,Math.min(.7,(-z-33)/65)));if(x<-23&&z>9)c.lerp(new THREE.Color(0x8d9370),.2);c.offsetHSL(v*.3,0,v);pos.push(x,h,z);colors.push(c.r,c.g,c.b);if(ix<nx&&iz<nz){const a=ix*(nz+1)+iz,b=a+nz+1;indices.push(a,a+1,b,b,a+1,b+1);}}}
 const ground=geo(new THREE.BufferGeometry());ground.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));ground.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));ground.setIndex(indices);ground.computeVertexNormals();const groundMesh=mesh(ground,0xffffff,0,0,0,1,1,1,root,{vertexColors:true,role:'ground'});groundMesh.castShadow=false;
 for(const p of paths){ribbon(p.points,p.width+.6,0x94a67b,.026,'verge');ribbon(p.points,p.width,C.path,.047);}
 for(const p of [{width:3.9,points:[[66,50],[75,60],[90,70],[108,82]]},{width:2.5,points:[[-65,-45],[-77,-52],[-91,-62],[-109,-73]]}]){ribbon(p.points,p.width+.5,0x94a67b,.027,'verge');ribbon(p.points,p.width,C.path,.05);}
 surface([[21,-1],[44,-5],[55,-3],[58,11],[54,23],[39,23],[24,14]],0xaaa38a,.03,'courtyard');
 for(const p of paths.filter(p=>['arrival','village','town-center','town-shop','town-house'].includes(p.id)))ribbon(p.points,p.width,C.path,.065);
 // A broad turquoise lake, brighter shallows, and a reed-filled companion pond.
 for(const [j,p] of [lake,pond].entries()){
  const shape=new THREE.Shape();for(let k=0;k<=96;k++){const a=k/96*Math.PI*2,r=1+.012*Math.sin(a*7);const x=p.x+Math.cos(a)*p.rx*r,z=p.z+Math.sin(a)*p.rz*r;k?shape.lineTo(x,-z):shape.moveTo(x,-z);}shape.closePath();const g=geo(new THREE.ShapeGeometry(shape));g.rotateX(-Math.PI/2);const water=mesh(g,j?0x487d70:0x3f7a76,0,-.25,0,1,1,1,root,{role:'water',roughness:.3,metalness:.12,side:THREE.DoubleSide});water.castShadow=false;
  const lines=[];for(let k=0;k<100;k++){const a=rng()*6.28,r=Math.sqrt(rng())*.89,x=p.x+Math.cos(a)*p.rx*r,z=p.z+Math.sin(a)*p.rz*r;if(onIsland(x,z,-1)||onBridge(x,z,-1))continue;const length=.3+rng()*1.3;lines.push(x,-.20,z,x+length,-.20,z+.02);}const lg=geo(new THREE.BufferGeometry());lg.setAttribute('position',new THREE.Float32BufferAttribute(lines,3));const lm=new THREE.LineBasicMaterial({color:0xc6e4cf,transparent:true,opacity:.32});resources.add(lm);const oldGlints=new THREE.LineSegments(lg,lm);oldGlints.visible=false;root.add(oldGlints);
  for(let k=0;k<(j?55:80);k++){const a=k/(j?55:80)*6.28,x=p.x+Math.cos(a)*(p.rx+.7),z=p.z+Math.sin(a)*(p.rz+.5);if(onIsland(x,z,-2)||onBridge(x,z,-3)||pathDistance(x,z)<1)continue;sph(x,heightAt(x,z)+.16,z,.25+rng()*.3,[0xb8c3af,0xd2d5b8,0x94aaa0][k%3],1,.55,.9);}
 }
 for(let i=0;i<185;i++){const a=rng()*6.28,p=i<135?pond:lake,x=p.x+Math.cos(a)*(p.rx+.28+rng()*.65),z=p.z+Math.sin(a)*(p.rz+.25+rng()*.4);if(pathDistance(x,z)<.8||onBridge(x,z,-2)||onIsland(x,z,-2))continue;const h=.4+rng()*.7,y=heightAt(x,z);cyl(x,y+h/2,z,.035,h,0x6b9561);if(i%3===0)cyl(x,y+h+.1,z,.065,.26,0x8c7755);}
 // The lake's island and long pale stone bridge create a clear northward sightline.
 box(6,.24,-42,19.6,.62,17.7,0xa9b8a8);box(6,.59,-42,18.5,.17,16.6,0xd0d4bb);
 box(6,.31,-22,5.1,.5,27,0xaeb9b0);box(6,.61,-22,4.8,.13,27.2,0xd8d8c5);
 for(let z=-34;z<=-9;z+=1.65){box(6,.69,z,4.65,.055,.9,z%3?0xc8ccba:0xdce0cc);for(const x of[3.7,8.3]){cyl(x,1.18,z,.12,1.0,0xb4baad);sph(x,1.76,z,.17,0xd8d8c3);}}
 for(const x of[3.7,8.3])for(const y of[1.0,1.5])box(x,y,-22,.1,.1,26.4,0xa4afa3);
 // Three floors, layered eaves, timber lattices and a real bell under the highest roof.
 function hippedRoof(x,y,z,w,d,h,color){const verts=[-w/2,0,-d/2,w/2,0,-d/2,w/2,0,d/2,-w/2,0,d/2,-w*.15,h,-d*.12,w*.15,h,-d*.12,w*.15,h,d*.12,-w*.15,h,d*.12];const idx=[0,4,5,0,5,1,1,5,6,1,6,2,2,6,7,2,7,3,3,7,4,3,4,0,4,7,6,4,6,5];const g=geo(new THREE.BufferGeometry());g.setAttribute('position',new THREE.Float32BufferAttribute(verts,3));g.setIndex(idx);g.computeVertexNormals();mesh(g,color,x,y,z,1,1,1,root,{role:'roof',side:THREE.DoubleSide});box(x,y-.12,z,w+.35,.22,d+.35,0x6b677c,0,'roof');for(const zz of[-d/2,d/2])box(x,y+.02,z+zz,w,.11,.16,0xa69bb9,0,'roof');}
 for(const [i,f]of [{y:.8,w:11.5,d:10.5,h:5},{y:7.4,w:8.7,d:8,h:4},{y:13,w:6.4,d:5.8,h:3.4}].entries()){
  box(6,f.y+f.h/2,-42,f.w,f.h,f.d,0xe0dfcd);box(6,f.y+.18,-42,f.w+.5,.35,f.d+.5,0xaaa99b);
  for(const dx of[-f.w/2+.25,f.w/2-.25])for(const dz of[-f.d/2+.25,f.d/2-.25])box(6+dx,f.y+f.h/2,-42+dz,.35,f.h,.35,0x736a65);
  for(const dz of[-f.d/2-.035,f.d/2+.035]){box(6,f.y+1.3,-42+dz,f.w,.15,.12,0x969087);for(let k=-2;k<=2;k++)box(6+k*f.w/6,f.y+f.h*.58,-42+dz,.1,f.h*.68,.12,0x968b81);}
  hippedRoof(6,f.y+f.h,-42,f.w+3.1,f.d+2.8,1.65,i===0?0x8c829e:i===1?0x837c99:0x79768e);
 }
 box(6,2,-36.69,2.5,2.8,.16,0x625c58);box(6,1.95,-36.58,.1,2.7,.18,0xc2af8e);box(6,.73,-35.8,4.4,.17,1.1,0xc4c8b7);
 const finial=mesh(geo(new THREE.ConeGeometry(.28,2.1,8)),0x9c9271,6,19.3,-42);cyl(6,17.75,-42,.4,.6,0xb0a178);sph(6,18.25,-42,.3,0xc4ba91);
 // The small village uses four buildings; the ground beyond belongs to the Pokémon.
 function house(b){const y=heightAt(b.x,b.z),front=b.kind==='shop'?-1:1;roofOccluders.push({id:b.id,x:b.x,z:b.z,w:b.w,d:b.d,top:y+b.h+2.5,opacity:1,meshes:[]});const model=scenicKit.building({kind:b.kind,region:'violet',seed:buildingVisualSeed(b.id),width:b.w,depth:b.d,wallHeight:b.h+.3,roofHeight:2.2,roofStyle:'gable',wallStyle:'plaster',eave:.6,front,porchDepth:0,footDepth:.2});emitScenic(model,{kind:'building',id:b.id,x:b.x,y,z:b.z,rotation:0,palette:buildingPalette(b.kind,'violet',buildingVisualSeed(b.id)),collisionRadius:0});box(b.x,y+.42,b.z+front*(b.d/2+.64),2.3,.25,1.1,0xcbd0b8);for(let k=0;k<4;k++)box(b.x+b.w/2+.65,y+.37,b.z-b.d/2+k*1.3,.55,.48,.72,0x7f9b65);const emblemFace=b.z+front*(b.d/2+.04);if(b.kind==='shop')facilityMarkers.add({id:b.id,kind:b.kind,x:b.x,y:y+b.h-.5,z:emblemFace+front*.645,front,width:2.1,height:.39});}
 for(const b of buildings)house(b);
 // Weathered stones of Alph: an open grassy court, six imperfect columns, and a half-buried gate.
 surface([[-53,12],[-38,8],[-23,16],[-21,30],[-34,39],[-50,33]],0xa5b091,.035);
 for(let i=0;i<65;i++){const x=-51+rng()*27,z=13+rng()*24;if(!isAreaWalkable(x,z,.2)||rng()>.65)continue;const y=heightAt(x,z);box(x,y+.09,z,.8+rng()*.9,.11,.65+rng()*.7,i%3?0xc2c7ae:0xaeb8a3,rng()*.3);}
 for(const p of ruinsPillars){const y=heightAt(p.x,p.z),w=.95;box(p.x,y+.22,p.z,2.1,.44,2.1,0xa6b19f,0,'stone');const column=mesh(cylinder,0xb3bca9,p.x,y+p.height/2+.25,p.z,w,p.height,w,root,{role:'stone'});column.rotation.z=p.lean;box(p.x+.1,y+p.height+.34,p.z,2.0,.3,1.8,0xc7ccb6,.05,'stone');for(let k=0;k<3;k++)box(p.x+.9,y+.9+k*.65,p.z,.035,.08,.6,0x8c9d90,0,'stone');}
 const gateY=heightAt(-43,14);for(const x of[-46.65,-39.35])box(x,gateY+2.2,13.7,3.7,4.4,3.8,0x9aa89a,0,'stone');box(-43,gateY+4.6,13.7,11.6,.6,4.3,0xb7bda7,0,'stone');box(-43,gateY+2,11.72,3.5,4,.12,0x253b34,0,'stone');box(-43,gateY+4.9,14,6.5,.17,3.6,0x8c9b8a,0,'stone');box(-43,gateY+.035,14.2,3.4,.11,4.0,0xb9bda6,0,'stone');
 for(const x of[-47.3,-38.7]){box(x,gateY+2,15.8,1.3,4,.6,0xb9c1ac,0,'stone');for(let k=0;k<4;k++)box(x,gateY+.65+k*.88,16.12,.75,.07,.04,0x86968a,0,'stone');}
 // Carved rings and chevrons are ancient stone decoration; actual Unown are separate local models.
 for(const [x,z] of[[-34,20],[-42,27],[-32,31]]){const y=heightAt(x,z)+.13;const ring=mesh(geo(new THREE.TorusGeometry(.65,.045,5,24)),0x7f9489,x,y,z);ring.rotation.x=-Math.PI/2;ring.castShadow=false;box(x,y,z,.11,.04,1.3,0x7f9489);}
 // A south-west cave and north-west signpost suggest later areas without teleporting.
 for(let i=0;i<16;i++){const a=(i/15)*Math.PI,x=-67+Math.cos(a)*5.5,y=1.1+Math.sin(a)*4.2,z=36;const m=mesh(ball,0x8d9e91,x,y,z,1.3,1.5,1.2);m.rotation.set(rng(),rng(),rng());}
 box(-67,1.9,36.6,5.8,3.7,.2,0x2e433b);ribbon([[-67,37],[-67,43]],3.2,0xaaaa90,.05);
 function sign(x,z,direction=1){const y=heightAt(x,z);cyl(x,y+1.25,z,.12,2.5,0x968470);box(x+direction*.4,y+2,z,2.8,.85,.18,0xd8d4bb);box(x+direction*1.8,y+2,z,.35,.35,.18,0xaab699,.65);}
 sign(64,47,-1);sign(-63,-43,1);sign(-60,40,-1);sign(14,-6,-1);
 // Forest silhouettes are irregular, with small shade clearings around the actual roaming actors.
 const leaf=[0x395f3e,0x426b40,0x517b43,0x31573d,0x5c7b48],visualTrees=[...trees];
 for(let i=0;i<570;i++){const x=-104+rng()*208,z=-78+rng()*156;if(Math.abs(x)<76&&Math.abs(z)<57)continue;if((x>65&&z>46&&Math.abs(z-(.65*x+9))<6)||(x<-63&&z<-43&&Math.abs(z-(.62*x-5))<6))continue;if(visualTrees.some(t=>Math.hypot(x-t.x,z-t.z)<3.3))continue;visualTrees.push({x,z,scale:.85+rng()*.5,tint:Math.floor(rng()*5),angle:rng()*6.28,kind:z<-40&&rng()>.4?'fir':'broadleaf'});}
 for(const [index,t] of visualTrees.entries()){const y=heightAt(t.x,t.z),kind=t.kind==='fir'?'fir':t.kind==='old'?'old':'broadleaf';const treeHeight=5.7,treeWidth=4.8,treeDepth=4.2;const model=scenicKit.tree({kind,seed:index%4,height:treeHeight,width:treeWidth,depth:treeDepth,trunkRadius:0.4,lowWoodHeight:2.7});emitScenic(model,{kind:'tree',id:'tree-'+index,x:t.x,y,z:t.z,scale:t.scale,rotation:t.angle,palette:{bark:0x6a5741,leaf:leaf[t.tint%leaf.length]},collisionRadius:0.4});}
 for(const [index,r] of rocks.entries()){const model=scenicKit.rock({seed:index%4,radius:0.6,width:1.2,depth:1.2,height:0.87,groundDepth:.2});emitScenic(model,{kind:'rock',id:'rock-'+index,x:r.x,y:heightAt(r.x,r.z),z:r.z,scale:r.scale,rotation:r.angle,palette:{stone:0x8e9888,moss:0x647b48},collisionRadius:0.6});}
 // Short grass, tiny blossoms and shade shrubs provide detail without consuming walking space.
 const blade=scenicKit.cover({kind:'grass',seed:0,width:0.24,height:0.65,depth:0.22,centered:false}).parts[0].geometry;
 for(let i=0;i<4800;i++){const x=-73+rng()*146,z=-54+rng()*108;if(waterAt(x,z,.5)||onBridge(x,z,-.5)||onIsland(x,z,-1)||pathDistance(x,z)<.55||!isAreaWalkable(x,z,.15))continue;const y=heightAt(x,z),s=.5+rng()*.7;batch(blade,[0x627b3e,0x758c4a,0x486641,0x8d9c59][i%4],x,y+.03,z,s,s,s,0,rng()*6.28);if(i%8===0){const color=i%3?0xd8d9aa:0xb9b0d0;cyl(x,y+.35,z,.018,.45,0x71925a);sph(x,y+.61,z,.11,color,1,.65,1);}}
 // A few warm lamps and benches serve the small settlement and bridge entrance.
 for(const [x,z]of[[29,12],[51,12],[2,-7],[10,-7]]){const y=heightAt(x,z);cyl(x,y+1.6,z,.08,3.2,0x737f72);box(x,y+3.3,z,.55,.65,.55,0xb9ad8b);const glow=mesh(cube,0xf7e1aa,x,y+3.32,z,.4,.48,.4,root,{emissive:0xe6b96e,emissiveIntensity:.1});lamps.push(glow);}
 const by=heightAt(34,13.7);box(34,by+.65,13.7,2.8,.18,.9,0x93816b);box(34,by+1.17,13.35,2.8,.7,.14,0xa18d74);
 for(let i=0;i<6;i++){const ring=mesh(geo(new THREE.RingGeometry(.6+i*.02,.64+i*.02,32)),0xc5ddd0,-14+i*8,-.18,-24-(i%3)*3,1,1,1,root,{transparent:true,opacity:.06,side:THREE.DoubleSide,depthWrite:false});ring.rotation.x=-Math.PI/2;ring.castShadow=false;ripples.push(ring);}
 for(let i=0;i<18;i++){const m=mesh(round,0xece7ba,-48+rng()*30,1+rng()*3,-30+rng()*24,.035,.035,.035,root,{emissive:0xc5d991,emissiveIntensity:.7,transparent:true,opacity:.55});m.castShadow=false;motes.push({mesh:m,y:m.position.y,phase:rng()*6.28});}
 for(const b of batches.values()){const inst=new THREE.InstancedMesh(b.g,mat(b.color,{role:b.role,vertexColors:Boolean(b.g.attributes.color),...(b.g.userData.scenicType==='building'&&b.g.userData.scenicSlot==='glass'?{roughness:.23,metalness:.12}:{}),...(b.g.userData.scenicSlot==='glass'?{emissive:0xffd19a,emissiveIntensity:.04}:{})}),b.items.length);let i=0;for(const p of b.items){dummy.position.set(p.x,p.y,p.z);dummy.rotation.set(p.rx,p.ry,p.rz);dummy.scale.set(p.sx,p.sy,p.sz);dummy.updateMatrix();inst.setMatrixAt(i++,dummy.matrix);}scenicMetadata(inst,b);if(b.items[0]?.scenic?.kind==='building'&&b.items[0].scenic.layer==='roof'){const roof=roofOccluders.find(r=>r.id===b.items[0].scenic.id);if(roof)roof.meshes.push(inst);}inst.castShadow=b.g.userData.scenicType!=='cover';inst.receiveShadow=true;root.add(inst);}
 const understory=createUnderstory(THREE,{region:'violet'});root.add(understory.root);root.add(facilityMarkers.root);
 let disposed=false,night=false;
 return{root,layout,
  get roofStatus(){return roofOccluders.map(({x,z,opacity})=>({x,z,opacity}));},
  setReducedMotion(value){reducedMotion=Boolean(value);},
  setTimeOfDay(value){facilityMarkers.setTimeOfDay(value);for(const m of waterMaterials)if(m.userData.johtoWaterLight)m.userData.johtoWaterLight.value=value==='night'?.38:1;night=value==='night';for(const lamp of lamps)lamp.material.emissiveIntensity=night?1.1:.1;for(const mote of motes)mote.mesh.visible=night;for(const m of materials.values())if([0x7babb0,0x83a9ad].includes(m.color.getHex())||buildingGlassColors.has(m.color.getHex())){m.emissive.setHex(night?0xe3bd80:0);m.emissiveIntensity=night?.48:0;}},
  updateOcclusion(player,camera,dt=.016){updateScenicSight(player,camera);if(disposed||!player||!camera)return;const dx=camera.position.x-player.x,dz=camera.position.z-player.z,len=Math.hypot(dx,dz)||1;for(const roof of roofOccluders){const rx=roof.x-player.x,rz=roof.z-player.z,t=(rx*dx+rz*dz)/len,side=Math.abs(rx*dz-rz*dx)/len,rayY=player.y+1.3+(camera.position.y-player.y)*Math.max(0,t/len);const near=Math.abs(rx)<roof.w/2+1.8&&Math.abs(rz)<roof.d/2+2.2,between=t>0&&t<14&&side<Math.max(roof.w,roof.d)*.54&&rayY<roof.top+.8,target=(near||between)?.26:1;roof.opacity+=(target-roof.opacity)*(1-Math.exp(-dt*10));if(Math.abs(roof.opacity-target)<.003)roof.opacity=target;for(const m of roof.meshes){const transparent=roof.opacity<.997;if(m.material.transparent!==transparent){m.material.transparent=transparent;m.material.needsUpdate=true;}m.material.opacity=roof.opacity;m.material.depthWrite=!transparent;}}},
  tick(dt,time=0){if(disposed)return;for(const material of waterMaterials)if(material.userData.johtoTime)material.userData.johtoTime.value=reducedMotion?0:time;if(disposed||reducedMotion)return;for(const [i,ring]of ripples.entries()){const p=(time*.13+i*.17)%1;ring.scale.setScalar(1+p*3);ring.material.opacity=.07*(1-p);}for(const m of motes){m.mesh.position.y=m.y+Math.sin(time*.7+m.phase)*.3;m.mesh.visible=night;}},
  dispose(){if(disposed)return;disposed=true;facilityMarkers.dispose();understory.dispose();root.removeFromParent();root.traverse(o=>{if(o.isInstancedMesh)o.dispose();});scenicKit.dispose();for(const g of resources)g.dispose();for(const m of materials.values())m.dispose();root.clear();}
 };
}
