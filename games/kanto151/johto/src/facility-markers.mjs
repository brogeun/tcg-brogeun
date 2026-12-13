import {createJohtoMaterial} from './surface-materials.mjs';

// Stable visual variants never consume a native world's placement random stream.
export function buildingVisualSeed(id=''){
 let seed=2166136261;for(const letter of String(id))seed=Math.imul(seed^letter.charCodeAt(0),16777619);
 return (seed>>>0)%4;
}

// Small physical emblems sit on the authored lintel. They add no gameplay object,
// label, collision, light or animation, and each sign owns its fadeable materials.
export function createFacilityMarkers(THREE,{region='wakaba'}={}){
 const root=new THREE.Group();root.name='johto-mounted-facility-emblems';
 const geometries=new Set(),materials=new Set(),markers=[];let disposed=false;
 const own=geometry=>{geometries.add(geometry);return geometry;};
 const cube=own(new THREE.BoxGeometry(1,1,1));
 function add({id,kind,x,y,z,front=1,width=1.8,height=.52,plate=false}){
  if(disposed)throw new Error('Facility markers have been disposed');
  if(!['shop','gym','lab'].includes(kind))return null;
  const group=new THREE.Group();group.name=`${id}-mounted-${kind}-emblem`;
  group.position.set(x,y,z);group.rotation.y=front<0?Math.PI:0;root.add(group);
  group.userData={facilityMarker:true,facilityId:id,service:kind,visualOnly:true};
  const ink=new THREE.MeshStandardMaterial({color:0x273e3b,roughness:.87});
  const relief=new THREE.MeshStandardMaterial({color:0xf5dfac,roughness:.54,metalness:.22,emissive:0xf5dfac,emissiveIntensity:.055});
  const accent=new THREE.MeshStandardMaterial({color:kind==='gym'?0x4e8991:0x718e75,roughness:.68,metalness:.1});
  const wood=createJohtoMaterial(THREE,{region,role:'wood',color:0x695541,roughness:.91});
  const localMaterials=[ink,relief,accent,...(plate?[wood]:[])];
  for(const material of localMaterials){material.name=`${id}-emblem-${material===wood?'wood':material===relief?'brass':material===accent?'enamel':'inset'}`;material.userData.facilityMarker=true;materials.add(material);}
  if(!plate)wood.dispose();
  const buckets=new Map();
  function append(geometry,material,px,py,pz,sx=1,sy=1,sz=1){
   if(!buckets.has(material))buckets.set(material,{position:[],normal:[]});
   const output=buckets.get(material),source=geometry.index?geometry.toNonIndexed():geometry;
   const transform=new THREE.Matrix4().makeScale(sx,sy,sz);transform.setPosition(px,py,pz);
   const normalTransform=new THREE.Matrix3().getNormalMatrix(transform),point=new THREE.Vector3(),normal=new THREE.Vector3();
   const p=source.attributes.position,n=source.attributes.normal;
   for(let i=0;i<p.count;i++){point.fromBufferAttribute(p,i).applyMatrix4(transform);normal.fromBufferAttribute(n,i).applyMatrix3(normalTransform).normalize();output.position.push(point.x,point.y,point.z);output.normal.push(normal.x,normal.y,normal.z);}
   if(source!==geometry)source.dispose();
  }
  const box=(material,px,py,pz,w,h,d)=>append(cube,material,px,py,pz,w,h,d);
  const size=Math.min(height*.83,width*.36),depth=.035;
  if(plate)box(wood,0,0,-.045,width,height,.105);
  // Recessed dark backing separates the emblem from both pale and dark boards.
  box(ink,0,0,0,Math.min(width*.78,size*1.65),height*.91,.045);
  function silhouette(points,material,zOffset=.035){
   const shape=new THREE.Shape();points.forEach(([px,py],i)=>i?shape.lineTo(px*size,py*size):shape.moveTo(px*size,py*size));shape.closePath();
   const geometry=new THREE.ExtrudeGeometry(shape,{depth,bevelEnabled:false,curveSegments:5});
   append(geometry,material,0,0,zOffset);geometry.dispose();
  }
  if(kind==='shop'){
   // Stock bag with a thick handle, plus two short crate seams.
   silhouette([[-.39,-.40],[.39,-.40],[.32,.20],[-.32,.20]],relief);
   box(relief,-size*.15,size*.34,.055,size*.065,size*.29,depth);
   box(relief,size*.15,size*.34,.055,size*.065,size*.29,depth);
   box(relief,0,size*.47,.055,size*.36,size*.065,depth);
   for(const px of[-.13,.13])box(accent,px*size,-size*.09,.084,size*.045,size*.35,.018);
  }else if(kind==='gym'){
   // A raised shield reads as a badge even on a small mobile screen.
   silhouette([[-.43,.42],[.43,.42],[.34,-.05],[0,-.48],[-.34,-.05]],relief);
   silhouette([[0,.25],[.22,0],[0,-.27],[-.22,0]],accent,.075);
  }else{
   // Flask silhouette and a contrasting liquid band identify the research lab.
   silhouette([[-.12,.47],[.12,.47],[.12,.16],[.40,-.32],[.32,-.43],[-.32,-.43],[-.40,-.32],[-.12,.16]],relief);
   silhouette([[-.22,-.13],[.22,-.13],[.30,-.31],[.23,-.35],[-.23,-.35],[-.30,-.31]],accent,.075);
   box(relief,0,size*.47,.055,size*.34,size*.07,depth);
  }
  for(const [material,data]of buckets){
   const geometry=own(new THREE.BufferGeometry());geometry.setAttribute('position',new THREE.Float32BufferAttribute(data.position,3));geometry.setAttribute('normal',new THREE.Float32BufferAttribute(data.normal,3));geometry.computeBoundingBox();geometry.computeBoundingSphere();
   const mesh=new THREE.Mesh(geometry,material);mesh.name=`${id}-emblem-${material.name.split('-').at(-1)}`;mesh.receiveShadow=true;mesh.castShadow=false;group.add(mesh);
  }
  const marker={id,kind,group,materials:localMaterials,width,height,front};markers.push(marker);return marker;
 }
 return{root,add,markers,setTimeOfDay(value){for(const marker of markers)for(const material of marker.materials)if(material.emissive?.getHex()===0xf5dfac)material.emissiveIntensity=value==='night'?.28:.055;},
  dispose(){if(disposed)return;disposed=true;root.removeFromParent();for(const geometry of geometries)geometry.dispose();for(const material of materials)material.dispose();root.clear();geometries.clear();materials.clear();markers.length=0;}};
}
