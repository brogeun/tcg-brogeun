// Cinematic offsets must not put a ground-combat target inside a pond.
// Lugia's water sanctuary and Ho-Oh's existing aerial staging stay unchanged.
export function legendEncounterPoint({speciesId,region,caveSpace,point,walkable}){
 const [x,z]=point,desired=[x,z+(speciesId===249&&region==='whirl'&&caveSpace==='sanctum'?-4:6)];
 if(speciesId!==251||region!=='ilex')return desired;
 if(walkable(...desired))return desired;
 if(walkable(x,z))return [x,z];
 for(let radius=1;radius<=12;radius++)for(let step=0;step<24;step++){
  const angle=step*Math.PI/12,candidate=[x+Math.cos(angle)*radius,z+Math.sin(angle)*radius];
  if(walkable(...candidate))return candidate;
 }
 throw Error('세레비와 만날 안전한 숲길을 찾지 못했어요. 다른 위치에서 다시 살펴봐 주세요.');
}
