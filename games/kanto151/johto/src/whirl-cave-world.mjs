import {WHIRL_INTERIORS,whirlInteriorWaterAt,interiorHeightAt} from './whirl-interiors.mjs';

/** Open-cut cave rooms: readable stone paths, real blocked pools and no ceiling over the camera. */
export function createWhirlCaveWorld(THREE,{reducedMotion=false}={}){
 const root=new THREE.Group();root.name='whirl-cave-and-silver-sanctum';
 const resources=new Set(),materials=new Map(),rooms=new Map(),waters=[],falls=[],mists=[],caustics=[],bells=[],occluders=[],memoryLights=[];
 let currentSpace='field',memory=0,disposed=false;
 const geo=g=>{resources.add(g);return g;};
 const mat=(color,extra={})=>{const key=color+JSON.stringify(extra);if(!materials.has(key))materials.set(key,new THREE.MeshStandardMaterial({color,roughness:.78,...extra}));return materials.get(key);};
 const cube=geo(new THREE.BoxGeometry(1,1,1)),rock=geo(new THREE.IcosahedronGeometry(1,1)),round=geo(new THREE.SphereGeometry(1,16,10)),cone=geo(new THREE.ConeGeometry(1,1,9)),cylinder=geo(new THREE.CylinderGeometry(1,1,1,16));
 let seed=606249;const rand=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
 function mesh(parent,g,c,x,y,z,sx=1,sy=1,sz=1,extra={}){const m=new THREE.Mesh(g,mat(c,extra));m.position.set(x,y,z);m.scale.set(sx,sy,sz);m.castShadow=true;m.receiveShadow=true;parent.add(m);return m;}
 const box=(p,x,y,z,w,h,d,c,extra={})=>mesh(p,cube,c,x,y,z,w,h,d,extra);
 function line(parent,points,color,opacity=.45){const g=geo(new THREE.BufferGeometry().setFromPoints(points)),m=new THREE.LineBasicMaterial({color,transparent:true,opacity,depthWrite:false});resources.add(m);const l=new THREE.Line(g,m);parent.add(l);return l;}
 function ellipse(parent,x,z,rx,rz,y,color,extra={}){const g=geo(new THREE.CircleGeometry(1,72));g.rotateX(-Math.PI/2);return mesh(parent,g,color,x,y,z,rx,1,rz,extra);}
 function arch(parent,x,z,scale=1){for(const dx of[-2.5,2.5])mesh(parent,rock,0x354c54,x+dx*scale,2.8*scale,z,1.7*scale,3.2*scale,1.2*scale);mesh(parent,rock,0x4d6267,x,5.5*scale,z,3.8*scale,1.8*scale,1.5*scale);box(parent,x,2.4*scale,z-.35,4.3*scale,5*scale,.1,0x122e38);for(const dx of[-1.8,1.8])mesh(parent,rock,0x779994,x+dx*scale,.1,z+1.1*scale,.4*scale,.25*scale,.6*scale);}
 function waterfall(parent,x,z,h,w){
  const group=new THREE.Group();group.position.set(x,0,z);parent.add(group);
  box(group,0,h/2,0,w,h,.16,0x92cfda,{transparent:true,opacity:.33,roughness:.15,metalness:.1,depthWrite:false});
  for(let k=0;k<7;k++){const strand=box(group,(k/6-.5)*w,h/2,.1,.04+rand()*.08,h,.04,0xd2edf0,{transparent:true,opacity:.25+rand()*.12,depthWrite:false});falls.push({mesh:strand,height:h,phase:rand()*7});}
  const spray=ellipse(parent,x,z+.5,w*.85,1.3,-.21,0xd3eeeb,{transparent:true,opacity:.2,depthWrite:false,roughness:.2});spray.castShadow=false;mists.push({mesh:spray,base:spray.scale.clone(),phase:rand()*6});
 }
 function bell(parent,x,z,index){const g=new THREE.Group();g.position.set(x,.15,z);parent.add(g);box(g,0,.08,0,3.2,.22,2.8,0x7e9392);for(const dx of[-1.1,1.1])box(g,dx,2.2,0,.22,4.2,.32,0x637d80);box(g,0,4.35,0,3,.3,.48,0x829b98);const shape=new THREE.Group();shape.position.set(0,3.5,0);g.add(shape);mesh(shape,cone,0xb2c9c3,0,-.3,0,.55,.65,.55,{roughness:.43,metalness:.32});mesh(shape,cylinder,0x99b4b3,0,-.73,0,.5,.45,.5,{roughness:.42,metalness:.3});mesh(shape,round,0xd2d9c7,0,-1.06,0,.12,.13,.12);bells.push({group:shape,index});for(let r=0;r<3;r++){const ring=line(g,Array.from({length:65},(_,k)=>{const a=k/64*Math.PI*2;return new THREE.Vector3(Math.cos(a)*(1.2+r*.25),.25,Math.sin(a)*(1.2+r*.25));}),0x8ab5b7,.25-r*.045);ring.userData.bellIndex=index;}}
 for(const[space,room]of Object.entries(WHIRL_INTERIORS)){
  const group=new THREE.Group();group.name=space;group.visible=false;root.add(group);rooms.set(space,group);const b=room.bounds;
  // A submerged foundation provides actual depth below every shining pool.
  box(group,0,-1.9,0,b.maxX-b.minX+8,1.2,b.maxZ-b.minZ+8,0x24434d);
  const p=[],colors=[],idx=[],step=.65;
  for(let x=b.minX;x<b.maxX;x+=step)for(let z=b.minZ;z<b.maxZ;z+=step){const xx=Math.min(x+step,b.maxX),zz=Math.min(z+step,b.maxZ);if(whirlInteriorWaterAt(space,(x+xx)/2,(z+zz)/2))continue;const n=p.length/3;for(const[qx,qz]of[[x,z],[xx,z],[x,zz],[xx,zz]]){const v=Math.sin(qx*.7+qz*.31)*Math.cos(qz*.51)*.018,c=new THREE.Color(space==='sanctum'?0x617e85:0x667f80);c.offsetHSL(0,0,v);p.push(qx,interiorHeightAt(space,qx,qz),qz);colors.push(c.r,c.g,c.b);}idx.push(n,n+2,n+1,n+1,n+2,n+3);}
  const floorG=geo(new THREE.BufferGeometry());floorG.setAttribute('position',new THREE.Float32BufferAttribute(p,3));floorG.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));floorG.setIndex(idx);floorG.computeVertexNormals();const floor=mesh(group,floorG,0xffffff,0,0,0,1,1,1,{vertexColors:true,roughness:.43,metalness:.12});floor.castShadow=false;
  const pool=space==='cave'?ellipse(group,0,2,9.7,10.7,-.32,0x347b91,{transparent:true,opacity:.86,metalness:.23,roughness:.16}):ellipse(group,0,-5,13.2,12.2,-.32,0x286a86,{transparent:true,opacity:.9,metalness:.22,roughness:.14});pool.castShadow=false;waters.push(pool);
  // Pale mineral edges and wet cobbles follow each walkable pool edge.
  for(let k=0;k<104;k++){const a=k/104*Math.PI*2,rx=space==='cave'?9.6:13.1,rz=space==='cave'?10.6:12.1,cx=Math.cos(a)*rx,cz=(space==='cave'?2:-5)+Math.sin(a)*rz;if(!whirlInteriorWaterAt(space,cx,cz,.2))continue;mesh(group,rock,k%4?0x829e9d:0xa3b9b1,cx,-.1,cz,.28+rand()*.25,.18,.28+rand()*.2);}
  for(let k=0;k<18;k++){const r=1.1+k*.53,points=[];for(let n=0;n<=80;n++){const a=n/80*Math.PI*2,x=Math.cos(a)*r,z=(space==='cave'?2:-5)+Math.sin(a)*r*.7;points.push(new THREE.Vector3(x,-.25,z));}const c=line(group,points,k%2?0x8bd5df:0x71aebf,.13);caustics.push({mesh:c,base:.13,phase:k*.7,space});}
  // Chunked rock walls retain blue-black seams and lighter horizontal mineral strata.
  for(let side=0;side<4;side++){const len=side%2?b.maxZ-b.minZ:b.maxX-b.minX,n=Math.ceil(len/3.2);for(let k=0;k<=n;k++){const t=k/n,x=side===0||side===2?b.minX+t*(b.maxX-b.minX):side===1?b.maxX+1:b.minX-1,z=side===1||side===3?b.minZ+t*(b.maxZ-b.minZ):side===0?b.minZ-1:b.maxZ+1;if(Math.abs(x)<3.6&&(side===0||side===2))continue;const h=side===2?3.2+rand()*1.7:6.1+rand()*2.5,m=mesh(group,rock,[0x405c66,0x4e6870,0x56737a][k%3],x,h*.42-.4,z,2.2+rand(),h*.58,2.5+rand()*.6);m.rotation.y=rand();const clone=m.material.clone();resources.add(clone);m.material=clone;occluders.push({mesh:m,material:clone});for(let j=0;j<2;j++)mesh(group,rock,j?0x708d91:0x314d59,x+(rand()-.5),1.1+j*2.0,z-.1,2.1,.13+rand()*.1,2.1);if(k%2===0){const stal=mesh(group,cone,0x708b8f,x*.98,6+rand()*1.8,z*.98,.25+rand()*.28,1.5+rand()*1.6,.25+rand()*.28);stal.rotation.z=Math.PI;}}}
  for(const s of room.solids){mesh(group,rock,0x4f6b72,s.x,1.05,s.z,s.radius,1.3,s.radius);mesh(group,cone,0x789594,s.x,2.2,s.z,s.radius*.56,2.2,s.radius*.56);}
  // Fine cracks, shells and shallow puddles make walking surfaces read as damp stone.
  for(let k=0;k<140;k++){const x=b.minX+2+rand()*(b.maxX-b.minX-4),z=b.minZ+2+rand()*(b.maxZ-b.minZ-4);if(whirlInteriorWaterAt(space,x,z,.7))continue;const y=interiorHeightAt(space,x,z)+.015;if(k%4===0){const wet=ellipse(group,x,z,.25+rand()*.7,.12+rand()*.3,y,0x83b5bd,{transparent:true,opacity:.14,roughness:.12,depthWrite:false});wet.castShadow=false;}else line(group,[new THREE.Vector3(x,y,z),new THREE.Vector3(x+.3,y,z+.22),new THREE.Vector3(x+.75,y,z+.18)],0x3b5963,.25);}
  if(space==='cave'){
   // Cross the water on a flat ancient stone span, or take either bank around it.
   for(let x=-10;x<=10;x+=1.4)box(group,x,.02,0,1.32,.2,3.15,x%2?0x839c99:0x789492);
   for(const x of[-8,8])box(group,x,-.78,0,.65,1.6,2.1,0x4d6f75);
   waterfall(group,-12,-21,7.5,3.5);waterfall(group,12,-21,7.0,3.1);
   for(const[x,z,i]of[[-16,3,0],[16,1,1],[0,-13,2]])bell(group,x,z,i);
   arch(group,0,-23,.9);arch(group,0,24,.85);
  }else{
   // A stepping causeway reaches a weathered round dais suspended in the deep pool.
   for(let z=-1;z<14;z+=1.4)box(group,0,.04,z,3.7,.2,1.34,0x829e9e);
   const dais=mesh(group,cylinder,0x829e9e,0,-.3,-6,4.8,1.25,4.8,{roughness:.48,metalness:.1});dais.castShadow=false;
   for(let k=0;k<3;k++){const r=2.7+k*.52;line(group,Array.from({length:97},(_,n)=>{const a=n/96*Math.PI*2;return new THREE.Vector3(Math.cos(a)*r,.38,-6+Math.sin(a)*r);}),k%2?0xa8d9db:0x6f999f,.45);}
   // The stone carries an abstract long-wing relief, not a captured Pokemon or a new reward.
   const feather=line(group,[[-2.5,-6],[-1.4,-6.5],[0,-5.9],[1.4,-6.5],[2.5,-6]].map(([x,z])=>new THREE.Vector3(x,.39,z)),0xb4d5d3,.65);feather.name='silver-wing-stone-relief';
   waterfall(group,-13,-19.5,9.5,4.2);waterfall(group,13,-19.5,9.0,4.5);
   for(const x of[-9,9]){const shaft=mesh(group,geo(new THREE.CylinderGeometry(1.3,4.2,15,24,1,true)),0x99dbea,x,7,-11,1,1,1,{transparent:true,opacity:.045,side:THREE.DoubleSide,depthWrite:false,emissive:0x7ec6df,emissiveIntensity:.3});shaft.castShadow=false;}
   arch(group,0,20,.9);
  }
  for(const[x,z]of(space==='cave'?[[-16,4],[16,2],[0,-15]]:[[-10,-10],[10,-10],[0,-16]])){const l=new THREE.PointLight(0x77cfe1,space==='cave'?2.2:3.8,23,1.5);l.position.set(x,3,z);group.add(l);memoryLights.push({light:l,base:l.intensity,space});}
 }
 return{root,rooms,get space(){return currentSpace;},setSpace(space){currentSpace=space;for(const[id,group]of rooms)group.visible=id===space;},setReducedMotion(value){reducedMotion=Boolean(value);},setMemoryStrength(value=0){memory=Math.max(0,Math.min(1,value));for(const v of memoryLights)v.light.intensity=v.base*(1+memory*1.8);},updateOcclusion(player,camera,dt){const dx=camera.position.x-player.x,dz=camera.position.z-player.z,len=dx*dx+dz*dz||1;for(const o of occluders){if(!o.mesh.parent.visible)continue;const p=o.mesh.position,t=((p.x-player.x)*dx+(p.z-player.z)*dz)/len,x=player.x+dx*t,z=player.z+dz*t,near=t>.01&&t<.95&&Math.hypot(x-p.x,z-p.z)<3.7,target=near?.17:1,m=o.material;const alpha=m.opacity+(target-m.opacity)*(1-Math.exp(-Math.max(0,dt)*10));const transparent=alpha<.997;if(m.transparent!==transparent){m.transparent=transparent;m.needsUpdate=true;}m.opacity=alpha;m.depthWrite=!transparent;}},tick(dt,time){if(disposed)return;for(const c of caustics){c.mesh.material.opacity=c.base+(reducedMotion?0:Math.sin(time*.7+c.phase)*.05)+memory*.07;}if(reducedMotion)return;for(const f of falls){f.mesh.material.opacity=.22+Math.sin(time*1.7+f.phase)*.06;f.mesh.position.y=f.height/2+Math.sin(time*2+f.phase)*.08;}for(const m of mists)m.mesh.scale.copy(m.base).multiplyScalar(1+Math.sin(time*.8+m.phase)*.07);for(const b of bells)b.group.rotation.z=Math.sin(time*.45+b.index)*.012;},dispose(){if(disposed)return;disposed=true;root.removeFromParent();for(const r of resources)r.dispose();for(const m of materials.values())m.dispose();root.clear();}};
}
