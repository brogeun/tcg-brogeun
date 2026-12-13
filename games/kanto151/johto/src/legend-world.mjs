import {createLegendEnvironment} from './legend-environment.mjs';
import {buildBlockLandscape} from './legend-blocks.mjs';
import {LEGEND_REALMS,realmHeight} from './legend-realms.mjs';
import {createScenicKit} from './scenic-kit.mjs';

// One terrain is built on entry. All repeated stones, trees and architecture
// share geometry/material batches; no new renderer, texture download or light.
export function createLegendWorld(THREE,id,{reducedMotion=false,remembered=false}={}){
 const layout=LEGEND_REALMS[id];if(!layout)throw Error('전설의 공간을 찾을 수 없습니다.');
 const root=new THREE.Group();root.name='legend-world-'+id;root.userData.legendRealm=id;
 const resources=new Set(),materials=new Map(),batches=new Map(),instances=[],kit=createScenicKit(THREE),ground=realmHeight(id,0,0),dummy=new THREE.Object3D();
 let disposed=false,motion=!!reducedMotion;
 const own=g=>{resources.add(g);return g;};
 const cube=own(new THREE.BoxGeometry(1,1,1)),ball=own(new THREE.IcosahedronGeometry(1,1)),column=own(new THREE.CylinderGeometry(1,1,1,16)),cone=own(new THREE.ConeGeometry(1,1,7));
 function material(color,glow=false,opacity=1,vertexColors=false){const key=[color,glow,opacity,vertexColors].join(':');if(!materials.has(key))materials.set(key,new THREE.MeshStandardMaterial({color,roughness:glow?.55:.93,metalness:glow?.08:0,emissive:glow?color:0,emissiveIntensity:glow?.24:0,transparent:opacity<1,opacity,depthWrite:opacity>=1,vertexColors,side:THREE.DoubleSide}));return materials.get(key);}
 function part(geometry,color,x,y,z,sx=1,sy=1,sz=1,rx=0,ry=0,rz=0,glow=false,opacity=1,vertexColors=false){
  const mat=material(color,glow,opacity,vertexColors),key=geometry.uuid+mat.uuid;
  if(!batches.has(key))batches.set(key,{geometry,mat,transforms:[]});dummy.position.set(x,y,z);dummy.rotation.set(rx,ry,rz);dummy.scale.set(sx,sy,sz);dummy.updateMatrix();batches.get(key).transforms.push(dummy.matrix.clone());
 }
 const box=(x,y,z,w,h,d,c,rotation=0,glow=false)=>part(cube,c,x,y,z,w,h,d,0,rotation,0,glow);
 const rock=(x,y,z,w,h,d,c=layout.ground)=>box(x,y,z,1.65*w,1.65*h,1.65*d,c);
 const cyl=(x,y,z,r,h,c=layout.ground)=>part(column,c,x,y,z,r,h,r);
 function beam(a,b,width,color){const from=new THREE.Vector3(...a),to=new THREE.Vector3(...b),mid=from.clone().add(to).multiplyScalar(.5);dummy.position.copy(mid);dummy.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),to.sub(from).normalize());dummy.scale.set(width,new THREE.Vector3(...a).distanceTo(new THREE.Vector3(...b)),width);dummy.updateMatrix();const mat=material(color),key=column.uuid+mat.uuid;if(!batches.has(key))batches.set(key,{geometry:column,mat,transforms:[]});batches.get(key).transforms.push(dummy.matrix.clone());}
 function ring(x,z,r,color,y=ground+.045,width=.09){const g=own(new THREE.RingGeometry(r,r+width,64)),mesh=new THREE.Mesh(g,material(color,true,.78));mesh.rotation.x=-Math.PI/2;mesh.position.set(x,y,z);root.add(mesh);return mesh;}
 function scenic(template,x,y,z,scale=1,rotation=0,palette={}){const colors={bark:0x625444,wood:0x89745b,leaf:0x527353,stone:0x8b9a92,moss:0x71855c,...palette};for(const p of template.parts){const c=new THREE.Color(colors[p.slot]??colors[p.role]??layout.ground).multiplyScalar(p.tone??1).getHex();part(p.geometry,c,x,y,z,scale,scale,scale,0,rotation,0,false,1,true);}}
 const rng=(()=>{let seed=layout.speciesId*4793;return()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};})();

 // Keep the combat deck readable in sun and shadow, including portrait view.
 const rim=layout.floors[layout.floors.length-1];
 const deckMaterial=material(layout.ground);
 // Program source changes with the ground finish, even when Three reuses a
 // material pipeline across realm changes.
 deckMaterial.customProgramCacheKey=()=> 'legend-deck-'+layout.id;
 deckMaterial.onBeforeCompile=shader=>{
  shader.vertexShader='varying vec3 courtPoint;\n'+shader.vertexShader;
  shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
    #ifdef USE_INSTANCING
    courtPoint=(instanceMatrix*vec4(position,1.)).xyz;
    #else
    courtPoint=position;
    #endif`);
  shader.fragmentShader='varying vec3 courtPoint;\n'+shader.fragmentShader;
  const boards=layout.theme==='rainbow';
  shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
    vec2 cell=floor(courtPoint.xz*${boards?'vec2(.55,4.)':'5.'});
    float fleck=fract(sin(dot(cell,vec2(38.231,97.72)))*7634.32);
    diffuseColor.rgb*=.91+.10*fleck;
    vec2 atRim=(courtPoint.xz-vec2(${rim.x.toFixed(2)},${rim.z.toFixed(2)}))/vec2(${rim.rx.toFixed(2)},${rim.rz.toFixed(2)});
    float radius=length(atRim);
    float bank=smoothstep(.85,.90,radius)*(1.-smoothstep(.99,1.005,radius));
    diffuseColor.rgb*=1.-bank*.42;
    ${boards||layout.theme==='spring'?'diffuseColor.rgb*=.64;':''}
    diffuseColor.rgb*=1.-.27*smoothstep(.024,.05,abs(courtPoint.y-${ground.toFixed(2)}));
    ${boards?'float gap=min(fract(courtPoint.z*.83),1.-fract(courtPoint.z*.83));diffuseColor.rgb*=mix(.70,1.,smoothstep(0.,.029,gap));':''}
  `);
 };
 // Render the same ellipse the movement mask uses. A single low-poly
 // platform per floor also avoids the seams between many overlapping strips.
 const island=own(new THREE.CylinderGeometry(1,1,1,64));
 for(const floor of layout.floors){
  part(island,layout.ground,floor.x,ground-.80,floor.z,floor.rx,1.6,floor.rz);
  part(column,layout.theme==='rainbow'?0x9f8a68:0x384b48,floor.x,ground-1.7,floor.z,floor.rx*.95,.28,floor.rz*.95);
  for(let i=0;i<14;i++){const a=i*Math.PI/7,x=floor.x+Math.cos(a)*(floor.rx+.4),z=floor.z+Math.sin(a)*(floor.rz+.4);rock(x,ground-1.42,z,1.2,1.5,.9,layout.ground);}
 }
 for(const path of layout.paths){
  const dx=path.b[0]-path.a[0],dz=path.b[1]-path.a[1],length=Math.hypot(dx,dz),angle=Math.atan2(dx,dz),x=(path.a[0]+path.b[0])/2,z=(path.a[1]+path.b[1])/2;
  box(x,ground-.32,z,path.width,.54,length,layout.theme==='rainbow'?0xa99171:layout.ground,angle);
  const steps=Math.ceil(length/2);
  for(let n=0;n<steps;n++){
   const t=(n+.5)/steps,px=path.a[0]+dx*t,pz=path.a[1]+dz*t;
   // End the path at the court lip to leave the interior free for warning marks.
   if(Math.hypot((px-rim.x)/rim.rx,(pz-rim.z)/rim.rz)<.93)continue;
   box(px,ground+.025,pz,path.width-.34,.04,length/steps-.12,layout.theme==='rainbow'?0xb88c63:layout.theme==='spring'?0xbccdbc:0x859180,angle);
   if(layout.theme==='rainbow'||layout.theme==='abyss')for(const side of [-1,1]){const xx=px+Math.cos(angle)*side*(path.width/2+.18),zz=pz-Math.sin(angle)*side*(path.width/2+.18);cyl(xx,ground-2.0,zz,.18,4.2,0x817c6f);}
  }
 }
 const baseY=layout.theme==='rainbow'?-8.5:-2.25;
 // Carry the background past the fog cutoff on landscape screens.
 box(0,baseY,-3,300,.22,300,layout.water);
 // A static stepped surface below the islands. Vary the scale for cloud,
 // lava and water without a scrolling texture or an extra pass.
 const surface=material(layout.water);
 surface.customProgramCacheKey=()=> 'legend-basin-'+layout.theme;
 surface.onBeforeCompile=shader=>{
  shader.vertexShader='varying vec2 basin;\n'+shader.vertexShader.replace('#include <begin_vertex>',
    '#include <begin_vertex>\nbasin=(instanceMatrix*vec4(position,1.)).xz;');
  shader.fragmentShader='varying vec2 basin;\n'+shader.fragmentShader;
  const lava=layout.theme==='ember',cloud=layout.theme==='rainbow';
  shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
    vec2 shelf=floor(basin*${cloud?'vec2(.23,.56)':lava?'vec2(.64,.89)':'vec2(.56,2.8)'});
    float ripple=fract(sin(dot(shelf,vec2(41.13,67.83)))*3591.2);
    float strata=floor((sin(shelf.y*.43+shelf.x*.74)+sin(shelf.y*.73-shelf.x*.29))*1.8);
    diffuseColor.rgb*=.96+.045*strata+.11*ripple;
    ${lava?'diffuseColor.rgb+=vec3(.09,.053,.009)*step(2.,strata);':cloud?'':'diffuseColor.rgb+=vec3(.044,.063,.068)*step(.96,ripple);'}
  `);
 };
 for(let i=0;i<22;i++){const side=i%2?1:-1,x=side*(26+rng()*5),z=-36+rng()*65;
  rock(x,ground-2,z,2.3+rng()*3,3+rng()*7,2+rng()*3,layout.theme==='ember'?0x494442:layout.ground);
 }
 for(const lore of layout.lore){ring(...lore.point,.55,layout.accent);rock(lore.point[0]+.65,ground+.15,lore.point[1]+.5,.27,.18,.23,layout.accent);}
 ring(...layout.exit,1.4,layout.accent);

 if(layout.theme==='thunder'){
  for(const side of [-1,1])for(let i=0;i<6;i++){const x=side*(23+i%2*4),z=-34+i*10,h=4.5+i%3*2.4;
   cyl(x,ground+h/2,z,1.1,h,0x52565d);part(cone,0x65707a,x,ground+h+.6,z,1.25,1.2,1.25);
   box(x+.3,ground+h*.5,z+1.02,.1,h*.65,.05,0xe2c78e,0,true);
  }
  for(const x of [-10,10]){cyl(x,ground+5.2,-34,.8,10.4,0x5f6871);beam([x,ground+10,-34],[x*.35,ground+13,-35],.38,0x3b434b);}
  for(let i=0;i<12;i++)rock(-29+rng()*58,13+rng()*4,-40+rng()*9,6,1.1,4,0x5c6c7b);
 }else if(layout.theme==='ember'){
  for(let i=0;i<30;i++){
   const a=i/30*Math.PI*2,x=Math.cos(a)*30,z=-7+Math.sin(a)*33,h=3+rng()*6;
   // The south rim is breached where the player enters the crater. Keep the
   // centre open all the way to the approach path, including camera space.
   if(z>13&&Math.abs(x)<12)continue;
   if(z>13&&Math.abs(x)<21){
    rock(x,ground-.15,z,3.1,1.65,2.9,0x65564e);
    rock(x*.84,ground-.30,z+1.1,1.35,.65,1.45,0x84664c);
   }else rock(x,ground+1.7,z,4.5,h,3.8,0x65564e);
  }
  for(const side of [-1,1]){for(let n=0;n<9;n++)box(side*(21+n%2),ground-1.9,-31+n*6,2.6,.08,4,0xc47747,side*.18,true);}
  for(const x of [-13,13]){cyl(x,ground+4.4,-34,1.2,8.8,0x494547);rock(x,ground+9,-34,2.3,1.7,1.6,0x84664c);}
  for(let n=0;n<16;n++)rock(-27+rng()*54,ground-1.7,-37+rng()*68,.6,.2,.45,0xd79962);
 }else if(layout.theme==='spring'||layout.theme==='abyss'){
  const deep=layout.theme==='abyss';
  for(const side of [-1,1])for(let i=0;i<4;i++){
   const x=side*(23+i%2*4),z=-32+i*17;
   cyl(x,ground+3,z,.8,6,deep?0x78949c:0xb5c9b8);box(x,ground+6.2,z,2.2,.4,2.0,deep?0x91aeb2:0xc5d5c1);
   if(z<0)beam([x,ground+6,z],[x*.72,ground+8.3,z-4],.48,deep?0x668692:0xb4c7b8);
  }
  for(const side of [-1,1]){
   const fall=new THREE.Mesh(cube,material(deep?0x7ebac7:0xb9ddd5,false,.56));fall.position.set(side*17,ground+5.4,-36);fall.scale.set(deep?7:4,13,.14);root.add(fall);
   for(let n=0;n<4;n++)ring(side*17,-35,2.3+n*.34,0xb4dad7,ground-1.8+n*.018,.045);
  }
  if(deep){
   for(const [x,z]of [[-14,-29],[14,-29],[0,-35]]){cyl(x,ground+2,z,.22,4,0x76949e);part(cone,0xbedde4,x,ground+3.5,z,.75,1,.75,Math.PI,0,0,true);ring(x,z,1.0,layout.accent,ground+3.9,.08);}
   for(let n=0;n<18;n++)rock(-30+rng()*60,ground-1.9,-38+rng()*68,.6,.4,.4,0x699eae);
  }else{
   for(let n=0;n<38;n++){const side=n%2?1:-1,x=side*(22+rng()*8),z=-34+rng()*61;part(cone,0x7dbaaf,x,ground+.6,z,.42,.9+rng(),.42,0,n*.67,0);}
   const tree=kit.tree({seed:2,width:5,depth:4.6,height:7.4,branchClearance:3.4});
   for(const [x,z]of [[-28,-27],[29,-22],[-29,18],[29,20]])scenic(tree,x,ground,z,1,0,{leaf:0x6f9b83,bark:0x817e64});
  }
 }else if(layout.theme==='rainbow'){
  for(const [x,z]of [[-13,-33],[13,-33]]){cyl(x,ground-4,z,1.6,9,0xb1a281);box(x,ground+2.6,z,.38,5.2,.38,0x8d6551);}
  for(let n=0;n<3;n++){
   const base=n===0?ground:ground+6+(n-1)*2.7,top=ground+6+n*2.7;
   const span=16.6-n*3.45,mid=(base+top)*.5;
   box(0,mid,-35,span,top-base,4.05,0x8b694e);
   for(const side of [-1,1])for(let j=0;j<3;j++){
     const xx=side*span*(.13+j*.15);
     box(xx,mid+.15,-32.93,span*.09,(top-base)*.52,.18,0xe2c994);
     box(xx,mid+.15,-32.79,.13,(top-base)*.54,.12,0x8b694e);
   }
   const y=ground+6.0+n*2.7,width=22-n*4;box(0,y,-34,width,.45,6,0x8b694e);box(0,y-.32,-34,width+1,.16,6.6,0xe2c994);
   for(const side of [-1,1])part(cube,0xab7451,side*(width/4),y+.65,-34,width/2+.6,.3,6.6,0,0,-side*.13);
  }
  for(const x of [-23,23])for(const z of [-27,4,26]){cyl(x,ground+.8,z,.14,1.6,0xc6ad77);part(cone,layout.accent,x,ground+1.8,z,.4,.6,.4,Math.PI,0,0,true);}
  const colors=[0xdb9d87,0xe2b386,0xe7d29a,0xb8cfb1,0x95c4ca,0xaab9d4,0xb8a6c9];
  for(let n=0;n<7;n++){const g=own(new THREE.TorusGeometry(21+n*.38,.16,5,64,Math.PI)),arc=new THREE.Mesh(g,material(colors[n],true,.78));arc.position.set(0,ground+5,-35);root.add(arc);}
  for(let n=0;n<26;n++)part(ball,n%2?0xe2e7da:0xc6d7d4,-34+rng()*68,-5-rng()*4,-39+rng()*75,5+rng()*7,1.5,4+rng()*5,0,0,0,false,.72);
 }else{
  const old=kit.tree({kind:'old',seed:2,width:7,depth:6,height:13,branchClearance:4.6,trunkRadius:.55}),young=kit.tree({seed:1,width:4.4,depth:4,height:7,branchClearance:3.6});
  for(let n=0;n<18;n++){const side=n%2?1:-1,x=side*(28+rng()*4),z=-35+rng()*64;scenic(n%3?old:young,x,ground,z,1,n*.49,{leaf:side<0?0x71866a:0x6d9d75,bark:side<0?0x75664f:0x64775a});}
  for(const side of [-1,1])for(let n=0;n<5;n++)beam([side*31,ground-.3,-35+n*14],[side*22,ground-1,-30+n*14],.65,0x6d654e);
  const shrine=kit.building({kind:'shrine',seed:1,width:5.8,depth:4.4,height:5.5});scenic(shrine,0,ground,-35,1,0,{wall:0xa2b38c,wood:0x897d5e,roof:0x597e6a});
  for(let n=0;n<3;n++){const ringMesh=new THREE.Mesh(own(new THREE.TorusGeometry(4.3+n*.65,.055,5,48)),material([0xd1d4a1,0xa5d4b1,0xb4b6d0][n],true,.7));ringMesh.position.set(0,ground+4,-32);ringMesh.rotation.y=(n-1)*.35;root.add(ringMesh);}
 }

 let transforms=0;
 for(const {geometry,mat,transforms:matrices}of batches.values()){
  const mesh=new THREE.InstancedMesh(geometry,mat,matrices.length);matrices.forEach((m,i)=>mesh.setMatrixAt(i,m));mesh.instanceMatrix.needsUpdate=true;mesh.castShadow=mat.opacity>=1;mesh.receiveShadow=true;root.add(mesh);instances.push(mesh);transforms+=matrices.length;
 }
 // Share the battle atlas silhouettes so each approach frames the same habitat.
 const skyline=new THREE.Group();skyline.name='legend-block-landmarks-'+id;
 const skylineItems=new Set();
 buildBlockLandscape(layout.speciesId,skyline,item=>{skylineItems.add(item);return item;},{landmarksOnly:true});
 skyline.scale.setScalar(.77);skyline.position.set(0,ground,-24);root.add(skyline);
 for(const mesh of skyline.children)transforms+=mesh.count;
 const positions=new Float32Array(72*3);for(let n=0;n<72;n++){positions[n*3]=-27+rng()*54;positions[n*3+1]=ground+.3+rng()*6;positions[n*3+2]=-35+rng()*62;}
 const particlesGeo=own(new THREE.BufferGeometry());particlesGeo.setAttribute('position',new THREE.BufferAttribute(positions,3));const particlesMat=new THREE.PointsMaterial({color:layout.accent,size:layout.theme==='ember'?.12:.08,transparent:true,opacity:remembered?.26:.48,depthWrite:false});materials.set('particles',particlesMat);const particles=new THREE.Points(particlesGeo,particlesMat);root.add(particles);
 const aura=ring(0,-17,remembered?2:4,layout.accent,ground+.055,.13);
 aura.name='realm-altar';
 const dressing=createLegendEnvironment(THREE,layout.speciesId,layout);
 dressing.root.position.set(layout.boss[0],ground,layout.boss[1]);root.add(dressing.root);
 // Count non-instanced architecture, rings and waterfalls as well.
 const stats={instances:transforms+dressing.count,drawCalls:0,triangles:0,newLights:0,newTextures:0};
 root.traverse(mesh=>{
  if(mesh.isMesh||mesh.isPoints)stats.drawCalls++;
  if(mesh.isMesh)stats.triangles+=(mesh.geometry.index||mesh.geometry.attributes.position).count/3*(mesh.isInstancedMesh?mesh.count:1);
 });
 root.userData.performance=stats;
 return {root,layout,stats,get disposed(){return disposed;},setReducedMotion(v){motion=!!v;},setBattle(active){aura.visible=!active;},tick(dt,elapsed){if(disposed||motion)return;dressing.tick(elapsed);particles.rotation.y=Math.sin(elapsed*.035)*.025;particles.position.y=Math.sin(elapsed*.26)*.12;},setReveal(value){aura.material.emissiveIntensity=.24+Math.max(0,Math.min(1,value))*.18;},
  dispose(){if(disposed)return;disposed=true;dressing.dispose();root.removeFromParent();for(const mesh of instances)mesh.dispose();for(const object of skylineItems)object.dispose();for(const g of resources)g.dispose();for(const m of new Set(materials.values()))m.dispose();kit.dispose();root.clear();}
 };
}
