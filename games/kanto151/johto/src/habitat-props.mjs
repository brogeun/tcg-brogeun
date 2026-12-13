import * as THREE from '../../vendor/three.module.js';
import {investigationsIn} from './habitat-distribution.mjs';

// Small static objects reuse the scene's geometry/material pools. Nothing here
// adds collision, a map pin, a light, an animation loop or a model download.
const scenery={
 wakaba:[{id:'sunny-rocks',appearance:'sun-rocks',point:[26.4,.6]}],
 goldenrod:[{id:'painted-fence',appearance:'painted-fence',point:[60,-1.8]}],
 mahogany:[{id:'frost-stones-south',appearance:'snow-stones',point:[57.6,-7.4]},{id:'frost-stones-north',appearance:'snow-stones',point:[59.5,-38.4]}],
 blackthorn:[{id:'warm-ledge',appearance:'sun-rocks',point:[37.4,-53.5]}],
};
export function createHabitatProps(host){
 const root=new THREE.Group();root.name='johto-habitat-details';root.userData.habitatProps=true;
 for(const item of [...investigationsIn(host.region),...(scenery[host.region]||[])]){
  const group=new THREE.Group(),[x,z]=item.point;group.name='habitat-'+item.id;group.position.set(x,host.surfaceHeight(x,z),z);group.userData={appearance:item.appearance,siteId:item.speciesId?item.id:null};root.add(group);
  const box=(x,y,z,w,h,d,color)=>host.box(group,x,y,z,w,h,d,color);
  const cylinder=(x,y,z,top,bottom,h,color)=>host.cylinder(group,x,y,z,top,bottom,h,color,7);
  const rock=(x,z,size,color)=>host.rock(group,x,z,size,color,0);
  switch(item.appearance){
   case 'wind-chime':
    box(-.42,.48,0,.1,.96,.11,0x827458);box(.42,.48,0,.1,.96,.11,0x827458);box(0,.93,0,1.02,.09,.13,0x9c8966);
    box(0,.77,0,.025,.28,.025,0xb2bdac);cylinder(0,.59,0,.12,.20,.25,0xa4b8ac);box(.03,.34,0,.09,.25,.04,0xd8c27d);
    box(-.35,.09,.22,.2,.18,.04,0x78916b).rotation.z=-.35;break;
   case 'fallen-log':{
    const log=cylinder(0,.28,0,.30,.34,1.35,0x6c5e47);log.rotation.z=Math.PI/2;
    for(const side of [-1,1])cylinder(side*.68,.28,0,.27,.27,.025,0xb4a17c).rotation.z=Math.PI/2;
    box(-.18,.57,-.04,.56,.08,.24,0x718663);box(.33,.18,.27,.2,.12,.08,0x9aa77a);break;
   }
   case 'scarred-stump':
    cylinder(0,.38,0,.32,.43,.76,0x756044);cylinder(0,.77,0,.31,.31,.035,0xc4ad7d);
    cylinder(0,.795,0,.18,.18,.012,0xa58c63);
    for(let i=0;i<3;i++)box(-.14+i*.13,.46,.32,.035,.29,.018,0xb9c8a0).rotation.z=-.28;
    box(.37,.24,-.02,.35,.10,.17,0x756044).rotation.z=.35;break;
   case 'radio':
    box(-.28,.18,0,.10,.36,.36,0x74664e);box(.28,.18,0,.10,.36,.36,0x74664e);box(0,.50,0,.79,.46,.42,0x748c81);
    box(-.11,.55,.218,.33,.15,.018,0xb6c8ad);box(.25,.48,.23,.10,.10,.04,0x344c49);
    for(let i=0;i<3;i++)box(-.2+i*.11,.38,.218,.055,.035,.02,0x3e5754);
    box(.25,.93,-.06,.024,.46,.024,0xacb4a5).rotation.z=-.22;break;
   case 'care-basket':
    box(0,.18,0,.79,.28,.54,0xad9169);box(-.34,.38,0,.07,.36,.54,0x967c58);box(.34,.38,0,.07,.36,.54,0x967c58);
    box(.13,.39,.01,.35,.17,.43,0xc7cdb3);box(.15,.49,.02,.31,.055,.36,0xe3d5bd);
    for(let i=0;i<3;i++)box(-.22+i*.11,.37,.04-(i%2)*.16,.12,.12,.12,i%2?0xb38a7a:0xbd9b78);
    box(-.32,.64,0,.055,.29,.06,0x967c58);box(.32,.64,0,.055,.29,.06,0x967c58);box(0,.78,0,.69,.055,.06,0x967c58);break;
   case 'iron-ore':
    rock(0,0,.55,0x6f817e);rock(-.35,.16,.34,0x7d8980);rock(.35,-.13,.38,0x667a79);
    box(-.07,.51,.35,.08,.43,.025,0xc0cebb).rotation.z=-.45;box(.32,.38,.20,.06,.27,.025,0xa7c5bd).rotation.z=.3;
    box(-.6,.06,-.12,.15,.12,.13,0x86958c);break;
   case 'scarred-rock':
    rock(0,0,.80,0x7e8174);rock(.4,-.08,.37,0x8d8b75);
    for(let i=0;i<3;i++)box(-.18+i*.17,.48,.49,.045,.35,.02,0x4d5b52).rotation.z=-.32;
    for(let i=0;i<3;i++)box(-.52+i*.37,.06,.58+(i%2)*.11,.14,.12,.15,0xa09b80);break;
   case 'sun-rocks':
    rock(0,0,.48,0xa69b7e);rock(.45,.12,.29,0xb3a98b);rock(-.32,.23,.22,0x8d9277);break;
   case 'snow-stones':
    rock(0,0,.42,0x8e9e96);rock(.38,.14,.27,0x9aa69b);rock(-.3,.19,.20,0x7f9089);
    box(.01,.35,0,.48,.055,.34,0xdce8de);box(.38,.23,.13,.27,.04,.22,0xcfddd5);break;
   case 'painted-fence':
    box(-.55,.45,0,.10,.9,.12,0x827056);box(.55,.45,0,.10,.9,.12,0x827056);
    box(0,.63,0,1.32,.16,.11,0xb3a083);box(0,.30,0,1.32,.14,.11,0xa68f70);
    box(-.13,.63,.064,.25,.10,.014,0x8aa49b).rotation.z=.12;box(.12,.62,.066,.16,.09,.014,0xc5af82).rotation.z=-.17;break;
   default:throw Error('알 수 없는 성도 주변 흔적: '+item.appearance);
  }
  group.traverse(node=>{if(node.isMesh)node.castShadow=false;});
 }
 return root;
}
