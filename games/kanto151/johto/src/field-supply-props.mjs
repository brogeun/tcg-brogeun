// The apple points use existing native tree trunks; water points are walkable
// shores within two metres of the actual water geometry. No new obstacles.
const rows=[
 ['wakaba',7.752055404707789,-13.327758594183251,24.77,18.93],
 ['violet',-38.867644449695945,-2.664953700033948,-20,7],
 ['ilex',-10.377722688019276,19.19954455504194,-6,15],
 ['goldenrod',31.428952020592988,9.00956910662353,36.5,23.33],
 ['ecruteak',10.509823635220528,2.4911358156241477,13.62,22.76],
 ['whirl',60.42568012326956,24.03472255775705,39.01,18.52],
 ['mahogany',10.386223651934415,9.049716297537088,2.08,8.38],
 ['blackthorn',2.002299154177308,18.643846563063562,26,17],
];
export const FIELD_SUPPLY_DESCRIPTORS=Object.freeze(rows.flatMap(([region,tx,tz,wx,wz])=>[
 Object.freeze({id:`johto-apple-${region}`,region,kind:'apple-tree',x:tx,z:tz,title:'열매가 열린 나무'}),
 Object.freeze({id:`johto-water-${region}`,region,kind:'water-source',x:wx,z:wz,title:'맑은 물가'}),
]));

/** Small reusable physical props. Availability and supplies remain app-owned. */
export function createFieldSupplyProps(THREE,{heightAt=()=>0}={}){
 const root=new THREE.Group();root.name='johto-field-supplies';const entries=new Map();
 const ball=new THREE.SphereGeometry(.21,10,8),leaf=new THREE.CircleGeometry(.13,5),ring=new THREE.TorusGeometry(.27,.055,4,16),water=new THREE.CircleGeometry(.21,16);
 const red=new THREE.MeshStandardMaterial({color:0xb45f48,roughness:.82}),green=new THREE.MeshStandardMaterial({color:0x6d8b4d,roughness:.9}),stone=new THREE.MeshStandardMaterial({color:0xabb39d,roughness:.95}),blue=new THREE.MeshStandardMaterial({color:0x6fa3a2,roughness:.24});
 const geometries=[ball,leaf,ring,water],materials=[red,green,stone,blue];
 function mesh(group,geometry,material,x,y,z,scale=1){const model=new THREE.Mesh(geometry,material);model.position.set(x,y,z);model.scale.setScalar(scale);model.castShadow=true;model.receiveShadow=true;group.add(model);return model;}
 function make(value){
  const group=new THREE.Group();group.name=value.id;const fruit=new THREE.Group();group.add(fruit);
  if(value.kind==='apple-tree')for(let i=0;i<6;i++){const a=i*Math.PI/3;mesh(fruit,ball,i%4===0?green:red,Math.cos(a)*(1.05+i%2*.2),3.4+Math.sin(a*2)*.28,Math.sin(a)*(1.05+i%2*.2),.85);}
  else if(value.kind==='water-source'){const rim=mesh(group,ring,stone,0,.08,0);rim.rotation.x=-Math.PI/2;const surface=mesh(group,water,blue,0,.09,0);surface.rotation.x=-Math.PI/2;surface.castShadow=false;}
  else {mesh(group,ball,red,0,.2,0);const sprig=mesh(group,leaf,green,.08,.39,0);sprig.rotation.z=-.5;}
  root.add(group);return{group,fruit};
 }
 let disposed=false;
 return{root,set(values=[]){
  if(disposed)return;const alive=new Set();
  for(const value of values){const key=value.kind+':'+value.id;alive.add(key);let entry=entries.get(key);if(!entry){entry=make(value);entries.set(key,entry);}entry.group.position.set(value.x,heightAt(value.x,value.z)+.06,value.z);entry.group.userData.supply=value;entry.fruit.visible=value.kind!=='apple-tree'||value.ready!==false;}
  for(const[key,entry]of entries)if(!alive.has(key)){entry.group.removeFromParent();entries.delete(key);}
 },dispose(){if(disposed)return;disposed=true;root.removeFromParent();entries.clear();for(const geometry of geometries)geometry.dispose();for(const material of materials)material.dispose();root.clear();}};
}
