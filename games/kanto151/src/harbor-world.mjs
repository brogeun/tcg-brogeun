import * as THREE from '../vendor/three.module.js';

// This local sightseeing area shares common coastal wildlife; departures and
// story rewards remain separate from its quiet land and shoreline habitats.
const LAND_Y=.36, SEA_Y=-.6, DECK_Y=.38;
const LAND=[[-40,30],[-40,-32],[-27,-29],[-18,-26],[-8,-23],[1,-20],[3,-14],[4,-6],[3,3],[5,11],[4,28]];
const PIER={x:9.25,z:-2,rotation:Math.PI/2,width:3.4,length:17.5,y:DECK_Y,blend:2,kind:'bridge-deck'};
const COPY=value=>JSON.parse(JSON.stringify(value));

export function createHarborBiome(){
 const field=(speciesId,caughtCount,levelRange)=>({speciesId,weight:10,levelRange,method:'field',time:'any',weather:'any',guaranteed:false,requirements:{caughtCount},biomeId:'harbor',sourceHabitat:caughtCount?'lake':'camp'});
 return {id:'harbor',name:'물빛 선착장',description:'해안 샛길 끝, 성도행 배가 쉬어 가는 작은 항구입니다.',theme:'water',requirements:{caughtCount:0},connections:['waterside'],levelRange:[2,24],spawnTable:[field(16,0,[2,4]),field(19,0,[2,4]),field(54,3,[8,24]),field(79,3,[8,24])],specialEncounters:[]};
}

export function createHarborComposition(watersideComposition){
 const c=COPY(watersideComposition);
 Object.assign(c,{
  id:'harbor',name:{'ko-KR':'물빛 선착장','en-US':'Waterside Harbor'},staged:false,
  playableBounds:{min:[-29,-23],max:[34,23]},
  palette:{ground:'#8da47a',path:'#d8c8a1',canopy:'#688b65',accent:'#b5e3d5',sky:'#a2d2df',fog:'#b7d8d8',water:'#499eac'},
  safePoint:{id:'harbor-rest',position:{x:-18,z:12},radius:4},
  terrain:{baseAmplitude:0,features:[],maximumWalkableSlope:.62,shelves:[{polygon:COPY(LAND),height:LAND_Y}]},
  paths:[
   {id:'harbor-approach',points:[[-26,16],[-22,15],[-18,14],[-13,11],[-10,6],[-7,2],[-2,-1],[3,-2]],width:3.4,surface:'soil'},
   {id:'harbor-ticket-path',points:[[-9,4],[-9,0],[-8,-2.4]],width:2.8,surface:'soil'},
   {id:'harbor-shore-walk',points:[[-4,1],[-1,5],[1,10]],width:2.2,surface:'soil'}
  ],
  mapFeatures:[
   {position:[PIER.x,PIER.z],width:PIER.width,length:PIER.length,rotation:PIER.rotation,fill:'#e4c283',stroke:'#423b30'},
   {position:[19.1,-.9],width:2.5,length:1.55,fill:'#cbb186',stroke:'#423b30'},
   {polygon:[[18.95,1.1],[23.25,1.1],[23.45,-8],[21.1,-11.2],[18.75,-8]],fill:'#f3e9cc',stroke:'#477d83'},
   {position:[21.1,-4.7],width:3.9,length:5.65,fill:'#5b9795',stroke:'#385f64'},
   {position:[-8,-5],width:5.8,length:4.4,fill:'#719c94',stroke:'#ddcf9d'},
   {position:[17.2,-.9],width:.25,length:1.72,fill:'#ee987b'}
  ],
  waterBodies:[{id:'harbor-open-sea',kind:'water',surfaceY:SEA_Y,foam:true,flowSpeed:.45,polygon:[[-90,-90],[90,-90],[90,90],[-90,90]],holes:[COPY(LAND)],basin:{floorY:-2.8,shoreBlendWidth:1.2}}],
  props:[],ecologyPockets:[
   {id:'harbor-grove-birds',habitatGroup:'harbor-grove-life',resource:'leaves',center:[-23,-13],radius:[3,4.8],speciesIds:[16],method:'field',leashRadius:4,conditions:{},count:[1,1]},
   {id:'harbor-grove-foragers',habitatGroup:'harbor-grove-life',resource:'berries',center:[-23,-6.5],radius:[3,2.5],speciesIds:[19],method:'field',leashRadius:3,conditions:{},count:[1,1]},
   {id:'harbor-grass-birds',habitatGroup:'harbor-grass-life',resource:'grass',center:[-6.8,14],radius:[2.8,2.8],speciesIds:[16],method:'field',leashRadius:3,conditions:{},count:[1,1]},
   {id:'harbor-grass-foragers',habitatGroup:'harbor-grass-life',resource:'grass',center:[-7,8.2],radius:[3,2.4],speciesIds:[19],method:'field',leashRadius:3,conditions:{},count:[1,1]},
   {id:'harbor-shore-ducks',habitatGroup:'harbor-shore-life',resource:'shore',center:[4,11],radius:[2.1,3.1],speciesIds:[54],method:'field',leashRadius:3,conditions:{},count:[1,1]},
   {id:'harbor-shore-rest',habitatGroup:'harbor-shore-life',resource:'shore',center:[4,5.4],radius:[1.8,1.5],speciesIds:[79],method:'field',leashRadius:2,conditions:{},count:[1,1]}
  ],landmarks:[],specialBindings:[],setpieces:[],structures:[],localLights:[],surfaceZones:[],digSites:[],
  entrances:[{to:'waterside',position:{x:-26,z:16},lookAt:{x:-18,z:12}}],
  budget:{maxActiveWild:6,ambientParticleBudget:32},
  ambient:{count:32,bounds:[-27,-22,28,22],minY:1,maxY:8,size:.035,color:0xffefcc,velocity:.025}
 });
 // The prepared coast has its own service layout. Harbor stations use this
 // map's safe point, including when the caller has already prepared the coast.
 for(const key of ['baseLayout','services','fishingPoint','labDoor','pendingSpecies'])delete c[key];
 const authored=(rendererKey,x,z,height,rotation=0)=>{
  const source=watersideComposition.props.find(p=>p.rendererKey===rendererKey);
  if(!source)return;
  const p=COPY(source),ratio=height/source.height;
  Object.assign(p,{x,z,height,rotation,scale:source.scale*ratio});
  p.bounds=Object.fromEntries(Object.entries(source.bounds).map(([key,value])=>[key,value*ratio]));
  delete p.walkSurface;delete p.surfaceAnchor;delete p.scaleXYZ;
  if(p.collision)p.collision.radius=Math.min(.65,p.collision.radius*ratio);
  c.props.push(p);
 };
 for(const [x,z,h] of [[-25,-17,7.2],[-18,-18,6],[-11,-16,5.5],[-20,-6,6],[-24,3,6.3],[-27,9,6.4],[-8,19,5.6],[-3,14,5],[-26,21,5.4]])authored('quaternius/TwistedTree_3',x,z,h,(x+z)*.12);
 for(const [x,z,h] of [[-16,-9,.42],[-1,8,.5],[.4,15,.4],[-19,21,.5]])authored('quaternius/Pebble_Round_1',x,z,h,x*.2);
 for(let i=0;i<29;i++){
  const x=-26+(i*7.1)%25,z=-19+(i*4.7)%36;
  if(Math.abs(x+8)<5&&Math.abs(z+5)<5||z>4&&x<-11&&x>-23||x>-5&&z>0)continue;
  authored('quaternius/Grass_Wispy_Tall',x,z,.48+(i%3)*.13,i*2.4);
 }
 return c;
}

// Geometry is baked into a handful of color batches, and owned meshes follow World.clearLevel.
export function buildHarborScenery(world){
 if(world.region!=='harbor')return;
 world.walkSurfaces.push({...PIER});
 const batches=new Map();
 const add=(geometry,color,position,rotation=[0,0,0],scale=[1,1,1])=>{
  const g=geometry.index?geometry.toNonIndexed():geometry;
  if(g!==geometry)geometry.dispose();
  for(const attribute of Object.keys(g.attributes))if(!['position','normal'].includes(attribute))g.deleteAttribute(attribute);
  g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(...position),new THREE.Quaternion().setFromEuler(new THREE.Euler(...rotation)),new THREE.Vector3(...scale)));
  if(!batches.has(color))batches.set(color,[]);batches.get(color).push(g);
 };
 const box=(color,size,p,rotation)=>add(new THREE.BoxGeometry(...size),color,p,rotation);
 const cylinder=(color,r1,r2,h,p)=>add(new THREE.CylinderGeometry(r1,r2,h,8),color,p);
 const rope=(points,color=0xcdbb8e,r=.045)=>add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map(p=>new THREE.Vector3(...p))),14,r,5,false),color,[0,0,0]);
 const collider=(id,x,z,width,depth,height=1.2)=>world.colliders.push({type:'obb',structureId:id,x,z,rotation:0,halfWidth:width/2,halfDepth:depth/2,h:height,r:Math.min(width,depth)/2});
 const fence=(x,z,length)=>{
  for(const dx of [-length/2,0,length/2])cylinder(0x967c5b,.085,.11,.9,[x+dx,LAND_Y+.45,z]);
  for(const y of [.43,.8])box(0xb69a72,[length,.085,.09],[x,LAND_Y+y,z]);
  collider('harbor-entry-fence',x,z,length,.18,.95);
 };

 // The two entrance fence pieces frame the trail, leaving the approach open.
 fence(-24,19.8,5.1);fence(-14,19.8,4);
 const hutY=world.height(-8,-5);
 box(0xddd0ab,[5.1,2.6,3.8],[-8,hutY+1.3,-5]);
 box(0x977856,[5.35,.18,4.05],[-8,hutY+.08,-5]);
 box(0x477d83,[5.8,.2,2.45],[-8,hutY+2.82,-6.02],[.28,0,0]);
 box(0x477d83,[5.8,.2,2.45],[-8,hutY+2.82,-3.98],[-.28,0,0]);
 box(0x5d8e94,[2.5,1.1,.05],[-8,hutY+1.6,-3.07]);
 box(0x96794f,[2.9,.13,.68],[-8,hutY+1.0,-2.84]);
 for(const dx of [-1.28,0,1.28])box(0xe9ddbc,[.08,1.15,.08],[-8+dx,hutY+1.6,-3.02]);
 collider('harbor-ticket-hut',-8,-5,5.3,4.1,3.3);
 const benchY=world.height(-14,-1);
 box(0x947758,[3.8,.22,.9],[-14,benchY+.65,-1]);
 box(0x947758,[3.8,.7,.16],[-14,benchY+1.2,-1.35]);
 for(const x of [-15.3,-12.7])box(0x75634c,[.18,.64,.7],[x,benchY+.32,-1]);
 collider('harbor-bench',-14,-1,3.8,1.05,1.6);
 for(const [x,z] of [[-2,-8],[-3.2,-8.1],[-2,-9.3]]){
  const y=world.height(x,z);box(0xb39365,[.95,.84,.9],[x,y+.42,z]);
  for(const dy of [.15,.68])box(0x947758,[.98,.07,.93],[x,y+dy,z]);
  collider('harbor-cargo',x,z,.98,.93,.85);
 }
 cylinder(0x85725d,.52,.55,1.15,[-4.4,world.height(-4.4,-8.3)+.575,-8.3]);
 collider('harbor-barrel',-4.4,-8.3,1.05,1.05,1.2);
 for(const [x,z] of [[-11,1],[1,1.2]]){
  const y=world.height(x,z);cylinder(0x75634c,.07,.1,2.4,[x,y+1.2,z]);
  box(0xf1dcb1,[.43,.55,.43],[x,y+2.42,z]);box(0x477d83,[.62,.13,.62],[x,y+2.75,z]);
  collider('harbor-lantern',x,z,.2,.2,2.8);
 }

 // The promenade is fully walkable; only the short gangway is closed.
 const plankCount=35,plankStep=PIER.length/plankCount;
 for(let i=0;i<plankCount;i++)box(i%3===0?0xb5956b:0xc5a77c,[plankStep-.025,.24,PIER.width],[.5+(i+.5)*plankStep,DECK_Y-.12,-2]);
 for(const z of [-3.4,-.6])box(0x826d55,[17.7,.22,.17],[9.25,DECK_Y-.34,z]);
 for(const x of [1,3.5,6.5,9.5,12.5,15.5,17.8])for(const z of [-3.66,-.34]){
  cylinder(0x826d55,.14,.18,1.7,[x,DECK_Y-.35,z]);
  cylinder(0xddd2af,.2,.2,.13,[x,DECK_Y+.5,z]);
 }
 for(let i=0;i<6;i++){
  const a=1+i*2.8,b=Math.min(17.8,a+2.8);
  for(const z of [-3.66,-.34]){
   // The last near-side span stays clear around the boarding sign.
   rope([[a,DECK_Y+.57,z],[(a+b)/2,DECK_Y+.38,z],[b,DECK_Y+.57,z]]);
   collider('harbor-pier-railing',(a+b)/2,z,b-a,.14,.8);
  }
 }
 // Railing ends do not close the landward access to the pier.
 box(0xb79b70,[2.5,.2,1.55],[19.1,.47,-.9]);
 const barrierX=17.2;
 for(const z of [-1.68,-.12])cylinder(0x7c6852,.085,.11,1.45,[barrierX,DECK_Y+.68,z]);
 rope([[barrierX,DECK_Y+1.38,-1.68],[barrierX,DECK_Y+1.08,-.9],[barrierX,DECK_Y+1.38,-.12]],0xe0c89b,.065);
 collider('harbor-boarding-barrier',barrierX,-.9,.2,1.72,1.5);
 // A full hull collider prevents access from the water, including players with Surf.
 collider('harbor-ferry-hull',21.1,-5.05,5.15,13.5,4.9);
 world.interactions.push({kind:'johto-gate',x:16.45,z:-1.1,name:'성도행 승선 안내'});

 const bx=21.1,bz=-4.2;
 const boatBox=(color,size,p,rotation)=>box(color,size,[bx+p[0],p[1],bz+p[2]],rotation);
 const hullShape=new THREE.Shape();
 for(const [i,[x,z]] of [[-2.15,5.3],[2.15,5.3],[2.35,-3.8],[0,-7],[-2.35,-3.8]].entries())i?hullShape.lineTo(x,-z):hullShape.moveTo(x,-z);
 hullShape.closePath();
 add(new THREE.ExtrudeGeometry(hullShape,{depth:1.3,bevelEnabled:true,bevelSegments:1,steps:1,bevelSize:.15,bevelThickness:.1}),0xf3e9cc,[bx,-.64,bz],[-Math.PI/2,0,0]);
 add(new THREE.ExtrudeGeometry(hullShape,{depth:.18,bevelEnabled:false}),0x3f7e83,[bx,-.63,bz],[-Math.PI/2,0,0]);
 boatBox(0xd4bc8d,[3.7,.18,8.2],[0,.82,-.2]);
 boatBox(0xf0e6ca,[3.45,1.9,5.2],[0,1.83,-.5]);
 boatBox(0x447f84,[3.9,.32,5.65],[0,2.88,-.5]);
 for(const x of [-1.74,1.74])for(const z of [-2.05,-.55,.95])boatBox(0x7099a0,[.045,.7,1.05],[x,2.07,z]);
 for(const x of [-.9,.9])boatBox(0x7099a0,[1.1,.74,.045],[x,2.08,-3.12]);
 boatBox(0xe8dfc9,[.55,1,.65],[.55,3.53,.7]);boatBox(0x427b80,[.68,.12,.78],[.55,4.05,.7]);
 boatBox(0x6a756e,[.09,1.5,.09],[-.7,3.73,-1.2]);boatBox(0x93c4ba,[.7,.4,.045],[-.34,4.08,-1.2],[0,.12,0]);
 for(const x of [-1.92,1.92]){
  for(const z of [3,4.8])boatBox(0xf4ebd2,[.075,1.05,.075],[x,1.35,z]);
  boatBox(0xf4ebd2,[.075,.075,1.8],[x,1.86,3.9]);
 }
 boatBox(0xf4ebd2,[3.9,.075,.075],[0,1.86,4.8]);
 for(const z of [-1.5,2.2])add(new THREE.TorusGeometry(.36,.13,6,12),0x4d5656,[bx-2.3,.31,bz+z],[0,Math.PI/2,0]);
 rope([[17.6,DECK_Y+.1,-3.6],[18.2,-.15,-4.1],[19,.55,-6.4]],0xc2b185,.05);
 rope([[17.6,DECK_Y+.1,-.4],[18.4,-.12,.6],[19,.55,.7]],0xc2b185,.05);

 for(const [color,geometries] of batches){
  const size=geometries.reduce((n,g)=>n+g.attributes.position.array.length,0),positions=new Float32Array(size),normals=new Float32Array(size);let offset=0;
  for(const g of geometries){positions.set(g.attributes.position.array,offset);normals.set(g.attributes.normal.array,offset);offset+=g.attributes.position.array.length;g.dispose();}
  const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.BufferAttribute(positions,3));geometry.setAttribute('normal',new THREE.BufferAttribute(normals,3));geometry.computeBoundingSphere();
  const mesh=world.owned(new THREE.Mesh(geometry,new THREE.MeshStandardMaterial({color,roughness:.87})));mesh.castShadow=true;mesh.receiveShadow=true;mesh.userData.harborScenery=true;
 }
 harborSign(world,-20,9.8,'← 물빛 해안','해안 샛길로 돌아가기',3.7);
 harborSign(world,-8,-2.45,'성도행 매표소','승선은 부두 끝에서',3.6);
 harborSign(world,13.8,-.45,'성도행 승선 통로','이곳에서 배에 오르세요',3.8);
}

function harborSign(world,x,z,title,subtitle,width){
 const y=world.height(x,z),postMaterial=new THREE.MeshStandardMaterial({color:0x927654,roughness:.95});
 const post=world.owned(new THREE.Mesh(new THREE.BoxGeometry(.14,1.9,.14),postMaterial));post.position.set(x,y+.95,z);post.receiveShadow=true;
 const frame=world.owned(new THREE.Mesh(new THREE.BoxGeometry(width+.16,1.06,.13),new THREE.MeshStandardMaterial({color:0x927654,roughness:.9})));frame.position.set(x,y+1.86,z);frame.castShadow=true;
 const canvas=document.createElement('canvas');canvas.width=1024;canvas.height=256;const ctx=canvas.getContext('2d');
 ctx.fillStyle='#f3e9cc';ctx.fillRect(0,0,1024,256);ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle='#385b5c';ctx.font='bold 65px sans-serif';ctx.fillText(title,512,93,980);ctx.fillStyle='#6c6c55';ctx.font='37px sans-serif';ctx.fillText(subtitle,512,185,970);
 const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;
 const material=new THREE.MeshStandardMaterial({map:texture,roughness:.95,side:THREE.DoubleSide,emissive:0xffffff,emissiveIntensity:.08});
 material.addEventListener('dispose',()=>texture.dispose());
 const board=world.owned(new THREE.Mesh(new THREE.PlaneGeometry(width,.95),material));board.position.set(x,y+1.86,z+.071);board.userData.harborSign=title;
 world.colliders.push({type:'obb',structureId:'harbor-sign',x,z,rotation:0,halfWidth:width/2+.08,halfDepth:.09,h:2.4,r:.09});
}
