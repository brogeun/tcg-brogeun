import {illumination} from './lighting.mjs';
import {EffectPool} from './effect-pool.mjs';
import {containsBasePoint} from './base-layout.mjs';
import {buildRegion,regionHeight,waterAt} from './region-world.mjs';
import * as THREE from '../vendor/three.module.js';
import {GLTFLoader} from '../vendor/GLTFLoader.js';
import {createWorldImageCache,bindWorldImageCacheLifetime} from './world-image-cache.mjs';
import {prepareStartupRender} from './startup-render.mjs';
export {THREE};
export class World{
 constructor(canvas){this.renderer=new THREE.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'});this.renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));this.renderer.setSize(innerWidth,innerHeight);this.renderer.shadowMap.enabled=true;this.renderer.shadowMap.type=THREE.PCFSoftShadowMap;this.renderer.toneMapping=THREE.ACESFilmicToneMapping;this.renderer.toneMappingExposure=1.15;this.scene=new THREE.Scene();this.scene.background=new THREE.Color(0xb4d9d7);this.camera=new THREE.PerspectiveCamera(45,innerWidth/innerHeight,.15,360);this.camera.position.set(15,13,20);this.hemi=new THREE.HemisphereLight(0xe8ffe8,0x40574b,1.85);this.scene.add(this.hemi);this.sun=new THREE.DirectionalLight(0xffe3b5,2.5);this.sun.position.set(35,50,25);this.sun.castShadow=true;this.sun.shadow.mapSize.set(2048,2048);Object.assign(this.sun.shadow.camera,{left:-32,right:32,top:32,bottom:-32,near:1,far:130});this.sun.shadow.bias=-.0003;this.sun.shadow.normalBias=.08;this.scene.add(this.sun,this.sun.target);this.rim=new THREE.DirectionalLight(0xb3e5ff,1.1);this.rim.position.set(-30,15,-20);this.scene.add(this.rim);this.level=new THREE.Group();this.scene.add(this.level);this.actors=new THREE.Group();this.scene.add(this.actors);this.effects=new THREE.Group();this.scene.add(this.effects);this.templates=new Map();this.environmentManager=new THREE.LoadingManager();this.environmentImages=createWorldImageCache(THREE,{manager:this.environmentManager,getLoadOptions:()=>({crossOrigin:this.loader?.crossOrigin??'anonymous',requestHeader:this.loader?.requestHeader||{}})});this.loader=new GLTFLoader(this.environmentManager);this.releaseEnvironmentImages=bindWorldImageCacheLifetime(this.environmentImages);this.colliders=[];this.interactions=[];this.elapsed=0;this.wind={value:0};this.windShaders=[];this.particles=[];this.rings=[];this.beams=[];this.orbit={yaw:.42,pitch:.61,distance:18};this.cameraTarget=new THREE.Vector3();this.shake=0;this.region='verdant';this.quality='auto';this.fpsSamples=[];this.addSky();window.addEventListener('resize',()=>this.resize());this.resize();}
 resize(){const w=document.documentElement.clientWidth||innerWidth,h=document.documentElement.clientHeight||innerHeight;this.renderer.domElement.style.width='100%';this.renderer.domElement.style.height='100%';this.renderer.setSize(w,h,false);this.camera.aspect=w/h;this.camera.updateProjectionMatrix();}
 addSky(){const g=new THREE.SphereGeometry(220,24,12);const m=new THREE.ShaderMaterial({side:THREE.BackSide,depthWrite:false,uniforms:{top:{value:new THREE.Color(0x70bccc)},bottom:{value:new THREE.Color(0xcfe5c5)}},vertexShader:'varying vec3 vWorld; void main(){vWorld=(modelMatrix*vec4(position,1.0)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(vWorld,1.0);}',fragmentShader:'varying vec3 vWorld; uniform vec3 top;uniform vec3 bottom;void main(){float h=clamp((vWorld.y+20.0)/120.0,0.0,1.0);gl_FragColor=vec4(mix(bottom,top,h),1.0);}' });this.sky=new THREE.Mesh(g,m);this.scene.add(this.sky);}
 height(x,z){if(this.bossArena)return 0;return regionHeight(this,x,z);}
 async template(path){if(!this.templates.has(path)){const request=this.loader.loadAsync(new URL(`../assets/environment/${path}.glb`,import.meta.url).href).then(g=>{const obj=g.scene;obj.updateMatrixWorld(true);const bounds=new THREE.Box3().setFromObject(obj);obj.userData.bounds=bounds;obj.traverse(m=>{if(!m.isMesh)return;m.castShadow=true;m.receiveShadow=true;for(const mat of Array.isArray(m.material)?m.material:[m.material]){if(mat.map)mat.map.anisotropy=Math.min(4,this.renderer.capabilities.getMaxAnisotropy());if(path.includes('tent'))mat.color.multiply(new THREE.Color(0xe29953));if(path.includes('campfire'))mat.color.multiply(new THREE.Color(0x62402d));if(/Tree|Grass|Bush|Fern|Flower|Pine|Plant/.test(path)&&!mat.userData.wind){mat.userData.wind=true;mat.onBeforeCompile=shader=>{shader.uniforms.kantoTime=this.wind;shader.vertexShader='uniform float kantoTime;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n transformed.x += sin(kantoTime*1.2 + position.y*.8 + position.x*2.0)*.025*max(0.0,position.y);');};}}});return obj;}).catch(error=>{if(this.templates.get(path)===request)this.templates.delete(path);throw error;});this.templates.set(path,request);}return this.templates.get(path);}
 shortcutSnapshot(shortcut){if(shortcut.regionId!==this.region||!shortcut.blockerAsset)return [];const path=shortcut.blockerAsset.replace('.glb','');return (this.placementRecords||[]).filter(r=>r.path===path&&Math.hypot(r.p.x-shortcut.interaction[0],r.p.z-shortcut.interaction[1])<5).map(r=>{const matrix=new THREE.Matrix4();r.mesh.getMatrixAt(r.index,matrix);return {...r,matrix};});}
 restoreShortcutPreview(snapshot=[]){for(const r of snapshot){r.mesh.setMatrixAt(r.index,r.matrix);r.mesh.instanceMatrix.needsUpdate=true;r.mesh.computeBoundingSphere();}}
 previewShortcut(s,snapshot,f){for(const r of snapshot){let m;if(s.capability==='strength'&&s.pushTo)m=new THREE.Matrix4().makeTranslation((s.pushTo[0]-r.p.x)*f,0,(s.pushTo[1]-r.p.z)*f).multiply(r.matrix);else{const y=this.height(r.p.x,r.p.z);m=new THREE.Matrix4().makeTranslation(r.p.x,y,r.p.z).multiply(new THREE.Matrix4().makeScale(1-f,1-f,1-f)).multiply(new THREE.Matrix4().makeTranslation(-r.p.x,-y,-r.p.z)).multiply(r.matrix);}r.mesh.setMatrixAt(r.index,m);r.mesh.instanceMatrix.needsUpdate=true;r.mesh.computeBoundingSphere();}}
 clearShortcut(shortcut){if(shortcut.regionId!==this.region||!shortcut.blockerAsset)return;this.clearedShortcuts??=new Set();if(this.clearedShortcuts.has(shortcut.id))return;const snapshot=this.shortcutSnapshot(shortcut),props=new Set(snapshot.map(r=>r.p));this.previewShortcut(shortcut,snapshot,1);if(shortcut.capability==='strength'&&shortcut.pushTo){for(const c of this.colliders)if(props.has(c.prop)){c.x=shortcut.pushTo[0];c.z=shortcut.pushTo[1];}}else this.colliders=this.colliders.filter(c=>!props.has(c.prop));this.clearedShortcuts.add(shortcut.id);}


 owned(mesh){mesh.userData.owned=true;this.level.add(mesh);return mesh;}
 async build(biome,onProgress=()=>{}){if(!this.compositions?.regions[biome.id])throw Error('Missing authored region: '+biome.id);return buildRegion(this,biome,onProgress);}
 async prepareFirstFrame(){return prepareStartupRender(this.renderer,this.scene,this.camera);}
 // Only a fully prepared title environment may be handed to its first field entry.
 // Actors and saved progress are always rebuilt by Game.enterRegion as usual.
 discardTitlePreview(){this.titlePreview=null;}
 markTitlePreview(biome){
  this.discardTitlePreview();
  if(!biome||this.biome!==biome||this.region!==biome.id||!this.composition||this.ground?.parent!==this.level)return false;
  this.titlePreview={biome,source:this.compositions?.regions[biome.id],composition:this.composition,level:this.level,ground:this.ground};return true;
 }
 consumeTitlePreview(biome){
  const preview=this.titlePreview;this.discardTitlePreview();
  if(!preview||preview.biome!==biome||this.biome!==biome||this.region!==biome.id||preview.source!==this.compositions?.regions[biome.id]||preview.composition!==this.composition||preview.level!==this.level||preview.ground!==this.ground||this.ground?.parent!==this.level)return false;
  this.clearEffects();this.previewMarkersHidden=undefined;this.interiorBlend=undefined;this.dayBlend=undefined;this.starterFrame=null;this.encounterFocus=null;
  const safe=this.composition.safePoint?.position;if(safe)this.cameraTarget.set(safe.x,1,safe.z);return true;
 }
 isWater(x,z){return !!waterAt(this,x,z);}
 setPickupVisible(key,visible){for(const r of this.placementRecords||[])if(r.p.pickupKey===key){r.originalMatrix??=(()=>{const m=new THREE.Matrix4();r.mesh.getMatrixAt(r.index,m);return m;})();r.mesh.setMatrixAt(r.index,visible?r.originalMatrix:new THREE.Matrix4().makeScale(0,0,0));r.mesh.instanceMatrix.needsUpdate=true;r.mesh.computeBoundingSphere();}}
 syncPickupVisibility(playTime){for(const i of this.interactions)if(i.kind==='pickup'){const visible=!i.usedUntil||i.usedUntil<=playTime;if(i.visualVisible!==visible){this.setPickupVisible(i.key,visible);i.visualVisible=visible;}}}
 addStationSign(x,z,color,kind){
  if(this.region==='verdant'&&containsBasePoint(x,z))return [];
  if(!['heal','save','camp','food','drink'].includes(kind)){
   const sign=this.owned(new THREE.Mesh(new THREE.IcosahedronGeometry(.35,0),new THREE.MeshBasicMaterial({color,toneMapped:false})));
   sign.position.set(x,this.height(x,z)+1.9,z);sign.userData.interfaceMarker=true;return [sign];
  }
  // Small grounded badges repeat the base's shapes without adding large buildings.
  // The interaction point stays unchanged and has no new physical obstacle.
  const buckets=new Map(),y=this.height(x,z),symbols=[];
  const add=(geometry,key,position,rotation=[0,0,0],scale=[1,1,1])=>{
   const g=geometry.index?geometry.toNonIndexed():geometry;if(g!==geometry)geometry.dispose();
   for(const attribute of Object.keys(g.attributes))if(!['position','normal'].includes(attribute))g.deleteAttribute(attribute);
   g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(...position),new THREE.Quaternion().setFromEuler(new THREE.Euler(...rotation)),new THREE.Vector3(...scale)));
   if(!buckets.has(key))buckets.set(key,[]);buckets.get(key).push(g);
  };
  const box=(key,size,p,rotation)=>add(new THREE.BoxGeometry(...size),key,p,rotation);
  box('post',[.12,1.13,.12],[0,.565,0]);
  box('post',[.87,.77,.12],[0,1.16,0]);
  box('board',[.77,.67,.03],[0,1.16,.077]);
  box('board',[.77,.67,.03],[0,1.16,-.077]);
  for(const side of [-1,1]){
   const z=.109*side;
   if(kind==='heal'){
    box('symbol',[.46,.12,.025],[0,1.16,z]);box('symbol',[.12,.47,.025],[0,1.16,z]);
   }else if(kind==='save'){
    for(const side of [-1,1])box('symbol',[.235,.35,.025],[side*.13,1.15,z],[0,0,side*.07]);
    box('board',[.035,.37,.027],[0,1.15,z+side*.018]);
   }else if(kind==='camp'){
    add(new THREE.SphereGeometry(.115,8,5),'symbol',[0,1.05,z],[0,0,0],[1.2,.82,.2]);
    for(const [dx,dy,r] of [[-.18,.13,.055],[-.065,.23,.063],[.065,.23,.063],[.18,.13,.055]])add(new THREE.SphereGeometry(r,7,5),'symbol',[dx,1.1+dy,z],[0,0,0],[.8,1.05,.3]);
   }else if(kind==='food'){
    box('symbol',[.34,.4,.025],[0,1.12,z]);
    add(new THREE.TorusGeometry(.105,.025,5,12,Math.PI),'symbol',[0,1.335,z]);
    box('board',[.26,.035,.028],[0,1.22,z+side*.018]);
    box('board',[.22,.1,.028],[0,1.02,z+side*.018]);
   }else{
    const triangle=new THREE.BufferGeometry();triangle.setAttribute('position',new THREE.Float32BufferAttribute([0,1.43,z,-.17,1.12,z,.17,1.12,z],3));triangle.computeVertexNormals();add(triangle,'symbol',[0,0,0]);
    add(new THREE.SphereGeometry(.17,9,6),'symbol',[0,1.09,z],[0,0,0],[1,.85,.12]);
   }
  }
  const regionalPost=this.region==='complex'?0x647977:this.region==='caldera'?0x817263:0xaa784a;
  const symbolColor=kind==='heal'?0x66844c:kind==='drink'?0x6096a2:kind==='food'?0xf0d391:0x785035;
  for(const [key,geometries] of buckets){
   const size=geometries.reduce((n,g)=>n+g.attributes.position.array.length,0),positions=new Float32Array(size),normals=new Float32Array(size);let offset=0;
   for(const g of geometries){positions.set(g.attributes.position.array,offset);normals.set(g.attributes.normal.array,offset);offset+=g.attributes.position.array.length;g.dispose();}
   const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.BufferAttribute(positions,3));geometry.setAttribute('normal',new THREE.BufferAttribute(normals,3));geometry.computeBoundingSphere();
   const tint=key==='post'?regionalPost:key==='board'?(kind==='food'?0x785035:this.region==='complex'?0xd4ddd2:0xf5e7c8):symbolColor;
   const material=new THREE.MeshStandardMaterial({color:tint,roughness:key==='post'?.82:.96,side:THREE.DoubleSide,emissive:key==='post'?0x000000:tint,emissiveIntensity:key==='board'?.1:.045});
   const mesh=this.owned(new THREE.Mesh(geometry,material));mesh.position.set(x+.65,y,z-.45);mesh.receiveShadow=true;
   mesh.userData.interfaceMarker=true;mesh.userData.serviceSign=kind;mesh.userData.supplySymbol=key==='symbol';
   if(key==='symbol')symbols.push(mesh);
  }
  return symbols;
 }
 addBeacon(x,z,color){const quiet=this.region==='complex'||this.region==='highlands'&&x>4&&x<20&&z>-22&&z<5;if(quiet){const ring=this.owned(new THREE.Mesh(new THREE.RingGeometry(.30,.36,24),new THREE.MeshBasicMaterial({color,transparent:true,opacity:.18,side:THREE.DoubleSide,depthWrite:false})));ring.rotation.x=-Math.PI/2;ring.position.set(x,this.height(x,z)+.035,z);ring.userData.beacon=true;ring.userData.interfaceMarker=true;return;}const woodland=this.region==='verdant';if(woodland&&containsBasePoint(x,z))return;const ring=this.owned(new THREE.Mesh(new THREE.RingGeometry(woodland?.44:.85,woodland?.52:1,32),new THREE.MeshBasicMaterial({color,transparent:true,opacity:woodland?.28:.5,side:THREE.DoubleSide})));ring.rotation.x=-Math.PI/2;ring.position.set(x,this.height(x,z)+.1,z);ring.userData.beacon=true;ring.userData.interfaceMarker=true;const beam=this.owned(new THREE.Mesh(new THREE.CylinderGeometry(woodland?.015:.025,woodland?.015:.025,woodland?.8:3.2,5),new THREE.MeshBasicMaterial({color,transparent:true,opacity:woodland?.18:.4})));beam.position.set(x,this.height(x,z)+(woodland?.4:1.6),z);beam.userData.interfaceMarker=true;}
 addAtmosphere(random,id){const spec=this.composition?.ambient,n=spec?.count??180,a=new Float32Array(n*3),b=spec?.bounds||[-60,-60,60,60];for(let i=0;i<n;i++){a[i*3]=b[0]+random()*(b[2]-b[0]);a[i*3+1]=(spec?.minY??1)+random()*((spec?.maxY??21)-(spec?.minY??1));a[i*3+2]=b[1]+random()*(b[3]-b[1]);}const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(a,3));const m=new THREE.PointsMaterial({color:spec?.color||(id==='volcano'?0xffbc6d:id==='ruins'?0xcbb6ff:0xfff4c9),size:spec?.size||(id==='frozen'?.12:.055),transparent:true,opacity:.75,depthWrite:false});this.motes=this.owned(new THREE.Points(g,m));}

 clearLevel(){this.discardTitlePreview();for(const m of this.ownedMaterials||[])m.dispose();this.ownedMaterials=[];this.composition=null;this.baseFacilities=null;this.verdantLandscape=null;this.verdantLandscapeStats=null;this.highlandsCavern=null;this.complexRuins=null;this.expeditionGroundCover=null;this.verdantExpedition=null;this.watersideExpedition=null;this.calderaExpedition=null;this.highlandsOutdoor=null;this.harborExpedition=null;this.previewMarkersHidden=undefined;this.interiorBlend=undefined;this.dayBlend=undefined;this.cutawayMeshes=[];this.clearedShortcuts=new Set();this.gates=[];this.walkSurfaces=[];this.placementRecords=[];this.encounterFocus=null;this.colliders=[];this.interactions=[];this.water=null;this.fireLight=null;this.level.traverse(o=>{if(o.isInstancedMesh)o.dispose();if(o.userData.owned){o.geometry?.dispose();if(o.material){for(const m of Array.isArray(o.material)?o.material:[o.material])m.dispose();}}});this.level.clear();this.clearEffects();}
 clearEffects(){for(const o of [...this.effects.children]){if(!this.effectPool?.release(o)){o.geometry?.dispose();o.material?.dispose();}}this.effectPool?.dispose();this.effects.clear();this.particles=[];this.rings=[];this.beams=[];}
 pooledEffect(key,create){this.effectPool??=new EffectPool();return this.effectPool.acquire(key,create);}
 releaseEffect(mesh){if(this.effectPool?.release(mesh))return;this.effects.remove(mesh);mesh.geometry?.dispose();mesh.material?.dispose();}
 collision(x,z,r=.55){if(this.bossArena)return this.bossArena.collision(x,z);const bounds=this.composition?.playableBounds||{min:[-68,-68],max:[68,68]};x=Math.max(bounds.min[0],Math.min(bounds.max[0],x));z=Math.max(bounds.min[1],Math.min(bounds.max[1],z));for(const c of this.colliders){if(c.disabled)continue;if(c.type==='obb'){const co=Math.cos(c.rotation),si=Math.sin(c.rotation),dx=x-c.x,dz=z-c.z;let lx=dx*co-dz*si,lz=dx*si+dz*co;const qx=Math.max(-c.halfWidth,Math.min(c.halfWidth,lx)),qz=Math.max(-c.halfDepth,Math.min(c.halfDepth,lz)),vx=lx-qx,vz=lz-qz,d=Math.hypot(vx,vz);if(d<r){if(d>.001){lx=qx+vx/d*r;lz=qz+vz/d*r;}else if(c.halfWidth-Math.abs(lx)<c.halfDepth-Math.abs(lz))lx=(lx<0?-1:1)*(c.halfWidth+r);else lz=(lz<0?-1:1)*(c.halfDepth+r);x=c.x+lx*co+lz*si;z=c.z-lx*si+lz*co;}continue;}const dx=x-c.x,dz=z-c.z,d=Math.hypot(dx,dz),min=c.r+r;if(d<min){const angle=d>.001?Math.atan2(dz,dx):0;x=c.x+Math.cos(angle)*min;z=c.z+Math.sin(angle)*min;}}return [x,z];}
 burst(position,color,count=20,power=1){
  count=Math.max(1,Math.round(count));
  const p=this.pooledEffect('burst:'+count,()=>{
   const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(new Float32Array(count*3),3));
   const mesh=new THREE.Points(g,new THREE.PointsMaterial({transparent:true,opacity:1,depthWrite:false,blending:THREE.AdditiveBlending}));
   mesh.userData.effectVelocities=Array.from({length:count},()=>new THREE.Vector3());return mesh;
  });
  const attribute=p.geometry.attributes.position;attribute.array.fill(0);attribute.needsUpdate=true;
  const v=p.userData.effectVelocities;for(const velocity of v)velocity.set((Math.random()-.5)*5*power,Math.random()*4*power,(Math.random()-.5)*5*power);
  p.material.color.set(color);p.material.size=.12*power;p.material.opacity=1;p.position.copy(position);this.effects.add(p);this.particles.push({mesh:p,v,life:.8,max:.8});
 }
 ring(position,color,radius=3,life=.6){
  const m=this.pooledEffect('ring',()=>new THREE.Mesh(new THREE.RingGeometry(.8,1,48),new THREE.MeshBasicMaterial({transparent:true,opacity:.8,side:THREE.DoubleSide,depthWrite:false,blending:THREE.AdditiveBlending})));
  m.material.color.set(color);m.material.opacity=.8;m.rotation.x=-Math.PI/2;m.position.copy(position);m.position.y+=.08;this.effects.add(m);this.rings.push({mesh:m,life,max:life,radius});return m;
 }
 beam(from,to,color,width=.15,life=.18,electric=false){if(electric){const pts=[from.clone()];for(let i=1;i<7;i++){const p=from.clone().lerp(to,i/7);p.x+=(Math.random()-.5)*1.1;p.y+=(Math.random()-.5)*.9;p.z+=(Math.random()-.5)*1.1;pts.push(p);}pts.push(to.clone());const curve=new THREE.CatmullRomCurve3(pts);const mesh=new THREE.Mesh(new THREE.TubeGeometry(curve,20,width,5,false),new THREE.MeshBasicMaterial({color,transparent:true,opacity:.95}));this.effects.add(mesh);this.beams.push({mesh,life,max:life});return mesh;}
  const delta=to.clone().sub(from),length=delta.length();
  const mesh=this.pooledEffect('straight-beam',()=>new THREE.Mesh(new THREE.CylinderGeometry(1,1,1,8),new THREE.MeshBasicMaterial({transparent:true,opacity:.8,blending:THREE.AdditiveBlending})));
  mesh.material.color.set(color);mesh.material.opacity=.8;mesh.scale.set(width,length,width);mesh.position.copy(from).add(to).multiplyScalar(.5);if(length>0)mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),delta.normalize());this.effects.add(mesh);this.beams.push({mesh,life,max:life});return mesh;
 }
 focusEncounter(model,duration=3.5){this.encounterFocus={model,time:duration,duration};}
 updateGates(allowed){for(const gate of this.gates||[]){const open=!gate.spec.pending&&allowed(gate.spec.requirements,gate.spec);gate.mesh.visible=!open;gate.collider.disabled=open;}}
 update(dt,target,{mode='field',hour=9,weather='clear',motion=true}={}){this.elapsed+=dt;this.wind.value=this.elapsed;const preview=mode==='starter';if(this.previewMarkersHidden!==preview){for(const object of this.level.children)if(object.userData.interfaceMarker)object.visible=!preview;this.previewMarkersHidden=preview;}const light=illumination(this,dt,target,hour),sheltered=light.inside>.6,snowy=this.region==='highlands'&&target?.x>22&&target?.z< -18;if(this.liquidLight)this.liquidLight.value=light.liquid;this.sun.intensity=light.sun;this.sky.material.uniforms.top.value.set(this.palette?.sky||0xb4d9d7).multiplyScalar(light.sky);this.sky.material.uniforms.bottom.value.set(this.palette?.fog||0xb4d9d7).multiplyScalar(light.fog);if(this.scene.fog)this.scene.fog.color.set(this.palette?.fog||0xb4d9d7).multiplyScalar(light.fog);this.hemi.intensity=light.hemi;if(this.rim)this.rim.intensity=this.region==='verdant'?.38:this.region==='complex'?.36:this.region==='highlands'?(light.inside>.3?.32:.48):(this.region==='waterside'||this.region==='harbor') ? .42:this.region==='caldera'?.35:1.1;if(this.fireLight)this.fireLight.intensity=8+Math.sin(this.elapsed*11)*1.5;if(this.fireLight&&Math.random()<dt*7)this.burst(new THREE.Vector3(1,this.height(1,-5)+.7,-5),0xffb05e,3,.2);
 if(this.motes){this.motes.visible=!sheltered;const a=this.motes.geometry.attributes.position;for(let i=0;i<a.count;i++){a.setX(i,a.getX(i)+Math.sin(this.elapsed*.6+i)*dt*(snowy?.7:.08));a.setY(i,a.getY(i)+(this.composition?.ambient?.velocity!==undefined?dt*this.composition.ambient.velocity:-dt*(weather==='rain'?9:snowy||this.region==='frozen'?.6:.08)));const low=this.composition?.ambient?.minY??0,high=this.composition?.ambient?.maxY??20;if(a.getY(i)<low)a.setY(i,high);if(a.getY(i)>high)a.setY(i,low);}a.needsUpdate=true;this.motes.material.size=this.composition?.ambient?.size|| (weather==='rain'?.07:snowy||this.region==='frozen'?.14:.055);}
 for(const list of [this.particles,this.rings,this.beams])for(let i=list.length-1;i>=0;i--){const p=list[i];p.life-=dt;if(p.life<=0){this.releaseEffect(p.mesh);list.splice(i,1);continue;}p.mesh.material.opacity=p.life/p.max;if(p.v){const a=p.mesh.geometry.attributes.position;p.v.forEach((v,j)=>{a.setXYZ(j,a.getX(j)+v.x*dt,a.getY(j)+v.y*dt,a.getZ(j)+v.z*dt);v.y-=dt*5;});a.needsUpdate=true;}else if(p.radius)p.mesh.scale.setScalar(p.radius*(1-p.life/p.max)+.1);}
 // Scenery never changes the chosen camera distance or heading.
 if(target){const desired=target.clone().add(new THREE.Vector3(0,Math.max(1.1,(this.playerHeight||2)*.5),0));if(mode==='title'){desired.set(1,1,-1);this.orbit.yaw=.48+Math.sin(this.elapsed*.08)*.05;this.orbit.distance=23;this.orbit.pitch=.47;}let yaw=this.orbit.yaw,pitch=this.orbit.pitch,d=Math.max(this.orbit.distance,Math.min(27,(this.playerHeight||2)*3.2+12));if(mode==='starter'&&this.starterFocus){const model=this.starterFocus;this.starterFrame??=new THREE.Box3().setFromObject(model);const box=this.starterFrame,size=box.getSize(new THREE.Vector3()),stage=document.querySelector('#starter-preview')?.getBoundingClientRect(),w=this.renderer.domElement.clientWidth,h=this.renderer.domElement.clientHeight,available=stage?.height||h*.45,center=stage?stage.top+stage.height/2:h*.43;desired.copy(box.getCenter(new THREE.Vector3()));yaw=.08;pitch=.08;const halfTan=Math.tan(this.camera.fov*Math.PI/360);d=Math.max(size.y/(2*halfTan*(available/h)),Math.max(size.x,size.z)/(2*halfTan*this.camera.aspect*.7))*1.34;this.camera.setViewOffset(w,h,0,h/2-center,w,h);}else if(this.camera.view?.enabled)this.camera.clearViewOffset();if(this.bossArena&&mode==='field'){
  const frame=this.bossArena.frame(desired,target);pitch=frame.pitch;d=frame.d;
 }
 const focus=this.encounterFocus;if(!this.bossArena&&focus&&focus.model.parent&&mode==='field'){focus.time-=dt;desired.copy(focus.model.position).add(new THREE.Vector3(0,(focus.model.userData.height||3)*.45,0));yaw+=.65*(1-focus.time/focus.duration);pitch=.3;d=Math.max(9,(focus.model.userData.height||3)*2.1);if(focus.time<=0)this.encounterFocus=null;}this.cameraTarget.lerp(desired,1-Math.exp(-dt*6));const offset=new THREE.Vector3(Math.sin(yaw)*Math.cos(pitch)*d,Math.sin(pitch)*d,Math.cos(yaw)*Math.cos(pitch)*d);const cameraPos=this.cameraTarget.clone().add(offset);if(mode!=='starter')cameraPos.y=Math.max(cameraPos.y,this.height(cameraPos.x,cameraPos.z)+3);this.camera.position.lerp(cameraPos,1-Math.exp(-dt*9));if(motion&&this.shake>0){this.camera.position.x+=(Math.random()-.5)*this.shake;this.camera.position.y+=(Math.random()-.5)*this.shake;}if(motion&&this.impulse){this.camera.position.add(this.impulse);this.impulse.multiplyScalar(Math.exp(-dt*25));}this.camera.lookAt(this.cameraTarget);this.sun.target.position.copy(target);this.sun.position.copy(target).add(new THREE.Vector3(35,50,25));}this.shake=Math.max(0,this.shake-dt*2);}
 highlightInteraction(i){if(!this.interactionMarker?.parent){this.interactionMarker=this.owned(new THREE.Mesh(new THREE.RingGeometry(.8,.86,40),new THREE.MeshBasicMaterial({color:0xffe3a1,transparent:true,opacity:.6,side:THREE.DoubleSide,depthWrite:false,toneMapped:false})));this.interactionMarker.rotation.x=-Math.PI/2;}this.interactionMarker.visible=!!i;if(i){const p=i.anchor||i;this.interactionMarker.position.set(p.x,this.height(p.x,p.z)+.13,p.z);}}
 actorVisible(model){
  if(model.visible===false)return false;
  this.visibilityPoint??=new THREE.Vector3();this.visibilityPoint.copy(model.position).project(this.camera);
  const p=this.visibilityPoint;return p.z>-1&&p.z<1&&Math.abs(p.x)<1.2&&Math.abs(p.y)<1.2;
 }
 render(){this.renderer.render(this.scene,this.camera);}
 project(v){const p=v.clone().project(this.camera);return {x:(p.x*.5+.5)*innerWidth,y:(-.5*p.y+.5)*innerHeight,visible:p.z<1&&p.z>-1&&Math.abs(p.x)<1.1&&Math.abs(p.y)<1.1};}
 applyQuality(q){const high=q==='high',low=q==='low';this.renderer.setPixelRatio(low?1:Math.min(devicePixelRatio,high?2:1.5));this.renderer.shadowMap.enabled=true;const size=low?512:2048;if(this.sun.shadow.mapSize.x!==size){this.sun.shadow.mapSize.set(size,size);this.sun.shadow.map?.dispose();this.sun.shadow.map=null;}this.resize();}
 setQuality(q){this.quality=q;this.autoQualityReduced=false;this.applyQuality(q);}
 setAutoQuality(reduced){if(this.quality!=='auto')return false;const next=!!reduced;if(this.autoQualityReduced===next)return false;this.autoQualityReduced=next;this.applyQuality(next?'low':'auto');return true;}
}


