import {DRAGON_DEN_LAYOUT as layout,chambers,pond,memory,shrine,pillars,heightAt,waterAt,pondDistance,onCauseway,isDragonDenWalkable} from './dragon-den-layout.mjs';

/** A natural cave cutaway, connected stone banks, water hall and one small wooden shrine. */
export function createDragonDenWorld(THREE,{reducedMotion:initialReducedMotion=false}={}){
 const root=new THREE.Group();root.name='dragon-den-native-water-shrine';
 const owned=new Set(),materials=new Map(),batches=new Map(),occluders=[],lamps=[],falls=[],ripples=[],rays=[];
 let reducedMotion=Boolean(initialReducedMotion),disposed=false,night=false,strength=0;
 const geo=g=>{owned.add(g);return g;};
 const mat=(color,extra={})=>{const key=color+JSON.stringify(extra);if(!materials.has(key))materials.set(key,new THREE.MeshStandardMaterial({color,roughness:.88,...extra}));return materials.get(key);};
 const cube=geo(new THREE.BoxGeometry(1,1,1)),stone=geo(new THREE.IcosahedronGeometry(1,1)),cylinder=geo(new THREE.CylinderGeometry(1,1,1,10)),cone=geo(new THREE.ConeGeometry(1,1,7));
 const dummy=new THREE.Object3D(),rand=(()=>{let n=808190;return()=>{n=(Math.imul(n,1664525)+1013904223)>>>0;return n/4294967296;};})();
 function batch(g,c,x,y,z,sx=1,sy=1,sz=1,rx=0,ry=0,rz=0){const key=g.uuid+':'+c;if(!batches.has(key))batches.set(key,{g,c,items:[]});batches.get(key).items.push({x,y,z,sx,sy,sz,rx,ry,rz});}
 const box=(x,y,z,w,h,d,c,ry=0)=>batch(cube,c,x,y,z,w,h,d,0,ry);
 const cyl=(x,y,z,r,h,c)=>batch(cylinder,c,x,y,z,r,h,r);
 function mesh(g,c,x,y,z,sx=1,sy=1,sz=1,extra={}){const m=new THREE.Mesh(g,mat(c,extra));m.position.set(x,y,z);m.scale.set(sx,sy,sz);m.castShadow=true;m.receiveShadow=true;root.add(m);return m;}
 const inside=(x,z)=>chambers.some(r=>Math.hypot((x-r.x)/r.rx,(z-r.z)/r.rz)<=1.001);
 // Continuous rough ground follows rounded chambers, and never makes a rectangular room silhouette.
 const verts=[],colors=[],indices=[],floorColor=new THREE.Color();
 for(let x=-30;x<30;x+=.65)for(let z=-35;z<35;z+=.65){const xx=x+.325,zz=z+.325;if(!inside(xx,zz)||waterAt(xx,zz))continue;const k=verts.length/3,c=0x829c99;
  for(const[dx,dz]of[[0,0],[.65,0],[0,.65],[.65,.65]]){const px=x+dx,pz=z+dz;verts.push(px,heightAt(px,pz)-.035,pz);floorColor.setHex(c).offsetHSL(0,0,Math.sin(px*.22)*Math.cos(pz*.18)*.027+(rand()-.5)*.014);colors.push(floorColor.r,floorColor.g,floorColor.b);}indices.push(k,k+2,k+1,k+1,k+2,k+3);
 }
 const floorG=geo(new THREE.BufferGeometry());floorG.setAttribute('position',new THREE.Float32BufferAttribute(verts,3));floorG.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));floorG.setIndex(indices);floorG.computeVertexNormals();const floor=mesh(floorG,0xffffff,0,0,0,1,1,1,{vertexColors:true});floor.castShadow=false;
 mesh(geo(new THREE.PlaneGeometry(180,180)),0x263f49,0,-1.3,0,1,1,1,{side:THREE.DoubleSide}).rotation.x=-Math.PI/2;
 // The rounded shore is genuine water geometry; a raised stone causeway crosses its center.
 const waterG=geo(new THREE.CircleGeometry(1,128));waterG.rotateX(-Math.PI/2);const water=mesh(waterG,0x477e89,pond.x,pond.level,pond.z,pond.rx,1,pond.rz,{roughness:.2,metalness:.22,transparent:true,opacity:.94});water.castShadow=false;
 for(let z=-11.8;z<=11.8;z+=.72){const y=heightAt(0,z);box(0,y-.07,z,4.4,.25,.70,0xa8b6a9);for(const x of[-1.45,-.48,.48,1.45])box(x,y+.07,z,.91,.035,.66,z%2?0xb4c1b2:0xa9b9ae);}
 for(const x of[-2.1,2.1])for(const z of[-8,-3,3,8]){const y=heightAt(x,z);cyl(x,y+.43,z,.11,1.0,0x789792);box(x,y+.92,z,.34,.15,.34,0xc1d2c0);}
 // Natural bedrock facets form the chamber boundary; front sectors are cut low for visibility.
 const boundary=[];for(const [ri,r]of chambers.entries())for(let i=0;i<48;i++){
  const a=i/48*Math.PI*2,x=r.x+Math.cos(a)*r.rx,z=r.z+Math.sin(a)*r.rz;
  if(chambers.some((o,j)=>j!==ri&&Math.hypot((x-o.x)/o.rx,(z-o.z)/o.rz)<1.035))continue;
  if(ri===0&&Math.abs(x)<3.0&&z>31)continue;
  const y=heightAt(x,z),front=Math.sin(a)>.45,h=front?1.25+rand()*.6:5.2+rand()*2.0,parts=[];
  for(const [rad,yy,scale]of[[0,h*.43,1],[.4,h*.75,.7]]){const q=mesh(stone,[0x5c7d83,0x6b8a8b,0x779794,0x527982][i%4],x+Math.cos(a)*rad,y+yy,z+Math.sin(a)*rad,1.6*scale,h*.58*scale,1.4*scale,{flatShading:true});q.rotation.y=a+(rand()-.5)*.4;q.material=q.material.clone();owned.add(q.material);parts.push(q);}
  if(!front&&i%3===0){const q=mesh(cone,0x769c9d,x,y+h-.5,z,.35,2.2,.35,{roughness:.6});q.rotation.z=Math.PI;q.material=q.material.clone();owned.add(q.material);parts.push(q);}
  boundary.push({x,z,h,top:y+h,opacity:1,parts});
 }
 occluders.push(...boundary);
 // Small stalagmites share their circular collision foot with the dry walking map.
 for(const p of pillars){const y=heightAt(p.x,p.z),parts=[];for(const[dx,dz,s]of[[0,0,1],[-.25,.15,.65],[.25,-.14,.75]]){const q=mesh(cone,0x8baaa5,p.x+dx,y+p.height*s/2,p.z+dz,.5*s,p.height*s,.5*s);q.rotation.y=dx*2;q.material=q.material.clone();owned.add(q.material);parts.push(q);}occluders.push({x:p.x,z:p.z,h:p.height,top:y+p.height,opacity:1,parts});}
 // A tiny traditional shrine occupies the far dry bank, with a visible front step and bell.
 const sy=heightAt(shrine.x,shrine.z),shrineParts=[];function shrineMesh(g,c,x,y,z,sx,hh,sz,extra={}){const q=mesh(g,c,x,y,z,sx,hh,sz,extra);q.material=q.material.clone();owned.add(q.material);shrineParts.push(q);return q;}
 shrineMesh(cube,0xaab9aa,0,sy+.2,-27,8,.4,5.6);shrineMesh(cube,0x9a9e84,0,sy+.55,-27,7.2,.32,5.0);shrineMesh(cube,0xb9b8a0,0,sy+1.7,-27,6.4,2.5,4.1);
 for(const x of[-3.25,3.25])for(const z of[-29.1,-24.9])shrineMesh(cylinder,0x80938b,x,sy+1.9,z,.18,3.3,.18);
 shrineMesh(cube,0x677d79,0,sy+1.7,-24.86,1.8,2.5,.16);for(const x of[-2.05,2.05]){shrineMesh(cube,0x77999c,x,sy+2.0,-24.86,1.3,1.0,.14,{emissive:0x7aaeb1,emissiveIntensity:.18});shrineMesh(cube,0xb8bda8,x,sy+2.0,-24.75,.07,1.13,.08);}
 const roofG=geo(new THREE.BufferGeometry());roofG.setAttribute('position',new THREE.Float32BufferAttribute([-4.3,0,-3.1,4.3,0,-3.1,0,2.1,-3.1,-4.3,0,3.1,4.3,0,3.1,0,2.1,3.1],3));roofG.setIndex([0,1,2,3,5,4,0,2,5,0,5,3,1,4,5,1,5,2]);roofG.computeVertexNormals();shrineMesh(roofG,shrine.roof,0,sy+3.2,-27,1,1,1,{side:THREE.DoubleSide});for(const z of[-30.1,-23.9])shrineMesh(cube,0x92a9a2,0,sy+3.23,z,9.0,.18,.30);shrineMesh(cube,0xb8c9b6,0,sy+5.35,-27,.22,.18,6.6);
 for(let k=0;k<3;k++)box(0,sy+.05+k*.09,-23.5-k*.5,3.0,.18,.48,0xafc1b2);const bell=mesh(cylinder,0xc1c4a4,0,sy+2.8,-23.95,.21,.31,.21,{metalness:.3});cyl(0,sy+2.1,-23.95,.025,1.0,0xc3ccaf);occluders.push({id:'shrine',x:0,z:-27,h:5.4,top:sy+5.4,opacity:1,parts:shrineParts});
 // A shallow carved dragon relief is scenery and observation, not a collectible creature.
 const curve=new THREE.CatmullRomCurve3([new THREE.Vector3(-24.8,2.2,6),new THREE.Vector3(-24.6,3.4,5),new THREE.Vector3(-24.5,3.7,3.5),new THREE.Vector3(-24.4,2.8,2.7),new THREE.Vector3(-24.3,2.1,3.5)]);mesh(geo(new THREE.TubeGeometry(curve,30,.16,6,false)),0xb3c8b8,0,0,0);mesh(stone,0xc4d5c3,-24.7,2.2,6,.35,.27,.45);for(const z of[5.8,6.2])batch(cone,0xd0dfca,-24.8,2.65,z,.1,.55,.1);
 // Two narrow waterfalls feed the lake; spray softens the eastern stone bank.
 for(const[x,z,h]of[[26,-2,7],[25.5,-6,6]]){const g=geo(new THREE.PlaneGeometry(1.35,h));const q=mesh(g,0xb8e0dd,x,h/2-.12,z,1,1,1,{transparent:true,opacity:.35,depthWrite:false,side:THREE.DoubleSide,emissive:0x6ea4b1,emissiveIntensity:.15});q.rotation.y=-Math.PI/2;falls.push(q);for(let n=0;n<18;n++){const dz=(rand()-.5)*1.2;batch(stone,0xc4e3df,x-.3,-.04,z+dz,.09+rand()*.13,.04,.09+rand()*.12);}}
 // Ripples and cave light intensify only while the separate visual memory plays.
 for(let i=0;i<5;i++){const g=geo(new THREE.RingGeometry(2.1+i*1.25,2.15+i*1.25,80)),m=new THREE.MeshBasicMaterial({color:i%2?0xa7d9d9:0x79becd,transparent:true,opacity:.1,depthWrite:false,side:THREE.DoubleSide});owned.add(m);const q=new THREE.Mesh(g,m);q.rotation.x=-Math.PI/2;q.position.set(memory.x,pond.level+.045+i*.006,memory.z);q.scale.set(1,.64,1);root.add(q);ripples.push(q);}
 const memoryLight=new THREE.PointLight(0xa6e7ed,0,28,1.7);memoryLight.position.set(memory.x,3.8,memory.z);root.add(memoryLight);
 for(const[x,z]of[[-7,16],[7,16],[-19,8],[19,8],[-8,-18],[8,-18]]){const y=heightAt(x,z);box(x,y+.32,z,.9,.6,.85,0x8fa79c);box(x,y+1.15,z,.2,1.1,.2,0x82988c);box(x,y+1.85,z,.75,.18,.75,0x78938b);const q=mesh(cube,0xc9dfbf,x,y+1.62,z,.36,.35,.36,{emissive:0xa0cdbb,emissiveIntensity:.4});lamps.push(q);}
 for(const[x,z,r,h]of[[-13,0,3.5,15],[8,-7,3.1,16],[0,-24,3.5,15]]){const q=mesh(geo(new THREE.CylinderGeometry(.4,r,h,24,1,true)),0xc0e6df,x,h/2,z,1,1,1,{transparent:true,opacity:.045,depthWrite:false,side:THREE.DoubleSide});q.castShadow=false;rays.push(q);const light=new THREE.PointLight(0x9cd9df,1.8,24,1.8);light.position.set(x,6,z);root.add(light);}
 // Damp pebbles and moss stay low, clear of doors, models and the stone crossing.
 for(let n=0;n<850;n++){const x=-30+rand()*60,z=-34+rand()*68;if(!inside(x,z)||waterAt(x,z,.2)||!isDragonDenWalkable(x,z,.15))continue;const near=Math.abs(pondDistance(x,z))<2.5;if(n%4===0||near)batch(stone,near?0x638e82:0x8ba298,x,heightAt(x,z)+.035,z,.08+rand()*.18,.04,.08+rand()*.17,0,rand()*6.28);}
 const dustPositions=[];for(let n=0;n<130;n++){const c=chambers[n%3],a=rand()*Math.PI*2,r=Math.sqrt(rand())*.8;dustPositions.push(c.x+Math.cos(a)*c.rx*r,.8+rand()*6,c.z+Math.sin(a)*c.rz*r);}const dustG=geo(new THREE.BufferGeometry());dustG.setAttribute('position',new THREE.Float32BufferAttribute(dustPositions,3));const dustM=new THREE.PointsMaterial({color:0xd2efdf,size:.045,transparent:true,opacity:.55,depthWrite:false});owned.add(dustM);const dust=new THREE.Points(dustG,dustM);root.add(dust);
 for(const b of batches.values()){const q=new THREE.InstancedMesh(b.g,mat(b.c),b.items.length);b.items.forEach((p,i)=>{dummy.position.set(p.x,p.y,p.z);dummy.rotation.set(p.rx,p.ry,p.rz);dummy.scale.set(p.sx,p.sy,p.sz);dummy.updateMatrix();q.setMatrixAt(i,dummy.matrix);});q.castShadow=true;q.receiveShadow=true;root.add(q);}
 return {root,layout,get occlusion(){return occluders.map(({id,x,z,opacity})=>({id,x,z,opacity}));},setReducedMotion(v){reducedMotion=Boolean(v);},setTimeOfDay(v){night=v==='night';water.material.color.set(night?0x356373:0x477e89);for(const q of lamps)q.material.emissiveIntensity=night?.7:.4;for(const q of rays)q.material.opacity=night?.035:.045;},setMemoryStrength(v){strength=Math.max(0,Math.min(1,v));memoryLight.intensity=strength*8;},updateOcclusion(player,camera,dt=.016){if(disposed)return;const dx=camera.position.x-player.x,dz=camera.position.z-player.z,len=Math.hypot(dx,dz)||1;for(const w of occluders){const rx=w.x-player.x,rz=w.z-player.z,t=(rx*dx+rz*dz)/len,side=Math.abs(rx*dz-rz*dx)/len,rayY=player.y+1.1+(camera.position.y-player.y)*Math.max(0,t/len),between=w.h>2&&t>0&&t<13&&side<(w.id==='shrine'?5:2.3)&&rayY<w.top+.4,nearShrine=w.id==='shrine'&&Math.abs(rx)<5.6&&Math.abs(rz)<6,target=between||nearShrine?.2:1;w.opacity+=(target-w.opacity)*(1-Math.exp(-dt*10));if(Math.abs(w.opacity-target)<.003)w.opacity=target;for(const q of w.parts){const transparent=w.opacity<.997;if(q.material.transparent!==transparent){q.material.transparent=transparent;q.material.needsUpdate=true;}q.material.opacity=w.opacity;q.material.depthWrite=!transparent;}}},tick(dt,time=0){if(disposed)return;for(let n=0;n<ripples.length;n++){const q=reducedMotion?1:1+Math.sin(time*.7-n*.7)*.04;ripples[n].scale.set(q,q*.64,1);ripples[n].material.opacity=.08+strength*.35+(night?.035:0);}if(reducedMotion)return;dust.position.y=Math.sin(time*.16)*.12;bell.rotation.z=Math.sin(time*.8)*.035;for(let n=0;n<falls.length;n++)falls[n].material.opacity=.30+Math.sin(time*1.4+n)*.05;},dispose(){if(disposed)return;disposed=true;root.removeFromParent();root.traverse(q=>{if(q.isInstancedMesh)q.dispose();});for(const x of owned)x.dispose?.();for(const m of materials.values())m.dispose();root.clear();batches.clear();}};
}
