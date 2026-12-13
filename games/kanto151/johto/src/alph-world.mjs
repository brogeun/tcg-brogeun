import {ALPH_LAYOUT as layout,rooms,pools,pillars,inscriptions,heightAt,waterAt,isAlphWalkable} from './alph-layout.mjs';

/** Cutaway stone interior. No reward, event, storage or account code lives here. */
export function createAlphWorld(THREE,{reducedMotion:initialReducedMotion=false}={}){
 const root=new THREE.Group();root.name='alph-interior-stone-chambers';
 const owned=new Set(),materials=new Map(),batches=new Map(),occluders=[],waterLines=[],rays=[];
 let reducedMotion=Boolean(initialReducedMotion),disposed=false,night=false;
 const geo=g=>{owned.add(g);return g;};
 const mat=(color,extra={})=>{const key=color+JSON.stringify(extra);if(!materials.has(key))materials.set(key,new THREE.MeshStandardMaterial({color,roughness:.92,...extra}));return materials.get(key);};
 const cube=geo(new THREE.BoxGeometry(1,1,1)),stone=geo(new THREE.IcosahedronGeometry(1,1)),cylinder=geo(new THREE.CylinderGeometry(1,1,1,10)),eye=geo(new THREE.TorusGeometry(.25,.037,5,20)),disc=geo(new THREE.CircleGeometry(1,32));
 const dummy=new THREE.Object3D(),rand=(()=>{let n=201180;return()=>{n=(n*1664525+1013904223)>>>0;return n/4294967296;};})();
 function batch(g,color,x,y,z,sx=1,sy=1,sz=1,rx=0,ry=0,rz=0){const key=g.uuid+':'+color;if(!batches.has(key))batches.set(key,{g,color,items:[]});batches.get(key).items.push({x,y,z,sx,sy,sz,rx,ry,rz});}
 const box=(x,y,z,w,h,d,c,ry=0)=>batch(cube,c,x,y,z,w,h,d,0,ry);
 const cyl=(x,y,z,r,h,c)=>batch(cylinder,c,x,y,z,r,h,r);
 function mesh(g,color,x,y,z,sx=1,sy=1,sz=1,extra={},parent=root){const m=new THREE.Mesh(g,mat(color,extra));m.position.set(x,y,z);m.scale.set(sx,sy,sz);m.castShadow=true;m.receiveShadow=true;parent.add(m);return m;}
 const inside=(x,z)=>rooms.some(r=>x>r.minX&&x<r.maxX&&z>r.minZ&&z<r.maxZ);
 // Individual weathered pavers follow the full connected floor, with seams and damp edges.
 const floorColors=[0x919e8d,0xa4ac96,0x9ca58f,0xabb19a,0x87988a,0xa0aa98];
 for(let x=-24;x<24;x++)for(let z=-31;z<31;z++){
  const xx=x+.5,zz=z+.5;if(!inside(xx,zz))continue;
  const wet=pools.some(p=>Math.abs(xx-p.x)<p.halfWidth+.5&&Math.abs(zz-p.z)<p.halfDepth+.5),bridge=Math.abs(zz-8)<1.2&&Math.abs(xx)<3.5;
  if(waterAt(xx,zz)&&!bridge)continue;
  const y=heightAt(xx,zz);box(xx,y-.14,zz,.965,.28,.963,floorColors[(x*7+z*13+4200)%floorColors.length]);
  if(wet&&rand()<.38)box(xx,y+.008,zz,.48+rand()*.4,.012,.32+rand()*.5,0x6e8e7d,rand()*.3);
  if(rand()<.028){box(xx-.17,y+.013,zz,.48,.018,.034,0x758a7b,.3);box(xx+.08,y+.014,zz+.12,.035,.018,.29,0x758a7b,.3);}
 }
 // Dark bedrock sits below the chambers rather than exposing a floating rectangular slab.
 mesh(geo(new THREE.PlaneGeometry(150,150)),0x293f37,0,-1.0,0,1,1,1,{side:THREE.DoubleSide}).rotation.x=-Math.PI/2;
 // Merge one-metre boundary edges into long wall runs. Front walls are deliberately cut low.
 const edgeGroups=new Map();
 function addEdge(dir,line,start){const key=dir+':'+line;if(!edgeGroups.has(key))edgeGroups.set(key,{dir,line,starts:[]});edgeGroups.get(key).starts.push(start);}
 for(let x=-24;x<24;x++)for(let z=-31;z<31;z++)if(inside(x+.5,z+.5)){
  if(!inside(x-.5,z+.5))addEdge('west',x,z);
  if(!inside(x+1.5,z+.5))addEdge('east',x+1,z);
  if(!inside(x+.5,z-.5))addEdge('north',z,x);
  if(!inside(x+.5,z+1.5)&&!(z===30&&Math.abs(x+.5)<2.1))addEdge('south',z+1,x);
 }
 function makeWall(dir,line,start,end){
  const alongX=dir==='north'||dir==='south',len=end-start,x=alongX?(start+end)/2:line,z=alongX?line:(start+end)/2,y=heightAt(x,z),h=dir==='south'?1.12:dir==='north'?4.6:3.8;
  const m=new THREE.Mesh(cube,new THREE.MeshStandardMaterial({color:dir==='south'?0x879985:0x8e9e8c,roughness:.97}));owned.add(m.material);m.position.set(x,y+h/2,z);m.scale.set(alongX?len+.25:.62,h,alongX?.62:len+.25);m.castShadow=true;m.receiveShadow=true;root.add(m);
  const cap=new THREE.Mesh(cube,new THREE.MeshStandardMaterial({color:0xb4b9a0,roughness:.94}));owned.add(cap.material);cap.position.set(x,y+h+.10,z);cap.scale.set(alongX?len+.42:.83,.23,alongX?.83:len+.42);cap.castShadow=true;cap.receiveShadow=true;root.add(cap);
  const details=[];
  // Horizontal masonry seams remain shallow so each wall reads as carved blocks.
  for(let yy=.85;yy<h;yy+=.8){const g=new THREE.Mesh(cube,new THREE.MeshStandardMaterial({color:0x647e70,roughness:1}));owned.add(g.material);g.position.set(x,y+yy,z);g.scale.set(alongX?len+.02:.65,.032,alongX?.65:len+.02);root.add(g);details.push(g);}
  occluders.push({x,z,len,h,alongX,top:y+h,opacity:1,meshes:[m,cap,...details]});
 }
 for(const group of edgeGroups.values()){
  group.starts.sort((a,b)=>a-b);let start=group.starts[0],last=start;
  for(let i=1;i<=group.starts.length;i++){const next=group.starts[i];if(next===last+1){last=next;continue;}makeWall(group.dir,group.line,start,last+1);start=next;last=next;}
 }
 // An actual stepped entrance, warm exterior light beyond its doorway, no town portal effect.
 for(let i=0;i<10;i++){const z=17.6+i*1.23,y=heightAt(0,z);box(0,y-.07,z,7.3,.17,1.18,i%2?0xaeb79f:0xb9bda6);box(0,y+.025,z+.51,7.2,.045,.12,0xc2c6ac);}
 for(const x of[-2.8,2.8]){box(x,3.2,30.2,1.1,4.0,1.3,0xa6b199);box(x,5.28,30.2,1.5,.34,1.55,0xbdc1a4);}box(0,5.32,30.2,6.5,.62,1.45,0xb9bfa5);
 const outside=mesh(geo(new THREE.PlaneGeometry(4.5,4.2)),0xe7dfae,0,3.35,31.15,1,1,1,{emissive:0xc3c994,emissiveIntensity:.3,side:THREE.DoubleSide});outside.castShadow=false;
 for(const p of pillars){const y=heightAt(p.x,p.z);box(p.x,y+.22,p.z,1.9,.42,1.9,0x9ca990);cyl(p.x,y+p.height/2+.4,p.z,p.radius,p.height,0xaab39a);box(p.x,y+p.height+.57,p.z,1.9,.32,1.85,0xbec3a8);for(let k=0;k<4;k++)box(p.x+.72,y+1+k*.67,p.z,.025,.075,.66,0x718b78);}
 // Crossbeams frame the rooms, but fade as the camera passes across the partner.
 for(const [z,w,y]of[[5.2,16.4,5.32],[13,16.4,5.32],[-24.7,14.7,5.37]]){
  const body=mesh(cube,0xadb69d,0,y,z,w,.50,1.15),cap=mesh(cube,0xc1c5ab,0,y+.33,z,w+.5,.16,1.35);
  for(const part of[body,cap]){part.material=part.material.clone();owned.add(part.material);}
  occluders.push({x:0,z,len:w,h:4,alongX:true,top:y+.6,opacity:1,beam:true,meshes:[body,cap]});
 }
 for(const [x,z,w,d]of[[-21,-7,2,1.3],[0,-28.3,4.2,1.3]]){const y=heightAt(x,z);box(x,y+.48,z,w,.9,d,0x9cab91);box(x,y+.98,z,w+.25,.15,d+.22,0xb9c0a5);}
 function glyph(x,y,z,seed=0,scale=1){
  batch(eye,0x526f61,x,y,z,scale,scale,scale);
  batch(stone,0x537164,x,y,z+.02,.07*scale,.07*scale,.028);
  const n=2+seed%3;for(let i=0;i<n;i++){const a=(seed*.71+i*2.1),dx=Math.cos(a),dy=Math.sin(a),len=(.32+(seed+i)%3*.13)*scale;batch(cube,0x617c68,x+dx*(.25*scale+len/2),y+dy*(.25*scale+len/2),z,len,.065*scale,.05,0,0,a);if((seed+i)%2===0)batch(cube,0x617c68,x+dx*(.25*scale+len),y+dy*(.25*scale+len),z,.16*scale,.11*scale,.05,0,0,a+.8);}
 }
 const panels=[{x:-17.7,z:-16.58,y:2.15,w:6.1},{x:17.7,z:-16.58,y:2.15,w:6.1},{x:0,z:-29.58,y:2.60,w:9.4}];
 for(const [i,p]of panels.entries()){
  box(p.x,p.y,p.z,p.w,2.3,.13,0xa1ad96);box(p.x,p.y-1.26,p.z+.1,p.w+.35,.23,.45,0xb8c0a4);
  for(let j=0;j<(i===2?7:5);j++)glyph(p.x+(j-(i===2?3:2))*1.08,p.y,p.z+.10,i*7+j,.72);
  for(let k=0;k<6;k++){const x=p.x-p.w/2+.4+k*.7;box(x,p.y+.85-(k%3)*.09,p.z+.095,.32,.035,.025,0x82987e,.1);}
 }
 // Still, shallow water carries wavering reflected glyph fragments and soft overhead light.
 for(const p of pools){
  box(p.x,-.55,p.z,p.halfWidth*2,.16,p.halfDepth*2,0x4d7068);
  const g=geo(new THREE.PlaneGeometry(p.halfWidth*2,p.halfDepth*2));g.rotateX(-Math.PI/2);const m=mesh(g,0x4e8b80,p.x,-.18,p.z,1,1,1,{roughness:.18,metalness:.24,side:THREE.DoubleSide});m.castShadow=false;
  const segments=[];for(let i=0;i<35;i++){const x=p.x-p.halfWidth+.25+rand()*(p.halfWidth*2-.5),z=p.z-p.halfDepth+.25+rand()*(p.halfDepth*2-.5);segments.push(x,-.145,z,x+.25+rand()*.45,-.145,z+.025);}
  const linesG=geo(new THREE.BufferGeometry());linesG.setAttribute('position',new THREE.Float32BufferAttribute(segments,3));const lm=new THREE.LineBasicMaterial({color:0xc0d2b2,transparent:true,opacity:.27});owned.add(lm);const lines=new THREE.LineSegments(linesG,lm);root.add(lines);waterLines.push(lines);
 }
 // A clear stone crossing leads between both sides of the central pool.
 box(0,.018,8,7.0,.18,2.25,0xb3bba2);for(let i=-3;i<=3;i++)box(i,.117,8,.93,.035,2.18,i%2?0xbac0a8:0xaab69d);
 for(const [x,z,r,h]of[[-5.5,8,2.0,8],[17.2,-8,2.2,8.5],[0,-22.3,2.65,9]]){
  const ray=mesh(geo(new THREE.CylinderGeometry(.5,r,h,24,1,true)),0xe2e8bd,x,h/2-.05,z,1,1,1,{transparent:true,opacity:.045,depthWrite:false,side:THREE.DoubleSide});ray.castShadow=false;rays.push(ray);
  const light=mesh(disc,0xdde0ab,x,heightAt(x,z)+.025,z,r*1.2,r*.8,1,{transparent:true,opacity:.10,depthWrite:false,side:THREE.DoubleSide});light.rotation.x=-Math.PI/2;light.castShadow=false;
  const glow=new THREE.PointLight(0xe4e3ad,1.2,17,2);glow.position.set(x,4.8,z);root.add(glow);
 }
 // Moss, gravel and broken chips stay at wall bases; paths and encounter pockets remain clear.
 for(let i=0;i<440;i++){
  const x=-23.4+rand()*46.8,z=-30+rand()*60;if(!inside(x,z)||waterAt(x,z,.5)||!isAlphWalkable(x,z,.17)||inscriptions.some(p=>Math.hypot(x-p.x,z-p.z)<1.3))continue;
  if(i%3===0){const y=heightAt(x,z);batch(stone,0x83997b,x,y+.06,z,.13+rand()*.22,.055+rand()*.09,.10+rand()*.24,0,rand()*6.28);}
 }
 // Bedrock around the open cutaway has irregular silhouettes, not clean rectangular edges.
 for(let i=0;i<220;i++){const x=-30+rand()*60,z=-36+rand()*72;if(inside(x,z)||rooms.some(r=>x>r.minX-.8&&x<r.maxX+.8&&z>r.minZ-.8&&z<r.maxZ+.8))continue;const s=.8+rand()*1.6;batch(stone,[0x526b5c,0x607864,0x6c826b][i%3],x,-.4+s*.4,z,s,s*.65,s*.9,rand()*.2,rand()*6.28);}
 const dustPositions=[];for(let i=0;i<90;i++){const room=rooms[i%rooms.length],x=room.minX+rand()*(room.maxX-room.minX),z=room.minZ+rand()*(room.maxZ-room.minZ);dustPositions.push(x,1+rand()*5,z);}
 const dustG=geo(new THREE.BufferGeometry());dustG.setAttribute('position',new THREE.Float32BufferAttribute(dustPositions,3));const dustM=new THREE.PointsMaterial({color:0xd6dec0,size:.055,transparent:true,opacity:.53,depthWrite:false});owned.add(dustM);const dust=new THREE.Points(dustG,dustM);root.add(dust);
 for(const b of batches.values()){const m=new THREE.InstancedMesh(b.g,mat(b.color),b.items.length);for(let i=0;i<b.items.length;i++){const p=b.items[i];dummy.position.set(p.x,p.y,p.z);dummy.rotation.set(p.rx,p.ry,p.rz);dummy.scale.set(p.sx,p.sy,p.sz);dummy.updateMatrix();m.setMatrixAt(i,dummy.matrix);}m.castShadow=true;m.receiveShadow=true;root.add(m);}
 return {
  root,layout,get roofStatus(){return occluders.map(({x,z,opacity})=>({x,z,opacity}));},
  setReducedMotion(value){reducedMotion=Boolean(value);},
  setTimeOfDay(value){night=value==='night';outside.material.emissiveIntensity=night?.12:.3;for(const ray of rays)ray.material.opacity=night?.032:.045;},
  updateOcclusion(player,camera,dt=.016){if(disposed||!player||!camera)return;const dx=camera.position.x-player.x,dz=camera.position.z-player.z,len=Math.hypot(dx,dz)||1;for(const w of occluders){const rx=w.x-player.x,rz=w.z-player.z,t=(rx*dx+rz*dz)/len,side=Math.abs(rx*dz-rz*dx)/len,rayY=player.y+1.1+(camera.position.y-player.y)*Math.max(0,t/len);const between=w.h>2&&t>0&&t<10&&side<(w.alongX?Math.abs(dz):Math.abs(dx))/len*w.len/2+.6&&rayY<w.top+.2,nearBeam=w.beam&&Math.abs(rx)<w.len/2+2&&Math.abs(rz)<7.5,target=(between||nearBeam)?w.beam?.12:.25:1;w.opacity+=(target-w.opacity)*(1-Math.exp(-dt*10));if(Math.abs(w.opacity-target)<.003)w.opacity=target;for(const m of w.meshes){const transparent=w.opacity<.997;if(m.material.transparent!==transparent){m.material.transparent=transparent;m.material.needsUpdate=true;}m.material.opacity=w.opacity;m.material.depthWrite=!transparent;}}},
  tick(dt,time=0){if(disposed||reducedMotion)return;dust.position.y=Math.sin(time*.21)*.13;for(const [i,lines]of waterLines.entries()){lines.position.z=Math.sin(time*.66+i)*.075;lines.material.opacity=.24+Math.sin(time*.43+i)*.05;}},
  dispose(){if(disposed)return;disposed=true;root.removeFromParent();root.traverse(o=>{if(o.isInstancedMesh)o.dispose();});for(const x of owned)x.dispose?.();for(const m of materials.values())m.dispose();root.clear();batches.clear();}
 };
}
