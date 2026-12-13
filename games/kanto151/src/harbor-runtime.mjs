import {createHarborBiome,createHarborComposition} from './harbor-world.mjs';

// Keep the five authored expedition maps intact on disk. This local side area
// is composed at startup and uses the same save and travel system as Kanto.
export function withHarbor({biomes,compositions,regionsLocalized={}}){
 const original=compositions.regions.waterside;
 const waterside={...original,
  paths:[...original.paths.filter(p=>p.id!=='waterside-harbor-trail'),{
   id:'waterside-harbor-trail',points:[[33,25],[35,28],[37,31],[37,39]],width:2.2,surface:'soil'
  }],
  entrances:[...original.entrances.filter(e=>e.to!=='harbor'),{
   to:'harbor',position:{x:37,z:39},lookAt:{x:37,z:35},arrivalPosition:[-24,14]
  }]
 };
 const harbor={...createHarborComposition(original),sideArea:true};
 harbor.entrances=harbor.entrances.map(e=>({...e,arrivalPosition:[37,35]}));
 const runtimeBiomes=biomes.filter(b=>b.id!=='harbor').map(b=>b.id==='waterside'?{...b,connections:[...b.connections.filter(id=>id!=='harbor'),'harbor']}:b);
 runtimeBiomes.push({...createHarborBiome(),sideArea:true});
 return {
  biomes:runtimeBiomes,
  compositions:{...compositions,regions:{...compositions.regions,waterside,harbor}},
  regionsLocalized:{...regionsLocalized,harbor:{
   name:{ko:'물빛 선착장',en:'Waterside Harbor'},
   description:{ko:'해안 샛길 끝의 작은 항구입니다. 부두 끝에서 성도행 배를 탈 수 있어요.',en:'A small harbor at the end of the coastal trail. The ferry to Johto boards at the end of the pier.'}
  }}
 };
}
