import * as THREE from '../../vendor/three.module.js';

// The fronts of the landmarks face the path the player approaches along.
const facing={thunder:0,ember:Math.PI*.48,spring:Math.PI,abyss:0,rainbow:0,time:.86};

function buildLandmark(host,realm,active){
 const positions=[],colors=[],turn=facing[realm.id],cs=Math.cos(turn),sn=Math.sin(turn);
 const [gx,gz]=realm.gate,ground=host.surfaceHeight(gx,gz);
 const cube=new THREE.BoxGeometry(1,1,1),stone=new THREE.IcosahedronGeometry(1,0);
 const column=new THREE.CylinderGeometry(.82,1,1,7),tip=new THREE.CylinderGeometry(.19,1,1,6);
 const point=new THREE.Vector3(),scale=new THREE.Vector3(),matrix=new THREE.Matrix4(),ink=new THREE.Color();
 const center=new THREE.Vector3(),up=new THREE.Vector3(0,1,0);
 function part(shape,x,y,z,width,height,depth,color,rotation=new THREE.Quaternion()){
  const rise=host.surfaceHeight(gx+cs*x+sn*z,gz-sn*x+cs*z)-ground;
  matrix.compose(center.set(x,y+rise,z),rotation,scale.set(width,height,depth));
  const attr=shape.attributes.position,count=shape.index?.count??attr.count;
  ink.setHex(color);
  for(let i=0;i<count;i++){
   point.fromBufferAttribute(attr,shape.index?shape.index.getX(i):i).applyMatrix4(matrix);
   positions.push(point.x,point.y,point.z);colors.push(ink.r,ink.g,ink.b);
  }
 }
 const rotation=(x,y,z)=>new THREE.Quaternion().setFromEuler(new THREE.Euler(x,y,z));
 const rock=(x,y,z,w,h,d,color,tilt=0)=>part(stone,x,y,z,w,h,d,color,rotation(.09,x*.42,tilt));
 const plank=(x,y,z,w,h,d,color,tilt=0)=>part(cube,x,y,z,w,h,d,color,rotation(0,0,tilt));
 function limb(a,b,r,color,narrow=false){
  const low=new THREE.Vector3(...a),high=new THREE.Vector3(...b),axis=high.clone().sub(low);
  const length=axis.length(),mid=low.add(high).multiplyScalar(.5);
  part(narrow?tip:column,mid.x,mid.y,mid.z,r,length,r,color,new THREE.Quaternion().setFromUnitVectors(up,axis.normalize()));
 }
 const light=active?realm.accent:0x978d73;
 switch(realm.id){
 case 'thunder': {
  // The fork is snapped along a pale strip of exposed wood.
  const bark=0x504845;
  limb([-1.72,-.2,0],[-1.55,1.85,0],.55,bark);
  limb([-1.55,1.63,0],[-2.24,3.55,-.08],.33,bark,true);
  limb([-1.49,1.65,0],[-1.04,2.9,.08],.26,0x706358,true);
  limb([-1.57,.35,.40],[-1.3,1.16,.30],.102,light);
  limb([-1.3,1.16,.30],[-1.51,1.31,.32],.09,light);
  limb([-1.51,1.31,.32],[-1.83,2.45,.20],.095,light,true);
  rock(1.59,.28,-.1,.86,.82,.72,0x535867,-.28);
  rock(1.72,.66,-.06,.38,.65,.38,active?0xabbcba:0x828783,-.34);
  rock(-1.9,.05,.67,.64,.17,.39,0x6e6760);
  break;
 }
 case 'ember': {
  // Layered volcanic rock opens around a warm fracture, low on the trail edge.
  for(const [x,z,w,h,tilt] of [[1.72,-.1,1,2.15,.16],[-1.63,-.65,.71,.77,-.23],[2.37,-.54,.64,1.48,.1]]){
   part(column,x,h*.46,z,w,h,w*.82,0x4f4143,rotation(.08,.22,tilt));
   rock(x+.03,h*.88,z+.04,w*.78,.29,w*.66,0x73615b,tilt);
   limb([x-.2,.19,z+w*.77],[x+.13,h*.5,z+w*.72],.085,active?0xe29552:0x8f6f59);
   limb([x+.13,h*.5,z+w*.72],[x-.1,h*.77,z+w*.66],.067,light,true);
  }
  rock(-1.09,.035,.87,.62,.115,.36,0x755751);
  rock(1.28,.06,1.03,.48,.17,.35,0x514a4c);
  break;
 }
 case 'spring': {
  for(const [x,y,z,w,h,d] of [[-1.63,.18,.05,.95,.39,.79],[-1.85,.58,-.14,.74,.34,.65],[-1.85,.87,-.25,.70,.15,.56],[1.58,.12,-.2,.7,.26,.63]])
   rock(x,y,z,w,h,d,0x66857f,-.08);
  limb([-1.61,.79,.12],[-1.34,.08,.54],.096,active?0xa5e4dd:0x85aeaa);
  rock(-1.19,.018,.65,.45,.048,.55,0x91c9bd);
  for(const [x,z,h] of [[1.57,.23,1.62],[1.84,.08,2.1],[1.98,-.23,1.5]]){
   limb([x,0,z],[x+.18,h,z],.052,0x65866a);
   limb([x+.12,h-.34,z],[x+.18,h+.08,z],.084,active?0xc7b492:0xa39e82);
   limb([x+.03,.29,z],[x-.32,.95,z+.11],.09,0x789c74,true);
  }
  break;
 }
 case 'abyss': {
  for(const side of [-1,1]){
   const x=side*1.46;
   rock(x,.42,.57,.77,1.10,.66,0x415e66,side*.22);
   for(let n=0;n<3;n++)
    limb([x-side*.37,.51+n*.17,.99],[x+side*.22,.73+n*.1,.98],.043,n===1?light:0x78a7ac,true);
  }
  rock(-.94,.035,1.35,.31,.09,.49,0x88b8ba);
  break;
 }
 case 'rainbow': {
  for(const side of [-1,1]){
   const x=side*1.86;
   plank(x,.12,.17,.57,.24,.55,0x776759);
   plank(x,1.22,.12,.27,2.37,.27,0x884e3c);
   plank(x,2.45,.12,.93,.13,.44,0x5b5044,side*.045);
   plank(x,2.55,.12,1.04,.10,.48,0xb39b72);
   const bellX=x+side*.31;
   limb([bellX,2.43,.17],[bellX,2.08,.17],.031,0xa08350);
   part(column,bellX,1.98,.17,.17,.24,.17,active?0xc1a361:0x938565);
   plank(bellX,1.83,.17,.36,.045,.32,light);
   plank(bellX,1.56,.19,.095,.42,.035,side<0?0xb57758:0x839280,side*.07);
  }
  break;
 }
 case 'time': {
  const bark=0x645741;
  limb([-2.09,-.15,.0],[-1.89,1.52,-.08],.50,bark);
  limb([-1.89,1.52,-.08],[-2.04,2.48,-.13],.38,0x706046);
  limb([-2.04,2.44,-.13],[-.52,3.0,-.17],.245,bark,true);
  limb([1.74,-.10,.1],[1.56,1.17,-.1],.41,0x776a49);
  limb([1.56,1.15,-.10],[1.89,2.13,-.1],.25,bark,true);
  limb([-1.95,.32,.05],[-1.12,.07,1.0],.19,bark,true);
  for(const [x,y,z,w,h,tilt] of [[-1.63,2.78,-.10,.38,.19,.5],[-1.01,3.02,-.18,.35,.18,-.32],[1.76,1.72,.03,.33,.19,.68]])
   rock(x,y,z,w,h,.26,active?0x91be70:0x7f985f,tilt);
  rock(1.59,.92,.18,.26,.10,.23,light,.21);
  break;
 }
 }
 for(const shape of [cube,column,stone,tip])shape.dispose();
 const geometry=new THREE.BufferGeometry();
 geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
 geometry.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
 geometry.computeVertexNormals();geometry.computeBoundingSphere();
 return geometry;
}

export function addLegendGateLandmark(host,group,realm,status){
 const active=status!=='locked',key='legend-trail-vertex-material';
 if(!host.materialPool.has(key))host.materialPool.set(key,new THREE.MeshStandardMaterial({vertexColors:true,roughness:.88}));
 const geometry=host.geometry('legend-trail-'+realm.id+(active?'-open':'-closed'),()=>buildLandmark(host,realm,active));
 const landmark=new THREE.Mesh(geometry,host.materialPool.get(key));
 landmark.name=realm.id+'-trailhead';landmark.rotation.y=facing[realm.id];landmark.receiveShadow=true;landmark.castShadow=true;
 group.add(landmark);
}
