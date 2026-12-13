import {buildingPalette} from './building-palettes.mjs';
import {createFacilityMarkers,buildingVisualSeed} from './facility-markers.mjs';
import {createUnderstory} from './understory.mjs';
import {createScenicKit} from './scenic-kit.mjs';
import {createJohtoMaterial} from './surface-materials.mjs';
import {layout,paths,decks,buildings,lighthouse,islands,whirlpool,trees,rocks,heightAt,terrainHeightAt,landDistance,pathDistance,onDeck,isAreaWalkable} from './olivine-layout.mjs';

export function createOlivineWorld(THREE,{reducedMotion=false}={}){
 const root=new THREE.Group();root.name='olivine-native-sea-and-islands';
 const scenicKit=createScenicKit(THREE);let scenicContext=null;
 const facilityMarkers=createFacilityMarkers(THREE,{region:'whirl'});
 const waterMaterials=[],resources=new Set(),materials=new Map(),batches=new Map(),lamps=[],windows=[],waterDetails=[],foamDetails=[];
 const foamBatches=new Map();
 const focus={value:new THREE.Vector2()},walking={value:0};
 let structureContext=null;const structures=new Map([...buildings,{...lighthouse,id:'lighthouse'}].map(b=>[b.id,{...b,opacity:1,materials:[]}]));
 const geo=g=>{resources.add(g);return g;};
 const material=(color,extra={})=>{const role=extra.role||'plain',key=color+'-'+role+JSON.stringify(extra);if(!materials.has(key)){const m=createJohtoMaterial(THREE,{color,region:'whirl',role,roughness:.85,...extra});materials.set(key,m);if(role==='water')waterMaterials.push(m);}return materials.get(key);};
 const cloneSurface=m=>{const clone=m.clone();clone.onBeforeCompile=m.onBeforeCompile;clone.customProgramCacheKey=m.customProgramCacheKey;if(m.userData.johtoTime)clone.userData.johtoTime=m.userData.johtoTime;return clone;};
 const coverCone=scenicKit.cover({kind:'grass',seed:0,width:2,height:1,depth:2,centered:true}).parts[0].geometry;
 const cube=geo(new THREE.BoxGeometry(1,1,1)),ball=geo(new THREE.IcosahedronGeometry(1,1)),sphere=geo(new THREE.SphereGeometry(1,16,10)),cylinder=geo(new THREE.CylinderGeometry(1,1,1,16)),cone=geo(new THREE.ConeGeometry(1,1,16));
 function structureMaterial(c,extra={}){if(!structureContext)return material(c,extra);const m=cloneSurface(material(c,extra));resources.add(m);structures.get(structureContext).materials.push(m);return m;}
 function mesh(g,c,x,y,z,sx=1,sy=1,sz=1,parent=root,extra={}){const m=new THREE.Mesh(g,structureMaterial(c,extra));m.position.set(x,y,z);m.scale.set(sx,sy,sz);m.castShadow=true;m.receiveShadow=extra.role!=='water';parent.add(m);return m;}
 function batch(g,c,x,y,z,sx=1,sy=1,sz=1,ry=0,canopy=false,role='plain'){role=role==='plain'&&g.userData.scenicType==='cover'?'foliage':role;const key=g.uuid+'-'+(scenicContext?.kind==='building'?scenicContext.id:'')+'-'+role+'-'+c+'-'+canopy+'-'+(structureContext||'');if(!batches.has(key))batches.set(key,{g,c,role,canopy,structure:structureContext,items:[]});batches.get(key).items.push({x,y,z,sx,sy,sz,ry,scenic:scenicContext||(g.userData.scenicType==='cover'?{kind:'cover',id:'cover',x,y,z,scale:sy,rotation:ry,collisionRadius:0,slot:'cover',layer:'body'}:null)});}
 const box=(x,y,z,w,h,d,c,ry=0,role='plain')=>batch(cube,c,x,y,z,w,h,d,ry,false,role);
 const cyl=(x,y,z,r,h,c,role='plain')=>batch(cylinder,c,x,y,z,r,h,r,0,false,role);
 const sph=(x,y,z,r,c,sx=1,sy=1,sz=1,canopy=false,role='plain')=>batch(ball,c,x,y,z,r*sx,r*sy,r*sz,0,canopy,role);
 // Shader wash replaces the old repeated foam rectangles. Keep argument evaluation
 // at the calls below so the authored scenery random sequence stays unchanged.
 const foam=()=>{};
 const rng=(()=>{let n=6061810;return()=>{n=(Math.imul(n,1664525)+1013904223)>>>0;return n/4294967296;};})();
 function line(points,color,opacity=.7){const g=geo(new THREE.BufferGeometry().setFromPoints(points)),m=new THREE.LineBasicMaterial({color,transparent:true,opacity,depthWrite:false});resources.add(m);const l=new THREE.Line(g,m);root.add(l);return l;}
 function emitScenic(template,{kind,id,x,y,z,scale=1,rotation=0,palette={},collisionRadius=0}){
  const previous=scenicContext,colors={...{bark:0x71634b,wood:0x907650,leaf:0x5e7b45,stone:0x8c9380,moss:0x637342,wall:0xd6cfb0,trim:0xb5a17d,glass:0x7eaaa6,roof:0x68847b,dark:0x484f3c,metal:0x6a7569},...palette};
  for(const part of template.parts){
   scenicContext={kind,id,x,y,z,scale,rotation,collisionRadius:collisionRadius*scale,templateBounds:template.bounds,spec:template.spec,slot:part.slot,layer:part.layer};
   const color=new THREE.Color(colors[part.slot]??colors[part.role]??0xabb18f).multiplyScalar(part.tone??1).getHex();
    batch(part.geometry,color,x,y,z,scale,scale,scale,rotation,Boolean(part.canopy),part.role); 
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

 function ribbon(points,width,color,offset=.05,role='path'){const p=[],idx=[],uv=[];
 // Adjacent pieces share the same bounded join, so there are no grass wedges
 // or pointed overlaps between otherwise continuous authored path segments.
 const joinAt=i=>{const a=points[Math.max(0,i-1)],b=points[i],c=points[Math.min(points.length-1,i+1)];
  let ax=b[0]-a[0],az=b[1]-a[1],bx=c[0]-b[0],bz=c[1]-b[1];
  if(Math.hypot(ax,az)<.0001){ax=bx;az=bz;}if(Math.hypot(bx,bz)<.0001){bx=ax;bz=az;}
  const al=Math.hypot(ax,az)||1,bl=Math.hypot(bx,bz)||1,px=-az/al,pz=ax/al,qx=-bz/bl,qz=bx/bl,mx=px+qx,mz=pz+qz,ml=Math.hypot(mx,mz);
  if(ml<.001)return[qx,qz];const scale=Math.min(1.35,1/Math.max(.5,(mx*qx+mz*qz)/ml));return[mx/ml*scale,mz/ml*scale];};
 const joins=points.map((_,i)=>joinAt(i));let distanceAlong=0;for(let s=1;s<points.length;s++){const a=points[s-1],b=points[s],dx=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dx,dz),nx=-dz/len,nz=dx/len,n=Math.max(1,Math.ceil(len/.5));for(let j=0;j<n;j++){const t0=j/n,t1=(j+1)/n,base=p.length/3;for(const[t,k]of[[t0,-1],[t0,1],[t1,-1],[t1,1]]){const x=a[0]+dx*t+(joins[s-1][0]*(1-t)+joins[s][0]*t)*width/2*k,z=a[1]+dz*t+(joins[s-1][1]*(1-t)+joins[s][1]*t)*width/2*k;p.push(x,heightAt(x,z)+offset,z);uv.push((k+1)/2,distanceAlong+t*len);}idx.push(base,base+1,base+2,base+1,base+3,base+2);}distanceAlong+=len;}const g=geo(new THREE.BufferGeometry());g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();const m=mesh(g,color,0,0,0,1,1,1,root,{side:THREE.DoubleSide,role});m.castShadow=false;}
 // A broad turquoise sea, with a real sloping sand/rock shoreline at every island.
 const p=[],colors=[],idx=[],nx=232,nz=184;
 for(let ix=0;ix<=nx;ix++){const x=-126+ix*252/nx;for(let iz=0;iz<=nz;iz++){const z=-100+iz*200/nz,d=landDistance(x,z),h=terrainHeightAt(x,z);const c=new THREE.Color(d<0?0x47746e:d<2.3?0xc2b389:0x747e59);if(d>0&&Math.abs(x)<30)c.lerp(new THREE.Color(0x808974),.5);c.offsetHSL(0,0,Math.sin(x*.42)*Math.cos(z*.33)*.018);p.push(x,h,z);colors.push(c.r,c.g,c.b);if(ix<nx&&iz<nz){const a=ix*(nz+1)+iz,b=a+nz+1;idx.push(a,a+1,b,b,a+1,b+1);}}}
 const terrain=geo(new THREE.BufferGeometry());terrain.setAttribute('position',new THREE.Float32BufferAttribute(p,3));terrain.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));terrain.setIndex(idx);terrain.computeVertexNormals();const ground=mesh(terrain,0xffffff,0,0,0,1,1,1,root,{vertexColors:true,role:'ground'});ground.castShadow=false;
 const seaG=geo(new THREE.PlaneGeometry(260,210,100,80));seaG.rotateX(-Math.PI/2);const sea=mesh(seaG,0x3f7a83,0,.035,0,1,1,1,root,{role:'water',roughness:.28,metalness:.16,transparent:true,opacity:.97});sea.castShadow=false;sea.receiveShadow=false;
 const seaPos=seaG.attributes.position,seaBase=Float32Array.from(seaPos.array);waterDetails.push(sea);
 // Broken foam follows the coast instead of outlining the entire map as a rectangle.
 for(let n=0;n<310;n++){const z=-86+n*.56;for(const side of[1,-1]){const x=side===1?36+3*Math.sin(z*.085)+2*Math.cos(z*.16):-49+3*Math.sin(z*.082);if(n%5===0)continue;foam(0xe0e9ce,x-side*.4,z,.32,.37+rng()*.3,.42);}}
 for(const island of islands)for(let n=0;n<80;n++){const a=n/80*Math.PI*2;if(n%6===0)continue;const x=island.x+Math.cos(a)*(island.rx+.2),z=island.z+Math.sin(a)*(island.rz+.2);foam(0xd7e6d5,x,z,.22,.45,.52,-a);}
 for(let n=0;n<125;n++){const x=-83+rng()*170,z=-70+rng()*145;if(landDistance(x,z)>-4||onDeck(x,z,-3))continue;foam(0xa7d2cf,x,z,.5+rng()*1.2,.055,.26,-.1+rng()*.2);}
 for(const path of paths){ribbon(path.points,path.width+.5,0x95aa7e,.025,'verge');ribbon(path.points,path.width,0xd7c8a2,.05);}
 // A light, clearly temporary survey walkway permits walking the example without boarding.
 for(const deck of decks)for(let s=1;s<deck.points.length;s++){
  const a=deck.points[s-1],b=deck.points[s],dx=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dx,dz),angle=-Math.atan2(dz,dx),steps=Math.ceil(len/.53);
  for(let k=0;k<steps;k++){const t=(k+.5)/steps,x=a[0]+dx*t,z=a[1]+dz*t;box(x,.55,z,len/steps*.94,.22,deck.width,0xb5a888,angle);if(k%8===0)for(const side of[-1,1]){const xx=x-dz/len*(deck.width/2-.18)*side,zz=z+dx/len*(deck.width/2-.18)*side;cyl(xx,.45,zz,.12,1.8,0x8f9178);cyl(xx,1.36,zz,.15,.12,0xd4cbb0);}}
  for(const side of[-1,1]){const mx=(a[0]+b[0])/2-dz/len*(deck.width/2-.18)*side,mz=(a[1]+b[1])/2+dx/len*(deck.width/2-.18)*side;box(mx,.97,mz,len,.055,.055,0xd2c7a3,angle);}
 }
 // Small lighthouse plaza. The lighthouse is the skyline, not a city of tall blocks.
 structureContext='lighthouse';const ly=heightAt(lighthouse.x,lighthouse.z),lx=lighthouse.x,lz=lighthouse.z;
 cyl(lx,ly+.15,lz,5.4,.3,0xadb5a3);cyl(lx,ly+1.1,lz,3.8,1.9,0xc3c4aa);
 const shaft=mesh(geo(new THREE.CylinderGeometry(2.65,3.5,17.5,24)),0xe5dfc5,lx,ly+10.2,lz);shaft.castShadow=true;
 for(const h of[4,9,14]){cyl(lx,ly+h,lz,3.12-h*.025,.22,0xa8b6b0);box(lx,ly+h+1.5,lz+3.15-h*.028,.85,1.45,.16,0x739b9d);}
 box(lx,ly+1.7,lz+3.45,1.65,2.8,.2,0x748c8e);cyl(lx,ly+19.2,lz,3.8,.3,0x8b9c99);mesh(cylinder,0xa6c8c5,lx,ly+20.5,lz,2.5,2.4,2.5,root,{transparent:true,opacity:.18,roughness:.15,depthWrite:false});
 for(let n=0;n<12;n++){const a=n/12*Math.PI*2,x=lx+Math.cos(a)*2.56,z=lz+Math.sin(a)*2.56;cyl(x,ly+20.5,z,.075,2.6,0x718d91);cyl(lx+Math.cos(a)*3.45,ly+19.7,lz+Math.sin(a)*3.45,.045,1.0,0x6e8588);}
 const cap=mesh(cone,0x6d8c94,lx,ly+22.5,lz,3.1,1.8,3.1);cyl(lx,ly+23.6,lz,.07,1.2,0x738b8c);
 const beacon=mesh(sphere,0xffe2a1,lx,ly+20.5,lz,.7,.9,.7,root,{emissive:0xffce69,emissiveIntensity:.6});lamps.push(beacon);
 const beamGroup=new THREE.Group();beamGroup.position.set(lx,ly+20.5,lz);root.add(beamGroup);
 const beamG=geo(new THREE.ConeGeometry(8,66,24,1,true));beamG.rotateZ(-Math.PI/2);beamG.translate(33,0,0);const beamMat=new THREE.MeshBasicMaterial({color:0xffeac1,transparent:true,opacity:.055,side:THREE.DoubleSide,depthWrite:false,blending:THREE.AdditiveBlending});resources.add(beamMat);beamGroup.add(new THREE.Mesh(beamG,beamMat));beamGroup.visible=false;
 structureContext=null;
 // Compact coastal architecture, varied roof colors and warm windows.
 function roof(b,y){const g=geo(new THREE.BufferGeometry()),w=b.w/2+.6,d=b.d/2+.65;g.setAttribute('position',new THREE.Float32BufferAttribute([-w,0,-d,w,0,-d,0,1.8,-d,-w,0,d,w,0,d,0,1.8,d],3));g.setIndex([0,1,2,3,5,4,0,2,5,0,5,3,1,4,5,1,5,2]);g.computeVertexNormals();mesh(g,b.roof,b.x,y,b.z,1,1,1,root,{role:'roof',side:THREE.DoubleSide});box(b.x,y-.1,b.z,b.w+1.25,.18,b.d+1.3,0x9d9e86,0,'roof');}
 for(const b of buildings){structureContext=b.id;const y=heightAt(b.x,b.z),front=1;const model=scenicKit.building({kind:b.kind,region:'olivine',seed:buildingVisualSeed(b.id),width:b.w,depth:b.d,wallHeight:b.h+.4,roofHeight:1.8,roofStyle:'gable',wallStyle:'plaster',eave:.6,front,porchDepth:0,footDepth:.2});emitScenic(model,{kind:'building',id:b.id,x:b.x,y,z:b.z,rotation:0,palette:buildingPalette(b.kind,'olivine',buildingVisualSeed(b.id)),collisionRadius:0});box(b.x,y+.4,b.z+b.d/2+.65,2.3,.2,1.15,0xb9c0a6);const emblemFace=b.z+front*(b.d/2+.05);if(b.kind==='gym'||b.kind==='shop'){const marker=facilityMarkers.add({id:b.id,kind:b.kind,x:b.x,y:y+b.h+(b.kind==='shop'?-.05:0),z:emblemFace+(b.kind==='shop'?.19:.325),front,width:2.1,height:b.kind==='shop'?.54:.58,plate:b.kind==='shop'});structures.get(b.id).materials.push(...marker.materials);}if(b.kind==='gym'){box(b.x,y+b.h,emblemFace+.2,3,.6,.2,0x7d8e84);cyl(b.x-1,y+b.h+.1,emblemFace+.35,.16,.4,0xd7c698);cyl(b.x+1,y+b.h+.1,emblemFace+.35,.16,.4,0xd7c698);}structureContext=null;}
 structureContext=null;
 // A moored vessel suggests the journey; nothing here starts boarding.
 const boat=new THREE.Group();boat.position.set(31.5,.15,23);boat.rotation.y=.07;root.add(boat);
 mesh(geo(new THREE.CylinderGeometry(1,1,.9,8)),0x6e8386,0,.2,0,2.4,1,6.0,boat);mesh(cube,0xd0c4a1,0,.65,0,4.0,.2,9.7,boat);mesh(cube,0xe4d8b9,0,1.7,-1.2,2.8,2.0,3.5,boat);mesh(cube,0x6e9b9d,0,2.82,-1.2,3.2,.22,3.9,boat);mesh(cube,0x8bb1b1,0,1.94,.61,2.2,.75,.1,boat);mesh(cylinder,0x9a8a72,0,4.2,-1.8,.075,3.2,.075,boat);mesh(cube,0xd9c09a,.8,5.3,-1.8,1.5,.7,.06,boat);for(const x of[-2,2])for(const z of[-4,4])mesh(sphere,0x71827d,x,.7,z,.22,.32,.22,boat);
 for(const[x,z]of[[40,28],[47,28],[38,32]]){cyl(x,.9,z,.22,.75,0x687d7d);cyl(x,1.3,z,.32,.18,0x7d8d86);}for(const z of[28,33]){cyl(37,1.4,z,.1,1.6,0x9f9478);box(37,2.2,z,.5,.16,.5,0xb6ab8b);}box(37,1.7,30.5,.07,.12,4.2,0xd0b775);
 // Four rugged islands. The largest cave remains a visual promise for this layout review.
 for(const island of islands){for(let k=0;k<18;k++){const a=k/18*Math.PI*2,x=island.x+Math.cos(a)*island.rx*.64,z=island.z+Math.sin(a)*island.rz*.65,s=.9+rng()*1.0;if(Math.hypot(x+12,z+8)<4||pathDistance(x,z,decks)<2)continue;sph(x,heightAt(x,z)+s*.45,z,s,0x899b91,1,.85,.85);}for(let k=0;k<12;k++){const a=rng()*Math.PI*2,r=rng()*.55,x=island.x+Math.cos(a)*island.rx*r,z=island.z+Math.sin(a)*island.rz*r;if(Math.hypot(x+12,z+8)<4||pathDistance(x,z,decks)<2)continue;sph(x,heightAt(x,z)+.6,z,.8+rng(),0x81968b,1,1.0,.8);}}
 // South-facing cave arch, framed by tilted stone blocks and low coastal moss.
 for(const[x,y,z,sx,sy,sz]of[[-16,2.2,-12,2.5,4,3.5],[-8,2.2,-12,2.5,4,3.5],[-12,4.4,-13,7,2.2,3.7]])box(x,y,z,sx,sy,sz,0x7d9188);const dark=mesh(geo(new THREE.CircleGeometry(2.6,32)),0x263f43,-12,2.2,-11.8,1,1,1,root,{roughness:1});dark.scale.set(1,1.05,1);box(-12,5.5,-13,4.8,.35,2.9,0x7a917b);
 // Whirlpool rings open gradually toward the eye; the quiet space between them stays visible.
 const whirlGroup=new THREE.Group();whirlGroup.position.set(whirlpool.x,.13,whirlpool.z);root.add(whirlGroup);
 for(let ring=0;ring<9;ring++){const points=[],start=ring*.61,r=1.1+ring*.93;for(let k=0;k<100;k++){const a=start+k/99*Math.PI*1.62,rr=r+(k/99-.5)*.65;points.push(new THREE.Vector3(Math.cos(a)*rr,.009*ring,Math.sin(a)*rr*.8));}const g=geo(new THREE.BufferGeometry().setFromPoints(points)),m=new THREE.LineBasicMaterial({color:ring%2?0xb8d8d1:0x8bc3c3,transparent:true,opacity:.44+ring*.025,depthWrite:false});resources.add(m);whirlGroup.add(new THREE.Line(g,m));}
 const eye=mesh(geo(new THREE.CircleGeometry(2.4,48)),0x245e76,whirlpool.x,.07,whirlpool.z,1,1,1,root,{transparent:true,opacity:.68,depthWrite:false});eye.rotation.x=-Math.PI/2;
 const memoryLight=new THREE.PointLight(0xaadfff,0,28,1.7);memoryLight.position.set(whirlpool.x,4,whirlpool.z);root.add(memoryLight);
 // Coastal pines, grasses, warm lanterns, coral colors and scattered beach stones.
 const palette=[0x31583e,0x3c6745,0x294b3a,0x4b754a];for(const [index,t] of trees.entries()){const y=heightAt(t.x,t.z),kind='fir';const treeHeight=5.75,treeWidth=3.5,treeDepth=3.5;const model=scenicKit.tree({kind,seed:index%4,height:treeHeight,width:treeWidth,depth:treeDepth,trunkRadius:0.36,lowWoodHeight:2.7});emitScenic(model,{kind:'tree',id:'tree-'+index,x:t.x,y,z:t.z,scale:t.scale,rotation:t.angle,palette:{bark:0x6a5741,leaf:palette[t.tint%palette.length]},collisionRadius:0.36});}
 for(const [index,r] of rocks.entries()){const model=scenicKit.rock({seed:index%4,radius:0.5,width:1.0,depth:1.0,height:0.725,groundDepth:.2});emitScenic(model,{kind:'rock',id:'rock-'+index,x:r.x,y:heightAt(r.x,r.z),z:r.z,scale:r.scale,rotation:r.angle,palette:{stone:0x8e9888,moss:0x647b48},collisionRadius:0.5});}
 for(const[x,z]of[[53,25],[59,18],[59,-16],[59,-28],[-57,22],[-54,37],[5,18]]){const y=heightAt(x,z);cyl(x,y+1.4,z,.07,2.8,0x83958a);box(x,y+2.9,z,.7,.15,.7,0x85978a);const lamp=mesh(cube,0xe8d6a7,x,y+2.65,z,.42,.45,.42,root,{emissive:0xe2bb6f,emissiveIntensity:.1});lamps.push(lamp);}
 for(let n=0;n<1800;n++){const x=-72+rng()*144,z=-57+rng()*114;if(landDistance(x,z)<3.5||pathDistance(x,z)<1||onDeck(x,z,-2)||!isAreaWalkable(x,z,.2)||buildings.some(b=>Math.abs(x-b.x)<b.w/2+1.5&&Math.abs(z-b.z)<b.d/2+1.5)||Math.hypot(x-lx,z-lz)<6)continue;const y=heightAt(x,z),s=.2+rng()*.4;for(const dx of[-.1,.1])batch(coverCone,n%2?0x889665:0x61794c,x+dx,y+s*.45,z,.12,s,.1,rng()*6.28);if(n%22===0)sph(x,y+.35,z,.13,[0xdad6ad,0xd3bbb1,0xb4c7c4][n%3],1,.5,1);}
 function canopyMaterial(c,vertexColors=false){const m=createJohtoMaterial(THREE,{color:c,region:'whirl',role:'foliage',vertexColors,roughness:.95,transparent:true,depthWrite:false});const surfaceCompile=m.onBeforeCompile,surfaceKey=m.customProgramCacheKey();m.onBeforeCompile=s=>{surfaceCompile.call(m,s);s.uniforms.coastFocus=focus;s.uniforms.coastWalking=walking;s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nuniform vec2 coastFocus;uniform float coastWalking;varying float coastVisibility;').replace('#include <project_vertex>','vec4 coastWorld=modelMatrix*instanceMatrix*vec4(transformed,1.0);coastVisibility=mix(1.0,mix(.18,1.0,smoothstep(4.0,9.0,distance(coastWorld.xz,coastFocus))),coastWalking);\n#include <project_vertex>');s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying float coastVisibility;').replace('#include <dithering_fragment>','#include <dithering_fragment>\ngl_FragColor.a*=coastVisibility;');};m.customProgramCacheKey=()=>surfaceKey+'-olivine-coast-canopy-fade';resources.add(m);return m;}
 const dummy=new THREE.Object3D();for(const b of batches.values()){const inst=new THREE.InstancedMesh(b.g,b.canopy?canopyMaterial(b.c,Boolean(b.g.attributes.color)):(()=>{structureContext=b.structure;const m=structureMaterial(b.c,{role:b.role,vertexColors:Boolean(b.g.attributes.color),...(b.g.userData.scenicType==='building'&&b.g.userData.scenicSlot==='glass'?{roughness:.23,metalness:.12}:{}),...(b.g.userData.scenicSlot==='glass'?{emissive:0xffd19a,emissiveIntensity:.04}:{})});structureContext=null;return m;})(),b.items.length);b.items.forEach((t,n)=>{dummy.position.set(t.x,t.y,t.z);dummy.rotation.set(0,t.ry,0);dummy.scale.set(t.sx,t.sy,t.sz);dummy.updateMatrix();inst.setMatrixAt(n,dummy.matrix);});scenicMetadata(inst,b);if(b.g.userData.scenicSlot==='glass')windows.push(inst.material);inst.castShadow=b.g.userData.scenicType!=='cover';inst.receiveShadow=true;root.add(inst);}
 for(const b of foamBatches.values()){const m=new THREE.MeshBasicMaterial({color:b.color,transparent:true,opacity:b.opacity,depthWrite:false});resources.add(m);const inst=new THREE.InstancedMesh(cube,m,b.items.length);b.items.forEach((t,n)=>{dummy.position.set(t.x,.09,t.z);dummy.rotation.set(0,t.angle,0);dummy.scale.set(t.w,.025,t.d);dummy.updateMatrix();inst.setMatrixAt(n,dummy.matrix);});inst.castShadow=false;root.add(inst);foamDetails.push(inst);}
 const understory=createUnderstory(THREE,{region:'whirl'});root.add(understory.root);root.add(facilityMarkers.root);
 let disposed=false,night=false,memory=0;
 return{root,layout,get occlusion(){return [...structures.values()].map(b=>({id:b.id,opacity:b.opacity}));},setReducedMotion(value){reducedMotion=Boolean(value);},updateOcclusion(player,camera,dt){updateScenicSight(player,camera);focus.value.set(player.x,player.z);walking.value=1;const dx=camera.position.x-player.x,dz=camera.position.z-player.z,len=dx*dx+dz*dz||1;for(const b of structures.values()){const t=Math.max(0,Math.min(1,((b.x-player.x)*dx+(b.z-player.z)*dz)/len)),rx=player.x+dx*t,rz=player.z+dz*t,near=Math.abs(player.x-b.x)<b.w*.55+2.5&&Math.abs(player.z-b.z)<b.d*.55+2.5,behind=t>.005&&t<.95&&Math.abs(rx-b.x)<b.w*.65+1.5&&Math.abs(rz-b.z)<b.d*.65+1.5,target=near||behind?.2:1;b.opacity+=(target-b.opacity)*(1-Math.exp(-Math.max(0,dt)*10));if(Math.abs(b.opacity-target)<.002)b.opacity=target;for(const m of b.materials){const transparent=b.opacity<.997;if(m.transparent!==transparent){m.transparent=transparent;m.needsUpdate=true;}m.opacity=b.opacity;m.depthWrite=!transparent;}}},setActorPosition(x,z,isWalking){focus.value.set(x,z);walking.value=isWalking?1:0;},setTimeOfDay(value){facilityMarkers.setTimeOfDay(value);for(const m of waterMaterials)if(m.userData.johtoWaterLight)m.userData.johtoWaterLight.value=value==='night'?.38:1;night=value==='night';for(const lamp of lamps)lamp.material.emissiveIntensity=night?1:.1;for(const m of windows)m.emissiveIntensity=night?.7:.04;beamGroup.visible=night;sea.material.color.set(night?0x3c788c:0x3f7a83);},setMemoryStrength(value){memory=Math.max(0,Math.min(1,value));memoryLight.intensity=memory*13;eye.material.color.set(memory>.02?0x4f98aa:0x245e76);eye.material.opacity=.68+memory*.15;},tick(dt,time){if(disposed)return;for(const material of waterMaterials)if(material.userData.johtoTime)material.userData.johtoTime.value=reducedMotion?0:time;if(disposed)return;if(!reducedMotion){for(let n=0;n<seaPos.count;n++){const x=seaBase[n*3],z=seaBase[n*3+2];seaPos.array[n*3+1]=Math.sin(x*.18+time*.75)*Math.cos(z*.16-time*.45)*.045;}seaPos.needsUpdate=true;whirlGroup.rotation.y=time*.11;beamGroup.rotation.y=time*.16;boat.position.y=.15+Math.sin(time*.8)*.05;}for(let n=0;n<foamDetails.length;n++)foamDetails[n].material.opacity=.35+(reducedMotion?0:Math.sin(time*.9+n)*.07)+memory*.1;},dispose(){if(disposed)return;disposed=true;facilityMarkers.dispose();understory.dispose();root.removeFromParent();root.traverse(o=>{if(o.isInstancedMesh)o.dispose();});scenicKit.dispose();for(const r of resources)r.dispose();for(const m of materials.values())m.dispose();root.clear();}};
}
