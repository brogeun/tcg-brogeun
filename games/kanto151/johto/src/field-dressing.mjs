import {planUnderstory,UNDERSTORY_REGIONS} from './understory.mjs';
import {waterDistanceAt} from './water-domain.mjs';
import {habitatSurfaceAt} from './habitat-ecology.mjs';

// Reuse already reserved, walkable understory positions. This adds no solids,
// moves no spawn and keeps roads, doors, investigations and the snowy soil clear.
export function planFieldDressing(region){
 if(!UNDERSTORY_REGIONS.includes(region))return [];
 return planUnderstory(region).filter((p,i)=>i%15===0).slice(0,64).map((p,i)=>({...p,
  detail:habitatSurfaceAt(region,p.x,p.z).frost>.45?'frost':waterDistanceAt(region,p.x,p.z)<6?'reeds':p.anchorKind==='rock'?'chips':'litter',seed:i
 }));
}
export function createFieldDressing(host,THREE){
 const root=new THREE.Group();root.name='johto-forest-bank-rock-details';root.userData.fieldDressing=true;
 const plan=planFieldDressing(host.region),groups=new Map(),dummy=new THREE.Object3D();
 const stone=host.geometry('field-detail-stone',()=>new THREE.IcosahedronGeometry(1,0)),stem=host.geometry('field-detail-stem',()=>new THREE.BoxGeometry(1,1,1)),leaf=host.geometry('field-detail-leaf',()=>new THREE.CircleGeometry(1,5));
 function part(g,c,x,y,z,sx,sy,sz,rx=0,ry=0){const mat=host.material(c,{roughness:.97}),key=g.uuid+mat.uuid;if(!groups.has(key))groups.set(key,{g,mat,items:[]});dummy.position.set(x,y,z);dummy.rotation.set(rx,ry,0);dummy.scale.set(sx,sy,sz);dummy.updateMatrix();groups.get(key).items.push(dummy.matrix.clone());}
 for(const p of plan){
  const y=p.y+.06;
  if(p.detail==='reeds')for(let n=0;n<3;n++){const x=p.x+(n-1)*.11,z=p.z+(n%2)*.12;part(stem,0x788564,x,y+.17,z,.025,.34,.025,0,p.rotation);part(stem,0xa69e74,x,y+.37,z,.045,.13,.04);}
  else if(p.detail==='chips'||p.detail==='frost')for(let n=0;n<3;n++)part(stone,p.detail==='frost'?0xc3d2c6:0x939b86,p.x+Math.cos(n*2.4)*.18,y,p.z+Math.sin(n*2.4)*.18,.11,.065,.08,0,p.rotation+n);
  else for(let n=0;n<4;n++)part(leaf,host.region==='ecruteak'?0x9b8357:0x7d8862,p.x+Math.cos(n*2.4)*.20,y+n*.003,p.z+Math.sin(n*2.4)*.20,.13,.065,.08,-Math.PI/2,p.rotation+n);
 }
 let parts=0;
 for(const {g,mat,items}of groups.values()){const mesh=new THREE.InstancedMesh(g,mat,items.length);items.forEach((m,i)=>mesh.setMatrixAt(i,m));mesh.instanceMatrix.needsUpdate=true;mesh.castShadow=false;mesh.receiveShadow=true;root.add(mesh);host.instancedBatches.push(mesh);parts+=items.length;}
 root.userData.performance={drawCalls:groups.size,parts,clusters:plan.length};return root;
}
