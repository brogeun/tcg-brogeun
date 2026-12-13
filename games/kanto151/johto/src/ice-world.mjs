import {ICE_LAYOUT as layout,rooms,pools,pillars,heightAt,waterAt,isIceWalkable} from './ice-layout.mjs';

/** Open cutaway Ice Path: stone walking shelves, frozen mirrors and blue daylight. */
export function createIceWorld(THREE,{reducedMotion:initialReducedMotion=false}={}){
 const root=new THREE.Group();root.name='ice-path-native-three-chambers';
 const owned=new Set(),materials=new Map(),batches=new Map(),occluders=[],rays=[],mirrors=[];
 let reducedMotion=Boolean(initialReducedMotion),disposed=false,night=false;
 const geo=g=>{owned.add(g);return g;};
 const mat=(color,extra={})=>{const key=color+JSON.stringify(extra);if(!materials.has(key))materials.set(key,new THREE.MeshStandardMaterial({color,roughness:.82,...extra}));return materials.get(key);};
 const cube=geo(new THREE.BoxGeometry(1,1,1)),stone=geo(new THREE.IcosahedronGeometry(1,1)),column=geo(new THREE.CylinderGeometry(1,1,1,8)),crystal=geo(new THREE.ConeGeometry(1,1,6));
 const dummy=new THREE.Object3D(),rand=(()=>{let n=707188;return()=>{n=(Math.imul(n,1664525)+1013904223)>>>0;return n/4294967296;};})();
 function batch(g,color,x,y,z,sx=1,sy=1,sz=1,rx=0,ry=0,rz=0){const key=g.uuid+':'+color;if(!batches.has(key))batches.set(key,{g,color,items:[]});batches.get(key).items.push({x,y,z,sx,sy,sz,rx,ry,rz});}
 const box=(x,y,z,w,h,d,c,ry=0)=>batch(cube,c,x,y,z,w,h,d,0,ry);
 function mesh(g,color,x,y,z,sx=1,sy=1,sz=1,extra={}){const m=new THREE.Mesh(g,mat(color,extra));m.position.set(x,y,z);m.scale.set(sx,sy,sz);m.castShadow=true;m.receiveShadow=true;root.add(m);return m;}
 const inside=(x,z)=>rooms.some(r=>x>r.minX&&x<r.maxX&&z>r.minZ&&z<r.maxZ);
 const floorBase=new THREE.Color(0x9cb4bd),floorLight=new THREE.Color(0xb4c9ce);const floorColors=new Map();
 // A continuous dry stone shelf wraps every frozen pool, so walking never slides automatically.
 for(let x=-28;x<32;x++)for(let z=-30;z<32;z++){
  const xx=x+.5,zz=z+.5;if(!inside(xx,zz)||waterAt(xx,zz))continue;const y=heightAt(xx,zz),mix=.34+.18*Math.sin(xx*.14)*Math.cos(zz*.17)+rand()*.05,color=floorBase.clone().lerp(floorLight,mix).getHex();box(xx,y-.15,zz,1.015,.3,1.015,color);
  if(rand()<.045)box(xx,y+.014,zz,.28+rand()*.5,.028,.22+rand()*.4,0xd7e3df,rand()*3);
  if(rand()<.025){box(xx-.15,y+.03,zz,.5,.02,.025,0x809fa9,.3);box(xx+.08,y+.03,zz+.1,.025,.02,.3,0x809fa9,.3);}
 }
 mesh(geo(new THREE.PlaneGeometry(180,180)),0x294653,0,-1.15,0,1,1,1,{side:THREE.DoubleSide}).rotation.x=-Math.PI/2;
 // Merge chamber edges into long, translucent ice walls. Southern walls are cut low.
 const edges=new Map();function edge(dir,line,start){const key=dir+':'+line;if(!edges.has(key))edges.set(key,{dir,line,starts:[]});edges.get(key).starts.push(start);}
 for(let x=-28;x<32;x++)for(let z=-30;z<32;z++)if(inside(x+.5,z+.5)){
  if(!inside(x-.5,z+.5))edge('west',x,z);if(!inside(x+1.5,z+.5))edge('east',x+1,z);
  if(!inside(x+.5,z-.5)&&!(z===-29&&Math.abs(x-24)<2.5))edge('north',z,x);
  if(!inside(x+.5,z+1.5)&&!(z===30&&Math.abs(x+.5)<2.6))edge('south',z+1,x);
 }
 function wall(dir,line,start,end){
  const alongX=dir==='north'||dir==='south',len=end-start,x=alongX?(start+end)/2:line,z=alongX?line:(start+end)/2,y=heightAt(x,z),h=dir==='south'?1.05:dir==='north'?5.5:4.8,parts=[];
  function piece(g,c,px,py,pz,sx,sy,sz,extra={}){const m=mesh(g,c,px,py,pz,sx,sy,sz,extra);m.material=m.material.clone();owned.add(m.material);parts.push(m);return m;}
  // Broad slabs disappear behind irregular bedrock and blue ice facets; no brick courses.
  piece(cube,0x789baa,x,y+h*.42,z,alongX?len+.15:1.05,h*.84,alongX?1.05:len+.15,{roughness:.63});
  const count=Math.max(1,Math.ceil(len/2.3));for(let k=0;k<count;k++){
   const a=start+(k+.5)*len/count,xx=alongX?a:line,zz=alongX?line:a,w=len/count*.7+.65,hh=h*(.78+rand()*.29),skew=(rand()-.5)*.18;
   const mass=piece(stone,[0x85a9b7,0x8fb6c3,0xa4c8d0,0x739ba9][k%4],xx,y+hh*.46,zz,alongX?w:1.1,hh*.57,alongX?1.1:w,{roughness:.55,metalness:.08});mass.rotation.set(skew,rand()*.35,skew);
   const skin=piece(crystal,0x9fcbd9,xx+(alongX?0:(dir==='west'?.30:-.30)),y+hh*.46,zz+(alongX?(dir==='north'?.30:-.30):0),alongX?w*.65:.65,hh*1.08,alongX?.65:w*.65,{roughness:.28,metalness:.16});skin.rotation.y=alongX?rand()*.6:Math.PI/2+rand()*.6;
   const cap=piece(stone,0xd0e0df,xx,y+hh*.94,zz,alongX?w*.7:.9,.22+rand()*.22,alongX?.9:w*.7,{roughness:.8});cap.rotation.y=rand()*.4;
   if(h>2&&k%2===0){const icicle=piece(crystal,0xc6e2e8,xx,y+hh-.2,zz, .18+rand()*.2,1.1+rand()*1.0,.23,{roughness:.2});icicle.rotation.z=Math.PI;}
  }
  occluders.push({id:`wall-${dir}-${line}-${start}`,x,z,len,h,alongX,top:y+h+1,opacity:1,parts});
 }

 for(const group of edges.values()){group.starts.sort((a,b)=>a-b);let start=group.starts[0],last=start;for(let i=1;i<=group.starts.length;i++){const next=group.starts[i];if(next===last+1){last=next;continue;}wall(group.dir,group.line,start,last+1);start=next;last=next;}}
 // Pale, thick frozen surfaces sit below the dry rim; airy cracks and bubbles add depth.
 for(const p of pools){box(p.x,-.45,p.z,p.halfWidth*2,.6,p.halfDepth*2,0x477788);const g=geo(new THREE.PlaneGeometry(p.halfWidth*2,p.halfDepth*2));g.rotateX(-Math.PI/2);const ice=mesh(g,0x86becb,p.x,-.045,p.z,1,1,1,{roughness:.19,metalness:.28,transparent:true,opacity:.88,side:THREE.DoubleSide});ice.castShadow=false;mirrors.push(ice);
  const lines=[];for(let n=0;n<22;n++){const x=p.x-p.halfWidth+.4+rand()*(p.halfWidth*2-.8),z=p.z-p.halfDepth+.4+rand()*(p.halfDepth*2-.8),dx=.3+rand()*1.4;lines.push(x,-.02,z,x+dx,-.02,z+.28,x+dx,-.02,z+.28,x+dx*.65,-.02,z+.8);}const gm=geo(new THREE.BufferGeometry());gm.setAttribute('position',new THREE.Float32BufferAttribute(lines,3));const lm=new THREE.LineBasicMaterial({color:0xd5eff0,transparent:true,opacity:.37});owned.add(lm);root.add(new THREE.LineSegments(gm,lm));
  for(let n=0;n<30;n++){const x=p.x-p.halfWidth+.3+rand()*(p.halfWidth*2-.6),z=p.z-p.halfDepth+.3+rand()*(p.halfDepth*2-.6);batch(stone,0xc3dee0,x,-.18-rand()*.13,z,.06+rand()*.11,.04,.06+rand()*.11);}
 }
 // Faceted crystal columns occupy the same circular collision footprint as their stone base.
 for(const p of pillars){const y=heightAt(p.x,p.z),parts=[];box(p.x,y+.15,p.z,1.6,.3,1.6,0xc0d3d3);for(const[dx,dz,s]of[[0,0,1],[-.35,.1,.64],[.32,-.2,.73]]){const m=mesh(column,0x9bc5d3,p.x+dx,y+p.height*s/2,p.z+dz,.37*s,p.height*s,.37*s,{roughness:.24,metalness:.14});m.material=m.material.clone();owned.add(m.material);parts.push(m);const cap=mesh(crystal,0xc3e1e6,p.x+dx,y+p.height*s+.45,p.z+dz,.37*s,.9,.37*s,{roughness:.2});cap.material=cap.material.clone();owned.add(cap.material);parts.push(cap);}occluders.push({id:p.id,x:p.x,z:p.z,len:2,h:p.height,top:y+p.height+1,alongX:true,opacity:1,parts});}
 // Outside light frames the two passage mouths. E interaction alone changes regions.
 const doors=[];for(const d of[{x:0,z:30.7,w:5.5,name:'lake'},{x:24,z:-27.5,w:5,name:'mountain'}]){const y=heightAt(d.x,d.z);for(const dx of[-d.w/2-.25,d.w/2+.25]){batch(stone,0x8baebb,d.x+dx,y+2.3,d.z,1.3,2.8,1.5,0,dx*.1);batch(crystal,0xb3d5df,d.x+dx,y+3.8,d.z,.75,3.1,.7,0,dx*.2);}batch(stone,0xbad6da,d.x,y+5.1,d.z,d.w*.62,1.05,1.4,0,.1);for(const dx of[-1.5,.6,1.8])batch(crystal,0xd0e5e8,d.x+dx,y+4.2,d.z,.22,1.4,.24,0,0,Math.PI);const glow=mesh(geo(new THREE.PlaneGeometry(d.w,4.25)),0xcce7e6,d.x,y+2.3,d.z+(d.name==='lake'?.45:-.45),1,1,1,{emissive:0x97c8d5,emissiveIntensity:.48,side:THREE.DoubleSide});glow.castShadow=false;doors.push(glow);}
 for(let k=0;k<10;k++){const z=19.5+k*1.1,y=heightAt(0,z);box(0,y-.035,z,6.6,.15,1.04,k%2?0xc1d5d5:0xb4cbce);box(0,y+.06,z+.43,6.5,.03,.12,0xe0e9e4);}
 // Gentle shafts reveal the chambers without a solid roof obscuring the partner.
 for(const[x,z,r,h]of[[0,20,2.5,11],[-17,-1,3.5,13],[14,-16,3.3,13]]){const ray=mesh(geo(new THREE.CylinderGeometry(.45,r,h,24,1,true)),0xc7eff1,x,h/2,z,1,1,1,{transparent:true,opacity:.05,depthWrite:false,side:THREE.DoubleSide});ray.castShadow=false;rays.push(ray);const light=new THREE.PointLight(0x95d2ec,2.1,24,1.8);light.position.set(x,6,z);root.add(light);}
 // Irregular blue bedrock outside the chambers preserves their cave silhouette.
 for(let n=0;n<460;n++){const x=-34+rand()*72,z=-35+rand()*70;if(inside(x,z)||rooms.some(r=>x>r.minX-.8&&x<r.maxX+.8&&z>r.minZ-.8&&z<r.maxZ+.8))continue;const s=.7+rand()*1.7;batch(stone,[0x5d8494,0x6c929f,0x82a8b2][n%3],x,-.4+s*.45,z,s,s*.75,s*.9,rand()*.2,rand()*6.28);}
 for(let n=0;n<240;n++){const x=-27+rand()*58,z=-29+rand()*60;if(!isIceWalkable(x,z,.2)||rand()<.65)continue;batch(stone,0xd5e2df,x,heightAt(x,z)+.04,z,.06+rand()*.12,.03,.06+rand()*.12,0,rand()*6.28);}
 const snowPositions=[];for(let i=0;i<130;i++){const room=rooms[i%rooms.length];snowPositions.push(room.minX+rand()*(room.maxX-room.minX),.7+rand()*5.8,room.minZ+rand()*(room.maxZ-room.minZ));}const snowG=geo(new THREE.BufferGeometry());snowG.setAttribute('position',new THREE.Float32BufferAttribute(snowPositions,3));const snowM=new THREE.PointsMaterial({color:0xe0f6f7,size:.055,transparent:true,opacity:.6,depthWrite:false});owned.add(snowM);const snow=new THREE.Points(snowG,snowM);root.add(snow);
 for(const b of batches.values()){const m=new THREE.InstancedMesh(b.g,mat(b.color),b.items.length);b.items.forEach((p,i)=>{dummy.position.set(p.x,p.y,p.z);dummy.rotation.set(p.rx,p.ry,p.rz);dummy.scale.set(p.sx,p.sy,p.sz);dummy.updateMatrix();m.setMatrixAt(i,dummy.matrix);});m.castShadow=true;m.receiveShadow=true;root.add(m);}
 return {root,layout,get roofStatus(){return occluders.map(({id,opacity})=>({id,opacity}));},setReducedMotion(value){reducedMotion=Boolean(value);},setTimeOfDay(value){night=value==='night';for(const d of doors)d.material.emissiveIntensity=night?.25:.48;for(const r of rays)r.material.opacity=night?.035:.05;for(const m of mirrors)m.material.color.set(night?0x6a9fb7:0x86becb);},updateOcclusion(player,camera,dt=.016){if(disposed)return;const dx=camera.position.x-player.x,dz=camera.position.z-player.z,len=Math.hypot(dx,dz)||1;for(const w of occluders){const rx=w.x-player.x,rz=w.z-player.z,t=(rx*dx+rz*dz)/len,side=Math.abs(rx*dz-rz*dx)/len,rayY=player.y+1.1+(camera.position.y-player.y)*Math.max(0,t/len),between=w.h>2&&t>0&&t<12&&side<(w.alongX?Math.abs(dz):Math.abs(dx))/len*w.len/2+.8&&rayY<w.top+.5,target=between?.2:1;w.opacity+=(target-w.opacity)*(1-Math.exp(-dt*10));if(Math.abs(w.opacity-target)<.003)w.opacity=target;for(const m of w.parts){const transparent=w.opacity<.997;if(m.material.transparent!==transparent){m.material.transparent=transparent;m.material.needsUpdate=true;}m.material.opacity=w.opacity;m.material.depthWrite=!transparent;}}},tick(dt,time=0){if(disposed||reducedMotion)return;snow.rotation.y=Math.sin(time*.05)*.005;snow.position.y=-((time*.12)%1);for(let n=0;n<mirrors.length;n++)mirrors[n].material.roughness=.18+Math.sin(time*.4+n)*.025;},dispose(){if(disposed)return;disposed=true;root.removeFromParent();root.traverse(o=>{if(o.isInstancedMesh)o.dispose();});for(const x of owned)x.dispose?.();for(const m of materials.values())m.dispose();root.clear();batches.clear();}};
}
